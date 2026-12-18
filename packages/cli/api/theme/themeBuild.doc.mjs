// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file FunctionDoc for `themeBuild()` / `astryx theme build`. Colocated with
 * the API function it documents; the response-shape source of truth stays in
 * `theme.type.mjs`. Documents imported/inherited icons and atomic rejection
 * of registries that cannot be preserved in build/check modes.
 * @input themeBuild's build/check and icon-import behavior.
 * @output Consumer API documentation for generated theme artifacts.
 * @position packages/cli/api/theme — function documentation
 */

/** @type {import('@astryxdesign/cli/authoring').FunctionDoc} */
export const doc = {
  type: 'function',
  kind: 'api',
  name: 'themeBuild',
  namespace: 'cli/api',
  displayName: 'themeBuild()',
  summary:
    'Compile a defineTheme() file to scoped CSS, a JS module, and type declarations, or check committed outputs for drift in CI.',
  description:
    'The compiler behind `{@command theme build}`. Reads a file that calls defineTheme() and ' +
    'writes a scoped CSS file, a JS module that re-exports the built theme, and a .d.ts ' +
    '(plus an optional .variants.d.ts when the theme adds custom prop values). It uses ' +
    "@astryxdesign/core's own generator, so the CSS matches what the <Theme> runtime emits. " +
    'When another build step emits the icon registry, ' +
    '{iconsSpecifier} declares the fully specified module path for the generated JS import. ' +
    'Real registry imports are preserved, including aliases, default imports, and namespace ' +
    'imports. Icons inherited through extends are retained, with child entries taking precedence. ' +
    'Comment and string contents do not affect import detection. ' +
    'An inline registry that cannot be preserved fails with ERR_THEME_INVALID before any ' +
    'output is written, including in check mode. Move the registry to its own module and ' +
    'import it into the theme file. ' +
    'With {check: true} it writes nothing and instead compares ' +
    'each output against disk, returning the drift: the CI guard for committed, generated theme CSS.',
  importPath: '@astryxdesign/cli/api',
  signature:
    'themeBuild(file: string, options?: {out?: string, check?: boolean, iconsSpecifier?: string}, ctx?: {cwd?: string, projectCore?: boolean}): Promise<ThemeBuildResponse | ThemeBuildCheckResponse | null>',
  keywords: [
    'theme',
    'build',
    'compile',
    'css',
    'defineTheme',
    'check',
    'drift',
  ],
  params: [
    {
      name: 'file',
      type: 'string',
      description:
        'Path to a theme file that calls defineTheme(), resolved against cwd.',
      required: true,
    },
    {
      name: 'options.out',
      type: 'string',
      description:
        'Override the output CSS path, relative or absolute; a build refuses a path outside cwd, and check mode refuses only a relative path that escapes cwd or whose location cannot be checked. The .js, .d.ts and any .variants.d.ts are written in the same directory, named after the theme (<name>.js), not after the CSS file. An existing folder, or a path that ends in a separator, names the folder: the CSS is written there as <name>.css. A file path should end in .css: a TypeScript declaration file (.d.ts) or a stylesheet source map (.css.map) is refused with the .css path to give (ERR_INVALID_ARGUMENT), and nothing is written; any other name still builds, with a warning naming the .css path meant, and the import line it prints names the file as written. A path in a folder the theme editor made (folder <slug>/ holds <slug>.settings.json) takes the outputs of a source outside that folder too, and the CLI warns; to keep the editor folder to its own theme, build beside the source, or pick an out path outside it.',
    },
    {
      name: 'options.check',
      type: 'boolean',
      description:
        'Compile in memory and compare each output against what is on disk instead of writing: the CI drift guard. Because it writes nothing, it also compares outputs outside cwd; when those are stale, the report names the directory that contains them and the build and check commands to run from there, since a build refuses them and each output records the directory it was built from.',
      default: 'false',
    },
    {
      name: 'options.iconsSpecifier',
      type: 'string',
      description:
        'Override the selected icon-registry import specifier in the generated JS module, for example ./icons.mjs. With child and inherited registries, this changes the child registry import. When omitted, direct source specifiers are preserved; relative imports followed through a local base are rebased to the theme file. A registry inherited through a package theme must be imported directly to use this option.',
    },
    {
      name: 'ctx.cwd',
      type: 'string',
      description:
        'Directory the theme file, a relative out path, and the returned output paths resolve against. Every output a build writes is inside it, including the default outputs beside the theme file.',
      default: 'process.cwd()',
    },
    {
      name: 'ctx.projectCore',
      type: 'boolean',
      description:
        "Build with the project's installed @astryxdesign/core only, never the Core the CLI carries. Without it, a build uses the project's Core when one is installed and the CLI's own Core otherwise. When the project has no Core of its own, the build fails with ERR_CORE_NOT_FOUND before it writes anything.",
      default: 'false',
    },
  ],
  returns: [
    {
      type: 'theme.build',
      description:
        'Build receipt {name, tokenCount, componentCount, sizeKB, outputs, warnings, notices, settingIssues}: the theme name; how many tokens (portable plus theme-local) and component targets it overrides; the CSS size in KB; the written outputs {css, cssDts for strict side-effect imports, js, dts, and variantsDts when custom prop values were augmented}; warnings, the defects the author should fix, including exact canonical replacements for deprecated component target keys and declarations the generator dropped; and notices, advisories such as a font it names but does not load, and one per generated file whose settings do not show (below); and settingIssues, each component setting of the page rules (the file of the theme or a local theme it extends; not its onDark and onLight surfaces or adaptation rules) the browser does not show as written, also among the warnings unless a generated file writes them: {kind, wins, part, element, key, state, conditions, property, value, path, line, file?, by, why, against, message, fix}. `kind` is `hidden` (another rule reaching everything it reaches wins: a later shorthand of its block, or a second key that builds the same rule), `loses` (a more specific rule of the theme it extends wins on a variant) or `collides` (where both situations hold, cascade order or weight decides; `wins` says which way it ends). A rule for a runtime state (`:hover`, `selected`) alone is the look of that state and never counts. A setting is named when a key of the source writes it, also through a call, a const or a spread; one a helper function builds, or one a module the theme imports writes, is not. A file that says a tool generates it (@generated, @partially-generated or Code generated … DO NOT EDIT. in its leading comments) is not where such a fix goes: its settings get one notice naming the file and its generator instead of a warning each, in text, --json, --check and --family output; settingIssues still lists each. `by` is the rule that keeps it from showing most, as {part, element, key, state, conditions, property, value, from: `theme` (the source of the setting) | `extended` (a theme it extends), path (null when no source of the theme writes it)}, and `against` lists every such rule as {kind, wins, by, why}; `element` is the pseudo-element (`::before`) or null, `conditions` every other condition of the rule as written (color-mode ancestors, media queries, and the zero-weight guards Core adds, such as the disabled guard of a `:hover` rule), beyond its part, key, state and pseudo-element, `path` the key path of the setting in the source, `line` its line (in `file` when a local theme it extends writes it, or, on a --family build, the member that does), `why` and `message` say it in words, and `fix` is the change that makes it show. Resolves to null instead when the theme produced no CSS (nothing to build).',
    },
    {
      type: 'theme.build.check',
      description:
        'The {check: true} receipt: theme name, an upToDate flag, the stale outputs (each {path, reason: "missing" | "outdated"}), the full list of checked paths, when stale, code ERR_THEME_STALE, and, when there are any, settingIssues as on the build receipt and notices (one per generated file whose settings do not show). Writes nothing. Resolves to null, like a normal build, when the theme produces no CSS.',
    },
  ],
  throws: [
    {
      code: 'ERR_FILE_NOT_FOUND',
      when: 'the theme file does not exist; for a bare theme name or a path written with backslashes, the suggestions name the theme sources that exist',
    },
    {
      code: 'ERR_THEME_LOAD',
      when: 'the file cannot be loaded or parsed into a defineTheme() result, or its extension is not one a theme source has (.mjs, .js, .mts, .ts, .tsx, .jsx, .cjs, .cts), which is refused before loading. A theme that imports a stylesheet or an asset (an .svg, a picture, a font) needs Node 22.15 or later, or 23.5 or later; on an older Node its load is refused, naming the file, and nothing is written',
    },
    {
      code: 'ERR_THEME_INVALID',
      when: 'the resolved theme is invalid, for example it has no name, it sets a private `--_*` variable (refused before anything is written, also in check mode; each one is named), a custom Heading type has no standalone rule with a declaration the compiler can emit, or its icon registry cannot be preserved through an import (also rejected in check mode); or an output would replace the theme source, two outputs share one path, or the file is itself an output of a build, whatever its extension (refused before loading, naming the source it was built from); in a batch, two themes that build the same outputs are refused before either writes',
    },
    {
      code: 'ERR_FILE_EXISTS',
      when: 'an output path, beside the source or one that out names, holds a non-empty file theme build did not write (no build header; beside the source, also not an output of the CLI before it was named Astryx), such as your own stylesheet or module of the same name, package.json or app source; nothing is written and the file is left as it is. The message says to build to another place with out, or to move or rename the file; the suggestion names a free out path. At family output paths a header-less file is replaced, with a warning naming it',
    },
    {
      code: 'ERR_INVALID_ARGUMENT',
      when: 'the theme file is a folder',
    },
    {
      code: 'ERR_PATH_TRAVERSAL',
      when: 'the theme name contains a path separator or traversal marker, or a written output resolves outside cwd (including through a symlink): an `out` path, relative or absolute, or the default outputs beside a theme file outside cwd. It also covers a written output whose location cannot be checked (a looping link, a folder that cannot be entered, or a name that is too long in a folder that exists). Check mode writes nothing, so it refuses only a relative `out` path that escapes cwd or whose location cannot be checked',
    },
    {
      code: 'ERR_CORE_NOT_FOUND',
      when: "@astryxdesign/core/theme cannot be imported; a built, resolvable @astryxdesign/core is required. With ctx.projectCore, also when the project's own Core is not installed",
    },
    {
      code: 'ERR_CORE_INCOMPATIBLE',
      when: 'the installed @astryxdesign/core does not export generateAdaptationCSS and the theme either declares ordered adaptations or has lineage whose adaptation use could not be observed (upgrade core)',
    },
    {
      code: 'ERR_WRITE_FAILED',
      when: 'creating the output directory or writing the outputs fails (staged temp files are rolled back)',
    },
  ],
  examples: [
    {
      label: 'Build a theme',
      code: "const r = await themeBuild('src/themes/ocean.ts');",
    },
    {
      label: 'Check for drift (CI)',
      code: "const r = await themeBuild('src/themes/ocean.ts', {check: true});",
    },
    {
      label: 'Use a separately compiled icon registry',
      code: "const r = await themeBuild('src/themes/ocean.ts', {iconsSpecifier: './icons.mjs'});",
    },
  ],
  command: 'theme build',
  related: ['themeTemplate', 'themeAdd', 'themeListAvailable', 'listThemes'],
};
