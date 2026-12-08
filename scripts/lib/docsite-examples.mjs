// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file The docsite pages and the examples each page shows.
 *
 * @input Component and hook docs (`src/**\/*.doc.mjs`) of the documented
 *   packages, template block descriptors under the CLI's blocks tree and each
 *   docsite integration's templates root, and the docsite's dependencies.
 * @output Each docsite page name with the examples its Examples section
 *   lists: live blocks that name the page in `exampleFor` or `alsoExampleFor`,
 *   and the doc's `kind: 'setup'` examples, which the page shows as code.
 * @position check-new-export-examples reads it to decide whether a new export
 *   has an example on the docsite. It mirrors the rules of
 *   apps/docsite/scripts/generate-data.mjs (`generateExampleRegistry`,
 *   `importsPackageMissingFromDocsite`, `isSetupExampleBlock`).
 */

import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

/** The docsite reads no component doc under these folders. */
const DOC_SKIP_DIRS = new Set(['utils', '__tests__', 'node_modules']);

/**
 * @param {string} dir
 * @param {(name: string) => boolean} matches
 * @param {Set<string>} [skipDirs]
 * @returns {string[]}
 */
function walk(dir, matches, skipDirs = new Set()) {
  /** @type {string[]} */
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!skipDirs.has(entry.name)) {
        out.push(...walk(full, matches, skipDirs));
      }
    } else if (matches(entry.name)) {
      out.push(full);
    }
  }
  return out.sort();
}

/** @param {unknown} value */
const pageName = value =>
  typeof value === 'string' ? value.replace(/^XDS/, '') : '';

/**
 * @typedef {object} DocsitePage
 * @property {string} name page name, the same as the export it documents
 * @property {string} file repo-relative doc file
 * @property {boolean} isHook
 * @property {string[]} setupLabels labels of its `kind: 'setup'` examples
 */

/**
 * The pages a package's docs give the docsite. A doc is one page; a doc with
 * sub-component entries gives one page per entry, and the doc's own page only
 * when it documents its own props. A name-only entry points to a sibling doc
 * and gives no page.
 * @param {string} repoRoot
 * @param {string} srcDir absolute package source directory
 * @returns {Promise<Map<string, DocsitePage>>}
 */
export async function readDocsitePages(repoRoot, srcDir) {
  /** @type {Map<string, DocsitePage>} */
  const pages = new Map();
  for (const file of walk(
    srcDir,
    name => name.endsWith('.doc.mjs'),
    DOC_SKIP_DIRS,
  )) {
    const rel = path.relative(repoRoot, file);
    const module = await import(pathToFileURL(file).href);
    const doc = module.docs ?? module.default;
    if (doc == null || typeof doc !== 'object' || 'type' in doc) continue;
    /** @param {Record<string, unknown>} entry @param {string} name */
    const add = (entry, name) => {
      if (!name) return;
      const examples = Array.isArray(entry.examples) ? entry.examples : [];
      pages.set(name, {
        name,
        file: rel,
        isHook: name.startsWith('use') || Array.isArray(entry.params),
        setupLabels: examples
          .filter(e => e?.kind === 'setup')
          .map(e => (typeof e.label === 'string' ? e.label : 'Setup')),
      });
    };
    const own = pageName(doc.name) || path.basename(file, '.doc.mjs');
    const subs = Array.isArray(doc.components) ? doc.components : [];
    if (subs.length === 0 || (Array.isArray(doc.props) && doc.props.length)) {
      add(doc, own);
    }
    for (const sub of subs) {
      if (sub == null || Object.keys(sub).length <= 1) continue;
      add(sub, pageName(sub.name));
    }
  }
  return pages;
}

/**
 * @typedef {object} ExampleBlock
 * @property {string} file repo-relative descriptor
 * @property {string} name
 * @property {string[]} targets the pages it is a live example for
 * @property {string | null} notRendered why the docsite shows no live
 *   preview of it, or null when it does
 */

/**
 * The template blocks under `roots` that name a page as their example target.
 * @param {string} repoRoot
 * @param {string[]} roots absolute template roots
 * @param {Set<string>} docsitePackages `@astryxdesign/*` packages the docsite
 *   installs
 * @returns {Promise<ExampleBlock[]>}
 */
export async function readExampleBlocks(repoRoot, roots, docsitePackages) {
  /** @type {ExampleBlock[]} */
  const blocks = [];
  for (const root of roots) {
    for (const file of walk(root, name => name.endsWith('.doc.mjs'))) {
      const module = await import(pathToFileURL(file).href);
      const doc = module.doc ?? module.default;
      if (doc == null || typeof doc !== 'object') continue;
      const targets = [
        ...(doc.isShowcase ? [] : [pageName(doc.exampleFor)]),
        ...(Array.isArray(doc.alsoExampleFor)
          ? doc.alsoExampleFor.map(pageName)
          : []),
      ].filter(Boolean);
      if (targets.length === 0) continue;
      const source = file.replace(/\.doc\.mjs$/, '.tsx');
      let notRendered = null;
      if (!fs.existsSync(source)) {
        notRendered = `it has no ${path.basename(source)}`;
      } else {
        const missing = [
          ...fs
            .readFileSync(source, 'utf8')
            .matchAll(/from\s+['"](@astryxdesign\/[^'"/]+)/g),
        ]
          .map(m => m[1])
          .find(pkg => !docsitePackages.has(pkg));
        if (missing) notRendered = `the docsite does not install ${missing}`;
      }
      blocks.push({
        file: path.relative(repoRoot, file),
        name: typeof doc.name === 'string' ? doc.name : path.basename(file),
        targets,
        notRendered,
      });
    }
  }
  return blocks;
}

/**
 * The examples a page's Examples section lists. A block whose name is a
 * setup example's label on that page shows as that code example, not live.
 * @param {DocsitePage} page
 * @param {ExampleBlock[]} blocks
 * @returns {{live: string[], setup: string[], hidden: string[]}} block files
 *   shown live, setup example labels, and blocks that name the page but do
 *   not render, each with the reason
 */
export function examplesForPage(page, blocks) {
  /** @type {string[]} */
  const live = [];
  /** @type {string[]} */
  const hidden = [];
  for (const block of blocks) {
    if (!block.targets.includes(page.name)) continue;
    if (page.setupLabels.includes(block.name)) continue;
    if (block.notRendered) hidden.push(`${block.file}: ${block.notRendered}`);
    else live.push(block.file);
  }
  return {live, setup: page.setupLabels, hidden};
}
