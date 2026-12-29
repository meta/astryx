#!/usr/bin/env node
// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Bundles each public theme's source, strongly typed same-stem descriptor,
 * optional icons, and palette-authoring artifacts into
 * `packages/cli/assets/templates/__generated__/themes/` so `astryx theme eject`
 * can scaffold a complete theme without the package installed. There is no
 * central catalog. `pnpm install` (prepare) and the CLI's prepack run it; the
 * output is never committed. `--out <dir>` writes the bundle to another folder;
 * it stops before writing or deleting anything when `--out` has no folder or
 * the folder holds anything but a theme bundle.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseTheme} from '../packages/cli/authoring/doctypes/theme/parse.mjs';
import {readThemeDescriptorValue} from '../packages/cli/foundation/discovery/theme-discovery.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const THEMES_SRC_ROOT = path.join(REPO_ROOT, 'packages', 'themes');
const CLI_THEMES_OUT = path.join(
  REPO_ROOT,
  'packages',
  'cli',
  'assets',
  'templates',
  '__generated__',
  'themes',
);

function toIdentifier(slug) {
  return slug.replace(/-([a-z])/g, (_, character) => character.toUpperCase());
}

function readJSON(file) {
  return JSON.parse(fs.readFileSync(file, 'utf-8'));
}

/**
 * The public theme packages to bundle: each directory with a package.json and
 * a `src/<name>Theme.ts`, unless the package is private. A public one whose
 * same-stem descriptor is missing, or is not a ThemeDoc the CLI reads for that
 * slug, throws rather than dropping out of the bundle or breaking it.
 * @param {string} [themesRoot]
 * @returns {string[]}
 */
export function listThemeSlugs(themesRoot = THEMES_SRC_ROOT) {
  if (!fs.existsSync(themesRoot)) return [];
  return fs
    .readdirSync(themesRoot, {withFileTypes: true})
    .filter(entry => entry.isDirectory())
    .map(entry => entry.name)
    .filter(slug => {
      const sourceDir = path.join(themesRoot, slug, 'src');
      const stem = `${toIdentifier(slug)}Theme`;
      const pkg = path.join(themesRoot, slug, 'package.json');
      const source = path.join(sourceDir, `${stem}.ts`);
      if (!fs.existsSync(pkg) || !fs.existsSync(source)) return false;
      const manifest = readJSON(pkg);
      // A private theme package is a test fixture, not a selectable theme.
      if (manifest.private === true) return false;
      const where = `${path.basename(themesRoot)}/${slug}`;
      const name =
        typeof manifest.name === 'string'
          ? `${manifest.name} (${where})`
          : where;
      const descriptor = path.join(sourceDir, `${stem}.doc.mjs`);
      if (!fs.existsSync(descriptor)) {
        throw new Error(
          `Theme package ${name} has src/${stem}.ts but no src/${stem}.doc.mjs descriptor, so it cannot be bundled.`,
        );
      }
      // The CLI's own reader and parser, so a bundled theme always reads back.
      const label = `Theme package ${name} descriptor src/${stem}.doc.mjs`;
      const doc = parseTheme(
        readThemeDescriptorValue(descriptor, label),
        label,
      );
      if (doc.name !== slug) {
        throw new Error(
          `${label} names "${doc.name}", but the package folder is "${slug}".`,
        );
      }
      return true;
    })
    .sort();
}

/**
 * Builds the bundle into `outDir`: the CLI's `__generated__/themes/` folder by
 * default, or the folder `--out <dir>` names (the bundle test builds into a
 * temporary folder).
 * @param {string} [outDir]
 */
