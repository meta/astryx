#!/usr/bin/env node
// Copyright (c) Meta Platforms, Inc. and affiliates.

// check:deprecated-use — nothing in the library renders a deprecated component except that component's own alias module.
//
// A deprecated component (its `src/<Folder>/<Name>.tsx` declares `<Name>` under a `@deprecated` doc tag:
// generate-index.mjs's componentDeprecation) stays exported until its removal release, but the library's own components
// draw from the implementation behind it (an `internal/` module of the component that replaces it), so deleting the
// deprecated folder at that release takes nothing current with it. This reads every library source file (src/ and
// platform/src; tests, typecheck files, examples files, the generated barrels and the deprecated folder's own files
// aside) and reports:
//   - an import of a deprecated component's file (`../FloatingHeader/FloatingHeader`), whatever it imports from it
//     (a type-only import passes: types draw nothing);
//   - a value import of a deprecated component's name through a barrel (`../FloatingHeader`, `../index`).
// A file that is itself a deprecated component's module may import another one (an alias over an alias).
// ALLOWED lists the reviewed exceptions, each with its reason; an entry that no longer matches fails, so it is deleted
// with the use it covered. Prints one line per finding and `check:deprecated-use: PASS|FAIL`; exit 1 on FAIL.
//
//   node scripts/check-deprecated-use.mjs
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {componentDeprecation} from './generate-index.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const PACKAGE_ROOT = path.resolve(HERE, '..');
const ts = createRequire(path.join(PACKAGE_ROOT, 'package.json'))('typescript');

/**
 * Reviewed uses, `<package-relative importer>` → {name, reason}. A behaviour fixture that pins the deprecated
 * component's own behaviour stays on it until the component and its case leave together.
 */
export const ALLOWED = new Map([
  ['src/testing/behaviour/fixtures.tsx', {name: 'Pager', reason: "the behaviour cases back.pager-page1-swipe-pops-* pin the deprecated Pager's legacy back swipe; they leave with Pager"}],
]);

const SKIP_FILE = /\.(test|typecheck)\.[cm]?[jt]sx?$|\.examples\.tsx?$|\.d\.ts$/;
const SKIP_DIR = new Set(['__tests__', 'node_modules', 'examples']);
const CODE = /\.[cm]?[jt]sx?$/;

function walk(dir, into = []) {
  if (!fs.existsSync(dir)) return into;
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    if (entry.name.startsWith('.')) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!SKIP_DIR.has(entry.name)) walk(full, into);
    } else if (CODE.test(entry.name) && !SKIP_FILE.test(entry.name)) into.push(full);
  }
  return into;
}

/** The file a relative specifier names (`.ts`, `.tsx`, `.js`, or a folder's `index`), or null. */
export function resolveModule(from, specifier) {
  if (!specifier.startsWith('.')) return null;
  const base = path.resolve(path.dirname(from), specifier);
  for (const candidate of [base, ...['.ts', '.tsx', '.js', '.mjs'].map(ext => base + ext), ...['index.ts', 'index.tsx', 'index.js'].map(name => path.join(base, name))]) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return candidate;
  }
  return null;
}

/** Every deprecated component under `root`/src: Map<file, {name, folder}>. */
export function deprecatedComponents(root = PACKAGE_ROOT) {
  const src = path.join(root, 'src');
  const out = new Map();
  for (const folder of fs.readdirSync(src, {withFileTypes: true})) {
    if (!folder.isDirectory() || !/^[A-Z]/.test(folder.name)) continue;
    for (const file of fs.readdirSync(path.join(src, folder.name))) {
      const match = /^([A-Z][A-Za-z0-9]*)\.tsx$/.exec(file);
      if (!match) continue;
      const full = path.join(src, folder.name, file);
      if (componentDeprecation(full, match[1]) !== null) out.set(full, {name: match[1], folder: path.join(src, folder.name)});
    }
  }
  return out;
}

