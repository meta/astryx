// Copyright (c) Meta Platforms, Inc. and affiliates.

// A names check for what the package ships: every file `npm pack` would include is scanned for words a distribution
// has said must not ship (the published package may be read by anyone). A finding names the file, the line and the
// word. Run from the package: `node scripts/check-shipped-names.mjs` (part of `npm run check:source`); the tests are
// `check-shipped-names.test.mjs`.
//
// This file holds no names. They come from names files, and every source can only add names:
//
//   (a) a workspace package (any folder under the repository's packages/) that names a file inside itself in its own
//       package.json: `"astryxShippedNames": "./path/to/names.json"`;
//   (b) the files listed in the environment variable ASTRYX_SHIPPED_NAMES_FILE (separated by the platform's path
//       delimiter).
//
// A names file is {"names": [{"text": "example-internal", "pattern"?: "…", "flags"?: "i", "why"?: "…"}], "reason"?: "…"}.
// Without "pattern", the name matches as a whole word, case-insensitive. Anything unreadable (not JSON, a name of the
// wrong shape, a path that leaves its package) fails closed: the check throws until it is fixed. With no source, no
// names are configured and the check says so.
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const PACKAGE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REPO_ROOT = path.resolve(PACKAGE_ROOT, '..', '..');

/** The package.json field a workspace package names its names file with. */
export const NAMES_FIELD = 'astryxShippedNames';
/** The environment variable listing extra names files. */
export const NAMES_ENV = 'ASTRYX_SHIPPED_NAMES_FILE';

const escape = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** One names file's data as patterns: `[{text, pattern: RegExp, why}]`; throws on a wrong shape. */
export function readNames(data, source) {
  if (!data || typeof data !== 'object' || Array.isArray(data) || !Array.isArray(data.names)) throw new Error(`${source}: must be an object with a "names" list`);
  return data.names.map((entry, index) => {
    if (!entry || typeof entry.text !== 'string' || entry.text === '') throw new Error(`${source}: name #${index + 1} needs a non-empty "text"`);
    if (entry.pattern !== undefined && typeof entry.pattern !== 'string') throw new Error(`${source}: name #${index + 1}: "pattern" must be a string`);
    // The words of a name match across any run of whitespace, a line break included: a formatter refilling JSX text
    // or prose may break a line between them.
    const pattern = new RegExp(entry.pattern ?? `\\b${escape(entry.text).split(/\s+/).join('\\s+')}\\b`, entry.flags ?? 'i');
    return {text: entry.text, pattern, why: typeof entry.why === 'string' ? entry.why : null};
  });
}

function readNamesFile(file, source) {
  let data;
  try {
    data = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    throw new Error(`${source}: ${file} is not readable JSON (${error.message})`);
  }
  return readNames(data, source);
}

/** The names files in effect: `[{source, file}]`, workspace packages (by folder name) then the environment's. */
export function namesSources({repoRoot = REPO_ROOT, env = process.env} = {}) {
  const sources = [];
  const packages = path.join(repoRoot, 'packages');
  const dirs = fs.existsSync(packages) ? fs.readdirSync(packages, {withFileTypes: true}).filter(entry => entry.isDirectory()).map(entry => entry.name).sort() : [];
  for (const name of dirs) {
    const dir = path.join(packages, name);
    const manifest = path.join(dir, 'package.json');
    if (!fs.existsSync(manifest)) continue;
    let pkg;
    try {
      pkg = JSON.parse(fs.readFileSync(manifest, 'utf8'));
    } catch {
      continue;
    }
    const field = pkg?.[NAMES_FIELD];
    if (field === undefined) continue;
    const source = `${pkg.name ?? name} (workspace package)`;
    if (typeof field !== 'string' || field === '' || path.isAbsolute(field)) throw new Error(`${source}: "${NAMES_FIELD}" must be a relative path inside the package`);
    const file = path.resolve(dir, field);
    const relative = path.relative(dir, file);
    if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) throw new Error(`${source}: "${NAMES_FIELD}" leaves the package`);
    sources.push({source, file});
  }
  for (const file of String(env[NAMES_ENV] ?? '').split(path.delimiter).filter(Boolean)) sources.push({source: NAMES_ENV, file: path.resolve(file)});
  return sources;
}

/** Every configured name: `{names: [{text, pattern, why}], sources}`. */
export function loadShippedNames(options) {
  const sources = namesSources(options);
  return {names: sources.flatMap(({source, file}) => readNamesFile(file, source)), sources};
}

const LOADED = loadShippedNames();
/** The configured names as patterns (empty when none is configured). */
export const INTERNAL_NAMES = LOADED.names.map(name => name.pattern);
/** Where those names came from. */
export const NAME_SOURCES = LOADED.sources;

/** Files whose bytes are not text: not scanned. */
const BINARY = /\.(png|jpe?g|gif|webp|ico|icns|pdf|zip|jar|keystore|ttf|otf|woff2?|mp4|mov|wasm|a|so|dylib)$/i;

/** Third-party data shipped verbatim (its words are not ours): the Public Suffix List. */
export const THIRD_PARTY_DATA = ['platform/resources/public-suffix.txt'];

/** The paths `npm pack` would put in the tarball, from the package's `files` and the npm defaults. */
export function packedFiles(root = PACKAGE_ROOT) {
  const out = execFileSync('npm', ['pack', '--dry-run', '--json', '--silent'], {cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore']});
  return JSON.parse(out)[0].files.map(file => file.path).sort();
}

/** `["<path>:<line>: \"<word>\""]` for every configured name in `text`. */
export function findInternalNames(relative, text, names = INTERNAL_NAMES) {
  // Over the whole text (a name may span a line break), each name once per line, at the line where it starts.
  const hits = [];
  names.forEach((pattern, which) => {
    const flags = new Set([...pattern.flags, 'g', 'm']);
    const seen = new Set();
    for (const match of text.matchAll(new RegExp(pattern.source, [...flags].join('')))) {
      if (match[0] === '') continue;
      const line = text.slice(0, match.index).split('\n').length;
      if (seen.has(line)) continue;
      seen.add(line);
      hits.push({line, index: match.index, which, word: match[0]});
    }
  });
  hits.sort((a, b) => a.line - b.line || a.index - b.index || a.which - b.which);
  return hits.map(hit => `${relative}:${hit.line}: "${hit.word}"`);
}

/** Every finding across the files `npm pack` ships from `root`. */
export function checkShippedNames(root = PACKAGE_ROOT, files = packedFiles(root), names = INTERNAL_NAMES) {
  const findings = [];
  for (const relative of files) {
    if (BINARY.test(relative) || THIRD_PARTY_DATA.includes(relative)) continue;
    const file = path.join(root, relative);
    if (!fs.existsSync(file)) continue;
    findings.push(...findInternalNames(relative, fs.readFileSync(file, 'utf8'), names));
  }
  return findings;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (!INTERNAL_NAMES.length) {
    process.stdout.write(`check:shipped-names: no names configured (a workspace package's "${NAMES_FIELD}" field or ${NAMES_ENV}); nothing checked\n`);
    process.exit(0);
  }
  const findings = checkShippedNames();
  if (findings.length) {
    process.stderr.write(`check:shipped-names: ${findings.length} configured name${findings.length === 1 ? '' : 's'} in shipped files (the published package is public):\n${findings.map(line => `  ${line}`).join('\n')}\n`);
    process.exit(1);
  }
  process.stdout.write(`check:shipped-names: PASS (${INTERNAL_NAMES.length} names from ${NAME_SOURCES.map(entry => entry.source).join(', ')})\n`);
}
