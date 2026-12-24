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
import {reactTypesFix} from './core-prop-types.mjs';
import {devInstallFor} from './project-typescript.mjs';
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

  it('names no install command when two lockfiles tie, and says which ones', () => {
    fs.writeFileSync(path.join(tmp, 'pnpm-lock.yaml'), '');
    fs.writeFileSync(path.join(tmp, 'yarn.lock'), '');
    const answer = /** @type {{skipped: string, reason: string}} */ (
      projectTypeScript([tmp])
    );
    expect(answer.skipped).toContain(
      "(`@typescript/typescript6`); otherwise install TypeScript 5.0 through 6 (`typescript@6`). Add it as a dev dependency with the project's package manager; no command is given because",
    );
    expect(answer.skipped).toMatch(
      /(pnpm-lock\.yaml and yarn\.lock|yarn\.lock and pnpm-lock\.yaml) both sit in \S+/,
    );
    expect(answer.skipped).not.toMatch(/(npm install|pnpm add|yarn add) -D/);
  });

  it("names React's types with the project's package manager, or no command when lockfiles tie", () => {
    fs.writeFileSync(path.join(tmp, 'pnpm-lock.yaml'), '');
    expect(reactTypesFix(tmp)).toBe(
      "Install React's types (`pnpm add -D @types/react`).",
    );
    fs.writeFileSync(path.join(tmp, 'yarn.lock'), '');
    const tie = reactTypesFix(tmp);
    expect(tie).toContain(
      "Install React's types (`@types/react`) as a dev dependency with the project's package manager; no command is given because",
    );
    expect(tie).not.toMatch(/(npm install|pnpm add|yarn add) -D/);
  });

  it('follows a declared package manager over a lockfile', () => {
    fs.writeFileSync(
      path.join(tmp, 'package.json'),
      JSON.stringify({name: 'app', packageManager: 'pnpm@9.0.0'}),
    );
    fs.writeFileSync(path.join(tmp, 'yarn.lock'), '');
    const install = devInstallFor(tmp);
    expect('command' in install && install.command('typescript@6')).toBe(
      'pnpm add -D typescript@6',
    );
  });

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
