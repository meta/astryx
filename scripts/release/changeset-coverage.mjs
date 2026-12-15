#!/usr/bin/env node
// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Changeset coverage: one classifier for pull requests and releases.
 *
 * Pull-request CI and the release coverage audit judge each change through the
 * same `evaluateChange`, so they cannot disagree about what needed a Changeset.
 *
 * 1. Coverage: a changed path that lands in a stable package's tarball (its
 *    `files`, root README, or consumer-facing package.json fields) needs a
 *    Changeset, added or edited by the same change, naming that package. Tests,
 *    stories, spec records, generated CHANGELOGs, unpacked files, private and
 *    canary-only packages, and everything outside a package need none. Translation
 *    updates/additions and translator-description-only edits are exempt; removed
 *    locale paths and English message/key changes still need coverage.
 * 2. Released CLI JSON ids: a response `type`, response field, golden field, or
 *    doctor check id from the latest stable release that is missing at head
 *    breaks scripts (spec:AST-017 FR3, FR13). The change that removes it, or
 *    whose Changeset names it, needs a `[breaking]` Changeset or a
 *    `Compatibility:` note naming its full identity. Catalog values (template
 *    slugs, docs routes) are data and are not compared (FR9, FR11, FR45).
 * 3. Previous release merge-back: only the immediately previous tag's exact
 *    squash title plus a fresh structural replay against that immutable tag is
 *    exempt. A title mismatch fails closed; it never broadens trust.
 * 4. Public API delta (`api-delta` mode): a pull request whose API changes
 *    remove a public row, make an optional member required, or add a required
 *    component prop, both against its merge base
 *    (`api-changes.json`) and against the latest release
 *    (`api-changes-released.json`), needs a `[breaking]` Changeset naming that
 *    package. Rows tagged experimental are
 *    not judged. A missing codemod is a note for review.
 *
 * @input  git revisions: a pull request's base and head, or a release range
 * @output problems naming each package or id and the Changeset that resolves it
 * @position scripts/release — run by the lint workflow on every pull request
 *   and by the release coverage audit over the cut range; `api-delta` by the
 *   CI workflow after it writes the API changes
 */

import {realpathSync, existsSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {isDeepStrictEqual, parseArgs} from 'node:util';
import {fileURLToPath} from 'node:url';
import {parseFrontmatter} from '../check-changesets.mjs';
import {parseWorkspaceGlobs} from '../lib/workspace-globs.mjs';
import {SHARED_INPUTS} from '../api-report/cli.mjs';
import {
  isStableReleasePackage,
  validateHistoricalReleaseMergeBack,
} from './active-release.mjs';

const require = createRequire(import.meta.url);
const {parseEntry} = require('../changeset-entry-format.cjs');
const {
  isPackageReleasePath,
  parseNameStatus,
} = require('../../.github/scripts/change-scope.cjs');

const ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../..',
);

export const CLI_PACKAGE = '@astryxdesign/cli';
const CHANGESET_FILE = /^\.changeset\/(?!README\.md$)[^/]+\.md$/;

/**
 * package.json fields a consumer's install, import, or tooling reads. A change
 * to `version` is release bookkeeping, and scripts or devDependencies never
 * leave the repository, so neither needs a Changeset.
 */
export const CONSUMER_MANIFEST_FIELDS = Object.freeze([
  ...['name', 'type', 'main', 'module', 'types', 'typings', 'exports'],
  ...['imports', 'bin', 'files', 'sideEffects', 'engines', 'os', 'cpu'],
  ...['browser', 'style', 'astryx', 'peerDependenciesMeta'],
  ...['dependencies', 'peerDependencies', 'optionalDependencies'],
  ...['bundleDependencies', 'bundledDependencies'],
]);

/** What each shipped surface is called in a failure. */
const SURFACES = Object.freeze({
  docs: 'shipped documentation',
  cli: 'CLI behavior or output',
  source: 'package source',
  manifest: 'consumer-facing package.json',
});

/**
 * @typedef {object} Tree
 * @property {string} label  revision or name, for messages
 * @property {(file: string) => string|null} read  file contents, or null when absent
 * @property {(dir: string) => string[]} list  every file under `dir`, repo-relative
 * @property {(files: string[]) => void} [prefetch]  read many files in one batch
 */

