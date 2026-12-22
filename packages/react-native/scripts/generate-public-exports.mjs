#!/usr/bin/env node
// Copyright (c) Meta Platforms, Inc. and affiliates.

// The public exports snapshot: `public-exports.json`, committed beside package.json and written by `npm run generate`
// — every name each package entry point exports (the `exports` map's TypeScript entries: the root, ./media,
// ./navigation, …). Rule (in every mode, before anything is written): a name the committed snapshot records for an
// entry and the current sources no longer export fails. An added name is recorded. The file carries the package
// version, so a version bump regenerates it. `--check` also wants the file current. The internal flavour's alias
// policy (scripts/deprecation/publicExports.mjs, internal-only) adds its rule and the removal history when present.
//
// Reads the sources syntactically (the TypeScript parser, no program): `export {a, b as c} from`, `export * from`
// (followed into the target module, `.ios`/`.android` twins united), `export const/function/class/enum/type/interface`,
// `export default`, and for a CommonJS entry `module.exports = {…}` / `exports.x =`; a name's note from the JSDoc
// on the export specifier, the declaration or the property.
//
// Usage: node scripts/generate-public-exports.mjs [--check] [--quiet] [--root <package root>]
import fs from 'node:fs';
import {createRequire} from 'node:module';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const PACKAGE_ROOT = path.resolve(here, '..');
export const SNAPSHOT_FILE = 'public-exports.json';
export const SNAPSHOT_FORMAT = 'astryx-public-exports/1';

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

const read = file => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '');
const MODULE_EXTENSIONS = ['.ts', '.tsx', '.d.ts', '.mts', '.d.mts', '.js', '.mjs', '.cjs', '.jsx'];
const PLATFORMS = ['ios', 'android'];


/** The entry points the snapshot covers: `exports` keys whose target is a TypeScript or JavaScript module (JSON, `*` patterns and non-code files are skipped). */
/** Subpaths that are integration seams for host adapters of the same release (not API: outside the snapshot). */
export const INTERNAL_SEAMS = ['./internal/config-plugin'];

export function snapshotEntries(manifest, root) {
  const entries = {};
  const skipped = {};
  for (const [key, target] of Object.entries(manifest.exports ?? {})) {
    if (key.includes('*')) {
      skipped[key] = 'a pattern';
      continue;
    }
    if (INTERNAL_SEAMS.includes(key)) {
      skipped[key] = 'an internal seam for host adapters of the same release, unsupported for apps (outside the snapshot)';
      continue;
    }
    const candidate = typeof target === 'string' ? target : (target.types ?? target.source ?? target.import ?? target['react-native'] ?? target.default ?? null);
    if (typeof candidate !== 'string') {
      skipped[key] = 'no module target';
      continue;
    }
    if (!MODULE_EXTENSIONS.some(ext => candidate.endsWith(ext))) {
      skipped[key] = `${path.posix.basename(candidate)} is not a module`;
      continue;
    }
    if (!fs.existsSync(path.join(root, candidate))) {
      skipped[key] = `${candidate} is not in the tree`;
      continue;
    }
    entries[key] = candidate;
  }
  return {entries, skipped};
}

/** Resolves a relative module specifier from `fromFile` to the files that implement it (platform twins united), or []. */
export function resolveModule(fromFile, specifier) {
  const base = path.resolve(path.dirname(fromFile), specifier);
  const candidates = [];
  const tryFile = file => {
    if (fs.existsSync(file) && fs.statSync(file).isFile()) candidates.push(file);
  };
  if (MODULE_EXTENSIONS.some(ext => base.endsWith(ext))) tryFile(base);
  for (const ext of MODULE_EXTENSIONS) tryFile(`${base}${ext}`);
  if (candidates.length) return candidates.slice(0, 1);
  for (const platform of PLATFORMS) for (const ext of MODULE_EXTENSIONS) tryFile(`${base}.${platform}${ext}`);
  if (candidates.length) return candidates;
  for (const ext of MODULE_EXTENSIONS) tryFile(path.join(base, `index${ext}`));
  return candidates.slice(0, 1);
}

/**
 * The deprecation reading (scripts/deprecation): the internal flavour's. A tree without it (the open package's export,
 * a first release: scripts/deprecated-paths.json at the repository root) records no name as deprecated.
 */
