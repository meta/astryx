// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Tests for fetched-packages.mjs: the packages an export fetches into
 * the CLI's cache for a page outside a project.
 */

import {spawnSync} from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import {afterEach, beforeEach, describe, expect, it} from 'vitest';
import {
  fetchPackages,
  fetchedPackagesDir,
  isFetchableName,
} from './fetched-packages.mjs';

/** @type {string} */
let cacheDir;

beforeEach(() => {
  cacheDir = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-fetched-'));
});

afterEach(() => {
  fs.rmSync(cacheDir, {recursive: true, force: true});
});

/**
 * An npm that installs each package it is asked for at version 1.0.0, and
 * records each call.
 */
function fakeNpm() {
  /** @type {{args: string[], cwd: string}[]} */
  const calls = [];
  /** @type {(args: string[], options?: {cwd?: string}) => {status: number, stdout: string, stderr: string}} */
  const run = (args, options = {}) => {
    const cwd = /** @type {string} */ (options.cwd);
    calls.push({args, cwd});
    for (const name of args.filter(
      arg => !arg.startsWith('-') && arg !== 'install',
    )) {
      const dir = path.join(cwd, 'node_modules', ...name.split('/'));
      fs.mkdirSync(dir, {recursive: true});
      fs.writeFileSync(
        path.join(dir, 'package.json'),
        JSON.stringify({name, version: '1.0.0'}),
      );
    }
    return {status: 0, stdout: '', stderr: ''};
  };
  return {run, calls};
}

