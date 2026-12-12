// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file The reason the shared Core prop check gives when there is no
 * TypeScript: with the project's install step, and worded for a folder
 * outside a project with none.
 */

import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import {afterEach, beforeEach, describe, expect, it} from 'vitest';
import {projectTypeScript} from './unknown-core-props.mjs';

/** @type {string} */
let tmp;
beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-unknown-core-props-'));
});
afterEach(() => {
  fs.rmSync(tmp, {recursive: true, force: true});
});

describe('projectTypeScript', () => {
  it('names the install step for a project, and none in the reason for a folder outside one', () => {
    fs.writeFileSync(path.join(tmp, 'package-lock.json'), '');
    const answer = /** @type {{skipped: string, reason: string}} */ (
      projectTypeScript([tmp])
    );
    expect(answer.skipped).toMatch(
      /^TypeScript is not installed in this project, so the props were not checked\. .*npm install -D typescript@6/,
    );
    expect(answer.reason).toBe(
      'TypeScript is not installed here, so the props were not checked.',
    );
  });

  it.each([
    [['pnpm-lock.yaml'], 'pnpm add -D'],
    [['yarn.lock'], 'yarn add -D'],
    [['bun.lock'], 'bun add -d'],
    // Two lockfiles and nothing to choose between them: npm.
    [['pnpm-lock.yaml', 'yarn.lock'], 'npm install -D'],
  ])(
    'names the install step with the package manager of a project with %j',
    (lockfiles, addDev) => {
      for (const lockfile of lockfiles)
        fs.writeFileSync(path.join(tmp, lockfile), '');
      const answer = /** @type {{skipped: string, reason: string}} */ (
        projectTypeScript([tmp])
      );
      expect(answer.skipped).toContain(`${addDev} typescript@6`);
      expect(answer.skipped).toContain(`${addDev} @typescript/typescript6`);
    },
  );

  it("names the project's package manager when its TypeScript has no compiler API", () => {
    fs.writeFileSync(path.join(tmp, 'pnpm-lock.yaml'), '');
    const tsDir = path.join(tmp, 'node_modules', 'typescript');
    fs.mkdirSync(tsDir, {recursive: true});
    fs.writeFileSync(
      path.join(tsDir, 'package.json'),
      JSON.stringify({name: 'typescript', version: '7.0.0'}),
    );
    const answer = /** @type {{skipped: string, reason: string}} */ (
      projectTypeScript([tmp])
    );
    expect(answer.skipped).toContain('pnpm add -D @typescript/typescript6');
    expect(answer.skipped).toContain('pnpm add -D typescript@6');
    expect(answer.skipped).not.toContain('npm install -D');
    expect(answer.reason).not.toContain('pnpm add -D');
    expect(answer.reason).not.toContain('npm install -D');
  });
});
