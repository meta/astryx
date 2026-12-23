// Copyright (c) Meta Platforms, Inc. and affiliates.

import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {describe, expect, it} from 'vitest';
import {
  changedSince,
  checkBaseline,
  entriesAt,
  grownEntries,
} from './rule-baseline.mjs';

const listed = {
  'packages/core/src/A.tsx': ['AST-001', 'AST-001', 'FR3'],
  'packages/core/src/B.tsx': ['#1234'],
};

describe('checkBaseline', () => {
  it('passes when a baselined site is removed, with allowStale', () => {
    const found = {
      'packages/core/src/A.tsx': ['AST-001', 'FR3'],
      'packages/core/src/B.tsx': ['#1234'],
    };
    expect(checkBaseline(listed, found, {allowStale: true})).toEqual({
      ok: true,
      stale: 1,
    });
  });

  it('passes when every site in a file is removed, with allowStale', () => {
    const found = {'packages/core/src/A.tsx': ['AST-001', 'AST-001', 'FR3']};
    expect(checkBaseline(listed, found, {allowStale: true})).toEqual({
      ok: true,
      stale: 1,
    });
  });

  it('fails on a site the baseline does not list, with allowStale', () => {
    for (const found of [
      {...listed, 'packages/core/src/C.tsx': ['AST-002']},
      {...listed, 'packages/core/src/B.tsx': ['#1234', '#1234']},
      {...listed, 'packages/core/src/B.tsx': ['#1234', 'DEC-4']},
    ]) {
      expect(checkBaseline(listed, found, {allowStale: true}).ok).toBe(false);
    }
  });

  it('still needs an exact match without allowStale', () => {
    const found = {
      'packages/core/src/A.tsx': ['AST-001', 'FR3'],
      'packages/core/src/B.tsx': ['#1234'],
    };
    expect(checkBaseline(listed, found)).toEqual({ok: false, stale: 0});
    expect(checkBaseline(listed, listed)).toEqual({ok: true, stale: 0});
  });
});

describe('a site a change adds against its merge base', () => {
  // A cleanup removed `FR3` from A and a quote block from B, and left their
  // entries: both are stale. A later change adds the same kinds back.
  const listedNow = {
    'packages/core/src/A.tsx': ['FR3'],
    'packages/core/src/B.ts': ['INV1', 'spec quote'],
  };
  const atBase = {
    'packages/core/src/A.tsx': [],
    'packages/core/src/B.ts': ['INV1'],
  };
  const now = {
    'packages/core/src/A.tsx': ['FR3'],
    'packages/core/src/B.ts': ['INV1', 'spec quote'],
  };

  it('is allowed by the stale entries alone', () => {
    expect(checkBaseline(listedNow, now, {allowStale: true}).ok).toBe(true);
  });

  it('is found against the merge base, in each file', () => {
    expect(grownEntries(atBase, now)).toEqual([
      {file: 'packages/core/src/A.tsx', entry: 'FR3', added: 1},
      {file: 'packages/core/src/B.ts', entry: 'spec quote', added: 1},
    ]);
  });

  it('is not found for a site the merge base had, removed or moved within its file', () => {
    expect(
      grownEntries(
        {
          'packages/core/src/A.tsx': ['FR3', 'FR3'],
          'packages/core/src/B.ts': ['INV1'],
        },
        {
          'packages/core/src/A.tsx': ['FR3'],
          'packages/core/src/B.ts': ['INV1'],
        },
      ),
    ).toEqual([]);
  });

  it('lists a file the working tree changes, before it is committed', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'rule-baseline-'));
    const git = (...args) =>
      execFileSync('git', ['-C', root, ...args], {encoding: 'utf8'});
    try {
      git('init', '-q');
      fs.writeFileSync(path.join(root, 'A.tsx'), '// one\n');
      fs.writeFileSync(path.join(root, 'B.tsx'), '// two\n');
      git('add', '-A');
      git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'base');
      const base = git('rev-parse', 'HEAD').trim();
      fs.writeFileSync(path.join(root, 'A.tsx'), '// one, see FR3\n');
      expect(changedSince(root, base)).toEqual(['A.tsx']);
    } finally {
      fs.rmSync(root, {recursive: true, force: true});
    }
  });

  it('reads each file as the merge base has it, and a new file has none', async () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'rule-baseline-'));
    const git = (...args) =>
      execFileSync('git', ['-C', root, ...args], {encoding: 'utf8'});
    const write = (file, text) => {
      fs.mkdirSync(path.dirname(path.join(root, file)), {recursive: true});
      fs.writeFileSync(path.join(root, file), text);
    };
    try {
      git('init', '-q');
      write('packages/core/src/A.tsx', '// see FR3\n// and FR3\n');
      git('add', '-A');
      git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'base');
      const base = git('rev-parse', 'HEAD').trim();
      write('packages/core/src/A.tsx', '// nothing cited\n');
      const seen = [];
      const entries = await entriesAt({
        root,
        ref: base,
        files: ['packages/core/src/A.tsx', 'packages/core/src/New.tsx'],
        lintText: async (text, filePath) => {
          seen.push(filePath);
          return text.match(/FR\d+/g) ?? [];
        },
      });
      expect(entries).toEqual({
        'packages/core/src/A.tsx': ['FR3', 'FR3'],
        'packages/core/src/New.tsx': [],
      });
      expect(seen).toEqual([path.join(root, 'packages/core/src/A.tsx')]);
    } finally {
      fs.rmSync(root, {recursive: true, force: true});
    }
  });
});
