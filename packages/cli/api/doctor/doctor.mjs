// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Health-check engine for `astryx doctor`.
 *
 * Runs a series of diagnostic checks against the user's project and
 * environment, returning a structured report. Outside a project it checks the
 * computer instead (spec AST-081 FR4): the Node version, the release that
 * answered, the newest release the computer knows of, and whether the
 * computer-level agent text is present and current; no check fails because
 * the folder has no project. Each check is a small,
 * self-contained function that returns a {@link DoctorCheck} record, so
 * adding a new diagnostic is just appending a function to {@link SYNC_CHECKS}.
 *
 * The engine is intentionally side-effect-free: it only *reads* the
 * filesystem, environment, and package metadata. It never installs, writes,
 * or mutates anything. That makes it safe to run in CI as a gate (exit 1 on
 * any FAIL) and safe for AI agents to invoke with `--json`.
 *
 * Status semantics:
 *   - 'pass' — everything is healthy.
 *   - 'warn' — non-fatal; the setup works but could be improved.
 *   - 'fail' — something is broken and should be fixed (drives exit 1).
 *   - 'info' — purely informational; never affects exit code.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import {gatherCacheSummary} from '../../foundation/fs/gather-cache.mjs';
import {
  oldTranspileCacheDir,
  transpiledCacheDir,
} from '../../foundation/env/user-dirs.mjs';
import {SUBFOLDERS} from '../../foundation/fs/jiti-cache.mjs';

import {
  MIN_NODE_VERSION,
  isNodeVersionSupported,
} from '../../foundation/env/node-version.mjs';
import {
  AGENT_DOC_PATHS,
  holdsAstryxBlock,
} from '../../foundation/agent-docs/agent-doc-state.mjs';
import {
  agentDocsTargetDir,
  assertAgentDocsTarget,
  resolveAgentDocsRoot,
} from '../../foundation/agent-docs/agent-docs.mjs';
import {
  CLI_ROOT,
  findPackageRoot,
  findProjectCoreDir,
  findInstalledPackage,
} from '../../foundation/fs/paths.mjs';
import {
  explainPackageManager,
  formatCliCommand,
  getCliInvocation,
  guessCliInvocation,
  quoteCommandArgument,
} from '../../foundation/env/package-manager.mjs';
import {
  chooseDeclaredCliCommand,
  chooseDeclaredValue,
  declaredCliCommandsOf,
  declaredValuesOf,
} from '../../foundation/env/cli-command.mjs';
import {
  findConfigPath,
  Project,
  providerLedgerOf,
} from '../../foundation/config/project.mjs';
import {DocsCatalog} from '../../foundation/discovery/docs-discovery.mjs';
import {buildDocsIndexData} from '../../foundation/discovery/docs-section-key.mjs';
import {
  DOC_OUTPUT_BUDGET_BYTES,
  docsIndexBytes,
  oversizedDocSections,
} from '../../foundation/discovery/docs-output-budget.mjs';
import {
  builtinCatalog,
  compileTopic,
  docsLinkProblems,
  guideEntry,
  overlayLanguages,
  projectTree,
  templateLinkProblems,
} from '../docs/_adapter.mjs';
import {typedEdges} from '../docs/node/node.mjs';
import {detailView} from '../../foundation/doc-compiler/lenses.mjs';
import {isExperimentalTreeNode} from '../../foundation/doc-compiler/tree.mjs';
import {
  semverCompare,
  isValidSemver,
  satisfiesRange,
} from '../../foundation/env/semver.mjs';
import {
  checkAppThemes,
  checkThemes,
  moduleSpecifiers,
  stringValues,
  themeImportWiring,
  withProviderWiring,
} from './theme-checks.mjs';
import {
  availableLine,
  RUN_FROM_PROJECT,
  upgradeLine,
} from '../../foundation/release/notices.mjs';
import {
  COMPUTER_COMMAND,
  COMPUTER_INSTALL_STEP,
} from '../../foundation/agent-docs/computer-agent-text.mjs';
import {
  keptFileCheck,
  THEME_WIRING_CODEC,
  CORE_PROPS_CODEC,
  BUTTON_ACTIONS_CODEC,
  alignCommand,
  addCliCommandFor,
  dependencyInstallFor,
  computerAgentTextState,
  installCommandFor,
  insideProjectElsewhere,
  packageInstallCommand,
  packageInstallStep,
  projectCoreVersion,
  projectHasOwnCli,
  computerIntegrationsOutside,
  findIconImports,
  findIconPlaceholders,
  findButtonsWithoutAction,
  findUnknownCoreProps,
  iconFeatureGate,
  iconUseCommand,
  placeholderFixes,
  unlistedIconSets,
  computerIntegrationsToAdd,
  displayHomePath,
  outsideProject,
  releaseFacts,
  builtIntegrationPackages,
  authoringAudit,
  corePeerRange,
  isLocalThemeOwner,
  readThemeState,
  builtTargetOf,
  listProjectSourceFiles,
  readTextFile,
  doctorStylesheetImports,
  doctorStylesheetAtRules,
  doctorElementPropValues,
  doctorHtmlSetsScheme,
  doctorNotPageCode,
  doctorPageColorSignals,
  builtProjectRoot,
  readSkillPlaces,
} from './_adapter.mjs';
import {
  checkBuilt,
  linksCoreStylesheet,
  stylesheetLinkHrefs,
} from './built-checks.mjs';
import {coreOnlyDocNames} from '../../foundation/bases/core-docs.mjs';
import {coreBase} from '../../foundation/bases/core.mjs';
import {
  CLI_PROVIDER_ID,
  CORE_PROVIDER_ID,
} from '../../foundation/identity/providers.mjs';

/**
 * @typedef {'pass'|'warn'|'fail'|'info'} DoctorStatus
 *
 * @typedef {object} DoctorCheck
 * @property {string} id - Stable machine-readable id (e.g. 'node-version').
 * @property {string} label - Human-readable check name.
 * @property {DoctorStatus} status
 * @property {string} message - One-line result summary.
 * @property {string} [brief] - A short form of a long message, which text
 *   output prints in its place. It names the command that prints the whole
 *   message.
 * @property {string} [fix] - Actionable remediation, present when not 'pass'.
 *
 * @typedef {object} DoctorReport
 * @property {DoctorCheck[]} checks
 * @property {{pass: number, warn: number, fail: number, info: number}} summary
 *
 * @typedef {object} DoctorContext
 * @property {string} cwd - Directory to diagnose.
 * @property {string} nodeVersion - Running Node version.
 * @property {string|null} coreDir - Resolved core package directory, or null.
 * @property {import('../../foundation/bases/resolve.mjs').ActiveBase} [base]
 *   The base the project's run reads; Core when absent.
 * @property {boolean} [ownCli] - Whether the project installs its own CLI;
 *   false means the copy that started the run answered it (spec AST-081 FR2).
 * @property {string[]} [addedThemePackages] - Packages of the project's added
 *   themes, which `theme-core-peers` checks against Core
 * @property {string|null} [projectCore] - The Core release the project names
 *   (installed, else locked, else declared), as the daily hint reads it.
 * @property {string|null} configPath - Resolved astryx.config.mjs path, or null.
 * @property {import('./_adapter.mjs').SkillPlacesReport|null} [skillPlaces]
 *   The project's skill places, or null when they could not be read.
 * @property {import('../../foundation/integrations/integrations.mjs').LoadedIntegration[]|null} [integrations]
 *   Every integration the project loaded, or null when the project could not be
 *   read at all.
 * @property {DocsCatalog|null} [docsCatalog] - The topics a docs read sees.
 * @property {Array<{package?: string, code: string, message: string}>} [docsCatalogIssues]
 *   `invalid_doc` issues from the project's contributed docs.
 * @property {string|null} [docsCatalogError] - Why the project's docs catalog
 *   could not be built, when it could not.
 * @property {Array<{package: string, code: string, severity: 'warning'|'error', message: string}>|null} [integrationIssues]
 * @property {Array<{spec: string, error: string}>|null} [autolinkFailures]
 * @property {Array<{spec: string, label: string, error: string|null}>|null} [configuredIntegrations]
 *   Every name astryx.config lists, from the provider ledger: the package it
 *   reached (or failed to reach) and why loading failed, if it did. Set aside
 *   for a provider conflict, replaced by the package being authored, or
 *   repeated under another name all still count as configured.
 *   installed dependencies whose integration manifest could not be loaded
 *   Combined project-level integration issues, including cross-package template replacement warnings.
 * @property {Error|null} [configError] - Error thrown while resolving the config
 *   path (e.g. multiple config files present), surfaced by checkConfig as a FAIL.
 * @property {{sets: Array<{name: string, package: string, replacedKeys?: Array<{key: string, definition: string}>}>, withdrawn: Array<{name: string, package: string, reason: string}>, choice: {status: 'selected'|'none'|'ambiguous'|'missing'|'withdrawn', reason: string, configured?: string, set?: {name: string, package: string, data: {variants?: string[]}}, variant?: string, backups?: Array<{selector: string, status: 'selected'|'ambiguous'|'missing'|'withdrawn', reason: string}>, order?: Array<{name: string, package: string}>}}|null} [iconSets]
 *   The project's icon sets (AST-084 FR17), or null when they could not be
 *   read or the icon feature gate is off.
 *   Experimental: may change or be removed in a patch release.
 * @property {{found: Array<{file: string, line: number, column: number, component: 'Button' | 'IconButton', label: string | null, note: string | null}>, files: number, incomplete: boolean, domListener?: string}|null} [buttonActions]
 *   The Core buttons in the project's own source that do nothing when
 *   pressed, and how many source files were read; null outside a project on
 *   Core, or when the scan could not run.
 * @property {Array<{file: string, local: string, meanings: string[] | null, uses: number}>|null} [iconPlaceholders]
 *   Each file in the project's own source that uses the placeholder component
 *   the CLI writes for a missing icon, read only where the icon feature gate
 *   is on; null otherwise.
 *   Experimental: may change or be removed in a patch release.
 * @property {Array<{file: string, imports: Array<{line: number, module: string, export: string, why: 'unlisted'|'earlier'|'unresolved', set: string|null, definitions: string[], replacement: {set: string, module: string, export: string}|null}>}>|null} [iconImports]
 *   Each file in the project's own source with icon imports that do not
 *   match its icon sets, read only when the placeholders are; null otherwise.
 *   Experimental: may change or be removed in a patch release.
 * @property {{found: import('../../foundation/discovery/unknown-core-props.mjs').UnknownCoreProp[], uses: number, skipped: string | null}|null} [coreProps]
 *   The props the project's own source gives Core components that they do
 *   not take, with how many props it read, or why it checked none; null when
 *   the project reads no Core or the scan failed.
 * @property {string|null} [projectError] - Why the CLI could not load the
 *   project from its config, when it could not. Checks that need the loaded
 *   project quote it when they skip, so a skip says what was found.
 */

/* ── helpers ──────────────────────────────────────────────────────────── */

/**
 * Safely read + parse a package.json. Returns null on any failure.
 * @param {string} pkgPath
 * @returns {Record<string, any>|null}
 */
function readPkg(pkgPath) {
  try {
    return JSON.parse(fs.readFileSync(pkgPath, 'utf-8'));
  } catch {
    return null;
  }
}

/**
 * Packages that own the project's added themes (local themes excluded); empty
 * when the project manages no themes or its theme state cannot be read.
 * @param {string} cwd
 * @returns {string[]}
 */
function addedThemePackages(cwd) {
  try {
    return Object.values(readThemeState(cwd).themes ?? {}).filter(
      owner => typeof owner === 'string' && !isLocalThemeOwner(owner),
    );
  } catch {
    return [];
  }
}

/**
 * Read the version of an installed package from a resolved directory.
 * @param {string|null} dir
 * @returns {string|null}
 */
function pkgVersion(dir) {
  if (!dir) return null;
  const pkg = readPkg(path.join(dir, 'package.json'));
  return pkg?.version ?? null;
}

/**
 * The first line of an error message, bounded for a one-line check message.
 * @param {string} message
 * @returns {string}
 */
function firstLine(message) {
  return String(message).split('\n')[0].slice(0, 300);
}

/**
 * The message of a check that needs the loaded project and could not have it.
 * It carries the reason the CLI gave, so the line says what Doctor found
 * instead of only that it did not look.
 * @param {DoctorContext} ctx
 * @param {string} what
 * @returns {string}
 */
function skippedBecause(ctx, what) {
  return ctx.projectError
    ? `Skipped — ${what}: ${firstLine(ctx.projectError)}`
    : `Skipped — ${what}.`;
}

/** Integrations one message names before it counts the rest. */
const NAMED_INTEGRATIONS = 10;

/**
 * @param {Array<{name?: string, __spec?: string}>} integrations
 * @returns {string}
 */
function nameIntegrations(integrations) {
  const names = integrations.map(
    integration => integration.name ?? integration.__spec ?? '(integration)',
  );
  return names.length <= NAMED_INTEGRATIONS
    ? names.join(', ')
    : `${names.slice(0, NAMED_INTEGRATIONS).join(', ')} and ${names.length - NAMED_INTEGRATIONS} more`;
}

/**
 * The project's root: the folder of its config, else of the nearest
 * package.json above the working directory (where the config is looked for),
 * else the working directory.
 * @param {DoctorContext} ctx
 * @returns {string}
 */
