#!/usr/bin/env node
// Copyright (c) Meta Platforms, Inc. and affiliates.

// Writes `contracts.json`: the machine-readable list of every native contract this package ships, so a host that
// implements the native side and a release gate can compare what the package declares with what a host implements,
// mechanically. One entry per codegen spec under platform/src/specs/** — a Fabric view (`view`, `*NativeComponent.ts`)
// or a TurboModule (`module`, `Native*.ts`) — plus one per JavaScript-level protocol listed in
// platform/contracts/protocols.json (`protocol`; a row's source must exist, and it yields an entry only once that source
// exports the revision constant), and one per runtime feature table in platform/contracts/runtime.json (`runtime`: what
// the JavaScript runtime must provide, the row being the declaration). Each entry carries the contract's registry name, kind, capability, its behaviour revision (the spec's
// exported `REVISION` constant; the header's `Version history` must agree), the revision each platform's binary reports
// (the tables `AstryxPlatformInfo` answers from), a hash of the spec's code and of its exported types (a contract edit
// shows as a hash change), and the names it is made of: a view's props, events and commands, a
// module's or protocol's methods, a runtime's feature table. Entries are keyed `<kind>:<name>` (a view and a module may share a registry name).
// The host views (the navigation hosts, the presentation host, the embedder) are marked `host`.
//
// Deterministic: sorted keys and names, no timestamps. The hashes use the package's shipped normaliser
// (platform/contracts/normalize.mjs: comments dropped, formatting ignored), so a reworded doc comment or a reformat
// changes nothing. The schema is `contracts.schema.json` beside the file; it also describes the emulator's `implements.json`.
// `--check` writes nothing and fails on any difference from the committed file (part of `npm run check:generated`).
// Contract revisions stay at 1 (`revisionEpoch: 1`): a contract change updates the spec, and the hashes and the named
// contract features (platform/contracts/features.json) show the change. So there is no drift rule, no claim rule and no per-revision hash record: a spec may
// change at a fixed revision. A spec's Version history still names each number once.
// Reads the sources statically (no TypeScript toolchain): the specs' shape is fixed by the spec rules (one `NativeProps`
// interface per view, one `Spec` interface per module, string-literal names).
//
// Usage: node scripts/generate-contracts.mjs [--check] [--quiet] [--root <package root>]
//        node scripts/generate-contracts.mjs --from-probe <probe output .json>   (applies a runtime probe's table to runtime.json, then regenerates)
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {exportedTypeDeclarations, hashesOf, hashOf, normalizeSpecSource, stripComments} from '../platform/contracts/normalize.mjs';
import {registryName, SEAM_README, supportedCommands, syncSeam} from './native-seam.mjs';
import {formatSource} from './prettier.mjs';
import {sameGenerated} from './same-code.mjs';

export const SCHEMA_VERSION = 1;
/** How the revisions count (contracts.schema.json `revisionEpoch`): 1 = every contract at revision 1, no bumps. */
export const REVISION_EPOCH = 1;
/** The highest revision a contract may declare in this epoch. */
export const MAX_REVISION = 1;

/** Refuses a revision above MAX_REVISION: a contract change updates the spec (its hashes); it never takes a bump. */
function checkRevision(where, revision) {
  if (revision > MAX_REVISION) throw new Error(`${where}: revision ${revision} is above ${MAX_REVISION} — contract revisions stay at 1 (revisionEpoch ${REVISION_EPOCH}): change the spec without a bump; the hashes show the change and a new behaviour is a named contract feature (${FEATURES_FILE})`);
}
export const CONTRACTS_FILE = 'contracts.json';
export const SCHEMA_FILE = 'contracts.schema.json';
export const PROTOCOLS_FILE = 'platform/contracts/protocols.json';
export const BASELINE_FILE = 'platform/contracts/baseline.json';
export const FEATURES_FILE = 'platform/contracts/features.json';
export const RUNTIME_FILE = 'platform/contracts/runtime.json';
/** The typed feature vocabulary the JavaScript gates with, generated from FEATURES_FILE and the native feature tables. */
export const FEATURE_TYPES_FILE = 'platform/src/contractFeatures.generated.ts';
const here = path.dirname(fileURLToPath(import.meta.url));
export const PACKAGE_ROOT = path.resolve(here, '..');
const PLATFORM = 'platform';
const SPECS = `${PLATFORM}/src/specs`;
const PLATFORMS = ['android', 'ios'];

const read = file => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '');
const unique = names => [...new Set(names)].sort();

/** Every spec under platform/src/specs/** (core's at the top, a capability's in its folder), sorted. */
export function specFiles(root) {
  const out = [];
  const walk = dir => {
    for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.ts$/.test(entry.name) && !/\.(test|typecheck|d)\.ts$/.test(entry.name)) out.push(full);
    }
  };
  const dir = path.join(root, SPECS);
  if (fs.existsSync(dir)) walk(dir);
  return out.sort();
}

/** The leading doc comment (the spec's header). */
const header = text => /\/\*\*([\s\S]*?)\*\//.exec(text)?.[1] ?? '';

