// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `@astryxdesign/react-native/babel`: the import rewrite a consumer app adds to its Babel config, so one import from the
 * package root costs the modules it names, not the catalog.
 *
 *   // babel.config.js
 *   module.exports = {presets: ['module:@react-native/babel-preset'], plugins: ['@astryxdesign/react-native/babel']};
 *
 * Metro bundles every module a static import names and has no tree shaking, so `import {Button} from
 * '@astryxdesign/react-native'` bundles the root barrel and, through it, every component, theme and host the package
 * exports (a one-button app: about 2.3 MB of JavaScript over React Native's own). This plugin rewrites each named import
 * (and `export {…} from`) of the package root to the module that declares the name, read from `import-map.json`
 * (generated beside the root barrel by `npm run generate`, so the two never disagree):
 *
 *   import {Button, neutralTheme} from '@astryxdesign/react-native';
 *   // becomes (in src/App.tsx)
 *   import {Button} from '../node_modules/@astryxdesign/react-native/lib/src/Button/Button';
 *   import {neutralTheme} from '../node_modules/@astryxdesign/react-native/lib/src/theme/generated/neutralTheme';
 *
 * The target is a path into the installed package, relative to the importing file — the `node_modules/@astryxdesign/
 * react-native` the file's own resolution reaches (found walking up from it, a `file:` install's symlink kept), else
 * the package this plugin ships in — so the package's `exports` map stays as it is (the modules are not public entry
 * points), Metro, Jest and TypeScript need no extra configuration, and the output depends only on the file's place in
 * its project, never on where the project sits on disk: Metro's transform cache is keyed on content and project-relative
 * path, and an absolute path in the output would be served stale to a moved project or to a second project with the
 * same file. What remains of that cache property: two projects on one machine with the same file content and
 * project-relative path but the package at a different `node_modules` depth (monorepo hoisting) share a cache entry —
 * `packageDir` is the explicit escape. The target tree is the one the package's own `exports`
 * resolve to: a packed install ships compiled JavaScript under `lib/` beside the sources, and its `exports` point
 * `default` there (`./lib/src/index.js`), so the rewrite targets `lib/<module>` — the same files the subpaths and the
 * root load — and never a second copy of a module from `src/`; in the repository (source-only `exports`) it targets
 * `src/`. Which tree is read once from the installed `package.json` (`target: 'auto'`); a bundler configured with the
 * `@astryxdesign/source` condition passes `target: 'source'`. The public API is unchanged: the consumer keeps importing
 * from the root; a name the map does not know (a type, a name added after the map was generated) stays on the root
 * import, which keeps working at the old cost. Namespace imports (`import * as Astryx`), `export * from` (an
 * ExportAllDeclaration), default imports and other subpaths (`./navigation`, `./storage`, …) are left alone: they are
 * already as narrow as their entry. Type-only imports and specifiers never reach the rewrite: Babel's TypeScript plugin
 * erases them at Program enter, before this visitor runs — unless a project keeps them (`onlyRemoveTypeImports`, Flow),
 * which is why `strict` is off by default: such a name stays on the root import instead of failing the build.
 *
 * Options: `root` (the package name to rewrite; default `@astryxdesign/react-native`), `map` (an import map object or
 * a path to one; default the package's `import-map.json`), `packageDir` (the installed package's directory; default
 * the `node_modules/@astryxdesign/react-native` above the importing file, else the one this plugin ships in — set it to
 * the directory your bundler resolves the package to when a workspace loads the plugin from another copy, so the
 * library loads once), `target` (`'auto'` — `lib/` when the installed package's
 * `exports` resolve there, else the sources; `'lib'`; `'source'`), `strict` (fail the build on a value name the map
 * does not know, instead of leaving it on the root import; default false, see above).
 */
'use strict';

const fs = require('fs');
const path = require('path');

const DEFAULT_ROOT = '@astryxdesign/react-native';
const PLUGIN_NAME = 'astryx-react-native-imports';

/** The import map: the given object, a file by path, or the package's own. */
function loadMap(option) {
  if (option && typeof option === 'object') return checkMap(option);
  return checkMap(require(typeof option === 'string' ? path.resolve(option) : './import-map.json'));
}

function checkMap(map) {
  if (!map || map.format !== 'astryx-import-map/1' || !map.modules || typeof map.modules !== 'object') {
    throw new Error(`${PLUGIN_NAME}: the import map must be an astryx-import-map/1 object with a "modules" table`);
  }
  return map;
}

/** The package this plugin ships in: the one the consumer installed. */
const OWN_PACKAGE_DIR = path.resolve(__dirname, '..');

/**
 * Where the installed package's modules live, from its own `package.json`: `'lib'` when the root export's `default`
 * (or `react-native`) condition points under `./lib/` — a packed install, whose subpaths resolve there too — else
 * `'source'`. A missing or unreadable manifest means the sources (the repository's own layout).
 */
