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
import {
  decidePackageManagerIn,
  explainPackageManager,
} from '../env/package-manager.mjs';
import {renderPmStep} from '../doc-compiler/doc-syntax.mjs';

/**
 * The package TypeScript publishes beside TypeScript 7 for tools that need a
 * JavaScript compiler API: TypeScript 6's. Kept in a constant so the type
 * check does not treat the load as a static import of an uninstalled package.
 */
export const TYPESCRIPT_6_API = '@typescript/typescript6';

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

/** The package managers a dev install is rendered for; anything else is npm. */
const DEV_INSTALL_MANAGERS = new Set(['npm', 'pnpm', 'yarn', 'bun']);

/**
 * How the project at `dir` adds a dev dependency. `command` renders the
 * install of one package as a doc's `{@pm install --dev}` step renders, with
 * the package manager doctor reports for the project (see
 * `explainPackageManager`); npm when `dir` is omitted or nothing names one.
 * When lockfiles of several package managers sit in the deciding folder and
 * nothing the project owns picks between them, no command is printed
 * (`spec:AST-048` FR19), and `ambiguous` says why instead, naming the folder
 * and its lockfiles.
 * @param {string} [dir]
 * @returns {{command: (pkg: string) => string} | {ambiguous: string}}
 */
export function devInstallFor(dir) {
  const resolution = dir ? explainPackageManager(dir) : null;
  if (resolution?.ambiguous && resolution.dir) {
    const lockfiles = (
      decidePackageManagerIn(resolution.dir)?.lockfiles ?? []
    ).map(lock => lock.file);
    return {
      ambiguous: `no command is given because ${lockfiles.join(' and ')} ${lockfiles.length > 2 ? 'all' : 'both'} sit in ${resolution.dir} and nothing the project owns picks between them`,
    };
  }
  const pm =
    resolution && DEV_INSTALL_MANAGERS.has(resolution.pm)
      ? /** @type {'npm' | 'pnpm' | 'yarn' | 'bun'} */ (resolution.pm)
      : 'npm';
  return {
    command: pkg =>
      renderPmStep(
        {kind: 'pm', verb: 'install', args: [pkg], flags: new Set(['--dev'])},
        pm,
      ),
  };
}

/**
 * What to do when the project's TypeScript is missing or cannot be used, with
 * the dev install `install` describes: beside TypeScript 7, the TypeScript 6
 * API package it ships for tools; otherwise a version every check here reads,
 * 5.0 (the oldest that checks a JavaScript doc) through 6.
 * @param {ReturnType<typeof devInstallFor>} install
 * @returns {string}
 */
function formatTypeScriptFix(install) {
  if ('ambiguous' in install) {
    return `On TypeScript 7, add its TypeScript 6 API package (\`${TYPESCRIPT_6_API}\`); otherwise install TypeScript 5.0 through 6 (\`typescript@6\`). Add it as a dev dependency with the project's package manager; ${install.ambiguous}. Then run this check again.`;
  }
  return `On TypeScript 7, add its TypeScript 6 API package (\`${install.command(TYPESCRIPT_6_API)}\`); otherwise install TypeScript 5.0 through 6 (\`${install.command('typescript@6')}\`). Then run this check again.`;
}

/**
 * What to do when the project's TypeScript is missing or cannot be used in
 * `dir`, with its package manager's install commands, or none when its package
 * manager is ambiguous (see {@link devInstallFor}).
 * @param {string} [dir]
 * @returns {string}
 */
export function typescriptFix(dir) {
  return formatTypeScriptFix(devInstallFor(dir));
}

/**
 * How to install TypeScript 5.0 through 6 in the project at `dir`, with its
 * package manager's dev-install command, or without a command when its package
 * manager is ambiguous (see {@link devInstallFor}).
 * @param {string} [dir]
 * @returns {string}
 */
export function typescriptInstallStep(dir) {
  const install = devInstallFor(dir);
  if ('ambiguous' in install) {
    return `install \`typescript@6\` (TypeScript 5.0 through 6) as a dev dependency with the project's package manager; ${install.ambiguous}`;
  }
  return `run \`${install.command('typescript@6')}\` (TypeScript 5.0 through 6)`;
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
