// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file A node-project run gives its tests a home folder of its own: no test,
 * and no process a test starts, reads the developer's real home folder.
 */

import {execFileSync} from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {userCacheDir, userConfigDir} from '../foundation/env/user-dirs.mjs';
import {tempFolderOf} from '../foundation/fs/path-safety.mjs';
import {
  TEST_HOME_ENV,
  foldersOutside,
  gitGlobalConfig,
  moveUserHome,
  playwrightBrowsersFolder,
  noAutoMaintenance,
  pointUserFolders,
  restoreUserFolders,
  useTestCacheHome,
} from './test-home.mjs';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('the run home folder', () => {
  it('holds every per-user folder setting it moves', () => {
    const home = path.join(os.tmpdir(), 'made-up-home');
    const tmp = path.join(os.tmpdir(), 'made-up-tmp');
    /** @type {Record<string, string | undefined>} */
    const env = {
      PNPM_HOME: '/somewhere/else/.local/share/pnpm',
      COREPACK_HOME: '/somewhere/else/.cache/node/corepack',
      BUN_INSTALL: '/somewhere/else/.bun',
      YARN_GLOBAL_FOLDER: '/somewhere/else/.yarn/global',
      npm_config_global_folder: '/somewhere/else/.config/yarn/global',
      HOME: '/somewhere/else',
      USERPROFILE: '/somewhere/else',
      XDG_CACHE_HOME: '/somewhere/cache',
    };
    moveUserHome(home, tmp, env);
    expect(env[TEST_HOME_ENV]).toBe(home);
    expect(env.TMPDIR).toBe(tmp);
    expect(env.TEMP).toBe(tmp);
    expect(env.TMP).toBe(tmp);
    // Playwright keeps reading the browsers from where they were installed.
    expect(env.PLAYWRIGHT_BROWSERS_PATH).toBe(
      process.platform === 'win32' || process.platform === 'darwin'
        ? playwrightBrowsersFolder({}, process.platform, '/somewhere/else')
        : path.join('/somewhere/cache', 'ms-playwright'),
    );
    for (const key of [
      'HOME',
      'USERPROFILE',
      'XDG_CONFIG_HOME',
      'XDG_CACHE_HOME',
      'XDG_DATA_HOME',
      'XDG_STATE_HOME',
      'APPDATA',
      'LOCALAPPDATA',
      'npm_config_cache',
    ]) {
      const rel = path.relative(home, String(env[key]));
      expect(rel.startsWith('..') || path.isAbsolute(rel)).toBe(false);
    }
    // Each takes its default under the moved home folder.
    for (const key of [
      'PNPM_HOME',
      'COREPACK_HOME',
      'BUN_INSTALL',
      'YARN_GLOBAL_FOLDER',
      'npm_config_global_folder',
    ]) {
      expect(env[key]).toBeUndefined();
    }
  });

  it('sits beside the temp folder, which stays a temp folder', () => {
    expect(tempFolderOf(path.join(os.tmpdir(), 'a'))).not.toBeNull();
  });

  it('leaves Playwright its browsers outside the run home folder', () => {
    const browsers = String(process.env.PLAYWRIGHT_BROWSERS_PATH);
    expect(process.env.PLAYWRIGHT_BROWSERS_PATH).toBeTruthy();
    const rel = path.relative(String(process.env[TEST_HOME_ENV]), browsers);
    expect(rel.startsWith('..') || path.isAbsolute(rel)).toBe(true);
  });

  it('finds Playwright browsers where each platform keeps them', () => {
    expect(
      playwrightBrowsersFolder({XDG_CACHE_HOME: '/c'}, 'linux', '/h'),
    ).toBe(path.join('/c', 'ms-playwright'));
    expect(playwrightBrowsersFolder({}, 'linux', '/h')).toBe(
      path.join('/h', '.cache', 'ms-playwright'),
    );
    expect(playwrightBrowsersFolder({}, 'darwin', '/h')).toBe(
      path.join('/h', 'Library', 'Caches', 'ms-playwright'),
    );
    expect(
      playwrightBrowsersFolder({LOCALAPPDATA: 'C:\\L'}, 'win32', 'C:\\h'),
    ).toBe(path.win32.join('C:\\L', 'ms-playwright'));
    expect(
      playwrightBrowsersFolder({PLAYWRIGHT_BROWSERS_PATH: '/p'}, 'linux', '/h'),
    ).toBe('/p');
  });

  it('is where this worker reads its home, cache and configuration', () => {
    const home = String(process.env[TEST_HOME_ENV]);
    expect(process.env[TEST_HOME_ENV]).toBeTruthy();
    expect(foldersOutside(home)).toEqual([]);
    for (const folder of [os.homedir(), userCacheDir(), userConfigDir()]) {
      expect(path.relative(home, folder).startsWith('..')).toBe(false);
    }
  });

  it('is the home of a process a test starts', () => {
    const child = execFileSync(
      process.execPath,
      ['-p', "require('node:os').homedir()"],
      {encoding: 'utf8'},
    ).trim();
    expect(child).toBe(os.homedir());
    expect(foldersOutside(String(process.env[TEST_HOME_ENV]))).toEqual([]);
  });

  it('names a home folder outside it', () => {
    const elsewhere = path.join(os.tmpdir(), 'made-up-other-home');
    vi.stubEnv('HOME', elsewhere);
    vi.stubEnv('USERPROFILE', elsewhere);
    expect(foldersOutside(String(process.env[TEST_HOME_ENV]))).toContain(
      os.homedir(),
    );
  });
});

