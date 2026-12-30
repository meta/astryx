// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @file FunctionDoc for `themeAdd()` / `astryx theme add`. */

/** @type {import('@astryxdesign/cli/authoring').FunctionDoc} */
export const doc = {
  type: 'function',
  kind: 'api',
  name: 'themeAdd',
  namespace: 'cli/api',
  displayName: 'themeAdd()',
  summary: 'Add a built theme to the app.',
  description:
    "Records a package or built local theme and regenerates the app theme module with its built module and stylesheets. Given a shared theme instead of a slug (a path to its folder, a .tgz archive of it, or an https URL to a .tgz), it first copies the one theme folder in it into the local themes root (src/themes/<name>), installs the @astryxdesign packages the theme imports that the app lacks with the app's package manager, install scripts off (any other package it imports is named with its install command, never installed), and records the theme as the default; the receipt carries data.copy, with every file written and the record and dependencies changed. Nothing of the theme runs, so a theme shared without its built module is refused. A folder another theme holds, or a shared copy with files changed since, is refused (the same shared theme over its own unchanged copy is replaced), as are an unreadable archive, a link or an outside path in it, and a source with no theme folder or more than one. options.noFonts records an intentional system-font fallback and omits that theme’s font stylesheet import; later theme commands preserve the choice. noFonts takes only a slug: with a shared theme, or a slug whose local folder is a shared theme's copy, it fails with ERR_INVALID_ARGUMENT before writing. It refuses options.noFonts with ERR_THEME_INVALID, naming the package, for a theme package whose module imports its own fonts (a stylesheet the module imports that loads a font through an @font-face rule or a font service, also through its own @import), and every add of that slug checks a recorded fallback again; fonts a module loads through a dynamic import, a script or another JavaScript module are not detected. To load the fonts again, call themeRemove, then themeAdd without options.noFonts (with options.package when the theme comes from a package and another package or a local theme shares the slug; for the default theme beside others, call themeUse with another theme first and with this one at the end). options.import is an accepted compatibility no-op, as is options.overwrite set to false. Passing targetPath or options.overwrite set to true fails before writing and names themeEject, which owns source copying.",
  importPath: '@astryxdesign/cli/api',
  signature:
    'themeAdd(slug: string, options?: {targetPath?: string, overwrite?: boolean, import?: boolean, noFonts?: boolean, cwd?: string, package?: string}): Promise<ThemeAppResponse>',
  keywords: ['theme', 'add', 'import', 'app', 'default', 'local'],
  params: [
    {
      name: 'slug',
      type: 'string',
      description:
        'Slug of the available theme, or a shared theme: a path to its folder, a .tgz archive of it, or an https URL to a .tgz.',
      required: true,
    },
    {
      name: 'options.targetPath',
      type: 'string',
      description:
        'Removed copy destination. Passing it throws ERR_THEME_INVALID. Call themeEject instead.',
    },
    {
      name: 'options.overwrite',
      type: 'boolean',
      description:
        'False is a compatibility no-op. True throws ERR_THEME_INVALID. Call themeEject instead.',
      default: 'false',
    },
    {
      name: 'options.import',
      type: 'boolean',
      description:
        'Compatibility no-op; the built theme is added with or without this option.',
      default: 'false',
    },
    {
      name: 'options.noFonts',
      type: 'boolean',
      description:
        'Record the theme’s system-font fallback and omit its font stylesheet import.',
      default: 'false',
    },
    {
      name: 'options.cwd',
      type: 'string',
      description: 'Project directory used for discovery and app-theme state.',
      default: 'process.cwd()',
    },
    {
      name: 'options.package',
      type: 'string',
      description: 'Exact owner package used to disambiguate a shared slug.',
    },
  ],
  returns: [
    {
      type: 'theme.app',
      description:
        'The complete generated-module state and add change. Its envelope package names the npm package that owns the added theme, except for a local theme. data.notes, present only when needed, says which owner was chosen when a local theme shadows a package theme with the same slug, names a replaced recorded owner, and names added themes left out because their local folder or package is gone (a theme that is only broken or not installed yet still fails the command). data.appProvider, present on the first add when an installed package names the provider that wires its themes, gives each such provider as wiredBy ({export, from}, as theme list names it, with themeProp and modeProp when it takes the theme and its mode through those props) and wire, what the text prints: the app may already get its theme from it, with the props it takes. With exactly one provider, taking the theme, the wiring shown is that provider with the module theme passed (themeProp, and line, its opening JSX) in place of a Theme wrap; otherwise wire adds each provider trade-off above the Theme wiring. A later add that first lists themeModes carries it when that one provider takes the theme, saying how its wiring passes the mode. No receipt reads app source.',
    },
  ],
  throws: [
    {
      code: 'ERR_UNKNOWN_THEME',
      when: 'no available theme matches the slug and package',
    },
    {code: 'ERR_AMBIGUOUS_THEME', when: 'more than one package owns the slug'},
    {
      code: 'ERR_THEME_INVALID',
      when: 'the selected theme is invalid, targetPath is passed, or overwrite is true',
    },
    {
      code: 'ERR_FILE_EXISTS',
      when: 'the generated module path conflicts with an authored file',
    },
    {code: 'ERR_WRITE_FAILED', when: 'module generation fails'},
  ],
  examples: [
    {
      label: 'Add a built theme',
      code: "await themeAdd('butter');",
    },
    {
      label: 'Select a package theme over a local theme',
      code: "await themeAdd('ocean', {package: '@acme/themes'});",
    },
    {
      label: 'Keep the earlier opt-in spelling',
      code: "await themeAdd('butter', {import: true});",
    },
  ],
  command: 'theme add',
  related: ['themeRemove', 'themeUse', 'themeEject', 'themeListAvailable'],
};
