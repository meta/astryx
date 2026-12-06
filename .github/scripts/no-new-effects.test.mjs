// Copyright (c) Meta Platforms, Inc. and affiliates.

import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import os from 'node:os';
import path from 'node:path';

import {describe, expect, it} from 'vitest';

import {
  RULES,
  approvedHooks,
  effectCalls,
  effectsSummary,
  isCheckedFile,
  isHookFile,
  main,
  newEffects,
} from './no-new-effects.mjs';

const require = createRequire(import.meta.url);
const ts = require('typescript');

const HOOK_FILE = 'packages/core/src/hooks/useDocumentTitle.ts';
const COMPONENT_FILE = 'packages/core/src/Button/Button.tsx';
const REASON =
  '// Effect: synchronizes the document title. Not a callback, ref callback or CSS because the title lives outside React.';

const hookSource = calls => `import {useEffect, useLayoutEffect} from 'react';
export function useDocumentTitle(title: string) {
${calls}
}
`;
const componentSource = calls => `import * as React from 'react';
export const Button = React.forwardRef<HTMLButtonElement, {label: string}>(
  function Button({label}, ref) {
${calls}
    return <button ref={ref}>{label}</button>;
  },
);
`;
const effect = (hook = 'useEffect', reason = '') =>
  `${reason ? `  ${reason}\n` : ''}  ${hook}(() => {\n    document.title = title;\n  }, []);`;

/** A Git repository with one base commit and one head commit. */
function repo(baseFiles, headFiles) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'no-new-effects-'));
  const run = (...args) =>
    execFileSync('git', args, {cwd: dir, encoding: 'utf8'}).trim();
  run('init', '-q', '-b', 'main');
  run('config', 'user.email', 'test@example.invalid');
  run('config', 'user.name', 'test');
  run('config', 'commit.gpgsign', 'false');
  const write = files => {
    for (const [file, text] of Object.entries(files)) {
      const full = path.join(dir, file);
      if (text == null) fs.rmSync(full, {force: true});
      else {
        fs.mkdirSync(path.dirname(full), {recursive: true});
        fs.writeFileSync(full, text);
      }
    }
    run('add', '-A');
    run('commit', '-q', '--allow-empty', '-m', 'c');
    return run('rev-parse', 'HEAD');
  };
  const base = write(baseFiles);
  const head = write(headFiles);
  return {
    dir,
    base,
    head,
    cleanup: () => fs.rmSync(dir, {recursive: true, force: true}),
  };
}

const check = (baseFiles, headFiles, approved = new Set()) => {
  const r = repo(baseFiles, headFiles);
  try {
    const flagged = newEffects(ts, {
      cwd: r.dir,
      base: r.base,
      head: r.head,
      approved,
    });
    return {flagged, failing: flagged.filter(site => site.fails)};
  } finally {
    r.cleanup();
  }
};

describe('effectCalls', () => {
  it('counts calls, bare or as a property, and sees a reason comment next to one', () => {
    const calls = effectCalls(
      ts,
      COMPONENT_FILE,
      componentSource(
        `${effect('useEffect', REASON)}\n    React.useLayoutEffect(() => {}, []);`,
      ),
    );
    expect(calls.map(call => [call.hook, call.reason])).toEqual([
      ['useEffect', true],
      ['useLayoutEffect', false],
    ]);
  });

  it("counts Core's useIsomorphicLayoutEffect wrapper as an Effect", () => {
    expect(
      effectCalls(
        ts,
        COMPONENT_FILE,
        componentSource('    useIsomorphicLayoutEffect(() => {}, []);'),
      ).map(call => call.hook),
    ).toEqual(['useIsomorphicLayoutEffect']);
  });

  it('does not count a comment, a string, a type name or an import', () => {
    const text = `import {useEffect, type EffectCallback} from 'react';
// useEffect(() => {}) is not used here
const doc = 'call useEffect() in a hook';
type Hook = typeof useEffect;
export const x: EffectCallback = () => undefined;
`;
    expect(effectCalls(ts, 'packages/core/src/x.ts', text)).toEqual([]);
  });

  it('needs the reason comment to name the outside system and why, not just mention an Effect', () => {
    for (const comment of [
      '// Effect: synchronizes the title.',
      '// Effect: synchronizes the title. Not a callback, ref callback or CSS because',
      '// Effect: synchronizes . Not a callback, ref callback or CSS because it is outside.',
      '// keeps the title in sync',
      '// Effect:',
    ])
      expect(
        effectCalls(ts, HOOK_FILE, hookSource(effect('useEffect', comment)))[0]
          .reason,
        comment,
      ).toBe(false);
  });
});