/** The latest number in the header's `Version history` (`1 — …; 2 — …`), as the spec evolution rules read it; null without one. */
export function historyRevision(text) {
  const entries = historyEntries(text);
  if (entries === null) return null;
  return entries.length ? Math.max(...entries.map(entry => entry.number)) : 1;
}

/**
 * The header's Version history entries, in order: `{number, text}` with the entry's first words (up to the next entry)
 * as its claimant; null without a Version history. One number appears once: two lanes that each registered the same
 * number from different bases meet here after a merge, and the duplicate names both entries (the lead assigns numbers
 * at merge order; the later lane takes the next one and its entry moves).
 */
export function historyEntries(text) {
  const history = /Version history([\s\S]*?)\*\//.exec(text)?.[1];
  if (history === undefined) return null;
  const matches = [...history.matchAll(/(?:^|[;:,.(]|\n \*)\s*(\d+)\s*(?:\([^)]*\))?\s*—/g)];
  return matches.map((match, index) => {
    const start = match.index + match[0].length;
    const end = index + 1 < matches.length ? matches[index + 1].index : history.length;
    const raw = history.slice(start, end).replace(/\n\s*\*\s?/g, ' ').replace(/\s+/g, ' ').trim();
    const words = raw.replace(/[.;,\s]+$/, '');
    return {number: Number(match[1]), text: words.length > 90 ? `${words.slice(0, 87)}…` : words, platforms: entryPlatforms(raw)};
  });
}

/**
 * The platforms a Version history entry is marked for: its leading `(iOS)`, `(Android)` or `(iOS, Android)` mark as
 * platform names (`['ios']`, `['android']`, `['android', 'ios']`); null for an unmarked entry (it concerns every platform)
 * or a mark naming anything else.
 */
export function entryPlatforms(text) {
  const mark = /^\(([^)]*)\)/.exec(text)?.[1];
  if (mark === undefined) return null;
  const names = mark.split(/\s*(?:,|\band\b|\/|&)\s*/).map(name => name.trim().toLowerCase()).filter(Boolean);
  if (!names.length || !names.every(name => PLATFORMS.includes(name))) return null;
  return unique(names).sort();
}

/** The Version history numbers that appear more than once, each with its claimants' first words; [] when none. */
export function duplicateHistoryNumbers(text) {
  const entries = historyEntries(text) ?? [];
  const byNumber = new Map();
  for (const entry of entries) byNumber.set(entry.number, [...(byNumber.get(entry.number) ?? []), entry.text]);
  return [...byNumber.entries()].filter(([, claimants]) => claimants.length > 1).map(([number, claimants]) => ({number, claimants}));
}

/** The value of an exported number constant (`export const REVISION = 2;`, `= 2 as const;`, `: number = 2;`), or null. */
export function exportedConstant(text, name) {
  const match = new RegExp(`export\\s+const\\s+${name}\\s*(?::\\s*number)?\\s*=\\s*(\\d+)\\s*(?:as\\s+const\\s*)?;`).exec(stripComments(text));
  return match ? Number(match[1]) : null;
}

/** Whether the header's `Stability:` is `dev-only` (a test-only native piece: Debug builds, never served to a namespaced runtime). */
export function isDevOnly(text) {
  return /Stability:\s*dev-only\b/.test(header(text));
}

/** The platforms the header's `Platforms:` line names (`iOS, Android (an aside)` → android, ios); both when it names none. */
export function platformsOf(text) {
  const line = /Platforms:\s*([^.(]*)/.exec(header(text))?.[1] ?? '';
  const named = line.split(',').map(name => name.trim().toLowerCase()).filter(name => PLATFORMS.includes(name));
  return named.length ? unique(named) : [...PLATFORMS];
}

/** The block `{ … }` that follows `marker` in `text` (braces balanced), or ''. */
function blockAfter(text, marker) {
  const start = text.search(marker);
  if (start < 0) return '';
  const open = text.indexOf('{', start);
  if (open < 0) return '';
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    if (text[i] === '{') depth += 1;
    else if (text[i] === '}') {
      depth -= 1;
      if (depth === 0) return text.slice(open + 1, i);
    }
  }
  return '';
}

/** The top-level members of an interface body: `[name, declaration]` pairs, split at depth-0 semicolons. */
function membersOf(body) {
  const members = [];
  let depth = 0;
  let current = '';
  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    if ('{([<'.includes(ch)) depth += 1;
    else if ('})]'.includes(ch) || (ch === '>' && body[i - 1] !== '=')) depth -= 1;
    if (ch === ';' && depth === 0) {
      members.push(current.trim());
      current = '';
    } else current += ch;
  }
  if (current.trim()) members.push(current.trim());
  return members.map(declaration => [/^(?:readonly\s+)?([A-Za-z_$][\w$]*)/.exec(declaration)?.[1], declaration]).filter(([name]) => name);
}

