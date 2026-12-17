// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file The official package list as the CLI reads it (spec:AST-051 FR11).
 * @input The list file `prepack` writes, or the repository the CLI sits in
 * @output `readOfficialList`: the parsed list
 * @position The one reader of the list for `discover`, the release notices
 *   and the note `experimental export` writes.
 *   A published CLI reads the file it was packed with. A checkout has no such
 *   file, so it asks the generator (scripts/generate-official-packages.mjs)
 *   for the list, once per process: a new package needs no edit here.
 */

import {execFileSync} from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {fileURLToPath} from 'node:url';

// Found from this file, not from fs/paths.mjs: the release notices read the
// list, and paths.mjs and the notices load each other.
const CLI_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  '..',
);

/** The list `prepack` writes into the published CLI. */
export const OFFICIAL_LIST_FILE = path.join(
  CLI_DIR,
  'assets',
  'discover',
  'official-packages.json',
);

/** The generator. A checkout has it; a published CLI does not. */
const GENERATOR = path.join(
  CLI_DIR,
  'scripts',
  'generate-official-packages.mjs',
);

/** @type {Map<string, unknown>} */
const derived = new Map();

/**
 * The official list, parsed. A `file` other than the CLI's own is read as it
 * is. For the CLI's own list, a checkout derives it from the repository
 * (`root`, else the checkout), and a published CLI reads the file it was
 * packed with. Throws when the list cannot be read or derived.
 * @param {{file?: string, root?: string}} [options]
 * @returns {any}
 */
export function readOfficialList({file = OFFICIAL_LIST_FILE, root} = {}) {
  if (file !== OFFICIAL_LIST_FILE || !fs.existsSync(GENERATOR)) {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  }
  const key = root ?? '';
  if (!derived.has(key)) {
    let text;
    try {
      text = execFileSync(
        process.execPath,
        [GENERATOR, '--print', ...(root == null ? [] : ['--root', root])],
        {encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: 'pipe'},
      );
    } catch (error) {
      const why = String(
        /** @type {{stderr?: unknown}} */ (error).stderr ?? error,
      ).trim();
      throw new Error(
        `the official list could not be derived from the repository${why ? `: ${why}` : ''}`,
        {cause: error},
      );
    }
    derived.set(key, JSON.parse(text));
  }
  return derived.get(key);
}

/**
 * The official packages this CLI carries a list of, which `discover` reads,
 * each with whether Astryx releases it with Core. Empty when the CLI carries
 * no readable list.
 * @returns {Array<{name: string, withCore: boolean}>}
 */
export function officialPackages() {
  /** @type {any} */
  let list;
  try {
    list = readOfficialList();
  } catch {
    return [];
  }
  return (Array.isArray(list?.packages) ? list.packages : [])
    .filter((/** @type {any} */ pkg) => typeof pkg?.package === 'string')
    .map((/** @type {any} */ pkg) => ({
      name: pkg.package,
      withCore: pkg.releasedWithCore === true,
    }));
}

/**
 * The packages Astryx releases with Core, such as its themes, as the official
 * package list this CLI carries marks them. Each names Core's exact release
 * as its peer.
 * @returns {Set<string>}
 */
export function releasedWithCorePackages() {
  return new Set(
    officialPackages()
      .filter(pkg => pkg.withCore)
      .map(pkg => pkg.name),
  );
}
