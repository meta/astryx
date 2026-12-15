// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file swizzle-legs.test.mjs
 * @input Changed-file lists as a pull request has them
 * @output Proves how many swizzle-proof legs admission counts for a pull
 *   request without the `ci:run-swizzle` label (spec:AST-030 DEC-16)
 * @position Node test of swizzle-legs.mjs; runs the planner as the room job
 *   does, with SWIZZLE_LEGS_CHANGED in place of the API
 */

import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {describe, expect, it} from 'vitest';
import yaml from 'yaml';

import {FILES_CAP, SLICES, planLegs} from './swizzle-legs.mjs';

const REPO = path.resolve(import.meta.dirname, '../..');
const run = changed => {
  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'legs-')), 'out');
  const result = spawnSync(
    process.execPath,
    [path.join(REPO, '.github/scripts/swizzle-legs.mjs')],
    {
      encoding: 'utf8',
      env: {
        ...process.env,
        SWIZZLE_LEGS_CHANGED: changed.join(','),
        GITHUB_OUTPUT: out,
      },
    },
  );
  return {status: result.status, output: fs.readFileSync(out, 'utf8')};
};

describe('the swizzle legs an unlabelled pull request starts', () => {
  it('counts one leg per slice in the workflow', () => {
    const ci = yaml.parse(
      fs.readFileSync(path.join(REPO, '.github/workflows/ci.yml'), 'utf8'),
    );
    expect(ci.jobs['swizzle-proof'].strategy.matrix.slice).toHaveLength(SLICES);
  });

  it('counts every leg for a Core source change, such as a new hook', () => {
    expect(run(['packages/core/src/hooks/useNew.ts'])).toEqual({
      status: 0,
      output: `legs=${SLICES}\n`,
    });
  });

  it('counts no leg for a docs-only or Lab-only change', () => {
    expect(run(['docs/README.md']).output).toBe('legs=0\n');
    expect(run(['packages/lab/src/Pill/Pill.tsx']).output).toBe('legs=0\n');
  });

  it('counts every leg for a CLI source path, which the room checkout may not hold, but not for a CLI test', () => {
    expect(
      planLegs({changed: ['packages/cli/foundation/env/x.mjs'], mode: 'none'}),
    ).toBe(SLICES);
    expect(
      planLegs({changed: ['packages/cli/api/x.test.mjs'], mode: 'none'}),
    ).toBe(0);
  });

  it('counts every leg when the scope cannot be read (fail safe)', () => {
    expect(planLegs({changed: [], mode: null})).toBe(SLICES);
  });

  it("counts every leg for a file list at GitHub's 3,000-file cap, which may be cut", () => {
    const docs = Array.from({length: FILES_CAP}, (_, i) => `docs/page-${i}.md`);
    expect(planLegs({changed: docs, mode: 'none'})).toBe(SLICES);
  });
});

describe('planLegs for paths the room cannot classify (spec:AST-030 DEC-16)', () => {
  it('counts every leg for the lockfile, the root manifest and a capitalized Core doc, wherever the count runs', () => {
    for (const file of [
      'pnpm-lock.yaml',
      'package.json',
      'packages/core/src/Chat/ChatMessage.doc.mjs',
    ]) {
      expect(planLegs({changed: [file], mode: 'none'})).toBe(SLICES);
    }
    // A Lab manifest or a lowercase Core doc stays with the scope's answer.
    expect(
      planLegs({changed: ['packages/lab/package.json'], mode: 'none'}),
    ).toBe(0);
    expect(
      planLegs({
        changed: ['packages/core/src/hooks/useThing.doc.mjs'],
        mode: 'none',
      }),
    ).toBe(0);
  });
});
