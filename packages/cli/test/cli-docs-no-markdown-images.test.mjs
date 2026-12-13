// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file The docs the CLI ships hold no Markdown image. A Markdown image is
 * text: a terminal or JSON read prints its syntax and a path the reader
 * cannot open, and no check stands behind its file or its alt. A picture is
 * an image block, or the image of a do or dont item.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import {pathToFileURL} from 'node:url';
import {describe, expect, it} from 'vitest';
import {BUILTIN_DOCS_DIR} from '../foundation/discovery/name-roots.mjs';

/** Markdown image syntax: `![alt](src)`. */
const MARKDOWN_IMAGE = /!\[[^\]]*\]\([^)]*\)/;

/**
 * Every doc file the CLI ships, translations and drafts included.
 * @param {string} dir
 * @returns {string[]}
 */
function docFiles(dir) {
  /** @type {string[]} */
  const files = [];
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...docFiles(full));
    else if (/\.doc(\.[a-z]+)*\.mjs$/.test(entry.name)) files.push(full);
  }
  return files.sort();
}

/**
 * Each text value in an exported doc that holds a Markdown image, with where
 * it is. A code block's code shows syntax as written, so it is not read.
 * @param {unknown} value
 * @param {string} at
 * @returns {string[]}
 */
function markdownImages(value, at) {
  if (typeof value === 'string') return MARKDOWN_IMAGE.test(value) ? [at] : [];
  if (Array.isArray(value)) {
    return value.flatMap((each, i) => markdownImages(each, `${at}[${i}]`));
  }
  if (value == null || typeof value !== 'object') return [];
  return Object.entries(value).flatMap(([key, each]) =>
    key === 'code' ? [] : markdownImages(each, `${at}.${key}`),
  );
}

/**
 * The Markdown images in the docs below `dir`.
 * @param {string} dir
 * @returns {Promise<string[]>}
 */
async function markdownImagesIn(dir) {
  /** @type {string[]} */
  const found = [];
  for (const file of docFiles(dir)) {
    const exports = await import(pathToFileURL(file).href);
    for (const [name, value] of Object.entries(exports)) {
      found.push(
        ...markdownImages(value, `${path.relative(dir, file)}#${name}`),
      );
    }
  }
  return found;
}

describe("the CLI's own docs", () => {
  it('hold no Markdown image', async () => {
    expect(await markdownImagesIn(BUILTIN_DOCS_DIR)).toEqual([]);
  }, 60_000);
});
