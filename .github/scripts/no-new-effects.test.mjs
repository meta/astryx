// Copyright (c) Meta Platforms, Inc. and affiliates.

import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import os from 'node:os';
import path from 'node:path';

import {describe, expect, it} from 'vitest';
import yaml from 'yaml';

import {
  RULES,
  approvedHooks,
  effectCalls,
  effectsSummary,
  isCheckedFile,
  isComponentSource,
  main,
  newEffects,
} from './no-new-effects.mjs';

const require = createRequire(import.meta.url);
const ts = require('typescript');

const HOOK_FILE = 'packages/core/src/hooks/useDocumentTitle.ts';
const COMPONENT_FILE = 'packages/core/src/Button/Button.tsx';
const MODULE_FILE = 'packages/core/src/utils/interactionModality.ts';
const REASON =
  '// Effect: synchronizes the document title. Not a callback, ref callback or CSS because the title lives outside React.';

const hookSource = (calls, name = 'useDocumentTitle') =>
  `import {useEffect, useLayoutEffect} from 'react';
export function ${name}(title: string) {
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
  it('counts calls, bare, as a property or through an import alias, and names each one’s hook', () => {
    const calls = effectCalls(
      ts,
      COMPONENT_FILE,
      componentSource(
        `${effect('useEffect', REASON)}\n    React.useLayoutEffect(() => {}, []);\n    useIsomorphicLayoutEffect(() => {}, []);`,
      ),
    );
    expect(calls.map(call => [call.hook, call.reason])).toEqual([
      ['useEffect', true],
      ['useLayoutEffect', false],
      ['useIsomorphicLayoutEffect', false],
    ]);
    const aliased = `import {useEffect as useMountEffect} from 'react';
