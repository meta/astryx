#!/usr/bin/env node
// Copyright (c) Meta Platforms, Inc. and affiliates.

// The public exports snapshot: `public-exports.json`, committed beside package.json and written by `npm run generate`
// — every name each package entry point exports (the `exports` map's TypeScript entries: the root, ./platform, ./media,
// ./navigation, …), with the removal version of a name whose JSDoc says `@deprecated … Removed in <major>.<minor>.0.` (core's version line,
// any number of digits: `Removed in 0.8.0.`, `0.10.0`, `1.9.0`). The guard
// the repository's one-minor deprecation rule had no gate for: `53f30742` renamed ./media's `VideoView` to
// `NativeVideoView` with no alias and nothing caught it until a consumer's video went black.
//
// Rule (in every mode, before anything is written): a name the committed snapshot records for an entry and the current
// sources no longer export fails — "keep it exported as a @deprecated alias (`/** @deprecated Use X. Removed in
// 0.N.0. */`) for one minor" — unless the record carries a removal version this package's version has reached (then
// the drop is the deprecation running out, allowed, and the record moves to `removed` with the version it went at).
// An added name is recorded. The file carries the package version, so a version bump regenerates it. `--check` also
// wants the file current.
//
// Reads the sources syntactically (the TypeScript parser, no program): `export {a, b as c} from`, `export * from`
// (followed into the target module, `.ios`/`.android` twins united), `export const/function/class/enum/type/interface`,
// `export default`, and for a CommonJS entry `module.exports = {…}` / `exports.x =`; the deprecation tag from the JSDoc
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

/** `Removed in <major>.<minor>.<patch>.` from a deprecation text (multi-digit parts and a nonzero major included), or null. */
export function removalVersion(text) {
  const match = /Removed\s+(?:in|at)\s+v?(\d+\.\d+\.\d+)/i.exec(text ?? '');
  return match ? match[1] : null;
}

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
      skipped[key] = 'an internal seam for host adapters of the same release, unsupported for apps (no deprecation rule)';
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