describe('fetchPackages', () => {
  it('installs exactly the packages named, with no scripts, and reuses them on a later run', () => {
    const npm = fakeNpm();
    const first = fetchPackages(['recharts', '@scope/icons', 'recharts'], {
      cliVersion: '1.2.3',
      cacheDir,
      run: /** @type {any} */ (npm.run),
    });
    expect(first).toMatchObject({
      packages: [
        {name: '@scope/icons', version: '1.0.0'},
        {name: 'recharts', version: '1.0.0'},
      ],
      reused: false,
    });
    expect(npm.calls).toHaveLength(1);
    expect(npm.calls[0].args).toContain('--ignore-scripts');
    // A range or the latest needs the registry's current versions.
    expect(npm.calls[0].args).not.toContain('--prefer-offline');
    expect(npm.calls[0].args.slice(-2)).toEqual(['@scope/icons', 'recharts']);
    // The install builds beside the cache's folders, never in the final one.
    expect(path.dirname(npm.calls[0].cwd)).toBe(fetchedPackagesDir(cacheDir));
    expect(fs.readdirSync(fetchedPackagesDir(cacheDir))).toEqual([
      path.basename(/** @type {any} */ (first).dir),
    ]);

    const again = fetchPackages(['@scope/icons', 'recharts'], {
      cliVersion: '1.2.3',
      cacheDir,
      run: /** @type {any} */ (npm.run),
    });
    expect(again).toEqual({...first, reused: true});
    expect(npm.calls).toHaveLength(1);
  });

  it('keeps another set of packages, or another release, in a folder of its own', () => {
    const npm = fakeNpm();
    const a = /** @type {any} */ (
      fetchPackages(['recharts'], {
        cliVersion: '1.2.3',
        cacheDir,
        run: /** @type {any} */ (npm.run),
      })
    );
    const b = /** @type {any} */ (
      fetchPackages(['recharts', 'lucide-react'], {
        cliVersion: '1.2.3',
        cacheDir,
        run: /** @type {any} */ (npm.run),
      })
    );
    const c = /** @type {any} */ (
      fetchPackages(['recharts'], {
        cliVersion: '1.2.4',
        cacheDir,
        run: /** @type {any} */ (npm.run),
      })
    );
    expect(new Set([a.dir, b.dir, c.dir]).size).toBe(3);
    expect(npm.calls).toHaveLength(3);
  });

  it('installs again when a package was removed from the cache by hand', () => {
    const npm = fakeNpm();
    const first = /** @type {any} */ (
      fetchPackages(['recharts'], {
        cliVersion: '1.2.3',
        cacheDir,
        run: /** @type {any} */ (npm.run),
      })
    );
    fs.rmSync(path.join(first.dir, 'node_modules', 'recharts'), {
      recursive: true,
    });
    const again = fetchPackages(['recharts'], {
      cliVersion: '1.2.3',
      cacheDir,
      run: /** @type {any} */ (npm.run),
    });
    expect(again).toMatchObject({dir: first.dir, reused: false});
    expect(npm.calls).toHaveLength(2);
  });

  it('says why, and leaves nothing in the cache, when npm cannot install them', () => {
    /** @param {object} result */
    const failing = result =>
      /** @type {any} */ (
        () => ({status: 1, stdout: '', stderr: '', ...result})
      );
    const cases = [
      [
        failing({
          error: Object.assign(new Error('spawn npm ENOENT'), {code: 'ENOENT'}),
          status: null,
        }),
        'npm was not found',
      ],
      [
        failing({
          stderr:
            "npm error 404 Not Found - GET https://registry.example/npm/@scope%2fnot-real-xyz - Not found\nnpm error 404  '@scope/not-real-xyz@*' is not in this registry.\n",
        }),
        'the registry https://registry.example/npm/ has no package @scope/not-real-xyz',
      ],
      [
        failing({
          stderr:
            "npm error code ENOTCACHED\nnpm error request to https://registry.example/x failed: cache mode is 'only-if-cached'\n",
        }),
        'npm is set to work offline, and its cache has no copy',
      ],
      [
        failing({
          stderr:
            'npm error code ECONNREFUSED\nnpm error request to https://registry.example/x failed\n',
        }),
        'the registry https://registry.example/ could not be reached',
      ],
    ];
    cases.push(
      [
        failing({
          error: Object.assign(new Error('npm timed out'), {code: 'ETIMEDOUT'}),
          status: null,
        }),
        'npm did not finish within 5 minutes',
      ],
      [failing({status: 0}), 'npm did not install them'],
    );
    for (const [run, reason] of cases) {
      expect(
        fetchPackages(['not-real-xyz'], {cliVersion: '1.2.3', cacheDir, run}),
      ).toEqual({reason});
    }
    expect(fs.readdirSync(fetchedPackagesDir(cacheDir))).toEqual([]);
  });

  it('installs a package at the range the CLI declares for it, in a folder of its own', () => {
    const npm = fakeNpm();
    const bare = /** @type {any} */ (
      fetchPackages(['recharts'], {
        cliVersion: '1.2.3',
        cacheDir,
        run: /** @type {any} */ (npm.run),
      })
    );
    const ranged = /** @type {any} */ (
      fetchPackages(['recharts'], {
        cliVersion: '1.2.3',
        ranges: {recharts: '^3.10.1', other: '1 || rm -rf /'},
        cacheDir,
        run: /** @type {any} */ (npm.run),
      })
    );
    expect(npm.calls[0].args.at(-1)).toBe('recharts');
    expect(npm.calls[1].args.at(-1)).toBe('recharts@^3.10.1');
    expect(ranged.dir).not.toBe(bare.dir);
  });

  it('removes the scratch folder a stopped run in this process space left, before it installs again', () => {
    /** @type {string[]} */
    const seen = [];
    let fail = true;
    const npm = fakeNpm();
    const run = /** @type {any} */ (
      (/** @type {string[]} */ args, /** @type {{cwd: string}} */ options) => {
        seen.push(options.cwd);
        if (fail)
          return {status: 1, stdout: '', stderr: 'npm error code E500\n'};
        return npm.run(args, options);
      }
    );
    fetchPackages(['recharts'], {cliVersion: '1.2.3', cacheDir, run});
    const root = fetchedPackagesDir(cacheDir);
    const [, key, space] =
      /^\.tmp-([0-9a-f]{16})-(.+)-\d+-[0-9a-f-]{36}$/.exec(
        path.basename(seen[0]),
      ) ?? [];
    const uuid = '00000000-0000-4000-8000-000000000000';
    // A process id no process has, in this process space: the run is gone.
    const left = path.join(root, `.tmp-${key}-${space}-2147483646-${uuid}`);
    // The same id in another process space (a container): left alone.
    const elsewhere = path.join(
      root,
      `.tmp-${key}-other-host-7-2147483646-${uuid}`,
    );
    fs.mkdirSync(left);
    fs.mkdirSync(elsewhere);
    fail = false;
    expect(
      fetchPackages(['recharts'], {cliVersion: '1.2.3', cacheDir, run}),
    ).toMatchObject({reused: false});
    expect(fs.existsSync(left)).toBe(false);
    expect(fs.existsSync(elsewhere)).toBe(true);
    fs.rmSync(elsewhere, {recursive: true});
    expect(fs.readdirSync(root)).toEqual([key]);
  });

  it('says when the cache cannot be written, and when a signal stopped npm', () => {
    const file = path.join(cacheDir, 'not-a-folder');
    fs.writeFileSync(file, '');
    expect(
      fetchPackages(['recharts'], {
        cliVersion: '1.2.3',
        cacheDir: file,
        run: /** @type {any} */ (fakeNpm().run),
      }),
    ).toMatchObject({
      reason: expect.stringMatching(
        /^the CLI's cache .* cannot be written \(E[A-Z]+\)$/,
      ),
    });
    const stopped = /** @type {any} */ (
      () => ({status: 130, stdout: '', stderr: ''})
    );
    expect(
      fetchPackages(['recharts'], {
        cliVersion: '1.2.3',
        cacheDir,
        run: stopped,
      }),
    ).toEqual({reason: 'npm was stopped', signal: 'SIGINT'});
    expect(fs.readdirSync(fetchedPackagesDir(cacheDir))).toEqual([]);
  });

  it('stops the run, before it answers, on a signal sent while npm runs', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-fetch-stop-'));
    const script = path.join(dir, 'run.mjs');
    const module = new URL('./fetched-packages.mjs', import.meta.url).href;
    const cache = new URL('../release/cache.mjs', import.meta.url).href;
    fs.writeFileSync(
      script,
      `import {fetchPackages} from ${JSON.stringify(module)};
import {settleSignals} from ${JSON.stringify(cache)};
const run = () => {
  // A signal sent to this process while npm runs synchronously.
  process.kill(process.pid, 'SIGTERM');
  return {status: 1, stdout: '', stderr: 'npm error code ECONNREFUSED'};
};
const got = fetchPackages(['recharts'], {cliVersion: '1.2.3', cacheDir: ${JSON.stringify(dir)}, run});
console.log('returned', 'reason' in got);
await settleSignals();
console.log('answered');
`,
    );
    try {
      const result = spawnSync(process.execPath, [script], {
        encoding: 'utf-8',
        timeout: 60_000,
      });
      expect(result.signal).toBe('SIGTERM');
      expect(result.stdout).not.toContain('answered');
      expect(fs.readdirSync(path.join(dir, 'page-packages'))).toEqual([]);
    } finally {
      fs.rmSync(dir, {recursive: true, force: true});
    }
  });

  it('takes only package names: no version, path, URL or option reaches npm', () => {
    expect(
      ['lucide-react', '@heroicons/react', 'next'].every(isFetchableName),
    ).toBe(true);
    for (const name of [
      'lucide-react@1',
      '../x',
      'https://x.example/a.tgz',
      '--registry=x',
      'Upper',
      '',
      '@scope',
      'a b',
    ]) {
      expect(isFetchableName(name), name).toBe(false);
    }
    const npm = fakeNpm();
    expect(
      fetchPackages(['ok', '--global'], {
        cliVersion: '1.2.3',
        cacheDir,
        run: /** @type {any} */ (npm.run),
      }),
    ).toEqual({
      reason: 'a name is not a package name npm can install',
    });
    expect(npm.calls).toHaveLength(0);
  });
});