/** The exported function names of a module source (`export function f`, `export const f = (` / `= function`/`= async`). */
export function exportedFunctions(text) {
  const source = stripComments(text);
  const names = [...source.matchAll(/export\s+(?:async\s+)?function\s+([A-Za-z_$][\w$]*)/g)].map(match => match[1]);
  for (const match of source.matchAll(/export\s+const\s+([A-Za-z_$][\w$]*)\s*(?::[^=]*)?=\s*(?:async\s*)?(?:\(|function\b|[A-Za-z_$][\w$]*\s*=>)/g)) names.push(match[1]);
  return unique(names);
}

/**
 * One spec's contract entry, from its source; `null` for a file that declares no native contract. The revision is the
 * spec's exported `REVISION`; a spec without one, or whose `Version history` ends on another number, is an error.
 */
export function contractOf(relative, text) {
  // Read as the normaliser's canonical tokens, so the formatting of the spec (quotes, wrapping, separators) does not
  // matter: strings are double-quoted values, spaces only between words, `;` the one separator, no trailing ones.
  const source = normalizeSpecSource(text);
  const file = path.posix.basename(relative);
  const isView = /NativeComponent\.ts$/.test(file);
  const isModule = /^Native[A-Z]\w*\.ts$/.test(file);
  if (!isView && !isModule) return null;
  const name = isView
    ? registryName(text, 'view')
    : registryName(text, 'module');
  if (!name) return null;
  const revision = exportedConstant(text, 'REVISION');
  if (revision === null) throw new Error(`${relative} exports no REVISION constant (export const REVISION = <n>;)`);
  const duplicates = duplicateHistoryNumbers(text);
  if (duplicates.length) {
    const lines = duplicates.map(({number, claimants}) => `revision ${number} is claimed twice: ${claimants.map(claimant => `"${claimant}"`).join(' and ')}`);
    throw new Error(`${relative}: ${lines.join('; ')} — a Version history number appears once; the later lane takes the next number (numbers are assigned at merge order)`);
  }
  checkRevision(relative, revision);
  const history = historyRevision(text);
  if (history !== null && history !== revision) throw new Error(`${relative}: REVISION is ${revision} but the Version history ends at ${history}`);
  const folder = path.posix.dirname(relative).split('/').pop();
  const common = {
    name,
    capability: folder === 'specs' ? 'core' : folder,
    spec: relative,
    revision,
    platforms: platformsOf(text),
    // `Stability: dev-only` in the header: a test-only native piece (Debug builds; never served to a namespaced runtime).
    ...(isDevOnly(text) ? {devOnly: true} : null),
    ...hashesOf(text),
  };
  if (isView) {
    const members = membersOf(blockAfter(source, /\bexport interface NativeProps\b/));
    const events = members.filter(([, declaration]) => /\b(?:Direct|Bubbling)EventHandler</.test(declaration)).map(([member]) => member);
    const commands = supportedCommands(text);
    return {
      id: `view:${name}`,
      kind: 'view',
      host: common.capability === 'navigation' || /Host$/.test(name),
      ...common,
      props: unique(members.map(([member]) => member).filter(member => !events.includes(member))),
      events: unique(events),
      commands: unique(commands),
    };
  }
  const members = membersOf(blockAfter(source, /\bexport interface Spec\b/));
  return {id: `module:${name}`, kind: 'module', host: false, ...common, moduleVersion: revision, methods: unique(members.map(([member]) => member))};
}

/**
 * A protocol row's entry (platform/contracts/protocols.json): null while the source does not export the revision
 * constant yet (no placeholders); an error when the row's source is not in the tree (a moved or misspelled path would
 * otherwise drop the contract silently), or when a listed method is not exported from it.
 */
export function protocolOf(root, row) {
  const file = path.join(root, row.source);
  if (!fs.existsSync(file)) throw new Error(`${PROTOCOLS_FILE}: ${row.name}'s source ${row.source} is not in the tree`);
  const text = read(file);
  const revision = exportedConstant(text, row.revisionConstant);
  if (revision === null) return null;
  checkRevision(row.source, revision);
  const exported = exportedFunctions(text);
  const missing = row.methods.filter(method => !exported.includes(method));
  if (missing.length) throw new Error(`${row.source} does not export ${missing.join(', ')}, which ${PROTOCOLS_FILE} lists for ${row.name}`);
  return {
    id: `protocol:${row.name}`,
    kind: 'protocol',
    host: false,
    name: row.name,
    capability: 'core',
    spec: row.source,
    revision,
    platforms: [...PLATFORMS],
    revisions: Object.fromEntries(PLATFORMS.map(platform => [platform, revision])),
    ...hashesOf(text),
    methods: unique(row.methods),
  };
}

/**
 * A runtime row's entry (platform/contracts/runtime.json): the row is the declaration — its revision, platforms and
 * feature table — so `specHash` is the hash of the normalised row and there is no `typesHash`.
 */
export const FEATURE_STATUSES = ['required', 'absent', 'polyfilled'];

/** A feature table with its keys sorted and each per-platform value's keys sorted; a status outside the vocabulary is an error. */
export function normalizeFeatures(features, where) {
  const check = (feature, status) => {
    if (!FEATURE_STATUSES.includes(status)) throw new Error(`${where}: ${feature} has status ${JSON.stringify(status)}, not one of ${FEATURE_STATUSES.join(', ')}`);
    return status;
  };
  return Object.fromEntries(Object.keys(features).sort().map(feature => {
    const value = features[feature];
    if (value && typeof value === 'object') return [feature, Object.fromEntries(Object.keys(value).sort().map(platform => [platform, check(`${feature}.${platform}`, value[platform])]))];
    return [feature, check(feature, value)];
  }));
}

export function runtimeOf(row) {
  for (const key of ['name', 'revision', 'platforms', 'features']) if (row[key] === undefined) throw new Error(`${RUNTIME_FILE}: a row lacks ${key}`);
  checkRevision(`${RUNTIME_FILE} (${row.name})`, row.revision);
  const platforms = unique(row.platforms);
  const features = normalizeFeatures(row.features, `${RUNTIME_FILE} (${row.name})`);
  for (const [feature, value] of Object.entries(features)) {
    if (value && typeof value === 'object' && JSON.stringify(Object.keys(value)) !== JSON.stringify(platforms)) throw new Error(`${RUNTIME_FILE} (${row.name}): ${feature} names platforms ${Object.keys(value).join(', ')}, not ${platforms.join(', ')}`);
  }
  return {
    id: `runtime:${row.name}`,
    kind: 'runtime',
    host: false,
    name: row.name,
    capability: 'core',
    spec: RUNTIME_FILE,
    revision: row.revision,
    platforms,
    revisions: Object.fromEntries(platforms.map(platform => [platform, row.revision])),
    specHash: hashOf(JSON.stringify({name: row.name, revision: row.revision, platforms, features})),
    features,
  };
}

/**
 * Applies a probe's output to platform/contracts/runtime.json: `{name, source, platforms?, features}` as the probe emits
 * it. The row's feature table becomes the probe's; the row keeps its revision (no revision bumps: a changed table is a
 * spec change at the same revision), a new name starts at 1. Returns `{row, changed}`; writes the file when it changed.
 */
export function applyProbe(root, probe) {
  for (const key of ['name', 'source', 'features']) if (probe[key] === undefined) throw new Error(`the probe output lacks ${key}`);
  const file = path.join(root, RUNTIME_FILE);
  const document = JSON.parse(read(file) || '{"runtimes": []}');
  const features = normalizeFeatures(probe.features, `probe (${probe.name})`);
  const index = document.runtimes.findIndex(row => row.name === probe.name);
  const current = index >= 0 ? document.runtimes[index] : null;
  const same = current && JSON.stringify(normalizeFeatures(current.features, RUNTIME_FILE)) === JSON.stringify(features) && JSON.stringify(unique(current.platforms)) === JSON.stringify(unique(probe.platforms ?? current.platforms));
  const row = {
    name: probe.name,
    revision: current ? current.revision : 1,
    platforms: unique(probe.platforms ?? current?.platforms ?? PLATFORMS),
    source: probe.source,
    features,
  };
  const changed = !current || !same || current.source !== probe.source;
  if (changed) {
    if (index >= 0) document.runtimes[index] = row;
    else document.runtimes.push(row);
    document.runtimes.sort((a, b) => a.name.localeCompare(b.name));
    fs.writeFileSync(file, `${JSON.stringify(document, null, 2)}\n`);
  }
  return {row, changed};
}

/**
 * `name: value` pairs of a native revision table (the same tables the platform capability check reads), constants resolved
 * from `files`; `groups` says which match groups hold the name and the value.
 */
function tableOf(text, pattern, files, groups = [1, 2]) {
  const constant = raw => Number(files.map(file => new RegExp(`${raw.split('.').pop()} = (\\d+)`).exec(read(file))?.[1]).find(Boolean));
  const value = raw => (/^\d+$/.test(raw) ? Number(raw) : constant(raw));
  return Object.fromEntries([...text.matchAll(pattern)].map(match => [match[groups[0]], value(match[groups[1]])]).filter(([, revision]) => Number.isFinite(revision)));
}

function walkFiles(dir, filter, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    if (entry.name === 'build' || entry.name.startsWith('.')) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, filter, out);
    else if (filter(entry.name)) out.push(full);
  }
  return out;
}