export function useThing() {
  useMountEffect(() => {}, []);
}
`;
    expect(
      effectCalls(ts, MODULE_FILE, aliased).map(call => [
        call.hook,
        call.owner,
      ]),
    ).toEqual([['useEffect', 'useThing']]);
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
    for (const comment of [
      '// Effect: synchronizes the title.',
      '// Effect: synchronizes the title. Not a callback, ref callback or CSS because',
      '// keeps the title in sync',
      `${REASON}\n`,
      `${REASON}\n  /* a later note */`,
    ])
      expect(reasonOf(comment), comment).toBe(false);
  });
});

describe('isComponentSource', () => {
  it('calls a file a component file when its top level defines a component that returns JSX', () => {
    expect(isComponentSource(ts, COMPONENT_FILE, componentSource(''))).toBe(
      true,
    );
    expect(
      isComponentSource(
        ts,
        'packages/core/src/Card/Card.tsx',
        'export const Card = memo(forwardRef((props, ref) => <div ref={ref} />));\n',
      ),
    ).toBe(true);
    expect(
      isComponentSource(
        ts,
        'packages/core/src/Card/Card.tsx',
        'export default function () {\n  return <div />;\n}\n',
      ),
    ).toBe(true);
  });

  it('does not call a hook module, a `.ts` utility or a function that returns no JSX a component file', () => {
    expect(isComponentSource(ts, HOOK_FILE, hookSource(effect()))).toBe(false);
    expect(
      isComponentSource(
        ts,
        MODULE_FILE,
        'export function useInteractionModality() {\n  useEffect(() => {}, []);\n}\n',
      ),
    ).toBe(false);
    expect(
      isComponentSource(
        ts,
        'packages/core/src/Card/Slot.tsx',
        'export function Slot() {\n  return null;\n}\n',
      ),
    ).toBe(false);
    // A hook file stays a hook file when it defines a private helper component.
    expect(
      isComponentSource(
        ts,
        'packages/core/src/Layer/useLayer.tsx',
        'function ContextLayerSlot() {\n  return <div />;\n}\nexport function useLayer() {\n  return ContextLayerSlot;\n}\n',
      ),
    ).toBe(false);
  });
});

describe('isCheckedFile', () => {
  it('checks Core and Lab source only, and leaves out tests, stories and specs', () => {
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
    expect(
      check(base, {
        [HOOK_FILE]: hookSource(
          `${effect('useEffect', REASON)}\n${effect('useLayoutEffect', REASON)}`,
        ),
      }).failing,
    ).toEqual([]);
    // An Effect whose hook changes keeps its body, so it pairs as an edit and
    // is not an added Effect.
    expect(
      check(base, {[HOOK_FILE]: hookSource(effect('useLayoutEffect'))}).flagged,
    ).toEqual([]);
  });

  it('treats a hook module whose name does not start with use as a hook module, not a component file', () => {
    const source = calls =>
      `export function useInteractionModality() {\n${calls}\n}\n`;
    const base = {[MODULE_FILE]: source(effect('useEffect', REASON))};
    expect(
      check(base, {
        [MODULE_FILE]: source(
          `${effect('useEffect', REASON)}\n${effect('useLayoutEffect')}`,
        ),
      }).failing.map(site => site.fails),
    ).toEqual(['no-reason']);
    expect(
      check(base, {
        [MODULE_FILE]: source(
          `${effect('useEffect', REASON)}\n${effect('useLayoutEffect', REASON)}`,
        ),
      }).failing,
    ).toEqual([]);
  });

  it('fails an Effect in a hook that held none at the base unless the record approves the hook', () => {
    const head = {[HOOK_FILE]: hookSource(effect('useEffect', REASON))};
    // A new hook file.
    expect(check({}, head).failing.map(site => site.fails)).toEqual([
      'new-hook',
    ]);
    expect(check({}, head, new Set(['useDocumentTitle'])).failing).toEqual([]);
    // An existing hook with no Effect.
    expect(
      check({[HOOK_FILE]: hookSource('')}, head).failing.map(
        site => site.fails,
      ),
    ).toEqual(['new-hook']);
    // A hook renamed to a new name.
    expect(
      check(
        {[HOOK_FILE]: hookSource(effect('useEffect', REASON), 'useTitle')},
        {
          [HOOK_FILE]: hookSource(
            `${effect('useEffect', REASON)}\n${effect('useLayoutEffect', REASON)}`,
          ),
        },
      ).failing.map(site => [site.hook, site.fails]),
    ).toEqual([
      ['useEffect', 'new-hook'],
      ['useLayoutEffect', 'new-hook'],
    ]);
    // A new hook beside one that holds an Effect in the same file.
    const twoHooks = `${hookSource(effect('useEffect', REASON))}export function useOther() {\n${effect('useLayoutEffect', REASON)}\n}\n`;
    expect(
      check(
        {[HOOK_FILE]: hookSource(effect('useEffect', REASON))},
        {[HOOK_FILE]: twoHooks},
      ).failing.map(site => [site.owner, site.fails]),
    ).toEqual([['useOther', 'new-hook']]);
  });

  it('judges hook by hook: an Effect moved into a hook that held none counts there', () => {
    const file = calls =>
      `export function useA() {\n${calls.a}\n}\nexport function useB() {\n${calls.b}\n}\n`;
    expect(
      check(
        {[HOOK_FILE]: file({a: effect('useEffect', REASON), b: ''})},
        {[HOOK_FILE]: file({a: '', b: effect('useEffect', REASON)})},
      ).failing.map(site => [site.owner, site.fails]),
    ).toEqual([['useB', 'new-hook']]);
  });

  it('does not blame an edited Effect for the one a pull request adds', () => {
    const base = {[HOOK_FILE]: hookSource(effect('useEffect'))};
    const edited = effect('useEffect').replace(
      'document.title = title;',
      'document.title = `${title}!`;',
    );
    expect(
      check(base, {
        [HOOK_FILE]: hookSource(
          `${edited}\n${effect('useLayoutEffect', REASON)}`,
        ),
      }).flagged.map(site => [site.hook, site.fails]),
    ).toEqual([['useLayoutEffect', null]]);
  });

  it("judges a hook's Effect by the hook rules in a hook file that defines a helper component", () => {
    const file = 'packages/core/src/Layer/useLayer.tsx';
    const source = calls =>
      `function ContextLayerSlot() {\n  return <div />;\n}\nexport function useLayer() {\n${calls}\n  return ContextLayerSlot;\n}\n`;
    expect(
      check(
        {[file]: source(effect('useEffect', REASON))},
        {
          [file]: source(
            `${effect('useEffect', REASON)}\n${effect('useLayoutEffect')}`,
          ),
        },
      ).failing.map(site => [site.owner, site.fails]),
    ).toEqual([['useLayer', 'no-reason']]);
  });

  it("counts an Effect in a hook file's private helper component as a helper component Effect", () => {
    const file = 'packages/core/src/Table/useTableRowExpansion.tsx';
    const source = calls =>
      `function PanelDividerModeWatch() {\n${calls}\n  return <div />;\n}\nexport function useTableRowExpansion() {\n  return PanelDividerModeWatch;\n}\n`;
    expect(
      check(
        {[file]: source('')},
        {[file]: source(effect('useEffect', REASON))},
      ).failing.map(site => site.fails),
    ).toEqual(['helper']);
    // A helper that renders nothing but is rendered as a JSX tag is a
    // component too, and so is one that renders through createElement.
    const watcher = calls =>
      `function Watch() {\n${calls}\n  return null;\n}\nexport function useThing() {\n  return <Watch />;\n}\n`;
    const created = calls =>
      `function Slot() {\n${calls}\n  return React.createElement('div');\n}\nexport function useThing() {\n  return Slot;\n}\n`;
    for (const source of [watcher, created])
      expect(
        check(
          {[file]: source('')},
          {[file]: source(effect('useEffect', REASON))},
        ).failing.map(site => site.fails),
      ).toEqual(['helper']);
  });

  it('counts an Effect called through a local forwarder', () => {
    for (const forwarder of [
      "const useIso = typeof window !== 'undefined' ? useLayoutEffect : useEffect;\n",
      'const sync = React.useEffect;\n',
      'const {useEffect: sync} = React;\n',
    ]) {
      const call = forwarder.includes('useIso') ? 'useIso' : 'sync';
      expect(
        check(
          {[COMPONENT_FILE]: componentSource('')},
          {
            [COMPONENT_FILE]:
              forwarder + componentSource(`    ${call}(() => {}, []);`),
          },
        ).failing.map(site => site.fails),
        forwarder,
      ).toEqual(['component']);
    }
    expect(
      check(
        {[COMPONENT_FILE]: componentSource('')},
        {
          [COMPONENT_FILE]: componentSource(
            "    React['useEffect'](() => {}, []);",
          ),
        },
      ).failing.map(site => site.fails),
    ).toEqual(['component']);
  });

  it('passes a hook file renamed with its hook name unchanged', () => {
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
      ).failing,
    ).toEqual([]);
  });

  it('fails a file whose count rises while another file loses the same Effect (a move)', () => {
    const other = 'packages/core/src/Card/Card.tsx';
    const base = {
      [other]: `export function Card() {\n${effect()}\n  return <div />;\n}\n`,
      [COMPONENT_FILE]: componentSource(''),
    };
    const head = {
      [other]: 'export function Card() {\n  return <div />;\n}\n',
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

  it('fails a different Effect that replaces an existing one, in a component file and in a hook', () => {
    const listener = (event, reason = '') =>
      `${reason ? `  ${reason}\n` : ''}  useEffect(() => {\n    window.addEventListener('${event}', onScroll);\n    return () => window.removeEventListener('${event}', onScroll);\n  }, [onScroll]);`;
    const other = (reason = '') =>
      `${reason ? `  ${reason}\n` : ''}  useLayoutEffect(() => {\n    document.title = label;\n  }, [label]);`;
    expect(
      check(
        {[COMPONENT_FILE]: componentSource(listener('scroll'))},
        {[COMPONENT_FILE]: componentSource(other())},
      ).failing.map(site => [site.hook, site.fails]),
    ).toEqual([['useLayoutEffect', 'component']]);
    expect(
      check(
        {[HOOK_FILE]: hookSource(listener('scroll', REASON))},
        {[HOOK_FILE]: hookSource(other())},
      ).failing.map(site => [site.hook, site.fails]),
    ).toEqual([['useLayoutEffect', 'no-reason']]);
  });

  it('judges an Effect outside every hook in a file that is not a component file as a component Effect', () => {
    const file = 'packages/core/src/Input/InputClearButton.tsx';
    const source = calls =>
      `export function InputClearButton(props) {\n${calls}\n  return renderButton(props);\n}\n`;
    expect(
      check(
        {[file]: source('')},
        {[file]: source(effect('useEffect', REASON))},
      ).failing.map(site => site.fails),
    ).toEqual(['no-hook']);
  });

  it('calls a file whose PascalCase variable a JSX tag renders a component file', () => {
    const file = 'packages/core/src/Layer/LayerWatch.tsx';
    const source = calls =>
      `const Watch = () => {\n${calls}\n  return null;\n};\nexport function useWatch() {\n  return <Watch />;\n}\n`;
    expect(
      check(
        {[file]: source('')},
        {[file]: source(effect('useEffect', REASON))},
      ).failing.map(site => site.fails),
    ).toEqual(['component']);
  });

  it('fails an Effect moved into a new hook inside a component file', () => {
    const file = 'packages/core/src/Foo/Foo.tsx';
    const before = `export function Foo({title}) {\n${effect('useEffect')}\n  return <div />;\n}\n`;
    const after = `function useFooTitle(title) {\n${effect('useEffect')}\n}\nexport function Foo({title}) {\n  useFooTitle(title);\n  return <div />;\n}\n`;
    expect(
      check({[file]: before}, {[file]: after}).failing.map(site => [
        site.owner,
        site.fails,
      ]),
    ).toEqual([['useFooTitle', 'new-hook']]);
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
        `::error file=${COMPONENT_FILE},line=4,title=New Effect::useEffect in ${COMPONENT_FILE}:4: a component file takes no new Effect`,
      );
      expect(text).not.toContain(`::error file=${HOOK_FILE}`);
      const summary = fs.readFileSync(path.join(r.dir, 'summary.md'), 'utf8');
      expect(summary).toContain(
        `\`${HOOK_FILE}:8\` \`useEffect\` in \`useDocumentTitle\` (file: 1 → 2): passes (reason comment present)`,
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

  describe('the approved list', () => {
    const RECORD = 'docs/architecture/react-component-runtime.md';
    const approving = hooks => `Approved governing hooks: ${hooks}.\n`;
    // Runs the command the way CI does: the record files are read from paths
    // (the base's checkout and main's tip), never from the head commit.
    const run = (r, records) => {
      const args = [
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
      ];
      for (const [flag, text] of Object.entries(records)) {
        const file = path.join(r.dir, `${flag}.md`);
        if (text != null) fs.writeFileSync(file, text);
        args.push(`--${flag}`, file);
      }
      const log = console.log;
      const write = process.stdout.write;
      console.log = () => {};
      process.stdout.write = () => true;
      try {
        return main(args, {});
      } finally {
        console.log = log;
        process.stdout.write = write;
      }
    };
    const newHook = (extraHead = {}) =>
      repo(
        {[HOOK_FILE]: hookSource('')},
        {[HOOK_FILE]: hookSource(effect('useEffect', REASON)), ...extraHead},
      );

    it("passes a hook main's tip approves when the base predates the approval", () => {
      const r = newHook();
      try {
        expect(
          run(r, {
            record: approving('none'),
            'record-main': approving('`useDocumentTitle`'),
          }),
        ).toBe(0);
      } finally {
        r.cleanup();
      }
    });

    it('still fails a hook that only the head adds to the record', () => {
      const r = newHook({[RECORD]: approving('`useDocumentTitle`')});
      try {
        expect(
          run(r, {record: approving('none'), 'record-main': approving('none')}),
        ).toBe(1);
      } finally {
        r.cleanup();
      }
    });

    it("keeps the base's list alone when main's tip is not read", () => {
      const approved = newHook();
      const unapproved = newHook();
      try {
        expect(run(approved, {record: approving('`useDocumentTitle`')})).toBe(
          0,
        );
        expect(run(unapproved, {record: approving('none')})).toBe(1);
        expect(
          run(unapproved, {record: approving('none'), 'record-main': null}),
        ).toBe(1);
      } finally {
        approved.cleanup();
        unapproved.cleanup();
      }
    });
  });

  describe('the workflow job', () => {
    const job = yaml.parse(
      fs.readFileSync(new URL('../workflows/ci.yml', import.meta.url), 'utf8'),
    ).jobs['no-new-effects'];
    const script = job.steps.find(
      step => step.name === 'Check for new Effects',
    ).run;

    it("passes main's record and, for a base that predates it, main's copy of the check", () => {
      expect(script).toContain(
        'git show origin/main:docs/architecture/react-component-runtime.md > "$RUNNER_TEMP/record-main.md"',
      );
      expect(script).toContain(
        'record_main=(--record-main "$RUNNER_TEMP/record-main.md")',
      );
      expect(script).toMatch(
        /if \[ "\$\{#record_main\[@\]\}" -gt 0 \] && \[ -z "\$bootstrap" \] && ! grep -q -- '--record-main' "\$script"; then\s+if git show origin\/main:\.github\/scripts\/no-new-effects\.mjs > "\$RUNNER_TEMP\/no-new-effects-main\.mjs" &&\s+grep -q -- '--record-main' "\$RUNNER_TEMP\/no-new-effects-main\.mjs"; then\s+script=\$RUNNER_TEMP\/no-new-effects-main\.mjs/,
      );
      expect(script).toContain('"${record_main[@]}"');
    });

    it('takes the script from the head only for the pull request that adds it', () => {
      const fromHead = script
        .split('\n')
        .filter(line => line.includes('"$HEAD_SHA:$script"'));
      expect(fromHead.map(line => line.trim())).toEqual([
        'if ! git cat-file -e "$HEAD_SHA:$script" 2>/dev/null; then',
        'git show "$HEAD_SHA:$script" > "$RUNNER_TEMP/no-new-effects.mjs"',
      ]);
      expect(script).not.toMatch(/HEAD_SHA:docs\//);
    });

    it('knows --record-main, so a later base runs its own copy', () => {
      expect(
        fs.readFileSync(
          new URL('./no-new-effects.mjs', import.meta.url),
          'utf8',
        ),
      ).toContain('--record-main');
    });
  });

  it("names the reason form, and says when it runs the pull request's own copy", () => {
    const summary = effectsSummary(
      [
        {
          file: HOOK_FILE,
          hook: 'useEffect',
          line: 3,
          owner: 'useDocumentTitle',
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
