#!/usr/bin/env node
// Copyright (c) Meta Platforms, Inc. and affiliates.

// The react-native surface gate: every value the library, the platform and the apps import from 'react-native' must
// be one the pinned react-native actually exports at runtime. Jest's react-native mock answers any name, so a name the
// pin dropped (`InteractionManager`, gone in 0.88: its DEV-only getter throws "has been removed from react-native
// core") passes every test and crashes the app on launch (20/20 on Android).
//
// The surface is read from the installed package's `index.js` (the one Metro bundles): the getters of its
// `module.exports = {…}` object plus the `Object.defineProperty(module.exports, 'Name', …)` additions outside any
// `if (__DEV__)` block — a DEV-only definition is a removal trap, recorded as REMOVED with its message. Type-only
// imports (`import type {X}`, `import {type X}`) are the type checker's business and skipped, as is a name
// `index.js.flow` exports as a type only (erased at compile time). A namespace or default import of 'react-native'
// (`import * as RN`, `import RN`, `const RN = require(…)`) hides which names a file reads, so it is refused: the check
// stays complete by construction (today's trees have none). Checked files: `src/`,
// `platform/src/` of the package and `apps/*/src`, non-test TypeScript/JavaScript.
//
// Usage: node scripts/check-rn-exports.mjs [--root <package root>] [--rn <react-native index.js>] [--quiet]
import fs from 'node:fs';
import {createRequire} from 'node:module';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const PACKAGE_ROOT = path.resolve(here, '..');
const appRequire = createRequire(path.join(PACKAGE_ROOT, 'package.json'));

let typescript;
function ts() {
  if (!typescript) {
    try {
      typescript = appRequire('typescript');
    } catch {
      typescript = createRequire(import.meta.url)('typescript');
    }
  }
  return typescript;
}

const CODE_FILE = /\.(?:[cm]?[jt]sx?)$/;
const TEST_FILE = /\.(?:test|spec|typecheck)\.[cm]?[jt]sx?$|\.d\.ts$/;
const SKIP_DIRS = new Set(['node_modules', '__tests__', '__snapshots__', '__mocks__', 'lib', 'dist', 'build', 'ios', 'android']);

/** The installed react-native's index.js, resolved the way the app resolves it. */
export function installedReactNativeIndex() {
  // The package's exports map hides its files from require.resolve; the package root is resolvable through package.json.
  const packageJson = appRequire.resolve('react-native/package.json');
  const manifest = JSON.parse(fs.readFileSync(packageJson, 'utf8'));
  const main = manifest['react-native'] ?? manifest.main ?? 'index.js';
  return path.join(path.dirname(packageJson), main);
}

/**
 * The public runtime surface of a react-native index.js: `{exported: Set<string>, removed: Map<string, string>,
 * version}` — `exported` the getters of `module.exports = {…}` and the `Object.defineProperty(module.exports, 'X', …)`
 * additions outside `if (__DEV__)`; `removed` the DEV-only defineProperty names with the first string literal of their
 * getter (the removal message).
 */
export const MIN_SURFACE = 20;

