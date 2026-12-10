// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file docs-images.mjs
 * Build-time checks and sizes for the pictures the CLI's docs show: image
 * blocks and the images of do/don't items. Each file lives below
 * `public/docs-images/`; a doc names it there and carries no size, so the
 * build reads the size from the file and fails on a file the page cannot show
 * as a still picture of a known size.
 *
 * @input The docsite's `public` directory, and every image the docs pages
 *   hold, each with the site paths the CLI's `{images: true}` read gives.
 * @output The CSS size of each file (`@2x` files at half their pixel size),
 *   keyed by site path, or an error that names every problem.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import {fileURLToPath} from 'node:url';
import {RETINA_IMAGE_RE, imageSize} from './blog-images.mjs';

/** The repository's root ignore file. */
const REPO_GITIGNORE = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../../../.gitignore',
);

/**
 * The file names the repository's ignore file names exactly (a line with no
 * slash and no wildcard), such as the `.DS_Store` and `Thumbs.db` an
 * operating system writes into a folder someone opens. Nobody authors such a
 * file, so the orphan check passes over it; every other file, dotfiles
 * included, is checked. No ignore file means no names.
 * @param {string} [gitignore]
 * @returns {Set<string>}
 */
export function ignoredFileNames(gitignore = REPO_GITIGNORE) {
  if (!fs.existsSync(gitignore)) return new Set();
  return new Set(
    fs
      .readFileSync(gitignore, 'utf8')
      .split(/\r?\n/)
      .map(line => line.trim())
      .filter(line => line !== '' && !/[#!/*?[\]\\]/.test(line)),
  );
}

/** Where the docs' image files live, below `public`, and their site prefix. */
export const DOCS_IMAGES_DIR = 'docs-images';

/**
 * Whether an image file is animated: an APNG (an `acTL` chunk before the
 * first `IDAT`) or an animated WebP (the VP8X animation flag, or an `ANIM` or
 * `ANMF` chunk). Both formats are read chunk by chunk, so the same four
 * letters inside a chunk's data, such as EXIF text, do not count. JPEG has no
 * animation.
 * @param {Buffer} bytes
 * @returns {boolean}
 */
export function isAnimated(bytes) {
  if (bytes.length > 8 && bytes.toString('latin1', 1, 4) === 'PNG') {
    let offset = 8;
    while (offset + 8 <= bytes.length) {
      const length = bytes.readUInt32BE(offset);
      const type = bytes.toString('latin1', offset + 4, offset + 8);
      if (type === 'acTL') return true;
      if (type === 'IDAT' || type === 'IEND') return false;
      offset += 12 + length;
    }
    return false;
  }
  if (
    bytes.length >= 12 &&
    bytes.toString('latin1', 0, 4) === 'RIFF' &&
    bytes.toString('latin1', 8, 12) === 'WEBP'
  ) {
    // A RIFF chunk is a four-letter type, a little-endian data size, the
    // data, and one pad byte when the size is odd.
    let offset = 12;
    while (offset + 8 <= bytes.length) {
      const type = bytes.toString('latin1', offset, offset + 4);
      const size = bytes.readUInt32LE(offset + 4);
      if (type === 'ANIM' || type === 'ANMF') return true;
      if (
        type === 'VP8X' &&
        offset + 8 < bytes.length &&
        (bytes[offset + 8] & 0x02) !== 0
      ) {
        return true;
      }
      offset += 8 + size + (size % 2);
    }
    return false;
  }
  return false;
}

/**
 * @typedef {object} DocImageUse
 * @property {string} src a site path, `/docs-images/...`
 * @property {string} [darkSrc] a site path
 * @property {string} where the page and section that show it, for messages
 */

/**
 * Check every file the docs' images name, and give each one's CSS size.
 * Throws one error listing every problem: a missing or unreadable file, an
 * animated one, an `@2x` file with an odd dimension, a dark file whose
 * density or pixel size differs from its light one, and a file in the folder
 * that no image names, dotfiles included (only names the repository ignores
 * are passed over).
 * @param {string} publicDir the docsite's `public` directory
 * @param {DocImageUse[]} uses
 * @param {Set<string>} [ignored] file names the orphan check passes over
 * @returns {Record<string, {width: number, height: number}>} CSS size by site path
 */
export function collectDocImages(
  publicDir,
  uses,
  ignored = ignoredFileNames(),
) {
  /** @type {string[]} */
  const problems = [];
  /** @type {Record<string, {width: number, height: number}>} */
  const sizes = {};
  /** @type {Map<string, {width: number, height: number} | null>} */
  const pixels = new Map();
  const root = path.join(publicDir, DOCS_IMAGES_DIR);

  /**
   * @param {string} site
   * @param {string} where
   */
  const read = (site, where) => {
    if (pixels.has(site)) return pixels.get(site) ?? null;
    const file = path.join(publicDir, ...site.split('/').filter(Boolean));
    /** @type {{width: number, height: number} | null} */
    let size = null;
    if (!site.startsWith(`/${DOCS_IMAGES_DIR}/`) || !fs.existsSync(file)) {
      problems.push(
        `${where}: ${site} names no file in public/${DOCS_IMAGES_DIR}/`,
      );
    } else {
      const bytes = fs.readFileSync(file);
      size = imageSize(bytes);
      if (size == null) {
        problems.push(
          `${where}: ${site}: cannot read its pixel size; use a still PNG, JPEG, or WebP`,
        );
      } else if (isAnimated(bytes)) {
        problems.push(
          `${where}: ${site} is animated; a docs image is a still picture`,
        );
        size = null;
      } else if (
        RETINA_IMAGE_RE.test(site) &&
        (size.width % 2 !== 0 || size.height % 2 !== 0)
      ) {
        problems.push(
          `${where}: ${site} is ${size.width}×${size.height}; an @2x file has even pixel dimensions`,
        );
        size = null;
      }
    }
    pixels.set(site, size);
    if (size) {
      const density = RETINA_IMAGE_RE.test(site) ? 2 : 1;
      sizes[site] = {
        width: size.width / density,
        height: size.height / density,
      };
    }
    return size;
  };

  for (const use of uses) {
    const light = read(use.src, use.where);
    if (use.darkSrc == null) continue;
    const dark = read(use.darkSrc, use.where);
    if (RETINA_IMAGE_RE.test(use.src) !== RETINA_IMAGE_RE.test(use.darkSrc)) {
      problems.push(
        `${use.where}: ${use.src} and ${use.darkSrc} differ in density; both or neither end in @2x`,
      );
    } else if (
      light &&
      dark &&
      (light.width !== dark.width || light.height !== dark.height)
    ) {
      problems.push(
        `${use.where}: ${use.darkSrc} is ${dark.width}×${dark.height} but ${use.src} is ${light.width}×${light.height}; a dark file matches its light one`,
      );
    }
  }

  const named = new Set(
    uses.flatMap(use => (use.darkSrc ? [use.src, use.darkSrc] : [use.src])),
  );
  /** @param {string} dir */
  const walk = dir => {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
        continue;
      }
      if (ignored.has(entry.name)) continue;
      const site =
        '/' + path.relative(publicDir, full).split(path.sep).join('/');
      if (!named.has(site)) {
        problems.push(
          `${site}: no docs image names this file; remove it or name it`,
        );
      }
    }
  };
  walk(root);

  if (problems.length > 0) {
    throw new Error(`docs images:\n${problems.map(p => `  ${p}`).join('\n')}`);
  }
  return Object.fromEntries(
    Object.entries(sizes).sort(([a], [b]) => a.localeCompare(b)),
  );
}

/**
 * Every image the docs pages hold, from their sections as the CLI's
 * `{images: true}` read gives them.
 * @param {Array<{topic: string, sections: Array<{title: string, content?: any[]}>}>} pages
 * @returns {DocImageUse[]}
 */
export function docImageUses(pages) {
  /** @type {DocImageUse[]} */
  const uses = [];
  for (const page of pages) {
    for (const section of page.sections ?? []) {
      const where = `/docs/${page.topic} › ${section.title}`;
      for (const block of section.content ?? []) {
        if (block?.type === 'image') {
          uses.push({src: block.src, darkSrc: block.darkSrc, where});
        }
        if (block?.type === 'list') {
          for (const item of block.items ?? []) {
            if (item && typeof item === 'object' && item.image) {
              uses.push({
                src: item.image.src,
                darkSrc: item.image.darkSrc,
                where,
              });
            }
          }
        }
      }
    }
  }
  return uses;
}
