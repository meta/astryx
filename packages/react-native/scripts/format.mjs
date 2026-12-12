#!/usr/bin/env node
// Copyright (c) Meta Platforms, Inc. and affiliates.

// Formats a package's TypeScript and Markdown with the repository's Prettier settings (scripts/prettier.mjs).
//
//   node scripts/format.mjs [<package folder>…]            rewrites every file Prettier would change
//   node scripts/format.mjs --check [<package folder>…]    lists them and exits 1; exits 0 when every file is formatted
//
// The default folder is this package; another package of the repository passes its own folder.
//
// Before formatting, every `// @ts-expect-error` line gets a `// prettier-ignore` line above it (`protectExpectErrors`):
// TypeScript applies the directive to the next line only, and a wrapped statement would move the error off it. `--check`
// reports a file without one as not formatted.
//
// Not formatted: the CHANGELOG (its release tooling writes it), the vendored core copies (upstream/), build output (lib/)
// and installed packages.

import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

import {FORMATTED, formatSources} from './prettier.mjs';

const PACKAGE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SKIP_DIRS = new Set(['node_modules', 'upstream', 'lib', '.git']);
const SKIP_FILES = new Set(['CHANGELOG.md']);

/** The files under `root` this script formats, sorted. */
export function formattedFiles(root) {
  const out = [];
  const walk = dir => {
    for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
      if (entry.isDirectory()) {
        if (!SKIP_DIRS.has(entry.name)) walk(path.join(dir, entry.name));
      } else if (entry.isFile() && FORMATTED.test(entry.name) && !SKIP_FILES.has(entry.name)) {
        out.push(path.join(dir, entry.name));
      }
    }
  };
  walk(root);
  return out.sort();
}

/** `text` with a `// prettier-ignore` line before each `// @ts-expect-error` line that has none. */
export function protectExpectErrors(text) {
  const out = [];
  for (const line of text.split('\n')) {
    const match = /^(\s*)\/\/ @ts-expect-error\b/.exec(line);
    if (match && !/^\s*\/\/ prettier-ignore\s*$/.test(out.at(-1) ?? '')) out.push(`${match[1]}// prettier-ignore`);
    out.push(line);
  }
  return out.join('\n');
}

function main(argv) {
  const check = argv.includes('--check');
  const unknown = argv.filter(arg => arg.startsWith('-') && arg !== '--check');
  if (unknown.length) {
    console.error(`format: unknown argument(s) ${unknown.join(' ')}`);
    return 2;
  }
  const folders = argv.filter(arg => !arg.startsWith('-')).map(arg => path.resolve(arg));
  const missing = folders.filter(folder => !fs.existsSync(path.join(folder, 'package.json')));
  if (missing.length) {
    console.error(`format: not a package folder: ${missing.join(', ')}`);
    return 2;
  }
  const files = (folders.length ? folders : [PACKAGE_ROOT]).flatMap(root => formattedFiles(root));
  const texts = files.map(file => fs.readFileSync(file, 'utf8'));
  const formatted = formatSources(files.map((file, i) => ({file, text: /\.tsx?$/.test(file) ? protectExpectErrors(texts[i]) : texts[i]})));
  const changed = files.filter((file, i) => formatted[i] !== texts[i]);
  if (check) {
    for (const file of changed) console.log(path.relative(process.cwd(), file));
    console.log(`format: ${changed.length ? `${changed.length} of ${files.length} files are not formatted (run npm run format)` : `${files.length} files formatted`}`);
    return changed.length ? 1 : 0;
  }
  files.forEach((file, i) => {
    if (formatted[i] !== texts[i]) fs.writeFileSync(file, formatted[i]);
  });
  console.log(`format: rewrote ${changed.length} of ${files.length} files`);
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exit(main(process.argv.slice(2)));
