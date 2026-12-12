// Copyright (c) Meta Platforms, Inc. and affiliates.

// Extension packages: another package adds verbs to `astryx-react-native` by declaring, in its own package.json,
//
//   "astryxCli": {"apiVersion": 1, "verbs": "./cli"}
//
// where `verbs` is a folder of verb modules shaped exactly like platform/cli/verbs/<verb>.js ({name, summary, usage,
// run(argv, io)}). The dispatcher finds extensions the way the Astryx CLI finds its integrations: among the packages the
// app DECLARES as dependencies (the keys of dependencies, devDependencies and optionalDependencies in the app's
// package.json, resolved from node_modules at or above the app), never by walking node_modules — a dependency of a
// dependency did not ask to add verbs to this app. Built-in verbs come first and cannot be shadowed: an extension verb
// with a built-in's name is refused by name; between two extensions the first by package name wins and the loser is
// reported. `apiVersion` is the verb contract's version (1 today); another value is refused with the package named.
'use strict';

const fs = require('fs');
const path = require('path');

const API_VERSION = 1;
const DEPENDENCY_FIELDS = ['dependencies', 'devDependencies', 'optionalDependencies'];
const VERB_FILE = /^[a-z][a-z0-9-]*\.js$/;

/** The nearest folder at or above `from` with a package.json, or null. */
function findAppRoot(from) {
  let dir = path.resolve(from);
  for (;;) {
    if (fs.existsSync(path.join(dir, 'package.json'))) return dir;
    const parent = path.dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
}

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

/** `node_modules/<name>` at or above `appRoot`, the way Node resolves a bare import from the app. */
function resolvePackageDir(appRoot, name) {
  if (typeof name !== 'string' || !name || path.isAbsolute(name) || name.split('/').some(part => part === '.' || part === '..')) return null;
  let dir = appRoot;
  for (;;) {
    const candidate = path.join(dir, 'node_modules', ...name.split('/'));
    if (fs.existsSync(path.join(candidate, 'package.json'))) return candidate;
    const parent = path.dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
}

/**
 * The extension packages an app declares, in package-name order:
 * `[{name, dir, verbsDir, apiVersion, problems: string[]}]`. A package with a malformed field is returned with the
 * problem and no verbs, so the dispatcher can say why it is not there. `cwd` is where the run started.
 */
function findExtensions(cwd) {
  const appRoot = findAppRoot(cwd);
  if (!appRoot) return [];
  const app = readJson(path.join(appRoot, 'package.json'));
  if (!app) return [];
  const names = [...new Set(DEPENDENCY_FIELDS.flatMap(field => Object.keys(app[field] ?? {})))].sort();
  const extensions = [];
  for (const name of names) {
    const dir = resolvePackageDir(appRoot, name);
    if (!dir) continue;
    const pkg = readJson(path.join(dir, 'package.json'));
    if (!pkg || pkg.astryxCli === undefined) continue;
    const problems = [];
    const field = pkg.astryxCli;
    let verbsDir = null;
    if (typeof field !== 'object' || field === null || Array.isArray(field)) problems.push('"astryxCli" must be an object {apiVersion, verbs}');
    else {
      if (field.apiVersion !== API_VERSION) problems.push(`"astryxCli.apiVersion" is ${JSON.stringify(field.apiVersion)}; this ${pkg.name ?? name} needs ${API_VERSION} (update one of the two packages)`);
      if (typeof field.verbs !== 'string' || !field.verbs.startsWith('./') || field.verbs.split('/').includes('..')) problems.push('"astryxCli.verbs" must be a relative folder inside the package ("./cli")');
      else {
        verbsDir = path.resolve(dir, field.verbs);
        if (!fs.existsSync(verbsDir) || !fs.statSync(verbsDir).isDirectory()) problems.push(`"astryxCli.verbs" ${field.verbs} is not a folder in the installed package`);
      }
    }
    extensions.push({name: pkg.name ?? name, dir, verbsDir: problems.length ? null : verbsDir, apiVersion: field?.apiVersion, problems});
  }
  return extensions;
}

/** The verb names an extension's folder holds, alphabetically. */
function extensionVerbNames(extension) {
  if (!extension.verbsDir) return [];
  return fs.readdirSync(extension.verbsDir).filter(file => VERB_FILE.test(file)).map(file => file.slice(0, -3)).sort();
}

module.exports = {API_VERSION, DEPENDENCY_FIELDS, findAppRoot, resolvePackageDir, findExtensions, extensionVerbNames};
