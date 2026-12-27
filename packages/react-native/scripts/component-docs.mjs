// Copyright (c) Meta Platforms, Inc. and affiliates.

// Upkeep of the component docs' web-text reviews (scripts/component-docs-web-text-reviewed.json) and of the web
// snapshots the docs compare against.
//
//   node scripts/component-docs.mjs --update-reviewed-digests
//   node scripts/component-docs.mjs --update-web-prop-types
//   node scripts/component-docs.mjs --update-web-exports
//
// --update-web-prop-types rewrites scripts/component-docs-web-prop-types.json from packages/core and packages/lab
// (component-docs-contract.mjs `webPropTypesFromSources`, for every component doc's documented props), lists the
// components whose types changed, and lists each prop whose reviewed entry (scripts/component-docs-prop-types-reviewed.json)
// no longer matches its types, with the digest of the new types. It writes no reviewed entry: read each listed prop's
// words against the new web type first. --update-web-exports rewrites scripts/component-docs-web-exports.json the same way
// (`webExportsFromSources`).
//
// --update-reviewed-digests:
// Each review digests its sentence, the text of its `where` lines, their line offset in the whole top-level declaration
// they sit in and that declaration (or the whole file outside any): component-docs-contract.mjs `citedDigest`. A review
// never stays current when the code it cites changes (spacing and trailing commas aside); it also goes stale when anything else in that declaration changes
// or when lines are added or removed above the cited lines, unless an identical copy of the cited lines slides into
// its place. For each review the command:
//   - leaves a current review as it is;
//   - moves `where` when exactly one other place in the file gives the review's digest (the same lines at the same
//     offset in the same declaration), and lists it;
//   - otherwise writes a new digest at the old `where`, and lists it: `where` may now name other code.
// Read each listed sentence against the code at its `where` before you commit, and fix the sentence, the verdict or
// `where` when they no longer hold. It exits 1, and writes nothing, when a review cites a file that is gone or lines past
// its end.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {pathToFileURL} from 'node:url';
import {reviewStatus, proposedWhere, webTextDigest, citeIndex, citedDigest, parseWhere, propTypeReviewProblems, propsWithOtherTypes, webExportsFromSources, webPropTypesFromSources} from './component-docs-contract.mjs';

const PACKAGE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REVIEWED = path.join(PACKAGE_ROOT, 'scripts/component-docs-web-text-reviewed.json');

const WEB_PROP_TYPES = path.join(PACKAGE_ROOT, 'scripts/component-docs-web-prop-types.json');
const WEB_EXPORTS = path.join(PACKAGE_ROOT, 'scripts/component-docs-web-exports.json');

const USAGE = 'usage: node scripts/component-docs.mjs --update-reviewed-digests | --update-web-prop-types | --update-web-exports';

/** A JSON record written back with the indent it was read with. */
function writeRecord(file, raw, record) {
  const indent = /\n( +)"/.exec(raw)?.[1].length ?? 2;
  fs.writeFileSync(file, `${JSON.stringify(record, null, indent)}\n`);
}

/** Every `.doc.mjs` file under `dir`, in path order. */
function docFiles(dir, into = []) {
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) docFiles(full, into);
    else if (entry.name.endsWith('.doc.mjs')) into.push(full);
  }
  return into.sort();
}

/** Every component doc under src/, as `{file, doc}`, in path order. */
async function componentDocs() {
  const docs = [];
  for (const file of docFiles(path.join(PACKAGE_ROOT, 'src'))) {
    const module = await import(pathToFileURL(file).href);
    const doc = module.default ?? module.docs;
    if (doc?.type === 'component') docs.push({file, doc});
  }
  return docs;
}

/** Rewrites the web prop types snapshot from core and lab; returns the changed components and the reviews to read. */
async function updateWebPropTypes() {
  const docs = await componentDocs();
  const now = webPropTypesFromSources(Object.fromEntries(docs.map(({doc}) => [doc.name, (doc.props ?? []).map(prop => prop.name)])));
  if (!now) return null;
  const raw = fs.readFileSync(WEB_PROP_TYPES, 'utf8');
  const record = JSON.parse(raw);
  const before = record.components ?? {};
  const changed = [...new Set([...Object.keys(before), ...Object.keys(now)])].filter(name => JSON.stringify(before[name]) !== JSON.stringify(now[name])).sort();
  if (changed.length) writeRecord(WEB_PROP_TYPES, raw, {...record, components: now});
  return {changed, reviews: propTypeReviewProblems(propsWithOtherTypes(docs, now))};
}