describe('isCheckedFile and isHookFile', () => {
  it('checks package source only, and leaves out tests, stories and specs', () => {
    expect(isCheckedFile(COMPONENT_FILE)).toBe(true);
    expect(isCheckedFile('packages/lab/src/a/b.mjs')).toBe(true);
    for (const file of [
      'packages/core/src/Button/Button.test.tsx',
      'packages/core/src/Button/__tests__/x.tsx',
      'packages/core/src/Button/Button.stories.tsx',
      'packages/core/src/Button/Button.spec.ts',
      'apps/docsite/src/x.tsx',
      'packages/core/README.md',
      // The record applies to Core and Lab only.
      'packages/richtext/src/internal/x.tsx',
      'packages/charts/src/marks/x.tsx',
      'packages/vega/src/x.tsx',
    ])
      expect(isCheckedFile(file), file).toBe(false);
  });

  it('calls a use<Name> module a hook file, and every other file a component file', () => {
    expect(isHookFile(HOOK_FILE)).toBe(true);
    expect(isHookFile('packages/core/src/Dialog/useDialogState.tsx')).toBe(
      true,
    );
    expect(isHookFile(COMPONENT_FILE)).toBe(false);
    expect(isHookFile('packages/core/src/utils/user.ts')).toBe(false);
  });
});

describe('approvedHooks', () => {
  it('reads only the names in the "Approved governing hooks:" sentence', () => {
    const record = `- **INV3a — Components hold no Effects.** A component file calls no \`useEffect\`,
  \`useLayoutEffect\`, \`useInsertionEffect\` or \`useIsomorphicLayoutEffect\`. Approved
  governing hooks: none. The owner's approval of a hook adds it here.`;
    expect(approvedHooks(record).size).toBe(0);
    expect([
      ...approvedHooks(
        record.replace(
          'hooks: none.',
          'hooks: `useDocumentTitle` and `useResizeObserver`.',
        ),
      ),
    ]).toEqual(['useDocumentTitle', 'useResizeObserver']);
    expect(approvedHooks('no sentence here').size).toBe(0);
  });
});