const DEPRECATION = fs.existsSync(path.join(here, 'deprecation', 'index.mjs')) ? await import(new URL('./deprecation/index.mjs', import.meta.url)) : null;
const POLICY = fs.existsSync(path.join(here, 'deprecation', 'publicExports.mjs')) ? await import(new URL('./deprecation/publicExports.mjs', import.meta.url)) : null;
const NO_TAG = {};

/** The removal version a note names (the internal policy's reading), or null. */
export const removalVersion = text => POLICY?.removalVersion(text) ?? null;
/** Whether `version` has reached `target` (the internal policy's comparison; true without it). */
export const reached = (version, target) => (POLICY ? POLICY.reached(version, target) : true);

function jsDocDeprecation(node, sourceFile) {
  return DEPRECATION ? DEPRECATION.jsDocDeprecation(ts(), node, sourceFile, removalVersion) : null;
}

/**
 * The names a module file exports: `Map<name, info>` (the deprecation reading's info, when present), following `export *`
 * into the target modules (cycles cut). `seen` carries the files already walked.
 */
export function exportedNames(file, seen = new Set()) {
  const T = ts();
  const names = new Map();
  const merge = (name, info) => {
    if (POLICY) POLICY.merge(names, name, info);
    else if (!names.has(name)) names.set(name, info);
  };
  const sourceFile = T.createSourceFile(file, read(file), T.ScriptTarget.Latest, true, file.endsWith('x') ? T.ScriptKind.TSX : T.ScriptKind.TS);
  for (const statement of sourceFile.statements) {
    const tag = jsDocDeprecation(statement, sourceFile) ?? NO_TAG;
    if (T.isExportDeclaration(statement)) {
      if (statement.exportClause && T.isNamedExports(statement.exportClause)) {
        for (const element of statement.exportClause.elements) {
          const own = jsDocDeprecation(element, sourceFile) ?? tag;
          merge(element.name.text, {...own});
        }
      } else if (statement.exportClause && T.isNamespaceExport(statement.exportClause)) {
        merge(statement.exportClause.name.text, tag);
      } else if (statement.moduleSpecifier && T.isStringLiteral(statement.moduleSpecifier)) {
        // export * from './x': the target's names, less its default.
        for (const target of resolveModule(file, statement.moduleSpecifier.text)) {
          if (seen.has(target)) continue;
          seen.add(target);
          for (const [name, info] of exportedNames(target, seen)) if (name !== 'default') merge(name, info);
        }
      }
      continue;
    }
    if (T.isExportAssignment(statement)) {
      merge('default', tag);
      continue;
    }
    // CommonJS (the Babel plugin, the CLI entries): `module.exports = {a, b}` names its properties, any other value is
    // `default`; `exports.x =` / `module.exports.x =` name x.
    if (T.isExpressionStatement(statement) && T.isBinaryExpression(statement.expression) && statement.expression.operatorToken.kind === T.SyntaxKind.EqualsToken) {
      const left = statement.expression.left.getText(sourceFile).replace(/\s+/g, '');
      const right = statement.expression.right;
      if (left === 'module.exports') {
        if (T.isObjectLiteralExpression(right)) {
          for (const property of right.properties) {
            if ((T.isShorthandPropertyAssignment(property) || T.isPropertyAssignment(property) || T.isMethodDeclaration(property)) && (T.isIdentifier(property.name) || T.isStringLiteral(property.name))) merge(property.name.text, jsDocDeprecation(property, sourceFile) ?? tag);
          }
        } else merge('default', tag);
      } else {
        const member = /^(?:module\.)?exports\.([A-Za-z_$][\w$]*)$/.exec(left);
        if (member) merge(member[1], tag);
      }
      continue;
    }
    const modifiers = T.canHaveModifiers(statement) ? T.getModifiers(statement) ?? [] : [];
    if (!modifiers.some(modifier => modifier.kind === T.SyntaxKind.ExportKeyword)) continue;
    const isDefault = modifiers.some(modifier => modifier.kind === T.SyntaxKind.DefaultKeyword);
    if (T.isVariableStatement(statement)) {
      for (const declaration of statement.declarationList.declarations) {
        if (T.isIdentifier(declaration.name)) merge(declaration.name.text, tag);
        else for (const name of bindingNames(declaration.name)) merge(name, tag);
      }
    } else if (T.isFunctionDeclaration(statement) || T.isClassDeclaration(statement) || T.isInterfaceDeclaration(statement) || T.isTypeAliasDeclaration(statement) || T.isEnumDeclaration(statement) || T.isModuleDeclaration(statement)) {
      if (isDefault) merge('default', tag);
      else if (statement.name) merge(statement.name.text, tag);
    }
  }
  return names;
}