/**
 * The revision each platform's binary reports for every native view (`AstryxPlatformInfo.components`): core's tables
 * (ios/AstryxPlatformInfoService.mm, android/…/AstryxPlatformInfoWork.kt) and each capability's registration
 * (ios/<capability>/AstryxPlatform<Capability>Revisions.mm, android …/AstryxPlatform<Capability>Package.kt).
 */
export function nativeRevisions(root) {
  const platform = path.join(root, PLATFORM);
  const mm = walkFiles(path.join(platform, 'ios'), name => name.endsWith('.mm'));
  const kotlin = walkFiles(path.join(platform, 'android/src'), name => /\.(kt|java)$/.test(name));
  const between = (text, marker) => text.split(`BEGIN ${marker}`)[1]?.split(`END ${marker}`)[0] ?? '';
  const ios = tableOf(between(read(path.join(platform, 'ios/AstryxPlatformInfoService.mm')), 'COMPONENT REVISIONS'), /@\[ @"(\w+)", @\(?(\w+)\)? \]/g, mm);
  const android = tableOf(between(read(path.join(platform, 'android/src/main/java/org/astryx/platform/AstryxPlatformInfoWork.kt')), 'COMPONENT REVISIONS'), /"(\w+)" to ([\w.]+)/g, kotlin);
  for (const file of mm.filter(file => /AstryxPlatform\w+Revisions\.mm$/.test(file))) Object.assign(ios, tableOf(read(file), /setRevision:\(NSInteger\)([\w.]+) forComponent:@"(\w+)"/g, mm, [2, 1]));
  for (const file of kotlin.filter(file => /AstryxPlatform\w+Package\.kt$/.test(file))) Object.assign(android, tableOf(read(file), /ComponentRevision\("(\w+)", ([\w.]+)\)/g, kotlin));
  return {android, ios};
}

