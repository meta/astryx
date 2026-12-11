#!/usr/bin/env node
// Copyright (c) Meta Platforms, Inc. and affiliates.

// Writes src/shell/plural-data/<name>.ts: one module per CLDR locale of `@formatjs/intl-pluralrules` (the version this
// package pins as a development dependency), each holding that locale's plural rules and registering them with the
// library's Intl.PluralRules (src/i18n/internal/pluralRulesLite.ts). The data is copied in, so the package needs no
// third-party package at run time: the data package is the generator's input only. Each locale-data file is evaluated
// with a stand-in `Intl.PluralRules.__addLocaleData` that keeps what it registers: the categories and plural ranges
// are written as data, and the rules function as its own source with typed parameters and without the locals it never
// reads (each is a pure read of the operand). The shell's generated pre-entry (`.astryx/entry.js`,
// platform/shell/entry.js) imports `@astryxdesign/react-native/shell/plural-data/<name>`, this package's own subpath,
// and src/i18n/pluralRules.ts loads `en` when it installs the class.
//
//   node scripts/generate-plural-data.mjs [--check]
//
// The data package is read where this package resolves it (its own node_modules); its version must be the one
// package.json pins. `--check` fails when a module is missing, extra or not the generated text.
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';
import {formatSources} from './prettier.mjs';
import {sameGenerated} from './same-code.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const PACKAGE_ROOT = path.resolve(HERE, '..');
export const DATA_PACKAGE = '@formatjs/intl-pluralrules';
/** The folder of the generated modules, relative to the package; its subpath is `./shell/plural-data/*`. */
export const OUT_DIR = 'src/shell/plural-data';
export const SUBPATH = './shell/plural-data/*';
/** A locale-data file name the modules are named after (`en`, `pt-PT`). */
export const NAME = /^[A-Za-z]+(?:-[A-Za-z0-9]+)*$/;

/** The data package's folder and version, as this package resolves it (else the repository toolchain's copy). */
export function dataPackage(packageRoot = PACKAGE_ROOT) {
  const froms = [path.join(packageRoot, 'package.json')];
  for (const from of froms) {
    try {
      const en = createRequire(from).resolve(`${DATA_PACKAGE}/locale-data/en.js`);
      const dir = path.dirname(path.dirname(en));
      return {dir, version: JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8')).version};
    } catch {
      // the next place
    }
  }
  throw new Error(`${DATA_PACKAGE} does not resolve from ${packageRoot}: install the package's development dependencies`);
}

/** The locale-data names (`<name>.js` files) of a data package folder, sorted. */
export function dataNames(dir) {
  return fs.readdirSync(path.join(dir, 'locale-data')).filter(file => file.endsWith('.js')).map(file => file.slice(0, -3)).filter(name => NAME.test(name)).sort();
}

/** What one locale-data file registers: `{data: {categories, fn, pluralRanges}, locale}`. */
export function readLocaleData(file) {
  const registered = [];
  const PluralRules = {__addLocaleData: record => registered.push(record)};
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), {Intl: {PluralRules}, globalThis: {}}, {filename: file});
  if (registered.length !== 1) throw new Error(`${file}: registered ${registered.length} locales, not 1`);
  const [record] = registered;
  if (typeof record.data?.fn !== 'function' || !record.data.categories || typeof record.locale !== 'string') throw new Error(`${file}: not a plural-rules record`);
  return record;
}

const RULES_SIGNATURE = /^function\s*\(num, isOrdinal, exponent = 0\)\s*\{/;
const LOCAL = /^\s*const (\w+) = [^;]*;\n/gm;

/**
 * The rules function's source as TypeScript: typed parameters, a typed first part of the split operand, braced `if`
 * statements, and without
 * each `const` local the body never reads (the data's preamble declares every operand CLDR defines; each is a pure read of
 * `num`, so dropping an unread one changes nothing).
 */
export function rulesSource(fn) {
  let source = fn.toString();
  if (!RULES_SIGNATURE.test(source)) throw new Error(`unexpected plural rules signature: ${source.slice(0, 80)}`);
  source = source.replace(RULES_SIGNATURE, 'function (num: number | string, isOrdinal?: boolean, exponent = 0): string {');
  // `split` always gives a first part; the fallback only tells the type checker so.
  source = source.replace(/^(\s*)const integerPart = parts\[0\];$/m, "$1const integerPart = parts[0] ?? '';");
  for (let changed = true; changed; ) {
    changed = false;
    for (const [line, name] of [...source.matchAll(LOCAL)]) {
      if (new RegExp(`\\b${name}\\b`).test(source.replace(line, ''))) continue;
      source = source.replace(line, '');
      changed = true;
    }
  }
  // Each `if (…) return …;` gets braces (the line form trips `curly`); a condition over several lines is refused.
  source = source.replace(/^(\s*)if \((.*)\)\n\s*return ([^;\n]*);$/gm, '$1if ($2) {\n$1  return $3;\n$1}');
  if (/\)\s*\n\s*return\b/.test(source)) throw new Error(`plural rules with a condition this generator does not brace: ${source.slice(0, 200)}`);
  // A kind with no rules (`if (isOrdinal) {}`) says so in its block: every value of it is `other`.
  source = source.replace(/\{\s*\}/g, "{\n// No rules of this kind: every value is 'other'.\n}");
  // The compact exponent is part of every locale's signature; a locale whose rules never read it names it unused.
  if (!/\bexponent\b/.test(source.slice(source.indexOf('{')))) source = source.replace('exponent = 0): string {', '_exponent = 0): string {');
  return source;
}