/** The imports and re-exports of one file: {specifier, names (value names; null for a namespace or side-effect import), typeOnly, line}. */
export function importsOf(file, text = fs.readFileSync(file, 'utf8')) {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  const out = [];
  const line = node => source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
  for (const statement of source.statements) {
    if (ts.isImportDeclaration(statement) && ts.isStringLiteral(statement.moduleSpecifier)) {
      const clause = statement.importClause;
      const typeOnly = Boolean(clause?.isTypeOnly);
      let names = null;
      if (clause?.namedBindings && ts.isNamedImports(clause.namedBindings)) {
        names = clause.namedBindings.elements.filter(element => !typeOnly && !element.isTypeOnly).map(element => (element.propertyName ?? element.name).text);
      }
      const whollyTyped = typeOnly || (clause !== undefined && !clause.name && names !== null && names.length === 0 && clause.namedBindings.elements.length > 0);
      out.push({specifier: statement.moduleSpecifier.text, names: clause?.name ? [...(names ?? []), 'default'] : names, typeOnly: whollyTyped, line: line(statement)});
    } else if (ts.isExportDeclaration(statement) && statement.moduleSpecifier && ts.isStringLiteral(statement.moduleSpecifier)) {
      const clause = statement.exportClause;
      const names = clause && ts.isNamedExports(clause) ? clause.elements.filter(element => !statement.isTypeOnly && !element.isTypeOnly).map(element => (element.propertyName ?? element.name).text) : null;
      out.push({specifier: statement.moduleSpecifier.text, names, typeOnly: statement.isTypeOnly || (names !== null && names.length === 0 && clause.elements.length > 0), line: line(statement)});
    }
  }
  return out;
}

/** The findings for the package at `root`: [{file, line, text}] (package-relative files), plus stale ALLOWED entries. */
export function findings(root = PACKAGE_ROOT, allowed = ALLOWED) {
  const deprecated = deprecatedComponents(root);
  const names = new Set([...deprecated.values()].map(item => item.name));
  const deprecatedFolders = new Set([...deprecated.values()].map(item => item.folder));
  const src = path.join(root, 'src');
  const barrels = new Set([path.join(src, 'index.ts'), ...[...deprecatedFolders].map(folder => path.join(folder, 'index.ts'))]);
  const out = [];
  const used = new Set();
  const relative = file => path.relative(root, file).split(path.sep).join('/');
  for (const file of [...walk(src), ...walk(path.join(root, 'platform/src'))].sort()) {
    if (barrels.has(file) || deprecated.has(file)) continue; // the generated barrels re-export; an alias may build on an alias
    if ([...deprecatedFolders].some(folder => file.startsWith(folder + path.sep))) continue; // the deprecated folder's own files
    for (const item of importsOf(file)) {
      if (item.typeOnly) continue;
      const target = resolveModule(file, item.specifier);
      if (!target) continue;
      let hit = null;
      if (deprecated.has(target)) hit = deprecated.get(target).name;
      else if (path.basename(target) === 'index.ts' && item.names) hit = item.names.find(name => names.has(name)) ?? null;
      if (hit === null) continue;
      const exception = allowed.get(relative(file));
      if (exception && exception.name === hit) {
        used.add(relative(file));
        continue;
      }
      out.push({file: relative(file), line: item.line, text: `imports the deprecated ${hit} (${item.specifier}): draw from the implementation behind it instead`});
    }
  }
  for (const [file, exception] of allowed) {
    if (!used.has(file)) out.push({file, line: 0, text: `ALLOWED entry for ${exception.name} no longer matches a use: delete it`});
  }
  return out;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const found = findings();
  for (const item of found) console.log(`${item.file}${item.line ? `:${item.line}` : ''}: ${item.text}`);
  console.log(`check:deprecated-use: ${found.length ? 'FAIL' : 'PASS'} (${deprecatedComponents().size} deprecated components)`);
  process.exitCode = found.length ? 1 : 0;
}
