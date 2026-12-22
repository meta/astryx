// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Static JavaScript module export inspection.
 *
 * Proves a runtime export without executing package code. Local ESM re-exports
 * are followed recursively, and so is a re-export of the package's own name,
 * through its `exports` as Node resolves it; unresolved or unparsable modules
 * fail closed. A
 * check that must fail only what it proves asks for a verdict: an export is
 * present (followed to its declaration, `const` aliases included), proved
 * absent, or unknown with the reason.
 *
 * @input A module path and runtime export name, or a module path and the
 *   exports to try
 * @output Whether that export can be proved statically, the file and binding
 *   that declare it, a present / absent / unknown verdict with its reason, or
 *   the exported object literal as plain data
 * @position packages/cli/foundation/discovery — shared package inspection
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import {findInstalledPackage} from '../fs/paths.mjs';
import {fileStamp, recordContentRead} from '../fs/read-record.mjs';
import {inspectPackageExport} from './package-exports.mjs';
import {babelParser} from '../runtime/lazy-dependencies.mjs';
import {TS_SOURCES} from '../render/ts-paths.mjs';

const MODULE_EXTENSIONS = [
  '.mjs',
  '.js',
  '.cjs',
  '.mts',
  '.ts',
  '.cts',
  '.tsx',
  '.jsx',
];
// The options jscodeshift's tsx parser passes to Babel, so the same sources
// parse, without tokens or the recast layer: these reads only look at the tree.
/** @type {import('@babel/parser').ParserOptions} */
const PARSE_OPTIONS = /** @type {any} */ ({
  sourceType: 'module',
  allowImportExportEverywhere: true,
  allowReturnOutsideFunction: true,
  plugins: [
    'jsx',
    'asyncGenerators',
    'decoratorAutoAccessors',
    'bigInt',
    'classPrivateMethods',
    'classPrivateProperties',
    'classProperties',
    'decorators-legacy',
    'doExpressions',
    'dynamicImport',
    'exportDefaultFrom',
    'exportExtensions',
    'exportNamespaceFrom',
    'functionBind',
    'functionSent',
    'importAttributes',
    'importMeta',
    'nullishCoalescingOperator',
    'numericSeparator',
    'objectRestSpread',
    'optionalCatchBinding',
    'optionalChaining',
    ['pipelineOperator', {proposal: 'minimal'}],
    'throwExpressions',
    'typescript',
  ],
});

/**
 * The most modules whose text and tree are kept; the least recently used go
 * first. The modules one command reads again are few: a package entry, the
 * barrels it re-exports and a set's own modules stay kept while they are
 * read. A library of tens of thousands of icon modules reads each one once
 * or twice in a row, so they pass through, and memory stays flat however
 * many modules a library has.
 */
const MAX_KEPT_MODULES = 256;

/**
 * Modules parsed in this process, by path, reused while the file is unchanged:
 * one command can ask about the same module more than once. Most recently
 * used last.
 * @type {Map<string, {stamp: string, ast: any}>}
 */
const parsedModules = new Map();

/**
 * Module texts read in this process, by path, reused while the file is
 * unchanged. Most recently used last.
 * @type {Map<string, {stamp: string, text: string}>}
 */
const moduleTexts = new Map();

/**
 * The kept entry of `file` while its stamp is `stamp`, marked most recently
 * used.
 * @template {{stamp: string}} T
 * @param {Map<string, T>} kept
 * @param {string} file
 * @param {string} stamp
 * @returns {T | undefined}
 */
function keptEntry(kept, file, stamp) {
  const entry = kept.get(file);
  if (entry?.stamp !== stamp) return undefined;
  kept.delete(file);
  kept.set(file, entry);
  return entry;
}

/**
 * Keep `entry` for `file`; past {@link MAX_KEPT_MODULES}, the least recently
 * used entry goes. An entry read under the absent stamp `-` is not kept: the
 * file appeared after its stamp, and a kept entry would outlive its removal.
 * @template {{stamp: string}} T
 * @param {Map<string, T>} kept
 * @param {string} file
 * @param {T} entry
 */
function keepEntry(kept, file, entry) {
  if (entry.stamp === '-') return;
  kept.delete(file);
  kept.set(file, entry);
  if (kept.size > MAX_KEPT_MODULES) {
    kept.delete(/** @type {string} */ (kept.keys().next().value));
  }
}

/**
 * The text of `file`, kept while its stamp (`fileStamp`) is the same. A kept
 * text still counts as a read of the file, so a caller that keeps its own
 * result while what it read is unchanged sees a change to it.
 * @param {string} file
 */
function moduleText(file) {
  recordContentRead(file);
  const stamp = fileStamp(file);
  const cached = keptEntry(moduleTexts, file, stamp);
  if (cached) return cached.text;
  const text = fs.readFileSync(file, 'utf-8');
  keepEntry(moduleTexts, file, {stamp, text});
  return text;
}

/**
 * The parsed module at `file`, kept while its stamp is the same, and counted
 * as a read of the file as `moduleText` is.
 * @param {string} file
 */
function parseModule(file) {
  recordContentRead(file);
  const stamp = fileStamp(file);
  const cached = keptEntry(parsedModules, file, stamp);
  if (cached) return cached.ast;
  const ast = babelParser().parse(moduleText(file), PARSE_OPTIONS);
  keepEntry(parsedModules, file, {stamp, ast});
  return ast;
}

// `export *`: the one way a module exports a name it never writes.
const EXPORT_ALL_RE = /\bexport\s*\*/;

/**
 * Whether `text` has `word` with no identifier character on either side.
 * @param {string} text
 * @param {string} word
 */
function writesWord(text, word) {
  for (
    let at = text.indexOf(word);
    at !== -1;
    at = text.indexOf(word, at + 1)
  ) {
    const before = text[at - 1] ?? '';
    const after = text[at + word.length] ?? '';
    if (!/[\w$]/.test(before) && !/[\w$]/.test(after)) return true;
  }
  return false;
}

const NOT_CHILDREN = new Set([
  'loc',
  'start',
  'end',
  'extra',
  'comments',
  'leadingComments',
  'trailingComments',
  'innerComments',
]);

/**
 * Every node of `type` under each tree walked, by tree and type: a parsed
 * module is cached and never changes, so a library of a thousand icons is
 * walked once per type, not once per export looked up.
 * @type {WeakMap<object, Map<string, readonly any[]>>}
 */
const nodesByTree = new WeakMap();

/**
 * Every node of `type` in the tree, at any depth, in source order. The
 * answer is shared: callers only read it.
 * @param {any} node
 * @param {string} type
 * @returns {readonly any[]}
 */
function nodesOfType(node, type) {
  return cachedNodes(node, `all\0${type}`, () =>
    collectNodesOfType(node, type, []),
  );
}

/**
 * The module declarations of `type` at a program's top level, in source
 * order: a library file is read without a walk of every function in it. A
 * declaration nested in a namespace is not one of them. Only the readers of
 * icon-set libraries use this: the parse-failure and re-export checks,
 * {@link moduleExportOrigin} and the readers built on it, and
 * {@link followedExportNames}. {@link bindingOrigin}, and so
 * {@link aliasedOrigin}, {@link elementPropOrigins} and
 * {@link moduleExportOrigins}, read with {@link nodesOfType}, as do the
 * other readers.
 * @param {any} program
 * @param {string} type
 * @returns {readonly any[]}
 */
function moduleDeclarations(program, type) {
  return cachedNodes(program, `top\0${type}`, () => topLevel(program, type));
}

/**
 * @param {any} node
 * @param {string} key
 * @param {() => readonly any[]} find
 * @returns {readonly any[]}
 */
function cachedNodes(node, key, find) {
  if (node == null || typeof node !== 'object') return [];
  let byType = nodesByTree.get(node);
  if (!byType) {
    byType = new Map();
    nodesByTree.set(node, byType);
  }
  const cached = byType.get(key);
  if (cached) return cached;
  const found = find();
  byType.set(key, found);
  return found;
}

/**
 * @param {any} node
 * @param {string} type
 * @param {any[]} found
 * @returns {any[]}
 */
function collectNodesOfType(node, type, found) {
  if (Array.isArray(node)) {
    for (const child of node) collectNodesOfType(child, type, found);
    return found;
  }
  if (node == null || typeof node !== 'object') return found;
  if (node.type === type) found.push(node);
  for (const key in node) {
    if (NOT_CHILDREN.has(key)) continue;
    const child = node[key];
    if (child != null && typeof child === 'object') {
      collectNodesOfType(child, type, found);
    }
  }
  return found;
}

