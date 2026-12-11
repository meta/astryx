#!/usr/bin/env node
// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file New public components and hooks ship an example on the docsite.
 *
 * @input `--base <commit>`: the pull request's base; the working tree is the
 *   head. `--index <file>`: the docsite's example index, which
 *   apps/docsite/scripts/generate-data.mjs writes. `--inventory` instead of
 *   `--base` lists every public component and hook with no example (`--json`
 *   for JSON).
 * @output With `--base`, a failure for each component or hook that Core's
 *   entry points (each `exports` entry whose target names a `.ts` or
 *   `.tsx` source, except `./internal/*` and wildcard entries) export at the
 *   head but not at the base and that has no
 *   docsite page or no example on its page. Exit 1 when one fails. It reads
 *   the package's TypeScript modules at the base and the head alike; a name
 *   from a JavaScript module is outside the check and falls to review.
 * @position CI runs it after the docsite generator
 *   (`architecture:knowledge-contracts` INV34). The docsite's own index
 *   decides what a page shows, so the check and the docsite cannot disagree.
 */

import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {readObjects} from './lib/git-objects.mjs';
import {readPublicExports} from './lib/public-exports.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** The packages whose entry points this check reads. Lab's are exempt. */
export const CHECKED_PACKAGES = ['packages/core'];

/**
 * The package's name and the source file of each entry point in its
 * `exports`, except `./internal/*` and wildcard entries.
 * @param {string | null | undefined} manifestText package.json text
 * @param {string} packageDir
 * @returns {{name: string, entries: string[]} | null}
 */
export function entriesOf(manifestText, packageDir) {
  if (!manifestText) return null;
  const manifest = JSON.parse(manifestText);
  const entries = Object.entries(manifest.exports ?? {})
    .filter(([key]) => !key.startsWith('./internal/') && !key.includes('*'))
    .map(([, target]) =>
      target && typeof target === 'object' ? target.source : null,
    )
    .filter(source => typeof source === 'string' && /\.tsx?$/.test(source))
    .map(source => path.posix.join(packageDir, source));
  return {name: manifest.name, entries};
}

/**
 * Reads the package's source files in the working tree. It reads the files
 * the commit reader reads, the package's `.ts` and `.tsx` files and its
 * package.json, so the base and the head are read alike.
 * @param {string} root
 * @param {string} packageDir
 */
function workingTreeReader(root, packageDir) {
  return {
    /** @param {string} file */
    read(file) {
      const inPackage = file.startsWith(`${packageDir}/`);
      if (
        !inPackage ||
        !(/\.tsx?$/.test(file) || file === `${packageDir}/package.json`)
      ) {
        return null;
      }
      try {
        return fs.readFileSync(path.join(root, file), 'utf8');
      } catch {
        return null;
      }
    },
  };
}

/**
 * Reads the package's source files at `commit` in one git process.
 * @param {string} root
 * @param {string} commit
 * @param {string} packageDir
 */
function commitReader(root, commit, packageDir) {
  const files = execFileSync(
    'git',
    ['-C', root, 'ls-tree', '-r', '--name-only', commit, '--', packageDir],
    {encoding: 'utf8', maxBuffer: 256 * 1024 * 1024},
  )
    .split('\n')
    .filter(
      file => /\.tsx?$/.test(file) || file === `${packageDir}/package.json`,
    );
  const objects = readObjects(
    root,
    files.map(file => `${commit}:${file}`),
  );
  return {
    /** @param {string} file */
    read(file) {
      return objects.get(`${commit}:${file}`)?.toString('utf8') ?? null;
    },
  };
}

/**
 * @typedef {object} PageExamples
 * @property {boolean} isHook
 * @property {number} live live examples the page shows
 * @property {number} setup `kind: 'setup'` examples the page shows as code
 */

/**
 * @typedef {Record<string, Record<string, PageExamples>>} ExampleIndex
 *   pages by package name, then by page name
 */

/** @param {string} file @returns {ExampleIndex} */
export function readExampleIndex(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8')).packages;
}

/**
 * @typedef {object} Gap
 * @property {string} pkg package name
 * @property {string} name
 * @property {'component' | 'hook'} kind
 * @property {string} problem what the docsite lacks, and how to add it
 */

/**
 * The `<name>.doc.mjs` file under `dir`, or null.
 * @param {string} dir
 * @param {string} name
 * @returns {string | null}
 */
function findDocFile(dir, name) {
  if (!fs.existsSync(dir)) return null;
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory() && entry.name !== 'node_modules') {
      const found = findDocFile(full, name);
      if (found) return found;
    } else if (entry.name === `${name}.doc.mjs`) {
      return full;
    }
  }
  return null;
}

/**
 * Why the docsite shows no example for an export, or null when it shows one.
 * Hook pages need a live example (INV28); a component page may instead show a
 * `kind: 'setup'` doc example as code.
 * @param {{name: string, kind: 'component' | 'hook'}} item
 * @param {string} pkg package name
 * @param {string} packageDir
 * @param {ExampleIndex} index
 * @param {string} root
 */
