// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file The home and temp folders a node-project run gives its tests, so no
 *   test reads or writes the developer's real per-user folders.
 * @input The run's home and temp folders, and the environment to change.
 * @output `moveUserHome` moves them; `foldersOutside` names a per-user folder
 *   outside the run's home; `playwrightBrowsersFolder` and `gitGlobalConfig`
 *   name what keeps being read in place; `useTestCacheHome` gives one test
 *   file a home of its own.
 * @position Used by vitest.global-setup.node.mjs (before the workers fork)
 *   and vitest.setup.node.mjs (refuses a worker outside the run's home), and
 *   by tests that need per-user folders of their own.
 */

import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import {aroundAll} from 'vitest';
import {inside} from '../foundation/agent-docs/folder-scope.mjs';
import {
  absoluteDirSetting,
  userCacheDir,
  userConfigDir,
} from '../foundation/env/user-dirs.mjs';

/** Package-manager folder settings that would point outside the run's home. */
const PACKAGE_MANAGER_HOMES = [
  'PNPM_HOME',
  'COREPACK_HOME',
  'BUN_INSTALL',
  'YARN_GLOBAL_FOLDER',
  'npm_config_global_folder',
];

/** The environment variable that names the run's home folder to workers. */
export const TEST_HOME_ENV = 'ASTRYX_TEST_HOME';

/**
 * Where Playwright keeps its browsers for this environment: its own setting,
 * else the platform's cache folder.
 * @param {Record<string, string | undefined>} [env]
 * @param {NodeJS.Platform} [platform]
 * @param {string} [home]
 */
export function playwrightBrowsersFolder(
  env = process.env,
  platform = process.platform,
  home = os.homedir(),
) {
  if (env.PLAYWRIGHT_BROWSERS_PATH) return env.PLAYWRIGHT_BROWSERS_PATH;
  if (platform === 'win32') {
    const local = env.LOCALAPPDATA;
    return path.win32.join(
      local && path.win32.isAbsolute(local)
        ? local
        : path.win32.join(home, 'AppData', 'Local'),
      'ms-playwright',
    );
  }
  if (platform === 'darwin') {
    return path.join(home, 'Library', 'Caches', 'ms-playwright');
  }
  return path.join(
    absoluteDirSetting(env.XDG_CACHE_HOME) ?? path.join(home, '.cache'),
    'ms-playwright',
  );
}

/**
 * The developer's global git configuration file, when there is one: git's
 * own setting, else `~/.gitconfig`, else the XDG one. Git keeps reading it in
 * place after the home folder moves, so a checkout that needs its settings
 * (`safe.directory`) still reads as a git work tree.
 * @param {Record<string, string | undefined>} [env]
 * @param {string} [home]
 * @returns {string | null}
 */
export function gitGlobalConfig(env = process.env, home = os.homedir()) {
  if (env.GIT_CONFIG_GLOBAL) return env.GIT_CONFIG_GLOBAL;
  const xdg = path.join(
    absoluteDirSetting(env.XDG_CONFIG_HOME) ?? path.join(home, '.config'),
    'git',
    'config',
  );
  return (
    [path.join(home, '.gitconfig'), xdg].find(file => fs.existsSync(file)) ??
    null
  );
}

/**
 * Points the home folder and every per-user folder setting at `home`, and
 * the temp folder at `tmp`, and unsets the package managers' own folder
 * settings, so pnpm, corepack, Yarn and Bun keep their folders in `home`, and
 * npm its cache.
 * Playwright still finds the browsers the developer installed, and git its
 * global configuration: each reads them in place and writes nothing there.
 * Git that inherits this environment runs with automatic maintenance off
 * (see noAutoMaintenance).
 * The temp folder must not hold `home`: the CLI takes no scratch copy in a
 * temp folder that holds the home folder.
 * @param {string} home
 * @param {string} tmp
 * @param {Record<string, string | undefined>} [env]
 */
export function moveUserHome(home, tmp, env = process.env) {
  // The home folder these settings are read from is the one being moved.
  const realHome =
    (process.platform === 'win32' ? env.USERPROFILE : env.HOME) || os.homedir();
  env.PLAYWRIGHT_BROWSERS_PATH = playwrightBrowsersFolder(
    env,
    process.platform,
    realHome,
  );
  const gitConfig = gitGlobalConfig(env, realHome);
  if (gitConfig) env.GIT_CONFIG_GLOBAL = gitConfig;
  env[TEST_HOME_ENV] = home;
  pointUserFolders(home, env);
  // Package managers that keep folders of their own outside the settings
  // above. Unset, each takes its default under the moved home folder.
  for (const key of PACKAGE_MANAGER_HOMES) delete env[key];
  env.TMPDIR = tmp;
  env.TEMP = tmp;
  env.TMP = tmp;
  noAutoMaintenance(env);
}

/**
 * Points the home folder and every per-user folder setting at `home`. A test
 * that needs per-user state no other worker can change calls it with a home
 * of its own, and restores the returned settings afterwards.
 * @param {string} home
 * @param {Record<string, string | undefined>} [env]
 * @returns {Record<string, string | undefined>} the settings it replaced
 */
export function pointUserFolders(home, env = process.env) {
  const folders = {
    HOME: home,
    USERPROFILE: home,
    XDG_CONFIG_HOME: path.join(home, '.config'),
    XDG_CACHE_HOME: path.join(home, '.cache'),
    XDG_DATA_HOME: path.join(home, '.local', 'share'),
    XDG_STATE_HOME: path.join(home, '.local', 'state'),
    APPDATA: path.join(home, 'AppData', 'Roaming'),
    LOCALAPPDATA: path.join(home, 'AppData', 'Local'),
    npm_config_cache: path.join(home, '.npm'),
  };
  /** @type {Record<string, string | undefined>} */
  const replaced = {};
  for (const [key, value] of Object.entries(folders)) {
    replaced[key] = env[key];
    env[key] = value;
  }
  return replaced;
}

/**
 * Puts back the settings `pointUserFolders` replaced; an unset one is unset
 * again.
 * @param {Record<string, string | undefined>} replaced
 * @param {Record<string, string | undefined>} [env]
 */
export function restoreUserFolders(replaced, env = process.env) {
  for (const [key, value] of Object.entries(replaced)) {
    if (value === undefined) delete env[key];
    else env[key] = value;
  }
}

/**
 * Gives a test file a home of its own for the CLI's per-user folders, from
 * before its first test to after its last. On macOS the CLI keeps its cache
 * under the home and does not read XDG_CACHE_HOME, so the folder comes from
 * `userCacheDir`, as the CLI finds it.
 * @param {string} tempRoot the test file's temp folder; the home goes in it
 * @param {string} [sub] a folder in the CLI's cache folder
 * @returns {string} that folder, as the CLI finds it in the test's home
 */
export function useTestCacheHome(tempRoot, sub = 'catalogs') {
  const home = path.join(tempRoot, 'home');
  /** @type {Record<string, string | undefined>} */
  const env = {...process.env};
  pointUserFolders(home, env);
  // Around the file's own hooks: the folders come back even when one of
  // them fails.
  aroundAll(async runSuite => {
    const replaced = pointUserFolders(home);
    try {
      await runSuite();
    } finally {
      restoreUserFolders(replaced);
    }
  });
  return path.join(userCacheDir({home, env}), sub);
}

/** The git settings a test run adds: automatic maintenance off. */
const NO_AUTO_MAINTENANCE = [
  ['maintenance.auto', 'false'],
  ['gc.auto', '0'],
];

/**
 * Turns git's automatic maintenance off for the git processes that inherit
 * the run's environment, through git's GIT_CONFIG_* settings (after any the
 * environment already has). After a commit, git starts a detached
 * `git maintenance run --auto` that writes a lock file in .git/objects and
 * removes it after the command returns, so a test that copies or removes a
 * fixture repository at that moment can lose a file mid-copy (ENOENT). A
 * setting is added unless the environment's last entry for its key already
 * holds the same value, so an earlier `maintenance.auto=true` is overridden
 * and nothing is added twice. Not reached: the `git-receive-pack` that a push
 * into a local repository starts (git clears GIT_CONFIG_COUNT for it), and a
 * command's own `-c maintenance.auto=true`.
 * @param {Record<string, string | undefined>} env
 */
export function noAutoMaintenance(env) {
  const count = Number.parseInt(env.GIT_CONFIG_COUNT ?? '', 10) || 0;
  // The last entry for a key wins, so only that one tells what git uses.
  const current = new Map();
  for (let i = 0; i < count; i += 1) {
    current.set(env[`GIT_CONFIG_KEY_${i}`], env[`GIT_CONFIG_VALUE_${i}`]);
  }
  let next = count;
  for (const [key, value] of NO_AUTO_MAINTENANCE) {
    if (current.get(key) === value) continue;
    env[`GIT_CONFIG_KEY_${next}`] = key;
    env[`GIT_CONFIG_VALUE_${next}`] = value;
    next += 1;
  }
  env.GIT_CONFIG_COUNT = String(next);
}

/**
 * The per-user folders this process reads that are not inside `home`: the
 * home folder itself, and the CLI's cache and configuration folders.
 * @param {string} home
 * @returns {string[]}
 */
export function foldersOutside(home) {
  return [os.homedir(), userCacheDir(), userConfigDir()].filter(
    folder => !inside(folder, home),
  );
}
