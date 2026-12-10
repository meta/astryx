#!/usr/bin/env node
// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file scripts/contracts/vendor.mjs
 * @input A read-only upstream Astryx checkout (`--from <dir> --commit <sha>`), or nothing with `--check`
 * @output packages/react-native/upstream/** byte-identical copies and upstream/UPSTREAM.json
 * @position B01 contracts tooling (rn-library.md D14, section 1.4). Copies every core `.doc.mjs` the app
 *   manifest names, every `.doc.mjs` an upstream native additions object points at, and
 *   packages/native/src/{components/*.ts, contract/*.ts, icons/defaults.ts, platforms.ts} plus LICENSE.
 *   For every catalog name the manifest gives no docSource (the G22 names), it also copies the name's core
 *   source (manifest `source.path`), so a hand-written contract can be re-checked prop by prop, and any core
 *   `.doc.mjs` at the checkout that documents the name as a component (a later doc the 0.7.3 manifest missed,
 *   e.g. Layer.doc.mjs for LayerProvider), so its contract can be generated instead. Finally every `doc.file` and
 *   `contractFrom` that a library additions file (`src/**\/*.additions.ts`) names.
 *   It only reads the checkout: no Git, no build, no write there. `--check` re-hashes the vendored files
 *   against UPSTREAM.json, so drift in a copy fails without the checkout.
 *   `--only <upstream path,...>` re-pins just those files at another commit (`--from`/`--commit` as above): their
 *   copies and hashes change, and each entry records its own `commit` and `corePackageVersion`, which the contracts
 *   generator writes into the contracts it generates from that file. Every other file keeps the record's commit. With
 *   `--add` a path not vendored yet is added the same way (the web-parity audit reads core sources the pinned package
 *   lacks, e.g. main's PowerSearchBottomSheet.tsx, through an `upstream:` reference). A full vendor run drops these.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {normalizeSpecSource} from '../../platform/contracts/normalize.mjs';
import {docAppPaths} from '../docApp.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
export const PACKAGE_ROOT = path.resolve(here, '../..');
export const UPSTREAM_ROOT = path.join(PACKAGE_ROOT, 'upstream');
export const UPSTREAM_JSON = path.join(UPSTREAM_ROOT, 'UPSTREAM.json');
const REPO_ROOT = path.resolve(PACKAGE_ROOT, '../..');
const MANIFEST = path.join(REPO_ROOT, docAppPaths('src/data/component-manifest.json', REPO_ROOT)[0] ?? 'component-manifest.json');

/** Maps an upstream repository path to its place under upstream/ (the `packages/` prefix dropped; core, native and charts). */
export function vendoredPath(upstreamPath) {
  if (upstreamPath === 'LICENSE') return 'LICENSE';
  const match = /^packages\/(core|native|charts)\/(.+)$/.exec(upstreamPath);
  if (!match) throw new Error(`vendor: ${upstreamPath} is outside packages/core, packages/native and packages/charts`);
  return `${match[1]}/${match[2]}`;
}

export function sha256(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

/** `doc.file` of an upstream additions object, as the upstream loader reads it. */
export function docFileToPath(file) {
  return `packages/core/src/${file.includes('/') ? file : `${file}/${file}`}.doc.mjs`;
}

function listDir(checkout, relative, pattern) {
  return fs
    .readdirSync(path.join(checkout, relative))
    .filter(name => pattern.test(name))
    .sort()
    .map(name => `${relative}/${name}`);
}

/** Every upstream path to vendor, sorted, each with the reason it is vendored. */
export function selectFiles(checkout, manifest) {
  const files = new Map();
  const add = (file, reason) => {
    if (!files.has(file)) files.set(file, reason);
  };
  add('LICENSE', 'upstream license notice');
  for (const entry of manifest.components) {
    if (entry.docSource) add(entry.docSource, 'manifest docSource');
  }
  const components = listDir(checkout, 'packages/native/src/components', /\.ts$/);
  for (const file of components) {
    add(file, 'native additions');
    const text = fs.readFileSync(path.join(checkout, file), 'utf8');
    for (const match of text.matchAll(/\bdoc:\s*\{\s*file:\s*'([^']+)'/g)) add(docFileToPath(match[1]), `doc.file of ${path.basename(file)}`);
  }
  for (const file of listDir(checkout, 'packages/native/src/contract', /\.ts$/)) add(file, 'native contract generator');
  add('packages/native/src/icons/defaults.ts', 'built-in icon names (D15)');
  add('packages/native/src/platforms.ts', 'platform names the contract generator imports');
  for (const {file, reason} of docLessFiles(checkout, manifest)) add(file, reason);
  for (const {file, reason} of additionsReferences()) add(file, reason);
  return [...files].sort(([a], [b]) => (a < b ? -1 : 1)).map(([file, reason]) => ({upstream: file, reason}));
}

/** Component names a core `.doc.mjs` documents: its own `name` and the entries of its first `components` list. */
export function documentedNames(text) {
  const names = new Set();
  const own = /\n {2}name: '([^']+)'/.exec(text);
  if (own) names.add(own[1]);
  const list = /\n {2}components:\s*\[([\s\S]*?)\n {2}\],/.exec(text);
  if (list) for (const match of list[1].matchAll(/\n {6}name: '([^']+)'/g)) names.add(match[1]);
  return names;
}