export function reactNativeSurface(indexFile, {allowSmall = false} = {}) {
  const T = ts();
  const text = fs.readFileSync(indexFile, 'utf8');
  // Flow syntax (`import typeof`, `as` casts) parses as TypeScript well enough for the export shapes read here.
  const sourceFile = T.createSourceFile(indexFile, text, T.ScriptTarget.Latest, true, T.ScriptKind.TS);
  const exported = new Set();
  const removed = new Map();
  const isModuleExports = node => T.isPropertyAccessExpression(node) && node.expression.getText(sourceFile) === 'module' && node.name.text === 'exports';
  const visit = (node, devOnly) => {
    if (T.isIfStatement(node) && node.expression.getText(sourceFile) === '__DEV__') {
      visit(node.thenStatement, true);
      if (node.elseStatement) visit(node.elseStatement, devOnly);
      return;
    }
    if (T.isBinaryExpression(node) && node.operatorToken.kind === T.SyntaxKind.EqualsToken && isModuleExports(node.left)) {
      // `module.exports = {…} as ReactNativePublicAPI` (Flow's cast reads as a TS `as`; a `(…: T)` cast parenthesises).
      let right = node.right;
      while (T.isAsExpression(right) || T.isParenthesizedExpression(right) || T.isSatisfiesExpression?.(right)) right = right.expression;
      if (T.isObjectLiteralExpression(right)) for (const property of right.properties) {
        const name = property.name && (T.isIdentifier(property.name) || T.isStringLiteral(property.name)) ? property.name.text : null;
        if (name && !devOnly) exported.add(name);
      }
    }
    if (T.isCallExpression(node) && node.expression.getText(sourceFile) === 'Object.defineProperty' && node.arguments.length >= 2 && isModuleExports(node.arguments[0]) && T.isStringLiteral(node.arguments[1])) {
      const name = node.arguments[1].text;
      if (devOnly) {
        let message = null;
        const descriptor = node.arguments[2];
        if (descriptor) {
          const walk = child => {
            if (message === null && (T.isStringLiteral(child) || T.isNoSubstitutionTemplateLiteral(child)) && /removed|deprecated|instead/i.test(child.text)) message = child.text;
            T.forEachChild(child, walk);
          };
          walk(descriptor);
        }
        removed.set(name, message ?? 'defined only under __DEV__ (absent in a release build)');
      } else exported.add(name);
    }
    T.forEachChild(node, child => visit(child, devOnly));
  };
  visit(sourceFile, false);
  let version = null;
  try {
    version = JSON.parse(fs.readFileSync(path.join(path.dirname(indexFile), 'package.json'), 'utf8')).version;
  } catch {
    // The fixture has no package.json beside it.
  }
  // The type-only names (index.js.flow's `export type {…}` / `export type X`): a TypeScript file may import one without
  // the `type` keyword (erased at compile time, nothing at runtime), so such an import is not a missing value.
  const types = new Set();
  const flowFile = `${indexFile}.flow`;
  if (fs.existsSync(flowFile)) {
    const flow = T.createSourceFile(flowFile, fs.readFileSync(flowFile, 'utf8'), T.ScriptTarget.Latest, true, T.ScriptKind.TS);
    for (const statement of flow.statements) {
      if (T.isExportDeclaration(statement) && statement.isTypeOnly && statement.exportClause && T.isNamedExports(statement.exportClause)) {
        for (const element of statement.exportClause.elements) types.add(element.name.text);
      } else if ((T.isTypeAliasDeclaration(statement) || T.isInterfaceDeclaration(statement)) && T.getModifiers(statement)?.some(modifier => modifier.kind === T.SyntaxKind.ExportKeyword)) types.add(statement.name.text);
    }
  }
  // A shape change in index.js that this reader no longer follows must fail loudly, never pass vacuously: a real
  // react-native exports far more than MIN_SURFACE names (98 on 0.88). A fixture says `allowSmall`.
  if (exported.size < MIN_SURFACE && !allowSmall) throw new Error(`${indexFile}: read only ${exported.size} exports; the index.js shape changed — update reactNativeSurface`);
  return {exported, removed, types, version};
}

/** The value names a file imports from 'react-native': `[{name, line}]` (type-only imports and specifiers skipped; `const {X} = require('react-native')` too). */
export function reactNativeValueImports(file) {
  const T = ts();
  const text = fs.readFileSync(file, 'utf8');
  if (!text.includes('react-native')) return [];
  const sourceFile = T.createSourceFile(file, text, T.ScriptTarget.Latest, true, file.endsWith('x') ? T.ScriptKind.TSX : T.ScriptKind.TS);
  const out = [];
  const lineOf = node => sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1;
  for (const statement of sourceFile.statements) {
    if (T.isImportDeclaration(statement) && T.isStringLiteral(statement.moduleSpecifier) && statement.moduleSpecifier.text === 'react-native') {
      const clause = statement.importClause;
      if (!clause || clause.isTypeOnly) continue;
      // A namespace or default import (`import * as RN`, `import RN`) hides which names are read (`RN.X` anywhere in
      // the file): refused, so the check stays complete — name the imports.
      if (clause.name) out.push({name: `default (import ${clause.name.text} from 'react-native')`, line: lineOf(clause.name), opaque: true});
      if (clause.namedBindings && T.isNamespaceImport(clause.namedBindings)) out.push({name: `* (import * as ${clause.namedBindings.name.text} from 'react-native')`, line: lineOf(clause.namedBindings), opaque: true});
      if (clause.namedBindings && T.isNamedImports(clause.namedBindings)) {
        for (const element of clause.namedBindings.elements) {
          if (element.isTypeOnly) continue;
          out.push({name: (element.propertyName ?? element.name).text, line: lineOf(element)});
        }
      }
      continue;
    }
    if (T.isVariableStatement(statement)) {
      for (const declaration of statement.declarationList.declarations) {
        const init = declaration.initializer;
        if (!init || !T.isCallExpression(init) || init.expression.getText(sourceFile) !== 'require' || init.arguments.length !== 1 || !T.isStringLiteral(init.arguments[0]) || init.arguments[0].text !== 'react-native') continue;
        if (T.isObjectBindingPattern(declaration.name)) {
          for (const element of declaration.name.elements) out.push({name: (element.propertyName ?? element.name).getText(sourceFile), line: lineOf(element)});
        } else if (T.isIdentifier(declaration.name)) out.push({name: `* (const ${declaration.name.text} = require('react-native'))`, line: lineOf(declaration), opaque: true});
      }
    }
  }
  return out;
}

