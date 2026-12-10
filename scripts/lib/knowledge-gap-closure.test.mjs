// Copyright (c) Meta Platforms, Inc. and affiliates.

import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {describe, expect, it} from 'vitest';
import {
  claimsInTitle,
  expandClaimIds,
  gapLinesFor,
  gapLinesLeftByTests,
  testTitleNodes,
  testTitles,
} from './knowledge-gap-closure.mjs';

describe('expandClaimIds', () => {
  it('reads single ids, lists and ranges', () => {
    expect(expandClaimIds('FR5–FR8')).toEqual(['FR5', 'FR6', 'FR7', 'FR8']);
    expect(expandClaimIds('FR4, FR6 and INV2')).toEqual(['FR4', 'FR6', 'INV2']);
    expect(expandClaimIds('FR1-3')).toEqual(['FR1', 'FR2', 'FR3']);
    expect(expandClaimIds('AR1')).toEqual(['AR1']);
    expect(expandClaimIds('ORD2 and DEC-free')).toEqual(['ORD2']);
    expect(expandClaimIds('DEC-5 and DEC-7')).toEqual(['DEC5', 'DEC7']);
    expect(expandClaimIds('FR1, FR2, and FR6')).toEqual(['FR1', 'FR2', 'FR6']);
    expect(expandClaimIds('FR1, 6 sizes')).toEqual(['FR1']);
  });
});

describe('claimsInTitle', () => {
  it('reads a qualified claim, and bare ids for the folder record', () => {
    expect(
      claimsInTitle(
        "it('keeps one Tab stop (spec:AST-085 FR1)', () => {",
        'component:SegmentedControl',
      ),
    ).toEqual([{record: 'spec:AST-085', id: 'FR1'}]);
    expect(
      claimsInTitle(
        "describe('target, size and ref (FR1, FR6)', () => {",
        'component:SegmentedControl',
      ),
    ).toEqual([
      {record: 'component:SegmentedControl', id: 'FR1'},
      {record: 'component:SegmentedControl', id: 'FR6'},
    ]);
  });

  it('reads a spec cited without its prefix as that spec', () => {
    expect(
      claimsInTitle('keeps one Tab stop (AST-085 FR2)', 'component:TimeInput'),
    ).toEqual([{record: 'spec:AST-085', id: 'FR2'}]);
  });

  it('reads a serial-comma list as one citation', () => {
    expect(
      claimsInTitle(
        'covers it (spec:AST-085 FR1, FR2, and FR6)',
        'component:X',
      ),
    ).toEqual([
      {record: 'spec:AST-085', id: 'FR1'},
      {record: 'spec:AST-085', id: 'FR2'},
      {record: 'spec:AST-085', id: 'FR6'},
    ]);
  });

  it('reads no bare id without a folder record', () => {
    expect(claimsInTitle("it('works (FR1)', () => {")).toEqual([]);
  });
});

describe('testTitles', () => {
  it('reads test calls, .each tables of any length and wrapped titles, never a method', () => {
    const rows = Array.from(
      {length: 600},
      (_, i) => `  ['row ${i}', ${i}],`,
    ).join('\n');
    const source = [
      "it('plain (FR1)', () => {});",
      `it.each([\n${rows}\n])('table (FR2)', () => {});`,
      "test.each`\n  a | b\n`('template (FR3)', () => {});",
      "describe.skip(\n  'wrapped (FR4)',\n  () => {},\n);",
      "const ok = pattern.test('not a title (FR5)');",
      "expect(re.test('also not (FR6)')).toBe(true);",
    ].join('\n');
    expect(source.length).toBeGreaterThan(4000);
    expect(testTitles(source)).toEqual([
      'plain (FR1)',
      'table (FR2)',
      'template (FR3)',
      'wrapped (FR4)',
    ]);
  });

  it('reads a .ts file as TypeScript, and skips placeholders and expected failures', () => {
    const source = [
      'const id = <T>(value: T) => value;',
      "it('size (FR6)', () => {});",
      "it.todo('later (FR7)');",
      "it.fails('known bug (FR8)', () => {});",
    ].join('\n');
    expect(testTitles(source, 'Stack.test.ts')).toEqual(['size (FR6)']);
  });

  it('reads Playwright suites and curried forms, and skips comments', () => {
    const source = [
      "test.describe('suite (FR1)', () => {});",
      "it.skipIf(slow)('conditional (FR2)', () => {});",
      "it.for([[1]])('table (FR3)', () => {});",
      "it.each([\n  ['a'], // it's a comment with an apostrophe\n])('each (FR4)', () => {});",
      "// it('commented out (FR5)', () => {});",
    ].join('\n');
    expect(testTitleNodes(source)).toEqual([
      {title: 'suite (FR1)', line: 1},
      {title: 'conditional (FR2)', line: 2},
      {title: 'table (FR3)', line: 3},
      {title: 'each (FR4)', line: 6},
    ]);
  });
});

