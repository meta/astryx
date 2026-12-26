// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file EnumDoc for the CLI's stable error-code taxonomy. Colocated with the
 * source of truth it documents (`error-codes.mjs`); the member set must stay in
 * lockstep with ERROR_CODES — a drift test enforces that the two match exactly.
 * @position packages/cli/foundation/response — enum documentation
 */

/** @type {import('@astryxdesign/cli/authoring').EnumDoc} */
export const doc = {
  type: 'enum',
  name: 'error-codes',
  displayName: 'Error Codes',
  namespace: 'cli/api',
  description:
    'Stable, append-only machine-readable error codes on the --json error envelope (envelope.code). Codes never change or get removed; branch on these, not on prose.',
  members: [
    // Generic
    {
      value: 'ERR_UNKNOWN',
      description: 'Fallback for any error without a more specific code.',
    },

    // CLI parsing / dispatch (Commander + bare invocation)
    {
      value: 'ERR_UNKNOWN_COMMAND',
      description:
        'A top-level command name was not recognized (e.g. `astryx bogus`).',
    },
    {
      value: 'ERR_UNKNOWN_SUBCOMMAND',
      description:
        'A subcommand under a command group was not recognized (e.g. `astryx theme bogus`).',
    },
    {
      value: 'ERR_INVALID_OPTION',
      description:
        'An unknown option was passed, --json was given to a command without JSON output.',
    },
    {
      value: 'ERR_INVALID_ARGUMENT',
      description:
        'An argument or option value is invalid: wrong type, out of range, an unknown choice, an extra argument, or a conflicting combination.',
    },
    {
      value: 'ERR_MISSING_ARGUMENT',
      description: 'A required argument or option value was omitted.',
    },
    {
      value: 'ERR_INVALID_LANG',
      description:
        '`--lang` was given a value outside its choices (en, zh, dense).',
    },
    {
      value: 'ERR_INVALID_DETAIL',
      description:
        '`--detail` was given a value outside its choices (full, compact, brief).',
    },

    // Environment / runtime
    {
      value: 'ERR_NODE_VERSION',
      description:
        'The running Node.js version is below the supported minimum.',
    },
    {
      value: 'ERR_CORE_NOT_FOUND',
      description:
        '`@astryxdesign/core` could not be located (not installed / not in a monorepo).',
    },
    {
      value: 'ERR_CORE_INCOMPATIBLE',
      description:
        'The installed `@astryxdesign/core` loaded but is too old for this input — it lacks a capability the CLI must call to emit correct output (upgrade core).',
    },

    // "Unknown <subject>" lookups
    {
      value: 'ERR_UNKNOWN_COMPONENT',
      description: 'No component matched the requested name.',
    },
    {
      value: 'ERR_UNKNOWN_HOOK',
      description: 'No hook matched the requested name.',
    },
    {
      value: 'ERR_UNKNOWN_TOPIC',
      description: 'No docs topic matched the requested name.',
    },
    {
      value: 'ERR_UNKNOWN_SECTION',
      description:
        'A docs topic exists but the requested section within it does not.',
    },
    {
      value: 'ERR_UNKNOWN_CATEGORY',
      description:
        'A `--category` filter value did not match any known category.',
    },
    {
      value: 'ERR_UNKNOWN_TEMPLATE',
      description: 'No template matched the requested name.',
    },
    {
      value: 'ERR_AMBIGUOUS_TEMPLATE',
      description:
        'A template id matched more than one template (narrow with --type/--package).',
    },
    {
      value: 'ERR_AMBIGUOUS_COMPONENT',
      description:
        'A component name is owned by more than one package (narrow with --package).',
    },
    {
      value: 'ERR_AMBIGUOUS_THEME',
      description:
        'A theme slug is owned by more than one package (narrow with --package).',
    },
    {
      value: 'ERR_UNKNOWN_THEME',
      description: 'No theme matched the requested slug (theme add).',
    },
    {
      value: 'ERR_INTEGRATION_ROOT_CONFLICT',
      description:
        'An integration manifest already declares a different path for the requested contribution root.',
    },
    {
      value: 'ERR_INTEGRATION_EXPORT_CONFLICT',
      description:
        'A package export already maps a generated contribution subpath to a different target.',
    },
    {
      value: 'ERR_UNKNOWN_PACKAGE',
      description: 'No package matched the requested name.',
    },
    {
      value: 'ERR_UNKNOWN_AGENT',
      description: 'An unrecognized `--agent` value was passed to init.',
    },
    {
      value: 'ERR_UNKNOWN_FEATURE',
      description: 'An unrecognized `--features` value was passed to init.',
    },
    {
      value: 'ERR_UNKNOWN_CODEMOD',
      description:
        'A `--codemod` value names no codemod in the version range of the run, a `--skip-codemod` value is a likely typo of one, or `--skip-codemod` excludes every codemod the run selects (upgrade).',
    },
    {
      value: 'ERR_CODEMOD_FAILED',
      description:
        'A codemod or post-codemod hook failed during an upgrade run; the error carries a `receipt` that lists the files the run already changed.',
    },
    {
      value: 'ERR_CODEMOD_PROTECTED',
      description:
        'A required codemod change remains blocked by a protected consumer file.',
    },
    {
      value: 'ERR_CODEMOD_PROTECTION_SOURCE',
      description:
        'A working-tree protection declaration could not be read or parsed.',
    },
    {
      value: 'ERR_NOT_FOUND',
      description:
        'A generic discover/lookup query matched nothing in any package.',
    },

    // Resource shape problems (subject exists, artifact missing)
    {
      value: 'ERR_NO_DOC',
      description: 'A component exists but has no typed `.doc.mjs` file.',
    },
    {
      value: 'ERR_NO_SHOWCASE',
      description: 'No showcase exists for the requested component.',
    },
    {
      value: 'ERR_NO_SOURCE',
      description:
        'No source file could be located for the requested component/template.',
    },
    {
      value: 'ERR_INVALID_DOC',
      description:
        "A component's docs failed validation (malformed `.doc.mjs`).",
    },

    // Filesystem
    {
      value: 'ERR_FILE_NOT_FOUND',
      description: 'A required input file did not exist.',
    },
    {
      value: 'ERR_FILE_EXISTS',
      description: 'Refused to overwrite an existing file.',
    },
    {
      value: 'ERR_PATH_TRAVERSAL',
      description:
        'A path escaped its allowed root or its location cannot be checked, or a name contained traversal markers.',
    },
    {
      value: 'ERR_WRITE_FAILED',
      description: 'Writing output files failed (and was rolled back).',
    },
    {
      value: 'ERR_READ_FAILED',
      description:
        'An input file cannot be read: no permission on it or on a folder on its path, a folder or other entry that is not a regular file, or another error from the file system.',
    },

    // Theme build
    {
      value: 'ERR_THEME_INVALID',
      description:
        'A theme definition or contributed theme descriptor is invalid.',
    },
    {
      value: 'ERR_THEME_LOAD',
      description:
        'A theme file could not be loaded / parsed into a defineTheme result.',
    },
    {
      value: 'ERR_THEME_STALE',
      description:
        '`theme build --check` found stale or missing outputs: exit 1, in the check result (`code`), not an error.',
    },
    {
      value: 'ERR_PALETTE_GENERATION',
      description:
        'A palette generation request or one of its constraints was invalid.',
    },

    // Upgrade
    {
      value: 'ERR_VERSION_DETECT',
      description:
        'The current `@astryxdesign/core` version could not be detected.',
    },
    {
      value: 'ERR_INVALID_VERSION',
      description: 'A `--from`/`--to` value was not a valid semver string.',
    },
    {
      value: 'ERR_DEP_MISSING',
      description:
        'A required external dependency (e.g. jscodeshift) is missing, or an installed package needs a package it declares that is not installed (a broken install; installing again repairs it).',
    },

    // GitHub CLI
    {
      value: 'ERR_GH_CLI',
      description: 'GitHub CLI (`gh`) is not installed or not authenticated.',
    },

    // Blog (read via the published RSS feed)
    {
      value: 'ERR_UNKNOWN_POST',
      description: 'No blog post matched the requested slug in the feed.',
    },
    {
      value: 'ERR_FETCH_FAILED',
      description: 'A network fetch (RSS feed or post text) failed.',
    },

    // Layout expressions (XLE/XLO)
    {
      value: 'ERR_LAYOUT_PARSE',
      description:
        'A layout expression failed to parse (syntax error, with line/col).',
    },
    {
      value: 'ERR_LAYOUT_INVALID',
      description:
        'A layout expression parsed but failed validation (unknown component/prop/enum/block).',
    },
    {
      value: 'ERR_UNCLASSIFIED_EXIT',
      description:
        'Recorded in the debug log, never printed: a command exited non-zero without reporting an error code.',
    },
    {
      value: 'ERR_SIGNAL_TERMINATED',
      description:
        'Recorded in the debug log, never printed: the process was ended by a signal (Ctrl-C, SIGTERM) before the command reached a terminal path.',
    },

    // Global mode
    {
      value: 'ERR_VERSIONS_UNAVAILABLE',
      description:
        "Nothing could answer this run, and nothing was written: the project's own CLI could not start and nothing else could answer, or the Core a command needs outside a project could not be installed.",
    },
    {
      value: 'ERR_PROJECT_REQUIRED',
      description:
        'The command needs a project (an app with Astryx installed, or an integration package) and was run outside one. Nothing was written.',
    },

    // Bases
    {
      value: 'ERR_BASE_CAPABILITY',
      description:
        "The command, or an option or argument value given to it, needs a step the run's base does not serve. Nothing was written. The envelope's `requirement` names the command, the steps, and the base.",
    },
    {
      value: 'ERR_BASE_NOT_FOUND',
      description:
        '`--base` names a package that is not installed where the run can read it, or that is not Core and does not declare `base`. Nothing was done.',
    },
    {
      value: 'ERR_BASE_AMBIGUOUS',
      description:
        'The project installs two or more bases and no Core, and the run named none with `--base`. Nothing was done.',
    },

    // Render (experimental: may change or be removed in a patch release)
    {
      value: 'ERR_RENDER_COMPILE',
      stability: 'experimental',
      description:
        'The page given to render does not compile. A stylesheet the page imports that is not valid CSS is reported this way too, naming the file. Nothing was written. Raised only by the experimental export command.',
    },
    {
      value: 'ERR_RENDER_NO_DEFAULT_EXPORT',
      stability: 'experimental',
      description:
        'The page given to render has no default export to render. Nothing was written. Raised only by the experimental export command.',
    },
    {
      value: 'ERR_RENDER_MISSING_DEPENDENCY',
      stability: 'experimental',
      description:
        "The page imports a package that is not installed where the page is, or the CLI's install is missing the esbuild-wasm it builds the page's script with and no native esbuild that the project or the CLI's folder resolves satisfies the CLI's esbuild-wasm range (install the CLI again, or add or upgrade esbuild to that range in the project's dev dependencies). Nothing was written. For a package the page imports, the suggestion is the install command. Raised only by the experimental export command.",
    },
    {
      value: 'ERR_RENDER_BROWSER_API',
      stability: 'experimental',
      description:
        'The page reads a browser-only API, such as window or document, while rendering. Nothing was written. Raised only by the experimental export command.',
    },
    {
      value: 'ERR_RENDER_ASSET_TOO_LARGE',
      stability: 'experimental',
      description:
        'A local file the page uses is too large to inline into one file. Nothing was written. Raised only by the experimental export command.',
    },
    {
      value: 'ERR_RENDER_TIMEOUT',
      stability: 'experimental',
      description:
        'The page did not finish rendering in time and was stopped. Nothing was written. Raised only by the experimental export command.',
    },
    {
      value: 'ERR_RENDER_FAILED',
      stability: 'experimental',
      description:
        'The page threw while rendering, or Node crashed while it rendered the page. Raised by the experimental export command, which then writes nothing. A React that is not installed is ERR_RENDER_MISSING_DEPENDENCY.',
    },
    {
      value: 'ERR_RENDER_NOT_ASTRYX',
      stability: 'experimental',
      description:
        "`experimental export` was given a page that uses no Astryx components or styles (its script holds no module of an Astryx package and it imports no Astryx stylesheet), or `experimental import` (or `export --reverse`) was given a file that a render did not write, with no embedded source and no Astryx markup. Nothing was written; don't add Astryx to such an app to export it: share the page with the app's own build instead (for a Vite app, a single-file build). Raised only by the experimental import and export commands.",
    },
    {
      value: 'ERR_RENDER_SOURCE_DAMAGED',
      stability: 'experimental',
      description:
        '`experimental import` (or `export --reverse`) refused the received file, and nothing was written: its embedded source was removed (a file a render wrote, with no Astryx components left to rebuild from), is cut short (also a file a render wrote that ends before it), or is damaged (not valid, a file does not match its checksum, or it names a CLI version that is not a release version), the page holds merge conflict markers, lists a path twice, carries a module, stylesheet or JSON file the page does not reach through its own imports, or an image, font or media file whose bytes are not one, or carries a file a render never embeds: a dotfile or dot-folder, anything under node_modules, a package manifest, lockfile or tool configuration, a file a test, story or benchmark runner would run, or any kind but a module, stylesheet, JSON file or image. Raised only by the experimental import and export commands.',
    },
    {
      value: 'ERR_RENDER_NEWER_FORMAT',
      stability: 'experimental',
      description:
        '`experimental import` (or `export --reverse`) was given a file in a newer render format than this CLI reads. Nothing was written. The message names the version of the CLI that wrote the file, which reads it. Raised only by the experimental import and export commands.',
    },
    {
      value: 'ERR_RENDER_SCRIPT',
      stability: 'experimental',
      description:
        "`render` could not build the page's script for the browser: a module the page loads needs Node (such as `fs` or `path`), or cannot be found or compiled for the browser. Nothing was written. The message names the module. Raised only by the experimental export command.",
    },
    {
      value: 'ERR_THEME_BAD_VALUE',
      stability: 'experimental',
      description:
        'A value does not fit what it sets: not a color for a color token, not a size for a size, a step (`more`/`less`) on something that is not a dial, or a word a dial does not take. Nothing was changed. No command uses it now: the experimental theme editor that used it was removed.',
    },
    {
      value: 'ERR_THEME_NO_MODE',
      stability: 'experimental',
      description:
        '`--mode light|dark` was given for something that cannot differ between light and dark: a size, a number, a font, or a property that is not a plain color, or a theme that has only one mode. Nothing was changed. No command uses it now: the experimental theme editor that used it was removed.',
    },
    {
      value: 'ERR_THEME_UNKNOWN_PART',
      stability: 'experimental',
      description:
        '`--on` names something that is not a themeable part or a family. Nothing was changed. No command uses it now: the experimental theme editor that used it was removed.',
    },
    {
      value: 'ERR_THEME_UNKNOWN_VARIANT',
      stability: 'experimental',
      description:
        '`--when` names a prop the part does not have, or a value that prop does not take. Nothing was changed. No command uses it now: the experimental theme editor that used it was removed.',
    },
    {
      value: 'ERR_THEME_UNKNOWN_STATE',
      stability: 'experimental',
      description:
        '`--state` names a state the part does not have. Nothing was changed. No command uses it now: the experimental theme editor that used it was removed.',
    },
    {
      value: 'ERR_THEME_PRIVATE_TOKEN',
      stability: 'experimental',
      description:
        'The setting names a variable private to a component (`--_...`), which a theme cannot set. Nothing was changed. No command uses it now: the experimental theme editor that used it was removed.',
    },
    {
      value: 'ERR_THEME_UNKNOWN_TOKEN',
      stability: 'experimental',
      description:
        'The setting names a design token that does not exist. Nothing was changed. No command uses it now: the experimental theme editor that used it was removed.',
    },
    {
      value: 'ERR_THEME_NO_EFFECT',
      stability: 'experimental',
      description:
        'The change could not take effect: neither the part nor any part inside it reads the token (or, for the whole theme, no part reads it). The suggestions name the token the part really reads and the property that sets it directly. Nothing was changed. No command uses it now: the experimental theme editor that used it was removed.',
    },
    {
      value: 'ERR_THEME_NOT_CHECKED',
      stability: 'experimental',
      description:
        "Not an error and never an exit code: the change is saved, but the components could not be rendered, so it was not checked against what they read and has no preview. The result carries it in `notChecked` with the cause, such as two copies of React (the app's and the one Core resolves). No command uses it now: the experimental theme editor that used it was removed.",
    },
    {
      value: 'ERR_THEME_BUSY',
      stability: 'experimental',
      description:
        'Another command is changing the same theme (or the same preview) and did not finish within 30 seconds. Commands on one theme run one after the other; nothing was changed. Run the command again. No command uses it now: the experimental theme editor that used it was removed.',
    },
    {
      value: 'ERR_THEME_UNKNOWN_THING',
      stability: 'experimental',
      description:
        'The thing to change is not a dial, a design token, or a CSS property. Nothing was changed. No command uses it now: the experimental theme editor that used it was removed.',
    },
    {
      value: 'ERR_THEME_NOT_SET',
      stability: 'experimental',
      description:
        '`editor undo <theme> <thing>` names a setting the theme does not have (with those `--on`, `--when`, `--state` and `--mode`). Nothing was changed. No command uses it now: the experimental theme editor that used it was removed.',
    },
    {
      value: 'ERR_THEME_NOTHING_TO_UNDO',
      stability: 'experimental',
      description:
        '`undo` found no earlier change to step back to. Nothing was changed. No command uses it now: the experimental theme editor that used it was removed.',
    },
  ],
};
