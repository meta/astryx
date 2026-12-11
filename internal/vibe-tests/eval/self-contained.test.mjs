// Copyright (c) Meta Platforms, Inc. and affiliates.

import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {afterAll, beforeAll, describe, expect, it} from 'vitest';

// The eval's entry modules must load where the eval folder sits at its
// repository path and nothing else of the repository is present.
const EVAL_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(EVAL_DIR, '../../..');
const EVAL_PATH = path.relative(REPO_ROOT, EVAL_DIR);
const ENTRY_MODULES = ['run.mjs', 'lib/grade.mjs', 'lib/probe-kit.mjs'];

describe('the eval folder without the rest of the repository', () => {
  let copyRoot;
  let copyDir;

  beforeAll(() => {
    copyRoot = fs.realpathSync(
      fs.mkdtempSync(path.join(os.tmpdir(), 'vibe-eval-alone-')),
    );
    // A copy inside the repository could resolve repository files and pass
    // for the wrong reason.
    if (!path.relative(fs.realpathSync(REPO_ROOT), copyRoot).startsWith('..')) {
      throw new Error(`the copy must be outside the repository: ${copyRoot}`);
    }
    copyDir = path.join(copyRoot, EVAL_PATH);
    fs.cpSync(EVAL_DIR, copyDir, {recursive: true});
  });

  afterAll(() => {
    fs.rmSync(copyRoot, {recursive: true, force: true});
  });

  it.each(ENTRY_MODULES)('loads %s in a fresh Node process', entry => {
    const url = pathToFileURL(path.join(copyDir, entry)).href;
    const result = spawnSync(
      process.execPath,
      [
        '--input-type=module',
        '-e',
        `const m = await import(${JSON.stringify(url)}); console.log(Object.keys(m).length);`,
      ],
      {cwd: copyDir, encoding: 'utf8'},
    );
    expect(result.stderr).toBe('');
    expect(result.status).toBe(0);
    expect(Number(result.stdout.trim())).toBeGreaterThan(0);
  });
});
