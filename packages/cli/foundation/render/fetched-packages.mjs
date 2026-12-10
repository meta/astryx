// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file The packages an export outside a project fetches for a page that
 * imports them when nothing installs them (spec AST-081 FR3), kept in the
 * per-user cache (FR7) and reused by every later run that needs the same
 * packages:
 *
 *     <user cache>/astryx/page-packages/<key>/node_modules/<package>
 *
 * The key is the CLI release and the packages, each at the range the CLI
 * declares for it, else the registry's latest. npm installs them the way the
 * release cache installs a release (cache.mjs `npmInstallInto`): the user's
 * own registry, proxy and offline settings, no install scripts. The install
 * builds in a scratch folder and is renamed into place, so a run never reads
 * a half-installed folder, and a scratch folder a stopped run left is
 * removed. Nothing is written beside the page.
 *
 * @input package names
 * @output the folder that holds them, with each installed version, or why
 *   they could not be fetched
 * @position foundation/render — called by api/render/_adapter.mjs.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import {createHash} from 'node:crypto';
import {
  isVersionRange,
  npmFailure,
  npmInstallInto,
  removeAside,
  npmStoppedBy,
  removeStoppedScratch,
  runNpm,
  scratchFolder,
  userCacheDir,
  whileStoppable,
} from '../release/cache.mjs';
import {readJson} from '../release/project.mjs';

/** How long one fetch may take before it is given up. */
const FETCH_TIMEOUT_MS = 5 * 60_000;

/** A name npm publishes a package under: lowercase, optionally scoped. */
const PACKAGE_NAME = /^(?:@[a-z0-9][a-z0-9._~-]*\/)?[a-z0-9][a-z0-9._~-]*$/;

/**
 * Whether `name` is a package name npm can install, and nothing else: no
 * version, path, URL or option.
 * @param {unknown} name
 * @returns {name is string}
 */
export function isFetchableName(name) {
  return (
    typeof name === 'string' && name.length <= 214 && PACKAGE_NAME.test(name)
  );
}

/**
 * The folder that holds fetched packages.
 * @param {string} [cacheDir]
 * @returns {string}
 */
export function fetchedPackagesDir(cacheDir = userCacheDir()) {
  return path.join(cacheDir, 'page-packages');
}

/**
 * Each of `names` as installed in `dir`'s own `node_modules`, with its
 * version; null when any one is not there.
 * @param {string} dir
 * @param {readonly string[]} names
 * @returns {{name: string, version: string}[] | null}
 */
function installedIn(dir, names) {
  /** @type {{name: string, version: string}[]} */
  const found = [];
  for (const name of names) {
    const pkg = readJson(
      path.join(dir, 'node_modules', ...name.split('/'), 'package.json'),
    );
    if (pkg?.name !== name || typeof pkg.version !== 'string') return null;
    found.push({name, version: pkg.version});
  }
  return found;
}

/**
 * Why npm did not install the packages, naming the package the registry
 * does not have, or npm working offline, before the general reasons.
 * @param {import('../release/cache.mjs').NpmResult} result
 * @returns {string}
 */
function fetchFailure(result) {
  const text = `${result.stderr}\n${result.stdout}`;
  // npm names the address of the package it found missing, the registry's
  // address followed by the package's name (a scope's slash escaped).
  const absent = /\bE?404 Not Found - GET (https?:\/\/\S+)\/([^\s/]+)/.exec(
    text,
  );
  if (absent) {
    return `the registry ${absent[1]}/ has no package ${decodeURIComponent(absent[2])}`;
  }
  if (/ENOTCACHED/.test(text))
    return 'npm is set to work offline, and its cache has no copy';
  return npmFailure(result);
}

/**
 * @typedef {object} FetchedPackages
 * @property {string} dir the folder whose `node_modules` holds them
 * @property {{name: string, version: string}[]} packages each one, sorted by name
 * @property {boolean} reused whether an earlier run had fetched them
 */