/** The whole contracts document for the package at `root`: `contracts` keyed by id, every object's keys sorted. */
export function generate(root = PACKAGE_ROOT) {
  const pkg = JSON.parse(read(path.join(root, 'package.json')) || '{}');
  const native = nativeRevisions(root);
  const entries = [];
  for (const file of specFiles(root)) {
    const relative = path.relative(root, file).split(path.sep).join('/');
    const contract = contractOf(relative, read(file));
    if (!contract) continue;
    // A view's per-platform revision is what that binary reports, and it is listed only where a binary registers it; a
    // module's is the spec's, on the platforms its header names.
    const revisions = contract.kind === 'view'
      ? Object.fromEntries(PLATFORMS.filter(name => native[name][contract.name] !== undefined).map(name => [name, native[name][contract.name]]))
      : Object.fromEntries(contract.platforms.map(name => [name, contract.revision]));
    for (const [platform, revision] of Object.entries(revisions)) if (revision > MAX_REVISION) throw new Error(`${contract.id}: ${platform} reports revision ${revision}, above ${MAX_REVISION} — every native revision table row is 1 (revisionEpoch ${REVISION_EPOCH})`);
    entries.push({...contract, platforms: Object.keys(revisions).sort(), revisions});
  }
  const rows = JSON.parse(read(path.join(root, PROTOCOLS_FILE)) || '{"protocols": []}').protocols;
  for (const row of rows) {
    const contract = protocolOf(root, row);
    if (contract) entries.push(contract);
  }
  for (const row of JSON.parse(read(path.join(root, RUNTIME_FILE)) || '{"runtimes": []}').runtimes) entries.push(runtimeOf(row));
  const duplicates = entries.map(c => c.id).filter((id, i, all) => all.indexOf(id) !== i);
  if (duplicates.length) throw new Error(`two sources declare the same contract: ${unique(duplicates).join(', ')}`);
  const contracts = Object.fromEntries(entries.sort((a, b) => a.id.localeCompare(b.id)).map(({id, ...rest}) => [id, rest]));
  return sortKeys({
    schemaVersion: SCHEMA_VERSION,
    revisionEpoch: REVISION_EPOCH,
    package: {name: pkg.name ?? '', version: pkg.version ?? ''},
    generator: 'scripts/generate-contracts.mjs',
    normalizer: 'platform/contracts/normalize.mjs',
    contracts,
  });
}

/** The same document with every object's keys sorted (arrays keep their order). */
export function sortKeys(value) {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value && typeof value === 'object') return Object.fromEntries(Object.keys(value).sort().map(key => [key, sortKeys(value[key])]));
  return value;
}

export const render = document => `${JSON.stringify(document, null, 2)}\n`;


// ---- Named contract features (platform/contracts/features.json) against the revision-1 baseline ----

/**
 * The named contract features each platform's binary lists (`<Contract>.<feature>`): core's tables
 * (ios/AstryxPlatformInfoService.mm, android/…/AstryxPlatformInfoWork.kt, between `BEGIN/END CONTRACT FEATURES`) and every
 * capability's registration (iOS `addFeature:@"…" forContract:@"…"`, Android `ContractFeature("…", "…")`).
 */
