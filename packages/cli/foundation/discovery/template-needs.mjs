// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Analyze what a scaffolded template needs that the target project lacks.
 *
 * Derives needs from the template's own source — its bare import specifiers —
 * rather than from a hand-maintained list. Every import that is not
 * @astryxdesign/core, the icon placeholder module, react/react-dom, or
 * @stylexjs/stylex is external; the source is the only authority on what a
 * template uses.
 *
 * Shared between `api/template/copy` (the scaffold receipt) and
 * `api/build/kit` (the start recommendation).
 *
 * @position packages/cli/foundation/discovery — template discovery helpers;
 *   consumed by the template and build API leaves.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import module from 'node:module';
import {
  parseTemplateSource,
  TEMPLATE_COMPONENTS_FILE,
  walk,
} from './template-source-tree.mjs';
import {readStore, storedKey} from '../doc-compiler/stored-docs.mjs';
import {samePath} from '../fs/path-compare.mjs';
import {
  CLI_ROOT,
  declaredProjectPackages,
  findPackageRoot,
  findWorkspaceRoot,
  isUniquePnpmWorkspaceName,
  isWorkspaceMember,
  readPackageJson,
  realDir,
  shownDir,
} from '../fs/paths.mjs';
import {writtenString} from '../text/written-string.mjs';
import {hasStylexCompiler} from '../agent-docs/agent-docs.mjs';
import {hostedPagePackages} from '../runtime/package-root.mjs';
import {PLACEHOLDER_MODULE} from './template-placeholders.mjs';
import {runChoice} from '../release/run-context.mjs';
import {installGuidanceFor} from '../env/cli-command.mjs';
import {
  coreMatchedAdd,
  exactAddFlag,
  releaseSpec,
} from '../release/notices.mjs';
import {
  decidePackageManagerIn,
  formatCliCommand,
  quoteCommandArgument,
} from '../env/package-manager.mjs';

// ── Known packages that a template may import without the user installing them.
// react and react-dom are the framework; @astryxdesign/core is the design
// system the CLI already told the user to install; @stylexjs/stylex is a peer
// of Core. A copy rewrites the placeholder icon module to a real icon library.
// Any other @astryxdesign/* package, such as a theme, is a real dependency.
const FRAMEWORK_PREFIXES = ['react', 'react-dom'];
const DESIGN_SYSTEM_SCOPE = '@astryxdesign/';
const DESIGN_SYSTEM_CORE = '@astryxdesign/core';
const STYLEX_RUNTIME = '@stylexjs/stylex';

// Node builtins: anything with a `node:` prefix or in builtinModules.
const NODE_BUILTINS = new Set(module.builtinModules);

/**
 * A package name npm accepts, optionally scoped. Legacy names keep capitals
 * (`JSONStream`). A name has no `~`, so `~/lib` is a path alias, as are
 * `@/components` and `#internal`.
 */
const NPM_NAME = /^(?:@[\w.-]+\/[\w-][\w.-]*|[A-Za-z0-9][\w.-]*)$/;

/**
 * Extract bare (non-relative) package names from ES import statements.
 *
 * Only real module specifiers count: `import … from`, a side-effect
 * `import '…'`, `export … from`, a dynamic `import('…')` or `require('…')`
 * with a string, and a type `import('…')`.
 * Words in comments, strings and JSX text never count, and a specifier that
 * is not an npm package name (`@/components`, `~/lib`, `#internal`, a word
 * with spaces) is an alias or a typo, not a package to install.
 *
 * @param {string} source Template source code
 * @returns {Set<string>} Unique package names (scoped packages normalized to
 *   `@scope/name`, unscoped to the first path segment).
 */