function detectTarget(packageDir) {
  let manifest;
  try {
    manifest = JSON.parse(fs.readFileSync(path.join(packageDir, 'package.json'), 'utf8'));
  } catch {
    return 'source';
  }
  const root = manifest.exports && typeof manifest.exports === 'object' ? manifest.exports['.'] : manifest.main;
  const candidates = typeof root === 'string' ? [root] : root && typeof root === 'object' ? [root.default, root['react-native']] : [manifest.main];
  return candidates.some(candidate => typeof candidate === 'string' && /^\.\/lib\//.test(candidate)) ? 'lib' : 'source';
}

/** The package-relative path of a map module in the target tree: `lib/src/Button/Button` or `src/Button/Button`. */
function targetPath(module, target) {
  return target === 'lib' ? `lib/${module}` : module;
}

/**
 * The installed package as the importing file reaches it: `node_modules/<root>/` found walking up from the file's
 * directory (a `file:` or workspace install's symlink kept, so the path stays inside the project), else the package
 * this plugin ships in. Cached per directory.
 */
function installedPackageDir(filename, root, cache) {
  if (!filename) return OWN_PACKAGE_DIR;
  const from = path.dirname(filename);
  if (cache.has(from)) return cache.get(from);
  let dir = from;
  let found = OWN_PACKAGE_DIR;
  for (;;) {
    const candidate = path.join(dir, 'node_modules', ...root.split('/'));
    if (fs.existsSync(path.join(candidate, 'package.json'))) {
      found = candidate;
      break;
    }
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  cache.set(from, found);
  return found;
}

/** The import specifier for a target file from the importing file: relative (`./` or `../`), posix separators. */
function specifierFor(filename, file) {
  if (!filename) return file;
  const relative = path.relative(path.dirname(filename), file).split(path.sep).join('/');
  return relative.startsWith('.') ? relative : `./${relative}`;
}

/** The imported name of a specifier (`import {a as b}` → `a`; a string-literal name as is). */
function importedName(node) {
  return node.type === 'Identifier' ? node.name : node.value;
}

module.exports = function astryxImports(api, options = {}) {
  api.assertVersion(7);
  const t = api.types;
  const root = options.root || DEFAULT_ROOT;
  const map = loadMap(options.map);
  const strict = options.strict === true;
  if (options.target !== undefined && options.target !== 'auto' && options.target !== 'lib' && options.target !== 'source') throw new Error(`${PLUGIN_NAME}: target must be 'auto', 'lib' or 'source' (got ${JSON.stringify(options.target)})`);
  const fixedPackageDir = options.packageDir ? path.resolve(options.packageDir) : null;
  const packageDirs = new Map();
  const targets = new Map();
  /** The installed package for a file and the tree its exports resolve to. */
  const layoutFor = filename => {
    const packageDir = fixedPackageDir ?? installedPackageDir(filename, root, packageDirs);
    if (!targets.has(packageDir)) targets.set(packageDir, options.target === undefined || options.target === 'auto' ? detectTarget(packageDir) : options.target);
    return {packageDir, target: targets.get(packageDir)};
  };

  /** The declaring module of a value name and the name it is declared under there (`module#name` in the map), or null. */
  const moduleOf = name => {
    if (!Object.prototype.hasOwnProperty.call(map.modules, name)) return null;
    const entry = String(map.modules[name]);
    const hash = entry.indexOf('#');
    return hash === -1 ? {module: entry, name} : {module: entry.slice(0, hash), name: entry.slice(hash + 1)};
  };

  /**
   * Splits a declaration's specifiers into groups by target module (its specifier from the importing file) and the ones
   * that stay: default and namespace imports, type-only specifiers, and names the map does not know.
   */
  function group(specifiers, isType, state) {
    const {packageDir, target} = layoutFor(state.filename);
    const byModule = new Map();
    const kept = [];
    for (const specifier of specifiers) {
      const named = specifier.type === 'ImportSpecifier' || specifier.type === 'ExportSpecifier';
      const typeOnly = isType || (named && (specifier.importKind === 'type' || specifier.exportKind === 'type'));
      const name = named ? importedName(specifier.type === 'ImportSpecifier' ? specifier.imported : specifier.local) : null;
      const module = named && !typeOnly ? moduleOf(name) : null;
      if (module === null) {
        if (named && !typeOnly && strict) {
          throw state.file.buildCodeFrameError(specifier, `${PLUGIN_NAME}: "${name}" is not in the import map of ${root} (regenerate the map, or import it from the module that declares it)`);
        }
        kept.push(specifier);
        continue;
      }
      const file = specifierFor(state.filename, path.join(packageDir, targetPath(module.module, target)));
      if (!byModule.has(file)) byModule.set(file, []);
      byModule.get(file).push(module.name === name ? specifier : renamed(specifier, module.name));
    }
    return {byModule, kept};
  }

  /** The specifier importing (or re-exporting) `declared` from the declaring module under the consumer's local name. */
  function renamed(specifier, declared) {
    if (specifier.type === 'ImportSpecifier') return t.importSpecifier(specifier.local, t.identifier(declared));
    return t.exportSpecifier(t.identifier(declared), specifier.exported);
  }

  return {
    name: PLUGIN_NAME,
    visitor: {
      ImportDeclaration(nodePath, state) {
        const node = nodePath.node;
        if (node.source.value !== root || node.importKind === 'type' || node.importKind === 'typeof') return;
        const {byModule, kept} = group(node.specifiers, false, state);
        if (byModule.size === 0) return;
        const replacements = [];
        for (const [file, specifiers] of byModule) replacements.push(t.importDeclaration(specifiers, t.stringLiteral(file)));
        if (kept.length) {
          const rest = t.importDeclaration(kept, t.stringLiteral(root));
          rest.importKind = node.importKind;
          replacements.push(rest);
        }
        nodePath.replaceWithMultiple(replacements);
      },
      ExportNamedDeclaration(nodePath, state) {
        const node = nodePath.node;
        if (!node.source || node.source.value !== root || node.exportKind === 'type') return;
        const {byModule, kept} = group(node.specifiers, false, state);
        if (byModule.size === 0) return;
        const replacements = [];
        for (const [file, specifiers] of byModule) replacements.push(t.exportNamedDeclaration(null, specifiers, t.stringLiteral(file)));
        if (kept.length) replacements.push(t.exportNamedDeclaration(null, kept, t.stringLiteral(root)));
        nodePath.replaceWithMultiple(replacements);
      },
    },
  };
};
