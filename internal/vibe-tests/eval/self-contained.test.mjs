// Copyright (c) Meta Platforms, Inc. and affiliates.

import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {afterAll, beforeAll, describe, expect, it} from 'vitest';

// The weekly eval run gets this folder only, not the rest of the repository.
// So each entry module must load from a copy of the folder alone.
const EVAL_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(EVAL_DIR, '../../..');
const ENTRY_MODULES = ['run.mjs', 'lib/grade.mjs', 'lib/probe-kit.mjs'];

describe('the eval folder copied on its own', () => {
  let copyDir;

  beforeAll(() => {
    const parent = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'vibe-eval-alone-')));
    copyDir = path.join(parent, 'eval');
    fs.cpSync(EVAL_DIR, copyDir, {recursive: true});
  });

  afterAll(() => {
    fs.rmSync(path.dirname(copyDir), {recursive: true, force: true});
  });

  it('is outside the repository', () => {
    expect(path.relative(fs.realpathSync(REPO_ROOT), copyDir).startsWith('..')).toBe(true);
  });

  it.each(ENTRY_MODULES)('loads %s in a fresh Node process', entry => {
    const url = pathToFileURL(path.join(copyDir, entry)).href;
    const result = spawnSync(
      process.execPath,
      ['--input-type=module', '-e', `const m = await import(${JSON.stringify(url)}); console.log(Object.keys(m).length);`],
      {cwd: copyDir, encoding: 'utf8'},
    );
    expect(result.stderr).toBe('');
    expect(result.status).toBe(0);
    expect(Number(result.stdout.trim())).toBeGreaterThan(0);
  });
});