function coreDocs(checkout, relative = 'packages/core/src') {
  const found = [];
  for (const entry of fs.readdirSync(path.join(checkout, relative), {withFileTypes: true}).sort((a, b) => (a.name < b.name ? -1 : 1))) {
    const child = `${relative}/${entry.name}`;
    if (entry.isDirectory()) {
      if (entry.name !== 'node_modules' && entry.name !== '__tests__') found.push(...coreDocs(checkout, child));
    } else if (entry.name.endsWith('.doc.mjs')) found.push(child);
  }
  return found;
}

/** `doc.file` and `contractFrom` values named by the library's own additions files. */
function additionsReferences(srcRoot = path.join(PACKAGE_ROOT, 'src')) {
  const references = [];
  const walk = dir => {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, {withFileTypes: true}).sort((a, b) => (a.name < b.name ? -1 : 1))) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith('.additions.ts')) {
        // Read as the contracts' normalised tokens: strings are double-quoted values, no spaces around punctuation, so
        // the quoting and wrapping of the additions file do not count.
        const text = normalizeSpecSource(fs.readFileSync(full, 'utf8'));
        const name = entry.name.replace(/\.additions\.ts$/, '');
        const value = literal => JSON.parse(`"${literal}"`);
        for (const match of text.matchAll(/\bdoc:\{file:"((?:[^"\\]|\\.)*)"/g)) references.push({file: docFileToPath(value(match[1])), reason: `doc.file of ${name}.additions.ts`});
        for (const match of text.matchAll(/\bcontractFrom:"((?:[^"\\]|\\.)*)"/g)) references.push({file: value(match[1]), reason: `contractFrom of ${name}.additions.ts`});
      }
    }
  };
  walk(srcRoot);
  return references;
}

/** The G22 additions: core sources of doc-less names and checkout docs that document them (see the header). */
export function docLessFiles(checkout, manifest) {
  const docLess = manifest.components.filter(entry => !entry.docSource && !entry.aliasOf);
  const files = [];
  for (const entry of docLess) {
    const source = entry.source?.path ?? entry.sourcePath;
    if (source) files.push({file: source, reason: `core source of ${entry.name} (no manifest docSource)`});
  }
  const byName = new Map();
  for (const doc of coreDocs(checkout)) {
    for (const name of documentedNames(fs.readFileSync(path.join(checkout, doc), 'utf8'))) {
      if (!byName.has(name)) byName.set(name, doc);
    }
  }
  for (const entry of docLess) {
    const doc = byName.get(entry.name);
    if (doc) files.push({file: doc, reason: `documents ${entry.name} (no manifest docSource)`});
  }
  return files;
}

function readVersion(checkout, packageDir) {
  const json = JSON.parse(fs.readFileSync(path.join(checkout, packageDir, 'package.json'), 'utf8'));
  return [json.name, json.version];
}

export function vendor({from, commit}) {
  if (!/^[0-9a-f]{40}$/.test(commit ?? '')) throw new Error('vendor: --commit <40-hex sha> is required');
  const manifest = JSON.parse(fs.readFileSync(MANIFEST, 'utf8'));
  const selected = selectFiles(from, manifest);
  for (const {upstream} of selected) {
    if (!fs.existsSync(path.join(from, upstream))) throw new Error(`vendor: ${upstream} is missing in the checkout`);
  }
  fs.rmSync(UPSTREAM_ROOT, {recursive: true, force: true});
  const vendoredFiles = [];
  for (const {upstream, reason} of selected) {
    const bytes = fs.readFileSync(path.join(from, upstream));
    const target = vendoredPath(upstream);
    fs.mkdirSync(path.dirname(path.join(UPSTREAM_ROOT, target)), {recursive: true});
    fs.writeFileSync(path.join(UPSTREAM_ROOT, target), bytes);
    vendoredFiles.push({path: target, upstream, sha256: sha256(bytes), reason});
  }
  const pinned = Object.fromEntries(
    ['packages/core', 'packages/native', 'packages/themes/neutral', 'packages/themes/y2k'].map(dir => readVersion(from, dir)),
  );
  const record = {
    schema_version: 1,
    note: 'Byte-identical copies of upstream Astryx files, read by the contracts generator only. Upstream notices are kept in every file and in LICENSE. Regenerate with scripts/contracts/vendor.mjs; verify with --check.',
    commit,
    corePackageVersion: pinned['@astryxdesign/core'],
    pinnedPackageVersions: pinned,
    manifestPin: {corePackageVersion: manifest.source?.packageVersion ?? null, commit: manifest.source?.revision ?? null},
    vendoredFiles,
  };
  fs.writeFileSync(UPSTREAM_JSON, `${JSON.stringify(record, null, 2)}\n`);
  return record;
}

