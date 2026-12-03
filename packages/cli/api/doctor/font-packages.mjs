// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file The packages that load the font families a theme names: the
 * Fontsource package for a family, and the line that installs packages in
 * the project.
 * @input Font family names, and the project folder.
 * @output `fontsourceSuggestion` (the package for one family, and whether it
 *   is known to exist) and `installLine` (the install step for packages).
 * @position api/doctor: read by `fontPackagesInstallLine` (./_adapter.mjs)
 *   for the fix of a font a theme names and the app does not load.
 */

import {installGuidanceFor} from '../../foundation/env/cli-command.mjs';
import {detectPackageManager} from '../../foundation/env/package-manager.mjs';
import {cssUnescape} from '../../foundation/text/css-escape.mjs';
import {collectUnloadedFonts} from '../theme/build/font-warning.mjs';

/**
 * Open fonts whose Fontsource package is known to exist: the family, and
 * its package.
 * @type {ReadonlyArray<{family: string, pkg: string}>}
 */
const OPEN_FONTS = Object.freeze([
  {family: 'Inter', pkg: '@fontsource/inter'},
  {family: 'Roboto', pkg: '@fontsource/roboto'},
  {family: 'Poppins', pkg: '@fontsource/poppins'},
  {family: 'Figtree', pkg: '@fontsource/figtree'},
  {family: 'DM Sans', pkg: '@fontsource/dm-sans'},
  {family: 'Manrope', pkg: '@fontsource/manrope'},
  {family: 'Space Grotesk', pkg: '@fontsource/space-grotesk'},
  {family: 'IBM Plex Sans', pkg: '@fontsource/ibm-plex-sans'},
  {family: 'IBM Plex Mono', pkg: '@fontsource/ibm-plex-mono'},
  {family: 'JetBrains Mono', pkg: '@fontsource/jetbrains-mono'},
  {family: 'Nunito', pkg: '@fontsource/nunito'},
  {family: 'Source Serif 4', pkg: '@fontsource/source-serif-4'},
  {family: 'Mona Sans', pkg: '@fontsource/mona-sans'},
  {family: 'Geist Sans', pkg: '@fontsource/geist-sans'},
  {family: 'Geist Mono', pkg: '@fontsource/geist-mono'},
]);

/**
 * A family as written, without quotes or CSS escapes.
 * @param {string} family
 */
const familyName = family =>
  cssUnescape(String(family).replace(/["']/g, '')).trim();

/**
 * The open font of that family, or undefined.
 * @param {string} name without quotes
 */
const openFont = name =>
  OPEN_FONTS.find(f => f.family.toLowerCase() === name.toLowerCase());

/**
 * Whether a family needs no font file: a CSS generic family, or a family on
 * the theme build's own list of system fonts.
 * @param {string} family without quotes
 */
const isSystemFamily = family =>
  family.trim() !== '' &&
  collectUnloadedFonts({
    tokens: {'--font-family-body': JSON.stringify(family.trim())},
  }).length === 0;

/**
 * The Fontsource package for a font family, in Fontsource's own naming: an
 * open font's own package (Geist is `@fontsource/geist-sans`); a variable
 * family, which Fontsource names `<Name> Variable`, from
 * `@fontsource-variable/<name>`; else the family's name with every run of
 * other characters as one dash (`Open Sans` is `@fontsource/open-sans`).
 * Null when the name gives no such package name (a name with no Latin
 * letters or digits).
 * @param {string} family
 * @returns {string | null}
 */
export function fontsourcePackageOf(family) {
  const name = familyName(family);
  const open = openFont(name);
  if (open) return open.pkg;
  /** @param {string} n */
  const slug = n =>
    n
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  const variable = /^(.+?)\s+variable$/i.exec(name);
  const base = slug(variable ? variable[1] : name);
  if (!base) return null;
  return variable ? `@fontsource-variable/${base}` : `@fontsource/${base}`;
}

/**
 * The Fontsource package to suggest installing for a family: an open
 * font's own package (known to exist); none for a font a system ships (on
 * any platform), which Fontsource does not publish; else the family's
 * package in Fontsource's naming, which may or may not exist (`known`
 * false).
 * @param {string} family
 * @returns {{pkg: string, known: boolean} | null}
 */
export function fontsourceSuggestion(family) {
  const name = familyName(family);
  const open = openFont(name);
  if (open) return {pkg: open.pkg, known: true};
  if (isSystemFamily(name)) return null;
  const pkg = fontsourcePackageOf(name);
  return pkg ? {pkg, known: false} : null;
}

/**
 * The step that adds packages to the app: the install guidance its
 * integrations give, else the add command of the project's package manager.
 * @param {string} cwd
 * @param {string[]} packages
 * @returns {string}
 */
export function installLine(cwd, packages) {
  const guided = installGuidanceFor(packages, cwd);
  if (guided) return guided;
  const pm = detectPackageManager(cwd);
  return `${pm === 'npm' || pm === 'npx' ? 'npm install' : `${pm} add`} ${packages.join(' ')}`;
}