function projectRootOf(ctx) {
  if (ctx.configPath) return path.dirname(ctx.configPath);
  let dir = ctx.cwd;
  for (let i = 0; i < 50; i++) {
    if (fs.existsSync(path.join(dir, 'package.json'))) return dir;
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return ctx.cwd;
}

/* ── individual checks ────────────────────────────────────────────────── */

/**
 * The path `doctor --built` checks for paths given to `doctor` as words, or
 * null when they are not paths it can check: the path itself when there is
 * one, else the project folder that holds them all.
 * @param {string[]} paths
 * @param {{cwd?: string}} [options]
 * @returns {string | null}
 */
export function builtTarget(paths, {cwd = process.cwd()} = {}) {
  return builtTargetOf(cwd, paths);
}

/**
 * Check 1 — running Node version meets the CLI's minimum.
 * @param {DoctorContext} ctx
 * @returns {DoctorCheck}
 */
export function checkNodeVersion(ctx) {
  const supported = isNodeVersionSupported(ctx.nodeVersion);
  return {
    id: 'node-version',
    label: 'Node.js version',
    status: supported ? 'pass' : 'fail',
    message: supported
      ? `Node v${ctx.nodeVersion} meets the minimum (>=${MIN_NODE_VERSION}).`
      : `Node v${ctx.nodeVersion} is below the required minimum (>=${MIN_NODE_VERSION}).`,
    ...(supported
      ? {}
      : {fix: `Upgrade Node.js to >=${MIN_NODE_VERSION} and re-run.`}),
  };
}

/**
 * An install step as fix text: the line in backticks, then its note.
 * @param {{line: string, note: string | null}} step
 */
function stepText({line, note}) {
  return note ? `\`${line}\` (${note})` : `\`${line}\``;
}

/**
 * The fix text for peers to install: the project's integration guidance when
 * it gives one, followed by the versions the peers need, else one install
 * command with each range.
 * @param {string} cwd
 * @param {string[]} names every peer to install, by name
 * @param {string[]} targets the same peers, each with its range when it has one
 * @returns {string}
 */
function peerInstallText(cwd, names, targets) {
  const {installGuidance} = packageInstallCommand(names, cwd);
  if (installGuidance) {
    const versioned = targets.filter(t => !names.includes(t));
    return versioned.length
      ? `\`${installGuidance}\`, at these versions: ${versioned.join(', ')}`
      : `\`${installGuidance}\``;
  }
  return stepText(packageInstallStep(targets, cwd));
}

/**
 * Check 2 — @astryxdesign/core is installed and resolvable from the project.
 * @param {DoctorContext} ctx
 * @returns {DoctorCheck}
 */
export function checkCoreInstalled(ctx) {
  const found = Boolean(ctx.coreDir);
  const version = pkgVersion(ctx.coreDir);
  // A project that lists Core but has not installed its dependencies, as a
  // fresh clone, gets Core by installing them: adding Core would install
  // another release and replace the version the project lists.
  const install = found
    ? null
    : dependencyInstallFor(ctx.cwd, '@astryxdesign/core');
  return {
    id: 'core-installed',
    label: '@astryxdesign/core installed',
    status: found ? 'pass' : 'fail',
    message: found
      ? `@astryxdesign/core resolved${version ? ` (v${version})` : ''}.`
      : '@astryxdesign/core could not be resolved from this project.',
    ...(found
      ? {}
      : {
          fix: install
            ? `Install the project's dependencies: \`${install}\`.`
            : `Install the design system: ${stepText(packageInstallStep(['@astryxdesign/core'], ctx.cwd))}.`,
        }),
  };
}

/** Core's component styles, the stylesheet an Astryx app imports once. */
const CORE_STYLESHEET = '@astryxdesign/core/astryx.css';

/** Config files a build that compiles Core from source names its plugin in. */
const SOURCE_BUILD_CONFIGS = [
  {stem: 'next.config', plugin: 'withAstryx()'},
  {stem: 'vite.config', plugin: 'astryxStylex()'},
];

/** The extensions those config files take. */
const CONFIG_EXTENSIONS = ['.js', '.mjs', '.cjs', '.ts', '.mts', '.cts'];

/** The PostCSS config files PostCSS reads in JSON. */
const POSTCSS_JSON_CONFIGS = ['.postcssrc', '.postcssrc.json'];

/** @param {string} name */
function namesBuildPackage(name) {
  return (
    name === '@astryxdesign/build' || name.startsWith('@astryxdesign/build/')
  );
}

/**
 * Every string in a JSON value, object keys included.
 * @param {unknown} value
 * @returns {string[]}
 */
function jsonStrings(value) {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap(jsonStrings);
  if (value && typeof value === 'object') {
    return Object.entries(value).flatMap(([key, child]) => [
      key,
      ...jsonStrings(child),
    ]);
  }
  return [];
}

/**
 * The PostCSS config file that loads a plugin of `@astryxdesign/build`, which
 * compiles Core's styles into the stylesheet's `@stylex;` rule, or null. A
 * JavaScript or TypeScript config names it as a string (an import, a
 * `require()` or a `plugins` key); a JSON config, or `package.json`'s
 * `postcss` field, as a key or a value.
 * @param {string} root
 * @returns {string | null}
 */
function postcssConfigLoadingBuild(root) {
  for (const extension of CONFIG_EXTENSIONS) {
    const name = `postcss.config${extension}`;
    for (const config of [name, `.postcssrc${extension}`]) {
      let source;
      try {
        source = readTextFile(path.join(root, config));
      } catch {
        continue;
      }
      if (!source.includes('@astryxdesign/build')) continue;
      try {
        if ([...stringValues(source)].some(namesBuildPackage)) return config;
      } catch {
        // A config that does not parse names no plugin.
      }
    }
  }
  for (const config of [...POSTCSS_JSON_CONFIGS, 'package.json']) {
    let value;
    try {
      value = JSON.parse(readTextFile(path.join(root, config)));
    } catch {
      continue;
    }
    const postcss = config === 'package.json' ? value?.postcss : value;
    if (jsonStrings(postcss).some(namesBuildPackage)) return config;
  }
  return null;
}

/**
 * How an app compiles Core's styles from its source with
 * `@astryxdesign/build`, so it loads no `astryx.css`: a `next.config` or
 * `vite.config` that imports the build's plugin (`withAstryx()`,
 * `astryxStylex()`), a stylesheet with the `@astryx;` rule the Next.js
 * PostCSS plugin writes the compiled rules into, or one with the `@stylex;`
 * rule while the PostCSS config loads the build's plugin. An `@stylex;` rule
 * alone is the app's own StyleX, which still needs Core's prebuilt styles.
 * Null when it does none of these.
 * @param {string} root
 * @returns {string | null}
 */
export function sourceBuildSetup(root) {
  for (const {stem, plugin} of SOURCE_BUILD_CONFIGS) {
    for (const extension of CONFIG_EXTENSIONS) {
      const file = path.join(root, `${stem}${extension}`);
      let source;
      try {
        source = readTextFile(file);
      } catch {
        continue;
      }
      if (!source.includes('@astryxdesign/build')) continue;
      try {
        if (
          [...moduleSpecifiers(source)].some(
            specifier =>
              specifier === '@astryxdesign/build' ||
              specifier.startsWith('@astryxdesign/build/'),
          )
        ) {
          return `${plugin} in ${stem}${extension}`;
        }
      } catch {
        // A config that does not parse names no plugin.
      }
    }
  }
  for (const file of listProjectSourceFiles(root, '', {stylesheets: true})) {
    if (!file.endsWith('.css')) continue;
    let css;
    try {
      css = readTextFile(file);
    } catch {
      continue;
    }
    if (!/@(?:astryx|stylex)\s*;/iu.test(css)) continue;
    const rules = doctorStylesheetAtRules(css);
    const where = path.relative(root, file) || file;
    if (rules.has('astryx')) return `the \`@astryx;\` rule in ${where}`;
    if (rules.has('stylex')) {
      const config = postcssConfigLoadingBuild(root);
      if (config) {
        return `the \`@stylex;\` rule in ${where}, with @astryxdesign/build in ${config}`;
      }
    }
  }
  return null;
}

/**
 * {@link sourceBuildSetup} for a project folder, or null without one.
 * @param {string | null} root
 * @returns {string | null}
 */
function sourceBuildOf(root) {
  return root ? sourceBuildSetup(root) : null;
}

/**
 * The first project file that loads one of Core's stylesheets (its component
 * styles unless `spec` names another): a stylesheet that `@import`s it, a
 * module that imports it, or a page that `links` it. Each is read as a
 * syntax tree or its tags, so comments never count. A file `skip` names
 * never counts. With `markup`, an `.astro` or `.mdx` page that imports it
 * or links it counts too.
 * @param {string} root
 * @param {string} [spec]
 * @param {(page: string) => boolean} [links]
 * @param {{skip?: (file: string) => boolean, markup?: boolean}} [options]
 * @returns {{file: string | null, unparsed: number}}
 */
function coreStylesheetLoad(
  root,
  spec = CORE_STYLESHEET,
  links = linksCoreStylesheet,
  {skip = () => false, markup = false} = {},
) {
  let unparsed = 0;
  for (const file of listProjectSourceFiles(root, '', {
    stylesheets: true,
    pages: true,
    markup,
  })) {
    if (skip(file)) continue;
    let source;
    try {
      source = readTextFile(file);
    } catch {
      continue;
    }
    if (!source.includes(path.posix.basename(spec))) continue;
    if (file.endsWith('.css')) {
      if (doctorStylesheetImports(source).has(spec)) {
        return {file, unparsed};
      }
      continue;
    }
    if (/\.html?$/u.test(file)) {
      if (links(source)) return {file, unparsed};
      continue;
    }
    if (/\.(?:astro|mdx)$/u.test(file)) {
      const page = pageText(file, source);
      const text = page.markup.replace(
        /<!--[\s\S]*?-->|\/\*[\s\S]*?\*\//gu,
        ' ',
      );
      const imported = new RegExp(
        `^\\s*import\\s+(?:[^'"\\n]*\\s+from\\s+)?['"]${spec.replace(/[./]/gu, '\\$&')}['"]`,
        'mu',
      );
      if (links(text) || imported.test(page.imports)) return {file, unparsed};
      continue;
    }
    try {
      if (moduleSpecifiers(source).has(spec)) {
        return {file, unparsed};
      }
    } catch {
      unparsed += 1;
    }
  }
  return {file: null, unparsed};
}

/**
 * The app loads Core's component styles. Without them, Astryx components
 * render unstyled, and nothing else fails: the build passes and the page
 * loads. An app that loads none but compiles Core's styles from source is
 * not checked. Read from the project's own source, stylesheets and pages,
 * never run.
 * @param {DoctorContext} ctx
 * @returns {DoctorCheck | null}
 */
export function checkCoreStylesheets(ctx) {
  if (!ctx.coreDir) return null;
  const root = projectRootOf(ctx);
  const label = "Core's component styles loaded";
  const {file, unparsed} = coreStylesheetLoad(root);
  if (file) {
    return {
      id: 'core-stylesheets',
      label,
      status: 'pass',
      message: `${path.relative(root, file) || file} loads ${CORE_STYLESHEET}, Core's component styles.`,
    };
  }
  const setup = sourceBuildSetup(root);
  if (setup) {
    return {
      id: 'core-stylesheets',
      label,
      status: 'info',
      message: `Not checked: this app compiles Core's styles from source (${setup}), so it does not need ${CORE_STYLESHEET}.`,
    };
  }
  return {
    id: 'core-stylesheets',
    label,
    status: 'warn',
    message: `Found nothing in project source, stylesheets or pages that imports or links ${CORE_STYLESHEET}, Core's component styles. Without them, Astryx components render unstyled.${unparsed ? ` ${unparsed} source file(s) that name it could not be parsed.` : ''}`,
    fix: "Import Core's stylesheets once, in the app's global stylesheet: `@import '@astryxdesign/core/reset.css';` then `@import '@astryxdesign/core/astryx.css';`. Or import both in the app's entry module, reset.css first.",
  };
}

const RESET_STYLESHEET = '@astryxdesign/core/reset.css';

/**
 * A page's link to Core's reset, from a package CDN or an installed copy.
 * Core ships the file in `src/`.
 */
const RESET_STYLESHEET_HREF =
  /@astryxdesign\/core(?:@[^/"'\s]+)?\/(?:(?:src|dist)\/)?reset\.css(?:[?#"'\s]|$)/u;

/**
 * Markup that gives `<html>` a fixed scheme: a `data-theme` of `light` or
 * `dark` (which reset.css maps), or a value the app's code picks; or an
 * inline `color-scheme` of `light` or `dark`. The `data-theme` value is
 * captured, because the reset matches it in lowercase only.
 */
const HTML_DATA_THEME =
  /<html\b[^>]*\b(?:data-theme\s*=\s*(?:(?<q>["'])(?<theme>light|dark)\k<q>|\{\s*(?:(?<q2>["'`])(?<theme2>light|dark)\k<q2>\s*\}|[^"'`\s}]))|style\s*=[^>]*color-?scheme["']?\s*:\s*["']?(?:only\s+)?(?:light|dark)(?:\s+only)?\s*(?:["';}]|$))/giu;

/**
 * Whether page markup gives `<html>` a fixed scheme (see HTML_DATA_THEME).
 * @param {string} markup
 */
function markupFixesScheme(markup) {
  for (const match of markup.matchAll(HTML_DATA_THEME)) {
    const theme = match.groups?.theme ?? match.groups?.theme2;
    if (theme === undefined || theme === 'light' || theme === 'dark') {
      return true;
    }
  }
  return false;
}

/**
 * Markdown text without its fenced code blocks, as CommonMark reads them: a
 * fence opens with three or more backticks or tildes at any indent (a
 * backtick run followed by another backtick on its line is a code span, not
 * a fence), and closes with a run of the same character at least as long,
 * or at the end.
 * @param {string} source
 */
function withoutFences(source) {
  /** @type {string[]} */
  const kept = [];
  /** @type {string | null} */
  let fence = null;
  for (const line of source.split(/\r?\n/u)) {
    const opener = /^[ \t]*(`{3,}|~{3,})(.*)$/u.exec(line);
    const run = opener?.[1];
    if (fence === null) {
      if (run && !(run[0] === '`' && opener[2].includes('`'))) fence = run;
      else kept.push(line);
    } else if (
      run &&
      run[0] === fence[0] &&
      run.length >= fence.length &&
      line.trim() === run
    ) {
      fence = null;
    }
  }
  return kept.join('\n');
}

/**
 * The text of an `.astro` or `.mdx` page that is the page itself: an Astro
 * page's frontmatter and markup, an MDX page without its fenced code
 * samples (at any indent, as in a list item) and inline code.
 * @param {string} file
 * @param {string} source
 * @returns {{imports: string, markup: string}}
 */
function pageText(file, source) {
  if (file.endsWith('.astro')) {
    const front = /^---\r?\n([\s\S]*?)\r?\n---/u.exec(source);
    return {
      imports: front ? front[1] : '',
      markup: front ? source.slice(front[0].length) : source,
    };
  }
  const text = withoutFences(source).replace(/`[^`\n]*`/gu, ' ');
  return {imports: text, markup: text};
}

/** next-themes, whose provider writes the resolved scheme to `<html>`. */
const NEXT_THEMES = new Set(['next-themes']);

/**
 * Whether a project file is no page of the app: test, story or fixture code,
 * Storybook's own config, whose `Theme` and stylesheets style stories, or
 * build output (`out/`, `storybook-static/`, `.output/`, `.vercel/`), which
 * holds Core's compiled stylesheets.
 * @param {string} root
 * @param {string} file
 */
function notAppPage(root, file) {
  const relative = path.relative(root, file).split(path.sep).join('/');
  return (
    doctorNotPageCode(relative) ||
    /(?:^|\/)(?:\.storybook|storybook-static|out|\.output|\.vercel)\//u.test(
      relative,
    )
  );
}

/** The modules Core's `Theme` provider is imported from. */
const THEME_SOURCES = new Set([
  '@astryxdesign/core',
  '@astryxdesign/core/theme',
]);

/**
 * The first project file whose markup sets the page's scheme: an `<html>`
 * element with a `data-theme` that reset.css maps to `color-scheme` or an
 * inline `color-scheme`, a next-themes `ThemeProvider` that writes the
 * scheme to `<html>` (unless `enableColorScheme={false}`), or the
 * outermost Core `Theme` of a module with `mode` `light`, `dark` or a value
 * the app's state picks. Only the root `Theme` sets `data-theme` on
 * `<html>`, and it finds out it is the root when it runs, so a `Theme`
 * inside another `Theme` of the same module never counts. Comments, test,
 * story and fixture files, and Storybook's config never count. Modules, and
 * MDX pages that parse as JSX, are read as JSX trees; `.html`, `.astro` and
 * `.mdx` pages are also matched as text for `<html>`.
 * @param {string} root
 * @returns {string | null}
 */
function markupSchemeFile(root) {
  for (const file of listProjectSourceFiles(root, '', {
    pages: true,
    markup: true,
  })) {
    if (notAppPage(root, file)) continue;
    let source;
    try {
      source = readTextFile(file);
    } catch {
      continue;
    }
    if (/\.(?:html?|astro|mdx)$/u.test(file)) {
      const page = /\.(?:astro|mdx)$/u.test(file)
        ? pageText(file, source).markup
        : source;
      const markup = page.replace(
        /<!--[\s\S]*?-->|\/\*[\s\S]*?\*\/|(^|[^:])\/\/[^\n]*/gu,
        '$1 ',
      );
      if (
        /data-theme|color-?scheme/iu.test(source) &&
        markupFixesScheme(markup)
      ) {
        return file;
      }
      if (!file.endsWith('.mdx')) continue;
    }
    if (
      /data-theme|color-?scheme/iu.test(source) &&
      doctorHtmlSetsScheme(file)
    ) {
      return file;
    }
    if (
      source.includes('next-themes') &&
      doctorElementPropValues(file, {
        sources: NEXT_THEMES,
        name: 'ThemeProvider',
        prop: 'enableColorScheme',
      }).some(value => value !== false)
    ) {
      return file;
    }
    if (
      !source.includes('@astryxdesign/core') ||
      !source.includes('Theme') ||
      !source.includes('mode')
    ) {
      continue;
    }
    const modes = doctorElementPropValues(file, {
      sources: THEME_SOURCES,
      name: 'Theme',
      prop: 'mode',
      outermost: true,
    });
    if (
      modes.some(mode => mode === true || mode === 'light' || mode === 'dark')
    ) {
      return file;
    }
  }
  return null;
}

/**
 * The project file that loads a theme package's CSS (a stylesheet or module
 * import, or a page link) whose built bundle sets
 * `:root { color-scheme: light dark; }` (a two-mode theme). Only theme
 * packages the project depends on are read.
 * @param {string} root
 * @param {(file: string) => boolean} skip
 * @returns {{file: string, spec: string} | null}
 */
function twoModeThemeLoad(root, skip) {
  /** @type {{dependencies?: Record<string, string>, devDependencies?: Record<string, string>}} */
  let manifest;
  try {
    manifest = JSON.parse(readTextFile(path.join(root, 'package.json')));
  } catch {
    manifest = {};
  }
  const names = Object.keys({
    ...manifest.dependencies,
    ...manifest.devDependencies,
  }).filter(name => /^@astryxdesign\/theme-[\w-]+$/u.test(name));
  for (const name of names) {
    const dir = findInstalledPackage(root, name);
    let built;
    try {
      built = dir ? readTextFile(path.join(dir, 'dist/theme.css')) : '';
    } catch {
      built = '';
    }
    if (!built.includes(':root { color-scheme: light dark; }')) continue;
    const spec = `${name}/theme.css`;
    const {file} = coreStylesheetLoad(
      root,
      spec,
      page => stylesheetLinkHrefs(page).some(href => href.includes(spec)),
      {skip, markup: true},
    );
    if (file) return {file, spec};
  }
  return null;
}

/**
 * The page's color scheme matches the colors the app paints. Core's reset
 * sets `color-scheme: light dark`, so the page follows the OS light/dark
 * setting: in OS dark mode, text with no color of its own turns light. An
 * app whose own colors are fixed light ones, or switch on a dark class,
 * then shows light text on light surfaces. Read from the project's own
 * stylesheets and the stylesheets they import (never Astryx's or
 * Tailwind's), and from its markup; never run.
 * @param {DoctorContext} ctx
 * @returns {DoctorCheck | null}
 */
export function checkPageColorScheme(ctx) {
  if (!ctx.coreDir) return null;
  const root = projectRootOf(ctx);
  const {file: reset} = coreStylesheetLoad(
    root,
    RESET_STYLESHEET,
    page =>
      stylesheetLinkHrefs(page).some(href => RESET_STYLESHEET_HREF.test(href)),
    {skip: file => notAppPage(root, file), markup: true},
  );
  // A two-mode theme's CSS sets the page's scheme as reset.css does.
  const theme = reset
    ? null
    : twoModeThemeLoad(root, file => notAppPage(root, file));
  const loader = reset ? {file: reset, spec: RESET_STYLESHEET} : theme;
  if (!loader) return null;
  const id = 'page-color-scheme';
  const label = "Page color scheme matches the app's colors";
  const shown = (/** @type {string} */ file) => {
    const at = file.lastIndexOf(`${path.sep}node_modules${path.sep}`);
    return at === -1
      ? path.relative(root, file) || file
      : file
          .slice(at + '/node_modules/'.length)
          .split(path.sep)
          .join('/');
  };
  const where = (/** @type {{file: string, line: number}} */ place) =>
    `${shown(place.file)}:${place.line}`;
  const loads = `${shown(loader.file)} loads ${loader.spec}, which makes the page follow the OS light/dark setting.`;
  const signals = doctorPageColorSignals(
    listProjectSourceFiles(root, '', {stylesheets: true}).filter(
      file => file.endsWith('.css') && !notAppPage(root, file),
    ),
  );
  if (signals.scheme) {
    return {
      id,
      label,
      status: 'pass',
      message: `${where(signals.scheme)} sets the page's color-scheme.`,
    };
  }
  const markup = markupSchemeFile(root);
  if (markup) {
    return {
      id,
      label,
      status: 'pass',
      message: `${shown(markup)} sets the page's scheme in its markup.`,
    };
  }
  if (signals.darkClass) {
    return {
      id,
      label,
      status: 'warn',
      message: `${loads} The app's colors switch on a dark class (${where(signals.darkClass)}), so in OS dark mode its text can turn light on its light surfaces.`,
      fix: "Add `:where(html:not([data-theme])) { color-scheme: light; } .dark { color-scheme: dark; }` after the imports, using the app's own dark class on <html>, or render the root Theme with the app's mode.",
    };
  }
  if (signals.followsOs) {
    return {
      id,
      label,
      status: 'pass',
      message: `${loads} The app's own colors follow it too (${where(signals.followsOs)}).`,
    };
  }
  if (signals.lightSurface) {
    return {
      id,
      label,
      status: 'warn',
      message: `${loads} The app paints fixed light colors (${where(signals.lightSurface)}), so in OS dark mode its text can turn light on them.`,
      fix: 'Add `:where(html:not([data-theme])) { color-scheme: light; }` after the imports, or render the root Theme with `mode="light"`. To support dark mode instead, give those colors dark values with light-dark().',
    };
  }
  return {
    id,
    label,
    status: 'pass',
    message: `${loads} The app's stylesheets paint no fixed light colors of their own.`,
  };
}

/**
 * The active base is installed and resolvable, in a project whose base is
 * not Core. A project on Core has {@link checkCoreInstalled} instead.
 * @param {DoctorContext} ctx
 * @returns {DoctorCheck | null}
 */
export function checkBaseInstalled(ctx) {
  if (ctx.base == null || ctx.base.core) return null;
  const {name, version} = ctx.base;
  return {
    id: 'base-installed',
    label: `${name} installed`,
    status: 'pass',
    message: `${name}, the active base, resolved${version ? ` (v${version})` : ''}.`,
  };
}

/**
 * Check 3 — installed @astryxdesign/core is in step with @astryxdesign/cli (major/minor drift).
 * @param {DoctorContext} ctx
 * @returns {DoctorCheck}
 */
export function checkVersionAlignment(ctx) {
  // A project with no CLI of its own and no Core installed yet (a fresh
  // clone) is compared by the Core it locks or declares, as the daily hint
  // compares it (spec AST-081 FR2).
  const coreVersion =
    pkgVersion(ctx.coreDir) ??
    (ctx.ownCli === false ? (ctx.projectCore ?? null) : null);
  const cliPkg = readPkg(path.join(CLI_ROOT, 'package.json'));
  const cliVersion = cliPkg?.version ?? null;

  if (!coreVersion || !cliVersion) {
    return {
      id: 'version-alignment',
      label: '@astryxdesign/core <-> @astryxdesign/cli alignment',
      status: 'info',
      message:
        'Skipped — could not read both @astryxdesign/core and @astryxdesign/cli versions.',
    };
  }

  // A monorepo/linked install often pins a non-semver range like `workspace:*`
  // or `link:...`. `'workspace:*'.split('.').map(Number)` yields NaN, and
  // `NaN !== cliMajor` is always true — that produced a spurious drift WARN
  // with a `NaN.undefined.x` fix string. If either version isn't real semver,
  // there's nothing to compare: skip.
  if (!isValidSemver(coreVersion) || !isValidSemver(cliVersion)) {
    return {
      id: 'version-alignment',
      label: '@astryxdesign/core <-> @astryxdesign/cli alignment',
      status: 'info',
      message:
        `Skipped — @astryxdesign/core v${coreVersion} / @astryxdesign/cli ` +
        `v${cliVersion} are not both comparable semver.`,
    };
  }

  // A project with no CLI of its own is answered by the copy that started
  // the run (spec AST-081 FR2): say so, and how to add the CLI at Core's
  // version.
  if (ctx.ownCli === false) {
    // The same comparison as the daily hint: the CLI against the Core the
    // run reads (spec AST-081 FR2). The command adds the CLI in the project
    // spec:AST-040 FR9 defines; from a folder inside it whose package.json
    // is not the project's, or in no project, the fix says how to reach one.
    const add = addCliCommandFor(ctx.cwd, coreVersion);
    const matches = coreVersion === cliVersion;
    const lead = add?.declared
      ? 'To install the CLI this project declares'
      : matches
        ? 'To pin it for the team and CI'
        : 'To match';
    const fix = add
      ? `${lead}, run: ${add.command}.`
      : matches
        ? null
        : NO_PROJECT_FIX;
    return {
      id: 'version-alignment',
      label: '@astryxdesign/core <-> @astryxdesign/cli alignment',
      status: matches ? 'info' : 'warn',
      message: matches
        ? `This project has no Astryx CLI installed; CLI ${cliVersion}, the one you started, answered and matches its Core.`
        : `This project has no Astryx CLI installed; CLI ${cliVersion}, the one you started, answered while its Core is ${coreVersion}.`,
      ...(fix ? {fix} : {}),
    };
  }
  // The project's own CLI answers this project whatever its version
  // (spec AST-081 FR2), so any difference means templates, docs, and agent
  // text come from one release and components from another.
  const drift = coreVersion !== cliVersion;
  return {
    id: 'version-alignment',
    label: '@astryxdesign/core <-> @astryxdesign/cli alignment',
    status: drift ? 'warn' : 'pass',
    message: drift
      ? `This project's CLI ${cliVersion} answers it, but its Core is ${coreVersion}: templates, docs, and agent text come from CLI ${cliVersion}, components from Core ${coreVersion}.`
      : `@astryxdesign/core v${coreVersion} is in step with @astryxdesign/cli v${cliVersion}.`,
    ...(drift ? alignFix(ctx.cwd, cliVersion, coreVersion) : {}),
  };
}

/**
 * The fix for a CLI and Core on different releases, when a command fits.
 * @param {string} cwd
 * @param {string} cli
 * @param {string} core
 * @returns {{fix?: string}}
 */
function alignFix(cwd, cli, core) {
  // From a folder inside a project whose package.json is not the project's,
  // aligning the project would leave this warning in place, so no command
  // fits there (alignCommand returns none): point at the project instead.
  const command = alignCommand(cwd, cli, core);
  return {fix: command ? `To align them, run: ${command}.` : NO_PROJECT_FIX};
}

/**
 * The fix where no install command fits: the folder's package.json is not an
 * Astryx project's (spec AST-040 FR9), and adding there would make it one.
 */
const NO_PROJECT_FIX = RUN_FROM_PROJECT;

/**
 * Check 5 — astryx.config.mjs (if present) loads and has a valid shape.
 * @param {DoctorContext} ctx
 * @returns {Promise<DoctorCheck>}
 */
export async function checkConfig(ctx) {
  // A resolution error (e.g. multiple astryx.config.* files) is exactly the
  // kind of setup problem doctor should report — not crash on.
  if (ctx.configError) {
    return {
      id: 'config',
      label: 'astryx.config.mjs',
      status: 'fail',
      message: ctx.configError.message,
      fix: 'Keep exactly one astryx.config.{ts,mjs,js} at your project root.',
    };
  }
  if (!ctx.configPath) {
    return {
      id: 'config',
      label: 'astryx.config.mjs',
      status: 'info',
      message: 'No astryx.config.mjs found — using defaults.',
    };
  }

  // Project.load swallows nothing — it surfaces a genuine load failure — but
  // the config check wants to report a bad default export precisely, so we
  // re-import directly to surface a genuine load failure as a FAIL.
  try {
    const {pathToFileURL} = await import('node:url');
    const mod = await import(pathToFileURL(ctx.configPath).href);
    const config = mod.default;
    if (
      config !== undefined &&
      (typeof config !== 'object' || config === null)
    ) {
      return {
        id: 'config',
        label: 'astryx.config.mjs',
        status: 'fail',
        message: `astryx.config.mjs default export is not an object (got ${typeof config}).`,
        fix: 'Export a default object from astryx.config.mjs, e.g. `export default { integrations: [] };`.',
      };
    }
    // Importing is not the whole test: the CLI also validates the config, and
    // a config it rejects leaves every project-aware command without the
    // project. Doctor is the CI gate, so that fails.
    if (ctx.projectError) {
      return {
        id: 'config',
        label: 'astryx.config.mjs',
        status: 'fail',
        message: `astryx.config.mjs loads, but the CLI could not load the project from it: ${firstLine(ctx.projectError)}`,
        fix: `Fix what the message names. \`${formatCliCommand('docs authoring config', ctx.cwd)}\` lists every field astryx.config accepts.`,
      };
    }
    return {
      id: 'config',
      label: 'astryx.config.mjs',
      status: 'pass',
      message: `astryx.config.mjs loaded cleanly (${path.relative(ctx.cwd, ctx.configPath) || ctx.configPath}).`,
    };
  } catch (err) {
    return {
      id: 'config',
      label: 'astryx.config.mjs',
      status: 'fail',
      message: `astryx.config.mjs failed to load: ${/** @type {any} */ (err).message}`,
      fix: 'Fix the syntax/runtime error in astryx.config.mjs so it imports cleanly.',
    };
  }
}

/**
 * Why no integration is implicitly linked, from what actually loaded. A
 * configured integration is named in astryx.config; the package's own manifest
 * loads as itself (`__local`). Only the first may be described as named in
 * astryx.config: a package with no config that loads its own manifest has no
 * config file to name it.
 *
 * @param {Array<{name?: string, __local?: boolean}>} integrations loaded, none
 *   autolinked and none that failed to load
 * @returns {string}
 */
function describeNoImplicit(integrations) {
  const own = integrations.filter(integration => integration.__local);
  const configured = integrations.length - own.length;
  const ownNames = own
    .map(integration => integration.name ?? 'this package')
    .join(', ');
  if (own.length === 0)
    return 'None — every loaded integration is named in astryx.config.';
  if (configured === 0)
    return `None — the only loaded integration is this package's own manifest (${ownNames}).`;
  return `None — every loaded integration is named in astryx.config or is this package's own manifest (${ownNames}).`;
}

/**
 * Check 6 — integrations that are loaded without an astryx.config entry.
 *
 * The CLI autolinks an installed dependency that ships an
 * `astryx.integration.*` manifest, so a project can be getting components,
 * templates, themes, docs and codemods from a package nothing in the project mentions.
 * Two questions follow, and this line is the answer to both:
 *
 *   - "Why can the CLI see this?" — asked by an author who greps the project
 *     for the package name and finds nothing. Reading our source should not be
 *     part of that answer.
 *   - "Can I delete this dependency?" — asked by an unused-dependency sweep,
 *     which decides by looking for source imports. In exactly this population
 *     there are none: the manifest is the whole link. Naming the dependency
 *     here marks it load-bearing.
 *
 * Always informational. Doctor is a CI gate, and a project that acquired an
 * integration correctly has done nothing to warn about — the point is to say
 * what is loaded, never to push anyone into writing a config entry.
 *
 * @param {DoctorContext} ctx
 * @returns {DoctorCheck}
 */
export function checkImplicitIntegrations(ctx) {
  const id = 'implicit-integrations';
  const label = 'Implicitly linked integrations';

  if (ctx.integrations == null) {
    return {
      id,
      label,
      status: 'info',
      message: skippedBecause(
        ctx,
        'the project configuration could not be read',
      ),
    };
  }

  const implicit = ctx.integrations.filter(
    integration => integration.__autolinked,
  );
  // A dependency whose manifest cannot be loaded leaves no loaded record, so
  // without this line doctor would say no dependency ships a manifest at all.
  const unreadable = describeUnreadableManifests(ctx.autolinkFailures ?? []);

  if (implicit.length === 0) {
    // A record that carries `__loadError` (the package's own manifest, or a
    // configured one, that failed to load) loaded nothing, so it is not named
    // as loaded beside the line reporting that it could not be loaded.
    const loaded = ctx.integrations.filter(
      integration => !integration.__loadError,
    );
    return {
      id,
      label,
      status: 'info',
      message:
        (loaded.length > 0
          ? describeNoImplicit(loaded)
          : ctx.integrations.length > 0 || unreadable
            ? 'None loaded.'
            : 'None — no installed dependency ships an astryx.integration.* manifest.') +
        unreadable,
    };
  }

  const described = implicit.map(integration => {
    const version = integration.version ? `@${integration.version}` : '';
    // An npm alias installs a package under a different key. The package's own
    // name is its identity; the KEY is what package.json says and what a
    // dependency sweep reads, so when they differ both have to be here.
    const alias =
      integration.__spec && integration.__spec !== integration.name
        ? ` (declared as "${integration.__spec}")`
        : '';
    // A declared root counts only when it exists: the manifest's keys are a
    // claim, and `integration-issues` reports the ones that are not true.
    const declared = [
      'components',
      'templates',
      'themes',
      'docs',
      'codemods',
      // An experimental root counts only where icon features are on.
      ...(ctx.iconSets ? ['iconSets'] : []),
    ].filter(root => integration[/** @type {'components'} */ (root)]);
    const missing = declared.filter(root => {
      const dir = integration[/** @type {'components'} */ (root)];
      if (typeof dir !== 'string') return false;
      const base =
        typeof integration.__packageDir === 'string'
          ? integration.__packageDir
          : (ctx.cwd ?? process.cwd());
      return !fs.existsSync(
        path.isAbsolute(dir) ? dir : path.resolve(base, dir),
      );
    });
    const roots = declared.filter(root => !missing.includes(root));
    const contributes = roots.length > 0 ? roots.join(', ') : 'nothing';
    const absent =
      missing.length > 0
        ? ` (declared ${missing.join(', ')} missing on disk)`
        : '';
    return `${integration.name}${version}${alias} from ${integration.__dependencyField}, contributing ${contributes}${absent}`;
  });

  const plural = implicit.length === 1 ? '' : 's';
  return {
    id,
    label,
    status: 'info',
    message:
      `${implicit.length} integration${plural} loaded from installed ` +
      `dependencies with no astryx.config entry: ${described.join('; ')}.` +
      unreadable,
    fix:
      'Nothing to fix. Keep these dependencies installed. The CLI links them ' +
      'from package.json, so an unused-dependency check that looks only for ' +
      'source imports will report them as unused. Add them to `integrations` ' +
      'in astryx.config.* to make the link explicit.',
  };
}

/**
 * The sentence `implicit-integrations` adds for dependencies whose manifest
 * could not be loaded, or '' when there are none. Still informational: a
 * broken install (a package the dependency requires is missing) is also that
 * package's integration issue (INV14), and anything else is the dependency's
 * own bug, which `doctor integration validate` diagnoses; either way doctor
 * must not report it as absent.
 * @param {Array<{spec: string, error: string}>} failures
 * @returns {string}
 */
function describeUnreadableManifests(failures) {
  if (failures.length === 0) return '';
  const one = failures.length === 1;
  const listed = failures
    .map(({spec, error}) => {
      const reason = String(error).split('\n')[0].slice(0, 160);
      return `${spec} (${reason})`;
    })
    .join('; ');
  return (
    ` ${failures.length} installed ${one ? 'dependency ships' : 'dependencies ship'} ` +
    `an astryx.integration.* manifest that could not be loaded, so ${one ? 'it contributes' : 'they contribute'} ` +
    `nothing: ${listed}. Run \`${formatCliCommand('doctor integration validate <package>')}\` for details.`
  );
}

/**
 * Every integration named in astryx.config loads.
 *
 * A configured integration that cannot be loaded (not installed, no
 * manifest, or a manifest that throws or fails its schema) is withdrawn
 * whole, because none of its contribution roots is trustworthy
 * (spec:AST-035 FR9). The project then runs without something it asked
 * for, so this fails the CI gate.
 *
 * Two neighbours stay as they were. A problem inside one contribution kind
 * leaves the rest of the integration working, so `integration-issues` keeps
 * warning about it (spec:AST-035 FR9). An autolinked dependency that cannot
 * be loaded stays informational in `implicit-integrations`: the project did
 * not ask for it.
 *
 * @param {DoctorContext} ctx
 * @returns {DoctorCheck}
 */
export function checkConfiguredIntegrations(ctx) {
  const id = 'configured-integrations';
  const label = 'Configured integrations';
  if (ctx.integrations == null) {
    // The config check reports a config the CLI cannot load.
    return {
      id,
      label,
      status: 'info',
      message: skippedBecause(
        ctx,
        'the project configuration could not be read',
      ),
    };
  }
  // What counts as configured is what astryx.config names, read from the
  // provider ledger so a package set aside for a provider conflict, or the
  // package being authored when its own config names it, still counts.
  const configured =
    ctx.configuredIntegrations ??
    ctx.integrations
      .filter(integration => !integration.__autolinked && !integration.__local)
      .map(integration => ({
        spec: integration.__spec,
        label: integration.name ?? integration.__spec,
        error:
          integration.__loadError == null
            ? null
            : String(integration.__loadError),
      }));
  if (configured.length === 0) {
    return {
      id,
      label,
      status: 'info',
      message: 'No integration is named in astryx.config.',
    };
  }
  const plural = configured.length === 1 ? '' : 's';
  const withdrawn = configured.filter(entry => entry.error != null);
  if (withdrawn.length > 0) {
    const listed = withdrawn
      .map(
        entry =>
          `${entry.label} (${firstLine(String(entry.error)).slice(0, 160)})`,
      )
      .join('; ');
    return {
      id,
      label,
      status: 'fail',
      message:
        `${withdrawn.length} of ${configured.length} integration${plural} named in astryx.config could not be loaded, ` +
        `so ${withdrawn.length === 1 ? 'it contributes' : 'they contribute'} nothing: ${listed}.`,
      fix:
        `Install each one, fix its astryx.integration.* manifest (\`${formatCliCommand('doctor integration validate <package>', ctx.cwd)}\` says what is wrong), ` +
        'or remove it from `integrations` in astryx.config.',
    };
  }
  return {
    id,
    label,
    status: 'pass',
    message: `${configured.length} integration${plural} named in astryx.config loaded: ${configured.map(entry => entry.label).join(', ')}.`,
  };
}

/**
 * Why init writes no agent docs for `cwd`, or null when it does: the folder
 * it would write to is the home folder or the top of a settings folder in it.
 * @param {string} cwd
 * @returns {string | null}
 */
function agentDocsRefusal(cwd) {
  try {
    assertAgentDocsTarget(agentDocsTargetDir(cwd));
    return null;
  } catch (err) {
    return err instanceof Error && err.name === 'AgentDocsHomeError'
      ? err.message
      : null;
  }
}

/**
 * Check 7 — agent docs exist and contain the Astryx section markers.
 * @param {DoctorContext} ctx
 * @returns {DoctorCheck}
 */
export function checkAgentDocs(ctx) {
  // Every file init can write (one shared list), looked for in the working
  // directory, the project root, and the folder init writes them to: run from
  // src/ or a nested package, the docs sit at the root.
  const dirs = [
    ...new Set(
      [
        ctx.cwd,
        projectRootOf(ctx),
        resolveAgentDocsRoot(ctx.cwd) ?? ctx.cwd,
      ].map(dir => path.resolve(dir)),
    ),
  ];
  const present = dirs.flatMap(dir =>
    AGENT_DOC_PATHS.map(rel => path.join(dir, rel)).filter(abs =>
      fs.existsSync(abs),
    ),
  );
  /** @param {string} abs */
  const shown = abs => path.relative(ctx.cwd, abs) || path.basename(abs);
  // In the home folder, or at the top of a settings folder in it, init
  // writes no agent docs (INV31), so the fix is moving the project or a hand
  // edit, never init.
  const refusal = agentDocsRefusal(ctx.cwd);
  /** @param {string} initFix */
  const fixFor = initFix =>
    refusal
      ? `${refusal} Move the project into a folder of its own, or edit the Astryx block in its agent file by hand.`
      : initFix;

  // A project that keeps its Astryx guidance as a skill (astryx.config
  // `skills.to` without `agents-md`): its agent files are its own text, and
  // the skill-places check judges its skill files.
  const places = ctx.skillPlaces?.places ?? ['agents-md'];
  if (ctx.skillPlaces && !places.includes('agents-md')) {
    const astryx = ctx.skillPlaces.files.filter(
      file => file.state === 'current' || file.state === 'differs' || file.state === 'edited',
    );
    return {
      id: 'agent-docs',
      label: 'AI agent docs',
      status: astryx.length > 0 ? 'pass' : 'info',
      message: `The project keeps its Astryx guidance as a skill (astryx.config skills.to: ${places.join(', ')})${astryx.length > 0 ? `, in ${astryx.map(file => file.path).join(', ')}` : ''}; the skill-places check reports whether each file is there and current.`,
    };
  }
  if (present.length === 0) {
    return {
      id: 'agent-docs',
      label: 'AI agent docs',
      status: 'info',
      message: `No agent docs found: looked for ${AGENT_DOC_PATHS.join(', ')} in ${dirs.map(dir => path.relative(ctx.cwd, dir) || '.').join(' and ')}.`,
      fix: fixFor(
        `Generate agent docs with \`${getCliInvocation(ctx.cwd)} init --features agents\`.`,
      ),
    };
  }

  /** @param {string} abs */
  const read = abs => {
    try {
      return fs.readFileSync(abs, 'utf-8');
    } catch {
      return '';
    }
  };
  const withMarkers = present.filter(abs => {
    const content = read(abs);
    return (
      (content.includes('<!-- ASTRYX:START -->') ||
        content.includes('<!-- XDS:START -->')) &&
      (content.includes('<!-- ASTRYX:END -->') ||
        content.includes('<!-- XDS:END -->')) &&
      holdsAstryxBlock(content)
    );
  });

  // A managed block that only imports another file (init's GEMINI.md import
  // of AGENTS.md) is broken when that file holds no block: the agents that
  // read either file get no Astryx docs.
  const dangling = present.flatMap(abs => {
    const match = /<!-- ASTRYX:START -->\s*@(\S+)\s*<!-- ASTRYX:END -->/.exec(
      read(abs),
    );
    if (match == null) return [];
    const target = path.resolve(path.dirname(abs), match[1]);
    return holdsAstryxBlock(read(target)) ? [] : [{abs, target}];
  });
  if (dangling.length > 0) {
    return {
      id: 'agent-docs',
      label: 'AI agent docs',
      status: 'fail',
      message: dangling
        .map(
          ({abs, target}) =>
            `${shown(abs)} imports ${shown(target)}, which holds no Astryx block, so agents that read them get no Astryx docs.`,
        )
        .join(' '),
      fix: fixFor(
        `Write the block again with \`${getCliInvocation(ctx.cwd)} init --features agents\`.`,
      ),
    };
  }

  if (withMarkers.length === 0) {
    return {
      id: 'agent-docs',
      label: 'AI agent docs',
      status: 'warn',
      message: `Agent docs present (${present.map(shown).join(', ')}) but no Astryx section markers found.`,
      fix: fixFor(
        `Add the Astryx section to your agent docs with \`${getCliInvocation(ctx.cwd)} init --features agents\`.`,
      ),
    };
  }

  return {
    id: 'agent-docs',
    label: 'AI agent docs',
    status: 'pass',
    message: `Astryx agent docs section present in ${withMarkers.map(shown).join(', ')}.`,
  };
}

/**
 * The project's skill places (astryx.config `skills.to`): each file of a
 * saved `skills` or folder place against this release's project skill, a
 * project that holds both the block and the skill (agents read Astryx twice),
 * and a project skill named `astryx`, the computer-level skill's name, which
 * an agent shows in place of one of the two. Left out of a project that keeps
 * only the AGENTS.md block and has no project skill.
 * @param {DoctorContext} ctx
 * @returns {DoctorCheck | null}
 */
export function checkSkillPlaces(ctx) {
  const report = ctx.skillPlaces;
  if (!report) return null;
  const blockOnly = report.places.length === 1 && report.places[0] === 'agents-md';
  if (
    blockOnly &&
    report.skillFiles.length === 0 &&
    report.plainNamed.length === 0 &&
    report.skillProblems.length === 0
  ) {
    return null;
  }
  const base = {id: 'skill-places', label: 'Astryx skill places'};
  const init = (/** @type {string} */ args) => `\`${formatCliCommand(`astryx init ${args}`.trim(), ctx.cwd)}\``;
  const saved = report.places.join(',');
  if (report.renderError) {
    return {
      ...base,
      status: 'warn',
      message: `The Astryx skill could not be rendered, so its files were not checked: ${firstLine(report.renderError)}`,
      fix: `Fix what the message names, then run ${init('')}.`,
    };
  }
  if (report.plainNamed.length > 0) {
    return {
      ...base,
      status: 'warn',
      message: `${report.plainNamed.join(', ')} ${report.plainNamed.length === 1 ? 'is a project skill' : 'are project skills'} named \`astryx\`, the name of the computer-level skill, so an agent that has both shows only one, and Claude Code shows the computer one.`,
      fix: `Delete ${report.plainNamed.length === 1 ? 'it' : 'them'}; ${init('--to skills')} writes the project skill as \`astryx-project\`.`,
    };
  }
  const leftOutNote =
    report.skillProblems.length > 0
      ? ` Skills left out: ${report.skillProblems.map(problem => `${problem.package}: ${problem.message}`).join(' ')}`
      : '';
  const savesBlock = report.places.includes('agents-md');
  const savesSkill = report.places.some(place => place !== 'agents-md');
  // Both saved is the person's choice: the note in the pass line says so.
  const doubled =
    report.blockFiles.length > 0 && report.skillFiles.length > 0 && !(savesBlock && savesSkill);
  if (doubled) {
    return {
      ...base,
      status: 'warn',
      message: `The Astryx guidance is here twice: as the block in ${report.blockFiles.join(', ')} and as the skill in ${report.skillFiles.join(', ')}, so agents read it twice.`,
      fix: savesSkill
        ? `The project saves ${saved}: remove the Astryx block from ${report.blockFiles.join(', ')} by hand, or run ${init('--to agents-md')} to keep only the block (it removes the skill copies).`
        : `The project saves agents-md: delete ${report.skillFiles.join(', ')}, or run ${init('--to skills')} to keep only the skill (it removes the block).`,
    };
  }
  // The two copies of a place are one skill: one a person's own and the other
  // Astryx's means agents read two different texts.
  // Grouped by place and skill: the project skill and each integration skill
  // have copies of their own.
  /** @param {{place: string, skill?: string}} file */
  const copiesOf = file => `${file.place}\0${file.skill ?? ''}`;
  const splitKeys = [...new Set(report.files.map(copiesOf))].filter(key => {
    const states = report.files.filter(file => copiesOf(file) === key).map(file => file.state);
    return (
      states.some(state => state === 'edited' || state === 'foreign') &&
      states.some(state => state === 'current' || state === 'differs' || state === 'absent')
    );
  });
  if (splitKeys.length > 0) {
    const files = report.files.filter(file => splitKeys.includes(copiesOf(file)));
    const names = splitKeys.map(key => {
      const [place, skill] = key.split('\0');
      return skill ? `${skill} in ${place}` : place;
    });
    return {
      ...base,
      status: 'warn',
      message: `The copies of ${names.join(', ')} differ: ${files.map(file => `${file.path} (${file.state === 'edited' ? 'edited' : file.state === 'foreign' ? 'not written by Astryx' : file.state === 'absent' ? 'missing' : 'Astryx\'s'})`).join(', ')}, so agents read different texts.`,
      fix: 'Make the copies the same: copy your file over the other, or delete both and run ' + init('') + '.',
    };
  }
  if (report.linkedOut.length > 0) {
    return {
      ...base,
      status: 'warn',
      message: `Not checked: ${report.linkedOut.join(' ')}`,
      fix: `Make each folder a real folder inside the project that Astryx can open, or choose another place with ${init('--to <places>')}.`,
    };
  }
  const missing = report.files.filter(file => file.state === 'absent');
  const stale = report.files.filter(file => file.state === 'differs');
  const kept = report.files.filter(file => file.state === 'edited' || file.state === 'foreign');
  const leftoverNote =
    report.leftovers.length > 0
      ? ` Skills Astryx wrote for an integration this project no longer has: ${report.leftovers.join(', ')}; \`${formatCliCommand('upgrade --from <old version> --apply', ctx.cwd)}\` or ${init('')} removes them.`
      : '';
  const keptNote =
    kept.length > 0
      ? ` Kept as they are (edited, or not written by Astryx): ${kept.map(file => file.path).join(', ')}.`
      : '';
  const bothNote =
    report.blockFiles.length > 0 && report.skillFiles.length > 0
      ? ` The project saves both the block and the skill (${saved}), so agents that read both get it twice.`
      : '';
  const codexNote = report.computerSkill && report.skillsFolderFiles.length > 0
    ? ' This computer also has the computer-level `astryx` skill, so Codex lists both skills.'
    : '';
  if (missing.length > 0 || stale.length > 0 || report.leftovers.length > 0) {
    const missingNote =
      missing.length > 0 ? ` An Astryx skill is missing from ${missing.map(file => file.path).join(', ')}.` : '';
    const staleNote =
      stale.length > 0 ? ` The Astryx skill is from another release in ${stale.map(file => file.path).join(', ')}.` : '';
    return {
      ...base,
      status: 'warn',
      message: `${(missingNote + staleNote).trim()}${keptNote}${leftoverNote}${codexNote}${leftOutNote}`,
      fix: `Run ${init('')}: it writes every saved place again, and is the refresh after an integration changes (\`${formatCliCommand('upgrade --from <old version> --apply', ctx.cwd)}\` also refreshes them after an Astryx update).${leftOutNote ? ' For a skill left out, its package fixes the `skill` its note names.' : ''}`,
    };
  }
  const current = report.files.filter(file => file.state === 'current');
  if (leftOutNote) {
    return {
      ...base,
      status: 'warn',
      message: `${leftOutNote.trim()}${keptNote}${codexNote}`,
      fix: 'Its package fixes the `skill` each note names; until then agents get no line or skill for it.',
    };
  }
  return {
    ...base,
    status: kept.length > 0 && current.length === 0 ? 'info' : 'pass',
    message:
      current.length > 0
        ? `The Astryx skill matches this release in ${current.map(file => file.path).join(', ')}.${keptNote}${leftoverNote}${bothNote}${codexNote}`
        : `Saved places: ${report.places.join(', ')}.${keptNote}${bothNote}${codexNote}`,
  };
}

/**
 * Check 8 — @astryxdesign/core peer dependencies are satisfied by installed packages.
 * @param {DoctorContext} ctx
 * @returns {DoctorCheck}
 */
export function checkPeerDeps(ctx) {
  if (!ctx.coreDir) {
    return {
      id: 'peer-deps',
      label: '@astryxdesign/core peer dependencies',
      status: 'info',
      message: 'Skipped — @astryxdesign/core is not installed.',
    };
  }

  const corePkg = readPkg(path.join(ctx.coreDir, 'package.json'));
  const peers = corePkg?.peerDependencies ?? {};
  const peerNames = Object.keys(peers);

  if (peerNames.length === 0) {
    return {
      id: 'peer-deps',
      label: '@astryxdesign/core peer dependencies',
      status: 'info',
      message: '@astryxdesign/core declares no peer dependencies.',
    };
  }

  const missing = [];
  /** @type {Array<{name: string, want: string, have: string}>} */
  const mismatched = [];
  for (const name of peerNames) {
    const want = peers[name];
    const installedDir = findInstalledPackage(ctx.cwd, name);
    if (!installedDir) {
      missing.push(`${name}@${want}`);
      continue;
    }
    // Present and version-readable: verify it actually satisfies the range,
    // not just that the package exists (a bare `npm install` can resolve an
    // out-of-range version from a stale consumer range and still "look" fine).
    const have = pkgVersion(installedDir);
    if (have && !satisfiesRange(have, want)) {
      mismatched.push({name, want, have});
    }
  }

  if (missing.length > 0 || mismatched.length > 0) {
    const problems = [];
    if (missing.length) problems.push(`missing: ${missing.join(', ')}`);
    if (mismatched.length) {
      problems.push(
        `out of range: ${mismatched
          .map(m => `${m.name}@${m.have} (needs ${m.want})`)
          .join(', ')}`,
      );
    }
    // Pin the required range for anything wrong so the hint fixes it even when a
    // stale consumer range would otherwise resolve an incompatible version.
    // Quote targets containing shell metacharacters (e.g. `react@>=19.0.0`).
    const quote = (/** @type {string} */ s) =>
      /[<>|() ]/.test(s) ? `'${s}'` : s;
    const targets = [
      ...missing,
      ...mismatched.map(m => `${m.name}@${m.want}`),
    ].map(quote);
    return {
      id: 'peer-deps',
      label: '@astryxdesign/core peer dependencies',
      status: 'warn',
      message: `Peer dependency issues — ${problems.join('; ')}.`,
      fix: `Install compatible peers: ${peerInstallText(
        ctx.cwd,
        [
          ...missing.map(spec => spec.replace(/^(@?[^@]+)@.*$/, '$1')),
          ...mismatched.map(m => m.name),
        ],
        targets,
      )}.`,
    };
  }

  return {
    id: 'peer-deps',
    label: '@astryxdesign/core peer dependencies',
    status: 'pass',
    message: `All peer dependencies satisfied (${peerNames.join(', ')}).`,
  };
}

/**
 * Summarize the combined integration graph, including cross-package warnings.
 * @param {DoctorContext} ctx
 * @returns {DoctorCheck}
 */
export function checkIntegrationIssues(ctx) {
  const issues = ctx.integrationIssues;
  if (issues == null) {
    return {
      id: 'integration-issues',
      label: 'Integration contributions',
      status: 'info',
      message: skippedBecause(
        ctx,
        'the project integration graph could not be loaded',
      ),
    };
  }
  if (issues.length === 0) {
    // "No problems" is a finding only when something was looked at.
    const checked = (ctx.integrations ?? []).filter(
      integration => integration.__loadError == null,
    );
    if (checked.length === 0) {
      return {
        id: 'integration-issues',
        label: 'Integration contributions',
        status: 'info',
        message:
          'No integration is loaded, so there are no integration contributions to check.',
      };
    }
    return {
      id: 'integration-issues',
      label: 'Integration contributions',
      status: 'pass',
      message: `${checked.length} loaded integration${checked.length === 1 ? '' : 's'} checked (${nameIntegrations(checked)}): contributions and cross-package relationships are valid.`,
    };
  }
  const errors = issues.filter(issue => issue.severity === 'error').length;
  const details = issues
    .map(issue => `${issue.package}: ${issue.message}`)
    .join(' | ');
  // This check is new, so it warns: a project that passed before keeps
  // passing (spec:AST-046 FR8). `astryx doctor integration` fails on errors.
  return {
    id: 'integration-issues',
    label: 'Integration contributions',
    status: 'warn',
    message: `${issues.length} integration issue(s)${errors > 0 ? `, ${errors} of them errors` : ''}: ${details}`,
    fix: `Run \`${formatCliCommand('doctor integration', ctx.cwd)}\` for package-specific diagnostics and resolve cross-package precedence in astryx.config.`,
  };
}

/**
 * Every loaded integration's `@astryxdesign/core` peer range admits the
 * installed Core: a package's declared peer ranges define the Core versions it
 * supports (spec:AST-017 FR12). A package made for another Core installs with
 * only a package manager warning, and its components, themes and docs may not
 * work. New, so it warns: a project that passed before keeps passing.
 * Packages of added themes are left to `theme-core-peers` (spec:AST-050 FR11),
 * which applies the same rule. Null when Core is not installed or no other
 * loaded integration declares a Core range.
 * @param {DoctorContext} ctx
 * @returns {DoctorCheck | null}
 */
export function checkIntegrationCoreRange(ctx) {
  const core = pkgVersion(ctx.coreDir);
  if (!core || ctx.integrations == null) return null;
  // `theme-core-peers` already judges each added theme package by the same
  // rule (`corePeerRange`), with a fix that keeps the theme setup working.
  const reportedByThemeChecks = new Set(ctx.addedThemePackages ?? []);
  /** @type {Array<{name: string, version: string | null, range: string, accepts: boolean}>} */
  const declared = [];
  for (const integration of ctx.integrations) {
    if (integration.__loadError != null || !integration.__packageDir) continue;
    const pkg = readPkg(path.join(integration.__packageDir, 'package.json'));
    const name = typeof pkg?.name === 'string' ? pkg.name : integration.name;
    if (reportedByThemeChecks.has(name)) continue;
    const {range, accepts} = corePeerRange(pkg, core);
    // An integration need not depend on Core; only a declared, non-empty range
    // is a claim about which Core it supports.
    if (range == null || range === '') continue;
    declared.push({
      name,
      version: typeof pkg?.version === 'string' ? pkg.version : null,
      range,
      accepts,
    });
  }
  if (declared.length === 0) return null;
  const excluded = declared.filter(d => !d.accepts);
  const label = 'Integrations support the installed Core';
  if (excluded.length === 0) {
    return {
      id: 'integration-core-range',
      label,
      status: 'pass',
      message: `${declared.length} loaded integration${declared.length === 1 ? ' supports' : 's support'} @astryxdesign/core ${core} (${nameIntegrations(declared)}).`,
    };
  }
  return {
    id: 'integration-core-range',
    label,
    status: 'warn',
    message: `${excluded
      .map(
        d =>
          `${d.name}${d.version ? `@${d.version}` : ''} supports @astryxdesign/core ${d.range}`,
      )
      .join(
        '; ',
      )}, but the project has ${core}. ${excluded.length === 1 ? 'Its' : 'Their'} components, themes and docs were made for another Core and may not work.`,
    fix: `Install a release of ${excluded.length === 1 ? 'that package' : 'each package'} whose @astryxdesign/core range includes ${core}, or move the project to a Core in that range. When no such release exists, ask the package's owner for one.`,
  };
}

/**
 * The project's icon sets (AST-084 FR17). Fails when `experimental.iconSet`
 * names a set, main or backup, that is not installed, that is installed but
 * withdrawn (with why), or that two packages ship under one name; and when
 * more than one set is installed and the list leaves one out. Warns for each
 * other installed set that was withdrawn, with why, and for each `map` key
 * of an installed set that names a replaced definition.
 * Icon sets are experimental (spec:AST-017 FR27): only a project where the
 * icon feature gate is on gets the check, so every other report is unchanged.
 * @param {DoctorContext} ctx
 * @returns {DoctorCheck | null}
 */
export function checkIconSets(ctx) {
  const state = ctx.iconSets;
  const id = 'icon-sets';
  const label = 'Icon sets';
  if (state == null) return null;
  const {sets, withdrawn, choice} = state;
  const list = choice.configured
    ? [
        {
          selector: choice.configured,
          status: choice.status,
          reason: choice.reason,
        },
        ...(choice.backups ?? []),
      ]
    : [];
  const installFix =
    'Install the package that ships the set, or remove it from experimental.iconSet in astryx.config (`astryx experimental icon --list` names the installed sets).';
  const missing = list.filter(each => each.status === 'missing');
  if (missing.length > 0) {
    return {
      id,
      label,
      status: 'fail',
      message: missing.map(each => each.reason).join(' | '),
      fix: installFix,
    };
  }
  const gone = list.filter(each => each.status === 'withdrawn');
  if (gone.length > 0) {
    return {
      id,
      label,
      status: 'fail',
      message: gone.map(each => each.reason).join(' | '),
      fix: 'Run `astryx integration check` in the package that ships the set, or install the module its data names; or remove it from experimental.iconSet in astryx.config (`astryx experimental icon --list` names the valid installed sets).',
    };
  }
  const shared = list.filter(each => each.status === 'ambiguous');
  if (shared.length > 0) {
    return {
      id,
      label,
      status: 'fail',
      message: shared.map(each => each.reason).join(' | '),
      fix: 'Write each name in experimental.iconSet as "<package>/<set>" (`astryx experimental icon --list` names them).',
    };
  }
  // The look a project picks is one of its main set's variants.
  const declared = choice.set?.data.variants ?? [];
  if (choice.set && choice.variant && !declared.includes(choice.variant)) {
    return {
      id,
      label,
      status: 'fail',
      message:
        declared.length === 0
          ? `experimental.iconVariant names "${choice.variant}", but the main set ${choice.configured ?? choice.set.name} declares no variants: it draws one look.`
          : `experimental.iconVariant names "${choice.variant}", but the main set ${choice.configured ?? choice.set.name} declares no such variant. Its variants: ${declared.join(', ')}.`,
      fix:
        declared.length === 0
          ? `Remove experimental.iconVariant: run \`${iconUseCommandOf(choice)}\`.`
          : `Pick one of its variants: \`${iconUseCommandOf(choice, '<variant>')}\`.`,
    };
  }
  const order = choice.order ?? [];
  const unlisted = sets.filter(set => !order.includes(set));
  if (sets.length > 1 && unlisted.length > 0 && order.length > 0) {
    const [main, ...backups] = order;
    const {problem, fix} = unlistedIconSets(
      sets,
      main,
      backups,
      unlisted,
      choice.variant,
    );
    return {
      id,
      label,
      status: 'fail',
      message: `${problem} (experimental.iconSet), so which set a copied template uses is not decided.`,
      fix,
    };
  }
  if (withdrawn.length > 0) {
    return {
      id,
      label,
      status: 'warn',
      message: withdrawn.map(each => each.reason).join(' | '),
      fix: 'Run `astryx integration check` in the package that ships the set, or install its module.',
    };
  }
  // A `map` key that names a replaced definition still maps its successor,
  // so nothing breaks; the set's own package renames the key.
  const renamed = sets.flatMap(set =>
    (set.replacedKeys ?? []).map(
      each =>
        `${set.package}/${set.name} maps "${each.key}", which "${each.definition}" replaced`,
    ),
  );
  if (renamed.length > 0) {
    return {
      id,
      label,
      status: 'warn',
      message: `${renamed.join(' | ')}. Each entry maps the meaning that replaced it.`,
      fix: 'In the package that ships the set, rename each map key to the meaning that replaced it (any `astryx experimental icon map` run there writes it), or install a release of the package that has.',
    };
  }
  return {
    id,
    label,
    status: 'pass',
    message: `${sets.length} icon set${sets.length === 1 ? '' : 's'} installed. ${choice.reason}${choice.variant ? ` Each icon draws its "${choice.variant}" look where its set has one.` : ''}`,
  };
}

/**
 * The `experimental icon use` command that writes the project's list again,
 * as astryx.config names it, with a variant when one is given.
 * @param {NonNullable<DoctorContext['iconSets']>['choice']} choice
 * @param {string} [variant]
 */
function iconUseCommandOf(choice, variant) {
  return iconUseCommand(
    /** @type {string} */ (choice.configured ?? choice.set?.name),
    (choice.backups ?? []).map(each => each.selector),
    variant,
  );
}

/**
 * The main set the placeholder fixes name: the one `experimental.iconSet`
 * names, else the only installed set; null when no main set is decided or
 * icon features are off. The placeholder check, and the source scan it
 * reads, run only when there is one.
 * @param {DoctorContext['iconSets']} iconSets
 * @returns {string | null}
 */
export function placeholderMainSet(iconSets) {
  return iconSets?.choice.configured ?? iconSets?.choice.set?.name ?? null;
}

/**
 * The placeholder component for a missing icon, still in the project's own
 * source (AST-084): each file and the meanings it stands for, with the commands that give each a
 * real icon. Only a project where the icon feature gate is on, and whose
 * main set is decided, gets the check.
 * @param {DoctorContext} ctx
 * @returns {DoctorCheck | null}
 */
export function checkIconPlaceholders(ctx) {
  const choice = ctx.iconSets?.choice;
  const main = placeholderMainSet(ctx.iconSets);
  if (!choice || !main || ctx.iconPlaceholders == null) return null;
  const id = 'icon-placeholders';
  const label = 'Placeholder icons';
  const found = ctx.iconPlaceholders;
  if (found.length === 0) {
    return {
      id,
      label,
      status: 'pass',
      message: 'No copied code uses the placeholder for a missing icon.',
    };
  }
  const meanings = [
    ...new Set(found.flatMap(each => each.meanings ?? [])),
  ].sort();
  const where = found
    .map(
      each =>
        `${each.file} (${each.meanings ? each.meanings.join(', ') : 'meaning not recorded'})`,
    )
    .join(', ');
  const uses = found.reduce((total, each) => total + each.uses, 0);
  const [mapFix, backupFix] = placeholderFixes(
    meanings,
    main,
    (choice.backups ?? []).map(each => each.selector),
    choice.variant,
  );
  return {
    id,
    label,
    status: 'warn',
    message: `${uses} placeholder icon${uses === 1 ? '' : 's'} in copied code: no set in your list has ${meanings.length > 0 ? `"${meanings.join('", "')}"` : 'these icons'}. ${where}.`,
    fix: `Add a backup set that has each meaning (\`astryx discover --type icon-set\` lists sets and the meanings they map): \`${backupFix}\`; or, if you author your main set, map it there: \`${mapFix}\`. Then copy the template again, or replace each use of the placeholder (\`${found[0].local}\`) with the icon \`astryx experimental icon <meaning>\` prints, and delete its declaration. A built-in meaning (\`astryx experimental icon --definitions\` marks them) also renders from the theme by name: \`<Icon icon="<name>" />\`. Otherwise, use your own icon component (\`astryx docs icons custom-icons\`).`,
  };
}

/** How many props the warning names before it counts the rest. */
const PROPS_NAMED = 8;

/**
 * The props the project's own source gives Core components that the
 * component does not take (see `findUnknownCoreProps`): each with its file,
 * line and component, and a documented prop with the same words when there
 * is one. A prop a component does not take does nothing, and unless the build
 * type-checks, no build step reports it.
 * When the project has no TypeScript to read Core's types with, the check
 * says it did not run.
 * @param {DoctorContext} ctx
 * @returns {DoctorCheck | null}
 */
export function checkCoreProps(ctx) {
  const scan = ctx.coreProps;
  if (scan == null) return null;
  const id = 'core-props';
  const label = 'Core props';
  if (scan.skipped) return {id, label, status: 'info', message: `Not checked: ${scan.skipped}`};
  const count = scan.found.length;
  if (count === 0) {
    return {
      id,
      label,
      status: 'pass',
      message: `No prop was found that a Core component does not take (${scan.uses} prop${scan.uses === 1 ? '' : 's'} read).`,
    };
  }
  const named = scan.found
    .slice(0, PROPS_NAMED)
    .map(
      use =>
        `${use.file}:${use.line} ${use.component} has no \`${use.prop}\`${use.suggestion ? ` (did you mean \`${use.suggestion}\`?)` : ''}`,
    );
  const rest = count - named.length;
  return {
    id,
    label,
    status: 'warn',
    message: `${count} prop${count === 1 ? '' : 's'} a Core component does not take: ${named.join(', ')}${rest > 0 ? `, and ${rest} more` : ''}.`,
    fix: 'Give each component a prop it takes: `astryx component <Name>` lists them. A prop the component does not take does nothing.',
  };
}

/** The most buttons a warning names before it counts the rest. */
const BUTTONS_NAMED = 8;

/**
 * The Core buttons in the project's own source that do nothing when pressed:
 * a `Button` or `IconButton` from `@astryxdesign/core` with no `onClick`,
 * `clickAction`, `href`, or `submit` or `reset` type, or with an empty
 * handler or a link that goes nowhere (`#`), where nothing around it acts on
 * a press (see
 * foundation/discovery/button-actions.mjs). A warning: a person who presses
 * one gets nothing, and the build still works. Each is named by its file,
 * line and label.
 * @param {DoctorContext} ctx
 * @returns {DoctorCheck | null}
 */
export function checkButtonActions(ctx) {
  const scan = ctx.buttonActions;
  if (scan == null) return null;
  const id = 'button-actions';
  const label = 'Button actions';
  const count = scan.found.length;
  if (scan.incomplete) {
    return {
      id,
      label,
      status: 'info',
      message: `Not checked: the project has more source files than doctor reads (${scan.files} read), so it cannot tell where each component is rendered.`,
    };
  }
  if (scan.domListener) {
    return {
      id,
      label,
      status: 'info',
      message: `Not checked: \`${scan.domListener}\` may listen for a press through the DOM, so a script may act on a button in a way doctor cannot read.`,
    };
  }
  if (count === 0) {
    return {
      id,
      label,
      status: 'pass',
      message: `No Astryx button that does nothing when pressed (${scan.files} source file${scan.files === 1 ? '' : 's'} read).`,
    };
  }
  const named = scan.found.slice(0, BUTTONS_NAMED).map(
    button =>
      `${button.file}:${button.line} ${button.label == null ? button.component : `"${button.label}"`}${button.note ? ` (${button.note})` : ''}`,
  );
  const rest = count - named.length;
  return {
    id,
    label,
    status: 'warn',
    message: `${count} button${count === 1 ? '' : 's'} ${count === 1 ? 'does' : 'do'} nothing when pressed: ${named.join(', ')}${rest > 0 ? `, and ${rest} more` : ''}.`,
    fix: 'Give each one an action: `onClick` (or `clickAction` for async work), a real `href` in place of a placeholder, or `type="submit"` inside a form. If it has no action yet, disable it with `isDisabled` or remove it: an empty handler still does nothing.',
  };
}

/**
 * The icon imports in the project's own source that do not match its icon
 * sets (AST-084): each file and import, with the icon of the list that draws
 * the same meaning. An import from a set the list leaves out, or from a set
 * later in the list than one that draws the same meaning, still renders, so
 * the check warns, as for a placeholder. An icon-named import of a package
 * that does not resolve and that package.json does not declare (a set the
 * project uninstalled) breaks the build, so the check fails, as `icon-sets`
 * fails for a set the list names that is not installed. Only a project where
 * the icon feature gate is on, and whose main set is decided, gets the check.
 * @param {DoctorContext} ctx
 * @returns {DoctorCheck | null}
 */
export function checkIconImports(ctx) {
  const choice = ctx.iconSets?.choice;
  const main = choice?.configured ?? choice?.set?.name;
  if (!choice || !main || ctx.iconImports == null) return null;
  const id = 'icon-imports';
  const label = 'Icon imports';
  const found = ctx.iconImports;
  if (found.length === 0) {
    return {
      id,
      label,
      status: 'pass',
      message:
        'Every icon import in your code comes from the set your list picks for it.',
    };
  }
  const missing = found.flatMap(({file, imports}) =>
    imports
      .filter(each => each.why === 'unresolved')
      .map(each => ({file, ...each})),
  );
  const other = found.flatMap(({file, imports}) =>
    imports
      .filter(each => each.why !== 'unresolved')
      .map(each => ({file, ...each})),
  );
  /**
   * Each file once, its imports grouped by the module they come from and the
   * module that replaces them: `file (from → to: Old → New, …; from: Old
   * (why), …)`.
   * @param {typeof other} rows
   */
  const byFile = rows => {
    /** @type {Map<string, Map<string, string[]>>} */
    const files = new Map();
    for (const row of rows) {
      const groups = files.get(row.file) ?? new Map();
      const group = row.replacement
        ? `${row.module} → ${row.replacement.module}`
        : row.module;
      const names = groups.get(group) ?? [];
      const name = row.replacement
        ? `${row.export} → ${row.replacement.export}`
        : row.why === 'unresolved'
          ? row.export
          : `${row.export} (${row.definitions.length > 0 ? `no set in your list has "${row.definitions.join('", "')}"` : 'its set maps it to no Astryx meaning'})`;
      if (!names.includes(name)) names.push(name);
      groups.set(group, names);
      files.set(row.file, groups);
    }
    return [...files]
      .map(
        ([file, groups]) =>
          `${file} (${[...groups]
            .map(([group, names]) => `${group}: ${names.join(', ')}`)
            .join('; ')})`,
      )
      .join(', ');
  };
  /** @param {number} n @param {string} what */
  const count = (n, what) => `${n} ${what}${n === 1 ? '' : 's'}`;
  /** @param {typeof other} rows */
  const fileCount = rows => new Set(rows.map(row => row.file)).size;
  const parts = [];
  if (missing.length > 0) {
    parts.push(
      `${count(missing.length, 'icon import')} in ${count(fileCount(missing), 'file')} name a package that is not installed, so the build fails: ${byFile(missing)}.`,
    );
  }
  if (other.length > 0) {
    const sets = [...new Set(other.map(row => row.set))].join(', ');
    parts.push(
      `${count(other.length, 'icon import')} in ${count(fileCount(other), 'file')} come from ${sets}, not the set your list (experimental.iconSet) picks for that meaning: ${byFile(other)}.`,
    );
  }
  const fixes = [];
  if (missing.length > 0) {
    fixes.push(
      'Replace each import of a package that is not installed with the icon `astryx experimental icon <meaning>` prints; or install that package again, and doctor names the icon of your list that draws the same meaning.',
    );
  }
  if (other.length > 0) {
    fixes.push(
      `Import each icon named after → from the module named after →. An icon with no → needs a set in your list that has its meaning, or your own choice of icon: \`${iconUseCommand(main, [...(choice.backups ?? []).map(each => each.selector), '<set>'], choice.variant)}\`.`,
    );
  }
  return {
    id,
    label,
    status: missing.length > 0 ? 'fail' : 'warn',
    message: parts.join(' '),
    fix: fixes.join(' '),
  };
}

/**
 * Check 10 — report the detected package manager, and say so when the project's
 * own declaration disagrees with what is on disk.
 *
 * Two states are worth surfacing rather than guessing past, because in both the
 * commands the CLI prints can be silently wrong for the project:
 *
 * - FAIL: several lockfiles tie with nothing project-owned to break them.
 * - WARN: a `packageManager` field is declared and a lockfile it contradicts
 *   sits beside it. Astryx follows the declaration, so its own output is right;
 *   the warning is that a tool which follows the lockfile will install with
 *   something else, and that used to be reported as a healthy setup.
 *
 * @param {DoctorContext} ctx
 * @returns {DoctorCheck}
 */
export function checkPackageManager(ctx) {
  const {pm, ambiguous, dir, candidates, declared, strayLockfiles} =
    explainPackageManager(ctx.cwd);

  if (ambiguous) {
    return {
      id: 'package-manager',
      label: 'Package manager',
      status: 'fail',
      message: `Cannot tell which package manager this project uses: ${candidates.join(' and ')} lockfiles both sit in ${dir}, and nothing the project owns picks between them. Commands are printed with the neutral \`npx\` form until this is resolved.`,
      fix: `Add a \`packageManager\` field to ${dir}/package.json, or delete the lockfile that does not belong.`,
    };
  }

  if (declared && strayLockfiles.length > 0) {
    const files = strayLockfiles.map(lock => lock.file).join(' and ');
    const owners = [...new Set(strayLockfiles.map(lock => lock.pm))].join(
      ' and ',
    );
    return {
      id: 'package-manager',
      label: 'Package manager',
      status: 'warn',
      message: `This project declares \`packageManager: ${declared}\` in ${dir}/package.json, but ${files} also sits there. Astryx follows the declaration and prints ${pm} commands; anything that follows the lockfile instead will use ${owners}.`,
      fix: `Delete ${files} from ${dir} and reinstall with ${declared}, or change the \`packageManager\` field if ${owners} is what this project actually uses.`,
    };
  }

  return {
    id: 'package-manager',
    label: 'Package manager',
    status: 'info',
    message:
      pm !== 'npx'
        ? declared
          ? `Detected package manager: ${pm} (declared in ${dir}/package.json).`
          : `Detected package manager: ${pm}.`
        : 'No lockfile detected — defaulting to npm/npx.',
  };
}

const TWIN_PROVIDER_FIX =
  'Both manifests declare the same `providerId`. If they are one ' +
  'integration installed under two names, keep one of the two ' +
  'dependencies; if they are different integrations, give each its ' +
  'own `providerId` in astryx.integration.*.';
const NAMED_PROVIDER_FIX =
  'Give each integration its own `providerId` in astryx.integration.*. ' +
  "A renamed package may keep its predecessor's ID only when the " +
  'predecessor is no longer installed.';

/**
 * The fix for a set of provider conflicts: the two-case advice for conflicts
 * where both manifests declare the ID, the rename advice for the rest, and
 * both, each named, when the project has some of each.
 * @param {ReadonlyArray<import('../../foundation/integrations/integrations.mjs').LoadedIntegration>} conflicts
 * @returns {string}
 */
function providerConflictFix(conflicts) {
  const twins = conflicts.filter(
    integration => integration.__providerConflict?.bothDeclare,
  ).length;
  if (twins === conflicts.length) return TWIN_PROVIDER_FIX;
  if (twins === 0) return NAMED_PROVIDER_FIX;
  return (
    `Where both manifests declare the ID: ${TWIN_PROVIDER_FIX} ` +
    `For the other conflicts: ${NAMED_PROVIDER_FIX}`
  );
}

/**
 * Check 6b — every contributing integration owns its provider identity.
 *
 * Artifact and document IDs are provider-scoped, so a package that claims a
 * provider ID an earlier-loaded package already holds is loaded inert: its
 * components, templates, themes, docs, and codemods are withdrawn while the
 * earlier package keeps contributing. That can be a deliberate transition
 * (a renamed package installed beside its predecessor), so it warns rather
 * than fails, but it is never allowed to happen quietly.
 *
 * @param {DoctorContext} ctx
 * @returns {DoctorCheck}
 */
export function checkProviderIdentity(ctx) {
  const id = 'provider-identity';
  const label = 'Integration provider identity';

  if (ctx.integrations == null) {
    return {
      id,
      label,
      status: 'info',
      message: skippedBecause(
        ctx,
        'the project configuration could not be read',
      ),
    };
  }

  const conflicts = ctx.integrations.filter(
    integration => integration.__providerConflict,
  );
  if (conflicts.length > 0) {
    return {
      id,
      label,
      status: 'warn',
      message: conflicts
        .map(integration => integration.__providerConflict?.message)
        .join(' '),
      fix: providerConflictFix(conflicts),
    };
  }

  const count = ctx.integrations.filter(
    integration =>
      integration.providerId != null && integration.__loadError == null,
  ).length;
  // An integration that could not be read has no provider ID to check, so the
  // count above is not a complete survey. Say so instead of counting silently.
  const unread = ctx.integrations.filter(
    integration => integration.__loadError != null,
  ).length;
  const unreadNote =
    unread === 0
      ? ''
      : unread === 1
        ? ' 1 loaded integration could not be read, so its provider ID is unknown.'
        : ` ${unread} loaded integrations could not be read, so their provider IDs are unknown.`;
  if (count === 0) {
    return {
      id,
      label,
      status: 'info',
      message:
        (unread === 0
          ? 'None — no loaded integration has a provider identity.'
          : 'No readable integration has a provider identity.') + unreadNote,
    };
  }
  return {
    id,
    label,
    status: 'pass',
    message:
      (count === 1
        ? '1 loaded integration has its own provider ID.'
        : `${count} loaded integrations each have their own provider ID.`) +
      unreadNote,
  };
}

/** @param {number} bytes */
const kilobytes = bytes => `${Math.ceil(bytes / 1024)} KB`;

/**
 * @param {string[]} problems
 * @returns {string}
 */
function joinProblems(problems) {
  return problems.length === 1
    ? problems[0]
    : `${problems.length} problems: ${problems.join('; ')}`;
}

/** How the self-doc audit's problems are fixed. */
const AUTHORING_DOCS_FIX =
  'List every authoring self-doc in AUTHORING_SELF_DOCS, fix the one that fails to load, and split a section that is too large.';

/** How the public-surface audit's problems are fixed. */
const AUTHORING_SURFACE_FIX =
  'Put a self-doc beside each module whose types @astryxdesign/cli/authoring exports and list it in AUTHORING_SELF_DOCS; export what each listed self-doc documents, or remove that self-doc.';

/** Types one problem names before it counts the rest. */
const NAMED_TYPES = 40;

/**
 * @param {string[]} names
 * @returns {string}
 */
function nameTypes(names) {
  return names.length <= NAMED_TYPES
    ? names.join(', ')
    : `${names.slice(0, NAMED_TYPES).join(', ')} and ${names.length - NAMED_TYPES} more`;
}

/**
 * @param {Awaited<ReturnType<typeof import('../../foundation/discovery/authoring-surface.mjs').auditAuthoringSurface>>} surface
 * @returns {string[]}
 */
function surfaceProblems(surface) {
  /** @type {string[]} */
  const problems = [];
  if (surface.types === 0 && surface.untraced.length === 0) {
    problems.push(
      `@astryxdesign/cli/authoring exports no types, so nothing was compared with \`${formatCliCommand('docs authoring/field-reference')}\``,
    );
  }
  for (const {module, names, reason, source, key} of surface.unreadable) {
    const why =
      reason === 'no-self-doc'
        ? `no self-doc sits beside ${module}`
        : reason === 'unregistered'
          ? `${source} is not listed in AUTHORING_SELF_DOCS`
          : reason === 'failed'
            ? `${source} does not load`
            : `${source} renders section "${key}", which the topic's index does not list`;
    problems.push(
      `${nameTypes(names)} from ${module} ${names.length === 1 ? 'has' : 'have'} no doc in \`${formatCliCommand('docs authoring/field-reference')}\`: ${why}`,
    );
  }
  for (const {name, reason} of surface.untraced) {
    problems.push(
      `${name} cannot be traced to the module that declares it: ${reason}`,
    );
  }
  for (const {source, subject} of surface.unmatched) {
    problems.push(
      subject
        ? `${source} documents ${subject}, which @astryxdesign/cli/authoring does not export`
        : `${source} documents no type @astryxdesign/cli/authoring exports`,
    );
  }
  return problems;
}

/**
 * Every authoring self-doc is reachable from `astryx docs authoring`, loads,
 * and fits in one read, and every type `@astryxdesign/cli/authoring` exports
 * has its doc there: the self-doc beside the module that declares it. The
 * audits are imported here, inside the try, so a malformed self-doc is
 * reported rather than taking Doctor down.
 * @param {DoctorContext} [_ctx]
 * @param {{root?: string, sources?: string[], topicKeys?: Set<string> | null}} [options]
 *   Another authoring tree, list, or topic index to audit (for tests).
 * @returns {Promise<DoctorCheck>}
 */
export async function checkAuthoringDocs(_ctx, options = {}) {
  const id = 'authoring-docs';
  const label = 'Authoring docs';
  try {
    const {audit, topic, surface: surfaceAudit} = await authoringAudit(options);
    const problems = [
      ...audit.unreachable.map(
        source =>
          `${source} is not in \`${formatCliCommand('docs authoring/field-reference')}\``,
      ),
      ...audit.failed.map(
        ({source, error}) => `${source} failed to load: ${error}`,
      ),
      ...audit.oversized.map(
        ({key, bytes}) =>
          `authoring section "${key}" is ${kilobytes(bytes)}, over the ${kilobytes(DOC_OUTPUT_BUDGET_BYTES)} one read may return`,
      ),
    ];
    const surface = [
      ...('error' in topic
        ? [
            `\`${formatCliCommand('docs authoring/field-reference')}\` could not be read: ${topic.error}`,
          ]
        : []),
      ...surfaceProblems(surfaceAudit),
    ];
    if (problems.length + surface.length > 0) {
      return {
        id,
        label,
        status: 'fail',
        message: joinProblems([...problems, ...surface]),
        fix: [
          problems.length > 0 ? AUTHORING_DOCS_FIX : null,
          surface.length > 0 ? AUTHORING_SURFACE_FIX : null,
        ]
          .filter(Boolean)
          .join(' '),
      };
    }
    return {
      id,
      label,
      status: 'pass',
      // Experimental schemas are checked like every other but are sections
      // of their experimental route, so the count is unchanged without them
      // (spec:AST-017 FR27).
      message: `All ${audit.sections} authoring schemas are readable in \`${formatCliCommand('docs authoring/field-reference')}\`.`,
    };
  } catch (err) {
    return {
      id,
      label,
      status: 'fail',
      message: `The authoring docs could not be audited: ${err instanceof Error ? err.message : String(err)}`,
      fix: 'Reinstall @astryxdesign/cli.',
    };
  }
}

/** How the CLI-docs audit's problems are fixed. */
const CLI_DOCS_FIX =
  'Set `namespace` on each CLI doc to the one that reads it: cli/commands for a command, cli/api for an API function or the output schema, error codes, and response types, and authoring for a file an author writes (and list it in AUTHORING_SELF_DOCS).';

/** How the docs-tree check's problems are fixed. */
const DOCS_TREE_FIX =
  'Fix each placement, adoption rule, or link the message names: a placement names a namespace of its own package, one of its slots, and a slot that accepts its kind; exactly one namespace adopts each doc; every route belongs to one doc; every link names a doc that exists, as `[<provider>:]<kind>:<name>`.';

/**
 * Every command, API function, schema, and enum doc the CLI ships declares a
 * namespace, and something reads it: the docs tree under `astryx docs cli`
 * for `cli/commands` and `cli/api`, `astryx docs authoring` for `authoring`.
 * @param {DoctorContext | Partial<DoctorContext>} _ctx
 * @param {{root?: string, sources?: string[], authoringSources?: string[]}} [options]
 *   test seams: the CLI root, the docs to audit, and the authoring topic's list
 * @returns {Promise<DoctorCheck>}
 */
export async function checkCliDocs(_ctx, options = {}) {
  const id = 'cli-docs';
  const label = 'CLI docs';
  try {
    const {auditCliSelfDocs} =
      await import('../../foundation/discovery/cli-self-docs.mjs');
    const audit = await auditCliSelfDocs(options);
    const problems = [
      ...audit.missing.map(
        source =>
          `${source} has no namespace, so no \`${formatCliCommand('docs')}\` topic reads it`,
      ),
      ...audit.unknown.map(
        ({source, namespace}) =>
          `${source} has namespace "${namespace}", which no \`${formatCliCommand('docs')}\` topic reads`,
      ),
      ...audit.misfiled.map(({message}) => message),
      ...audit.failed.map(
        ({source, error}) => `${source} failed to load: ${error}`,
      ),
      ...audit.oversized.map(
        ({key, bytes}) =>
          `CLI doc "${key}" is ${kilobytes(bytes)}, over the ${kilobytes(DOC_OUTPUT_BUDGET_BYTES)} one read may return`,
      ),
    ];
    if (problems.length > 0) {
      return {
        id,
        label,
        status: 'fail',
        message: joinProblems(problems),
        fix: CLI_DOCS_FIX,
      };
    }
    return {
      id,
      label,
      status: 'pass',
      // Experimental docs are checked like every other but not counted
      // (spec:AST-017 FR27).
      message: `All ${audit.docs - audit.experimental.docs} CLI docs are readable: ${audit.tree - audit.experimental.tree} in the \`${formatCliCommand('docs cli')}\` tree and ${audit.authoring - audit.experimental.authoring} in \`${formatCliCommand('docs authoring/field-reference')}\`.`,
    };
  } catch (err) {
    return {
      id,
      label,
      status: 'fail',
      message: `The CLI docs could not be audited: ${err instanceof Error ? err.message : String(err)}`,
      fix: 'Reinstall @astryxdesign/cli.',
    };
  }
}

/** The providers whose docs a run on another base leaves out. */
/** @type {Set<string>} */
const CORE_DOC_PROVIDERS = new Set([CORE_PROVIDER_ID, CLI_PROVIDER_ID]);

/**
 * The docs tree builds with no error, and every CLI typed doc in a `cli/...`
 * group has a route in it (spec:AST-046): each placement names a namespace of
 * its own package and a slot that accepts it, exactly one namespace adopts
 * each doc, and each route belongs to one doc.
 * @param {DoctorContext | Partial<DoctorContext>} _ctx
 * @param {{tree?: import('../../foundation/doc-compiler/tree.mjs').DocsTree}} [options]
 *   test seam: a tree to check instead of the CLI's own
 * @returns {Promise<DoctorCheck>}
 */
export async function checkDocsTree(_ctx, options = {}) {
  const id = 'docs-tree';
  const label = 'Docs tree';
  try {
    const catalog = /** @type {any} */ (_ctx)?.docsCatalog ?? builtinCatalog();
    const tree = options.tree ?? (await projectTree(catalog, {fresh: true}));
    const problems = tree.diagnostics
      .filter(d => d.severity === 'error')
      .map(d => `${d.source ?? d.provider ?? 'docs tree'}: ${d.message}`);
    if (options.tree === undefined) {
      const {loadCliSelfDocs, CLI_DOC_NAMESPACES} =
        await import('../../foundation/discovery/cli-self-docs.mjs');
      const placed = new Set(
        [...tree.nodes.values()].map(
          node => `${node.provider}\u0000${node.kind}\u0000${node.name}`,
        ),
      );
      for (const {source, doc} of (await loadCliSelfDocs()).loaded) {
        if (CLI_DOC_NAMESPACES[doc.namespace]?.reader !== 'tree') continue;
        if (
          !placed.has(`@astryxdesign/cli\u0000${doc.type}\u0000${doc.name}`)
        ) {
          problems.push(
            `${source} has namespace "${doc.namespace}", but no docs-tree namespace adopts it`,
          );
        }
      }
      // Every link between docs names a doc that exists (spec:AST-047 FR9):
      // typed fields, reference and workflow blocks, and inline links, a
      // template description's included. A reference block also includes all
      // it names. A run whose base is not Core leaves Core's docs out; a link
      // to one of them is not a problem.
      for (const node of tree.nodes.values()) {
        for (const edge of typedEdges(tree, node).unresolved) {
          problems.push(`${node.route}: ${edge}`);
        }
      }
      const coreDocs = await coreOnlyDocNames();
      /** @param {{provider: string, name: string}} target */
      const absent = target =>
        CORE_DOC_PROVIDERS.has(target.provider) && coreDocs.has(target.name);
      problems.push(...(await docsLinkProblems(catalog, tree, {absent})));
      problems.push(...(await templateLinkProblems(catalog, {absent})));
      problems.push(
        ...(await docsLinkProblems(catalog, tree, {references: true, absent})),
      );
    }
    // New findings warn: a project that passed before keeps passing
    // (0.6 compatibility), and the warning names what to fix.
    if (problems.length > 0) {
      return {
        id,
        label,
        status: 'warn',
        message: joinProblems(problems),
        fix: DOCS_TREE_FIX,
      };
    }
    // Experimental docs are checked like every other but not counted
    // (spec:AST-017 FR27).
    const nodes = [...tree.nodes.values()].filter(
      node => !isExperimentalTreeNode(tree, node),
    );
    const namespaces = nodes.filter(node => node.kind === 'namespace').length;
    return {
      id,
      label,
      status: 'pass',
      message: `The docs tree has ${nodes.length - namespaces} docs in ${namespaces} sections (${tree.roots().length} at the top), each at one route.`,
    };
  } catch (err) {
    return {
      id,
      label,
      status: 'warn',
      message: `The docs tree could not be built: ${err instanceof Error ? err.message : String(err)}`,
      fix: 'Reinstall @astryxdesign/cli.',
    };
  }
}

/**
 * Every topic reads progressively, in every language it ships: it loads, its
 * section index and each of its sections fit in one read, and no contributed
 * doc is invalid.
 * @param {DoctorContext | Partial<DoctorContext>} ctx
 * @returns {Promise<DoctorCheck>}
 */
export async function checkDocsProgressiveDisclosure(ctx) {
  const id = 'docs-progressive-disclosure';
  const label = 'Documentation navigation and size';
  const budget = kilobytes(DOC_OUTPUT_BUDGET_BYTES);
  /** @type {string[]} */
  const problems = [];
  if (ctx.docsCatalogError) {
    problems.push(
      `The docs catalog could not be built: ${ctx.docsCatalogError}`,
    );
  }
  for (const issue of ctx.docsCatalogIssues ?? []) {
    problems.push(`${issue.package ?? 'a contributed doc'}: ${issue.message}`);
  }
  let topics = 0;
  const catalog = ctx.docsCatalog;
  if (catalog) {
    // A guide the docs tree places is a topic read by its route; it is held
    // to the same budget as every flat topic.
    const tree = await projectTree(catalog);
    const placed = [...tree.nodes.values()]
      // A flat topic in a topic level is checked above, as a topic.
      .filter(node => node.kind === 'generic' && !node.ref?.flatTopic);
    // An experimental guide is checked but not counted (spec:AST-017 FR27).
    const uncounted = new Set(
      placed
        .filter(node => isExperimentalTreeNode(tree, node))
        .map(node => node.route),
    );
    const guides = placed.map(guideEntry);
    for (const entry of [...catalog.entries(), ...guides]) {
      for (const lang of [null, ...overlayLanguages(entry)]) {
        const where = lang ? `${entry.name} [${lang}]` : entry.name;
        try {
          const doc = detailView(await compileTopic(catalog, entry, lang));
          if (lang == null && !uncounted.has(entry.name)) topics += 1;
          const indexBytes = docsIndexBytes(buildDocsIndexData(doc));
          if (indexBytes > DOC_OUTPUT_BUDGET_BYTES) {
            problems.push(
              `${where}: its section index is ${kilobytes(indexBytes)}, over the ${budget} one read may return`,
            );
          }
          for (const over of oversizedDocSections(doc.sections)) {
            problems.push(
              `${where} ${over.key}: ${kilobytes(over.bytes)}, over the ${budget} one read may return`,
            );
          }
        } catch (err) {
          problems.push(
            `${where}: ${err instanceof Error ? err.message : String(err)}`,
          );
        }
      }
    }
  }
  if (problems.length > 0) {
    return {
      id,
      label,
      status: 'warn',
      message: joinProblems(problems),
      fix: 'Fix the doc each problem names; split a section that is too large into smaller ones, each with its own key.',
    };
  }
  return {
    id,
    label,
    status: 'pass',
    message: `${topics} topics: every section index and section fits in one ${budget} read.`,
  };
}

/**
 * Check 11 — the command every printed command starts with, and a warning when
 * loaded integrations declare different ones (their `cliCommand`). Then the
 * picker uses neither, so commands fall back to the package-manager guess.
 *
 * @param {DoctorContext} ctx
 * @returns {DoctorCheck}
 */
export function checkCliCommand(ctx) {
  const id = 'cli-command';
  const label = 'CLI command';
  const {command, conflict, declared} = chooseDeclaredCliCommand(
    declaredCliCommandsOf(ctx.integrations ?? []),
  );
  if (conflict) {
    const claims = declared
      .map(entry => `${entry.package} (\`${entry.command}\`)`)
      .join(', ');
    return {
      id,
      label,
      status: 'warn',
      message: `Loaded integrations declare different CLI commands: ${claims}. Neither is used, so printed commands start with \`${guessCliInvocation(ctx.cwd)}\`.`,
      fix: 'Remove the integration that does not belong here, or have every package declare the same `cliCommand` in its astryx.integration manifest.',
    };
  }
  if (command) {
    const packages = declared.map(entry => entry.package).join(', ');
    return {
      id,
      label,
      status: 'pass',
      message: `Printed commands start with \`${command}\`, the cliCommand of ${packages}.`,
    };
  }
  return {
    id,
    label,
    status: 'info',
    message: `No loaded integration declares a cliCommand, so printed commands start with \`${getCliInvocation(ctx.cwd)}\`.`,
  };
}

/**
 * Install guidance: whether the loaded integrations agree on how this app
 * adds a dependency. Left out when none gives any.
 * @param {DoctorContext} ctx
 * @returns {DoctorCheck | null}
 */
export function checkInstallGuidance(ctx) {
  const id = 'install-guidance';
  const label = 'Install guidance';
  const {
    value: guidance,
    conflict,
    declared,
  } = chooseDeclaredValue(
    declaredValuesOf(ctx.integrations ?? [], 'installGuidance'),
  );
  if (conflict) {
    const claims = declared
      .map(entry => `${entry.package} (\`${entry.value}\`)`)
      .join(', ');
    return {
      id,
      label,
      status: 'warn',
      message: `Loaded integrations give different install guidance: ${claims}. Neither is used, so install steps use the package manager's command.`,
      fix: 'Remove the integration that does not belong here, or have every package give the same `installGuidance` in its astryx.integration manifest.',
    };
  }
  if (guidance) {
    const packages = declared.map(entry => entry.package).join(', ');
    return {
      id,
      label,
      status: 'pass',
      message: `Install steps follow the installGuidance of ${packages}: \`${guidance}\`.`,
    };
  }
  return null;
}

/* ── outside a project: the computer ─────────────────────────────────── */

/**
 * What a computer check reads: the running Node, the release that answered
 * (`meta.answeredBy`), and the newest release the computer knows of.
 * @typedef {object} ComputerContext
 * @property {string} nodeVersion
 * @property {{cli: string, core: string | null, copy: string}} answeredBy
 * @property {string | null} latest the newest release known, or null
 * @property {Array<{path: string, state: import('../../foundation/agent-docs/computer-agent-text.mjs').ComputerAgentTextState}>} [agentText]
 *   each file of the computer-level agent text against this release's rendering
 * @property {import('../../foundation/env/user-settings.mjs').ComputerAgentTextSettings} [agentTextSettings]
 *   the person's choices about the computer-level agent text
 * @property {string | null} [agentTextCommand] the command the skill file
 *   tells agents to run, or null
 * @property {Array<{path: string, state: import('../../foundation/agent-docs/managed-skill-file.mjs').ManagedFileState}>} [agentTextFolders]
 *   each folder outside a project that `init --to <folder>` saved
 * @property {string | null} [agentTextInstall] the install step the skill
 *   file records for when that command is not found, or null
 * @property {string} [cwd] the folder doctor runs in, for the printed fix
 * @property {import('../../foundation/release/notices.mjs').GlobalBehind | null} [globalBehind]
 *   the CLI installed for the computer, when it is older than the newest
 *   release (outside a project)
 * @property {import('../../foundation/release/notices.mjs').ProjectLag | null} [projectLag]
 *   the project's release, when it is behind the newest (inside a project)
 * @property {{key: string, reason: string, at: number} | null} [lastNoticeSkip]
 * @property {{at: number, reason: string} | null} [lastCheckFailure] why the
 *   last update check did not reach the registry, after the last that did
 *   the newest update notice that did not print, and why (diagnostic only)
 * @property {{pid: number | null, host: string | null, since: number} | null} [stateLock]
 *   who holds the state file's lock now (diagnostic only)
 * @property {Array<import('../../foundation/env/search-path.mjs').SearchPathCommand & {upgrade?: string | null, runner?: boolean}>} [searchPathCommands]
 *   every `astryx` on the search path, with the command that upgrades it
 *   the `astryx` commands on the search path, in order
 * @property {import('../../foundation/integrations/computer-integrations.mjs').ComputerIntegrationCandidate[]} [computerIntegrations]
 *   the integrations installed beside the running CLI
 * @property {string[]} [loadedComputerIntegrations] the names of those that
 *   loaded outside a project
 * @property {Array<{package: string, severity: string, message: string}>} [computerIntegrationIssues]
 *   the issues in the contributions of those that loaded
 * @property {((name: string) => string | null) | null} [integrationUpdate]
 *   the command that updates one of them, beside a CLI installed for the
 *   computer
 * @property {boolean} [integrationsUpdateWithTool] they sit in a tool's
 *   package set, which updates them
 * @property {string[]} [folderIntegrations] the names of the integrations the
 *   folder loads itself, whose copies win over the computer's
 */

/**
 * The release that answered this run outside a project, and the Core it
 * reads from.
 * @param {ComputerContext} ctx
 * @returns {DoctorCheck}
 */
export function checkAnsweringRelease(ctx) {
  const {cli, core} = ctx.answeredBy;
  return {
    id: 'answering-release',
    label: 'Release that answered',
    status: core ? 'pass' : 'info',
    message: `${
      core
        ? `CLI ${cli} with Core ${core} answered, outside a project.`
        : `CLI ${cli} answered, outside a project. It installs Core ${cli} into the per-user cache the first time a command needs it.`
    } How each folder is answered: \`${formatCliCommand('astryx docs global', ctx.cwd)}\`.`,
  };
}

/**
 * The newest release this computer knows of, beside the one that answered
 * (spec AST-081 FR10). Runs inside and outside a project, and is always
 * info. Inside one, a release behind the newest names the install and
 * upgrade commands; outside one, a CLI installed for the computer that is
 * behind names the command of the package manager that installed it, after
 * the Node it needs when the computer runs an older one. Doctor installs
 * nothing.
 * @param {ComputerContext} ctx
 * @returns {DoctorCheck}
 */
export function checkNewestRelease(ctx) {
  const check = newestReleaseCheck(ctx);
  const notes = [
    checkFailureNote(ctx.lastCheckFailure),
    skipNote(ctx.lastNoticeSkip),
    lockNote(ctx.stateLock),
  ].filter(Boolean);
  return notes.length > 0
    ? {...check, message: [check.message, ...notes].join(' ')}
    : check;
}

/**
 * The note on a state-file lock held right now, which keeps notices from
 * being recorded (diagnostic only).
 * @param {{pid: number | null, host: string | null, since: number} | null | undefined} lock
 * @returns {string | null}
 */
function lockNote(lock) {
  if (!lock) return null;
  const by =
    lock.pid == null
      ? ''
      : ` by process ${lock.pid}${lock.host ? ` on ${lock.host}` : ''}`;
  return `The state file's lock is held${by} since ${new Date(lock.since).toISOString()}.`;
}

/**
 * The note on an update check that did not reach the registry (diagnostic
 * only): no check, no notices.
 * @param {{at: number, reason: string} | null | undefined} failed
 * @returns {string | null}
 */
function checkFailureNote(failed) {
  if (!failed) return null;
  const why =
    failed.reason === 'npm-missing'
      ? 'npm could not be started'
      : failed.reason === 'bad-reply'
        ? "npm's answer named no release"
        : failed.reason.startsWith('npm-failed: ')
          ? `npm failed (${failed.reason.slice('npm-failed: '.length)}); its registry and proxy settings decide where it asks`
          : failed.reason;
  return `The last update check, ${new Date(failed.at).toISOString()}, did not reach the registry: ${why}.`;
}

/** What a recorded notice skip's reason means, for doctor's update line. */
const SKIP_REASONS = {
  'already-shown': 'it had already printed that day',
  'no-newer': 'no newer release was known',
  'no-project':
    'the folder belongs to no Astryx project, so no install command fits',
};

/**
 * The note on the last update notice that did not print, for diagnosis
 * (diagnostic state, not a contract).
 * @param {{key: string, reason: string, at: number} | null | undefined} skip
 * @returns {string | null}
 */
function skipNote(skip) {
  if (!skip) return null;
  const why =
    /** @type {Record<string, string>} */ (SKIP_REASONS)[skip.reason] ??
    skip.reason;
  return `Last update notice skipped ${new Date(skip.at).toISOString()} (${skip.key}): ${why}.`;
}

/**
 * {@link checkNewestRelease} without the skip note.
 * @param {ComputerContext} ctx
 * @returns {DoctorCheck}
 */
function newestReleaseCheck(ctx) {
  const {latest, globalBehind: behind, projectLag: lag} = ctx;
  const {cli} = ctx.answeredBy;
  const base = {
    id: 'newest-release',
    label: 'Newest release',
    status: /** @type {const} */ ('info'),
  };
  if (behind) {
    return {
      ...base,
      message: `${availableLine(behind.current, behind.newest)}. The CLI installed for the computer stays on its release until you upgrade it.`,
      fix: `${upgradeLine(behind.command, behind.node)}.`,
    };
  }
  if (lag) {
    return {
      ...base,
      message: `This project uses Astryx ${lag.current}; ${lag.newest} is the newest.`,
      fix: `${upgradeLine(`${lag.install}, then ${lag.upgrade}`, lag.node)}.`,
    };
  }
  if (!latest) {
    return {
      ...base,
      message:
        "Newest release unknown: no update check recorded here. Only a copy installed for the computer checks, daily in the background after a command; a project's copy changes only when the project upgrades it; a tool running its own copy picks its release.",
    };
  }
  if (
    isValidSemver(latest) &&
    isValidSemver(cli) &&
    semverCompare(latest, cli) > 0
  ) {
    return {
      ...base,
      message: `Release ${latest} is newer than ${cli}, the release that answered.`,
    };
  }
  return {
    ...base,
    message: `No newer release is known: the newest is ${latest}.`,
  };
}

/**
 * The `astryx` commands on the search path (spec AST-081 FR11): the first is
 * the one a shell runs. Warns when it is not the Astryx CLI, or is a release
 * that predates the hand-off and so answers every folder itself.
 * @param {ComputerContext} ctx
 * @returns {DoctorCheck}
 */
export function checkCliOnPath(ctx) {
  const rows = ctx.searchPathCommands ?? [];
  const base = {id: 'cli-on-path', label: '`astryx` on the search path'};
  const describe = (
    /** @type {import('../../foundation/env/search-path.mjs').SearchPathCommand} */ row,
  ) =>
    row.astryx
      ? `${row.file} (CLI ${row.version ?? 'of unknown version'})`
      : `${row.file} (not the Astryx CLI)`;
  const others = rows.slice(1);
  const othersNote =
    others.length > 0
      ? ` Later on the search path: ${others.map(describe).join(', ')}.`
      : '';
  const [first] = rows;
  if (!first) {
    return {
      ...base,
      status: 'info',
      message:
        'No `astryx` command on the search path, so `astryx` runs only through a package manager.',
      fix: 'To run the CLI in any folder, install it for the computer: `npm i -g @astryxdesign/cli`.',
    };
  }
  if (!first.astryx) {
    return {
      ...base,
      status: 'warn',
      message: `The first \`astryx\` on the search path, ${first.file}, is not the Astryx CLI, so \`astryx\` runs another program.${othersNote}`,
      fix: 'Remove that program from the search path, or put the folder of the CLI installed for the computer before it.',
    };
  }
  if (first.handsOff === false) {
    return {
      ...base,
      status: 'warn',
      message: `The first \`astryx\` on the search path, ${first.file}, runs CLI ${first.version ?? 'of unknown version'}, which predates the hand-off and answers every folder itself.${othersNote}`,
      fix: `To upgrade, run: \`${first.upgrade ?? 'npm i -g @astryxdesign/cli@latest'}\`.`,
    };
  }
  return {
    ...base,
    status: 'pass',
    message: `\`astryx\` runs ${describe(first)}.${othersNote}`,
  };
}

/**
 * The computer-level agent text (spec AST-081 FR4, FR8): turned off, present
 * and equal to this release's rendering, present but different, or absent,
 * for the files the chosen agents read. Always `info`: the text is optional,
 * so it never warns or fails. A file Astryx did not write counts as absent,
 * and a file a person edited is named; both are kept as they are.
 * @param {ComputerContext} ctx
 * @returns {DoctorCheck}
 */
export function checkComputerAgentText(ctx) {
  const state =
    ctx.agentTextSettings && ctx.agentText ? null : computerAgentTextState();
  const settings =
    ctx.agentTextSettings ??
    /** @type {NonNullable<typeof state>} */ (state).settings;
  const base = {
    id: 'computer-agent-text',
    label: 'Computer-level agent text',
    status: /** @type {const} */ ('info'),
  };
  const folders =
    ctx.agentTextFolders ??
    (state ? state.folders : []);
  const staleFolders = folders.filter(f => f.state === 'differs');
  const deletedFolders = folders.filter(f => f.state === 'absent');
  const keptFolders = folders.filter(f => f.state === 'edited' || f.state === 'foreign');
  const folderNote =
    (folders.length > 0
      ? ` Also in the folders \`init --to\` saved: ${folders.map(f => f.path).join(', ')}.`
      : '') +
    (staleFolders.length > 0
      ? ` From another release there: ${staleFolders.map(f => f.path).join(', ')}; the CLI installed for the computer refreshes them after its next upgrade, and \`${formatCliCommand('init --to <folder>', ctx.cwd)}\` writes one now.`
      : '') +
    (deletedFolders.length > 0
      ? ` Deleted there, so not refreshed: ${deletedFolders.map(f => f.path).join(', ')}; \`${formatCliCommand('init --to <folder>', ctx.cwd)}\` writes one again.`
      : '') +
    (keptFolders.length > 0
      ? ` Kept as they are (edited, or not written by Astryx): ${keptFolders.map(f => f.path).join(', ')}.`
      : '');
  if (!settings.install) {
    return {
      ...base,
      message:
        `The computer-level agent text is turned off (\`astryx init --user --remove-agents\`), so the CLI installed for the computer does not write it.${folderNote}`,
      fix: `To turn it back on, run \`${formatCliCommand('astryx init --user', ctx.cwd)}\`.`,
    };
  }
  const entries =
    ctx.agentText ?? /** @type {NonNullable<typeof state>} */ (state).entries;
  const command = ctx.agentText
    ? (ctx.agentTextCommand ?? null)
    : /** @type {NonNullable<typeof state>} */ (state).command;
  const recorded =
    (ctx.agentText
      ? ctx.agentTextInstall
      : /** @type {NonNullable<typeof state>} */ (state).install) ?? null;
  const fix = `Run \`${formatCliCommand('astryx init --user', ctx.cwd)}\`.`;
  const [file, ...links] = entries;
  const home = (/** @type {{path: string}} */ e) => displayHomePath(e.path);
  const linked = links.filter(l => l.state === 'linked').map(home);
  const copied = links.filter(l => l.state === 'current').map(home);
  const skipped = links
    .filter(l => l.state === 'foreign' || l.state === 'edited')
    .map(home);
  const dangling = links.filter(l => l.state === 'dangling').map(home);
  const missing = links
    .filter(l => l.state === 'absent' || l.state === 'differs')
    .map(home);
  const linkNote =
    folderNote +
    (linked.length > 0 ? ` Linked into: ${linked.join(', ')}.` : '') +
    (copied.length > 0 ? ` Copied into: ${copied.join(', ')}.` : '') +
    (skipped.length > 0
      ? ` Not linked, because something Astryx did not create is there: ${skipped.join(', ')}.`
      : '') +
    (dangling.length > 0
      ? ` Linked, but the skill folder the link points to is not there, so agents reading it see nothing (as in a container that mounts only that folder): ${dangling.join(', ')}.`
      : '') +
    (missing.length > 0 ? ` Not linked yet: ${missing.join(', ')}.` : '');
  if (file.state === 'foreign' || file.state === 'edited') {
    return {
      ...base,
      message: `${home(file)} ${file.state === 'edited' ? 'was edited since Astryx wrote it' : 'was not written by Astryx'}, so it is left as it is (delete it to get the current text).${linkNote}`,
    };
  }
  if (file.state === 'absent') {
    return {
      ...base,
      message: `No computer-level agent text: agents outside a project with Astryx agent docs do not know Astryx is here.${linkNote}`,
      fix,
    };
  }
  const current = file.state === 'current';
  const status = `${current ? 'The computer-level agent text matches this release' : "The computer-level agent text differs from this release's"}: ${home(file)}.`;
  // The skill outlives the CLI it names when the home folder outlasts the
  // folder the CLI is installed in, as on a machine whose system folders
  // reset on restart. Reported only when no `astryx` command is on the search
  // path at all, apart from a package runner's own copy, which it puts first
  // only for the run it starts (the way back when the global CLI is gone).
  // Any other `astryx`, even one the scan cannot trace to the package, such
  // as the shim of Volta, asdf or mise, may well run the CLI, so doctor stays
  // quiet here and cli-on-path reports what it can; never a false "gone".
  // The reinstalled copy refreshes the text too.
  const rows = ctx.searchPathCommands;
  if (command === COMPUTER_COMMAND && rows && !rows.some(r => !r.runner)) {
    return {
      ...base,
      message: `${status} It tells agents to run \`${COMPUTER_COMMAND}\`, but no \`${COMPUTER_COMMAND}\` command is on the search path, so agents that read it find no CLI to run (as when a restart removes the CLI installed for the computer and keeps the home folder).${linkNote}`,
      fix: recorded
        ? `Run \`${recorded}\`, the step the skill names for when \`${COMPUTER_COMMAND}\` is not found.`
        : `Install it for the computer: \`${COMPUTER_INSTALL_STEP}\`.`,
    };
  }
  return {
    ...base,
    message: `${status}${linkNote}`,
    ...(!current || missing.length > 0 || dangling.length > 0 ? {fix} : {}),
  };
}

/**
 * The integrations installed for the computer (spec AST-081 FR12). Outside a
 * project: each one that loads, and a warning for each that is skipped
 * because its peer ranges exclude the answering release, fails to load, or
 * has issues in its contributions. The everyday commands print one line for
 * such issues that points here.
 * @param {ComputerContext} ctx
 * @returns {DoctorCheck}
 */
export function checkComputerIntegrations(ctx) {
  const found = ctx.computerIntegrations ?? [];
  const loaded = new Set(ctx.loadedComputerIntegrations ?? []);
  const base = {
    id: 'computer-integrations',
    label: 'Integrations installed for this computer',
  };
  if (found.length === 0) {
    return {
      ...base,
      status: 'info',
      message:
        'No integration is installed beside the CLI installed for this computer.',
    };
  }
  const label = (/** @type {{name: string, version?: string}} */ c) =>
    c.version ? `${c.name}@${c.version}` : c.name;
  const own = new Set(ctx.folderIntegrations ?? []);
  const shadowed = found.filter(c => own.has(c.name));
  const rest = found.filter(c => !own.has(c.name));
  const used = rest.filter(c => !c.incompatible && loaded.has(c.name));
  const skipped = rest.filter(c => c.incompatible);
  const failed = rest.filter(c => !c.incompatible && !loaded.has(c.name));
  /** @type {Map<string, string[]>} the issue messages of each package */
  const issuesOf = new Map();
  for (const issue of ctx.computerIntegrationIssues ?? []) {
    issuesOf.set(issue.package, [
      ...(issuesOf.get(issue.package) ?? []),
      issue.message,
    ]);
  }
  const withIssues = used.filter(c => issuesOf.has(c.name));
  const notes = [
    used.length > 0
      ? `Used outside a project: ${used.map(label).join(', ')}.`
      : '',
    ...withIssues.map(c => {
      const messages = issuesOf.get(c.name) ?? [];
      return `${label(c)} has ${messages.length} integration issue${messages.length === 1 ? '' : 's'}: ${messages.join(' ')}`;
    }),
    ...shadowed.map(
      c =>
        `${label(c)} is not used here: this folder loads its own copy of ${c.name}.`,
    ),
    ...skipped.map(c => `Skipped ${label(c)}: ${c.incompatible}.`),
    ...failed.map(c => `${label(c)} could not be loaded.`),
  ].filter(Boolean);
  const fixes = [
    ...skipped.map(
      c => `install a release of ${c.name} that supports this CLI`,
    ),
    ...failed.map(
      c =>
        `run \`${formatCliCommand(`astryx doctor integration validate ${c.name}`, ctx.cwd)}\``,
    ),
  ];
  // The issues are in the package's own files: its maintainer fixes them, so
  // anyone else needs a newer release.
  const advice = withIssues.map(c => {
    const one = (issuesOf.get(c.name) ?? []).length === 1;
    const command = ctx.integrationUpdate?.(c.name) ?? null;
    const how = command
      ? ` To get one, run \`${command}\`.`
      : ctx.integrationsUpdateWithTool
        ? ' It updates with the tool that runs this CLI.'
        : '';
    return `If you maintain ${c.name}, the ${one ? 'fix in the issue is' : 'fixes in the issues are'} yours. Otherwise, a newer release of ${c.name} needs to fix ${one ? 'it' : 'them'}.${how}`;
  });
  const fix = [
    ...(fixes.length > 0 ? [`To fix: ${fixes.join('; ')}.`] : []),
    ...advice,
  ].join(' ');
  return {
    ...base,
    status:
      withIssues.length + skipped.length + failed.length > 0 ? 'warn' : 'pass',
    message: notes.join(' '),
    ...(fix ? {fix} : {}),
  };
}

/**
 * Inside a project, the integrations installed for the computer that the
 * project does not install: available, never used (spec AST-081 FR12).
 * Always info.
 * @param {{installed: Set<string>, candidates: import('../../foundation/integrations/computer-integrations.mjs').ComputerIntegrationCandidate[], install: ((name: string) => string) | null, elsewhere?: boolean}} input
 *   `install`: the command that adds a package with the project's package
 *   manager (read by the adapter); null when the folder belongs to no
 *   project, or `elsewhere`: its package.json is not the project's, where the
 *   fix points at the project's folder
 * @returns {DoctorCheck}
 */
export function checkComputerIntegrationsAvailable({
  installed,
  candidates,
  install,
  elsewhere = false,
}) {
  const available = candidates.filter(c => !installed.has(c.name));
  const base = {
    id: 'computer-integrations',
    label: 'Integrations installed for this computer',
    status: /** @type {const} */ ('info'),
  };
  if (available.length === 0) {
    return {
      ...base,
      message:
        'No integration installed for this computer is missing from this project.',
    };
  }
  const add = install;
  return {
    ...base,
    message: `Installed for this computer but not in this project, so not used here: ${available.map(c => c.name).join(', ')}.`,
    ...(add
      ? {
          fix: `To use one in this project, run ${available.map(c => `\`${add(c.name)}\``).join(' or ')}.`,
        }
      : elsewhere
        ? {fix: NO_PROJECT_FIX}
        : {}),
  };
}

/**
 * The checks doctor runs outside a project, in order.
 * @type {Array<(ctx: ComputerContext) => DoctorCheck>}
 */
export const COMPUTER_CHECKS = [
  ctx =>
    checkNodeVersion({
      cwd: '',
      nodeVersion: ctx.nodeVersion,
      coreDir: null,
      configPath: null,
    }),
  checkAnsweringRelease,
  checkNewestRelease,
  checkCliOnPath,
  checkComputerIntegrations,
  checkComputerAgentText,
];

/**
 * Doctor outside a project: the computer, never the folder.
 * @param {string} cwd
 * @returns {Promise<DoctorReport>}
 */
async function runComputerChecks(cwd) {
  /** @type {ComputerContext} */
  const ctx = {
    nodeVersion: process.versions.node,
    cwd,
    ...releaseFacts(cwd, {project: false}),
  };
  Object.assign(ctx, await computerIntegrationsOutside(cwd));
  const checks = COMPUTER_CHECKS.map(fn => fn(ctx));
  const summary = {pass: 0, warn: 0, fail: 0, info: 0};
  for (const c of checks) summary[c.status] += 1;
  return {checks, summary};
}

/**
 * Where `search` and `build` keep their gathered catalog between runs, how
 * much it holds, and the most it and jiti's transpile cache hold; and, in a
 * run under Yarn Plug'n'Play's loader, that the run keeps none
 * (runsUnderPnp). Left out of a checkout, which keeps none. The brief names
 * only the folder, its entries and size, the command that prints the whole
 * message, and the command that removes the kept folders.
 * @param {Pick<DoctorContext, 'cwd'>} ctx
 * @returns {DoctorCheck | null}
 */
export function checkGatherCache(ctx) {
  const summary = gatherCacheSummary();
  if (summary == null) return null;
  const size = `${(summary.bytes / (1024 * 1024)).toFixed(1)} MB`;
  const entries = `${summary.entries} ${summary.entries === 1 ? 'entry' : 'entries'}`;
  const kept = [summary.dir];
  if (isDirectory(summary.transpiledDir)) kept.push(summary.transpiledDir);
  return {
    id: 'gather-cache',
    label: 'Kept catalog cache',
    status: 'info',
    brief: `${entries} (${size}) in ${summary.dir}. \`${formatCliCommand('doctor --json', ctx.cwd)}\` lists every kept item and the size limits. To clear the caches, run: ${removeFolderCommand(kept)}.`,
    message: `search, build, component, template, theme, discover, docs and doctor keep what they gather (search's catalogs, each integration's check results, template discovery's records, the component list and whether the installed Core still matches the stored one, Core's and integrations' components with the doc parts the component matcher scores, Core hooks' declared keywords, integrations' theme records, what theme build checks a theme against in Core's component docs, the JavaScript theme build compiles from a theme's local TypeScript or JSX modules, what theme build finds when it checks a theme's pseudo-class keys, token names and settings the browser won't show as written, the lookup commands' not-found hint's name summaries, npm's list of the files an integration package packs, the CLI's own docs tree, what template reads from a template's source to name the components it uses, discover's record of the integrations a project loads and what each adds, and what it searches in its sources' saved copies, which search's discover line reads, doctor's docs checks and theme-wiring scan, what doctor's Core-props check finds in the project's source files, keyed by the folders it lists and the files it reads, and by the TypeScript, Core and project-config versions it used, and what doctor's Core-button check finds in the project's source files, keyed by the folders it lists and the files it reads, and by the installed packages and Node.js version it used) in ${summary.dir} (${entries}, ${size})${summary.pnp ? ", but not in a run under Yarn Plug'n'Play's loader, such as `yarn astryx`, which gathers every time" : ''}; each is used only while nothing it read has changed, the installed CLI's own files judged by its build id and folder (an upgrade, a reinstall or a copy in another folder changes them; in-place edits aren't supported), and deleting the folder clears it. A lookup command's not-found path may also create the folder, for its name index, and so may an integration package's \`integration check\` of itself, for npm's list. On Linux, when a debug handler is set, runs also keep the locale and time zone here. The folder holds at most ${summary.limitBytes / (1024 * 1024)} MB, dropping oldest entries first; the transpile cache in ${summary.transpiledDir} keeps its copies in ${SUBFOLDERS} subfolders, each holding at most 1/${SUBFOLDERS} of that, and drops the copies made longest ago first.`,
  };
}

/**
 * The single folder where earlier CLIs left jiti's own copies of transpiled
 * code, which this CLI never reads, and the command that removes it. Found by
 * one stat, never a listing: that folder can hold so many files that reading
 * it takes minutes.
 * @param {import('../../foundation/env/user-dirs.mjs').UserDirOptions} [options]
 * @returns {DoctorCheck | null}
 */
export function checkOldTranspileCache(options) {
  const dir = oldTranspileCacheDir(options);
  try {
    if (!fs.lstatSync(dir).isDirectory()) return null;
  } catch {
    return null;
  }
  const remove = removeFolderCommand(dir, options?.platform);
  return {
    id: 'old-transpile-cache',
    label: 'Old transpile cache',
    status: 'info',
    message: `An earlier Astryx CLI left transpiled copies in ${dir}. This CLI keeps its copies in ${transpiledCacheDir(options)} and never reads the old folder.`,
    fix: `To remove it, run: ${remove}. An earlier CLI that still runs on this computer makes it again.`,
  };
}

/**
 * The command that removes one or more folders and all they hold:
 * PowerShell's on Windows, a POSIX shell's elsewhere, each path quoted as
 * each shell reads it.
 * @param {string | string[]} dirs
 * @param {string} [platform]
 * @returns {string}
 */
export function removeFolderCommand(dirs, platform = process.platform) {
  const folders = (Array.isArray(dirs) ? dirs : [dirs]).map(dir =>
    quoteCommandArgument(dir, platform),
  );
  return platform === 'win32'
    ? `Remove-Item -Recurse -Force -LiteralPath ${folders.join(', ')}`
    : `rm -rf ${folders.join(' ')}`;
}

/**
 * Whether a path is a folder, by one stat.
 * @param {string} dir
 * @returns {boolean}
 */
function isDirectory(dir) {
  try {
    return fs.statSync(dir).isDirectory();
  } catch {
    return false;
  }
}

/**
 * Ordered list of synchronous check functions. Append here to add a check.
 * (checkConfig is async and is awaited separately by {@link runChecks}.)
 * A check that returns null does not apply to the project and is left out.
 * @type {Array<(ctx: DoctorContext) => DoctorCheck | null>}
 */
export const SYNC_CHECKS = [
  checkNodeVersion,
  checkCoreInstalled,
  checkCoreStylesheets,
  checkPageColorScheme,
  checkBaseInstalled,
  checkVersionAlignment,
  checkImplicitIntegrations,
  checkConfiguredIntegrations,
  checkProviderIdentity,
  checkIntegrationIssues,
  checkIntegrationCoreRange,
  checkIconSets,
  checkIconPlaceholders,
  checkIconImports,
  checkButtonActions,
  checkCoreProps,
  checkAgentDocs,
  checkSkillPlaces,
  checkPeerDeps,
  checkPackageManager,
  checkCliCommand,
  checkInstallGuidance,
  checkGatherCache,
  () => checkOldTranspileCache(),
];

/**
 * The checks that read Core. A project whose base is not Core reads no Core,
 * so they are left out of it, with the `themes` check, which counts Core's
 * theme packages.
 * @type {ReadonlySet<(ctx: DoctorContext) => DoctorCheck | null>}
 */
const CORE_CHECKS = new Set([
  checkCoreInstalled,
  checkCoreStylesheets,
  checkPageColorScheme,
  checkVersionAlignment,
  checkPeerDeps,
]);

/**
 * Run all diagnostic checks and return a structured report.
 *
 * @param {object} [options]
 * @param {string} [options.cwd] - Directory to diagnose (default: process.cwd()).
 * @param {string} [options.built] - A finished build to check for Astryx
 *   use: a project folder, a build output folder, or one built file
 *   (built-checks.mjs). Without it, the checks are unchanged.
 * @returns {Promise<DoctorReport>}
 */
export async function runChecks(options = {}) {
  if (options.built != null) {
    const {built, ...rest} = options;
    const report = await runChecks(rest);
    const cwd = rest.cwd ?? process.cwd();
    const checks = [
      ...report.checks,
      ...checkBuilt(built, {
        cwd,
        packages: builtIntegrationPackages(built, cwd),
        sourceBuild: sourceBuildOf(builtProjectRoot(built, cwd)),
      }),
    ];
    const summary = {pass: 0, warn: 0, fail: 0, info: 0};
    for (const c of checks) summary[c.status] += 1;
    return {checks, summary};
  }
  const cwd = options.cwd ?? process.cwd();
  if (outsideProject(cwd)) return runComputerChecks(cwd);
  const coreDir = findProjectCoreDir(cwd);
  // findConfigPath throws when multiple config files coexist. That's a
  // misconfiguration doctor exists to report — catch it and surface it through
  // checkConfig as a FAIL rather than crashing the whole diagnostic engine.
  let configPath = null;
  let configError = null;
  try {
    configPath = findConfigPath(cwd);
  } catch (err) {
    configError = /** @type {Error} */ (err);
  }

  // Resolve integrations the project actually loaded (best-effort; never throws).
  /** @type {import('../../foundation/integrations/integrations.mjs').LoadedIntegration[]|null} */
  let integrations = null;
  // A docs read falls back to the built-in topics when the project cannot be
  // read, so the docs checks do too; the config check reports the config.
  /** @type {DocsCatalog|null} */
  let docsCatalog = DocsCatalog.fromBuiltins();
  /** @type {Array<{package?: string, code: string, message: string}>} */
  let docsCatalogIssues = [];
  /** @type {string|null} */
  let docsCatalogError = null;
  /** @type {Array<{package: string, code: string, severity: 'warning'|'error', message: string}>|null} */
  let integrationIssues = null;
  /** @type {Array<{spec: string, error: string}>|null} */
  let autolinkFailures = null;
  /** @type {Array<{spec: string, label: string, error: string|null}>|null} */
  let configuredIntegrations = null;
  /** @type {string|null} */
  let projectError = null;
  /** @type {Awaited<ReturnType<import('../../foundation/config/project.mjs').Project['iconSets']>> | null} */
  let iconSets = null;
  /** @type {import('../../foundation/config/project.mjs').Project | null} */
  let project = null;
  try {
    // Doctor judges the project, so it reads only the Core the project
    // installed, never a carried one (spec AST-081 FR3).
    project = await Project.load(cwd, {core: 'project'});
  } catch (err) {
    // A project the CLI cannot load leaves the checks that need it
    // skipped. The reason is kept: those checks and the config
    // check quote it, so a skip is never silent.
    projectError = err instanceof Error ? err.message : String(err);
  }
  if (project) {
    try {
      integrations = project.loadedIntegrations;
      // An installed dependency whose manifest cannot be loaded is kept out of
      // loadedIntegrations on purpose. The provider ledger still records it.
      const ledgerMap = providerLedgerOf(project);
      const ledger = [...ledgerMap.values()];
      // The package that stands for a configured name: when the package
      // being authored replaces the configured copy, the authored package's
      // outcome is the one that matters, so a broken authored manifest fails
      // the check even though the configured copy itself loaded. A package
      // set aside for a provider conflict keeps its own outcome.
      /** @param {import('../../foundation/integrations/provider-resolution.mjs').ProviderLedgerEntry} entry */
      const standsFor = entry => {
        let current = entry;
        const seen = new Set();
        while (
          current.outcome === 'set-aside' &&
          current.reason === 'replaced-by-authored' &&
          current.winner != null &&
          !seen.has(current.winner) &&
          ledgerMap.has(current.winner)
        ) {
          seen.add(current.winner);
          current = /** @type {typeof entry} */ (ledgerMap.get(current.winner));
        }
        return current;
      };
      // Every package a configured name reached, however it was resolved.
      configuredIntegrations = ledger
        .filter(entry =>
          entry.refs.some(
            ref => ref.source === 'configured' && ref.repeat !== true,
          ),
        )
        .map(entry => {
          const ref = entry.refs.find(
            candidate => candidate.source === 'configured',
          );
          const effective = standsFor(entry);
          // When node_modules/<name> links back to the package being authored,
          // the configured and local candidates share one real path and one
          // entry whose outcome is the set-aside; the authored (`local`)
          // candidate on that entry carries the load error, so it is the
          // outcome that counts. Reading it from the ref, not by comparing
          // paths, holds whether or not the working directory is itself a
          // symlink.
          const authored = effective.refs.find(
            candidate => candidate.source === 'local',
          );
          const authoredError =
            authored?.integration?.__loadError ?? authored?.error ?? null;
          const loadError =
            effective.outcome === 'load-failed'
              ? (effective.error ?? 'its manifest could not be loaded')
              : authoredError != null
                ? String(authoredError)
                : null;
          return {
            spec: ref?.spec ?? entry.label,
            label: entry.integration?.name ?? ref?.spec ?? entry.label,
            error: loadError,
          };
        });
      autolinkFailures = ledger
        .filter(
          entry =>
            entry.outcome === 'load-failed' &&
            entry.candidate.source === 'autolinked',
        )
        .map(entry => ({
          spec: entry.candidate.spec ?? entry.label,
          error: entry.error ?? 'its manifest could not be loaded',
        }));
      try {
        docsCatalog = await project.docs();
        docsCatalogIssues = (await project.issues()).filter(
          issue => issue.code === 'invalid_doc',
        );
      } catch (err) {
        docsCatalog = null;
        docsCatalogError = err instanceof Error ? err.message : String(err);
      }
      try {
        iconSets = iconFeatureGate(project).on
          ? await project.iconSets()
          : null;
      } catch {
        iconSets = null;
      }
      integrationIssues = await project.issues();
    } catch {
      // Best-effort: once the project has loaded, a later read that throws
      // leaves the remaining fields at their defaults. It is no reason to
      // blame the config, so it never becomes projectError.
    }
  }

  /** @type {DoctorContext['skillPlaces']} */
  let skillPlaces = null;
  try {
    skillPlaces = await readSkillPlaces(cwd);
  } catch {
    // Unreadable places leave the skill-places check out.
  }

  /** @type {DoctorContext} */
  const ctx = {
    cwd,
    nodeVersion: process.versions.node,
    coreDir,
    skillPlaces,
    ownCli: projectHasOwnCli(cwd),
    projectCore: projectCoreVersion(cwd),
    addedThemePackages: addedThemePackages(cwd),
    configPath,
    integrations,
    docsCatalog,
    docsCatalogIssues,
    docsCatalogError,
    integrationIssues,
    autolinkFailures,
    configuredIntegrations,
    configError,
    projectError,
    iconSets,
    // Set after the docs checks, below.
    iconPlaceholders: null,
    iconImports: null,
    buttonActions: null,
    coreProps: null,
    base: project?.base.ok ? project.base.base : coreBase(),
  };
  const readsCore = ctx.base?.core !== false;

  // The checks that read only files, each kept while every file it read is
  // unchanged; the Core the project loads is part of what they read. They
  // run first, though they print last: a kept check depends on every file
  // its run read before it, and the placeholder-icon scan and the wiring
  // scan below read the app's source, which the docs never read.
  const where = {cwd, coreDir: coreDir ?? null};
  const docsChecks = [
    await keptFileCheck({name: 'cli-docs', ...where}, () => checkCliDocs(ctx)),
    await keptFileCheck({name: 'docs-tree', ...where}, () =>
      checkDocsTree(ctx),
    ),
    await keptFileCheck({name: 'docs-progressive', ...where}, () =>
      checkDocsProgressiveDisclosure(ctx),
    ),
  ];
  // Only a project where icon features are on and a main set is decided
  // scans its source for placeholders: no other project gets the check.
  if (iconSets && placeholderMainSet(iconSets)) {
    try {
      const projectDir = findPackageRoot(cwd) ?? cwd;
      ctx.iconPlaceholders = findIconPlaceholders(projectDir);
      ctx.iconImports = findIconImports(projectDir, iconSets);
    } catch {
      // A scan that fails leaves the icon facts unknown.
      ctx.iconSets = null;
    }
  }

  // The props scan reads the app's source, Core's docs, and Core's types
  // with the project's TypeScript, and runs nothing, so it is kept like the
  // docs checks; a scan that fails leaves the check out.
  if (readsCore) {
    try {
      const projectDir = findPackageRoot(cwd) ?? cwd;
      ctx.coreProps = await keptFileCheck(
        {name: 'core-props', ...where},
        () => findUnknownCoreProps(projectDir),
        CORE_PROPS_CODEC,
      );
    } catch {
      ctx.coreProps = null;
    }
  }

  // A project on Core scans its own source for buttons that do nothing. The
  // scan reads only files and folders and runs nothing, so it is kept like
  // the docs checks.
  if (readsCore) {
    try {
      const projectDir = findPackageRoot(cwd) ?? cwd;
      ctx.buttonActions = await keptFileCheck(
        {name: 'button-actions', ...where},
        async () => findButtonsWithoutAction(projectDir),
        BUTTON_ACTIONS_CODEC,
      );
    } catch {
      // A scan that fails leaves the check out.
      ctx.buttonActions = null;
    }
  }

  /** @type {DoctorCheck[]} */
  const checks = [];
  // Run the theme checks and config check after the environment checks. The
  // released `themes` check keeps its place, ahead of the app-theme checks.
  for (const fn of SYNC_CHECKS) {
    const check = readsCore || !CORE_CHECKS.has(fn) ? fn(ctx) : null;
    if (check) checks.push(check);
    if (fn === checkVersionAlignment) {
      const appThemeChecks = await checkAppThemes(cwd);
      // The wiring scan reads only files and modules (the app's source, the
      // themes and the packages that declare them) and runs nothing, so it is
      // kept like the docs checks.
      const wiring = await keptFileCheck(
        {name: 'theme-wiring', cwd, coreDir: coreDir ?? null},
        () => themeImportWiring(cwd),
        THEME_WIRING_CODEC,
      );
      if (readsCore) checks.push(checkThemes(cwd, appThemeChecks, wiring));
      checks.push(...withProviderWiring(appThemeChecks, wiring));
      checks.push(await checkConfig(ctx));
    }
  }
  const facts = releaseFacts(cwd, {project: true});
  checks.push(
    checkNewestRelease({
      nodeVersion: ctx.nodeVersion,
      answeredBy: facts.answeredBy,
      latest: facts.latest,
      projectLag: facts.projectLag,
      lastNoticeSkip: facts.lastNoticeSkip,
      lastCheckFailure: facts.lastCheckFailure,
      stateLock: facts.stateLock,
    }),
  );
  checks.push(
    checkCliOnPath({
      nodeVersion: ctx.nodeVersion,
      answeredBy: facts.answeredBy,
      latest: null,
      searchPathCommands: facts.searchPathCommands,
    }),
  );
  {
    const loadedNames = (project?.loadedIntegrations ?? []).map(
      (/** @type {{name: string}} */ i) => i.name,
    );
    const candidates = await computerIntegrationsToAdd(cwd, loadedNames);
    checks.push(
      checkComputerIntegrationsAvailable({
        installed: new Set(loadedNames),
        candidates,
        install: installCommandFor(cwd),
        elsewhere: insideProjectElsewhere(cwd),
      }),
    );
  }
  checks.push(await checkAuthoringDocs(ctx));
  checks.push(...docsChecks);

  const summary = {pass: 0, warn: 0, fail: 0, info: 0};
  for (const c of checks) summary[c.status] += 1;

  return {checks, summary};
}

/**
 * Programmatic API: run the doctor and return the same envelope shape that
 * `astryx doctor --json` emits.
 *
 * @param {import('./doctor.type.mjs').DoctorOptions} [options]
 * @returns {Promise<{type: 'doctor', data: DoctorReport}>}
 */
export async function doctor(options = {}) {
  const report = await runChecks(options);
  return {type: 'doctor', data: report};
}