export function extractImportedPackages(source) {
  /** @type {Set<string>} */
  const pkgs = new Set();
  for (const spec of moduleSpecifiers(source)) {
    // Skip Node builtins: `node:fs`, `fs`, `fs/promises`, etc.
    if (spec.startsWith('node:')) continue;
    if (spec.startsWith('.') || spec.startsWith('/')) continue;
    const name = spec.startsWith('@')
      ? spec.split('/').slice(0, 2).join('/')
      : spec.split('/')[0];
    if (NODE_BUILTINS.has(name) || !NPM_NAME.test(name)) continue;
    pkgs.add(name);
  }
  return pkgs;
}

/**
 * The module specifiers a source imports or re-exports, read from its syntax
 * tree. A source the parser cannot read is scanned line by line instead, with
 * comments removed, so only statements that start a line count.
 * @param {string} source
 * @returns {string[]}
 */
function moduleSpecifiers(source) {
  // A template Astryx ships answers from what parsing it returned at publish.
  const stored = readStore(TEMPLATE_COMPONENTS_FILE).get(
    `imports:${storedKey(source)}`,
  );
  if (Array.isArray(stored)) return [...stored];
  return parsedSpecifiers(source);
}

/**
 * The files a source names with `/// <reference path="…" />` before its
 * first statement, the only place TypeScript reads one. They bring in types
 * for the type check, not code a build runs, so they are not imports.
 * @param {string} source
 * @returns {string[]}
 */