function git(root, args) {
  return execFileSync('git', args, {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

/** The repository at `rev`, read through `git cat-file --batch` and cached. */
export function gitTree(root, rev) {
  const reads = new Map();
  const lists = new Map();
  return {
    label: rev,
    read(file) {
      if (!reads.has(file)) this.prefetch([file]);
      return reads.get(file);
    },
    prefetch(files) {
      const wanted = files.filter(file => !reads.has(file));
      if (wanted.length === 0) return;
      const out = execFileSync('git', ['cat-file', '--batch'], {
        cwd: root,
        input: wanted.map(file => `${rev}:${file}`).join('\n') + '\n',
        maxBuffer: 256 * 1024 * 1024,
        stdio: ['pipe', 'pipe', 'pipe'],
      });
      let offset = 0;
      for (const file of wanted) {
        const newline = out.indexOf(10, offset);
        const header = out.toString('utf8', offset, newline);
        offset = newline + 1;
        const m = /^\S+ (\w+) (\d+)$/.exec(header);
        if (!m) {
          reads.set(file, null); // "<object> missing"
          continue;
        }
        const size = Number(m[2]);
        reads.set(
          file,
          m[1] === 'blob' ? out.toString('utf8', offset, offset + size) : null,
        );
        offset += size + 1;
      }
    },
    list(dir) {
      if (!lists.has(dir)) {
        const out = git(root, ['ls-tree', '-r', '--name-only', rev, '--', dir]);
        lists.set(dir, out.split('\n').filter(Boolean));
      }
      return lists.get(dir);
    },
  };
}

/** A tree held in memory, `{path: contents}`, for tests. */
export function memoryTree(files, label = 'memory') {
  return {
    label,
    read: file => (Object.hasOwn(files, file) ? files[file] : null),
    list: dir =>
      Object.keys(files)
        .filter(file => file.startsWith(`${dir.replace(/\/$/, '')}/`))
        .sort(),
  };
}

function readJson(tree, file) {
  const contents = tree.read(file);
  if (contents === null) return null;
  try {
    return JSON.parse(contents);
  } catch {
    return null;
  }
}

function globToRegExp(glob) {
  const escaped = glob
    .split('*')
    .map(part => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))
    .join('[^/]*');
  return new RegExp(`^${escaped}$`);
}

/** Is repo-relative `dir` a workspace package directory under these globs? */
export function isWorkspaceDir(dir, globs) {
  let matched = false;
  for (const glob of globs) {
    if (glob.startsWith('!')) {
      if (globToRegExp(glob.slice(1)).test(dir)) return false;
    } else if (!glob.includes('**') && globToRegExp(glob).test(dir)) {
      matched = true;
    }
  }
  return matched;
}

/** The workspace package that owns `file`: its nearest workspace directory. */
function owningPackage(tree, file) {
  const source = tree.read('pnpm-workspace.yaml');
  if (source === null) return null;
  const globs = parseWorkspaceGlobs(source);
  let dir = path.posix.dirname(file);
  while (dir && dir !== '.') {
    if (isWorkspaceDir(dir, globs)) {
      const manifest = readJson(tree, `${dir}/package.json`);
      return manifest ? {dir, manifest} : null;
    }
    dir = path.posix.dirname(dir);
  }
  return null;
}

/**
 * Is this package released to consumers through the stable cut? Reuses the
 * release branch's own definition and adds the Changesets ignore list, the
 * same set `check:changesets` accepts in frontmatter.
 *
 * @param {object} manifest
 * @param {{ignore?: string[]}} config  .changeset/config.json
 * @returns {boolean}
 */
export function isCoveredPackage(manifest, config) {
  return (
    isStableReleasePackage(manifest) &&
    !(config?.ignore || []).includes(manifest.name)
  );
}

/**
 * Does `rel` (relative to its package directory) land in the npm tarball?
 * npm always packs the manifest and the root README; everything else must be
 * listed in `files`. A package without `files` ships its whole directory, and
 * a `files` glob this matcher cannot evaluate is treated as shipping
 * (fail closed).
 *
 * @param {object} manifest
 * @param {string} rel
 * @returns {boolean}
 */
export function isPackedFile(manifest, rel) {
  if (rel === 'package.json') return true;
  if (!rel.includes('/') && /^readme(?:\.|$)/i.test(rel)) return true;
  if (!Array.isArray(manifest.files)) return true;
  return manifest.files.some(raw => {
    const entry = String(raw).replace(/^\.\//, '').replace(/\/+$/, '');
    if (/[*?[\]{}!]/.test(entry)) return true;
    return rel === entry || rel.startsWith(`${entry}/`);
  });
}

/** A package-root API report file; removing one ships nothing unless `files` packs it. */
const API_REPORT_FILE = 'api-report.md';

/**
 * Does the package's `files` list pack its API report? Only a positive entry
 * naming it, or any positive glob (fail closed), does: the `!…` exclusions in
 * `files` never add a file, though `isPackedFile` treats every glob as
 * shipping.
 *
 * @param {object} manifest
 * @returns {boolean}
 */
function packsApiReport(manifest) {
  if (!Array.isArray(manifest.files)) return true;
  return manifest.files.some(raw => {
    const entry = String(raw).replace(/^\.\//, '');
    if (entry.startsWith('!')) return false;
    return entry === API_REPORT_FILE || /[*?[\]{}]/.test(entry);
  });
}

function surfaceOf(packageName, rel) {
  if (rel === 'package.json') return 'manifest';
  if (
    /(?:^|\/)readme(?:\.[^/]*)?$/i.test(rel) ||
    /\.mdx?$/.test(rel) ||
    /\.doc(?:\.[\w-]+)*\.mjs$/.test(rel) ||
    (packageName === CLI_PACKAGE && rel.startsWith('assets/docs/'))
  ) {
    return 'docs';
  }
  return packageName === CLI_PACKAGE ? 'cli' : 'source';
}

/**
 * Classify one changed path.
 *
 * @param {string} file  repo-relative path
 * @param {{tree: Tree, config: object}} at  the tree that holds the path's package
 * @returns {{ships: true, package: string, surface: string} | {ships: false, reason: string}}
 */
export function classifyPath(file, {tree, config}) {
  const owner = owningPackage(tree, file);
  if (!owner) return {ships: false, reason: 'outside every workspace package'};
  const {dir, manifest} = owner;
  if (!isCoveredPackage(manifest, config)) {
    return {
      ships: false,
      reason: `${manifest.name || dir} is private, canary-only, or not released`,
    };
  }
  const rel = file.slice(dir.length + 1);
  if (!isPackageReleasePath(file) || /\.spec\.[cm]?[jt]sx?$/.test(rel)) {
    return {ships: false, reason: 'test, fixture, snapshot, or spec record'};
  }
  if (
    /(?:^|\/)[^/]+\.stories\.[^/]+$/.test(rel) ||
    /(?:^|\/)stories\//.test(rel)
  ) {
    return {ships: false, reason: 'story'};
  }
  if (/^changelog\.md$/i.test(rel)) {
    return {ships: false, reason: 'CHANGELOG generated by the release'};
  }
  if (rel === API_REPORT_FILE && !packsApiReport(manifest)) {
    return {ships: false, reason: 'API report, outside the tarball'};
  }
  if (!isPackedFile(manifest, rel)) {
    return {ships: false, reason: `not in the ${manifest.name} tarball`};
  }
  return {
    ships: true,
    package: manifest.name,
    surface: surfaceOf(manifest.name, rel),
  };
}

/**
 * The consumer-facing package.json fields that differ between two manifests.
 *
 * @param {object|null} before
 * @param {object|null} after
 * @returns {string[]}
 */
export function consumerManifestDelta(before, after) {
  return CONSUMER_MANIFEST_FIELDS.filter(
    field =>
      JSON.stringify(lockstepNeutral(before, field)) !==
      JSON.stringify(lockstepNeutral(after, field)),
  );
}

const DEPENDENCY_FIELDS = new Set([
  'dependencies',
  'peerDependencies',
  'optionalDependencies',
]);

/**
 * A field's value with fixed-group co-bumps neutralized. The release moves a
 * fixed group together, rewriting each member's pin on its siblings to the
 * package's own new version; that version-only co-bump needs no Changeset
 * (spec:AST-017 FR7). Any other range edit still counts.
 */
function lockstepNeutral(manifest, field) {
  const value = manifest?.[field] ?? null;
  if (!DEPENDENCY_FIELDS.has(field) || !value || typeof value !== 'object') {
    return value;
  }
  return Object.fromEntries(
    Object.entries(value).map(([name, range]) => [
      name,
      range === manifest.version ? '<own version>' : range,
    ]),
  );
}

/** Packages a set of Changesets names with a real bump. */
function namedPackages(changesets) {
  const names = new Set();
  for (const {text} of changesets) {
    const fm = parseFrontmatter(text);
    if (!fm) continue;
    for (const [name, bump] of Object.entries(fm.releases)) {
      if (bump !== 'none') names.add(name);
    }
  }
  return names;
}

/** The Changesets a change adds or edits, read from its head. */
export function changedChangesets(changes, head) {
  return changes
    .filter(
      change =>
        change.status?.[0] !== 'D' && CHANGESET_FILE.test(change.filename),
    )
    .map(change => ({
      file: change.filename,
      text: head.read(change.filename) ?? '',
    }));
}

/**
 * Translation updates and additions need no release note; removed paths do.
 * English message/key changes still need coverage; descriptions do not.
 * The catalog gate, not this dependency-free release check, validates ICU.
 */
function localeCoverageExemption(file, base, head) {
  const locale = /^packages\/core\/locales\/([^/]+)\.json$/.exec(file)?.[1];
  if (!locale || locale === 'pseudo') return null;
  if (locale !== 'en')
    return head.read(file) === null ? null : 'translated locale catalog';

  const messages = catalog => {
    if (!catalog || typeof catalog !== 'object' || Array.isArray(catalog))
      return null;
    const entries = Object.entries(catalog);
    if (
      entries.length === 0 ||
      entries.some(
        ([, entry]) =>
          !entry ||
          typeof entry !== 'object' ||
          Array.isArray(entry) ||
          typeof entry.defaultMessage !== 'string' ||
          (Object.hasOwn(entry, 'description') &&
            typeof entry.description !== 'string') ||
          Object.keys(entry).some(
            key => key !== 'defaultMessage' && key !== 'description',
          ),
      )
    )
      return null;
    return Object.fromEntries(
      entries.map(([key, entry]) => [key, entry.defaultMessage]),
    );
  };

  const before = messages(readJson(base, file));
  const after = messages(readJson(head, file));
  // Both sides must exist and have the known rich-catalog shape.
  if (before === null || after === null) return null;
  return isDeepStrictEqual(before, after)
    ? 'translator descriptions or formatting only'
    : null;
}

/**
 * Rule 1 for one change (a pull request, or one commit of a release range).
 *
 * @param {object} input
 * @param {Array<{filename: string, previous_filename?: string|null, status?: string|null}>} input.changes
 * @param {Tree} input.base
 * @param {Tree} input.head
 * @param {Set<string>} [input.coveredElsewhere]  packages a later fix-up Changeset covers (release audit only)
 * @returns {{required: Map<string, Map<string, string[]>>, covered: Set<string>, exempt: Array<{file: string, reason: string}>, problems: string[]}}
 */
export function checkCoverage({
  changes,
  base,
  head,
  coveredElsewhere = new Set(),
}) {
  const baseConfig = readJson(base, '.changeset/config.json') || {};
  const headConfig = readJson(head, '.changeset/config.json') || {};
  /** @type {Map<string, Map<string, string[]>>} package -> surface -> files */
  const required = new Map();
  const exempt = [];

  const need = (pkg, surface, file) => {
    if (!required.has(pkg)) required.set(pkg, new Map());
    const bySurface = required.get(pkg);
    if (!bySurface.has(surface)) bySurface.set(surface, []);
    bySurface.get(surface).push(file);
  };

  const paths = new Set();
  for (const change of changes) {
    paths.add(change.filename);
    if (change.previous_filename) paths.add(change.previous_filename);
  }

  // One batched read per tree for everything classification touches: the
  // workspace layout, every candidate package manifest, and the paths.
  const wanted = new Set(['pnpm-workspace.yaml', '.changeset/config.json']);
  for (const file of paths) {
    wanted.add(file);
    for (
      let dir = path.posix.dirname(file);
      dir && dir !== '.';
      dir = path.posix.dirname(dir)
    ) {
      wanted.add(`${dir}/package.json`);
    }
  }
  base.prefetch?.([...wanted]);
  head.prefetch?.([...wanted]);

  for (const file of [...paths].sort()) {
    // A path ships when it ships on either side: a deleted file shipped at
    // base, and a package leaving the stable cut in this same change cannot
    // exempt its own shipped edits.
    const sides = [
      {tree: head, config: headConfig},
      {tree: base, config: baseConfig},
    ].filter(side => side.tree.read(file) !== null);
    const results = sides.map(side => classifyPath(file, side));
    const result = results.find(r => r.ships) ??
      results[0] ?? {ships: false, reason: 'absent on both sides'};
    if (!result.ships) {
      exempt.push({file, reason: result.reason});
      continue;
    }
    const localeExemption = localeCoverageExemption(file, base, head);
    if (localeExemption) {
      exempt.push({file, reason: localeExemption});
      continue;
    }
    if (result.surface === 'manifest') {
      const fields = consumerManifestDelta(
        readJson(base, file),
        readJson(head, file),
      );
      if (fields.length === 0) {
        exempt.push({
          file,
          reason: 'no consumer-facing package.json field changed',
        });
        continue;
      }
      need(result.package, 'manifest', `${file} (${fields.join(', ')})`);
      continue;
    }
    need(result.package, result.surface, file);
  }

  const covered = namedPackages(changedChangesets(changes, head));
  for (const pkg of coveredElsewhere) covered.add(pkg);
  const problems = [];
  for (const [pkg, bySurface] of [...required.entries()].sort()) {
    if (!covered.has(pkg)) problems.push(coverageProblem(pkg, bySurface));
  }
  return {required, covered, exempt, problems};
}

function coverageProblem(pkg, bySurface) {
  const lines = [...bySurface].map(([surface, files]) => {
    const more = files.length > 5 ? `, and ${files.length - 5} more` : '';
    return `      ${SURFACES[surface]}: ${files.slice(0, 5).join(', ')}${more}`;
  });
  const docsOnly = bySurface.size === 1 && bySurface.has('docs');
  return (
    `${pkg}: this change ships to consumers without a Changeset naming ${pkg}.\n` +
    `${lines.join('\n')}\n` +
    `      Add (or edit) a Changeset naming '${pkg}':\n` +
    `        pnpm changeset:new --packages ${pkg} --category ${docsOnly ? 'docs' : '<fix|feat>'}\n` +
    (docsOnly
      ? `      [docs] fits a change to shipped documentation alone.`
      : `      Use [fix] for a correction or [feat] for a new capability ` +
        `(or [docs], [perf], [component], [experimental] when that is what changed).`)
  );
}

const RESPONSE_TYPES_DOC =
  'packages/cli/foundation/response/response-types.doc.mjs';
const CLI_DIR = 'packages/cli';
const GOLDEN_DIR = 'packages/cli/test/__golden__';
const DOCTOR_DIR = 'packages/cli/api/doctor';

/**
 * Split a JSDoc `{type}` expression off the front of `text`.
 *
 * @returns {{type: string, rest: string}}  type without its outer braces
 */
function splitTypeExpression(text) {
  let i = 0;
  while (i < text.length && /\s/.test(text[i])) i++;
  if (text[i] !== '{') return {type: '', rest: text.slice(i)};
  const start = i;
  let depth = 0;
  for (; i < text.length; i++) {
    if (text[i] === '{') depth++;
    else if (text[i] === '}' && --depth === 0) {
      i++;
      break;
    }
  }
  return {
    type: text.slice(start + 1, i - 1).trim(),
    rest: text.slice(i).trimStart(),
  };
}

/** Split `text` on `separator` where no bracket is open. */
function splitTopLevel(text, separator) {
  const parts = [];
  let depth = 0;
  let current = '';
  for (const char of text) {
    if ('{[(<'.includes(char)) depth++;
    else if ('}])>'.includes(char)) depth--;
    if (char === separator && depth === 0) {
      parts.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

/**
 * What a typedef's own type expression contributes: the typedefs it extends
 * (`Base & {extra: T}`, or a plain alias) and the keys of inline object parts.
 */
function typedefComposition(type) {
  const bases = [];
  const keys = [];
  for (const part of splitTopLevel(type, '&')) {
    if (
      /^[A-Za-z_$][\w$]*$/.test(part) &&
      part !== 'object' &&
      part !== 'Object'
    ) {
      bases.push(part);
    } else if (part.startsWith('{') && part.endsWith('}')) {
      for (const member of splitTopLevel(part.slice(1, -1), ',')) {
        const key = /^['"]?([A-Za-z_$][\w$]*)['"]?\??\s*:/.exec(member)?.[1];
        if (key) keys.push(key);
      }
    }
  }
  return {bases, keys};
}

/**
 * Every typedef in a `.type.mjs` source: its own `@property` names and what
 * its type expression composes.
 *
 * @param {string} source
 * @returns {Array<{name: string, fields: string[], bases: string[]}>}
 */
export function parseTypedefs(source) {
  const typedefs = [];
  for (const [, comment] of source.matchAll(/\/\*\*([\s\S]*?)\*\//g)) {
    const body = comment.replace(/^[ \t]*\*[ \t]?/gm, '');
    let current = null;
    for (const tag of body.split(/\n(?=\s*@)/)) {
      const m = /^\s*@(typedef|property|prop)\b([\s\S]*)$/.exec(tag);
      if (!m) continue;
      const {type, rest} = splitTypeExpression(m[2]);
      const name =
        /^\[?\s*([A-Za-z_$][\w$]*(?:(?:\[\])?\.[A-Za-z_$][\w$]*)*)/.exec(
          rest,
        )?.[1];
      if (!name) continue;
      if (m[1] === 'typedef') {
        const {bases, keys} = typedefComposition(type);
        current = {name, fields: [...keys], bases};
        typedefs.push(current);
      } else if (current) {
        current.fields.push(name);
      }
    }
  }
  return typedefs;
}

/**
 * Every field of every typedef, as `Typedef.field`, with fields a typedef
 * gains by composing another typedef (`A & {extra: T}`) resolved, so moving a
 * field into a shared base is not a removal.
 *
 * @param {string[]} sources  every `.type.mjs` source
 * @returns {string[]}
 */
export function typedefFields(...sources) {
  const byName = new Map();
  for (const source of sources) {
    for (const typedef of parseTypedefs(source))
      byName.set(typedef.name, typedef);
  }
  const resolved = new Map();
  const resolve = (name, seen = new Set()) => {
    if (resolved.has(name)) return resolved.get(name);
    const typedef = byName.get(name);
    if (!typedef || seen.has(name)) return [];
    seen.add(name);
    const fields = new Set(typedef.fields);
    for (const base of typedef.bases) {
      for (const field of resolve(base, seen)) fields.add(field);
    }
    const list = [...fields];
    resolved.set(name, list);
    return list;
  };
  const out = [];
  for (const name of byName.keys()) {
    for (const field of resolve(name)) out.push(`${name}.${field}`);
  }
  return out;
}

/** Every object key path in a golden JSON response, like `data[].topic`. */
export function jsonKeyPaths(value) {
  const paths = new Set();
  (function walk(node, at) {
    if (Array.isArray(node)) {
      for (const item of node) walk(item, `${at}[]`);
    } else if (node && typeof node === 'object') {
      for (const [key, child] of Object.entries(node)) {
        const next = at ? `${at}.${key}` : key;
        paths.add(next);
        walk(child, next);
      }
    }
  })(value, '');
  return [...paths];
}

/**
 * The machine-readable ids of the CLI's JSON contract in `tree`.
 * Keyed by a stable string; each carries the full identity a Changeset names
 * it by (`DoctorCheck.fix`, `docs.list.data[].topic`, `themes`), never a bare
 * field name that unrelated fields share.
 *
 * @param {Tree} tree
 * @returns {Map<string, {label: string, token: string}>}
 */
export function cliJsonIds(tree) {
  /** @type {Map<string, {label: string, token: string}>} */
  const ids = new Map();

  const typeFiles = tree
    .list(CLI_DIR)
    .filter(file => file.endsWith('.type.mjs'));
  const goldenFiles = tree
    .list(GOLDEN_DIR)
    .filter(file => file.endsWith('.json'));
  const doctorFiles = tree
    .list(DOCTOR_DIR)
    .filter(file => file.endsWith('.mjs'));
  tree.prefetch?.([
    RESPONSE_TYPES_DOC,
    ...typeFiles,
    ...goldenFiles,
    ...doctorFiles,
  ]);

  const responseTypes = tree.read(RESPONSE_TYPES_DOC);
  if (responseTypes !== null) {
    for (const [, value] of responseTypes.matchAll(/\bvalue:\s*'([^']+)'/g)) {
      ids.set(`response-type:${value}`, {
        label: `response type \`${value}\``,
        token: value,
      });
    }
  }

  const sourceFile = file =>
    !file.includes('/node_modules/') &&
    !/\.(?:test|spec)\.[^/]+$/.test(file) &&
    isPackageReleasePath(file);

  const typeSources = typeFiles
    .filter(sourceFile)
    .map(file => tree.read(file) ?? '');
  for (const field of typedefFields(...typeSources)) {
    ids.set(`field:${field}`, {
      label: `response field \`${field}\``,
      token: field,
    });
  }

  for (const file of goldenFiles) {
    let golden;
    try {
      golden = JSON.parse(tree.read(file) ?? '');
    } catch {
      continue;
    }
    const name = path.posix.basename(file);
    const type = typeof golden?.type === 'string' ? golden.type : name;
    for (const keyPath of jsonKeyPaths(golden)) {
      ids.set(`golden:${name}:${keyPath}`, {
        label: `field \`${keyPath}\` of the ${name} golden response`,
        token: `${type}.${keyPath}`,
      });
    }
  }

  for (const file of doctorFiles) {
    if (/\.(?:doc|type)\.mjs$/.test(file) || !sourceFile(file)) {
      continue;
    }
    for (const [, , id] of (tree.read(file) ?? '').matchAll(
      /\bid:\s*(['"])([a-z0-9][a-z0-9-]*)\1/g,
    )) {
      ids.set(`doctor-check:${id}`, {
        label: `doctor check id \`${id}\``,
        token: id,
      });
    }
  }

  return ids;
}

const names = (text, token) => text.includes(`\`${token}\``);

/**
 * Does this Changeset text carry a compatibility note naming `token`? A note
 * is a paragraph that begins `Compatibility:`.
 */
function compatibilityNoteNames(text, token) {
  return text
    .split(/\n\s*\n/)
    .some(
      paragraph =>
        /^\s*Compatibility:/i.test(paragraph) && names(paragraph, token),
    );
}

/** Pending Changesets in `tree`: file, text, category, and releases. */
export function pendingChangesets(tree) {
  const files = tree
    .list('.changeset')
    .filter(file => CHANGESET_FILE.test(file));
  tree.prefetch?.(files);
  return files.map(file => {
    const text = tree.read(file) ?? '';
    const fm = parseFrontmatter(text);
    return {
      file,
      text,
      category: fm ? parseEntry(fm.summary).category : null,
      releases: fm ? fm.releases : {},
    };
  });
}

/**
 * Rule 2. `released` is the latest stable release's ids, `head` the change's
 * ids. With `base` (a pull request), only ids this change removes, or that a
 * Changeset it adds or edits describes, are its to classify; without `base`
 * (a release), every released id missing at head must be classified.
 *
 * @param {object} input
 * @param {Map<string, {label: string, token: string}>} input.released
 * @param {string} input.releasedLabel
 * @param {Map<string, {label: string, token: string}>|null} input.base
 * @param {Map<string, {label: string, token: string}>} input.head
 * @param {Array<{file: string, text: string}>} input.describedBy  Changesets this change adds or edits
 * @param {ReturnType<typeof pendingChangesets>} input.pending  every Changeset at head
 * @returns {{missing: string[], attributed: string[], problems: string[]}}
 */
export function checkReleasedIds({
  released,
  releasedLabel,
  base,
  head,
  describedBy,
  pending,
}) {
  const missing = [...released.keys()].filter(key => !head.has(key)).sort();
  const attributed = missing.filter(key => {
    if (!base) return true;
    const {token} = released.get(key);
    return base.has(key) || describedBy.some(({text}) => names(text, token));
  });

  const cliChangesets = pending.filter(
    entry =>
      entry.releases[CLI_PACKAGE] && entry.releases[CLI_PACKAGE] !== 'none',
  );
  const problems = [];
  for (const key of attributed) {
    const {label, token} = released.get(key);
    const classified = cliChangesets.some(
      entry =>
        (entry.category === 'breaking' && names(entry.text, token)) ||
        compatibilityNoteNames(entry.text, token),
    );
    if (classified) continue;
    problems.push(
      `${CLI_PACKAGE}: ${label} is in the released ${releasedLabel} JSON contract and is missing at this head.\n` +
        `      Scripts read released JSON ids, so removing or renaming one is incompatible\n` +
        `      (spec:AST-017 FR3, FR13). Restore \`${token}\`, or classify the removal in a\n` +
        `      Changeset naming '${CLI_PACKAGE}':\n` +
        `        - a [breaking] Changeset whose text names \`${token}\` (it ships only in a minor\n` +
        `          release, so main must declare the next minor before the cut), or\n` +
        `        - a paragraph beginning "Compatibility:" that names \`${token}\` and says why a\n` +
        `          consumer of ${releasedLabel} keeps working.`,
    );
  }
  return {missing, attributed, problems};
}

/**
 * @param {object} input
 * @param {ReturnType<typeof parseNameStatus>} input.changes
 * @param {Tree} input.base
 * @param {Tree} input.head
 * @param {Tree|null} input.released  latest stable release, or null to skip rule 2
 * @param {boolean} [input.attributeToChange]  false at release time: every missing id counts
 * @param {Set<string>} [input.coveredElsewhere]  see checkCoverage
 */
export function evaluateChange({
  changes,
  base,
  head,
  released,
  attributeToChange = true,
  coveredElsewhere,
}) {
  const coverage = checkCoverage({changes, base, head, coveredElsewhere});
  let ids = {missing: [], attributed: [], problems: []};
  if (released) {
    ids = checkReleasedIds({
      released: cliJsonIds(released),
      releasedLabel: released.label,
      base: attributeToChange ? cliJsonIds(base) : null,
      head: cliJsonIds(head),
      describedBy: changedChangesets(changes, head),
      pending: pendingChangesets(head),
    });
  }
  return {coverage, ids, problems: [...coverage.problems, ...ids.problems]};
}

/**
 * Packages that pending Changesets cover for an already-merged pull request:
 * a fix-up Changeset that names the package and cites the pull request
 * (`#1234`), as the release process asks for a change that merged without
 * one.
 *
 * @param {ReturnType<typeof pendingChangesets>} pending
 * @param {string|null} prNumber
 * @returns {Set<string>}
 */
export function fixupCoverage(pending, prNumber) {
  const covered = new Set();
  if (!prNumber) return covered;
  const cites = new RegExp(`#${prNumber}(?!\\d)`);
  for (const entry of pending) {
    if (!cites.test(entry.text)) continue;
    for (const [name, bump] of Object.entries(entry.releases)) {
      if (bump !== 'none') covered.add(name);
    }
  }
  return covered;
}

/** The newest stable `vX.Y.Z` tag: the release the check compares against. */
export function newestStableTag(root) {
  return (
    git(root, ['tag', '--list', 'v*', '--sort=-v:refname'])
      .split('\n')
      .find(tag => /^v\d+\.\d+\.\d+$/.test(tag)) ?? null
  );
}

/**
 * A row's tags and its text without them. The generator writes a tag after an
 * item's name (`function reset @internal: () => void`, `type X @experimental =
 * …`) and after a member's type (`prop glow?: boolean @experimental`).
 */
function untagged(line) {
  const tags = new Set();
  const text = String(line ?? '')
    .replace(/ @(deprecated|experimental|internal)\b/g, (_, tag) => {
      tags.add(tag);
      return '';
    })
    .trim();
  return {text, tags};
}

/** `text` split at the first ` = ` where no bracket is open: [before, after|null]. */
function splitAssignment(text) {
  let depth = 0;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if ('{[(<'.includes(char)) depth++;
    else if ('}])>'.includes(char) && text[i - 1] !== '=') depth--;
    else if (depth === 0 && text.startsWith(' = ', i))
      return [text.slice(0, i), text.slice(i + 3)];
  }
  return [text, null];
}

/**
 * A member row (`prop size?: ChipSize = 'md'`) or a type alias row
 * (`type ChipSize = 'sm' | 'md'`): whether it is optional, its type, and its
 * documented default.
 */
function rowShape(row, line) {
  const {text} = untagged(line);
  if (row.member) {
    const m = /^(?:[\w-]+ )?[^\s:?]+(\?)?: ([\s\S]*)$/.exec(text);
    if (!m) return null;
    const [type, fallback] = splitAssignment(m[2]);
    return {optional: m[1] === '?', type: type.trim(), fallback};
  }
  if (/^type /.test(row.item)) {
    const [, type] = splitAssignment(text);
    return type == null
      ? null
      : {optional: false, type: type.trim(), fallback: null};
  }
  return null;
}

/**
 * Why a changed row breaks callers, or null when this check does not tell: an
 * optional member that becomes required. A narrowed type, a union edit and any
 * other signature change go to review (spec:AST-017 FR1).
 */
export function requiredOf(row) {
  const before = rowShape(row, row.before);
  const after = rowShape(row, row.line);
  if (!before || !after) return null;
  return before.optional && !after.optional ? 'is now required' : null;
}

const INTERNAL_LIST = 'Reachable members tagged internal';

/**
 * Whether a row is experimental (spec:AST-017 FR22: it ships in a patch). Its
 * tags come from the released side of the row (the line a removed row had, the
 * line before a change) and from its item's line on that side (for an added
 * member, the item's line at the release), so a member of
 * an experimental item is exempt as the item is, and a stable row cannot leave
 * the check by gaining the tag. A canonical experimental boundary counts
 * without a tag: a component's optional `experimental` prop object (FR21), and
 * the CLI's own experimental entry points, whose marking the CLI's records own
 * (FR54).
 */
function experimentalRow(pkg, row, releasedItemLines) {
  const changed = row.change === 'changed';
  const line = changed ? row.before : row.line;
  // An added member has no released line of its own; its item's released line
  // is the `before` of the item's changed row, else the line it has now.
  const itemKey = `${row.entry}\0${row.section}\0${row.item}`;
  const itemLine = changed
    ? row.beforeItemLine
    : row.change === 'added' && releasedItemLines?.has(itemKey)
      ? releasedItemLines.get(itemKey)
      : row.itemLine;
  if (untagged(line).tags.has('experimental')) return true;
  if (itemLine && untagged(itemLine).tags.has('experimental')) return true;
  if (/^component /.test(row.item) && row.member === 'experimental')
    return true;
  return pkg === CLI_PACKAGE && /(^|\/)experimental(\/|$)/.test(row.entry);
}

const rowKey = (pkg, row) =>
  [pkg, row.entry, row.section, row.item, row.member ?? ''].join('\0');

/**
 * Rule 4. The public API rows one API delta removes or makes incompatible.
 * Experimental rows are not judged, and neither are the internal list's own
 * rows: each repeats a member whose own row is judged. An overload's identity
 * is its signature, so an item that loses one overload and gains another is a
 * changed signature for review, not a removal. A package with no comparison
 * yields no row. Not checked here, and left to review (spec:AST-017 FR1): a
 * narrowed type or union edit, an item that loses more overloads than it gains,
 * and a required experimental prop.
 * @param {{packages: Array<object>}} apiChanges
 * @param {{judgeExperimental?: boolean}} [options]  false: experimental rows
 *   stay in (the merge-base delta; the released delta decides the exemption)
 * @returns {Array<{pkg: string, key: string, label: string, reason: string}>}
 */
function incompatibleRowsOf(apiChanges, {judgeExperimental = true} = {}) {
  const rows = [];
  for (const entry of apiChanges?.packages ?? []) {
    if (entry.baseline || entry.baseUnknown) continue;
    const all = entry.rows ?? [];
    const releasedItemLines = new Map(
      all
        .filter(r => r.change === 'changed' && !r.member)
        .map(r => [`${r.entry}\0${r.section}\0${r.item}`, r.before]),
    );
    const gainsOverload = new Set(
      all
        .filter(r => r.change === 'added' && r.member?.startsWith('overload '))
        .map(r => `${r.entry}\0${r.section}\0${r.item}`),
    );
    for (const row of all) {
      if (row.entry === INTERNAL_LIST) continue;
      if (
        judgeExperimental &&
        experimentalRow(entry.pkg, row, releasedItemLines)
      )
        continue;
      const label = [row.entry, row.section, row.item, row.member]
        .filter(Boolean)
        .join(' · ');
      let reason = null;
      if (row.change === 'removed') {
        const swapped =
          row.member?.startsWith('overload ') &&
          gainsOverload.has(`${row.entry}\0${row.section}\0${row.item}`);
        reason = swapped ? null : 'removed';
      } else if (row.change === 'changed') reason = requiredOf(row);
      else if (
        row.change === 'added' &&
        row.member &&
        /^component /.test(row.item) &&
        rowShape(row, row.line)?.optional === false &&
        !/^(?:inherits|overload )/.test(row.member)
      )
        reason = 'is a new required prop';
      if (reason)
        rows.push({pkg: entry.pkg, key: rowKey(entry.pkg, row), label, reason});
    }
  }
  return rows;
}

/**
 * Rule 4. The rows this change removes or makes incompatible in the public API
 * the latest release ships: incompatible against the merge base (this change
 * did it, not an earlier one on main) and against the latest release's surface
 * (a release shipped it, so a caller can depend on it). A member main added
 * after the release and then changes is not a break. Experimental status is
 * read from the latest release only, so a released stable row that main tags
 * experimental is still judged.
 * @param {{baseRecord: string|null, packages: Array<object>}} apiChanges  merge base to head
 * @param {{baseRecord: string|null, packages: Array<object>}} releasedChanges  latest release to head
 * @returns {Array<{pkg: string, label: string, reason: string}>}
 */
export function incompatibleApiRows(apiChanges, releasedChanges) {
  if (!apiChanges?.baseRecord) return [];
  const released = new Set(incompatibleRowsOf(releasedChanges).map(r => r.key));
  return incompatibleRowsOf(apiChanges, {judgeExperimental: false})
    .filter(r => released.has(r.key))
    .map(({pkg, label, reason}) => ({pkg, label, reason}));
}

/** One API delta file: parsed and compared, or why it cannot be judged. */
function readDelta({outcome, text, file, base}) {
  if (outcome != null && outcome !== 'success')
    return {
      unavailable: `the step that writes ${file} ended with "${outcome}"`,
    };
  if (text == null) return {unavailable: `${file} is missing`};
  let delta;
  try {
    delta = JSON.parse(text);
  } catch {
    return {unavailable: `${file} is not valid JSON`};
  }
  if (!delta || !Array.isArray(delta.packages))
    return {unavailable: `${file} has no package list`};
  if (delta.packages.length === 0) return {delta};
  if (!delta.baseRecord)
    return {unavailable: `the ${base}'s API surface was not found`};
  const unknown = delta.packages
    .filter(entry => entry.baseUnknown)
    .map(entry => entry.pkg);
  if (unknown.length)
    return {
      unavailable: `the ${base}'s API surface is unknown for ${unknown.join(', ')}`,
    };
  return {delta};
}

/**
 * Rule 4. Whether this run has the two API deltas to judge: the merge base to
 * the head (`api-changes.json`) and the latest release to the head
 * (`api-changes-released.json`). The check fails closed: no merge base, a
 * report step that did not succeed, or a missing, unparseable or uncompared
 * file leaves the delta unavailable, so a removal can never pass because a
 * report did not run. When the merge-base delta has no row this check judges,
 * the released delta is not read: there is nothing to confirm against it. A
 * package new at the head has nothing to remove.
 * @param {{base: string|undefined, reportOutcome: string|undefined, text: string|null,
 *   releasedOutcome: string|undefined, releasedText: string|null}} input
 * @returns {{apiChanges: object, releasedChanges: object} | {unavailable: string}}
 */
export function apiDeltaInput({
  base,
  reportOutcome,
  text,
  releasedOutcome,
  releasedText,
}) {
  if (!base) return {unavailable: 'this pull request has no merge base'};
  const head = readDelta({
    outcome: reportOutcome,
    text,
    file: 'api-changes.json',
    base: 'merge base',
  });
  if (head.unavailable) return head;
  if (incompatibleRowsOf(head.delta, {judgeExperimental: false}).length === 0)
    return {apiChanges: head.delta, releasedChanges: {packages: []}};
  const released = readDelta({
    outcome: releasedOutcome,
    text: releasedText,
    file: 'api-changes-released.json',
    base: 'latest release',
  });
  if (released.unavailable)
    return {
      unavailable: `released surface unavailable: ${released.unavailable}`,
    };
  return {apiChanges: head.delta, releasedChanges: released.delta};
}

/** The failure line for an unavailable API delta, with how to recover. */
export function unavailableMessage(reason) {
  return (
    `✗ API delta unavailable; cannot judge breaking changes: ${reason}. ` +
    "Re-run CI; if the merge base's or the latest release's surface still can't be built, ask CI & Release."
  );
}

/**
 * Rule 4. Whether a change can alter a stable package's public API: it ships
 * to a stable package (rule 1's classifier), or it changes an input every API
 * report reads (the report's SHARED_INPUTS: the root tsconfig, the lockfile,
 * the CSS and declaration builds). Only such a change has a public API delta
 * to judge (INV24); a change to Lab, tests, or other scripts or records passes
 * without one.
 */
export function shipsToStablePackage({changes, base, head}) {
  // A test, fixture or snapshot under a shared package directory feeds no
  // report (rule 1's classifier says the same).
  const sharedInput = file =>
    SHARED_INPUTS.some(input =>
      file.startsWith(`${input}/`)
        ? isPackageReleasePath(file)
        : file === input,
    );
  if (
    changes.some(
      change =>
        sharedInput(change.filename) ||
        (change.previous_filename && sharedInput(change.previous_filename)),
    )
  )
    return true;
  return checkCoverage({changes, base, head}).required.size > 0;
}

const CODEMOD_PATH = /^packages\/cli\/assets\/codemods\/transforms\//;

/**
 * Rule 4. A package whose released public API this change removes or makes required needs a
 * `[breaking]` Changeset, added or edited by the change, naming it; while 0.x
 * check:changesets then admits that Changeset only when main declares the next
 * minor. Whether a codemod can rewrite callers is a review call, so a missing
 * codemod is a note, not a problem.
 * @param {object} input
 * @param {{baseRecord: string|null, packages: Array<object>}} input.apiChanges  merge base to head
 * @param {{baseRecord: string|null, packages: Array<object>}} input.releasedChanges  latest release to head
 * @param {Array<{file: string, text: string}>} input.changesets  Changesets this change adds or edits
 * @param {ReturnType<typeof parseNameStatus>} input.changes
 * @returns {{incompatible: ReturnType<typeof incompatibleApiRows>, problems: string[], notes: string[]}}
 */
export function checkApiDelta({
  apiChanges,
  releasedChanges,
  changesets,
  changes,
}) {
  const incompatible = incompatibleApiRows(apiChanges, releasedChanges);
  const breaking = new Set();
  for (const {text} of changesets) {
    const fm = parseFrontmatter(text);
    if (!fm || parseEntry(fm.summary).category !== 'breaking') continue;
    for (const [name, bump] of Object.entries(fm.releases))
      if (bump !== 'none') breaking.add(name);
  }
  const byPkg = new Map();
  for (const row of incompatible) {
    if (!byPkg.has(row.pkg)) byPkg.set(row.pkg, []);
    byPkg.get(row.pkg).push(row);
  }
  const problems = [];
  for (const [pkg, rows] of byPkg) {
    if (breaking.has(pkg)) continue;
    problems.push(
      `${pkg}: this change removes released public API or makes it required, and no [breaking] Changeset it adds names '${pkg}':\n` +
        rows.map(r => `        - ${r.label}: ${r.reason}`).join('\n') +
        `\n      Removing public API or making it required breaks callers, so it ships only in the next\n` +
        `      breaking version (the next minor while 0.x). Add a [breaking] Changeset naming\n` +
        `      '${pkg}' (pnpm changeset:new); check:changesets admits it once main declares that minor.`,
    );
  }
  const notes = [];
  const addsCodemod = changes.some(
    change => change.status?.[0] !== 'D' && CODEMOD_PATH.test(change.filename),
  );
  if (incompatible.length && !addsCodemod)
    notes.push(
      'This change removes public API or makes it required and adds no codemod under packages/cli/assets/codemods/transforms/. ' +
        'If callers can be rewritten mechanically, add one; review decides.',
    );
  return {incompatible, problems, notes};
}

const readIfPresent = file =>
  file && fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;

function diffChanges(root, from, to) {
  return parseNameStatus(git(root, ['diff', '--name-status', '-M', from, to]));
}

/** Print each problem (and with --explain, every classification); 1 on problems. */
function report(entries, explain) {
  for (const {label, result} of explain ? entries : []) {
    console.log(`\n${label}`);
    for (const [pkg, bySurface] of result.coverage.required) {
      for (const [surface, files] of bySurface) {
        for (const file of files)
          console.log(`  ships  ${pkg} (${surface}): ${file}`);
      }
    }
    for (const {file, reason} of result.coverage.exempt) {
      console.log(`  exempt ${file} — ${reason}`);
    }
  }
  const failing = entries.filter(entry => entry.result.problems.length);
  if (failing.length === 0) return 0;
  console.error('\n✗ Changeset coverage found problems:\n');
  for (const {label, result} of failing) {
    for (const problem of result.problems)
      console.error(`  - ${label}\n    ${problem}`);
  }
  console.error('\nSee "When CI requires one" in CONTRIBUTING.md.\n');
  return 1;
}

/**
 * The previous release's trusted merge-back is already covered by that
 * release's frozen Changesets. Admit only its exact squash title and a fresh
 * structural replay of the merge-back validator against the immutable tag.
 */
export function isValidatedPreviousReleaseMergeBack(
  root,
  {sha, subject, releasedRef},
) {
  const title = subject.replace(/\s+\(#\d+\)\s*$/, '');
  if (title !== `chore: merge ${releasedRef} release outputs to main`)
    return false;
  try {
    return (
      validateHistoricalReleaseMergeBack(root, {
        head: sha,
        releaseRef: releasedRef,
      }).length === 0
    );
  } catch {
    return false;
  }
}

function main(argv) {
  const {positionals, values} = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      root: {type: 'string', default: ROOT},
      released: {type: 'string'},
      base: {type: 'string'},
      head: {type: 'string', default: 'HEAD'},
      since: {type: 'string'},
      until: {type: 'string', default: 'origin/main'},
      explain: {type: 'boolean', default: false},
      changes: {type: 'string'},
      'report-outcome': {type: 'string'},
      'merge-base': {type: 'string'},
      'released-changes': {type: 'string'},
      'released-outcome': {type: 'string'},
    },
  });
  const [mode] = positionals;
  const root = path.resolve(values.root);

  if (mode === 'api-delta') {
    const mergeBase = git(root, [
      'merge-base',
      values.base,
      values.head,
    ]).trim();
    const changes = diffChanges(root, mergeBase, values.head);
    const head = gitTree(root, values.head);
    const ships = shipsToStablePackage({
      changes,
      base: gitTree(root, mergeBase),
      head,
    });
    if (!ships) {
      console.log(
        '✓ Public API delta — this change ships nothing to a stable package and changes no shared report input; no API delta to judge.',
      );
      return 0;
    }
    const input = apiDeltaInput({
      base: values['merge-base'] ?? values.base,
      reportOutcome: values['report-outcome'],
      text: readIfPresent(values.changes),
      releasedOutcome: values['released-outcome'],
      releasedText: readIfPresent(values['released-changes']),
    });
    if (input.unavailable) {
      console.error(unavailableMessage(input.unavailable));
      return 1;
    }
    const {apiChanges, releasedChanges} = input;
    const result = checkApiDelta({
      apiChanges,
      releasedChanges,
      changesets: changedChangesets(changes, head),
      changes,
    });
    for (const note of result.notes) console.log(`note: ${note}`);
    if (result.problems.length) {
      console.error(
        '\n✗ Removed or newly required public API needs a [breaking] Changeset:\n',
      );
      for (const problem of result.problems) console.error(`  - ${problem}`);
      console.error('\nSee "When CI requires one" in CONTRIBUTING.md.\n');
      return 1;
    }
    console.log(
      `✓ Public API delta — ${result.incompatible.length ? `${result.incompatible.length} removed or newly required row(s), each package has a [breaking] Changeset` : 'nothing released removed or made required'}`,
    );
    return 0;
  }
  const releasedRef = values.released ?? newestStableTag(root);
  const released = releasedRef ? gitTree(root, releasedRef) : null;
  if (!released || released.read('package.json') === null) {
    console.error(
      'No vX.Y.Z release is available to compare CLI JSON ids against. Fetch ' +
        "release tags (git fetch origin 'refs/tags/v*:refs/tags/v*') or pass --released <ref>.",
    );
    return 2;
  }

  if (mode === 'pr' && values.base) {
    const mergeBase = git(root, [
      'merge-base',
      values.base,
      values.head,
    ]).trim();
    const result = evaluateChange({
      changes: diffChanges(root, mergeBase, values.head),
      base: gitTree(root, mergeBase),
      head: gitTree(root, values.head),
      released,
    });
    const code = report(
      [{label: `${mergeBase.slice(0, 12)}..${values.head}`, result}],
      values.explain,
    );
    if (code === 0) {
      const pkgs = [...result.coverage.required.keys()];
      console.log(
        `✓ Changeset coverage — ${pkgs.length ? `ships to ${pkgs.join(', ')}, each named` : 'nothing here ships to consumers'}; ` +
          `released CLI JSON ids checked against ${releasedRef}`,
      );
    }
    return code;
  }

  if (mode === 'release') {
    // Every commit in the range, judged exactly as its pull request was, plus
    // the fix-up Changesets the release process adds for a commit that merged
    // without one. Released ids are judged once, at the end of the range.
    const since = values.since ?? releasedRef;
    const until = values.until;
    const pending = pendingChangesets(gitTree(root, until));
    const commits = git(root, [
      'rev-list',
      '--reverse',
      '--no-merges',
      `${since}..${until}`,
    ])
      .split('\n')
      .filter(Boolean);
    const entries = commits.map(sha => {
      const subject = git(root, ['log', '-1', '--format=%s', sha]).trim();
      if (
        isValidatedPreviousReleaseMergeBack(root, {
          sha,
          subject,
          releasedRef,
        })
      ) {
        return {
          label: `${sha.slice(0, 10)} ${subject} — validated ${releasedRef} merge-back`,
          result: evaluateChange({
            changes: [],
            base: gitTree(root, `${sha}^`),
            head: gitTree(root, sha),
            released: null,
          }),
        };
      }
      const pr = /\(#(\d+)\)\s*$/.exec(subject)?.[1] ?? null;
      const result = evaluateChange({
        changes: diffChanges(root, `${sha}^`, sha),
        base: gitTree(root, `${sha}^`),
        head: gitTree(root, sha),
        released: null,
        coveredElsewhere: fixupCoverage(pending, pr),
      });
      return {label: `${sha.slice(0, 10)} ${subject}`, result};
    });
    const end = gitTree(root, until);
    entries.push({
      label: `${until}: released CLI JSON ids`,
      result: evaluateChange({
        changes: [],
        base: end,
        head: end,
        released,
        attributeToChange: false,
      }),
    });
    console.log(
      `range: ${since}..${until} (${commits.length} commits); CLI JSON ids against ${releasedRef}`,
    );
    const code = report(entries, values.explain);
    if (code === 0)
      console.log('✓ every shipped change in the range names its package');
    return code;
  }

  console.error(
    'usage: changeset-coverage.mjs pr --base <ref> [--head <ref>] [--released <ref>] [--explain]\n' +
      '       changeset-coverage.mjs release [--since <tag>] [--until <ref>] [--released <ref>] [--explain]\n' +
      '       changeset-coverage.mjs api-delta --base <ref> [--head <ref>] --changes <api-changes.json> --released-changes <api-changes-released.json>\n' +
      '         [--merge-base <sha>] [--report-outcome <outcome>] [--released-outcome <outcome>]',
  );
  return 2;
}

if (
  process.argv[1] &&
  existsSync(process.argv[1]) &&
  realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  process.exitCode = main(process.argv.slice(2));
}