function exampleProblem(item, pkg, packageDir, index, root) {
  const page = index[pkg]?.[item.name];
  const docFile = page
    ? null
    : findDocFile(path.join(root, packageDir, 'src'), item.name);
  const blockHome = 'packages/cli/assets/templates/blocks/';
  if (!page && docFile) {
    return (
      `no docsite page: the docsite reads a doc's \`export const docs\`, and ` +
      `${path.relative(root, docFile)} has none (or names another component)`
    );
  }
  if (!page) {
    return (
      `no docsite page: add a \`${item.name}.doc.mjs\` (or an entry in its ` +
      `family's doc) under ${packageDir}/src/, and an example block for it`
    );
  }
  if (page.live > 0) return null;
  if (item.kind === 'component' && page.setup > 0) return null;
  return (
    `its docsite page has no example: add a block under ${blockHome} with ` +
    `\`exampleFor: '${item.name}'\` (or list it in another block's ` +
    `\`alsoExampleFor\`) that imports only packages the docsite installs`
  );
}

/**
 * The components and hooks the head exports that the base does not, with
 * no example on the docsite. An export under a new name for a declaration
 * the base already exported is not new.
 * @param {string} root
 * @param {string} base
 * @param {ExampleIndex} index
 * @returns {Gap[]}
 */
export function findNewExportGaps(root, base, index) {
  /** @type {Gap[]} */
  const gaps = [];
  for (const packageDir of CHECKED_PACKAGES) {
    const headReader = workingTreeReader(root, packageDir);
    const headPackage = entriesOf(
      headReader.read(`${packageDir}/package.json`),
      packageDir,
    );
    if (!headPackage) continue;
    const pkg = headPackage.name;
    const head = readPublicExports(headReader, headPackage.entries);
    const baseReader = commitReader(root, base, packageDir);
    const basePackage = entriesOf(
      baseReader.read(`${packageDir}/package.json`),
      packageDir,
    );
    const before = basePackage
      ? readPublicExports(baseReader, basePackage.entries)
      : [];
    const baseNames = new Set(before.map(item => item.name));
    const baseDeclarations = new Set(
      before.map(item => `${item.file}#${item.local}`),
    );
    for (const item of head) {
      if (item.kind === 'value' || baseNames.has(item.name)) continue;
      if (baseDeclarations.has(`${item.file}#${item.local}`)) continue;
      const problem = exampleProblem(item, pkg, packageDir, index, root);
      if (problem) gaps.push({pkg, name: item.name, kind: item.kind, problem});
    }
  }
  return gaps;
}

/**
 * Every public component and hook with no example on the docsite.
 * @param {string} root
 * @param {ExampleIndex} index
 * @returns {Gap[]}
 */
export function findAllExportGaps(root, index) {
  /** @type {Gap[]} */
  const gaps = [];
  for (const packageDir of CHECKED_PACKAGES) {
    const reader = workingTreeReader(root, packageDir);
    const found = entriesOf(
      reader.read(`${packageDir}/package.json`),
      packageDir,
    );
    if (!found) continue;
    const pkg = found.name;
    for (const item of readPublicExports(reader, found.entries)) {
      if (item.kind === 'value') continue;
      const problem = exampleProblem(item, pkg, packageDir, index, root);
      if (problem) gaps.push({pkg, name: item.name, kind: item.kind, problem});
    }
  }
  return gaps;
}

/** @param {string[]} argv */
async function main(argv) {
  const baseAt = argv.indexOf('--base');
  const indexAt = argv.indexOf('--index');
  if (indexAt === -1 || !argv[indexAt + 1]) {
    process.stderr.write(
      'Pass --index <docsite-example-index.json>; ' +
        'node apps/docsite/scripts/generate-data.mjs --example-index-only writes it.\n',
    );
    return 2;
  }
  const index = readExampleIndex(path.resolve(argv[indexAt + 1]));
  if (argv.includes('--inventory')) {
    const gaps = findAllExportGaps(ROOT, index);
    if (argv.includes('--json')) {
      process.stdout.write(`${JSON.stringify(gaps, null, 2)}\n`);
    } else {
      for (const gap of gaps) {
        process.stdout.write(
          `${gap.pkg} ${gap.kind} ${gap.name}: ${gap.problem}\n`,
        );
      }
      process.stdout.write(
        `${gaps.length} public components and hooks have no docsite example.\n`,
      );
    }
    return 0;
  }
  if (baseAt === -1 || !argv[baseAt + 1]) {
    process.stderr.write('Pass --base <commit>, or --inventory.\n');
    return 2;
  }
  const gaps = findNewExportGaps(ROOT, argv[baseAt + 1], index);
  if (gaps.length === 0) {
    process.stdout.write(
      'Each new public component and hook has a docsite example.\n',
    );
    return 0;
  }
  process.stdout.write(
    'A new public component or hook needs an example on the docsite ' +
      '(architecture:knowledge-contracts INV34):\n',
  );
  for (const gap of gaps) {
    process.stdout.write(
      `- ${gap.pkg} ${gap.kind} \`${gap.name}\`: ${gap.problem}\n`,
    );
  }
  return 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.exitCode = await main(process.argv.slice(2));
}