function bindingNames(pattern) {
  const T = ts();
  const out = [];
  for (const element of pattern.elements) {
    if (T.isOmittedExpression(element)) continue;
    if (T.isIdentifier(element.name)) out.push(element.name.text);
    else out.push(...bindingNames(element.name));
  }
  return out;
}

/** The snapshot document for a package root: `{format, version, entries: {entry: {name: record}}, skipped}`. */
export function snapshot(root = PACKAGE_ROOT) {
  const manifest = JSON.parse(read(path.join(root, 'package.json')));
  const {entries, skipped} = snapshotEntries(manifest, root);
  const out = {};
  for (const [entry, target] of Object.entries(entries).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) {
    const names = exportedNames(path.join(root, target));
    out[entry] = Object.fromEntries(
      [...names.entries()]
        .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
        .map(([name, info]) => [name, POLICY ? POLICY.record(info) : {}]),
    );
  }
  return {format: SNAPSHOT_FORMAT, version: manifest.version, entries: out, skipped};
}





/** The names the committed snapshot records that the current sources no longer export (the internal policy's rule when present). */
export function removalFindings(current, committed) {
  if (POLICY) return POLICY.removalFindings(current, committed);
  const findings = [];
  for (const [entry, names] of Object.entries(committed?.entries ?? {})) {
    const now = current.entries[entry];
    for (const name of Object.keys(names)) {
      if (now && name in now) continue;
      findings.push(`${name} ${now ? `is no longer exported from '${entry}'` : `was exported from '${entry}', an entry that is gone`}`);
    }
  }
  return findings;
}

/** Names past their removal version that are still exported (the internal policy's reminder; none without it). */
export const overdueRemovals = current => (POLICY ? POLICY.overdueRemovals(current) : []);

/** The snapshot to write (with the internal policy's removal history when present). */
export function nextSnapshot(current, committed) {
  if (POLICY) return POLICY.nextSnapshot(current, committed);
  return {format: current.format, version: current.version, entries: current.entries, skipped: current.skipped};
}

export const render = document => `${JSON.stringify(document, null, 2)}\n`;

export function readSnapshot(root) {
  const text = read(path.join(root, SNAPSHOT_FILE));
  if (!text) return null;
  const document = JSON.parse(text);
  if (document.format !== SNAPSHOT_FORMAT) throw new Error(`${SNAPSHOT_FILE}: unknown format ${document.format}`);
  return document;
}

function main() {
  const argv = process.argv.slice(2);
  const check = argv.includes('--check');
  const quiet = argv.includes('--quiet');
  const option = name => (argv.indexOf(name) >= 0 ? argv[argv.indexOf(name) + 1] : undefined);
  const root = option('--root') ? path.resolve(option('--root')) : PACKAGE_ROOT;
  const committed = readSnapshot(root);
  const current = snapshot(root);
  const findings = committed ? removalFindings(current, committed) : [];
  if (findings.length) {
    console.error(`public-exports: a public name went away (${SNAPSHOT_FILE} records every entry's exports):\n  ${findings.join('\n  ')}\n  Nothing was written.`);
    process.exit(1);
  }
  const text = render(nextSnapshot(current, committed));
  const file = path.join(root, SNAPSHOT_FILE);
  const existing = read(file);
  const count = Object.values(current.entries).reduce((sum, names) => sum + Object.keys(names).length, 0);
  const entries = Object.keys(current.entries).length;
  const overdue = overdueRemovals(current);
  if (check) {
    if (existing !== text) {
      console.error(`public-exports: ${SNAPSHOT_FILE} is out of date (run npm run generate)`);
      process.exit(1);
    }
    if (!quiet) console.log(`public-exports: ${SNAPSHOT_FILE} is current (${entries} entries, ${count} names${overdue.length ? `; past their removal version: ${overdue.join(', ')}` : ''})`);
    return;
  }
  if (existing !== text) fs.writeFileSync(file, text);
  if (!quiet) console.log(`public-exports: ${SNAPSHOT_FILE} ${existing === text ? 'was current' : existing ? 'updated' : 'written'} (${entries} entries, ${count} names${overdue.length ? `; past their removal version: ${overdue.join(', ')}` : ''})`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  try {
    main();
  } catch (error) {
    console.error(`public-exports: ${error.message}`);
    process.exit(1);
  }
}