describe('gapLinesFor', () => {
  it('finds requirement gaps and verification rows with a gap at a sentence start', () => {
    const content = [
      '- FR2 gap: the menu opens at the top.',
      '| FR6 | Evidence gap: no test asserts size precedence |',
      '| FR7 | `Stack.test.tsx` size cases; uses a gap: token |',
      '| FR1, FR6 | Gap: covered elsewhere |',
      '| FR1, AR1 | tests | states | Lost semantics fails. Evidence gap: no test asserts the target. |',
      '| FR8 (outer size) | x | Gap: none yet |',
      '| FR3 (size and disabled) | x | Gap: none yet |',
    ].join('\n');
    expect(gapLinesFor(content, 'FR2').map(g => [g.line, g.strict])).toEqual([
      [1, false],
    ]);
    expect(gapLinesFor(content, 'FR6').map(g => g.line)).toEqual([2, 4]);
    expect(gapLinesFor(content, 'FR7')).toEqual([]);
    expect(gapLinesFor(content, 'FR1').map(g => [g.line, g.strict])).toEqual([
      [4, true],
      [5, false],
    ]);
    expect(gapLinesFor(content, 'FR8').map(g => g.line)).toEqual([6]);
    expect(gapLinesFor(content, 'FR3').map(g => g.line)).toEqual([7]);
    expect(
      gapLinesFor('| FR9 | `X.test.tsx` cases | Gap: no nested case |', 'FR9'),
    ).toEqual([expect.objectContaining({strict: false})]);
    expect(
      gapLinesFor(
        '| FR9 | `X.test.tsx` cases (evidence gap: no nested case) |',
        'FR9',
      ),
    ).toEqual([]);
  });

  it('warns, and does not fail, on a part-labelled row or beside a row with evidence', () => {
    const content = [
      '| Claim | Statement |',
      '| ----- | --------- |',
      '| FR9   | Size resolves from the prop. |',
      '',
      '| Contract             | Verification                 |',
      '| -------------------- | ---------------------------- |',
      '| FR8 (hide and delay) | Gap: no delay case           |',
      '| FR8 (outer size)     | `Button.test.tsx` size cases |',
      '| FR9                  | Gap: no case                 |',
    ].join('\n');
    expect(gapLinesFor(content, 'FR8')).toEqual([
      expect.objectContaining({line: 7, strict: false}),
    ]);
    expect(gapLinesFor(content, 'FR9')).toEqual([
      expect.objectContaining({line: 9, strict: true}),
    ]);
    expect(
      gapLinesFor('| DEC-1 | Evidence gap: no test yet |', 'DEC1'),
    ).toHaveLength(1);
  });
});