export function nativeFeatures(root) {
  const platform = path.join(root, PLATFORM);
  const mm = walkFiles(path.join(platform, 'ios'), name => name.endsWith('.mm'));
  const kotlin = walkFiles(path.join(platform, 'android/src'), name => /\.(kt|java)$/.test(name) && !/\/(test|androidTest)\//.test(name));
  const between = (text, marker) => text.split(`BEGIN ${marker}`)[1]?.split(`END ${marker}`)[0] ?? '';
  const ios = new Set([...between(read(path.join(platform, 'ios/AstryxPlatformInfoService.mm')), 'CONTRACT FEATURES').matchAll(/@"(\w+\.[\w-]+)"/g)].map(match => match[1]));
  const android = new Set([...between(read(path.join(platform, 'android/src/main/java/org/astryx/platform/AstryxPlatformInfoWork.kt')), 'CONTRACT FEATURES').matchAll(/"(\w+\.[\w-]+)"/g)].map(match => match[1]));
  for (const file of mm) for (const match of read(file).matchAll(/addFeature:@"([\w-]+)" forContract:@"(\w+)"/g)) ios.add(`${match[2]}.${match[1]}`);
  for (const file of kotlin) for (const match of read(file).matchAll(/ContractFeature\("(\w+)", "([\w-]+)"\)/g)) android.add(`${match[1]}.${match[2]}`);
  return {android, ios};
}

/**
 * What the feature record raises for a generated document: a contract whose hashes moved off the baseline with no
 * `changes` entry at its current hashes (or one that neither `adds` a declared feature nor says `noBehaviourChange`), a
 * declared feature a platform's native table lacks, and a native feature the record does not declare. [] when clean.
 */
export function featureFindings(document, baseline, record, native) {
  const findings = [];
  const declared = record?.contracts ?? {};
  for (const [id, entry] of Object.entries(document.contracts ?? {})) {
    const before = baseline?.contracts?.[id];
    if (!before || (before.specHash === entry.specHash && before.typesHash === entry.typesHash)) continue;
    const change = (declared[id]?.changes ?? []).find(item => item.specHash === entry.specHash && item.typesHash === entry.typesHash);
    const fix = `add {specHash, typesHash, adds: [<feature>]} (or noBehaviourChange: "<why>") to ${FEATURES_FILE} contracts["${id}"].changes, the feature under its features, and to the native feature tables`;
    if (!change) findings.push(`${id}: changed since the revision-1 baseline (${entry.spec}) with no ${FEATURES_FILE} entry for its current hashes — ${fix}`);
    else if (!(Array.isArray(change.adds) && change.adds.length) && !(typeof change.noBehaviourChange === 'string' && change.noBehaviourChange.trim())) findings.push(`${id}: its ${FEATURES_FILE} change at the current hashes neither adds a feature nor says noBehaviourChange`);
    else for (const name of change.adds ?? []) if (!declared[id]?.features?.[name]) findings.push(`${id}: ${FEATURES_FILE} adds ${name}, which its features do not declare`);
  }
  const expected = {android: new Set(), ios: new Set()};
  for (const [id, item] of Object.entries(declared)) {
    const entry = document.contracts?.[id];
    if (!entry) {
      findings.push(`${FEATURES_FILE}: ${id} is not a contract`);
      continue;
    }
    for (const [name, feature] of Object.entries(item.features ?? {})) {
      for (const platform of feature?.platforms ?? entry.platforms) {
        expected[platform]?.add(`${entry.name}.${name}`);
        if (!native[platform]?.has(`${entry.name}.${name}`)) findings.push(`${id}: feature ${name} is missing from the ${platform} native feature table`);
      }
    }
  }
  for (const platform of PLATFORMS) for (const name of native[platform] ?? []) if (!expected[platform].has(name)) findings.push(`${platform} native feature ${name} is not declared in ${FEATURES_FILE}`);
  return findings;
}

// ---- The typed feature vocabulary (platform/src/contractFeatures.generated.ts) ----

/**
 * The per-device platform features both native sides report in AstryxPlatformInfo's `features` (the `FEATURES` tables of
 * ios/AstryxPlatformInfoService.mm and android/…/AstryxPlatformInfoWork.kt, between `BEGIN/END FEATURES`):
 * `{android, ios}`, each sorted.
 */
export function nativePlatformFeatures(root) {
  const platform = path.join(root, PLATFORM);
  const between = (text, marker) => text.split(`BEGIN ${marker}`)[1]?.split(`END ${marker}`)[0] ?? '';
  const ios = unique([...between(read(path.join(platform, 'ios/AstryxPlatformInfoService.mm')), 'FEATURES').matchAll(/@\[ @"([\w.]+)", @(?:YES|NO)/g)].map(match => match[1]));
  const android = unique([...between(read(path.join(platform, 'android/src/main/java/org/astryx/platform/AstryxPlatformInfoWork.kt')), 'FEATURES').matchAll(/Triple\("([\w.]+)", (?:true|false)/g)].map(match => match[1]));
  return {android, ios};
}

const literalUnion = (names, indent = '  ') => (names.length ? names.map(name => `\n${indent}| '${name}'`).join('') : ' never');
const literalList = names => (names.length ? `[\n${names.map(name => `  '${name}',`).join('\n')}\n]` : '[]');

/**
 * The TypeScript module FEATURE_TYPES_FILE holds: each contract's named features as types (`ContractFeatures`,
 * `ContractFeature`) from the feature record, and the per-device platform feature names (`PlatformFeature`) from the
 * native tables, which must agree between iOS and Android. Throws on a disagreement.
 */
export function renderFeatureTypes(document, record, platformFeatures) {
  const byContract = new Map();
  for (const [id, item] of Object.entries(record?.contracts ?? {})) {
    const names = Object.keys(item.features ?? {}).sort();
    const contract = document.contracts?.[id]?.name;
    if (!contract || names.length === 0) continue;
    byContract.set(contract, unique([...(byContract.get(contract) ?? []), ...names]));
  }
  const contracts = [...byContract.keys()].sort();
  const qualified = contracts.flatMap(contract => byContract.get(contract).map(name => `${contract}.${name}`));
  const {android, ios} = platformFeatures;
  if (JSON.stringify(android) !== JSON.stringify(ios)) throw new Error(`the native platform feature tables differ: iOS only ${ios.filter(name => !android.includes(name)).join(', ') || 'none'}; Android only ${android.filter(name => !ios.includes(name)).join(', ') || 'none'}`);
  const featureMap = contracts.length ? `{\n${contracts.map(contract => `  readonly ${contract}:${literalUnion(byContract.get(contract), '    ')};`).join('\n')}\n}` : '{}';
  return `// Copyright (c) Meta Platforms, Inc. and affiliates.

// GENERATED by scripts/generate-contracts.mjs from ${FEATURES_FILE} and the native feature tables. Do not edit; run \`npm run generate\`.

/**
 * Each contract's named features: behaviours it gained after the revision-1 baseline, asked for by name
 * (\`hasContractFeature('AstryxStackHost', 'pop-start')\`). A name outside this map is a compile error, never a feature
 * that reads as missing on every binary.
 */
export type ContractFeatures = ${featureMap};

/** A contract that has named features. */
export type ContractWithFeatures = keyof ContractFeatures;

/** A named contract feature as a binary lists it in AstryxPlatformInfo's \`contractFeatures\` constant: \`<Contract>.<feature>\`. */
export type ContractFeature =${literalUnion(qualified)};

/** Every named contract feature this package declares, sorted. */
export const CONTRACT_FEATURES: readonly ContractFeature[] = ${literalList(qualified)};

/**
 * The per-device platform features both native sides report (\`AstryxPlatformInfo.supports(name)\`, the \`features\` of
 * its \`get()\` answer): whether this device and OS have a platform behaviour, as \`<module>.<feature>\`. A newer binary
 * may report more.
 */
export type PlatformFeature =${literalUnion(ios)};

/** Every platform feature this package's binaries report, sorted. */
export const PLATFORM_FEATURES: readonly PlatformFeature[] = ${literalList(ios)};
`;
}

// ---- A small JSON Schema (draft-07 subset) validator: $ref, oneOf, type, required, properties, patternProperties,
// additionalProperties, items, enum, const, pattern, minimum, uniqueItems — what contracts.schema.json uses, so the
// check needs no dependency. ----
export function validate(value, schema, at = '$', root = schema) {
  const findings = [];
  const resolve = node => (node.$ref ? resolve(node.$ref.replace(/^#\//, '').split('/').reduce((acc, key) => acc?.[key], root)) : node);
  schema = resolve(schema);
  if (schema.oneOf) {
    const results = schema.oneOf.map(option => validate(value, option, at, root));
    const passing = results.filter(result => result.length === 0).length;
    if (passing !== 1) findings.push(`${at}: fits ${passing} of the ${schema.oneOf.length} document kinds, not exactly one${passing === 0 ? ` (${results.map((result, i) => `kind ${i + 1}: ${result[0]}`).join('; ')})` : ''}`);
    return findings;
  }
  const type = Array.isArray(value) ? 'array' : value === null ? 'null' : typeof value === 'number' && Number.isInteger(value) ? 'integer' : typeof value;
  const types = Array.isArray(schema.type) ? schema.type : schema.type ? [schema.type] : [];
  if (types.length && !types.includes(type) && !(type === 'integer' && types.includes('number'))) findings.push(`${at}: is ${type}, not ${types.join('|')}`);
  if (schema.const !== undefined && value !== schema.const) findings.push(`${at}: is not ${JSON.stringify(schema.const)}`);
  if (schema.enum && !schema.enum.includes(value)) findings.push(`${at}: is not one of ${schema.enum.join(', ')}`);
  if (schema.pattern && typeof value === 'string' && !new RegExp(schema.pattern).test(value)) findings.push(`${at}: does not match ${schema.pattern}`);
  if (schema.minimum !== undefined && typeof value === 'number' && value < schema.minimum) findings.push(`${at}: is below ${schema.minimum}`);
  if (type === 'object') {
    for (const key of schema.required ?? []) if (!(key in value)) findings.push(`${at}: lacks ${key}`);
    for (const [key, child] of Object.entries(value)) {
      const byPattern = Object.entries(schema.patternProperties ?? {}).find(([pattern]) => new RegExp(pattern).test(key));
      if (schema.properties?.[key]) findings.push(...validate(child, schema.properties[key], `${at}.${key}`, root));
      else if (byPattern) findings.push(...validate(child, byPattern[1], `${at}.${key}`, root));
      else if (schema.additionalProperties === false) findings.push(`${at}: has a key the schema does not list: ${key}`);
      else if (schema.additionalProperties && typeof schema.additionalProperties === 'object') findings.push(...validate(child, schema.additionalProperties, `${at}.${key}`, root));
    }
  }
  if (type === 'array') {
    if (schema.items) value.forEach((item, i) => findings.push(...validate(item, schema.items, `${at}[${i}]`, root)));
    if (schema.uniqueItems && new Set(value.map(item => JSON.stringify(item))).size !== value.length) findings.push(`${at}: repeats an item`);
  }
  return findings;
}

/** The entries of a contracts or implements document whose kind-prefixed id disagrees with its `kind` (the schema cannot tie the two). */
export function kindMismatches(document) {
  return Object.entries(document.contracts ?? {}).filter(([id, entry]) => id.split(':')[0] !== entry.kind).map(([id, entry]) => `${id} says kind ${entry.kind}`);
}

export {exportedTypeDeclarations, hashOf, normalizeSpecSource};

function main() {
  const argv = process.argv.slice(2);
  const check = argv.includes('--check');
  const quiet = argv.includes('--quiet');
  const option = name => (argv.indexOf(name) >= 0 ? argv[argv.indexOf(name) + 1] : undefined);
  const root = option('--root') ? path.resolve(option('--root')) : PACKAGE_ROOT;
  if (option('--from-probe')) {
    if (check) throw new Error('--from-probe writes the runtime table; run it without --check');
    const {row, changed} = applyProbe(root, JSON.parse(read(path.resolve(option('--from-probe')))));
    if (!quiet) console.log(`contracts: ${RUNTIME_FILE} ${row.name} ${changed ? `updated (revision ${row.revision})` : `unchanged (revision ${row.revision})`}`);
  }
  const document = generate(root);
  const schema = JSON.parse(read(path.join(root, SCHEMA_FILE)) || read(path.join(PACKAGE_ROOT, SCHEMA_FILE)));
  const findings = [...validate(document, schema), ...kindMismatches(document)];
  if (findings.length) {
    console.error(`contracts: the generated document does not fit ${SCHEMA_FILE}:\n  ${findings.join('\n  ')}`);
    process.exit(1);
  }
  // Named features against the baseline: the generator's own gate, in every mode, before anything is written (a
  // package without a baseline file, a fixture, has none).
  const baselineText = read(path.join(root, BASELINE_FILE));
  let featureTypes = null;
  if (baselineText) {
    const recordText = read(path.join(root, FEATURES_FILE));
    const record = JSON.parse(recordText || '{"contracts": {}}');
    const unrecorded = featureFindings(document, JSON.parse(baselineText), record, nativeFeatures(root));
    if (unrecorded.length) {
      console.error(`contracts: named contract features (${FEATURES_FILE}):\n  ${unrecorded.join('\n  ')}\n  Nothing was written.`);
      process.exit(1);
    }
    // The typed vocabulary, once the package keeps a feature record (a fixture without one has nothing to type).
    // Written as the repository's Prettier formats it; current when it is that text, or the same code laid out
    // differently by a later formatting pass (scripts/same-code.mjs).
    if (recordText) featureTypes = formatSource(path.join(root, FEATURE_TYPES_FILE), renderFeatureTypes(document, record, nativePlatformFeatures(root)));
  }
  if (featureTypes !== null) {
    const typesFile = path.join(root, FEATURE_TYPES_FILE);
    const currentTypes = read(typesFile);
    const typesCurrent = sameGenerated(typesFile, currentTypes || null, featureTypes);
    if (check && !typesCurrent) {
      console.error(`contracts: ${FEATURE_TYPES_FILE} is out of date (run npm run generate)`);
      process.exit(1);
    }
    if (!check && !typesCurrent) fs.writeFileSync(typesFile, featureTypes);
  }
  // The engine-neutral native seam (scripts/native-seam.mjs), from the same specs: a package that documents one
  // (platform/seam/README.md) keeps its generated protocols and interfaces current with the specs.
  if (fs.existsSync(path.join(root, SEAM_README))) {
    const seam = syncSeam(root, specFiles(root), {check});
    if (seam.problems.length) {
      console.error(`contracts: the native seam is stale:\n  ${seam.problems.join('\n  ')}`);
      process.exit(1);
    }
    if (!quiet) console.log(`contracts: native seam ${check ? 'is current' : 'written'} (${seam.count} files)`);
  }
  const text = render(document);
  const file = path.join(root, CONTRACTS_FILE);
  const current = read(file);
  const count = Object.keys(document.contracts).length;
  if (check) {
    if (current !== text) {
      console.error(`contracts: ${CONTRACTS_FILE} is out of date (run npm run generate)`);
      process.exit(1);
    }
    if (!quiet) console.log(`contracts: ${CONTRACTS_FILE} is current (${count} contracts)`);
    return;
  }
  if (current !== text) fs.writeFileSync(file, text);
  if (!quiet) console.log(`contracts: ${CONTRACTS_FILE} ${current === text ? 'was current' : 'written'} (${count} contracts)`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  try {
    main();
  } catch (error) {
    console.error(`contracts: ${error.message}`);
    process.exit(1);
  }
}