/** Rewrites the web exports snapshot from core and lab; returns the names added and removed. */
function updateWebExports() {
  const now = webExportsFromSources();
  if (!now) return null;
  const raw = fs.readFileSync(WEB_EXPORTS, 'utf8');
  const record = JSON.parse(raw);
  const lines = [];
  for (const pkg of ['core', 'lab']) {
    const had = new Set(record[pkg] ?? []);
    const has = new Set(now[pkg]);
    for (const name of now[pkg]) if (!had.has(name)) lines.push(`${pkg} now exports ${name}`);
    for (const name of had) if (!has.has(name)) lines.push(`${pkg} no longer exports ${name}`);
  }
  if (lines.length) writeRecord(WEB_EXPORTS, raw, {...record, core: now.core, lab: now.lab});
  return lines;
}

/** The digest a review gets for its sentence and the code at its `where` today, or null when that code is not there. */
function digestNow(sentence, entry) {
  if (!entry.where) return webTextDigest(sentence, '');
  const at = parseWhere(entry.where);
  const file = at && path.join(PACKAGE_ROOT, at.file);
  if (!file || !fs.existsSync(file)) return null;
  return citedDigest(sentence, citeIndex(at.file, fs.readFileSync(file, 'utf8')), at.first, at.last);
}

/**
 * The reviews brought up to date, as a new record, with one line per change. `moved` lists the reviews given a new
 * `where` (`proposedWhere`), `restamped` the ones given a new digest, `broken` the ones whose `where` names no code.
 */
export function updateReviewedDigests(record) {
  const next = structuredClone(record);
  const cache = new Map();
  const moved = [];
  const restamped = [];
  const broken = [];
  for (const [component, entries] of Object.entries(next.components)) {
    for (const [sentence, entry] of Object.entries(entries)) {
      const status = reviewStatus(sentence, entry, undefined, cache);
      if (status.state === 'current') continue;
      const where = proposedWhere(sentence, entry, undefined, cache);
      if (where) {
        moved.push(`${component}: ${entry.where} -> ${where}: ${sentence}`);
        entry.where = where;
        continue;
      }
      const digest = digestNow(sentence, entry);
      if (digest == null) {
        broken.push(`${component}: ${entry.where}: no such file or lines: ${sentence}`);
        continue;
      }
      restamped.push(`${component}: ${entry.where ?? '(no code)'}: ${sentence}`);
      entry.digest = digest;
    }
  }
  return {record: next, moved, restamped, broken};
}

const NO_WEB_SOURCES = 'packages/core and packages/lab are not beside this package: run this in the meta/astryx repository.';

async function main() {
  const args = process.argv.slice(2);
  if (args.length === 1 && args[0] === '--update-web-prop-types') {
    const result = await updateWebPropTypes();
    if (!result) {
      console.error(NO_WEB_SOURCES);
      process.exit(1);
    }
    console.log(result.changed.length ? `Updated scripts/component-docs-web-prop-types.json: ${result.changed.join(', ')}.` : 'scripts/component-docs-web-prop-types.json is current.');
    if (result.reviews.length) {
      console.log(`Read each prop below against its React Native doc and the new web type, then set its entry in scripts/component-docs-prop-types-reviewed.json (type, the digest shown, verdict 'fits' or 'rewritten', reason):\n${result.reviews.map(line => `  ${line}`).join('\n')}`);
      process.exitCode = 1;
    }
    return;
  }
  if (args.length === 1 && args[0] === '--update-web-exports') {
    const lines = updateWebExports();
    if (!lines) {
      console.error(NO_WEB_SOURCES);
      process.exit(1);
    }
    console.log(lines.length ? `Updated scripts/component-docs-web-exports.json:\n${lines.map(line => `  ${line}`).join('\n')}` : 'scripts/component-docs-web-exports.json is current.');
    return;
  }
  if (args.length !== 1 || args[0] !== '--update-reviewed-digests') {
    console.error(USAGE);
    process.exit(2);
  }
  const record = JSON.parse(fs.readFileSync(REVIEWED, 'utf8'));
  const {record: next, moved, restamped, broken} = updateReviewedDigests(record);
  if (broken.length) {
    console.error(`Reviews whose \`where\` names no code (fix \`where\`, then run this again):\n${broken.map(line => `  ${line}`).join('\n')}`);
    process.exit(1);
  }
  if (moved.length) console.log(`Moved (exactly one other place gives the review's digest; read each at its new \`where\` before you commit):\n${moved.map(line => `  ${line}`).join('\n')}`);
  if (restamped.length) console.log(`Stale (cited code or its declaration changed): check that each \`where\` still names the cited code, then read the sentence against it before you commit:\n${restamped.map(line => `  ${line}`).join('\n')}`);
  if (moved.length || restamped.length) fs.writeFileSync(REVIEWED, `${JSON.stringify(next, null, 2)}\n`);
  console.log(`${restamped.length} review(s) re-stamped, ${moved.length} moved, ${Object.values(record.components).reduce((sum, entries) => sum + Object.keys(entries).length, 0) - restamped.length - moved.length} current.`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