describe("the developer's git configuration", () => {
  it('is read in place: its own setting, else ~/.gitconfig, else the XDG file', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'made-up-git-home-'));
    try {
      expect(gitGlobalConfig({GIT_CONFIG_GLOBAL: '/g'}, home)).toBe('/g');
      expect(gitGlobalConfig({}, home)).toBeNull();
      const xdg = path.join(home, '.config', 'git', 'config');
      fs.mkdirSync(path.dirname(xdg), {recursive: true});
      fs.writeFileSync(xdg, '');
      expect(gitGlobalConfig({}, home)).toBe(xdg);
      fs.writeFileSync(path.join(home, '.gitconfig'), '');
      expect(gitGlobalConfig({}, home)).toBe(path.join(home, '.gitconfig'));
    } finally {
      fs.rmSync(home, {recursive: true, force: true});
    }
  });
});

describe('git automatic maintenance in a test run', () => {
  it('is off for git that inherits the run environment, after the settings the environment already has', () => {
    /** @type {Record<string, string | undefined>} */
    const env = {
      GIT_CONFIG_COUNT: '1',
      GIT_CONFIG_KEY_0: 'safe.directory',
      GIT_CONFIG_VALUE_0: '*',
    };
    noAutoMaintenance(env);
    noAutoMaintenance(env);
    expect(env).toEqual({
      GIT_CONFIG_COUNT: '3',
      GIT_CONFIG_KEY_0: 'safe.directory',
      GIT_CONFIG_VALUE_0: '*',
      GIT_CONFIG_KEY_1: 'maintenance.auto',
      GIT_CONFIG_VALUE_1: 'false',
      GIT_CONFIG_KEY_2: 'gc.auto',
      GIT_CONFIG_VALUE_2: '0',
    });
  });

  it('overrides an earlier setting that turns automatic maintenance on', () => {
    /** @type {Record<string, string | undefined>} */
    const env = {
      GIT_CONFIG_COUNT: '2',
      GIT_CONFIG_KEY_0: 'maintenance.auto',
      GIT_CONFIG_VALUE_0: 'true',
      GIT_CONFIG_KEY_1: 'gc.auto',
      GIT_CONFIG_VALUE_1: '0',
    };
    noAutoMaintenance(env);
    expect(env).toEqual({
      GIT_CONFIG_COUNT: '3',
      GIT_CONFIG_KEY_0: 'maintenance.auto',
      GIT_CONFIG_VALUE_0: 'true',
      GIT_CONFIG_KEY_1: 'gc.auto',
      GIT_CONFIG_VALUE_1: '0',
      GIT_CONFIG_KEY_2: 'maintenance.auto',
      GIT_CONFIG_VALUE_2: 'false',
    });
  });

  it('leaves no detached git maintenance writing into a repository a test commits to', () => {
    const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'git-maintenance-'));
    try {
      const git = (/** @type {string[]} */ args, extra = {}) =>
        execFileSync('git', ['-C', repo, ...args], {
          env: {
            ...process.env,
            ...extra,
            GIT_AUTHOR_NAME: 't',
            GIT_AUTHOR_EMAIL: 't@example.com',
            GIT_COMMITTER_NAME: 't',
            GIT_COMMITTER_EMAIL: 't@example.com',
          },
        });
      fs.writeFileSync(path.join(repo, 'a.txt'), 'a\n');
      git(['init', '-q']);
      git(['add', '-A']);
      const trace = path.join(repo, '.git', 'trace2.json');
      git(['commit', '-qm', 'one'], {GIT_TRACE2_EVENT: trace});
      const maintenance = fs
        .readFileSync(trace, 'utf8')
        .split('\n')
        .filter(
          line =>
            line.includes('"event":"child_start"') &&
            line.includes('"maintenance"'),
        );
      expect(maintenance).toEqual([]);
    } finally {
      fs.rmSync(repo, {recursive: true, force: true});
    }
  });
});

describe('pointUserFolders', () => {
  it('points every per-user folder at a home, and restoreUserFolders puts each back or unsets it', () => {
    /** @type {Record<string, string | undefined>} */
    const env = {HOME: '/before', XDG_CONFIG_HOME: '/before/config'};
    const home = path.join(os.tmpdir(), 'own-home');
    const replaced = pointUserFolders(home, env);
    expect(env.HOME).toBe(home);
    expect(env.XDG_CONFIG_HOME).toBe(path.join(home, '.config'));
    expect(env.APPDATA).toBe(path.join(home, 'AppData', 'Roaming'));
    restoreUserFolders(replaced, env);
    expect(env).toEqual({HOME: '/before', XDG_CONFIG_HOME: '/before/config'});
  });
});

const homeBeforeOwnCacheHome = process.env.HOME;

describe('useTestCacheHome', () => {
  const root = path.join(os.tmpdir(), 'own-cache-home');
  const store = useTestCacheHome(root);

  it("points the user folders at a home in the test's folder, and gives the store where the CLI finds it", () => {
    expect(process.env.HOME).toBe(path.join(root, 'home'));
    expect(store).toBe(path.join(userCacheDir(), 'catalogs'));
    expect(path.relative(root, store).startsWith('..')).toBe(false);
  });

  it('keeps the same home for every test of the file', () => {
    expect(process.env.HOME).not.toBe(homeBeforeOwnCacheHome);
    expect(process.env.HOME).toBe(path.join(root, 'home'));
  });
});

it('puts the user folders back after the suite that used useTestCacheHome', () => {
  expect(process.env.HOME).toBe(homeBeforeOwnCacheHome);
});