describe('newEffects (spec:architecture:react-component-runtime INV3, INV3a)', () => {
  it('fails an added useEffect in a component file, even with a reason comment', () => {
    const {flagged, failing} = check(
      {[COMPONENT_FILE]: componentSource('')},
      {[COMPONENT_FILE]: componentSource(effect('useEffect', REASON))},
    );
    expect(flagged.map(site => [site.file, site.hook, site.line])).toEqual([
      [COMPONENT_FILE, 'useEffect', 5],
    ]);
    expect(failing.map(site => site.fails)).toEqual(['component']);
  });

  it('fails an added Effect in a hook that already holds one without a reason comment, and passes it with one', () => {
    const base = {[HOOK_FILE]: hookSource(effect('useEffect', REASON))};
    expect(
      check(base, {
        [HOOK_FILE]: hookSource(
          `${effect('useEffect', REASON)}\n${effect('useLayoutEffect')}`,
        ),
      }).failing.map(site => site.fails),
    ).toEqual(['no-reason']);
    // A swap keeps the count, so it is not an added Effect.
    expect(
      check(base, {[HOOK_FILE]: hookSource(effect('useLayoutEffect'))}).flagged,
    ).toEqual([]);
    expect(
      check(base, {
        [HOOK_FILE]: hookSource(
          `${effect('useEffect', REASON)}\n${effect('useLayoutEffect', REASON)}`,
        ),
      }).failing,
    ).toEqual([]);
  });

  it('fails a new hook file that holds an Effect unless the record approves it', () => {
    const head = {[HOOK_FILE]: hookSource(effect('useEffect', REASON))};
    expect(check({}, head).failing.map(site => site.fails)).toEqual([
      'new-hook',
    ]);
    expect(check({}, head, new Set(['useDocumentTitle'])).failing).toEqual([]);
    // A hook that exists but held no Effect at the base is new to Effects too.
    expect(
      check({[HOOK_FILE]: hookSource('')}, head).failing.map(
        site => site.fails,
      ),
    ).toEqual(['new-hook']);
    // So is a hook renamed to a new name.
    expect(
      check(
        {
          'packages/core/src/hooks/useTitle.ts': hookSource(
            effect('useEffect', REASON),
          ),
        },
        {
          'packages/core/src/hooks/useTitle.ts': null,
          [HOOK_FILE]: hookSource(
            `${effect('useEffect', REASON)}\n${effect('useLayoutEffect', REASON)}`,
          ),
        },
      ).failing.map(site => [site.hook, site.fails]),
    ).toEqual([['useLayoutEffect', 'new-hook']]);
  });

  it('counts a call through an import alias', () => {
    const aliased = `import {useEffect as useMountEffect} from 'react';
export function Button() {
  useMountEffect(() => {}, []);
  return null;
}
`;
    expect(
      check(
        {[COMPONENT_FILE]: 'export function Button() {\n  return null;\n}\n'},
        {[COMPONENT_FILE]: aliased},
      ).failing.map(site => [site.hook, site.fails]),
    ).toEqual([['useEffect', 'component']]);
  });

  it('reads a reason comment wrapped over several lines or in a block, but only directly above the Effect', () => {
    const reasonOf = comment =>
      effectCalls(
        ts,
        HOOK_FILE,
        hookSource(`  ${comment}\n  useEffect(() => {}, []);`),
      )[0].reason;
    expect(
      reasonOf(
        '// Effect: synchronizes the document title. Not a callback, ref\n  // callback or CSS because the title lives outside React.',
      ),
    ).toBe(true);
    expect(
      reasonOf(
        '/* Effect: synchronizes the document title. Not a callback, ref callback\n     or CSS because the title lives outside React. */',
      ),
    ).toBe(true);
    // A blank line, or a block comment between the reason and the Effect,
    // leaves the Effect without its reason.
    expect(reasonOf(`${REASON}\n`)).toBe(false);
    expect(reasonOf(`${REASON}\n  /* a later note */`)).toBe(false);
  });

  it('flags the new call, not one that only moved or was reindented', () => {
    const base = {[HOOK_FILE]: hookSource(effect('useEffect', REASON))};
    const head = {
      [HOOK_FILE]: hookSource(
        `  if (true) {\n  ${effect('useEffect', REASON).replace(/\n/g, '\n  ')}\n  }\n${effect('useLayoutEffect')}`,
      ),
    };
    expect(
      check(base, head).flagged.map(site => [site.hook, site.fails]),
    ).toEqual([['useLayoutEffect', 'no-reason']]);
  });

  it('fails a file whose count rises while another file loses the same Effect (a move)', () => {
    const other = 'packages/core/src/Card/Card.tsx';
    const base = {
      [other]: `export function Card() {\n${effect()}\n  return null;\n}\n`,
      [COMPONENT_FILE]: componentSource(''),
    };
    const head = {
      [other]: 'export function Card() {\n  return null;\n}\n',
      [COMPONENT_FILE]: componentSource(effect()),
    };
    expect(check(base, head).failing.map(site => site.file)).toEqual([
      COMPONENT_FILE,
    ]);
  });

  it('passes a comment or a string that mentions useEffect, and a test or story file that adds one', () => {
    const head = {
      [COMPONENT_FILE]: componentSource(
        "    // useEffect(() => {}) would be wrong here\n    const note = 'useEffect()';",
      ),
      'packages/core/src/Button/Button.test.tsx': `test('x', () => { useEffect(() => {}); });\n`,
      'packages/core/src/Button/Button.stories.tsx': `export const S = () => { useEffect(() => {}); return null; };\n`,
    };
    expect(
      check({[COMPONENT_FILE]: componentSource('')}, head).flagged,
    ).toEqual([]);
  });

  it('passes a file that keeps its count, and a renamed file compared with its old path', () => {
    const base = {[COMPONENT_FILE]: componentSource(effect())};
    expect(
      check(base, {
        [COMPONENT_FILE]: componentSource(effect('useEffect', '// changed')),
      }).flagged,
    ).toEqual([]);
    expect(
      check(base, {
        [COMPONENT_FILE]: null,
        'packages/core/src/Button/ButtonBase.tsx': componentSource(effect()),
      }).flagged,
    ).toEqual([]);
  });
});