/** One module's text. */
export function moduleSource(name, version, record) {
  const {categories, fn, pluralRanges} = record.data;
  const rules = rulesSource(fn);
  return [
    '// Copyright (c) Meta Platforms, Inc. and affiliates.',
    '',
    `// Generated by scripts/generate-plural-data.mjs from ${DATA_PACKAGE} ${version}; do not edit. The CLDR plural rules`,
    `// for \`${name}\` (CLDR data, Unicode License; compiled by ${DATA_PACKAGE}, MIT License). The shell's pre-entry`,
    "// (.astryx/entry.js) imports this module through this package's own subpath; it registers the rules with the library's",
    "// Intl.PluralRules once that is installed, and otherwise leaves them in the buffer the install drains.",
    '',
    'const locale = {',
    '  data: {',
    `    categories: ${JSON.stringify(categories)},`,
    `    fn: ${rules},`,
    `    pluralRanges: ${JSON.stringify(pluralRanges ?? {cardinal: {}, ordinal: {}})},`,
    '  },',
    `  locale: ${JSON.stringify(record.locale)},`,
    '};',
    '',
    'const plurals = (',
    '  globalThis as {Intl?: {PluralRules?: {__addLocaleData?: (record: typeof locale) => void}}}',
    ').Intl?.PluralRules;',
    "if (typeof plurals?.__addLocaleData === 'function') {",
    '  plurals.__addLocaleData(locale);',
    '} else {',
    '  const scope = globalThis as {__FORMATJS_PLURALRULES_DATA__?: unknown[]};',
    '  scope.__FORMATJS_PLURALRULES_DATA__ = scope.__FORMATJS_PLURALRULES_DATA__ || [];',
    '  scope.__FORMATJS_PLURALRULES_DATA__.push(locale);',
    '}',
    '',
    'export {};',
    '',
  ].join('\n');
}

/** `Map<file name, text>` for every locale the data package has. */
export function expectedModules({dir, version}) {
  return new Map(dataNames(dir).map(name => [`${name}.ts`, moduleSource(name, version, readLocaleData(path.join(dir, 'locale-data', `${name}.js`)))]));
}

function main(argv) {
  const check = argv.includes('--check');
  const wanted = JSON.parse(fs.readFileSync(path.join(PACKAGE_ROOT, 'package.json'), 'utf8')).devDependencies?.[DATA_PACKAGE];
  const data = dataPackage();
  if (data.version !== wanted) throw new Error(`${DATA_PACKAGE} resolves at ${data.version} (${data.dir}) but package.json pins ${wanted} (devDependencies): reinstall the toolchain`);
  // The modules as the repository's Prettier formats them (one batch), compared and written byte for byte.
  const out = path.join(PACKAGE_ROOT, OUT_DIR);
  const modules = [...expectedModules(data)];
  const formatted = formatSources(modules.map(([file, text]) => ({file: path.join(out, file), text})));
  const expected = new Map(modules.map(([file], index) => [file, formatted[index]]));
  const present = fs.existsSync(out) ? fs.readdirSync(out).filter(file => file.endsWith('.ts')) : [];
  const problems = [];
  for (const [file, content] of expected) {
    const full = path.join(out, file);
    if (!fs.existsSync(full)) problems.push(`missing ${OUT_DIR}/${file}`);
    else if (!sameGenerated(full, fs.readFileSync(full, 'utf8'), content)) problems.push(`stale ${OUT_DIR}/${file}`);
  }
  for (const file of present) if (!expected.has(file)) problems.push(`extra ${OUT_DIR}/${file} (no ${DATA_PACKAGE} ${data.version} locale-data/${file.slice(0, -3)}.js)`);
  if (check) {
    if (problems.length) {
      console.error(`generate-plural-data: ${problems.length} problem(s); run node scripts/generate-plural-data.mjs\n  ${problems.slice(0, 20).join('\n  ')}`);
      return 1;
    }
    console.log(`generate-plural-data: ${expected.size} modules match ${DATA_PACKAGE} ${data.version}`);
    return 0;
  }
  fs.mkdirSync(out, {recursive: true});
  // A module this script wrote for a locale the data package no longer has is removed (by its exact path, and only when
  // its text says this script generated it).
  for (const file of present) {
    const full = path.join(out, file);
    if (!expected.has(file) && fs.readFileSync(full, 'utf8').includes('Generated by scripts/generate-plural-data.mjs')) fs.rmSync(full);
  }
  for (const [file, content] of expected) fs.writeFileSync(path.join(out, file), content);
  console.log(`generate-plural-data: ${expected.size} modules written to ${OUT_DIR} (${DATA_PACKAGE} ${data.version})`);
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = main(process.argv.slice(2));
