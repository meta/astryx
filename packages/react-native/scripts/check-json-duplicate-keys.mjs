#!/usr/bin/env node
// Copyright (c) Meta Platforms, Inc. and affiliates.

// Every JSON file the package ships or reads at build time must have no duplicate object key. JavaScript's JSON.parse
// keeps the last value silently; Ruby's (the podspec reads package.json: `JSON.parse(File.read('package.json'))`)
// refuses — `duplicate key "engines"` — and every `pod install` against the package fails, in every app, while every
// Node-side check passes. A JSON read here is a strict one: a duplicate key at any depth is a finding.
//
// Checked: package.json, the podspec's and the plugin's inputs (platform/declarations/*.json, *.schema.json,
// contracts*.json, bundle-budgets.json, perf-budgets.json, public-exports.json), and every .json under platform/ and
// src/ that is not a generated test fixture. Part of `check:source`.
//
// Usage: node scripts/check-json-duplicate-keys.mjs [--root <package root>] [--quiet]
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const PACKAGE_ROOT = path.resolve(here, '..');
const SKIP_DIRS = new Set(['node_modules', '__fixtures__', '__snapshots__', 'lib', 'dist', 'build', 'Pods', 'DerivedData', '.gradle']);

/**
 * The duplicate keys of a JSON text: `[{path, key, line}]` (the path is the dotted key path of the object holding the
 * duplicate; `$` the root). A small tokeniser — the parse state is objects and arrays, strings with escapes, the rest
 * skipped — so a duplicate at any depth is seen; invalid JSON is reported as one finding.
 */
export function duplicateKeys(text) {
  const findings = [];
  // Validity first, with JSON.parse's own message (an unquoted key, `{"a":}`, an empty file, `hello`); the walk below
  // reads keys only and would see nothing wrong with those.
  try {
    JSON.parse(text);
  } catch (error) {
    return [{path: '$', key: null, line: 1, error: error.message}];
  }
  let index = 0;
  let line = 1;
  const peek = () => text[index];
  const advance = () => {
    if (text[index] === '\n') line++;
    index++;
  };
  const skipSpace = () => {
    while (index < text.length && /\s/.test(text[index])) advance();
  };
  const readString = () => {
    // at the opening quote
    advance();
    let out = '';
    while (index < text.length && text[index] !== '"') {
      if (text[index] === '\\') {
        out += text[index] + (text[index + 1] ?? '');
        advance();
        advance();
        continue;
      }
      out += text[index];
      advance();
    }
    advance();
    return out;
  };
  const readValue = keyPath => {
    skipSpace();
    const c = peek();
    if (c === '{') {
      advance();
      const seen = new Set();
      skipSpace();
      if (peek() === '}') {
        advance();
        return;
      }
      for (;;) {
        skipSpace();
        if (peek() !== '"') throw new Error(`line ${line}: a key was expected`);
        const keyLine = line;
        const key = readString();
        if (seen.has(key)) findings.push({path: keyPath, key, line: keyLine});
        seen.add(key);
        skipSpace();
        if (peek() !== ':') throw new Error(`line ${line}: ':' was expected after "${key}"`);
        advance();
        readValue(`${keyPath}.${key}`);
        skipSpace();
        if (peek() === ',') {
          advance();
          continue;
        }
        if (peek() === '}') {
          advance();
          return;
        }
        throw new Error(`line ${line}: ',' or '}' was expected`);
      }
    }
    if (c === '[') {
      advance();
      skipSpace();
      if (peek() === ']') {
        advance();
        return;
      }
      for (let item = 0; ; item++) {
        readValue(`${keyPath}[${item}]`);
        skipSpace();
        if (peek() === ',') {
          advance();
          continue;
        }
        if (peek() === ']') {
          advance();
          return;
        }
        throw new Error(`line ${line}: ',' or ']' was expected`);
      }
    }
    if (c === '"') {
      readString();
      return;
    }
    // a number, true, false, null
    while (index < text.length && /[^\s,\]}]/.test(text[index])) advance();
  };
  try {
    readValue('$');
    skipSpace();
    if (index < text.length) throw new Error(`line ${line}: text after the document`);
  } catch (error) {
    findings.push({path: '$', key: null, line, error: error.message});
  }
  return findings;
}

/** The JSON files the check covers under `root`. */
export function jsonFiles(root = PACKAGE_ROOT) {
  const out = [];
  const walk = dir => {
    for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (!SKIP_DIRS.has(entry.name) && !entry.name.startsWith('.')) walk(full);
      } else if (entry.name.endsWith('.json') && !/\.(?:test|fixture)\.json$/.test(entry.name)) out.push(full);
    }
  };
  for (const name of fs.readdirSync(root)) {
    if (name.endsWith('.json')) out.push(path.join(root, name));
  }
  for (const dir of ['platform', 'src', 'babel', 'docs']) if (fs.existsSync(path.join(root, dir))) walk(path.join(root, dir));
  return out.sort();
}

/** One line per finding: `<file>:<line>: duplicate key "<key>" in <path>`. */
export function checkJsonDuplicateKeys(root = PACKAGE_ROOT, files = jsonFiles(root)) {
  const lines = [];
  for (const file of files) {
    for (const finding of duplicateKeys(fs.readFileSync(file, 'utf8'))) {
      const rel = path.relative(root, file).split(path.sep).join('/');
      lines.push(finding.error ? `${rel}:${finding.line}: not JSON (${finding.error})` : `${rel}:${finding.line}: duplicate key "${finding.key}" in ${finding.path} — JavaScript keeps the last value silently, Ruby's JSON.parse (the podspec reading package.json) refuses the file`);
    }
  }
  return lines;
}

const USAGE = 'Usage: node scripts/check-json-duplicate-keys.mjs [--root <package root>] [--quiet]';

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const argv = process.argv.slice(2);
  const known = new Set(['--root', '--quiet']);
  for (let index = 0; index < argv.length; index++) {
    if (!known.has(argv[index])) {
      console.error(`check:json-keys: unknown argument ${argv[index]}\n${USAGE}`);
      process.exit(2);
    }
    if (argv[index] === '--root') index++;
  }
  const option = name => (argv.indexOf(name) >= 0 ? argv[argv.indexOf(name) + 1] : undefined);
  const root = option('--root') ? path.resolve(option('--root')) : PACKAGE_ROOT;
  const files = jsonFiles(root);
  const findings = checkJsonDuplicateKeys(root, files);
  if (findings.length) {
    console.error(`check:json-keys: ${findings.length} finding${findings.length === 1 ? '' : 's'}:\n  ${findings.join('\n  ')}`);
    process.exit(1);
  }
  if (!argv.includes('--quiet')) console.log(`check:json-keys: PASS (${files.length} JSON files, no duplicate key)`);
}