export function referencedPaths(source) {
  let file;
  try {
    file = parseTemplateSource(source, {errorRecovery: true});
  } catch {
    return [];
  }
  const first = file.program.body[0]?.start ?? Infinity;
  /** @type {string[]} */
  const out = [];
  for (const c of file.comments ?? []) {
    if (c.type !== 'CommentLine' || c.start >= first) continue;
    const ref = /^\/\s*<reference\s+path\s*=\s*(["'])(.+?)\1/.exec(c.value);
    if (ref) out.push(ref[2]);
  }
  return out;
}

/**
 * moduleSpecifiers, read from the source's syntax tree.
 * @param {string} source
 * @returns {string[]}
 */
export function parsedSpecifiers(source) {
  let file;
  try {
    file = parseTemplateSource(source, {errorRecovery: true});
  } catch {
    return scannedSpecifiers(source);
  }
  /** @type {string[]} */
  const specs = [];
  /** @param {any} literal */
  const add = literal => {
    const spec = writtenString(literal);
    if (spec != null) specs.push(spec);
  };
  walk(file.program, (/** @type {any} */ node) => {
    if (
      node.type === 'ImportDeclaration' ||
      node.type === 'ExportNamedDeclaration' ||
      node.type === 'ExportAllDeclaration'
    ) {
      add(node.source);
    } else if (
      node.type === 'CallExpression' &&
      node.callee?.type === 'Import'
    ) {
      add(node.arguments?.[0]);
    } else if (
      node.type === 'CallExpression' &&
      node.callee?.type === 'Identifier' &&
      node.callee.name === 'require'
    ) {
      add(node.arguments?.[0]);
    } else if (node.type === 'ImportExpression') {
      add(node.source);
    } else if (
      node.type === 'TSImportEqualsDeclaration' &&
      node.moduleReference?.type === 'TSExternalModuleReference'
    ) {
      // `import s = require('../shared')`
      add(node.moduleReference.expression);
    } else if (node.type === 'TSImportType') {
      // `type O = import('chart-lib').Options`
      add(
        node.argument?.type === 'TSLiteralType'
          ? node.argument.literal
          : node.argument,
      );
    }
  });
  return specs;
}

/**
 * A source with its comments removed. Strings and template literals are kept
 * whole, so a `/*` or `//` inside one (`'images/*'`) does not start a comment.
 * @param {string} source
 * @returns {string}
 */
function withoutComments(source) {
  let out = '';
  for (let i = 0; i < source.length; i += 1) {
    const ch = source[i];
    const next = source[i + 1];
    if (ch === '/' && next === '/') {
      while (i < source.length && source[i] !== '\n') i += 1;
      out += '\n';
    } else if (ch === '/' && next === '*') {
      const end = source.indexOf('*/', i + 2);
      i = end === -1 ? source.length : end + 1;
    } else if (ch === "'" || ch === '"' || ch === '`') {
      let j = i + 1;
      while (j < source.length && source[j] !== ch) {
        if (source[j] === '\\') j += 1;
        else if (ch !== '`' && source[j] === '\n') break;
        j += 1;
      }
      out += source.slice(i, j + 1);
      i = j;
    } else {
      out += ch;
    }
  }
  return out;
}

/** @param {string} source @returns {string[]} */
function scannedSpecifiers(source) {
  const code = withoutComments(source);
  // A statement starts a line: `import '…'`, or `import`/`export` with a
  // clause, which may span lines, then `from '…'`.
  const re =
    /^\s*import\s*['"]([^'"\n]+)['"]|^\s*(?:import|export)\b[^'";]*?\bfrom\s*['"]([^'"\n]+)['"]|\bimport\(\s*['"]([^'"\n]+)['"]\s*\)/gm;
  /** @type {string[]} */
  const specs = [];
  let m;
  while ((m = re.exec(code)) !== null) specs.push(m[1] ?? m[2] ?? m[3]);
  return specs;
}

/** @type {Record<string, string>} */
const ADD_VERB = {
  pnpm: 'pnpm add',
  yarn: 'yarn add',
  bun: 'bun add',
  npm: 'npm install',
};

/**
 * The project's package manager for an install command (AST-048 FR17, FR19):
 * the nearest directory from the target up to the workspace root that has a
 * `packageManager` field or a lockfile decides, by the CLI's shared
 * per-directory rule; with none, npm. Ambiguous when that directory's
 * lockfiles disagree and nothing it commits picks one.
 * @param {string} target
 * @returns {{verb: string, pm: string} | {verb: null, dir: string, lockfiles: string[]}}
 */
function resolveInstallVerb(target) {
  const root = findWorkspaceRoot(target);
  let dir = path.resolve(target);
  for (;;) {
    const decision = decidePackageManagerIn(dir);
    if (decision) {
      if (decision.ambiguous) {
        return {
          verb: null,
          dir,
          lockfiles: decision.lockfiles.map(lock => lock.file),
        };
      }
      const pm = Object.hasOwn(ADD_VERB, decision.pm) ? decision.pm : 'npm';
      return {verb: ADD_VERB[pm], pm};
    }
    const parent = path.dirname(dir);
    if (dir === root || parent === dir) break;
    dir = parent;
  }
  return {verb: ADD_VERB.npm, pm: 'npm'};
}

/**
 * Read the CLI package's own devDependencies for authoritative version ranges
 * of external packages the templates use.
 * @returns {Record<string, string>}
 */
export function cliPackageRanges() {
  try {
    const pkgPath = path.join(CLI_ROOT, 'package.json');
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf-8'));
    return {...pkg.devDependencies};
  } catch {
    return {};
  }
}

/**
 * `packages` as an install command in the project at `cwd` names them. Core,
 * the CLI, and a package Astryx releases with Core, which names Core's exact
 * release as its peer, take the project's Core release, as `theme add` and
 * `doctor` name a theme ({@link coreMatchedAdd}). Any other package takes the
 * CLI workspace's range; a `*` range pins nothing, so the bare name says the
 * same in fewer bytes. `exact`: every package moves with Core, and the
 * project saves it exactly. With `coreMatched: false`, every package takes
 * the CLI workspace's range, as a template's install command names it.
 * @param {string[]} packages
 * @param {string} cwd
 * @param {{coreMatched?: boolean}} [options]
 * @returns {{specs: string[], guided: string[], exact: boolean}}
 */
function installSpecs(packages, cwd, {coreMatched = true} = {}) {
  const ranges = cliPackageRanges();
  const matched = packages.map(p =>
    coreMatched ? coreMatchedAdd(cwd, p) : null,
  );
  return {
    specs: packages.map((p, i) => {
      const release = matched[i]?.release;
      if (release) return releaseSpec(p, release);
      return ranges[p] && ranges[p] !== '*' ? `${p}@"${ranges[p]}"` : p;
    }),
    // Guidance names the bare packages, so the integration's own rule picks
    // versions; a package released with Core is named at its release, a
    // range quoted as in the command.
    guided: packages.map((p, i) =>
      matched[i] ? releaseSpec(p, matched[i].release) : p,
    ),
    exact: matched.length > 0 && matched.every(m => m?.exact === true),
  };
}

/**
 * How the project at `cwd` installs `packages`: its package manager
 * ({@link resolveInstallVerb}) and the versions {@link installSpecs} names.
 * @param {string[]} packages
 * @param {string} cwd
 * @param {{coreMatched?: boolean}} [options]
 */
function installPlan(packages, cwd, options) {
  return {
    resolved: resolveInstallVerb(cwd),
    ...installSpecs(packages, cwd, options),
  };
}

const POWERSHELL_PATH_CHARACTERS = /["“”„‟$`]/u;

/** @param {string} dir */
function installDirectoryArgument(dir) {
  const folder = dir.split(path.sep).join('/') || '.';
  const argument = folder.startsWith('-') ? `./${folder}` : folder;
  if (/^[\w@./:-]+$/u.test(argument)) return argument;
  const shellQuotes =
    process.platform === 'win32'
      ? POWERSHELL_PATH_CHARACTERS.test(argument)
      : /["“”„‟$`%!\\]/u.test(argument);
  return shellQuotes ? quoteCommandArgument(argument) : `"${argument}"`;
}

/**
 * @param {string} argument
 * @param {boolean} [otherPathHasPercent]
 */
function windowsPathPrefersWorkspaceName(
  argument,
  otherPathHasPercent = false,
) {
  // cmd.exe can expand a percent pair across separate quoted paths.
  return (
    POWERSHELL_PATH_CHARACTERS.test(argument) ||
    /%[^%]*%/u.test(argument) ||
    (otherPathHasPercent && argument.includes('%'))
  );
}

/** @param {string} target */
function declaredWorkspaceName(target) {
  const name = readPackageJson(target)?.name;
  return typeof name === 'string' && NPM_NAME.test(name) ? name : null;
}

/**
 * @param {string} root
 * @param {string} from
 * @param {string} target
 */
function npmWorkspaceSelector(root, from, target) {
  // npm resolves workspace paths from cwd inside the prefix, else from the prefix.
  const base = path.relative(root, from).startsWith('..') ? root : from;
  const relative = path.relative(base, target);
  if (
    process.platform === 'win32' &&
    windowsPathPrefersWorkspaceName(
      relative,
      path.relative(from, root).includes('%'),
    )
  ) {
    const name = declaredWorkspaceName(target);
    // A package name also matches a path if that spelling exists in the workspace.
    if (name && !fs.existsSync(path.resolve(base, name))) {
      return name;
    }
  }
  return path.isAbsolute(relative) ? relative : `.${path.sep}${relative}`;
}

/**
 * @param {'pnpm'|'yarn'} pm
 * @param {string} from
 * @param {string} target
 * @param {string} relativeTarget
 */
function windowsWorkspaceInstallVerb(pm, from, target, relativeTarget) {
  if (
    process.platform !== 'win32' ||
    !windowsPathPrefersWorkspaceName(relativeTarget)
  )
    return null;
  const name = declaredWorkspaceName(target);
  if (!name) return null;
  const root = findWorkspaceRoot(target);
  const prefix = installDirectoryArgument(path.relative(from, root));
  if (
    pm === 'pnpm' &&
    !name.endsWith('...') &&
    isUniquePnpmWorkspaceName(target, root, name)
  ) {
    return `pnpm --dir ${prefix} --filter ${name} add`;
  }
  if (pm === 'yarn' && isWorkspaceMember(target, root, {includePnpm: false})) {
    return `yarn --cwd ${prefix} workspace ${name} add`;
  }
  return null;
}

/**
 * @param {string} pm
 * @param {string} from
 * @param {string} target
 */
function installVerbInPackage(pm, from, target) {
  const relativeTarget = path.relative(from, target);
  const dir = installDirectoryArgument(relativeTarget);
  if (pm === 'pnpm' || pm === 'yarn') {
    return (
      windowsWorkspaceInstallVerb(pm, from, target, relativeTarget) ??
      (pm === 'pnpm' ? `pnpm --dir ${dir} add` : `yarn --cwd ${dir} add`)
    );
  }
  if (pm === 'bun') return `bun add --cwd ${dir}`;

  // Selecting the app as a workspace keeps its lockfile at the root.
  const root = findWorkspaceRoot(target);
  if (isWorkspaceMember(target, root, {includePnpm: false})) {
    const relativeRoot = path.relative(from, root);
    const selector = npmWorkspaceSelector(root, from, target);
    const prefix = installDirectoryArgument(relativeRoot);
    const member = installDirectoryArgument(selector);
    return `npm --prefix ${prefix} --workspace ${member} install`;
  }
  return `npm --prefix ${dir} install`;
}

/**
 * The command that installs `packages` in the project at `cwd`, in its package
 * manager and at the versions {@link installSpecs} names. Null, with the
 * reason, when several lockfiles leave the package manager undetermined; null
 * with no reason when there is nothing to install. `installGuidance` is the
 * line the project's integrations give for adding packages, with the packages
 * filled in, or null; where it is set, printers show it instead of the
 * command.
 * @param {string[]} packages
 * @param {string} cwd
 * @param {string} [shownFrom] the folder the reason names other folders from;
 *   `cwd` unless the command runs from another folder
 * @returns {{installCommand: string | null, noCommandReason: string | null, installGuidance: string | null}}
 */
export function installCommandFor(packages, cwd, shownFrom = cwd) {
  if (packages.length === 0) {
    return {installCommand: null, noCommandReason: null, installGuidance: null};
  }
  return planCommand(installPlan(packages, cwd), cwd, shownFrom);
}

/**
 * {@link installCommandFor} for a plan already made.
 * @param {ReturnType<typeof installPlan>} plan
 * @param {string} guidanceDir
 * @param {string} shownFrom
 * @param {string} [targetPackage] package to select when it differs from the run's package
 * @returns {{installCommand: string | null, noCommandReason: string | null, installGuidance: string | null}}
 */
function planCommand(
  {resolved, specs, guided, exact},
  guidanceDir,
  shownFrom,
  targetPackage,
) {
  if (specs.length === 0) {
    return {installCommand: null, noCommandReason: null, installGuidance: null};
  }
  const installGuidance = installGuidanceFor(guided, guidanceDir) ?? null;
  if (resolved.verb !== null) {
    const verb = targetPackage
      ? installVerbInPackage(resolved.pm, shownFrom, targetPackage)
      : resolved.verb;
    const flags = exact ? ` ${exactAddFlag(resolved.pm)}` : '';
    return {
      installCommand: `${verb}${flags} ${specs.join(' ')}`,
      noCommandReason: null,
      installGuidance,
    };
  }
  const where = path.relative(shownFrom, resolved.dir) || '.';
  return {
    installCommand: null,
    noCommandReason: `Install missing dependencies: ${specs.join(' ')}. No install command: ${where} has ${resolved.lockfiles.join(' and ')}, and nothing there says which package manager to use.`,
    installGuidance,
  };
}

/**
 * The install step to print for `packages` in the project at `cwd`: the
 * install guidance its integrations give, else its package manager's command,
 * or `npm install` with a note naming the folder whose lockfiles disagree when
 * the package manager cannot be decided.
 * @param {string[]} packages
 * @param {string} cwd
 * @returns {{line: string, note: string | null}}
 */
export function installStepFor(packages, cwd) {
  const plan = installPlan(packages, cwd);
  const {installCommand, installGuidance} = planCommand(plan, cwd, cwd);
  if (installGuidance) return {line: installGuidance, note: null};
  if (installCommand) return {line: installCommand, note: null};
  const {resolved, specs, exact} = plan;
  const where =
    resolved.verb === null ? path.relative(cwd, resolved.dir) || '.' : '.';
  return {
    line: `npm install ${exact ? `${exactAddFlag('npm')} ` : ''}${specs.join(' ')}`,
    note: `the lockfiles in ${where === '.' ? 'this folder' : where} disagree; use the package manager this project uses`,
  };
}

/**
 * Analyze what a template source needs that the target project lacks.
 *
 * Returns a `notes` array of human-readable setup notes, a structured
 * `missingPackages` list, and an `installCommand` string ready to print.
 * Each note is one actionable line.
 *
 * @param {string} source Template source code
 * @param {string} cwd Working directory of the command
 * @param {string} [targetDir] Directory that receives the source, if different
 * @param {{astryxPackages?: boolean}} [options] `astryxPackages: false` leaves
 *   every @astryxdesign/* package out, for a caller that installs those itself
 * @returns {{
 *   notes: string[],
 *   missingPackages: string[],
 *   installCommand: string | null,
 *   installGuidance: string | null,
 * }}
 */
export function analyzeTemplateNeeds(
  source,
  cwd,
  targetDir = cwd,
  {astryxPackages = true} = {},
) {
  const runDir = realDir(cwd);
  const destination = targetDir === cwd ? runDir : realDir(targetDir);
  const imported = extractImportedPackages(source);

  // ── External packages (not framework / Core / stylex runtime) ──────────
  const external = [...imported].filter(
    name =>
      !FRAMEWORK_PREFIXES.includes(name) &&
      name !== DESIGN_SYSTEM_CORE &&
      name !== PLACEHOLDER_MODULE &&
      (astryxPackages || !name.startsWith(DESIGN_SYSTEM_SCOPE)) &&
      name !== STYLEX_RUNTIME,
  );

  const projectDeps = declaredProjectPackages(destination);
  // Outside a project, a page takes what the host's package set provides,
  // as render serves it, so a package that set provides needs no install.
  const provided = runChoice(destination).inProject ? [] : hostedPagePackages();
  const missing = external.filter(
    p => !projectDeps.has(p) && !provided.includes(p),
  );

  // In a folder that no package.json holds, an install would make the folder
  // a project, so the missing packages are named for the project that uses
  // the page instead.
  const targetPackage = findPackageRoot(destination);
  const shownFrom = shownDir(cwd);
  const {installCommand, noCommandReason, installGuidance} =
    targetPackage == null || missing.length === 0
      ? {installCommand: null, noCommandReason: null, installGuidance: null}
      : planCommand(
          // Each package carries the range the CLI that ships the template
          // declares for it, not the project's Core release.
          installPlan(missing, destination, {coreMatched: false}),
          cwd,
          shownFrom,
          targetPackage === findPackageRoot(runDir) &&
            samePath(shownFrom, runDir)
            ? undefined
            : targetPackage,
        );

  // ── StyleX compiler ────────────────────────────────────────────────────
  const usesStylex = imported.has(STYLEX_RUNTIME);
  const stylexCompilerNeeded = usesStylex && !hasStylexCompiler(projectDeps);

  // ── Notes ──────────────────────────────────────────────────────────────
  /** @type {string[]} */
  const notes = [];
  if (missing.length > 0) {
    notes.push(
      targetPackage == null
        ? `Missing dependencies: ${missing.join(', ')}. Install them in the project that uses this page.`
        : installGuidance
          ? `Install missing dependencies: ${installGuidance}`
          : installCommand
            ? `Install missing dependencies: ${installCommand}`
            : (noCommandReason ?? ''),
    );
  }
  if (stylexCompilerNeeded) {
    notes.push(
      `This template uses StyleX. Your project needs a StyleX compiler plugin \u2014 see \`${formatCliCommand('docs styling-overview stylex-own-code')}\` for setup steps.`,
    );
  }

  return {notes, missingPackages: missing, installCommand, installGuidance};
}