function main(outDir = CLI_THEMES_OUT) {
  let slugs;
  try {
    slugs = listThemeSlugs();
  } catch (error) {
    console.error(
      `generate-cli-themes: ${error instanceof Error ? error.message : error}`,
    );
    process.exitCode = 1;
    return;
  }
  if (slugs.length === 0) {
    console.warn('generate-cli-themes: no theme packages found — skipping.');
    return;
  }

  // A run with unchanged inputs rewrites no file, and an output this run does
  // not write (a removed theme or file) is deleted.
  const written = new Set();
  const copy = (source, output) => {
    written.add(output);
    const bytes = fs.readFileSync(source);
    if (fs.existsSync(output) && fs.readFileSync(output).equals(bytes)) return;
    fs.mkdirSync(path.dirname(output), {recursive: true});
    fs.writeFileSync(output, bytes);
  };

  for (const slug of slugs) {
    const id = toIdentifier(slug);
    const sourceDir = path.join(THEMES_SRC_ROOT, slug, 'src');
    const themeDir = path.join(outDir, slug);
    const stem = `${id}Theme`;
    const files = [`${stem}.ts`, `${stem}.doc.mjs`];
    for (const file of files) {
      copy(path.join(sourceDir, file), path.join(themeDir, file));
    }

    // Keep optional theme-owned authoring artifacts with the template. A
    // palette-backed theme must remain reproducible after `theme eject`.
    const optionalFiles = [
      {source: path.join(sourceDir, 'icons.tsx'), output: 'icons.tsx'},
      {
        source: path.join(sourceDir, `${id}Palettes.ts`),
        output: `${id}Palettes.ts`,
      },
      {
        source: path.join(sourceDir, `${id}Palettes.generated.ts`),
        output: `${id}Palettes.generated.ts`,
      },
      {
        source: path.join(sourceDir, `${id}PaletteRefs.generated.ts`),
        output: `${id}PaletteRefs.generated.ts`,
      },
      {
        source: path.join(sourceDir, `${id}Palettes.generated.receipt.json`),
        output: `${id}Palettes.generated.receipt.json`,
      },
      {
        source: path.join(THEMES_SRC_ROOT, slug, 'palette.config.json'),
        output: 'palette.config.json',
      },
    ];
    for (const file of optionalFiles) {
      if (!fs.existsSync(file.source)) continue;
      files.push(file.output);
      copy(file.source, path.join(themeDir, file.output));
    }

    console.log(`  bundled theme "${slug}" (${files.length} files)`);
  }

  removeUnwritten(outDir, written);

  console.log(
    `generate-cli-themes: wrote ${slugs.length} typed theme directories to ${path.relative(REPO_ROOT, outDir)}`,
  );
}

/**
 * The entries of `directory` that are not a bundled theme: anything but a
 * folder that holds its `<name>Theme.ts`. A missing folder has none.
 * @param {string} directory
 * @returns {string[]}
 */
export function notThemeBundle(directory) {
  if (!fs.existsSync(directory)) return [];
  if (!fs.statSync(directory).isDirectory()) return [directory];
  return fs
    .readdirSync(directory, {withFileTypes: true})
    .filter(
      entry =>
        !entry.isDirectory() ||
        !fs.existsSync(
          path.join(
            directory,
            entry.name,
            `${toIdentifier(entry.name)}Theme.ts`,
          ),
        ),
    )
    .map(entry => entry.name)
    .sort();
}

/**
 * Deletes every file under `directory` that is not in `keep`, then every
 * directory left empty.
 * @param {string} directory
 * @param {Set<string>} keep absolute paths of the files to keep
 */
function removeUnwritten(directory, keep) {
  if (!fs.existsSync(directory)) return;
  for (const entry of fs.readdirSync(directory, {withFileTypes: true})) {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      removeUnwritten(full, keep);
      if (fs.readdirSync(full).length === 0) fs.rmdirSync(full);
    } else if (!keep.has(full)) {
      fs.rmSync(full, {force: true});
    }
  }
}

/** Whether this module is the entry point, however the path to it was spelled. */
function isEntryPoint() {
  try {
    return (
      fs.realpathSync(process.argv[1] ?? '') ===
      fs.realpathSync(fileURLToPath(import.meta.url))
    );
  } catch {
    return false;
  }
}

if (isEntryPoint()) {
  const flag = process.argv.indexOf('--out');
  const value = flag === -1 ? undefined : process.argv[flag + 1];
  if (flag !== -1 && (value == null || value === '' || value.startsWith('-'))) {
    console.error('generate-cli-themes: --out needs a folder.');
    process.exitCode = 1;
  } else if (value != null && notThemeBundle(path.resolve(value)).length > 0) {
    console.error(
      `generate-cli-themes: --out ${value} already holds files that are not a theme bundle: ${notThemeBundle(path.resolve(value)).join(', ')}. Nothing was written or deleted.`,
    );
    process.exitCode = 1;
  } else {
    main(value == null ? undefined : path.resolve(value));
  }
}
