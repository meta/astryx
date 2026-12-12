// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. Finds the library this adapter serves — @astryxdesign/react-native, installed under
// whatever name the app chose (the open name, the registry alias, an npm alias, pnpm's store) — and loads its
// integration seam, the internal subpath `<library>/internal/config-plugin` (the capabilities' shell needs, Swift
// Package Manager linking and the shell generator's readers; unsupported for apps). The library may be any version the
// peer dependency's range allows; what this package checks is the seam's revision (SURFACE): a library whose seam is
// another revision is refused with the fix.
//
// Where it looks, in order: each library name this package knows (its peer dependencies other than `expo`, and its own
// name without `-expo`), resolved with require.resolve from this package, the app and the working directory; then the
// package beside this one (node_modules/<scope>/<name> next to <name>-expo, or packages/react-native next to
// packages/react-native-expo in the repository) and every dependency the app's package.json lists (an npm alias under
// another name), each through the same subpath of its package.json `exports`.
'use strict';

const fs = require('fs');
const path = require('path');

const OWN_ROOT = path.resolve(__dirname, '..');
const OWN = require('../package.json');
/**
 * The seam revision this package reads (the library's `internal/config-plugin` SURFACE): 3, the app-lifecycle entry
 * plus the sign-in's URL claim written into the delegates (the library installs nothing at run time).
 */
const SURFACE = 3;
const SEAM = './internal/config-plugin';

/** The library's names this package knows: its peers but `expo`, and its own name without `-expo`. */
function libraryNames() {
  const peers = Object.keys(OWN.peerDependencies ?? {}).filter(name => name !== 'expo');
  const derived = OWN.name.endsWith('-expo') ? [OWN.name.slice(0, -'-expo'.length)] : [];
  return [...new Set([...peers, ...derived])];
}

function packageDirOf(name, paths) {
  try {
    return path.dirname(require.resolve(`${name}/package.json`, {paths}));
  } catch {
    return null;
  }
}

/** The seam's file in the library folder `dir`: its package.json `exports` entry for SEAM, or null when it has none. */
function seamFileOf(dir, pkg) {
  const target = pkg.exports?.[SEAM];
  const file = typeof target === 'string' ? target : (target?.require ?? target?.default ?? null);
  return typeof file === 'string' ? path.join(dir, file) : null;
}

/** Candidate library folders, in the order above (duplicates and folders without a package.json dropped). */
function candidates(projectRoot) {
  const roots = [...new Set([OWN_ROOT, projectRoot, process.cwd()].filter(Boolean))];
  const dirs = libraryNames().map(name => packageDirOf(name, roots));
  dirs.push(path.join(path.dirname(OWN_ROOT), path.basename(OWN_ROOT).replace(/-expo$/, '')));
  if (projectRoot) {
    try {
      const app = JSON.parse(fs.readFileSync(path.join(projectRoot, 'package.json'), 'utf8'));
      for (const name of Object.keys({...app.dependencies, ...app.devDependencies})) dirs.push(packageDirOf(name, [projectRoot]));
    } catch {
      // no app package.json: the names above are all there is
    }
  }
  const seen = new Set();
  return dirs.filter(dir => {
    if (!dir || dir === OWN_ROOT || !fs.existsSync(path.join(dir, 'package.json'))) return false;
    const real = fs.realpathSync(dir);
    if (seen.has(real)) return false;
    seen.add(real);
    return true;
  });
}

function fixLine(name) {
  const range = OWN.peerDependencies?.[name] ?? Object.entries(OWN.peerDependencies ?? {}).find(([peer]) => peer !== 'expo')?.[1];
  return `install a ${name} version this package supports${range ? ` (${range})` : ''}, or the ${OWN.name} release that matches the library's`;
}

let cached = null;

/**
 * The library's seam (`internal/config-plugin`) for the app at `projectRoot` (default: the last app asked for, else the working
 * directory). Throws, naming the fix, when the library is missing, predates this package or has another seam revision.
 */
function library(projectRoot) {
  if (cached && (projectRoot === undefined || cached.projectRoot === projectRoot)) return cached.host;
  const name = libraryNames()[0] ?? 'the library';
  for (const dir of candidates(projectRoot)) {
    const pkg = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
    const surface = seamFileOf(dir, pkg);
    if (!surface || !fs.existsSync(surface)) {
      // Another package of the app, or a library older than the split (it still was the Expo plugin itself).
      if (libraryNames().includes(pkg.name) || fs.existsSync(path.join(dir, 'platform', 'plugin', 'index.js'))) {
        throw new Error(`${OWN.name} ${OWN.version}: ${pkg.name} ${pkg.version} (${dir}) has no Expo adapter seam (${SEAM}; it predates ${OWN.name}): ${fixLine(pkg.name)}`);
      }
      continue;
    }
    const host = require(surface);
    if (host.SURFACE !== SURFACE) throw new Error(`${OWN.name} ${OWN.version} reads seam revision ${SURFACE} of ${host.name}, but ${dir} has ${host.SURFACE}: ${fixLine(host.name)}`);
    cached = {projectRoot, host};
    return host;
  }
  throw new Error(`${OWN.name} ${OWN.version}: the library is not installed in this app: ${fixLine(name)}`);
}

/** Tests: forget the resolved library. */
function resetForTesting() {
  cached = null;
}

module.exports = {library, libraryNames, resetForTesting, SURFACE, OWN_NAME: OWN.name, OWN_VERSION: OWN.version};