describe('gapLinesLeftByTests', () => {
  function repo(files) {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'gap-closure-'));
    const run = (...args) =>
      execFileSync('git', args, {cwd: root, stdio: 'ignore'});
    run('init', '-q');
    run('config', 'user.email', 't@example.com');
    run('config', 'user.name', 't');
    const write = entries => {
      for (const [file, text] of Object.entries(entries)) {
        fs.mkdirSync(path.dirname(path.join(root, file)), {recursive: true});
        fs.writeFileSync(path.join(root, file), text);
      }
      run('add', '-A');
      run('commit', '-q', '-m', 'c');
    };
    write(files);
    return {root, write};
  }
  const record = path.join('docs/specs/components/Stack/Stack.spec.md');
  const index = root => ({
    byId: new Map([
      [
        'component:Stack',
        {
          path: record,
          content: fs.readFileSync(path.join(root, record), 'utf8'),
        },
      ],
    ]),
  });

  it('fails a gap line that stays while a new test cites its claim', () => {
    const {root, write} = repo({
      [record]: '| FR6 | Evidence gap: no test asserts size precedence |\n',
      'packages/core/src/Stack/Stack.test.tsx': '\n',
    });
    write({
      'packages/core/src/Stack/Stack.test.tsx':
        "it('puts size first (FR6)', () => {});\n",
    });
    const {problems} = gapLinesLeftByTests(root, 'HEAD~1', index(root));
    expect(problems).toEqual([
      expect.stringContaining('Stack.spec.md:1: a gap line for FR6 stays'),
    ]);
  });

  it('reads an .each table title and a title on the line after the call', () => {
    for (const body of [
      "it.each([\n  ['sm'],\n  ['lg'],\n])('resolves %s (FR6)', () => {});\n",
      "it(\n  'resolves the size (FR6)',\n  () => {},\n);\n",
    ]) {
      const {root, write} = repo({
        [record]: '| FR6 | Gap: no size precedence. |\n',
        'packages/core/src/Stack/Stack.test.tsx': '\n',
      });
      write({'packages/core/src/Stack/Stack.test.tsx': body});
      expect(
        gapLinesLeftByTests(root, 'HEAD~1', index(root)).problems,
      ).toHaveLength(1);
    }
  });

  it('does not count a reworded or moved title, or a RegExp.test string', () => {
    const {root, write} = repo({
      [record]: '| FR6 | Gap: no size precedence. |\n',
      'packages/core/src/Stack/Stack.test.tsx':
        "describe('target, size and ref (FR6)', () => {});\n",
      'packages/core/src/Stack/Stack.size.test.tsx': '\n',
    });
    write({
      'packages/core/src/Stack/Stack.test.tsx': '\n',
      'packages/core/src/Stack/Stack.size.test.tsx':
        "describe('size and ref (FR6)', () => {});\nconst ok = /x/.test('a (FR6)');\n",
    });
    expect(gapLinesLeftByTests(root, 'HEAD~1', index(root)).problems).toEqual(
      [],
    );
  });

  it('does not charge a moved test file for titles it already had', () => {
    const {root, write} = repo({
      [record]: '| FR6 | Gap: no size precedence. |\n',
      'packages/core/src/Stack/Stack.test.tsx':
        "it('puts size first (FR6)', () => {});\nit('a', () => {});\nit('b', () => {});\n",
    });
    fs.mkdirSync(path.join(root, 'packages/core/src/Stack/__tests__'), {
      recursive: true,
    });
    fs.renameSync(
      path.join(root, 'packages/core/src/Stack/Stack.test.tsx'),
      path.join(root, 'packages/core/src/Stack/__tests__/Stack.test.tsx'),
    );
    write({});
    expect(gapLinesLeftByTests(root, 'HEAD~1', index(root)).problems).toEqual(
      [],
    );
  });

  it('passes when the change deletes the gap line', () => {
    const {root, write} = repo({
      [record]: '| FR6 | Gap: no size precedence. |\n| FR7 | Gap: other. |\n',
      'packages/core/src/Stack/Stack.test.tsx': '\n',
    });
    write({
      [record]: '| FR7 | Gap: other. |\n',
      'packages/core/src/Stack/Stack.test.tsx':
        "it('puts size first (FR6)', () => {});\n",
    });
    expect(gapLinesLeftByTests(root, 'HEAD~1', index(root)).problems).toEqual(
      [],
    );
  });

  it('passes when the change edits the gap line', () => {
    const {root, write} = repo({
      [record]: '| FR6 | Evidence gap: no test asserts size precedence |\n',
      'packages/core/src/Stack/Stack.test.tsx': '\n',
    });
    write({
      [record]: '| FR6 | Evidence gap: no test asserts nested precedence |\n',
      'packages/core/src/Stack/Stack.test.tsx':
        "it('puts size first (FR6)', () => {});\n",
    });
    expect(gapLinesLeftByTests(root, 'HEAD~1', index(root)).problems).toEqual(
      [],
    );
  });

  it('passes a test that cites a claim with no gap line', () => {
    const {root, write} = repo({
      [record]: '| FR6 | `Stack.test.tsx` size cases |\n',
      'packages/core/src/Stack/Stack.test.tsx': '\n',
    });
    write({
      'packages/core/src/Stack/Stack.test.tsx':
        "it('puts size first (FR6)', () => {});\n",
    });
    expect(gapLinesLeftByTests(root, 'HEAD~1', index(root)).problems).toEqual(
      [],
    );
  });

  it('warns, and does not fail, on a gap that starts a later sentence of a cell', () => {
    const {root, write} = repo({
      [record]:
        '| FR6 | tests | Lost size fails. Evidence gap: no nested case. |\n',
      'packages/core/src/Stack/Stack.test.tsx': '\n',
    });
    write({
      'packages/core/src/Stack/Stack.test.tsx':
        "it('puts size first (FR6)', () => {});\n",
    });
    const result = gapLinesLeftByTests(root, 'HEAD~1', index(root));
    expect(result.problems).toEqual([]);
    expect(result.warnings).toEqual([
      expect.stringContaining('the gap for FR6 may be closed'),
    ]);
  });

  it('warns, and does not fail, on a requirement gap', () => {
    const {root, write} = repo({
      [record]: '- FR6 gap: a nested provider is ignored.\n',
      'packages/core/src/Stack/Stack.test.tsx': '\n',
    });
    write({
      'packages/core/src/Stack/Stack.test.tsx':
        "it('puts size first (FR6)', () => {});\n",
    });
    const result = gapLinesLeftByTests(root, 'HEAD~1', index(root));
    expect(result.problems).toEqual([]);
    expect(result.warnings).toHaveLength(1);
  });

  it('reads bare ids only in a test file named for its record', () => {
    const {root, write} = repo({
      [record]: '| FR6 | Gap: no size precedence. |\n',
      'packages/core/src/Stack/StackGroupTracking.test.tsx': '\n',
    });
    write({
      'packages/core/src/Stack/StackGroupTracking.test.tsx':
        "it('tracks the group (FR6)', () => {});\n",
    });
    expect(gapLinesLeftByTests(root, 'HEAD~1', index(root)).problems).toEqual(
      [],
    );
  });

  it('fails a gap row that only Prettier re-padded', () => {
    const {root, write} = repo({
      [record]:
        '| FR6  | Gap: no size precedence. |\n| FR7  | ok                       |\n',
      'packages/core/src/Stack/Stack.test.tsx': '\n',
    });
    write({
      [record]:
        '| FR6               | Gap: no size precedence. |\n| FR7 widened label | ok                       |\n',
      'packages/core/src/Stack/Stack.test.tsx':
        "it('puts size first (FR6)', () => {});\n",
    });
    expect(
      gapLinesLeftByTests(root, 'HEAD~1', index(root)).problems,
    ).toHaveLength(1);
  });

  it('does not count a test replaced by another for the same claim', () => {
    const {root, write} = repo({
      [record]: '| FR6 | Gap: no size precedence. |\n',
      'packages/core/src/Stack/Stack.test.tsx':
        "it('old size case (FR6)', () => {});\n",
    });
    write({
      'packages/core/src/Stack/Stack.test.tsx':
        "it('new size case (FR6)', () => {});\n",
    });
    expect(gapLinesLeftByTests(root, 'HEAD~1', index(root)).problems).toEqual(
      [],
    );
  });

  it('does not count a commented-out test or a count after an id', () => {
    const {root, write} = repo({
      [record]: '| FR6 | Gap: no size precedence. |\n',
      'packages/core/src/Stack/Stack.test.tsx': '\n',
    });
    write({
      'packages/core/src/Stack/Stack.test.tsx':
        "// it('puts size first (FR6)', () => {});\nit('renders (FR1, 6 sizes)', () => {});\n",
    });
    expect(gapLinesLeftByTests(root, 'HEAD~1', index(root)).problems).toEqual(
      [],
    );
  });

  it('reads a Playwright suite title', () => {
    const {root, write} = repo({
      [record]: '| FR6 | Gap: no size precedence. |\n',
      'packages/core/src/Stack/Stack.browser.spec.ts': '\n',
    });
    write({
      'packages/core/src/Stack/Stack.browser.spec.ts':
        "test.describe('size precedence (FR6)', () => {});\n",
    });
    expect(
      gapLinesLeftByTests(root, 'HEAD~1', index(root)).problems,
    ).toHaveLength(1);
  });

  it('does not read a method named test as a title', () => {
    const {root, write} = repo({
      [record]: '| FR6 | Gap: no size precedence. |\n',
      'packages/core/src/Stack/Stack.test.tsx': '\n',
    });
    write({
      'packages/core/src/Stack/Stack.test.tsx':
        "const ok = pattern.test('a (FR6)');\n",
    });
    expect(gapLinesLeftByTests(root, 'HEAD~1', index(root)).problems).toEqual(
      [],
    );
  });

  it('says so when the base cannot be read', () => {
    const {root} = repo({[record]: '\n'});
    expect(
      gapLinesLeftByTests(root, 'no-such-ref', index(root)).skipped,
    ).toMatch(/Gap-line check skipped/);
  });
});