/** Re-pins only `paths` (upstream repository paths) at `commit` from `from`; the rest of the record is kept. */
export function vendorOnly({from, commit, paths, add = false}) {
  if (!/^[0-9a-f]{40}$/.test(commit ?? '')) throw new Error('vendor: --commit <40-hex sha> is required');
  if (!paths.length) throw new Error('vendor: --only needs at least one upstream path');
  const record = readUpstreamRecord();
  const [, coreVersion] = readVersion(from, 'packages/core');
  for (const upstream of paths) {
    const source = path.join(from, upstream);
    if (!fs.existsSync(source)) throw new Error(`vendor: ${upstream} is missing in the checkout`);
    let entry = record.vendoredFiles.find(file => file.upstream === upstream);
    if (!entry && !add) throw new Error(`vendor: ${upstream} is not vendored; --only re-pins vendored files only (pass --add to add it)`);
    if (!entry) {
      entry = {path: vendoredPath(upstream), upstream, sha256: '', reason: 'web-parity audit source (core main; not in the pinned package)'};
      record.vendoredFiles.push(entry);
      record.vendoredFiles.sort((a, b) => (a.path < b.path ? -1 : 1));
    }
    const bytes = fs.readFileSync(source);
    fs.mkdirSync(path.dirname(path.join(UPSTREAM_ROOT, entry.path)), {recursive: true});
    fs.writeFileSync(path.join(UPSTREAM_ROOT, entry.path), bytes);
    entry.sha256 = sha256(bytes);
    if (commit === record.commit) {
      delete entry.commit;
      delete entry.corePackageVersion;
    } else {
      entry.commit = commit;
      entry.corePackageVersion = coreVersion;
    }
  }
  fs.writeFileSync(UPSTREAM_JSON, `${JSON.stringify(record, null, 2)}\n`);
  return record;
}

export function readUpstreamRecord() {
  return JSON.parse(fs.readFileSync(UPSTREAM_JSON, 'utf8'));
}

/** Problems with the vendored copies: missing, changed, or unrecorded files. Empty when clean. */
export function checkVendored(root = UPSTREAM_ROOT) {
  const problems = [];
  const record = JSON.parse(fs.readFileSync(path.join(root, 'UPSTREAM.json'), 'utf8'));
  const recorded = new Set();
  for (const file of record.vendoredFiles) {
    recorded.add(file.path);
    const full = path.join(root, file.path);
    if (!fs.existsSync(full)) problems.push(`upstream/${file.path}: missing`);
    else if (sha256(fs.readFileSync(full)) !== file.sha256) problems.push(`upstream/${file.path}: differs from the vendored upstream bytes`);
  }
  const walk = dir => {
    for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else {
        const relative = path.relative(root, full).split(path.sep).join('/');
        if (relative !== 'UPSTREAM.json' && !recorded.has(relative)) problems.push(`upstream/${relative}: not recorded in UPSTREAM.json`);
      }
    }
  };
  walk(root);
  return problems;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const option = name => {
    const index = args.indexOf(name);
    return index >= 0 ? args[index + 1] : undefined;
  };
  try {
    if (args.includes('--check')) {
      const problems = checkVendored();
      if (problems.length) {
        console.error(`vendor --check: FAIL (${problems.length})\n  ${problems.join('\n  ')}`);
        process.exitCode = 1;
      } else console.log(`vendor --check: PASS (${readUpstreamRecord().vendoredFiles.length} files at ${readUpstreamRecord().commit.slice(0, 12)})`);
    } else {
      const from = option('--from');
      if (!from) throw new Error('Usage: node scripts/contracts/vendor.mjs --from <upstream checkout> --commit <sha> [--only <path,...>] | --check');
      const only = option('--only');
      if (only !== undefined) {
        const paths = only.split(',').map(entry => entry.trim()).filter(Boolean);
        vendorOnly({from: path.resolve(from), commit: option('--commit'), paths, add: args.includes('--add')});
        console.log(`vendor --only: ${paths.length} files at ${option('--commit').slice(0, 12)}`);
      } else {
        const record = vendor({from: path.resolve(from), commit: option('--commit')});
        console.log(`vendor: ${record.vendoredFiles.length} files at ${record.commit.slice(0, 12)} (core ${record.corePackageVersion})`);
      }
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
