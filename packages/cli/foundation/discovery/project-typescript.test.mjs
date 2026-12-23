// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file The TypeScript install hints name the project's package manager, or
 * no command when its lockfiles tie.
 *
 * @input temporary project folders with lockfiles and package.json files
 * @output assertions on typescriptFix, typescriptInstallStep and
 *   unusableTypeScriptReason
 * @position foundation/discovery/ beside the module it tests
 */

import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import {afterEach, beforeEach, describe, expect, it} from 'vitest';
import {
  devInstallFor,
  typescriptFix,
  typescriptInstallStep,
  unusableTypeScriptReason,
} from './project-typescript.mjs';

/** @type {string} */
let tmp;

beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-project-typescript-'));
});

afterEach(() => {
  fs.rmSync(tmp, {recursive: true, force: true});
});

describe('project-typescript', () => {
  it.each([
    ['package-lock.json', 'npm install -D'],
    ['pnpm-lock.yaml', 'pnpm add -D'],
    ['yarn.lock', 'yarn add -D'],
    ['bun.lock', 'bun add -d'],
  ])(
    'names TypeScript installs with the package manager for %s',
    (lockfile, addDev) => {
      fs.writeFileSync(path.join(tmp, lockfile), '');
      expect(typescriptFix(tmp)).toContain(`${addDev} typescript@6`);
      expect(typescriptFix(tmp)).toContain(`${addDev} @typescript/typescript6`);
      expect(typescriptInstallStep(tmp)).toBe(
        `run \`${addDev} typescript@6\` (TypeScript 5.0 through 6)`,
      );
      expect(
        unusableTypeScriptReason('7.0.0', 'docs were not checked', {dir: tmp}),
      ).toContain(`${addDev} typescript@6`);
    },
  );

  it('follows a declared packageManager over a lockfile', () => {
    fs.writeFileSync(
      path.join(tmp, 'package.json'),
      JSON.stringify({name: 'app', packageManager: 'pnpm@10.0.0'}),
    );
    fs.writeFileSync(path.join(tmp, 'yarn.lock'), '');
    const install = devInstallFor(tmp);
    expect('command' in install && install.command('typescript@6')).toBe(
      'pnpm add -D typescript@6',
    );
    expect(typescriptInstallStep(tmp)).toBe(
      'run `pnpm add -D typescript@6` (TypeScript 5.0 through 6)',
    );
  });

  it('names no command when lockfiles disagree and nothing picks between them', () => {
    fs.writeFileSync(path.join(tmp, 'pnpm-lock.yaml'), '');
    fs.writeFileSync(path.join(tmp, 'yarn.lock'), '');

    const fix = typescriptFix(tmp);
    expect(fix).toContain(
      "Add it as a dev dependency with the project's package manager; no command is given because",
    );
    expect(fix).not.toMatch(/(npm install|pnpm add|yarn add) -D/);

    const step = typescriptInstallStep(tmp);
    expect(step).toContain(
      "install `typescript@6` (TypeScript 5.0 through 6) as a dev dependency with the project's package manager; no command is given because",
    );
    expect(step).toMatch(
      /(pnpm-lock\.yaml and yarn\.lock|yarn\.lock and pnpm-lock\.yaml) both sit in \S+/,
    );
    expect(step).not.toMatch(/(npm install|pnpm add|yarn add) -D/);
  });

  it('omits any install step when here is true', () => {
    fs.writeFileSync(path.join(tmp, 'pnpm-lock.yaml'), '');
    const reason = unusableTypeScriptReason('7.0.0', 'docs were not checked', {
      here: true,
      dir: tmp,
    });
    expect(reason).not.toContain('pnpm add -D');
    expect(reason).not.toContain('npm install');
  });
});