/**
 * Why the packages could not be fetched; `signal`: the stop signal that
 * ended npm, which the caller raises again so the run stops.
 * @typedef {{reason: string, signal?: NodeJS.Signals}} FetchFailure
 */

/**
 * The folder that holds `names`, fetched once into the per-user cache and
 * reused by later runs of the same CLI release that need the same packages.
 * @param {readonly string[]} names package names ({@link isFetchableName})
 * @param {{cliVersion: string, ranges?: Readonly<Record<string, string>>, cacheDir?: string, run?: typeof runNpm}} options
 *   `ranges`: the version range to install a name at, where the CLI declares
 *   one (else the registry's latest); `run` replaces how npm runs (tests)
 * @returns {FetchedPackages | FetchFailure}
 */
export function fetchPackages(
  names,
  {cliVersion, ranges = {}, cacheDir = userCacheDir(), run = runNpm},
) {
  const packages = [...new Set(names)].sort();
  if (packages.length === 0 || !packages.every(isFetchableName)) {
    return {reason: 'a name is not a package name npm can install'};
  }
  const specs = packages.map(name =>
    ranges[name] && isVersionRange(ranges[name])
      ? `${name}@${ranges[name]}`
      : name,
  );
  const root = fetchedPackagesDir(cacheDir);
  const key = createHash('sha256')
    .update(JSON.stringify({cli: cliVersion, specs}))
    .digest('hex')
    .slice(0, 16);
  const dir = path.join(root, key);
  const ready = installedIn(dir, packages);
  if (ready) return {dir, packages: ready, reused: true};
  try {
    // A run that was killed while it fetched left its scratch folder.
    removeStoppedScratch(root, key);
    return whileStoppable(
      () => removeStoppedScratch(root, key, {own: true}),
      () => {
        const tmp = scratchFolder(root, key);
        try {
          return installInto(tmp, dir, packages, specs, run);
        } finally {
          fs.rmSync(tmp, {recursive: true, force: true});
        }
      },
    );
  } catch (e) {
    const errno = /** @type {NodeJS.ErrnoException} */ (e).code;
    return {
      reason: `the CLI's cache ${root} cannot be written${errno ? ` (${errno})` : ''}`,
    };
  }
}

/**
 * Install `specs` into the scratch folder `tmp`, then move it to `dir`.
 * @param {string} tmp
 * @param {string} dir
 * @param {string[]} packages
 * @param {string[]} specs
 * @param {typeof runNpm} run
 * @returns {FetchedPackages | FetchFailure}
 */
function installInto(tmp, dir, packages, specs, run) {
  const result = npmInstallInto(tmp, specs, {
    name: 'astryx-page-packages',
    run,
    timeoutMs: FETCH_TIMEOUT_MS,
    // A range or the latest needs the registry's current versions, not
    // npm's cached list; this folder already serves offline reuse.
    preferOffline: false,
  });
  const code = /** @type {any} */ (result.error)?.code;
  if (code === 'ENOENT') return {reason: 'npm was not found'};
  if (code === 'ETIMEDOUT') {
    return {
      reason: `npm did not finish within ${FETCH_TIMEOUT_MS / 60_000} minutes`,
    };
  }
  const signal = npmStoppedBy(result);
  if (signal) return {reason: 'npm was stopped', signal};
  if (result.status !== 0) return {reason: fetchFailure(result)};
  const got = installedIn(tmp, packages);
  if (!got) return {reason: 'npm did not install them'};
  // Another run may have put the same packages in place meanwhile: its
  // folder serves. A damaged folder left under the key (a package removed
  // by hand) is moved aside first, so no run reads it half removed.
  const meanwhile = installedIn(dir, packages);
  if (meanwhile) return {dir, packages: meanwhile, reused: true};
  removeAside(dir);
  try {
    fs.renameSync(tmp, dir);
  } catch (e) {
    const theirs = installedIn(dir, packages);
    if (theirs) return {dir, packages: theirs, reused: true};
    throw e;
  }
  return {dir, packages: got, reused: false};
}
