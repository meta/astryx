#!/usr/bin/env node
// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file New public components and hooks ship an example on the docsite.
 *
 * @input `--base <commit>`: the pull request's base. The working tree is the
 *   head. `--inventory`: no base; list every public component and hook that
 *   has no example on the docsite (`--json` for JSON).
 * @output With `--base`, a failure for each component or hook that Core's or
 *   Lab's entry point exports at the head but not at the base and that has no
 *   docsite page or no example on its page. Exit 1 when one fails.
 * @position CI runs it beside the knowledge schema check
 *   (`architecture:knowledge-contracts` INV34). It parses source only, so it
 *   needs no build.
 */

import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {readObjects} from './lib/git-objects.mjs';
import {readPublicExports} from './lib/public-exports.mjs';
import {
  examplesForPage,
  readDocsitePages,
  readExampleBlocks,
} from './lib/docsite-examples.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** The packages whose entry points this check reads. */
export const CHECKED_PACKAGES = ['packages/core', 'packages/lab'];

/** @param {string} root @param {string} packageDir */
function entryOf(root, packageDir) {
  const manifest = JSON.parse(
    fs.readFileSync(path.join(root, packageDir, 'package.json'), 'utf8'),
  );
  const dot = manifest.exports?.['.'];
  const source = typeof dot === 'object' ? dot?.source : null;
  return {
    name: manifest.name,
    entry: path.posix.join(packageDir, source ?? './src/index.ts'),
  };
}

/** @param {string} root */
function workingTreeReader(root) {
  return {
    /** @param {string} file */
    read(file) {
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
    .filter(file => /\.tsx?$/.test(file));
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
 * Every docsite page of the documented packages, and every example block.
 * @param {string} root
 */
async function readDocsite(root) {
  const docsite = JSON.parse(
    fs.readFileSync(path.join(root, 'apps/docsite/package.json'), 'utf8'),
  );
  const installed = new Set(
    Object.keys({...docsite.dependencies, ...docsite.devDependencies}).filter(
      name => name.startsWith('@astryxdesign/'),
    ),
  );
  const config = (
    await import(
      pathToFileURL(path.join(root, 'apps/docsite/astryx.config.mjs')).href
    )
  ).default;
  const packageDirs = ['packages/core'];
  const templateRoots = [
    path.join(root, 'packages/cli/assets/templates/blocks'),
  ];
  for (const dir of fs.readdirSync(path.join(root, 'packages'))) {
    const manifestPath = path.join(root, 'packages', dir, 'package.json');
    if (!fs.existsSync(manifestPath)) continue;
    const {name} = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    if (!config.integrations.includes(name)) continue;
    packageDirs.push(`packages/${dir}`);
    const integrationPath = path.join(
      root,
      'packages',
      dir,
      'astryx.integration.mjs',
    );
    if (!fs.existsSync(integrationPath)) continue;
    const integration = (await import(pathToFileURL(integrationPath).href))
      .default;
    if (typeof integration?.templates === 'string') {
      templateRoots.push(
        path.resolve(root, 'packages', dir, integration.templates),
      );
    }
  }
  /** @type {Map<string, Map<string, import('./lib/docsite-examples.mjs').DocsitePage>>} */
  const pagesByPackage = new Map();
  for (const dir of packageDirs) {
    pagesByPackage.set(
      dir,
      await readDocsitePages(root, path.join(root, dir, 'src')),
    );
  }
  const blocks = await readExampleBlocks(root, templateRoots, installed);
  return {pagesByPackage, blocks};
}

/**
 * @typedef {object} Gap
 * @property {string} pkg package name
 * @property {string} name
 * @property {'component' | 'hook'} kind
 * @property {string} problem what the docsite lacks, and how to add it
 */

/**
 * Why the docsite shows no example for an export, or null when it shows one.
 * Hook pages need a live block (INV28); a component page may instead show a
 * `kind: 'setup'` doc example as code.
 * @param {{name: string, kind: 'component' | 'hook'}} item
 * @param {string} packageDir
 * @param {Awaited<ReturnType<typeof readDocsite>>} docsite
 */
function exampleProblem(item, packageDir, docsite) {
  const page = docsite.pagesByPackage.get(packageDir)?.get(item.name);
  const blockHome =
    packageDir === 'packages/core'
      ? 'packages/cli/assets/templates/blocks/'
      : `${packageDir}/blocks/`;
  if (!page) {
    return (
      `no docsite page: add a \`${item.name}.doc.mjs\` (or an entry in its ` +
      `family's doc) under ${packageDir}/src/, and an example block for it`
    );
  }
  const {live, setup, hidden} = examplesForPage(page, docsite.blocks);
  if (live.length > 0) return null;
  if (item.kind === 'component' && setup.length > 0) return null;
  const why = hidden.length
    ? ` Blocks that do not render: ${hidden.join('; ')}.`
    : '';
  return (
    `its page (${page.file}) has no example: add a block under ${blockHome} ` +
    `with \`exampleFor: '${item.name}'\` (or list it in another block's ` +
    `\`alsoExampleFor\`), with its same-name .tsx.${why}`
  );
}

/**
 * The components and hooks the head exports that the base does not, with
 * no example on the docsite. An export under a new name for a declaration
 * the base already exported is not new.
 * @param {string} root
 * @param {string} base
 * @returns {Promise<Gap[]>}
 */
export async function findNewExportGaps(root, base) {
  const docsite = await readDocsite(root);
  /** @type {Gap[]} */
  const gaps = [];
  for (const packageDir of CHECKED_PACKAGES) {
    if (!fs.existsSync(path.join(root, packageDir, 'package.json'))) continue;
    const {name: pkg, entry} = entryOf(root, packageDir);
    const head = readPublicExports(workingTreeReader(root), entry);
    const before = readPublicExports(
      commitReader(root, base, packageDir),
      entry,
    );
    const baseNames = new Set(before.map(item => item.name));
    const baseDeclarations = new Set(
      before.map(item => `${item.file}#${item.local}`),
    );
    for (const item of head) {
      if (item.kind === 'value' || baseNames.has(item.name)) continue;
      if (baseDeclarations.has(`${item.file}#${item.local}`)) continue;
      const problem = exampleProblem(item, packageDir, docsite);
      if (problem) gaps.push({pkg, name: item.name, kind: item.kind, problem});
    }
  }
  return gaps;
}

/**
 * Every public component and hook with no example on the docsite.
 * @param {string} root
 * @returns {Promise<Gap[]>}
 */
export async function findAllExportGaps(root) {
  const docsite = await readDocsite(root);
  /** @type {Gap[]} */
  const gaps = [];
  for (const packageDir of CHECKED_PACKAGES) {
    if (!fs.existsSync(path.join(root, packageDir, 'package.json'))) continue;
    const {name: pkg, entry} = entryOf(root, packageDir);
    for (const item of readPublicExports(workingTreeReader(root), entry)) {
      if (item.kind === 'value') continue;
      const problem = exampleProblem(item, packageDir, docsite);
      if (problem) gaps.push({pkg, name: item.name, kind: item.kind, problem});
    }
  }
  return gaps;
}

/** @param {string[]} argv */
async function main(argv) {
  const baseAt = argv.indexOf('--base');
  if (argv.includes('--inventory')) {
    const gaps = await findAllExportGaps(ROOT);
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
  const gaps = await findNewExportGaps(ROOT, argv[baseAt + 1]);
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
