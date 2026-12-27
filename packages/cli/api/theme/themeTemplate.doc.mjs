// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file FunctionDoc for `themeTemplate()` / `astryx theme template`. Colocated with the
 * API function it documents; the response-shape source of truth stays in
 * `theme.type.mjs`.
 * @position packages/cli/api/theme — function documentation
 */

/** @type {import('@astryxdesign/cli/authoring').FunctionDoc} */
export const doc = {
  type: 'function',
  kind: 'api',
  name: 'themeTemplate',
  namespace: 'cli/api',
  displayName: 'themeTemplate()',
  summary: 'Write the annotated theme template into a project.',
  description:
    'Writes theme.template.ts: the annotated reference for the whole theme surface, covering every ' +
    'defineTheme field, the token families, the component override syntax, and how a theme is ' +
    'consumed, with the CLI command that prints the authoritative reference for each section. ' +
    'Read it, copy what you need into your own theme file, delete it. Use `theme add` to ' +
    'use an installed built theme, extend that theme for ordinary customization, or use ' +
    '`theme eject` for a complete source fork. This command starts a new blank theme. Refuses to overwrite without ' +
    '`overwrite`, so it is safe to re-run. With no package.json at or above cwd, it writes in cwd ' +
    'and the CLI warns; pass a cwd inside a project, or run `npm init -y` in that folder first, to ' +
    'write it at a project root.',
  importPath: '@astryxdesign/cli/api',
  signature:
    'themeTemplate(options?: {targetPath?: string, overwrite?: boolean, cwd?: string}): ThemeTemplateResponse',
  keywords: [
    'theme',
    'template',
    'starter',
    'defineTheme',
    'scaffold',
    'reference',
    'tokens',
  ],
  params: [
    {
      name: 'options.targetPath',
      type: 'string',
      description:
        'Destination file, read from cwd. Must resolve within the project root: the nearest folder at or above cwd with a package.json. Left out, the template is written at the project root.',
      default: "'theme.template.ts'",
    },
    {
      name: 'options.overwrite',
      type: 'boolean',
      description:
        'Replace an existing file instead of reporting it untouched.',
      default: 'false',
    },
    {
      name: 'options.cwd',
      type: 'string',
      description: 'Directory the target path resolves against.',
      default: 'process.cwd()',
    },
  ],
  returns: [
    {
      type: 'theme.template',
      description:
        'Receipt: the path (relative to cwd), whether it was written, and the reason it was not. `exists` when a file was already there, which is a success, not a failure; then `overwritable` says whether overwrite would replace that file, and `alternative` is a free path for the template when it would not.',
    },
  ],
  throws: [
    {
      code: 'ERR_PATH_TRAVERSAL',
      when: 'the target path escapes the project root (the nearest folder at or above cwd with a package.json) or its location cannot be checked',
    },
    {
      code: 'ERR_INVALID_ARGUMENT',
      when: 'the target path is blank, names a folder, or is not a .ts file (with or without overwrite)',
    },
    {
      code: 'ERR_FILE_EXISTS',
      when: 'overwrite names a file that is not a copy of the template or a theme source, or a file in a folder the theme editor made (folder <slug>/ holds <slug>.settings.json)',
    },
    {code: 'ERR_WRITE_FAILED', when: 'the template file cannot be written'},
  ],
  examples: [
    {label: 'Write it at the project root', code: 'themeTemplate();'},
    {
      label: 'Somewhere else, replacing what is there',
      code: "themeTemplate({targetPath: 'src/themes/template.ts', overwrite: true});",
    },
  ],
  command: 'theme template',
  related: [
    'themeAdd',
    'themeEject',
    'themeBuild',
    'themeListAvailable',
    'themeTargets',
  ],
};