/** What a bundler also adds to an extensionless specifier. */
const BUNDLER_EXTENSIONS = [...MODULE_EXTENSIONS, '.json'];

/** @param {string} file */
function isFileOnDisk(file) {
  try {
    return fs.statSync(file).isFile();
  } catch {
    return false;
  }
}

/**
 * The file a relative import names: the path itself, then each module
 * extension, then a folder's index. Null for a bare specifier or no file.
 *
 * With `bundler`, it resolves as an app's bundler does: a `?query` or
 * `#hash` is not part of the path; a `.js`-family specifier may name the
 * TypeScript file of its stem; `.json` is tried too; and a folder resolves
 * through its package.json `module` or `main` before its index. `extensions`
 * replaces the module extensions (`['.css']` for a stylesheet `@import`), and
 * `isFile` decides whether a file is there (by default, on disk), so a caller
 * can resolve against a list of files, such as what a package ships.
 * @param {unknown} specifier
 * @param {string} fromFile absolute path of the importing file
 * @param {{bundler?: boolean, extensions?: readonly string[], isFile?: (file: string) => boolean}} [options]
 * @returns {string|null}
 */
export function resolveLocalModule(specifier, fromFile, options = {}) {
  if (typeof specifier !== 'string' || !specifier.startsWith('.')) return null;
  const {bundler = false, isFile = isFileOnDisk} = options;
  const extensions =
    options.extensions ?? (bundler ? BUNDLER_EXTENSIONS : MODULE_EXTENSIONS);
  const written = bundler ? specifier.replace(/[?#].*$/su, '') : specifier;
  const base = path.resolve(path.dirname(fromFile), written);
  const candidates = [base];
  if (bundler) {
    const extension = path.extname(base);
    for (const typed of TS_SOURCES[extension] ?? []) {
      candidates.push(`${base.slice(0, -extension.length)}${typed}`);
    }
  }
  candidates.push(...extensions.map(extension => `${base}${extension}`));
  if (bundler && isFile(path.join(base, 'package.json'))) {
    try {
      const pkg = JSON.parse(
        fs.readFileSync(path.join(base, 'package.json'), 'utf-8'),
      );
      for (const field of ['module', 'main']) {
        if (typeof pkg?.[field] !== 'string') continue;
        const entry = path.resolve(base, pkg[field]);
        candidates.push(
          entry,
          ...extensions.map(extension => `${entry}${extension}`),
        );
      }
    } catch {
      // A package.json that does not parse names no entry.
    }
  }
  candidates.push(
    ...extensions.map(extension => path.join(base, `index${extension}`)),
  );
  return candidates.find(candidate => isFile(candidate)) ?? null;
}

/**
 * The file a re-export's specifier names, from the file that writes it: a
 * relative path, the package that holds the file by its own name, or an
 * installed package (its `exports` map honored, else its `module` or
 * `main`), found through node_modules from that file. Only
 * the icon-set readers follow packages; every other reader in this module
 * uses {@link resolveLocalModule}, which follows relative paths alone.
 * @param {unknown} specifier
 * @param {string} fromFile
 */
function resolveModuleOrPackage(specifier, fromFile) {
  if (typeof specifier !== 'string') return null;
  if (!specifier.startsWith('.'))
    return resolvePackageModule(specifier, fromFile);
  return resolveLocalModule(specifier, fromFile);
}

/**
 * A bare specifier split into its package name and its subpath (`.` or
 * `./rest`).
 * @param {string} specifier
 */
function splitPackageSpecifier(specifier) {
  const parts = specifier.split('/');
  const count = specifier.startsWith('@') ? 2 : 1;
  const rest = parts.slice(count).join('/');
  return {
    name: parts.slice(0, count).join('/'),
    subpath: rest ? `./${rest}` : '.',
  };
}

/**
 * How a bare specifier names the package that holds `fromFile`, as Node
 * resolves it: the nearest package.json above the file is its package, and a
 * package that declares `exports` imports itself by its own name through that
 * map, before any node_modules lookup. Null when the specifier names another
 * package; otherwise `target` is the file the map gives, or null when the map
 * does not export that subpath.
 * @param {string} specifier a bare package specifier, with an optional subpath
 * @param {string} fromFile
 * @returns {{target: string | null} | null}
 */
function resolveSelfReference(specifier, fromFile) {
  if (specifier.startsWith('node:') || specifier.startsWith('/')) return null;
  const {name, subpath} = splitPackageSpecifier(specifier);
  let dir = path.dirname(fromFile);
  for (;;) {
    const manifest = path.join(dir, 'package.json');
    if (isFileOnDisk(manifest)) {
      /** @type {Record<string, any>} */
      let pkg;
      try {
        pkg = JSON.parse(moduleText(manifest));
      } catch {
        return null;
      }
      if (pkg?.name !== name || pkg.exports === undefined) return null;
      return {target: inspectPackageExport(pkg, dir, subpath).target};
    }
    const parent = path.dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
}

/**
 * The module file a bare package specifier names from a file: the
 * package's exports map, else its `module`, `main` or index file.
 * @param {string} specifier a bare package specifier, with an optional subpath
 * @param {string} fromFile
 * @returns {string | null}
 */
export function resolvePackageModule(specifier, fromFile) {
  if (specifier.startsWith('node:') || specifier.startsWith('/')) return null;
  const self = resolveSelfReference(specifier, fromFile);
  if (self) return self.target;
  const {name, subpath} = splitPackageSpecifier(specifier);
  const rest = subpath === '.' ? '' : subpath.slice(2);
  // Node's own resolution: every ancestor's node_modules, no depth cap.
  const packageDir = findInstalledPackage(
    path.dirname(fromFile),
    name,
    Infinity,
  );
  if (!packageDir) return null;
  /** @type {Record<string, any>} */
  let pkg;
  try {
    pkg = JSON.parse(
      fs.readFileSync(path.join(packageDir, 'package.json'), 'utf-8'),
    );
  } catch {
    return null;
  }
  if (pkg.exports !== undefined) {
    return inspectPackageExport(pkg, packageDir, subpath).target;
  }
  const entry = rest || pkg.module || pkg.main || 'index';
  const base = path.join(packageDir, entry);
  return (
    [
      base,
      ...MODULE_EXTENSIONS.map(extension => `${base}${extension}`),
      ...MODULE_EXTENSIONS.map(extension =>
        path.join(base, `index${extension}`),
      ),
    ].find(candidate => {
      try {
        return fs.statSync(candidate).isFile();
      } catch {
        return false;
      }
    }) ?? null
  );
}

/**
 * The first module, from `file` through its relative re-exports, that does
 * not parse, with the parser's message; null when every one parses.
 * @param {string} file
 * @returns {{file: string, message: string} | null}
 */
export function moduleParseFailure(file) {
  /** @type {Set<string>} */
  const seen = new Set([file]);
  /** @type {string[]} */
  const queue = [file];
  for (let at = 0; at < queue.length; at++) {
    const next = queue[at];
    let ast;
    try {
      ast = parseModule(next);
    } catch (error) {
      return {
        file: next,
        message: error instanceof Error ? error.message : String(error),
      };
    }
    for (const type of ['ExportNamedDeclaration', 'ExportAllDeclaration']) {
      for (const node of moduleDeclarations(ast.program, type)) {
        const specifier = node.source?.value;
        if (typeof specifier !== 'string' || !specifier.startsWith('.')) {
          continue;
        }
        const target = resolveLocalModule(specifier, next);
        if (target && !seen.has(target)) {
          seen.add(target);
          queue.push(target);
        }
      }
    }
  }
  return null;
}

/**
 * The re-exports of a module whose source the reader could not follow:
 * each `export ... from '<specifier>'` that resolves to no file.
 * @param {string} file
 * @returns {string[]}
 */
export function unfollowedReexports(file) {
  let ast;
  try {
    ast = parseModule(file);
  } catch {
    return [];
  }
  /** @type {Set<string>} */
  const missing = new Set();
  for (const type of ['ExportNamedDeclaration', 'ExportAllDeclaration']) {
    for (const node of moduleDeclarations(ast.program, type)) {
      const specifier = node.source?.value;
      if (typeof specifier !== 'string' || node.exportKind === 'type') continue;
      if (!resolveModuleOrPackage(specifier, file)) missing.add(specifier);
    }
  }
  return [...missing].sort();
}

/** Declarations that name a type, which a type-aware read also follows. */
const TYPE_DECLARATIONS = [
  'TSInterfaceDeclaration',
  'TSTypeAliasDeclaration',
  'TSEnumDeclaration',
  'TSModuleDeclaration',
  'TSDeclareFunction',
];

/**
 * @param {any} declaration
 * @param {string} exportName
 * @param {boolean} [types] also count type declarations and `declare` ones
 */
function declarationExports(declaration, exportName, types = false) {
  return declaredNames(declaration, types).includes(exportName);
}

/**
 * The names an exported declaration binds.
 * @param {any} declaration
 * @param {boolean} [types] also count type declarations and `declare` ones
 * @returns {string[]}
 */
function declaredNames(declaration, types = false) {
  if (!declaration || (declaration.declare === true && !types)) return [];
  if (
    ['FunctionDeclaration', 'ClassDeclaration'].includes(declaration.type) ||
    (types && TYPE_DECLARATIONS.includes(declaration.type))
  ) {
    const name = declaration.id?.name;
    return typeof name === 'string' ? [name] : [];
  }
  if (declaration.type !== 'VariableDeclaration') return [];
  return declaration.declarations
    .filter((/** @type {any} */ item) => item.id?.type === 'Identifier')
    .map((/** @type {any} */ item) => item.id.name);
}

/** @param {any} declaration */
function runtimeDefault(declaration) {
  return (
    declaration != null &&
    declaration.declare !== true &&
    ![
      'TSDeclareFunction',
      'TSInterfaceDeclaration',
      'TSTypeAliasDeclaration',
    ].includes(declaration.type)
  );
}

/**
 * Check one module's static export surface without executing it.
 * @param {string} file
 * @param {string} exportName
 * @param {Set<string>} [seen]
 * @returns {boolean}
 */
export function moduleExportsName(file, exportName, seen = new Set()) {
  return moduleExportSource(file, exportName, seen) != null;
}

/**
 * The file that declares a module's runtime export, without executing it (the
 * module, or where a local re-export leads); null when it cannot be proved.
 * @param {string} file
 * @param {string} exportName
 * @param {Set<string>} [seen]
 * @returns {string | null}
 */
export function moduleExportSource(file, exportName, seen = new Set()) {
  const identity = `${file}\0${exportName}`;
  if (seen.has(identity)) return null;
  seen.add(identity);
  let text;
  try {
    if (!fs.statSync(file).isFile()) return null;
    text = moduleText(file);
  } catch {
    return null;
  }
  // A module whose text writes neither the export's name as a word nor
  // `export *` cannot export it, so it is not parsed. Any `export *` text, even
  // in a comment, leaves the answer to the parsed tree below.
  if (
    exportName !== 'default' &&
    !writesWord(text, exportName) &&
    !EXPORT_ALL_RE.test(text)
  ) {
    return null;
  }

  let ast;
  try {
    ast = parseModule(file);
  } catch {
    return null;
  }

  /** @type {string | null} */
  let found = null;
  nodesOfType(ast.program, 'ExportNamedDeclaration').forEach(
    (/** @type {any} */ node) => {
      if (found || node.exportKind === 'type') return;
      if (declarationExports(node.declaration, exportName)) {
        found = file;
        return;
      }
      for (const specifier of node.specifiers ?? []) {
        if (
          specifier.type !== 'ExportSpecifier' ||
          specifier.exportKind === 'type'
        ) {
          continue;
        }
        const exported = specifier.exported?.name ?? specifier.exported?.value;
        if (exported !== exportName) continue;
        if (!node.source) {
          found = file;
          return;
        }
        const target = resolveLocalModule(node.source.value, file);
        const imported =
          specifier.local?.name ?? specifier.local?.value ?? exportName;
        const declared = target
          ? moduleExportSource(target, imported, seen)
          : null;
        if (declared) {
          found = declared;
          return;
        }
      }
    },
  );
  if (found) return found;

  if (exportName === 'default') {
    const defaults = nodesOfType(ast.program, 'ExportDefaultDeclaration');
    if (
      defaults.some((/** @type {any} */ node) =>
        runtimeDefault(node.declaration),
      )
    ) {
      return file;
    }
  }

  nodesOfType(ast.program, 'ExportAllDeclaration').forEach(
    (/** @type {any} */ node) => {
      if (found || node.exportKind === 'type') return;
      const target = resolveLocalModule(node.source?.value, file);
      if (target) found = moduleExportSource(target, exportName, seen);
    },
  );
  return found;
}

/** The calls that make a React element: createElement, jsx, jsxs, jsxDEV. */
const ELEMENT_CALLS = new Set([
  'createElement',
  'jsx',
  'jsxs',
  'jsxDEV',
  '_jsx',
  '_jsxs',
  '_jsxDEV',
]);

/** @param {any} callee */
function isElementCall(callee) {
  if (callee?.type === 'Identifier') return ELEMENT_CALLS.has(callee.name);
  return (
    callee?.type === 'MemberExpression' &&
    !callee.computed &&
    callee.property?.type === 'Identifier' &&
    ELEMENT_CALLS.has(callee.property.name)
  );
}

/**
 * The module's own top-level statements of one type: an `export` inside a
 * TypeScript namespace names a member of that namespace, not of the module.
 * @param {any} program
 * @param {string} type
 * @returns {any[]}
 */
function topLevel(program, type) {
  return program.body.filter((/** @type {any} */ node) => node.type === type);
}

/**
 * Every runtime name a module exports that this read can see (`default` for
 * a default export), or null when it cannot see them all: an `export *`, `export =`, CommonJS exports, or a
 * file that does not parse.
 * @param {string} file
 * @returns {string[] | null}
 */
export function moduleExportNames(file) {
  let text;
  let ast;
  try {
    if (!fs.statSync(file).isFile()) return null;
    text = moduleText(file);
    ast = parseModule(file);
  } catch {
    return null;
  }
  if (/\bmodule\.exports\b|\bexports\.[$\w]/u.test(text)) return null;
  if (
    topLevel(ast.program, 'TSExportAssignment').length > 0 ||
    topLevel(ast.program, 'ExportAllDeclaration').length > 0
  ) {
    return null;
  }
  /** @type {Set<string>} */
  const names = new Set();
  for (const node of topLevel(ast.program, 'TSImportEqualsDeclaration')) {
    if (!node.isExport) continue;
    // A type-only alias has no runtime value; any other might.
    if (node.importKind === 'type') continue;
    if (typeof node.id?.name !== 'string') return null;
    names.add(node.id.name);
  }
  for (const node of topLevel(ast.program, 'ExportNamedDeclaration')) {
    if (node.exportKind === 'type') continue;
    const declaration = node.declaration;
    if (declaration?.type === 'VariableDeclaration') {
      for (const item of declaration.declarations) {
        if (item.id?.type !== 'Identifier') return null;
        names.add(item.id.name);
      }
    } else if (declaration != null) {
      if (!runtimeDefault(declaration)) continue;
      if (typeof declaration.id?.name !== 'string') return null;
      names.add(declaration.id.name);
    }
    for (const specifier of node.specifiers ?? []) {
      if (specifier.exportKind === 'type') continue;
      const exported = specifier.exported?.name ?? specifier.exported?.value;
      if (typeof exported === 'string') names.add(exported);
    }
  }
  if (
    topLevel(ast.program, 'ExportDefaultDeclaration').some(
      (/** @type {any} */ node) => runtimeDefault(node.declaration),
    )
  ) {
    names.add('default');
  }
  return [...names].sort();
}

/**
 * Every export of a module with where it is declared, in one pass: the same
 * answers as the whole-tree {@link exportOrigin} for each name, read once per
 * module.
 * Pass one `memo` to calls that read the same package, so a module behind
 * many barrels is read once; a memo keeps value and type reads apart, and
 * nothing is kept between memos. One difference follows ESM where
 * {@link exportOrigin} does not: a name re-exported by name from a
 * module that cannot be followed is absent, never filled from `export *`.
 * @param {string} file
 * @param {{types?: boolean, memo?: Map<string, Map<string, {file: string, name: string}>>}} [options]
 * @returns {Map<string, {file: string, name: string}>}
 */
export function moduleExportOrigins(
  file,
  {types = false, memo = new Map()} = {},
) {
  return exportOriginsOf(file, {types, memo, reading: new Map()}).origins;
}

/**
 * @typedef {object} OriginsRead
 * @property {boolean} types
 * @property {Map<string, Map<string, {file: string, name: string}>>} memo
 *   finished maps, keyed by read mode and file
 * @property {Map<string, {depth: number, origins: Map<string, {file: string, name: string}>}>} reading
 *   the modules being read now, by memo key
 */

/**
 * One module's export map, and the shallowest module still being read that
 * it depends on (`low`). A map that depends on a module above it in an
 * `export *` cycle is incomplete until that module finishes, so only a map
 * whose `low` is its own depth goes in the memo.
 * @param {string} file
 * @param {OriginsRead} read
 * @returns {{origins: Map<string, {file: string, name: string}>, low: number}}
 */
function exportOriginsOf(file, read) {
  const key = `${read.types ? 'type' : 'value'}\0${file}`;
  const known = read.memo.get(key);
  if (known) return {origins: known, low: Infinity};
  const open = read.reading.get(key);
  // A module reached again through a cycle reads as what is known so far.
  if (open) return {origins: open.origins, low: open.depth};
  const depth = read.reading.size;
  /** @type {Map<string, {file: string, name: string}>} */
  const origins = new Map();
  let low = Infinity;
  read.reading.set(key, {depth, origins});
  /** @param {string} target */
  const originsOf = target => {
    const result = exportOriginsOf(target, read);
    low = Math.min(low, result.low);
    return result.origins;
  };
  try {
    let ast;
    try {
      if (!fs.statSync(file).isFile()) return {origins, low};
      ast = parseModule(file);
    } catch {
      return {origins, low};
    }
    const {types} = read;
    // A name the module exports by name shadows every `export *`, even when
    // its binding cannot be followed.
    const named = new Set();
    const {declarations, specifiers} = namedExportIndex(ast.program, types);
    for (const node of declarations) {
      for (const name of declaredNames(node.declaration, types)) {
        named.add(name);
        if (!origins.has(name)) {
          origins.set(
            name,
            declaredOrigin(ast, file, node.declaration, name, types),
          );
        }
      }
    }
    for (const [exportName, entries] of specifiers) {
      named.add(exportName);
      if (origins.has(exportName)) continue;
      for (const {node, specifier} of entries) {
        const local =
          specifier.local?.name ?? specifier.local?.value ?? exportName;
        let origin = null;
        if (node.source) {
          const target = resolveModuleOrPackage(node.source.value, file);
          if (target) {
            const result = exportOriginsOf(target, read);
            low = Math.min(low, result.low);
            // A map that depends on a module still being read is partial, so
            // a name missing from it is followed on its own.
            origin =
              result.origins.get(local) ??
              (result.low < Infinity
                ? exportOrigin(target, local, new Set(), nodesOfType, types)
                : null);
          }
        } else {
          origin = bindingOrigin(ast, file, local, new Set(), types);
        }
        if (origin) {
          origins.set(exportName, origin);
          break;
        }
        if (!node.source) break;
      }
    }
    for (const node of nodesOfType(ast.program, 'ExportDefaultDeclaration')) {
      named.add('default');
      if (origins.has('default')) break;
      const declaration = node.declaration;
      if (!types && !runtimeDefault(declaration)) continue;
      const origin =
        declaration.type === 'Identifier'
          ? bindingOrigin(ast, file, declaration.name, new Set(), types)
          : {file, name: 'default'};
      if (origin) origins.set('default', origin);
      break;
    }
    for (const node of nodesOfType(ast.program, 'ExportAllDeclaration')) {
      if ((node.exportKind === 'type' && !types) || node.exported) continue;
      const target = resolveModuleOrPackage(node.source?.value, file);
      if (!target) continue;
      for (const [name, origin] of originsOf(target)) {
        if (name !== 'default' && !named.has(name) && !origins.has(name)) {
          origins.set(name, origin);
        }
      }
    }
    return {origins, low};
  } finally {
    read.reading.delete(key);
    if (low >= depth) read.memo.set(key, origins);
  }
}

/**
 * @typedef {{verdict: 'exports'} | {verdict: 'lacks'} | {verdict: 'unknown', reason: string}} ExportVerdict
 */

/**
 * Whether a module exports `exportName` at runtime, read without executing
 * it: `exports` when a declaration or a followed re-export binds it, `lacks`
 * only when every export the module writes was read and none binds it, and
 * `unknown`, with the first reason, when some export could not be read: a
 * re-export from another package or from a specifier that resolves to no
 * file (the package's own name resolves through its `exports`), a destructured binding, a namespace, an ambient or const enum
 * declaration, `export =`, CommonJS exports, or a file that does not parse.
 * @param {string} file
 * @param {string} exportName
 * @param {Set<string>} [seen]
 * @returns {ExportVerdict}
 */
export function moduleExportVerdict(file, exportName, seen = new Set()) {
  const identity = `${file}\0${exportName}`;
  // A cycle adds nothing a module's own exports have not already said.
  if (seen.has(identity)) return {verdict: 'lacks'};
  seen.add(identity);
  const shown = path.basename(file);
  let text;
  let ast;
  try {
    if (!fs.statSync(file).isFile()) {
      return {verdict: 'unknown', reason: `${shown} is not a file.`};
    }
    text = moduleText(file);
    ast = parseModule(file);
  } catch {
    return {
      verdict: 'unknown',
      reason: `${shown} could not be read or parsed.`,
    };
  }
  /** @type {string[]} */
  const unknown = [];
  if (/\bmodule\.exports\b|\bexports\.[$\w]/u.test(text)) {
    unknown.push(
      `${shown} uses CommonJS exports, whose names this check does not read.`,
    );
  }
  if (topLevel(ast.program, 'TSExportAssignment').length > 0) {
    unknown.push(
      `${shown} uses \`export =\`, whose names this check does not read.`,
    );
  }
  /**
   * Follow a re-export of `imported` from `specifier`.
   * @param {string} specifier
   * @param {string} imported
   * @param {string} what how the reason names what is re-exported
   * @returns {boolean} true when it proves the export
   */
  const follow = (specifier, imported, what) => {
    const self = specifier.startsWith('.')
      ? null
      : resolveSelfReference(specifier, file);
    if (!specifier.startsWith('.') && !self) {
      unknown.push(
        `${shown} re-exports ${what} from "${specifier}", another package this check does not read.`,
      );
      return false;
    }
    const target = self ? self.target : resolveLocalModule(specifier, file);
    if (!target) {
      unknown.push(
        `${shown} re-exports ${what} from "${specifier}", which resolves to no file this check can read.`,
      );
      return false;
    }
    const inner = moduleExportVerdict(target, imported, seen);
    if (inner.verdict === 'exports') return true;
    if (inner.verdict === 'unknown') unknown.push(inner.reason);
    return false;
  };
  // `export import Name = Some.Path;` binds a runtime value unless it is
  // type-only.
  for (const node of topLevel(ast.program, 'TSImportEqualsDeclaration')) {
    if (!node.isExport || node.id?.name !== exportName) continue;
    if (node.importKind === 'type') {
      unknown.push(
        `${shown} exports ${exportName} with \`export import type\`, which has no runtime value this check can see.`,
      );
    } else {
      return {verdict: 'exports'};
    }
  }
  for (const node of topLevel(ast.program, 'ExportNamedDeclaration')) {
    if (node.exportKind === 'type') continue;
    const declaration = node.declaration;
    if (declaration?.type === 'VariableDeclaration') {
      for (const item of declaration.declarations) {
        if (item.id?.type !== 'Identifier') {
          unknown.push(
            `${shown} exports a destructured binding, whose names this check does not read.`,
          );
        } else if (item.id.name === exportName) {
          if (declaration.declare === true) {
            unknown.push(
              `${shown} declares ${exportName} with \`declare\`, which has no runtime value this check can see.`,
            );
          } else {
            return {verdict: 'exports'};
          }
        }
      }
    } else if (declaration != null && declaration.id?.name === exportName) {
      if (
        ['TSInterfaceDeclaration', 'TSTypeAliasDeclaration'].includes(
          declaration.type,
        )
      ) {
        // A type only: no runtime export.
      } else if (declaration.type === 'TSModuleDeclaration') {
        unknown.push(
          `${shown} exports ${exportName} as a TypeScript namespace, which has a runtime value only when it holds one.`,
        );
      } else if (declaration.declare === true || declaration.const === true) {
        unknown.push(
          `${shown} declares ${exportName} as an ambient or const declaration, which has no runtime value this check can see.`,
        );
      } else if (runtimeDefault(declaration)) {
        return {verdict: 'exports'};
      }
    }
    for (const specifier of node.specifiers ?? []) {
      if (specifier.exportKind === 'type') continue;
      const exported = specifier.exported?.name ?? specifier.exported?.value;
      if (exported !== exportName) continue;
      if (!node.source || specifier.type === 'ExportNamespaceSpecifier') {
        return {verdict: 'exports'};
      }
      if (specifier.type !== 'ExportSpecifier') {
        unknown.push(
          `${shown} re-exports ${exportName} in a form this check does not read.`,
        );
        continue;
      }
      const imported =
        specifier.local?.name ?? specifier.local?.value ?? exportName;
      if (follow(String(node.source.value), imported, exportName)) {
        return {verdict: 'exports'};
      }
    }
  }
  if (exportName === 'default') {
    const defaults = topLevel(ast.program, 'ExportDefaultDeclaration');
    if (
      defaults.some((/** @type {any} */ node) =>
        runtimeDefault(node.declaration),
      )
    ) {
      return {verdict: 'exports'};
    }
  }
  for (const node of topLevel(ast.program, 'ExportAllDeclaration')) {
    if (node.exportKind === 'type') continue;
    const exported = node.exported?.name ?? node.exported?.value;
    if (exported != null) {
      if (exported === exportName) return {verdict: 'exports'};
      continue;
    }
    // `export *` never re-exports a default.
    if (exportName === 'default') continue;
    if (follow(String(node.source?.value ?? ''), exportName, 'everything')) {
      return {verdict: 'exports'};
    }
  }
  return unknown.length > 0
    ? {verdict: 'unknown', reason: unknown[0]}
    : {verdict: 'lacks'};
}

/**
 * Whether a module provably does not export `exportName` at runtime: see
 * {@link moduleExportVerdict}.
 * @param {string} file
 * @param {string} exportName
 * @returns {boolean}
 */
export function moduleLacksExport(file, exportName) {
  return moduleExportVerdict(file, exportName).verdict === 'lacks';
}

/**
 * Marks an object {@link staticExportObject} returns (or one inside it) whose
 * source also has properties or spreads it could not read as literals. Not
 * enumerable, so the object compares and serializes as its literal properties.
 */
export const HAS_COMPUTED = Symbol('hasComputed');

const TS_WRAPPERS = new Set([
  'TSSatisfiesExpression',
  'TSAsExpression',
  'TSNonNullExpression',
  'ParenthesizedExpression',
]);

/** @param {any} node */
function withoutTypeWrappers(node) {
  let current = node;
  while (current && TS_WRAPPERS.has(current.type)) current = current.expression;
  return current;
}

/**
 * The object a module exports, as plain data, read without running it: the
 * first of `exportNames` it exports, an object literal in place or a top-level
 * binding (under `satisfies` or `as` too). Only literal values are kept;
 * anything computed, or overridable by a later spread, is left out.
 *
 * @param {string} file
 * @param {readonly string[]} exportNames `default` or named exports, in order
 * @returns {Record<string, unknown> | null}
 */
export function staticExportObject(file, exportNames) {
  /** @type {any[]} */
  let body;
  try {
    body = parseModule(file).program.body;
  } catch {
    return null;
  }

  /** @type {Map<string, any>} top-level bindings to their initializers */
  const bindings = new Map();
  for (const statement of body) {
    const declaration =
      statement.type === 'ExportNamedDeclaration'
        ? statement.declaration
        : statement;
    if (declaration?.type !== 'VariableDeclaration') continue;
    for (const declarator of declaration.declarations) {
      if (declarator.id?.type === 'Identifier' && declarator.init) {
        bindings.set(declarator.id.name, declarator.init);
      }
    }
  }

  /** @param {string} name @returns {any} undefined when not exported */
  const exported = name => {
    for (const statement of body) {
      if (name === 'default' && statement.type === 'ExportDefaultDeclaration') {
        return statement.declaration;
      }
      if (
        statement.type !== 'ExportNamedDeclaration' ||
        statement.exportKind === 'type'
      ) {
        continue;
      }
      if (statement.declaration?.type === 'VariableDeclaration') {
        const declarator = statement.declaration.declarations.find(
          (/** @type {any} */ item) =>
            item.id?.type === 'Identifier' && item.id.name === name,
        );
        if (declarator) return declarator.init ?? null;
      }
      if (statement.source) continue;
      for (const specifier of statement.specifiers ?? []) {
        const as = specifier.exported?.name ?? specifier.exported?.value;
        if (specifier.type === 'ExportSpecifier' && as === name) {
          return {type: 'Identifier', name: specifier.local?.name};
        }
      }
    }
    return undefined;
  };

  /**
   * @param {any} node
   * @param {Set<string>} following bindings being followed, against cycles
   * @returns {unknown} undefined when the value is not a literal
   */
  const literal = (node, following) => {
    const value = withoutTypeWrappers(node);
    switch (value?.type) {
      case 'StringLiteral':
      case 'NumericLiteral':
      case 'BooleanLiteral':
        return value.value;
      case 'NullLiteral':
        return null;
      case 'TemplateLiteral':
        return value.expressions.length === 0
          ? value.quasis[0]?.value.cooked
          : undefined;
      case 'Identifier': {
        if (!bindings.has(value.name) || following.has(value.name)) {
          return undefined;
        }
        const next = new Set(following).add(value.name);
        return literal(bindings.get(value.name), next);
      }
      case 'ArrayExpression':
        return value.elements
          .map((/** @type {any} */ element) =>
            element == null || element.type === 'SpreadElement'
              ? undefined
              : literal(element, following),
          )
          .filter((/** @type {unknown} */ item) => item !== undefined);
      case 'ObjectExpression': {
        /** @type {Record<string, unknown>} */
        let object = {};
        let computed = false;
        for (const property of value.properties) {
          if (property.type === 'SpreadElement') {
            object = {};
            computed = true;
            continue;
          }
          const key = property.computed
            ? undefined
            : (property.key?.name ?? property.key?.value);
          const item =
            typeof key === 'string' && property.type === 'ObjectProperty'
              ? literal(property.value, following)
              : undefined;
          if (item === undefined) computed = true;
          if (typeof key !== 'string') continue;
          if (item === undefined) delete object[key];
          else object[key] = item;
        }
        if (computed) {
          Object.defineProperty(object, HAS_COMPUTED, {value: true});
        }
        return object;
      }
      default:
        return undefined;
    }
  };

  for (const exportName of exportNames) {
    const node = exported(exportName);
    if (node === undefined) continue;
    const value = literal(node, new Set());
    return value != null && typeof value === 'object' && !Array.isArray(value)
      ? /** @type {Record<string, unknown>} */ (value)
      : null;
  }
  return null;
}

/**
 * A module's runtime named exports, indexed once per parsed tree: the
 * export declarations that declare something, and each export specifier by
 * the name it exports, in source order. Each reader of export declarations
 * has its own index, since the readers can find different declarations.
 * @type {WeakMap<object, Map<Function, {declarations: any[], specifiers: Map<string, Array<{node: any, specifier: any}>>}>>}
 */
const namedExportIndexes = new WeakMap();
/** The same index with type-only exports included. */
const typedExportIndexes = new WeakMap();

/**
 * @param {any} program
 * @param {boolean} [types] include type-only exports
 * @param {(node: any, type: string) => readonly any[]} [read] how the
 *   module's export declarations are read
 */
function namedExportIndex(program, types = false, read = nodesOfType) {
  const indexes = types ? typedExportIndexes : namedExportIndexes;
  let byReader = indexes.get(program);
  if (!byReader) {
    byReader = new Map();
    indexes.set(program, byReader);
  }
  const cached = byReader.get(read);
  if (cached) return cached;
  /** @type {any[]} */
  const declarations = [];
  /** @type {Map<string, Array<{node: any, specifier: any}>>} */
  const specifiers = new Map();
  for (const node of read(program, 'ExportNamedDeclaration')) {
    if (node.exportKind === 'type' && !types) continue;
    if (node.declaration) declarations.push(node);
    for (const specifier of node.specifiers ?? []) {
      if (
        specifier.type !== 'ExportSpecifier' ||
        (specifier.exportKind === 'type' && !types)
      ) {
        continue;
      }
      const exported = specifier.exported?.name ?? specifier.exported?.value;
      const list = specifiers.get(exported) ?? [];
      list.push({node, specifier});
      specifiers.set(exported, list);
    }
  }
  const index = {declarations, specifiers};
  byReader.set(read, index);
  return index;
}

/**
 * Where a module's runtime export is declared, as the file and the name it
 * has there, without executing anything: local re-exports, renames, and
 * imported bindings a module exports again are followed. Two exports are the
 * same value when their origins are equal. Null when it cannot be proved.
 * With `types`, type-only exports and type declarations are followed too.
 * @param {string} file
 * @param {string} exportName
 * @param {Set<string>} [seen]
 * @param {{types?: boolean}} [options]
 * @returns {{file: string, name: string} | null}
 */
export function moduleExportOrigin(
  file,
  exportName,
  seen = new Set(),
  {types = false} = {},
) {
  return exportOrigin(file, exportName, seen, moduleDeclarations, types);
}

/**
 * {@link moduleExportOrigin} with the reader of a module's export
 * declarations: {@link moduleDeclarations} for icon-set libraries, or
 * {@link nodesOfType} for every other caller.
 * @param {string} file
 * @param {string} exportName
 * @param {Set<string>} seen
 * @param {(node: any, type: string) => readonly any[]} read
 * @param {boolean} [types] also follow type-only exports and declarations
 * @returns {{file: string, name: string} | null}
 */
function exportOrigin(file, exportName, seen, read, types = false) {
  const identity = `${file}\0${exportName}`;
  if (seen.has(identity)) return null;
  seen.add(identity);
  let ast;
  try {
    if (!fs.statSync(file).isFile()) return null;
    ast = parseModule(file);
  } catch {
    return null;
  }
  const {declarations, specifiers} = namedExportIndex(ast.program, types, read);
  for (const node of declarations) {
    if (declarationExports(node.declaration, exportName, types)) {
      return declaredOrigin(
        ast,
        file,
        node.declaration,
        exportName,
        types,
        seen,
        read,
      );
    }
  }
  for (const {node, specifier} of specifiers.get(exportName) ?? []) {
    const local = specifier.local?.name ?? specifier.local?.value ?? exportName;
    if (node.source) {
      const target = resolveModuleOrPackage(node.source.value, file);
      const origin = target
        ? exportOrigin(target, local, seen, read, types)
        : null;
      if (origin) return origin;
      continue;
    }
    return bindingOrigin(ast, file, local, seen, types, read);
  }
  if (exportName === 'default') {
    for (const node of read(ast.program, 'ExportDefaultDeclaration')) {
      const declaration = node.declaration;
      if (!types && !runtimeDefault(declaration)) continue;
      if (declaration.type === 'Identifier') {
        return bindingOrigin(ast, file, declaration.name, seen, types, read);
      }
      return {file, name: 'default'};
    }
  }
  for (const node of read(ast.program, 'ExportAllDeclaration')) {
    if ((node.exportKind === 'type' && !types) || node.exported) continue;
    const target = resolveModuleOrPackage(node.source?.value, file);
    const origin = target
      ? exportOrigin(target, exportName, seen, read, types)
      : null;
    if (origin) return origin;
  }
  return null;
}

/**
 * @typedef {{verdict: 'exports', origin: {file: string, name: string}} | {verdict: 'lacks'} | {verdict: 'unknown', reason: string}} ExportOriginVerdict
 */

/**
 * Whether a module exports `exportName`, and where it is declared, for a
 * check that must fail only what it proves: `exports` with the origin when
 * {@link moduleExportOrigin} follows it to its declaration (through local
 * files and installed packages); `lacks` only when
 * {@link moduleExportVerdict} proves no export binds it; `unknown`, with the
 * reason, for anything else, including an export bound to a default or
 * namespace import, or to an import from a package that does not resolve.
 * @param {string} file
 * @param {string} exportName
 * @returns {ExportOriginVerdict}
 */
export function exportOriginVerdict(file, exportName) {
  const origin = moduleExportOrigin(file, exportName);
  if (origin) return {verdict: 'exports', origin};
  const verdict = moduleExportVerdict(file, exportName);
  if (verdict.verdict === 'lacks') return {verdict: 'lacks'};
  if (verdict.verdict === 'unknown') return verdict;
  return {verdict: 'unknown', reason: originGapReason(file, exportName)};
}

/**
 * Why an export a module binds could not be followed to its declaration:
 * re-exports are followed to the module that binds it.
 * @param {string} file
 * @param {string} exportName
 * @param {Set<string>} [seen]
 * @returns {string}
 */
function originGapReason(file, exportName, seen = new Set()) {
  const shown = path.basename(file);
  const identity = `${file}\0${exportName}`;
  if (seen.has(identity)) {
    return `${shown} exports ${exportName}, but this check could not follow it to the declaration.`;
  }
  seen.add(identity);
  const generic = `${shown} exports ${exportName}, but this check could not follow it to the declaration.`;
  let ast;
  try {
    ast = parseModule(file);
  } catch {
    return generic;
  }
  /** @type {string | null} */
  let local = null;
  for (const node of moduleDeclarations(
    ast.program,
    'ExportNamedDeclaration',
  )) {
    for (const specifier of node.specifiers ?? []) {
      const exported = specifier.exported?.name ?? specifier.exported?.value;
      if (exported !== exportName) continue;
      const name = specifier.local?.name ?? specifier.local?.value;
      if (node.source) {
        const source = String(node.source.value);
        const target = resolveModuleOrPackage(source, file);
        if (!target) {
          return `${shown} re-exports ${exportName} from "${source}", which does not resolve from the package.`;
        }
        return originGapReason(
          target,
          typeof name === 'string' ? name : exportName,
          seen,
        );
      }
      local = typeof name === 'string' ? name : null;
    }
  }
  if (exportName === 'default') {
    for (const node of moduleDeclarations(
      ast.program,
      'ExportDefaultDeclaration',
    )) {
      if (node.declaration?.type === 'Identifier') {
        local = node.declaration.name;
      }
    }
  }
  if (!local) {
    // Bound behind `export *`: the module it comes from says why.
    for (const node of moduleDeclarations(
      ast.program,
      'ExportAllDeclaration',
    )) {
      if (node.exportKind === 'type' || node.exported) continue;
      const target = resolveModuleOrPackage(node.source?.value, file);
      if (
        target &&
        moduleExportVerdict(target, exportName).verdict === 'exports'
      ) {
        return originGapReason(target, exportName, seen);
      }
    }
    return generic;
  }
  for (const node of ast.program.body) {
    if (node.type !== 'ImportDeclaration' || node.importKind === 'type') {
      continue;
    }
    const source = String(node.source.value);
    for (const specifier of node.specifiers ?? []) {
      if (specifier.local?.name !== local) continue;
      if (specifier.type === 'ImportDefaultSpecifier') {
        return `${shown} exports ${exportName} from a default import of "${source}", which this check does not follow.`;
      }
      if (specifier.type === 'ImportNamespaceSpecifier') {
        return `${shown} exports ${exportName} from a namespace import of "${source}", which this check does not follow.`;
      }
      return resolveModuleOrPackage(source, file)
        ? `${shown} exports ${exportName} imported from "${source}", which this check could not follow to the declaration.`
        : `${shown} exports ${exportName} imported from "${source}", which does not resolve from the package.`;
    }
  }
  return generic;
}

/**
 * Every runtime export name of a module, read without running it: its own
 * named exports and, through `export *` from local files and installed
 * packages, theirs. Unlike {@link moduleExportNames}, it never gives up on an
 * `export *`: what it cannot read is left out. Type-only
 * exports are left out unless `types` asks for them; `default` always is.
 * Sorted.
 * @param {string} file
 * @param {Set<string>} [seen]
 * @param {{types?: boolean}} [options]
 * @returns {string[]}
 */
export function followedExportNames(
  file,
  seen = new Set(),
  {types = false} = {},
) {
  if (seen.has(file)) return [];
  seen.add(file);
  let ast;
  try {
    if (!fs.statSync(file).isFile()) return [];
    ast = parseModule(file);
  } catch {
    return [];
  }
  /** @type {Set<string>} */
  const names = new Set();
  for (const node of moduleDeclarations(
    ast.program,
    'ExportNamedDeclaration',
  )) {
    if (node.exportKind === 'type' && !types) continue;
    const declaration = node.declaration;
    if (declaration && (declaration.declare !== true || types)) {
      if (
        ['FunctionDeclaration', 'ClassDeclaration'].includes(
          declaration.type,
        ) ||
        (types && TYPE_DECLARATIONS.includes(declaration.type))
      ) {
        if (declaration.id?.name) names.add(declaration.id.name);
      } else if (declaration.type === 'VariableDeclaration') {
        for (const item of declaration.declarations) {
          if (item.id?.type === 'Identifier') names.add(item.id.name);
        }
      }
    }
    for (const specifier of node.specifiers ?? []) {
      if (
        specifier.type !== 'ExportSpecifier' ||
        (specifier.exportKind === 'type' && !types)
      ) {
        continue;
      }
      const exported = specifier.exported?.name ?? specifier.exported?.value;
      if (typeof exported === 'string' && exported !== 'default') {
        names.add(exported);
      }
    }
  }
  for (const node of moduleDeclarations(ast.program, 'ExportAllDeclaration')) {
    if ((node.exportKind === 'type' && !types) || node.exported) continue;
    const target = resolveModuleOrPackage(node.source?.value, file);
    if (target) {
      for (const name of followedExportNames(target, seen, {types})) {
        names.add(name);
      }
    }
  }
  return [...names].sort();
}

/**
 * What a module's runtime export is, read without running it: `component`
 * for a function, a class, or a value a call returns (`forwardRef(...)`);
 * `data` for an object, array, or other literal; `unknown` when it cannot be
 * read.
 * @param {string} file
 * @param {string} exportName
 * @returns {'component' | 'data' | 'unknown'}
 */
export function exportValueKind(file, exportName) {
  const origin = moduleExportOrigin(file, exportName);
  if (!origin) return 'unknown';
  let ast;
  try {
    ast = parseModule(origin.file);
  } catch {
    return 'unknown';
  }
  /** @param {any} node @returns {'component' | 'data' | 'unknown'} */
  const kindOf = node => {
    const value = withoutTypeWrappers(node);
    if (!value) return 'unknown';
    if (
      [
        'FunctionDeclaration',
        'FunctionExpression',
        'ArrowFunctionExpression',
        'ClassDeclaration',
        'ClassExpression',
        'CallExpression',
      ].includes(value.type)
    ) {
      return 'component';
    }
    if (
      [
        'ObjectExpression',
        'ArrayExpression',
        'StringLiteral',
        'NumericLiteral',
        'BooleanLiteral',
        'TemplateLiteral',
        'NullLiteral',
      ].includes(value.type)
    ) {
      return 'data';
    }
    return 'unknown';
  };
  if (origin.name === 'default') {
    const [node] = moduleDeclarations(ast.program, 'ExportDefaultDeclaration');
    return node ? kindOf(node.declaration) : 'unknown';
  }
  for (const statement of ast.program.body) {
    const declaration =
      statement.type === 'ExportNamedDeclaration'
        ? statement.declaration
        : statement;
    if (!declaration) continue;
    if (
      ['FunctionDeclaration', 'ClassDeclaration'].includes(declaration.type) &&
      declaration.id?.name === origin.name
    ) {
      return 'component';
    }
    if (declaration.type !== 'VariableDeclaration') continue;
    for (const declarator of declaration.declarations) {
      if (
        declarator.id?.type === 'Identifier' &&
        declarator.id.name === origin.name
      ) {
        return kindOf(declarator.init);
      }
    }
  }
  return 'unknown';
}

/**
 * The scalar type of an export's static value: `string` for a string or a
 * template literal with no expressions, `number` or `boolean` for those
 * literals; null for anything else, or when the value cannot be read.
 * @param {string} file
 * @param {string} exportName
 * @returns {'string' | 'number' | 'boolean' | null}
 */
export function exportScalarType(file, exportName) {
  const origin = moduleExportOrigin(file, exportName);
  if (!origin) return null;
  let ast;
  try {
    ast = parseModule(origin.file);
  } catch {
    return null;
  }
  /** @param {any} node */
  const typeOf = node => {
    const value = withoutTypeWrappers(node);
    if (value?.type === 'StringLiteral') return 'string';
    if (value?.type === 'TemplateLiteral' && value.expressions.length === 0) {
      return 'string';
    }
    if (value?.type === 'NumericLiteral') return 'number';
    if (value?.type === 'BooleanLiteral') return 'boolean';
    return null;
  };
  if (origin.name === 'default') {
    const [node] = moduleDeclarations(ast.program, 'ExportDefaultDeclaration');
    return node ? typeOf(node.declaration) : null;
  }
  for (const statement of ast.program.body) {
    const declaration =
      statement.type === 'ExportNamedDeclaration'
        ? statement.declaration
        : statement;
    if (declaration?.type !== 'VariableDeclaration') continue;
    for (const declarator of declaration.declarations) {
      if (
        declarator.id?.type === 'Identifier' &&
        declarator.id.name === origin.name
      ) {
        return typeOf(declarator.init);
      }
    }
  }
  return null;
}

/**
 * The binding an origin finally names: a top-level `const X = Y` (under `as`
 * or `satisfies` too) is followed to where `Y` is declared, through imports,
 * until a declaration that is not such an alias. Two aliases of one component
 * then have the same final origin. Null when an alias cannot be followed (to
 * a default or namespace import, a member such as `Icons.X`, or an import
 * that does not resolve), so a caller leaves the comparison unchecked.
 * `unwrap`, when given, names a value a declaration stands for besides a
 * plain alias (a theme made by `defineTheme({extends: base})` stands for
 * `base`): it receives the declaration's initializer and returns the
 * expression to follow, or null for none. A followed expression that is not
 * an identifier makes the origin unknown.
 * @param {{file: string, name: string}} origin
 * @param {Set<string>} [seen]
 * @param {(init: any) => any} [unwrap]
 * @returns {{file: string, name: string} | null}
 */
export function aliasedOrigin(origin, seen = new Set(), unwrap) {
  const identity = `${origin.file}\0${origin.name}`;
  if (seen.has(identity)) return null;
  seen.add(identity);
  let ast;
  try {
    ast = parseModule(origin.file);
  } catch {
    return null;
  }
  for (const statement of ast.program.body) {
    const declaration =
      statement.type === 'ExportNamedDeclaration'
        ? statement.declaration
        : statement;
    if (declaration?.type !== 'VariableDeclaration') continue;
    for (const declarator of declaration.declarations) {
      if (
        declarator.id?.type !== 'Identifier' ||
        declarator.id.name !== origin.name
      ) {
        continue;
      }
      const declared = withoutTypeWrappers(declarator.init);
      const followed = declared && unwrap ? unwrap(declared) : null;
      const init = followed ? withoutTypeWrappers(followed) : declared;
      if (init?.type === 'MemberExpression') return null;
      if (init?.type !== 'Identifier') return followed ? null : origin;
      const next = bindingOrigin(ast, origin.file, init.name, new Set());
      return next ? aliasedOrigin(next, seen, unwrap) : null;
    }
  }
  return origin;
}

/**
 * Each `<Name …>` element of a parsed module, where `Name` is a runtime
 * import of `name` from one of `sources` (renames included). A type-only
 * import names no element.
 * @param {any} ast
 * @param {ReadonlySet<string>} sources
 * @param {string} name
 * @returns {any[]}
 */
function importedElements(ast, sources, name) {
  /** @type {Set<string>} */
  const locals = new Set();
  for (const node of ast.program.body) {
    if (
      node.type !== 'ImportDeclaration' ||
      node.importKind === 'type' ||
      !sources.has(node.source?.value)
    ) {
      continue;
    }
    for (const specifier of node.specifiers ?? []) {
      if (
        specifier.type === 'ImportSpecifier' &&
        specifier.importKind !== 'type' &&
        (specifier.imported?.name ?? specifier.imported?.value) === name
      ) {
        locals.add(specifier.local.name);
      }
    }
  }
  if (locals.size === 0) return [];
  return nodesOfType(ast.program, 'JSXOpeningElement').filter(
    (/** @type {any} */ element) =>
      element.name?.type === 'JSXIdentifier' && locals.has(element.name.name),
  );
}

/**
 * Whether a module renders `<Name>`, a runtime import of `name` from one of
 * `sources` (renames included), read without running anything. An import
 * that is never rendered, or a type-only one, is not.
 * @param {string} file
 * @param {{sources: ReadonlySet<string>, name: string}} element
 * @returns {boolean}
 */
export function rendersElement(file, {sources, name}) {
  try {
    return importedElements(parseModule(file), sources, name).length > 0;
  } catch {
    return false;
  }
}

/**
 * Where the value each `<Name prop={value}>` element of a module passes is
 * declared, one entry per element, read without running anything. `Name` is
 * a runtime import of `name` from one of `sources` (renames included). The
 * value is followed with {@link aliasedOrigin} (passing `unwrap`) from the
 * module-scope binding it names, through local files and installed packages.
 * An entry is null when the value is not an identifier or its origin cannot
 * be proved (a parameter or an import that does not resolve gives the
 * module's own name, and a member or a default import gives null). An element
 * without `prop` gives no entry.
 * @param {string} file
 * @param {{sources: ReadonlySet<string>, name: string, prop: string, unwrap?: (init: any) => any}} element
 * @returns {Array<{file: string, name: string} | null>}
 */
export function elementPropOrigins(file, {sources, name, prop, unwrap}) {
  let ast;
  try {
    ast = parseModule(file);
  } catch {
    return [];
  }
  /** @type {Array<{file: string, name: string} | null>} */
  const origins = [];
  for (const element of importedElements(ast, sources, name)) {
    const attribute = propAttribute(element, prop);
    if (!attribute) continue;
    const value =
      attribute.value?.type === 'JSXExpressionContainer'
        ? withoutTypeWrappers(attribute.value.expression)
        : null;
    if (value?.type !== 'Identifier') {
      origins.push(null);
      continue;
    }
    const binding = bindingOrigin(ast, file, value.name, new Set());
    origins.push(binding ? aliasedOrigin(binding, new Set(), unwrap) : null);
  }
  return origins;
}

/**
 * The `prop` attribute of a JSX opening element, or undefined.
 * @param {any} element
 * @param {string} prop
 */
function propAttribute(element, prop) {
  return (element.attributes ?? []).find(
    (/** @type {any} */ item) =>
      item.type === 'JSXAttribute' && item.name?.name === prop,
  );
}

/**
 * The value each `<Name prop=…>` element of a module gives `prop`, one entry
 * per rendered element, read without running anything. `Name` is a runtime
 * import of `name` from one of `sources` (renames included). With
 * `outermost`, an element inside another `<Name>` of the same module gives
 * no entry. An entry is the string for a string literal (`prop="x"` or
 * `prop={'x'}`), false for `prop={false}`, true for any other value, and
 * null for an element without `prop`.
 * @param {string} file
 * @param {{sources: ReadonlySet<string>, name: string, prop: string, outermost?: boolean}} element
 * @returns {Array<string | boolean | null>}
 */
export function elementPropValues(file, {sources, name, prop, outermost}) {
  let ast;
  try {
    ast = parseModule(file);
  } catch {
    return [];
  }
  const elements = importedElements(ast, sources, name);
  /** @type {Map<any, number>} */
  const elementEnd = new Map(
    nodesOfType(ast.program, 'JSXElement').map((/** @type {any} */ node) => [
      node.openingElement,
      node.end,
    ]),
  );
  const kept = outermost
    ? elements.filter(
        (/** @type {any} */ inner) =>
          !elements.some(
            (/** @type {any} */ outer) =>
              outer.start < inner.start &&
              (elementEnd.get(outer) ?? outer.end) > inner.start,
          ),
      )
    : elements;
  return kept.map((/** @type {any} */ element) => {
    const attribute = propAttribute(element, prop);
    if (!attribute) return null;
    const value =
      attribute.value?.type === 'JSXExpressionContainer'
        ? withoutTypeWrappers(attribute.value.expression)
        : attribute.value;
    if (value?.type === 'StringLiteral') return value.value;
    return !(value?.type === 'BooleanLiteral' && value.value === false);
  });
}

/** A `color-scheme` value that fixes the scheme instead of following the OS. */
const FIXED_SCHEME_VALUE = /^(?:only\s+)?(?:light|dark)(?:\s+only)?$/iu;

/**
 * Whether a module renders an `<html>` element that fixes the page's scheme,
 * read from its JSX tree without running anything, so comments never count:
 * a `data-theme` of `light` or `dark`, or any value the module's code picks,
 * or an inline `style` object whose `colorScheme` is `light` or `dark`.
 * @param {string} file
 * @returns {boolean}
 */
export function htmlElementSetsScheme(file) {
  let ast;
  try {
    ast = parseModule(file);
  } catch {
    return false;
  }
  return nodesOfType(ast.program, 'JSXOpeningElement').some(
    (/** @type {any} */ element) => {
      if (
        element.name?.type !== 'JSXIdentifier' ||
        element.name.name !== 'html'
      ) {
        return false;
      }
      const theme = propAttribute(element, 'data-theme');
      if (theme) {
        const value =
          theme.value?.type === 'JSXExpressionContainer'
            ? withoutTypeWrappers(theme.value.expression)
            : theme.value;
        if (value?.type !== 'StringLiteral') return Boolean(value);
        if (value.value === 'light' || value.value === 'dark') return true;
      }
      const style = propAttribute(element, 'style');
      const object =
        style?.value?.type === 'JSXExpressionContainer'
          ? withoutTypeWrappers(style.value.expression)
          : null;
      return (
        object?.type === 'ObjectExpression' &&
        object.properties.some(
          (/** @type {any} */ property) =>
            property.type === 'ObjectProperty' &&
            ['colorScheme', 'color-scheme'].includes(
              property.key?.name ?? property.key?.value,
            ) &&
            property.value?.type === 'StringLiteral' &&
            FIXED_SCHEME_VALUE.test(property.value.value.trim()),
        )
      );
    },
  );
}

/**
 * Where a declared export is defined. An `export const X = Y` whose value is
 * another binding is that binding, so an alias of an imported value has the
 * imported value's origin.
 * @param {any} ast
 * @param {string} file
 * @param {any} declaration
 * @param {string} name
 * @param {boolean} types
 * @param {Set<string>} [seen]
 * @param {(node: any, type: string) => readonly any[]} [read]
 * @returns {{file: string, name: string}}
 */
function declaredOrigin(
  ast,
  file,
  declaration,
  name,
  types,
  seen = new Set(),
  read = nodesOfType,
) {
  if (
    declaration?.type === 'VariableDeclaration' &&
    declaration.kind === 'const'
  ) {
    for (const declarator of declaration.declarations) {
      if (
        declarator.id?.type === 'Identifier' &&
        declarator.id.name === name &&
        declarator.init?.type === 'Identifier'
      ) {
        const init = declarator.init.name;
        return (
          bindingOrigin(ast, file, init, seen, types, read) ?? {file, name}
        );
      }
    }
  }
  return {file, name};
}

/**
 * Where a top-level binding of a parsed module comes from: an import from a
 * local module is followed to its origin; anything else is declared here.
 * @param {any} ast
 * @param {string} file
 * @param {string} local
 * @param {Set<string>} seen
 * @param {boolean} [types] also follow `import type`
 * @param {(node: any, type: string) => readonly any[]} [read] how an
 *   imported module's export declarations are read
 * @returns {{file: string, name: string} | null}
 */
function bindingOrigin(
  ast,
  file,
  local,
  seen,
  types = false,
  read = nodesOfType,
) {
  for (const node of ast.program.body) {
    if (
      node.type !== 'ImportDeclaration' ||
      (node.importKind === 'type' && !types)
    ) {
      continue;
    }
    for (const specifier of node.specifiers ?? []) {
      if (specifier.local?.name !== local) continue;
      if (specifier.type !== 'ImportSpecifier') return null;
      const imported =
        specifier.imported?.name ?? specifier.imported?.value ?? local;
      const target = resolveModuleOrPackage(node.source.value, file);
      return target ? exportOrigin(target, imported, seen, read, types) : null;
    }
  }
  return {file, name: local};
}

/**
 * The object a module exports under `exportName`, read without running it:
 * each property's key and the binding its value names (an identifier, or the
 * element name of `<Name />`), followed to where that binding is declared.
 * The export itself is followed through re-exports first. A property whose
 * value is anything else maps to null, so a caller can leave it unchecked.
 * Null when the export is not one static object literal.
 * @param {string} file
 * @param {string} exportName
 * @returns {Map<string, {file: string, name: string} | null> | null}
 */
export function staticExportBindings(file, exportName) {
  const origin = moduleExportOrigin(file, exportName);
  if (!origin) return null;
  let ast;
  try {
    ast = parseModule(origin.file);
  } catch {
    return null;
  }
  /** @type {any} */
  let init = null;
  for (const statement of ast.program.body) {
    const declaration =
      statement.type === 'ExportNamedDeclaration'
        ? statement.declaration
        : statement;
    if (declaration?.type !== 'VariableDeclaration') continue;
    for (const declarator of declaration.declarations) {
      if (
        declarator.id?.type === 'Identifier' &&
        declarator.id.name === origin.name
      ) {
        init = declarator.init;
      }
    }
  }
  const object = withoutTypeWrappers(init);
  if (object?.type !== 'ObjectExpression') return null;
  /** @type {Map<string, {file: string, name: string} | null>} */
  const bindings = new Map();
  for (const property of object.properties) {
    if (property.type !== 'ObjectProperty' || property.computed) return null;
    const key = property.key?.name ?? property.key?.value;
    if (typeof key !== 'string') return null;
    let value = withoutTypeWrappers(property.value);
    if (value?.type === 'JSXElement') {
      const name = value.openingElement?.name;
      value =
        name?.type === 'JSXIdentifier'
          ? {type: 'Identifier', name: name.name}
          : null;
    } else if (
      value?.type === 'CallExpression' &&
      isElementCall(value.callee)
    ) {
      // createElement(X, ...), React.createElement(X, ...), jsx(X, ...),
      // _jsx(X, ...): the element of component X.
      const first = withoutTypeWrappers(value.arguments?.[0]);
      value = first?.type === 'Identifier' ? first : null;
    }
    bindings.set(
      key,
      value?.type === 'Identifier'
        ? bindingOrigin(ast, origin.file, value.name, new Set())
        : null,
    );
  }
  return bindings;
}
