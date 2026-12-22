// Copyright (c) Meta Platforms, Inc. and affiliates.

// The published Astryx themes the React Native library builds, in the order the doc site lists them.
// One list, read by:
//   - generate-rn-theme.mjs   tokens (src/theme/generated/<name>Theme.ts) and the theme list (themes.ts);
//   - icon-sources.mjs + generate-icon-paths.mjs   every theme's icon glyphs as path data (src/icons/generated/iconPaths.ts);
//   - the example app's scripts/sync-fonts.mjs  the font faces each theme's tokens name.
// Each entry is an exact-pinned devDependency of the example app (build time only; nothing reaches the runtime).
// By the package's own convention it exports `<name>Theme` and `<name>IconRegistry` and ships
// `src/<name>Theme.doc.mjs` (whose `displayName` is the label). This list is every theme a person can choose (the
// generated ASTRYX_THEMES drives every picker), so a new theme appears everywhere once it is added here. Upstream's
// `probe` theme is a private test fixture and is not listed. Core's token defaults are not a theme (core publishes
// none): the generator emits them as the internal base layer only (CORE_DEFAULTS below).
//
// Adding a theme: add its package to the example app's devDependencies and an entry here, then run
// `npm run theme`, `npm run icons` and the app's `node scripts/sync-fonts.mjs`, and export `<name>Theme` from
// src/theme/public.ts (theme:check fails until it is).
export const PUBLISHED_THEMES = [
  {name: 'neutral', package: '@astryxdesign/theme-neutral'},
  {name: 'stone', package: '@astryxdesign/theme-stone'},
  {name: 'matcha', package: '@astryxdesign/theme-matcha'},
  {name: 'gothic', package: '@astryxdesign/theme-gothic'},
  {name: 'chocolate', package: '@astryxdesign/theme-chocolate'},
  {name: 'butter', package: '@astryxdesign/theme-butter'},
  {name: 'y2k', package: '@astryxdesign/theme-y2k'},
];

/**
 * Hand-written themes of this library (React Native divergences from core, upstream-gaps G48), listed after the
 * published themes. Each lives in `src/themes/<name>/<name>Theme.ts` (its token tables) with
 * `<name>Theme.words.mjs` (its label and one-line description, the role a published theme's ThemeDoc plays; not a
 * `.doc.mjs`, which the Astryx CLI would read as a component's doc under the package's components root). The generator
 * imports the definition and copies `platforms` into the list entry; it derives no tokens for it.
 */
export const LOCAL_THEMES = [{name: 'iosDefault', platforms: ['ios']}];

export const localThemeModule = name => `../../themes/${name}/${name}Theme`;
export const localThemeDocPath = name => `src/themes/${name}/${name}Theme.words.mjs`;

/**
 * Core's token defaults with no theme applied: the base layer `useAstryx()` reads with no provider and the parity
 * fingerprint's reference. Generated as src/theme/generated/defaultTheme.ts, library-internal: not in ASTRYX_THEMES,
 * not a theme choice and not exported from the package.
 */
export const CORE_DEFAULTS = {name: 'default', description: 'Core token defaults with no theme applied (internal base layer).'};

export const themeExportName = name => `${name}Theme`;
export const iconRegistryExportName = name => `${name}IconRegistry`;
export const themeDocPath = name => `src/${name}Theme.doc.mjs`;