function jsDocDeprecation(node, sourceFile) {
  const T = ts();
  const text = sourceFile.getFullText();
  const ranges = T.getLeadingCommentRanges(text, node.getFullStart()) ?? [];
  let found = null;
  for (const range of ranges) {
    const comment = text.slice(range.pos, range.end);
    const match = /@deprecated\b([\s\S]*)/.exec(comment);
    if (match) found = {deprecated: true, removedIn: removalVersion(match[1].replace(/\*\//g, ''))};
  }
  return found;
}

/**
 * The names a module file exports: `Map<name, {removedIn: string | null, deprecated: boolean}>`, following `export *`
 * into the target modules (cycles cut). `seen` carries the files already walked.
 */
export function exportedNames(file, seen = new Set()) {
  const T = ts();
  const names = new Map();
  const merge = (name, info) => {
    const previous = names.get(name);
    if (!previous || (info.deprecated && !previous.deprecated)) names.set(name, info);
    else if (previous && info.removedIn && !previous.removedIn) names.set(name, {...previous, removedIn: info.removedIn});
  };
  const sourceFile = T.createSourceFile(file, read(file), T.ScriptTarget.Latest, true, file.endsWith('x') ? T.ScriptKind.TSX : T.ScriptKind.TS);
  for (const statement of sourceFile.statements) {
    const tag = jsDocDeprecation(statement, sourceFile) ?? {deprecated: false, removedIn: null};
    if (T.isExportDeclaration(statement)) {
      if (statement.exportClause && T.isNamedExports(statement.exportClause)) {
        for (const element of statement.exportClause.elements) {
          const own = jsDocDeprecation(element, sourceFile) ?? tag;
          merge(element.name.text, {deprecated: own.deprecated, removedIn: own.removedIn});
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

/** The snapshot document for a package root: `{format, version, entries: {entry: {name: {} | {removedIn}}}, skipped}`. */
export function snapshot(root = PACKAGE_ROOT) {
  const manifest = JSON.parse(read(path.join(root, 'package.json')));
  const {entries, skipped} = snapshotEntries(manifest, root);
  const out = {};
  for (const [entry, target] of Object.entries(entries).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) {
    const names = exportedNames(path.join(root, target));
    out[entry] = Object.fromEntries(
      [...names.entries()]
        .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
        .map(([name, info]) => [name, info.deprecated ? {deprecated: true, ...(info.removedIn ? {removedIn: info.removedIn} : {})} : {}]),
    );
  }
  return {format: SNAPSHOT_FORMAT, version: manifest.version, entries: out, skipped};
}

/** semver-ish `a >= b` on `major.minor.patch` (numeric per part, so 0.10.0 is after 0.9.x; prerelease ignored: 0.8.0-rc.1 counts as 0.8.0, the minor the rule names). */
export function reached(version, target) {
  const parse = value => String(value).split('-')[0].split('.').map(Number);
  const a = parse(version);
  const b = parse(target);
  for (let index = 0; index < 3; index++) {
    if ((a[index] ?? 0) !== (b[index] ?? 0)) return (a[index] ?? 0) > (b[index] ?? 0);
  }
  return true;
}

/**
 * The removal rule: every name the committed snapshot records that the current one lacks, unless its record carries a
 * removal version the current package version has reached. Also a name still exported whose record said deprecated
 * and whose current export lost the tag is fine (un-deprecated); a name whose record has a removal version the version
 * has passed but that is still exported is reported as a reminder (not a failure).
 */
export function removalFindings(current, committed) {
  const findings = [];
  for (const [entry, names] of Object.entries(committed?.entries ?? {})) {
    const now = current.entries[entry];
    for (const [name, record] of Object.entries(names)) {
      if (now && name in now) continue;
      if (record.removedIn && reached(current.version, record.removedIn)) continue;
      const where = now ? `is no longer exported from '${entry}'` : `was exported from '${entry}', an entry that is gone`;
      const how = record.deprecated
        ? record.removedIn
          ? `its deprecation says it goes at ${record.removedIn}; this is ${current.version}`
          : 'it is deprecated without a "Removed in 0.N.0." version, so it cannot go yet'
        : 'keep it exported as a deprecated alias for one minor (`/** @deprecated Use <the new name>. Removed in 0.N.0. */`) and list the rename in the CHANGELOG; it may go at that version';
      findings.push(`${name} ${where} — ${how}`);
    }
  }
  return findings;
}

/** Names whose removal version has passed but are still exported: a reminder the generator prints, never a failure. */
export function overdueRemovals(current) {
  const out = [];
  for (const [entry, names] of Object.entries(current.entries)) {
    for (const [name, record] of Object.entries(names)) if (record.removedIn && reached(current.version, record.removedIn)) out.push(`${entry} ${name} (removed in ${record.removedIn})`);
  }
  return out;
}

/**
 * The snapshot to write: the current entries, plus `removed` — the committed snapshot's expired names (a deprecation
 * whose removal version was reached and whose export is gone) carried forward with the version they went at, so the
 * removal history stays in the file (not only in git) and a later export of the same name is visibly a new thing.
 * A removed name exported again leaves `removed`.
 */
export function nextSnapshot(current, committed) {
  const removed = {};
  const keep = (entry, name, record) => {
    if (current.entries[entry] && name in current.entries[entry]) return;
    removed[entry] = {...(removed[entry] ?? {}), [name]: record};
  };
  for (const [entry, names] of Object.entries(committed?.removed ?? {})) for (const [name, record] of Object.entries(names)) keep(entry, name, record);
  for (const [entry, names] of Object.entries(committed?.entries ?? {})) {
    for (const [name, record] of Object.entries(names)) {
      const stillThere = current.entries[entry] && name in current.entries[entry];
      if (!stillThere && record.removedIn && reached(current.version, record.removedIn)) keep(entry, name, {removedIn: record.removedIn, removedAt: current.version});
    }
  }
  const sorted = Object.fromEntries(Object.keys(removed).sort().map(entry => [entry, Object.fromEntries(Object.keys(removed[entry]).sort().map(name => [name, removed[entry][name]]))]));
  return {format: current.format, version: current.version, entries: current.entries, ...(Object.keys(sorted).length ? {removed: sorted} : {}), skipped: current.skipped};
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
    console.error(`public-exports: a public name went away without its deprecation (${SNAPSHOT_FILE} records every entry's exports):\n  ${findings.join('\n  ')}\n  Nothing was written.`);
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
