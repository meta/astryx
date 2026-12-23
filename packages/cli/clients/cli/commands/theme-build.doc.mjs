// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file CommandDoc for `astryx theme build`. The terminal binding of the
 * `themeBuild()` function (referenced via `fn`); its args/flags map to that
 * function's params so a converter can build Commander config + --help from one
 * source of truth.
 * @position packages/cli/clients/cli/commands — command documentation
 */

/** @type {import('@astryxdesign/cli/authoring').CommandDoc} */
export const doc = {
  type: 'command',
  name: 'theme build',
  displayName: 'astryx theme build',
  namespace: 'cli/commands',
  summary: 'Compile standalone themes or one keyed theme family',
  description:
    'Compiles defineTheme() sources through the same theme pipeline into scoped CSS, ' +
    'standard ESM, and type declarations. Ordinary mode writes one complete set per ' +
    'theme, named for the theme, beside its source unless --out names the CSS path ' +
    '(the .js and .d.ts go beside it, still named for the theme). When a theme ' +
    'is named for its source file ' +
    '(ocean.ts holding the theme ocean), the built ocean.js lands beside ocean.ts; ' +
    'in an app whose bundler resolves a .js import to a .ts source first (webpack ' +
    "or Next.js extensionAlias with '.ts' before '.js'), an import of ocean.js " +
    'then loads the source, so build that theme into another folder with --out. ' +
    '--family combines one selected extension tree into the three files named by ' +
    'the required --family-key, ready for one CSS load and identity-only switching. ' +
    'A local module the built module imports (an icon registry, a slot value, ' +
    'the helpers they import) that is TypeScript or JSX is compiled to JavaScript ' +
    'named after its source (icons.tsx → icons.tsx.js) in a folder beside the ' +
    "built module named for it (w98.modules beside w98.js), mirroring each source's " +
    'place under the folder that holds the theme and its compiled sources. Each ' +
    'local import names its file with its extension, ' +
    'so the built module loads in any bundler and in plain Node; package imports ' +
    'stay as they are. ' +
    'With --check it writes nothing and reports source drift. --icons-specifier keeps ' +
    'its existing generated-module behavior. It prints one line per built theme and ' +
    'one line naming fonts the themes do not load; --detail full adds the install ' +
    'example and the font recipe, once for a batch. A source that also exports ' +
    "`colorModes` (`['light']` or `['dark']`) for a theme with one color mode gets " +
    'the same export in its built module, which `theme add` reads to wire the theme ' +
    'in that mode; any other value is ignored without a warning, and a --family ' +
    'build never writes the export.',
  fn: 'themeBuild',
  args: [{name: 'files', param: 'file', required: true, variadic: true}],
  options: [
    {
      flag: '--family',
      description:
        'Build the selected extension family into one keyed CSS, JS, and declaration set, written beside the family root theme file, which must be inside the working directory, at a location that can be checked, to build (ERR_PATH_TRAVERSAL); --check only reads, so it compares outputs anywhere. The selected themes form one extends tree with one root: the base of every other member is selected, and the root may extend a theme the family does not select (such as an installed theme package), which its outputs carry as its standalone build does; a member whose base is missing is refused naming that base (ERR_THEME_INVALID). Requires --family-key; refused with --out or --watch (ERR_THEME_INVALID)',
    },
    {
      flag: '--family-key <key>',
      description:
        'Lower-kebab filename stem required with --family and refused without it; must differ from every member name (ERR_THEME_INVALID)',
    },
    {
      flag: '-o, --out <path>',
      param: 'options.out',
      description:
        'Output CSS file path, relative or absolute; the .js and .d.ts are written beside it (default: <theme name>.css next to the source). A folder, or a path ending in /, writes <theme name>.css into it. The path should end in .css: a TypeScript declaration file (.d.ts) or a stylesheet source map (.css.map) is refused with the .css path to give (ERR_INVALID_ARGUMENT), and nothing is written; any other name still builds, with a warning naming the .css path meant. A build never replaces the theme source (ERR_THEME_INVALID). Beside the source and at a path --out names, it replaces its own earlier outputs (beside the source, those of the CLI before it was named Astryx too), and the output of another theme source with a warning that names both sources; any other existing file, such as your own brand.css beside brand.ts, fails with ERR_FILE_EXISTS naming it, and nothing is written: build with --out, or move or rename the file. Into a folder the theme editor made (folder <slug>/ holds <slug>.settings.json), a source outside that folder builds there too, with a warning; to keep the editor folder to its own theme, build beside the source, or pass an --out outside it. A build writes only inside the working directory, the defaults beside the source too (ERR_PATH_TRAVERSAL); --check writes nothing, so it compares outputs anywhere and refuses only a relative path that escapes the working directory or whose location cannot be checked. Single theme only: refused with more than one file or with --family (ERR_THEME_INVALID)',
    },
    {
      flag: '--icons-specifier <specifier>',
      param: 'options.iconsSpecifier',
      description:
        "Override the icon-registry import in the generated JS module, for example ./icons.mjs; the build then does not compile the registry (default: a TypeScript or JSX registry's compiled copy in <name>.modules/, or a plain JavaScript registry's own path). With --family it applies to every member's icon import",
    },
    {
      flag: '-w, --watch',
      description:
        'Rebuild automatically when the theme source, or a local file it imports, changes (Ctrl-C to stop). Refused with --check, --family, or --json (ERR_THEME_INVALID)',
    },
    {
      flag: '-c, --check',
      param: 'options.check',
      description:
        'Verify the committed outputs match the source without writing; exit non-zero if stale. Composes with --family and several files; refused with --watch (ERR_THEME_INVALID)',
    },
  ],
  examples: [
    {
      label: 'Build to a CSS file',
      cli: 'astryx theme build ./src/themes/ocean.ts --out ./dist/ocean.css',
    },
    {
      label: 'Build one related family for attribute-only switching',
      cli: 'astryx theme build --family ./themes/ocean.mjs ./themes/ocean-calm.mjs --family-key ocean-family',
    },
    {
      label: 'Build every theme in a directory',
      cli: 'astryx theme build ./src/themes/*.ts',
    },
    {
      label: 'Check for drift (CI)',
      cli: 'astryx theme build ./src/themes/ocean.ts --check',
    },
    {
      label: 'Build against a separately compiled icon registry',
      cli: 'astryx theme build ./src/themes/ocean.ts --icons-specifier ./icons.mjs',
    },
  ],
  outsideProject: 'same',
  requires: ['themes.compile'],
  exitCodes: [
    {
      code: 0,
      when: 'the theme builds, or --check finds the outputs up to date',
    },
    {
      code: 1,
      when: 'a build or validation error (an error envelope), or --check finds stale or missing outputs (the check result, with upToDate false, the stale files and code ERR_THEME_STALE)',
    },
  ],
  related: ['theme add', 'theme list'],
};
