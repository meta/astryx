// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file generate-lowered-scheme-tokens.mjs
 * @input Core's token defaults (tokens.stylex.ts and the data tokens), the
 *   roles a theme build repeats, and every published first-party theme source
 * @output packages/core/src/theme/loweredSchemeCoreTokens.json: the
 *   scheme-dependent Core defaults that no first-party theme names. Core's
 *   stylesheet declares them again on a lowered page with no color scheme.
 * @position Run with `pnpm generate:lowered-scheme-tokens`; `--check` fails
 *   when the file is stale (pnpm check runs it)
 */

import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const THEME_DIR = path.join(ROOT, 'packages/core/src/theme');
const TOKENS = path.join(THEME_DIR, 'tokens.stylex.ts');
const DATA_TOKENS = path.join(THEME_DIR, 'domainTokens/dataTokens.ts');
const TOKEN_DEFAULTS = path.join(THEME_DIR, 'tokenDefaults.ts');
const THEMES = path.join(ROOT, 'packages/themes');
const STATUS_ROLES = path.join(THEME_DIR, 'statusRoleDefaults.ts');
export const OUTPUT = path.join(THEME_DIR, 'loweredSchemeCoreTokens.json');

/**
 * The entries of `const <name> = { ... } as const` in `source`, in order.
 * @param {string} source
 * @param {string} name
 * @returns {[string, string][]}
 */
function defaultsBlock(source, name) {
  const match = source.match(
    new RegExp(`const ${name}\\s*=\\s*\\{([\\s\\S]*?)\\}\\s*as const`),
  );
  if (!match) throw new Error(`No ${name} block found`);
  return [...match[1].matchAll(/'(--[^']+)'\s*:\s*'([^']*)'/g)].map(m => [
    m[1],
    m[2],
  ]);
}

/**
 * Core's page defaults, in tokenDefaults.ts order: every group it spreads
 * from tokens.stylex.ts, then the data tokens. The syntax tokens are left
 * out: Core's stylesheet does not declare them on the page.
 * @returns {[string, string][]}
 */
export function coreDefaults() {
  const order = fs.readFileSync(TOKEN_DEFAULTS, 'utf8');
  const tokens = fs.readFileSync(TOKENS, 'utf8');
  const groups = [...order.matchAll(/\.\.\.(\w+Defaults),/g)]
    .map(match => match[1])
    .filter(name => name !== 'domainTokenDefaults');
  return [
    ...groups.flatMap(name => defaultsBlock(tokens, name)),
    ...defaultsBlock(fs.readFileSync(DATA_TOKENS, 'utf8'), 'dataTokenDefaults'),
  ];
}

/** @param {string} value */
const normalize = value => value.trim().replace(/\s+/g, ' ').toLowerCase();

/** @param {string} value */
function variesByScheme(value) {
  for (const match of value.matchAll(/light-dark\(/g)) {
    let depth = 1;
    let index = match.index + match[0].length;
    const start = index;
    let comma = -1;
    while (depth > 0 && index < value.length) {
      const char = value[index];
      if (char === '(') depth += 1;
      else if (char === ')') depth -= 1;
      else if (char === ',' && depth === 1) comma = index;
      index += 1;
    }
    if (
      comma !== -1 &&
      normalize(value.slice(start, comma)) !==
        normalize(value.slice(comma + 1, index - 1))
    ) {
      return true;
    }
  }
  return false;
}

/**
 * The names whose value varies by scheme, directly or through a reference.
 * @param {[string, string][]} entries
 */
export function schemeDependent(entries) {
  const dependent = new Set(
    entries.filter(([, value]) => variesByScheme(value)).map(([name]) => name),
  );
  let changed = true;
  while (changed) {
    changed = false;
    for (const [name, value] of entries) {
      if (
        !dependent.has(name) &&
        [...value.matchAll(/var\((--[\w-]+)/g)].some(m => dependent.has(m[1]))
      ) {
        dependent.add(name);
        changed = true;
      }
    }
  }
  return dependent;
}

/** @param {string} dir */
function sourceFiles(dir) {
  return fs.readdirSync(dir, {withFileTypes: true}).flatMap(entry => {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(file);
    return /\.tsx?$/.test(entry.name) && !/\.test\./.test(entry.name)
      ? [file]
      : [];
  });
}

/**
 * Every token name a published first-party theme's source names as a key.
 * It reads more than the theme declares, which only drops a token from
 * Core's list.
 */
export function themeTokenNames() {
  const names = new Set();
  for (const name of fs.readdirSync(THEMES)) {
    const manifest = path.join(THEMES, name, 'package.json');
    if (!fs.existsSync(manifest)) continue;
    if (JSON.parse(fs.readFileSync(manifest, 'utf8')).private === true)
      continue;
    const src = path.join(THEMES, name, 'src');
    if (!fs.existsSync(src)) continue;
    for (const file of sourceFiles(src)) {
      for (const match of fs
        .readFileSync(file, 'utf8')
        .matchAll(/['"](--[\w-]+)['"]\s*:/g)) {
        names.add(match[1]);
      }
    }
  }
  return names;
}

/**
 * The roles a theme build repeats at a theme root when the theme authors
 * their source (statusRoleDefaults.ts), so a built theme can declare them
 * without naming them.
 */
export function repeatedRoleNames() {
  const source = fs.readFileSync(STATUS_ROLES, 'utf8');
  const block = source.match(
    /SCOPED_REFERENCE_DEFAULTS[\s\S]*?=\s*\[([\s\S]*?)\n\];/,
  );
  if (!block) throw new Error('No SCOPED_REFERENCE_DEFAULTS block found');
  return new Set([...block[1].matchAll(/\['(--[\w-]+)'/g)].map(m => m[1]));
}

export function loweredSchemeCoreTokens() {
  const entries = coreDefaults();
  const dependent = schemeDependent(entries);
  const named = new Set([...themeTokenNames(), ...repeatedRoleNames()]);
  return entries
    .map(([name]) => name)
    .filter(name => dependent.has(name) && !named.has(name));
}

function main() {
  const text = `${JSON.stringify(loweredSchemeCoreTokens(), null, 2)}\n`;
  if (process.argv.includes('--check')) {
    const current = fs.existsSync(OUTPUT)
      ? fs.readFileSync(OUTPUT, 'utf8')
      : '';
    if (current !== text) {
      console.error(
        `${path.relative(ROOT, OUTPUT)} is stale. Run pnpm generate:lowered-scheme-tokens.`,
      );
      process.exit(1);
    }
    console.log('The lowered-scheme Core token list is in sync.');
    return;
  }
  fs.writeFileSync(OUTPUT, text);
  console.log(`Wrote ${path.relative(ROOT, OUTPUT)}.`);
}

if (fileURLToPath(import.meta.url) === process.argv[1]) main();