describe('the summary and the command', () => {
  it('annotates each failing site, lists every flagged one, and writes the record', () => {
    const r = repo(
      {
        [COMPONENT_FILE]: componentSource(''),
        [HOOK_FILE]: hookSource(effect('useLayoutEffect', REASON)),
      },
      {
        [COMPONENT_FILE]: componentSource(effect()),
        [HOOK_FILE]: hookSource(
          `${effect('useLayoutEffect', REASON)}\n${effect('useEffect', REASON)}`,
        ),
      },
    );
    const logged = [];
    const log = console.log;
    const write = process.stdout.write;
    console.log = line => logged.push(String(line));
    process.stdout.write = chunk => (logged.push(String(chunk)), true);
    try {
      const code = main(
        [
          '--base',
          r.base,
          '--head',
          r.head,
          '--cwd',
          r.dir,
          '--typescript',
          path.dirname(require.resolve('typescript/package.json')),
          '--summary',
          path.join(r.dir, 'summary.md'),
          '--out',
          path.join(r.dir, 'effects.json'),
        ],
        {},
      );
      expect(code).toBe(1);
      const text = logged.join('\n');
      expect(text).toContain(
        `::error file=${COMPONENT_FILE},line=4,title=New Effect::useEffect in ${COMPONENT_FILE}:4: a component file's Effect count cannot grow`,
      );
      expect(text).not.toContain(`::error file=${HOOK_FILE}`);
      const summary = fs.readFileSync(path.join(r.dir, 'summary.md'), 'utf8');
      expect(summary).toContain(
        `\`${HOOK_FILE}:8\` \`useEffect\` (file: 1 → 2): passes (reason comment present)`,
      );
      const record = JSON.parse(
        fs.readFileSync(path.join(r.dir, 'effects.json'), 'utf8'),
      );
      expect(record.flagged.map(site => [site.file, site.fails])).toEqual([
        [COMPONENT_FILE, 'component'],
        [HOOK_FILE, null],
      ]);
    } finally {
      console.log = log;
      process.stdout.write = write;
      r.cleanup();
    }
  });

  it("names the reason form, and says when it runs the pull request's own copy", () => {
    const summary = effectsSummary(
      [
        {
          file: HOOK_FILE,
          hook: 'useEffect',
          line: 3,
          fails: 'no-reason',
          baseCount: 0,
          headCount: 1,
        },
      ],
      {bootstrap: true},
    );
    expect(summary).toContain(RULES.reasonFormat);
    expect(summary).toContain(
      "The base has no copy of this check yet, so this run uses the pull request's own copy.",
    );
  });
});
