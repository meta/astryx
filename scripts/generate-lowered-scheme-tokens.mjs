// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file generate-lowered-scheme-tokens.mjs
 * @input Core's token defaults (tokens.stylex.ts and the data tokens) and
 *   every published first-party theme source
 * @output packages/core/src/theme/loweredSchemeCoreTokens.json: the
 *   scheme-dependent Core defaults that not every first-party theme names, each with
 *   the value a page inherits when a bundler lowers it and no scheme is set,
 *   and its value when that is not light-dark() of the same pair. Core's
 *   stylesheet build reads it.
 * @position Run with `pnpm generate:lowered-scheme-tokens`; `--check` fails
 *   when the file is stale (pnpm check runs it)
 */

import fs from 'node:fs';
import {createRequire} from 'node:module';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const THEME_DIR = path.join(ROOT, 'packages/core/src/theme');
const TOKENS = path.join(THEME_DIR, 'tokens.stylex.ts');
const DATA_TOKENS = path.join(THEME_DIR, 'domainTokens/dataTokens.ts');
const TOKEN_DEFAULTS = path.join(THEME_DIR, 'tokenDefaults.ts');
const THEMES = path.join(ROOT, 'packages/themes');
export const OUTPUT = path.join(THEME_DIR, 'loweredSchemeCoreTokens.json');

// Lightning CSS is a dependency of @astryxdesign/build.
const lightningcss = createRequire(
  path.join(ROOT, 'packages/build/package.json'),
)('lightningcss');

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
 * The token names every published first-party theme's source names as a key.
 * A theme that sets a token keeps it: Core's rule applies only where the
 * page inherits Core's own value. So Core lists a default unless every theme
 * sets it.
 */
export function namedByEveryTheme() {
  /** @type {Set<string> | null} */
  let every = null;
  for (const name of fs.readdirSync(THEMES).sort()) {
    const manifest = path.join(THEMES, name, 'package.json');
    const src = path.join(THEMES, name, 'src');
    if (!fs.existsSync(manifest) || !fs.existsSync(src)) continue;
    if (JSON.parse(fs.readFileSync(manifest, 'utf8')).private === true)
      continue;
    const names = new Set();
    for (const file of sourceFiles(src)) {
      for (const match of fs
        .readFileSync(file, 'utf8')
        .matchAll(/['"](--[\w-]+)['"]\s*:/g)) {
        names.add(match[1]);
      }
    }
    every = every ? new Set([...every].filter(n => names.has(n))) : names;
  }
  return every ?? new Set();
}

/**
 * Each default as Lightning CSS lowers it, with no switch defined: a
 * `var(--lightningcss-light, <a>)` reads `<a>`, a dark one reads its value,
 * and a Core reference reads that default the same way.
 * @param {[string, string][]} entries
 * @param {boolean} minify
 */
function unswitchedValues(entries, minify) {
  const code = `:root{${entries.map(([n, v]) => `${n}:${v};`).join('')}}`;
  const out = lightningcss
    .transform({
      filename: 'core.css',
      code: Buffer.from(code),
      minify,
      targets: {safari: 15 << 16},
    })
    .code.toString();
  const lowered = new Map(
    [...out.matchAll(/(--[\w-]+)\s*:\s*([^;{}]*?)\s*(?:;|\})/g)].map(m => [
      m[1],
      m[2].trim(),
    ]),
  );
  /** @param {string} name @param {Set<string>} seen */
  const resolve = (name, seen = new Set()) => {
    if (seen.has(name)) throw new Error(`${name} refers to itself`);
    seen.add(name);
    return lowered
      .get(name)
      .replace(/var\(--lightningcss-(?:light|dark),\s*([^()]*)\)/g, '$1')
      .replace(/var\((--[\w-]+)\)/g, (_, ref) => resolve(ref, new Set(seen)))
      .trim();
  };
  return resolve;
}

/**
 * The text colour each fill carries. Tooltip draws its text in the surface
 * colour on the inverted fill. When Core lists a fill, it lists its text
 * colour too, so a theme that sets neither never gets a dark fill with dark
 * text.
 */
const FILL_TEXT = new Map([
  ['--color-background-inverted', '--color-background-surface'],
]);

/** @returns {([string, string] | [string, string, string])[]} */
export function loweredSchemeCoreTokens() {
  const entries = coreDefaults();
  const dependent = schemeDependent(entries);
  const named = namedByEveryTheme();
  const values = new Map(entries);
  const plain = unswitchedValues(entries, false);
  const minified = unswitchedValues(entries, true);
  const fills = new Set(
    [...dependent].filter(name => !named.has(name) && FILL_TEXT.has(name)),
  );
  const texts = new Set([...fills].map(name => FILL_TEXT.get(name)));
  return entries
    .map(([name]) => name)
    .filter(
      name => dependent.has(name) && (!named.has(name) || texts.has(name)),
    )
    .map(name => {
      const inherited = plain(name);
      if (minified(name) !== inherited.replace(/ /g, '')) {
        throw new Error(
          `${name}: the minified value is not the plain one without spaces`,
        );
      }
      const value = values.get(name);
      return value === lightDarkOf(inherited)
        ? [name, inherited]
        : [name, inherited, value];
    });
}

/**
 * The `light-dark()` value an inherited pair comes from, in the form Core's
 * source writes it (upper-case hex).
 * @param {string} inherited
 */
export function lightDarkOf(inherited) {
  const [light, dark] = inherited.toUpperCase().split(' ');
  return `light-dark(${light}, ${dark})`;
}

/** @param {([string, string] | [string, string, string])[]} tokens */
export function renderLoweredSchemeCoreTokens(tokens) {
  const rows = tokens.map(
    row => `  [${row.map(value => JSON.stringify(value)).join(', ')}]`,
  );
  return `[\n${rows.join(',\n')}\n]\n`;
}

async function main() {
  // Written as Prettier formats it, so the format check and this check agree.
  const prettier = await import('prettier');
  const text = await prettier.format(
    renderLoweredSchemeCoreTokens(loweredSchemeCoreTokens()),
    {
      ...(await prettier.resolveConfig(OUTPUT)),
      filepath: OUTPUT,
    },
  );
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

if (fileURLToPath(import.meta.url) === process.argv[1]) await main();
