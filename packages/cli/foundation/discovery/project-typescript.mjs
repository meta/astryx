// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Find the project's own TypeScript compiler.
 *
 * @input Directories to resolve `typescript` from, in order.
 * @output The compiler module and its version; or, when the only TypeScript
 *   installed has no JavaScript compiler API to read types with, its version
 *   alone; or null when none is installed.
 * @position Shared by the author checks that read source with the project's
 *   compiler, so each finds it, and says why it cannot use it, the same way.
 */

import * as path from 'node:path';
import {createRequire} from 'node:module';
import {detectPackageManager} from '../env/package-manager.mjs';

/**
 * The package TypeScript publishes beside TypeScript 7 for tools that need a
 * JavaScript compiler API: TypeScript 6's. Kept in a constant so the type
 * check does not treat the load as a static import of an uninstalled package.
 */
const TYPESCRIPT_6_API = '@typescript/typescript6';

/**
 * Resolve the project's own `typescript`, trying each directory in order;
 * where it has no JavaScript compiler API (TypeScript 7), the TypeScript 6
 * API package installed beside it.
 * @param {Array<string | null | undefined>} dirs
 * @returns {{ts: any, version: string} | {ts: null, version: string} | null}
 *   `ts: null` when a TypeScript is installed but has no `createProgram`
 */
export function resolveProjectTypeScript(dirs) {
  /** @type {string | null} */
  let unusable = null;
  for (const dir of dirs) {
    if (!dir) continue;
    const require = createRequire(path.join(path.resolve(dir), 'package.json'));
    /** The version of the `typescript` package installed here, or null. */
    const installed = () => {
      try {
        const {version} = require('typescript/package.json');
        return typeof version === 'string' && version !== '' ? version : null;
      } catch {
        return null;
      }
    };
    try {
      const ts = require('typescript');
      if (ts && typeof ts.createProgram === 'function') {
        return {ts, version: String(ts.version)};
      }
      unusable ??= installed();
    } catch {
      // Not installed from here, or installed without an entry this CLI can
      // load.
      unusable ??= installed();
    }
    // TypeScript 7 has no JavaScript compiler API; the package TypeScript
    // ships beside it for tools that need one carries TypeScript 6's.
    try {
      const ts = require(TYPESCRIPT_6_API);
      if (ts && typeof ts.createProgram === 'function') {
        return {ts, version: String(ts.version)};
      }
    } catch {
      // Not installed from here; try the next directory.
    }
  }
  return unusable ? {ts: null, version: unusable} : null;
}

/**
 * The dev-install command of each package manager.
 * @type {Record<string, string>}
 */
const ADD_DEV = {
  npm: 'npm install -D',
  pnpm: 'pnpm add -D',
  yarn: 'yarn add -D',
  bun: 'bun add -d',
};

/**
 * {@link TYPESCRIPT_FIX} with `addDev` as the command that adds a dev
 * dependency.
 * @param {string} addDev
 * @returns {string}
 */
function formatTypeScriptFix(addDev) {
  return `On TypeScript 7, add its TypeScript 6 API package (\`${addDev} ${TYPESCRIPT_6_API}\`); otherwise install TypeScript 5.0 through 6 (\`${addDev} typescript@6\`). Then run this check again.`;
}

/**
 * What to do when the project's TypeScript is missing or cannot be used:
 * beside TypeScript 7, the TypeScript 6 API package it ships for tools;
 * otherwise a version every check here reads, 5.0 (the oldest that checks a
 * JavaScript doc) through 6.
 */
export const TYPESCRIPT_FIX = formatTypeScriptFix(ADD_DEV.npm);

/**
 * The command that adds a dev dependency to the project at `dir`, with the
 * package manager doctor reports for it (see `explainPackageManager`: the
 * declared field, a lockfile, committed config, then the runner); npm when
 * `dir` is omitted or nothing decides it, as when lockfiles tie.
 * @param {string} [dir]
 * @returns {string}
 */
export function addDevCommand(dir) {
  return (dir ? ADD_DEV[detectPackageManager(dir)] : null) ?? ADD_DEV.npm;
}

/**
 * {@link TYPESCRIPT_FIX} with the install commands of the package manager
 * {@link addDevCommand} names for `dir`.
 * @param {string} [dir]
 * @returns {string}
 */
export function typescriptFix(dir) {
  return formatTypeScriptFix(addDevCommand(dir));
}

/**
 * Why a check that needs the compiler did not run, when the TypeScript
 * installed has no JavaScript compiler API, and what to do.
 * @param {string} version
 * @param {string} outcome what was not done, such as `docs were not checked`
 * @param {{here?: boolean, dir?: string}} [options] `here`: a folder outside
 *   any package, where no project install step applies, so none is named;
 *   `dir`: the project folder whose package manager names the install step
 */
export function unusableTypeScriptReason(
  version,
  outcome,
  {here = false, dir} = {},
) {
  const fix = here ? '' : ` ${typescriptFix(dir)}`;
  return `TypeScript ${version} is installed ${here ? 'here' : 'in this project'}, but it has no JavaScript compiler API (\`createProgram\`) to read types with (TypeScript 7 ships none), so ${outcome}.${fix}`;
}
