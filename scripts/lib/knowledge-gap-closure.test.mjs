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
} from './knowledge-gap-closure.mjs';

describe('expandClaimIds', () => {
  it('reads single ids, lists and ranges', () => {
    expect(expandClaimIds('FR5–FR8')).toEqual(['FR5', 'FR6', 'FR7', 'FR8']);
    expect(expandClaimIds('FR4, FR6 and INV2')).toEqual(['FR4', 'FR6', 'INV2']);
    expect(expandClaimIds('FR1-3')).toEqual(['FR1', 'FR2', 'FR3']);
    expect(expandClaimIds('AR1')).toEqual(['AR1']);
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

  it('reads no bare id without a folder record', () => {
    expect(claimsInTitle("it('works (FR1)', () => {")).toEqual([]);
  });
});

describe('gapLinesFor', () => {
  it('finds a requirement gap and a verification row whose cell starts with a gap', () => {
    const content = [
      '- FR2 gap: the menu opens at the top.',
      '| FR6 | Evidence gap: no test asserts size precedence |',
      '| FR7 | `Stack.test.tsx` size cases; no gap: here |',
      '| FR1, FR6 | Gap: covered elsewhere |',
    ].join('\n');
    expect(gapLinesFor(content, 'FR2').map(g => g.line)).toEqual([1]);
    expect(gapLinesFor(content, 'FR6').map(g => g.line)).toEqual([2, 4]);
    expect(gapLinesFor(content, 'FR7')).toEqual([]);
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

  it('passes when the change deletes or edits the gap line', () => {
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

  it('says so when the base cannot be read', () => {
    const {root} = repo({[record]: '\n'});
    expect(
      gapLinesLeftByTests(root, 'no-such-ref', index(root)).skipped,
    ).toMatch(/Gap-line check skipped/);
  });
});