/** The code files under `dir` the gate checks (non-test TypeScript/JavaScript; build, native and test folders skipped). */
export function checkedFiles(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) out.push(...checkedFiles(full));
    } else if (CODE_FILE.test(entry.name) && !TEST_FILE.test(entry.name)) out.push(full);
  }
  return out;
}

/** The roots the gate checks, relative to the repository: the package's src/ and platform/src/, and every apps/<app>/src. */
export function checkedRoots(repoRoot, packageRoot = path.join(repoRoot, 'packages', 'react-native')) {
  const roots = [path.join(packageRoot, 'src'), path.join(packageRoot, 'platform', 'src')];
  const apps = path.join(repoRoot, 'apps');
  if (fs.existsSync(apps)) {
    for (const entry of fs.readdirSync(apps, {withFileTypes: true})) {
      if (entry.isDirectory() && fs.existsSync(path.join(apps, entry.name, 'src'))) roots.push(path.join(apps, entry.name, 'src'));
    }
  }
  return roots.filter(root => fs.existsSync(root));
}

/** One line per import of a name the surface lacks: `<file>:<line>: <name> — <why>`. */
export function findings(files, surface, relativeTo) {
  const out = [];
  for (const file of files) {
    for (const {name, line, opaque} of reactNativeValueImports(file)) {
      const rel = path.relative(relativeTo, file).split(path.sep).join('/');
      if (opaque) {
        out.push(`${rel}:${line}: ${name} — a namespace or default import hides which names are read; import the names (\`import {X, Y} from 'react-native'\`) so this check can see them`);
        continue;
      }
      if (surface.exported.has(name) || surface.types?.has(name)) continue;
      const why = surface.removed.has(name)
        ? `react-native${surface.version ? ` ${surface.version}` : ''} removed it (${surface.removed.get(name)}); a release build has no such export and Jest's mock hides that`
        : `react-native${surface.version ? ` ${surface.version}` : ''} does not export it (a typo, a private module, or a name a newer or older version has)`;
      out.push(`${rel}:${line}: ${name} — ${why}`);
    }
  }
  return out.sort();
}

function main() {
  const argv = process.argv.slice(2);
  const quiet = argv.includes('--quiet');
  const option = name => (argv.indexOf(name) >= 0 ? argv[argv.indexOf(name) + 1] : undefined);
  const packageRoot = option('--root') ? path.resolve(option('--root')) : PACKAGE_ROOT;
  const repoRoot = path.resolve(packageRoot, '..', '..');
  const indexFile = option('--rn') ? path.resolve(option('--rn')) : installedReactNativeIndex();
  const surface = reactNativeSurface(indexFile, {allowSmall: Boolean(option('--rn'))});
  const files = checkedRoots(repoRoot, packageRoot).flatMap(checkedFiles);
  const found = findings(files, surface, repoRoot);
  if (found.length) {
    console.error(`check:rn-exports: ${found.length} import${found.length === 1 ? '' : 's'} of a name react-native${surface.version ? ` ${surface.version}` : ''} does not export:\n  ${found.join('\n  ')}\n  Import what the pinned react-native exports (its index.js), or implement the behaviour another way.`);
    process.exit(1);
  }
  if (!quiet) console.log(`check:rn-exports: PASS (${files.length} files; react-native${surface.version ? ` ${surface.version}` : ''} exports ${surface.exported.size} names, ${surface.removed.size} removed)`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  try {
    main();
  } catch (error) {
    console.error(`check:rn-exports: ${error.message}`);
    process.exit(1);
  }
}
