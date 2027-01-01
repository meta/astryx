// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @file Environment adapter for app-theme doctor evidence. */

import {isOutsideProject} from '../../foundation/env/project-scope.mjs';
import {answeredBy} from '../../foundation/release/run-context.mjs';
import {
  knownLatestRelease,
  lastCheckFailure,
  stateLockHolder,
} from '../../foundation/release/global-state.mjs';
import {
  addVerbFor,
  alignCliAndCore,
  cliInstallAdvice,
  installFolder,
  listedPackageInstall,
  projectAddCommand,
  globalBehind,
  globalUpdateBesideCli,
  globalUpgradeCommand,
  lastNoticeSkip,
  projectLag,
} from '../../foundation/release/notices.mjs';
import {
  coreVersionOf,
  installPlaceOf,
  isGlobalCopy,
} from '../../foundation/release/choose.mjs';
import {readReleaseFacts} from '../../foundation/release/project.mjs';
import {astryxCommandsOnSearchPath} from '../../foundation/env/search-path.mjs';
import {
  readDeclaredDependencies,
  scanAutolinkCandidates,
} from '../../foundation/integrations/autolink.mjs';
import {
  COMPUTER_COMMAND,
  computerInstallStep,
  computerSkillFile,
  displayHomePath,
  inspectComputerAgentText,
  renderComputerAgentText,
  skillCommandOf,
  skillInstallStepOf,
} from '../../foundation/agent-docs/computer-agent-text.mjs';
import {
  computerAgentTextSettings,
  computerSkillFolders,
} from '../../foundation/env/user-settings.mjs';
import {managedFileState} from '../../foundation/agent-docs/managed-skill-file.mjs';
import * as fs from 'node:fs';
import {
  AgentDocsHomeError,
  assertAgentDocsTarget,
  resolveAgentDocsRoot,
} from '../../foundation/agent-docs/agent-docs-target.mjs';
import {
  AGENT_DOC_PATHS,
  holdsAstryxBlock,
} from '../../foundation/agent-docs/agent-doc-state.mjs';
import {renderProjectAgentDocsBlock} from '../docs/_adapter.mjs';
import {
  COMPUTER_SKILL_NAME,
  PROJECT_SKILL_FOLDERS,
  savedComputerFolderSkillFile,
  PROJECT_SKILL_NAME,
  placeSkillFiles,
  renderProjectSkill,
  savedName,
} from '../../foundation/agent-docs/skill-places.mjs';
import {
  inspectSkillPlace,
  leftoverIntegrationSkills,
  readProjectPlaces,
  skillPlaceEscape,
  resolvesInside,
} from '../../foundation/agent-docs/skill-place-files.mjs';
import {integrationSkillFiles} from '../docs/skills/skills.mjs';
import {builtinModules, createRequire} from 'node:module';
import {placeholderUses} from '../../foundation/discovery/template-icons.mjs';
import {THEME_BUILD_MARKER} from '../../foundation/config/theme-build-header.mjs';
import {
  alphaOf,
  colorsIn,
  namedColorHex,
  parseColor,
  relativeLuminance,
} from '../../foundation/color/css-color.mjs';
import {
  buttonsWithoutAction,
  loadFolder,
  routesByHash,
  scanButtonActions,
  specifierStem,
} from '../../foundation/discovery/button-actions.mjs';
import {iconImportFindings} from '../../foundation/discovery/icon-imports.mjs';
import {packageImportTarget} from '../../foundation/discovery/package-exports.mjs';
import {
  OTHER_JSX_RUNTIME,
  judgeCoreProps,
  projectTypeScript,
  readCoreDocs,
  widensJsx,
} from '../../foundation/discovery/unknown-core-props.mjs';
import {
  listProjectSourceFiles,
  MARKUP_PAGE,
  SOURCE_FILE_LIMIT,
} from '../../foundation/fs/project-source-files.mjs';
export {
  listProjectSourceFiles,
  SOURCE_EXTENSIONS,
} from '../../foundation/fs/project-source-files.mjs';
export {
  projectImportsModule,
  specifierTargets,
} from '../../foundation/fs/project-sources.mjs';
import {
  existingFile,
  pathsFor,
  projectMapsImport,
  resolvePath,
} from '../../foundation/render/ts-paths.mjs';
import {
  resolveIconModule,
  splitSpecifier,
} from '../../foundation/discovery/icon-set-discovery.mjs';
export {placeholderFixes} from '../../foundation/discovery/template-icons.mjs';
export {iconFeatureGate} from '../../foundation/integrations/icon-features.mjs';
export {
  iconUseCommand,
  unlistedIconSets,
} from '../../foundation/discovery/icon-set-discovery.mjs';
import {
  elementPropOrigins,
  elementPropValues,
  htmlElementSetsScheme,
  rendersElement,
} from '../../foundation/discovery/module-exports.mjs';
import {cssImports} from '../../foundation/render/embedded-imports.mjs';
import {
  postcss,
  selectorParser,
} from '../../foundation/runtime/lazy-dependencies.mjs';
import {hostedRun} from '../../foundation/runtime/package-root.mjs';
import {
  doctorChecksOutside,
  pointsToDoctor,
} from '../../foundation/integrations/integration-warnings.mjs';
import {isValidSemver, satisfiesRange} from '../../foundation/env/semver.mjs';
import * as path from 'node:path';
import {
  persistedGather,
  recordedRun,
} from '../../foundation/fs/gather-cache.mjs';
import {getCliInvocation} from '../../foundation/env/package-manager.mjs';
import {
  Project,
  availableComputerIntegrations,
  computerIntegrationCandidates,
} from '../../foundation/config/project.mjs';
import {
  discoverUnmigratedThemeCopies,
  themeImportPackage,
} from '../../foundation/discovery/theme-discovery.mjs';
import {resolveThemeImports} from '../../foundation/discovery/theme-imports.mjs';
import {
  isLocalThemeOwner as isLocalThemeOwnerForWiring,
  readThemeState as readThemeStateForWiring,
  themeModuleStylesheets,
} from '../../foundation/config/theme-state.mjs';
import {
  CLI_ROOT,
  findProjectCoreDir,
  findInstalledPackage,
  findPackageRoot,
  isInside,
  realDir,
} from '../../foundation/fs/paths.mjs';
import {compareText} from '../../foundation/text/compare-text.mjs';
import {
  filesOnDisk,
  shippedImportFindings,
} from '../../foundation/integrations/shipped-imports.mjs';
export {
  isLocalThemeOwner,
  planThemeAppWrite,
  readThemeState,
  resolveThemeModule,
} from '../../foundation/config/theme-state.mjs';
export {
  fileMark,
  isPrivateVarRefusal,
  missingThemePackage,
  themeBuild,
  validateThemePrivateInputs,
} from '../theme/build/build.mjs';
export {
  installCommandFor as packageInstallCommand,
  installStepFor as packageInstallStep,
} from '../../foundation/discovery/template-needs.mjs';
export {addMatchingCore} from '../../foundation/release/notices.mjs';
export {fontServiceFamilies} from '../../foundation/fonts/font-stylesheet.mjs';
export {declaredColorModes} from '../../foundation/discovery/color-modes.mjs';
export {
  fontFallbackWayOut,
  themeModuleFontStylesheets,
} from '../../foundation/discovery/theme-module-fonts.mjs';
export {
  nextFontFix,
  rootLayoutImportsNextFont,
} from '../../foundation/fonts/next-font.mjs';
export {
  APP_ROOT_LAYOUT_FILES,
  parseAppModule,
} from '../../foundation/discovery/app-layout.mjs';
export {resolveRecordedTheme} from '../theme/theme.mjs';
export {themeIdentifier} from '../theme/_fork.mjs';
export {collectUnloadedFonts} from '../theme/build/font-warning.mjs';
export {generatedSource} from '../../foundation/fs/file-protection.mjs';

// What the authoring-docs check reads (./_authoring-audit.mjs), reached only
// through this adapter.
export {
  AUTHORING_AUDIT,
  authoringAudit,
  authoringAuditData,
} from './_authoring-audit.mjs';

/** A doctor check record, kept as it is. */
const CHECK_CODEC = {
  encode: (/** @type {any} */ check) => check,
  decode: (/** @type {any} */ check) => check,
  /** A check record: its id, label, status and message. */
  valid: (/** @type {any} */ check) =>
    check != null &&
    typeof check === 'object' &&
    typeof check.id === 'string' &&
    typeof check.label === 'string' &&
    typeof check.status === 'string' &&
    typeof check.message === 'string',
};

/**
 * A doctor check that reads only files, kept between runs through the kept
 * gather (foundation/fs/gather-cache.mjs): a later `doctor` with every file,
 * folder, module and environment variable it read unchanged reads the check
 * back. Only the docs checks, the theme-wiring scan, the Core-props scan and
 * the Core-button scan go through here; a check that depends on the time, the
 * network or anything else the stamps do not see never does.
 * @template T
 * @param {{name: string, cwd: string, coreDir: string | null}} where - The
 *   check, the project folder, and the Core folder the project loads.
 * @param {() => Promise<T>} check
 * @param {{encode: (value: any) => any, decode: (stored: any) => any, valid?: (value: any) => boolean}} [codec]
 *   How the value is kept: a check record unless given.
 * @returns {Promise<T>}
 */
export function keptFileCheck(
  {name, cwd, coreDir},
  check,
  codec = CHECK_CODEC,
) {
  // Only a recorded run (`doctor` from the bin, with or without `--built`)
  // reads or keeps one: a hosted run names its commands its own way, so it
  // always checks.
  if (!recordedRun()) return check();
  return persistedGather(
    // With the command name the checks print commands with.
    ['doctor-check', name, cwd, coreDir, getCliInvocation(cwd)],
    check,
    codec,
  );
}

/**
 * The theme-wiring scan's result ({@link themeImportWiring}), kept exactly,
 * with its shape.
 */
export const THEME_WIRING_CODEC = {
  encode: (/** @type {any} */ value) => value,
  decode: (/** @type {any} */ value) => value,
  valid: (/** @type {any} */ value) =>
    value != null &&
    Array.isArray(value.wired) &&
    Array.isArray(value.unconfirmed) &&
    value.wired.every(
      (/** @type {any} */ w) =>
        w != null &&
        typeof w.slug === 'string' &&
        typeof w.owner === 'string' &&
        typeof w.file === 'string',
    ) &&
    value.unconfirmed.every(
      (/** @type {any} */ u) => u != null && typeof u.file === 'string',
    ),
};

/**
 * The Core-props scan's result ({@link findUnknownCoreProps}), kept exactly,
 * with its shape.
 */
export const CORE_PROPS_CODEC = {
  encode: (/** @type {any} */ value) => value,
  decode: (/** @type {any} */ value) => value,
  valid: (/** @type {any} */ value) =>
    value != null &&
    Array.isArray(value.found) &&
    Number.isInteger(value.uses) &&
    (value.skipped === null || typeof value.skipped === 'string') &&
    value.found.every(
      (/** @type {any} */ prop) =>
        prop != null &&
        typeof prop.file === 'string' &&
        Number.isInteger(prop.line) &&
        Number.isInteger(prop.column) &&
        typeof prop.component === 'string' &&
        typeof prop.prop === 'string' &&
        (prop.suggestion === null || typeof prop.suggestion === 'string'),
    ),
};

/**
 * The Core-button scan's result ({@link findButtonsWithoutAction}), kept
 * exactly, with its shape.
 */
export const BUTTON_ACTIONS_CODEC = {
  encode: (/** @type {any} */ value) => value,
  decode: (/** @type {any} */ value) => value,
  valid: (/** @type {any} */ value) =>
    value != null &&
    Array.isArray(value.found) &&
    Number.isInteger(value.files) &&
    typeof value.incomplete === 'boolean' &&
    (value.domListener === undefined ||
      typeof value.domListener === 'string') &&
    value.found.every(
      (/** @type {any} */ button) =>
        button != null &&
        typeof button.file === 'string' &&
        Number.isInteger(button.line) &&
        Number.isInteger(button.column) &&
        (button.component === 'Button' || button.component === 'IconButton') &&
        (button.label === null || typeof button.label === 'string') &&
        (button.note === null || typeof button.note === 'string'),
    ),
};

/**
 * Package written to the generated app record for one discovered theme.
 * @param {import('../../foundation/discovery/theme-discovery.mjs').DiscoveredTheme} theme
 */
export function themeRecordOwner(theme) {
  return themeImportPackage(theme);
}

/** @param {string} file */
export function readTextFile(file) {
  return fs.readFileSync(file, 'utf-8');
}

/** @param {string} file */
export function readTextFileIfExists(file) {
  if (!fs.existsSync(file)) return null;
  try {
    return readTextFile(file);
  } catch {
    return null;
  }
}

/** A module path of only `.` and `..`, with an optional `index`: `'..'`, `'./index'`. */
const FOLDER_PATH =
  /['"`](?:\.{1,2}\/)*\.{1,2}(?:\/(?:index(?:\.[cm]?[jt]sx?)?)?)?['"`]/;

/**
 * A load in a module's text: `import(…)`, `require(…)`, `require.context(…)`
 * or `import.meta.glob(…)`, with the start of its path when the path is
 * written in quotes (the quote, then the text before any `${` or glob
 * character).
 */
const TEXT_LOAD =
  /(?:\bimport\s*\(|\brequire(?:\.context)?\s*\(|\bimport\.meta\.glob(?:Eager)?\s*\(\s*\[?)\s*(?:(['"`])([^'"`$*?{[]*))?/g;

/**
 * Each file in the project's own source that still uses the placeholder
 * component the CLI writes for a missing icon: the file, the component's
 * name, the meanings its uses name (null when none names one), and how many
 * uses it has. A file reads only as a syntax tree, so a commented-out or
 * quoted copy never counts. Read without executing app code.
 * @param {string} projectDir
 * @returns {Array<{file: string, local: string, meanings: string[] | null, uses: number}>}
 */
export function findIconPlaceholders(projectDir) {
  /** @type {Array<{file: string, local: string, meanings: string[] | null, uses: number}>} */
  const found = [];
  for (const file of listProjectSourceFiles(projectDir, '')) {
    let source;
    try {
      source = readTextFile(file);
    } catch {
      continue;
    }
    // Only a file with the placeholder's dash pattern is parsed.
    if (!source.includes('3 2.33')) continue;
    const uses = placeholderUses(source);
    if (!uses || uses.length === 0) continue;
    const shown = path.relative(projectDir, file).split(path.sep).join('/');
    const meanings = [
      ...new Set(uses.flatMap(each => each.meanings ?? [])),
    ].sort();
    found.push({
      file: shown,
      local: uses[0].local,
      meanings: meanings.length > 0 ? meanings : null,
      uses: uses.length,
    });
  }
  return found.sort((a, b) => compareText(a.file, b.file));
}

/**
 * Test, story and fixture files: code that shows or checks a button, not a
 * page that a person uses. The check reads none of them.
 */
const TEST_FILE =
  /(^|\/)(__tests__|__mocks__|__fixtures__|__stories__)\/|\.(test|spec|cy|fixture|stories|story)\.(?:[cm]?[jt]sx?|mdx)$/;

/**
 * Folders that usually hold tests, stories or fixtures, though an app may
 * also keep a page there (`src/pages/test/`). The check reads a file in one
 * of them for where it renders components, and reports none of its buttons.
 */
const TEST_FOLDER = /(^|\/)(tests?|stories|fixtures|e2e)\//;

/**
 * Test, story and fixture files, and the folders that usually hold them:
 * code that shows or checks a component, not a page a person uses.
 * @param {string} file relative to the project, with `/` separators
 */
const notPageCode = file => TEST_FILE.test(file) || TEST_FOLDER.test(file);

/**
 * Whether a project file is test, story or fixture code (see `notPageCode`).
 * @param {string} file relative to the project, with `/` separators
 */
export function doctorNotPageCode(file) {
  return notPageCode(file);
}

/**
 * A press listener a script may add through the DOM: `addEventListener`
 * (also called as `?.()`, `.call()` or `.apply()`) with a press event
 * (`'click'`, a pointer, mouse or touch press) or with an event it names by a
 * variable or an expression (`addEventListener(type, …)`); a library's `.on()`
 * with a press event (`$(el).on('click', …)`); or an `onclick`-style property
 * (`el.onclick = …`).
 */
const DOM_PRESS_LISTENER =
  /\baddEventListener\s*(?:\?\.\s*)?(?:\.(?:call|apply)\s*\(|\(\s*(?:['"`](?:click|auxclick|dblclick|pointerdown|pointerup|mousedown|mouseup|touchstart|touchend)['"`]|`[^`]*\$\{|[^'"`\s]))|\.on\(\s*['"`](?:click|auxclick|dblclick|pointerdown|pointerup|mousedown|mouseup|touchstart|touchend)\b|\.on(?:click|auxclick|dblclick|pointerdown|pointerup|mousedown|mouseup|touchstart|touchend)\s*=(?!=)/;

/**
 * A module path a module imports, re-exports, or loads that is not relative
 * (`from 'x'`, `import('x')`, `require('x')`), as the capture: a package, a
 * path alias or a `#` key.
 */
const NON_RELATIVE_MODULE =
  /(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+|\brequire\s*\(\s*)['"]([^'"./][^'"]*)['"]/g;

/** @param {string} text */
const escapeRegExp = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * The Core buttons in the project's own source that do nothing when pressed
 * (see `buttonsWithoutAction`), each with its file, line, column, component
 * and label, and the number of source files read. Test, story and fixture
 * files are left out. A file reads only as a syntax tree. Read without
 * executing app code. `incomplete` says the project has more source files than
 * doctor lists, so the check did not run.
 * @param {string} projectDir
 * @returns {{found: import('../../foundation/discovery/button-actions.mjs').ButtonFinding[], files: number, incomplete: boolean, domListener?: string}}
 */
export function findButtonsWithoutAction(projectDir) {
  /** @type {string[]} */
  const skippedLinks = [];
  const listed = listProjectSourceFiles(projectDir, '', {
    markup: true,
    outputAtRootsOnly: true,
    skippedLinks,
  });
  const relative = (/** @type {string} */ file) =>
    path.relative(projectDir, file).split(path.sep).join('/');
  const kept = listed.filter(file => !TEST_FILE.test(relative(file)));
  // An MDX or Astro page is not read, but one that names a component may
  // render it anywhere.
  const markup = kept.filter(file => MARKUP_PAGE.test(file));
  const files = kept.filter(file => !MARKUP_PAGE.test(file));
  // A listing cut short may leave out a module that renders a component, so
  // the check cannot tell that nothing renders it.
  if (listed.length >= SOURCE_FILE_LIMIT)
    return {found: [], files: files.length, incomplete: true};
  /** @type {Map<string, string | null>} */
  const texts = new Map();
  const textOf = (/** @type {string} */ file) => {
    if (!texts.has(file)) {
      /** @type {string | null} */
      let text;
      try {
        text = readTextFile(file);
      } catch {
        text = null;
      }
      texts.set(file, text);
    }
    return texts.get(file) ?? null;
  };
  // Only a file that imports from Core and names a button is parsed for buttons.
  const candidates = files.filter(file => {
    if (TEST_FOLDER.test(relative(file))) return false;
    const text = textOf(file);
    return (
      text != null &&
      text.includes('@astryxdesign/core') &&
      /\b(?:Icon)?Button\b/.test(text)
    );
  });
  if (candidates.length === 0)
    return {found: [], files: files.length, incomplete: false};
  // A script that listens for a press through the DOM may act on any button,
  // by its wrapper's id or from the document, so no button is judged.
  const listener = files.find(
    file =>
      !TEST_FOLDER.test(relative(file)) &&
      DOM_PRESS_LISTENER.test(textOf(file) ?? ''),
  );
  if (listener)
    return {
      found: [],
      files: files.length,
      incomplete: false,
      domListener: relative(listener),
    };
  const declared = declaredPackages(projectDir);
  const ownName = readPackageJson(path.join(projectDir, 'package.json'))?.name;
  // The project's own packages, by name: a package.json in a folder of the
  // project, as a workspace lists its members. One the app imports by name is
  // its own code, whether it is installed yet or not.
  /** @type {Map<string, string>} */
  const localPackages = new Map();
  /** @type {Set<string>} */
  const walked = new Set();
  for (const file of files) {
    for (
      let dir = path.dirname(file);
      isInside(dir, projectDir) && !walked.has(dir);
      dir = path.dirname(dir)
    ) {
      walked.add(dir);
      const name = readPackageJson(path.join(dir, 'package.json'))?.name;
      if (typeof name === 'string' && !localPackages.has(name))
        localPackages.set(name, dir);
    }
  }
  // The real path, as a member's folder is: a project given through a link
  // still holds its members.
  const realProjectDir = realDir(projectDir);
  /** @type {Map<string, {kind: 'member' | 'installed' | 'none', dir: string | null}>} */
  const installed = new Map();
  // Where Node finds a package from a file: a workspace member is linked from
  // node_modules to a folder of the project outside any node_modules.
  const installedAs = (
    /** @type {string} */ name,
    /** @type {string} */ file,
  ) => {
    const key = `${path.dirname(file)}\0${name}`;
    let found = installed.get(key);
    if (found == null) {
      const local = localPackages.get(name);
      const packageDir =
        local ?? findInstalledPackage(path.dirname(file), name, Infinity);
      found = {kind: packageDir == null ? 'none' : 'installed', dir: null};
      if (packageDir != null) {
        try {
          const dir = fs.realpathSync(packageDir);
          if (
            isInside(dir, realProjectDir) &&
            !path
              .relative(realProjectDir, dir)
              .split(path.sep)
              .includes('node_modules')
          ) {
            found = {kind: 'member', dir};
          }
        } catch {
          // A package path that does not resolve is read as installed.
        }
      }
      installed.set(key, found);
    }
    return found;
  };
  // A bare module path is a package when Node has it, the project declares
  // it, or it is installed where Node looks; any other is one only a bundler
  // resolves, such as an alias with no tsconfig path. The project's own name
  // (a package.json `exports` path to its own files) and a workspace member
  // (a package linked to a folder of the project) are its own code.
  const knownPackage = (
    /** @type {string} */ specifier,
    /** @type {string} */ file,
  ) => {
    const {name} = splitSpecifier(specifier.replace(/^node:/, ''));
    if (name === ownName) return false;
    if (specifier.startsWith('node:') || builtinModules.includes(name))
      return true;
    const {kind} = installedAs(name, file);
    if (kind === 'member') return false;
    return declared.has(name) || kind === 'installed';
  };
  // The scan follows no package name to a member's files, so a member the app
  // imports by its package name may render its components anywhere: their
  // buttons are not judged.
  /** @type {Set<string>} */
  const importedMembers = new Set();
  for (const file of [...files, ...markup]) {
    for (const [, specifier] of (textOf(file) ?? '').matchAll(
      NON_RELATIVE_MODULE,
    )) {
      if (specifier.startsWith('#')) continue;
      const {name} = splitSpecifier(specifier);
      const {kind, dir} = installedAs(name, file);
      if (kind === 'member' && dir != null) importedMembers.add(dir);
    }
  }
  const inImportedMember = (/** @type {string} */ file) => {
    if (importedMembers.size === 0) return false;
    let real = file;
    try {
      real = fs.realpathSync(file);
    } catch {
      // A file that does not resolve is read where it is listed.
    }
    return [...importedMembers].some(dir => isInside(real, dir));
  };
  // An app that routes by the URL hash opens its first page from a `#` link:
  // one that imports a hash router or a hash history.
  const hashRouting = files.some(file =>
    routesByHash(textOf(file) ?? '', {jsx: !/\.[cm]?ts$/.test(file)}),
  );
  /** @type {Map<string, import('../../foundation/discovery/button-actions.mjs').ModuleScan | null>} */
  const scans = new Map();
  const scan = (/** @type {string} */ file) => {
    if (!scans.has(file)) {
      const text = MARKUP_PAGE.test(file) ? null : textOf(file);
      scans.set(
        file,
        text == null
          ? null
          : scanButtonActions(text, {
              isOwnCode: specifier => projectMapsImport(specifier, file),
              stem: specifierStem(file.split(path.sep).join('/')),
              hashRouting,
              knownPackage: specifier => knownPackage(specifier, file),
              jsx: !/\.[cm]?ts$/.test(file),
              // `.` and `..` name the folder they read from, and a path
              // alias or package.json `imports` key names the module it
              // maps to (`@components` for `./src/components`).
              stemOf: specifier => {
                const target = /^\.{1,2}(?:\/|$)/.test(specifier)
                  ? path.resolve(path.dirname(file), specifier)
                  : ownImportTarget(specifier, file);
                return specifierStem(
                  (target ?? specifier).split(path.sep).join('/'),
                );
              },
            }),
      );
    }
    return scans.get(file) ?? null;
  };
  const withButtons = candidates.filter(file => !inImportedMember(file));
  // A module that imports through a path alias or a package.json `imports`
  // key may name a module by a path that does not hold its name (`#hero`).
  /** @type {Set<string>} */
  const aliasImporters = new Set();
  for (const file of files) {
    for (const [, specifier] of (textOf(file) ?? '').matchAll(
      NON_RELATIVE_MODULE,
    )) {
      if (specifier.startsWith('#') || projectMapsImport(specifier, file)) {
        aliasImporters.add(file);
        break;
      }
    }
  }
  // A module that renders a component, or refers to it in any other way,
  // names it or the module that exports it; a path of only `.` and `..`
  // (`'..'`, `'./index'`) names a folder without its name.
  const modulesNaming = (/** @type {string[]} */ names) => {
    const alternatives = names.map(escapeRegExp).join('|');
    const pattern = new RegExp(`\\b(?:${alternatives})\\b`);
    return [...files, ...markup].filter(file => {
      const text = textOf(file) ?? '';
      return (
        pattern.test(text) || FOLDER_PATH.test(text) || aliasImporters.has(file)
      );
    });
  };
  // A module that loads modules by a path the scan cannot read may load any
  // module in the folder the path starts in. An MDX or Astro page, or a
  // module that does not parse, is read for its loads as text, and any path
  // in it counts as one the scan cannot read.
  /** @type {string[]} */
  const loadedDirs = [];
  let loadsAnything = false;
  for (const file of [...files, ...markup]) {
    // A tool's config file (`next.config.js`, beside a package.json) loads its
    // own settings, never a component.
    if (
      /\.config\.[cm]?[jt]s$/.test(file) &&
      fs.existsSync(path.join(path.dirname(file), 'package.json'))
    )
      continue;
    const text = textOf(file) ?? '';
    if (!/\bimport\s*\(|\brequire\b|import\.meta\.glob/.test(text)) continue;
    const read = scan(file);
    /** @type {string[]} */
    const folders = read
      ? read.loads
      : [...text.matchAll(TEXT_LOAD)]
          .filter(
            ([, quote, written]) =>
              !quote ||
              written === '' ||
              /^\.{1,2}\//.test(written) ||
              !knownPackage(written, file),
          )
          .map(([, quote, written]) => loadFolder(quote ? written : ''));
    for (const folder of folders) {
      if (folder === '*') loadsAnything = true;
      // A root path starts in the project folder, or in the folder of the
      // package that holds the module, as a bundler's root may be either.
      else if (folder.startsWith('/')) {
        loadedDirs.push(path.join(projectDir, folder));
        const packageDir = findPackageRoot(path.dirname(file));
        if (packageDir) loadedDirs.push(path.join(packageDir, folder));
      } else loadedDirs.push(path.resolve(path.dirname(file), folder));
    }
  }
  const loaded = (/** @type {string} */ file) =>
    loadsAnything || loadedDirs.some(dir => isInside(file, dir));
  // A linked folder or file the walk does not follow may render any
  // component, so no component counts as one that nothing renders.
  const complete = skippedLinks.length === 0;
  const found = buttonsWithoutAction({
    files: withButtons,
    scan,
    modulesNaming,
    loaded,
    complete,
  }).map(each => ({
    ...each,
    file: path.relative(projectDir, each.file).split(path.sep).join('/'),
  }));
  found.sort(
    (a, b) =>
      compareText(a.file, b.file) || a.line - b.line || a.column - b.column,
  );
  return {found, files: files.length, incomplete: false};
}

/** The conditions a bundler reads a package.json `imports` key under. */
const BUNDLER_CONDITIONS = [
  'types',
  'import',
  'module',
  'browser',
  'require',
  'node',
];

/**
 * The module of the app's own code that a path alias or a package.json
 * `imports` key maps an import to: the file the importing module's tsconfig
 * `paths` resolve it to, or the file the nearest package.json's `imports`
 * names for it. Null for any other import.
 * @param {string} specifier
 * @param {string} file the importing module
 * @returns {string | null}
 */
function ownImportTarget(specifier, file) {
  if (specifier.startsWith('#')) {
    const root = findPackageRoot(path.dirname(file));
    const imports = root
      ? readPackageJson(path.join(root, 'package.json'))?.imports
      : null;
    const target = root
      ? packageImportTarget(imports, specifier, BUNDLER_CONDITIONS)
      : null;
    if (!root || !target?.startsWith('./')) return null;
    return existingFile(path.join(root, target)) ?? path.join(root, target);
  }
  return resolvePath(pathsFor(file), specifier);
}

/**
 * The packages the project's package.json declares in any dependency field,
 * and, with `ownName`, its own name.
 * @param {string} projectDir
 * @param {{ownName?: boolean}} [options]
 * @returns {Set<string>}
 */
function declaredPackages(projectDir, {ownName = false} = {}) {
  const pkg = readPackageJson(path.join(projectDir, 'package.json')) ?? {};
  return new Set(
    [
      'dependencies',
      'devDependencies',
      'peerDependencies',
      'optionalDependencies',
    ]
      .flatMap(field => Object.keys(pkg[field] ?? {}))
      .concat(ownName && typeof pkg.name === 'string' ? [pkg.name] : []),
  );
}

/**
 * The props the project's own source gives Core components that the
 * component does not take, judged by `judgeCoreProps`. Test, story and
 * fixture files are not read, and neither is a module that compiles its JSX
 * with another runtime (a pragma). `skipped` says why nothing was checked:
 * no TypeScript, more source files than doctor reads, pages that find no
 * installed Core, or a config or build on another JSX runtime, whatever the
 * pages hold; or, for a prop the docs leave out, the reason `judgeCoreProps`
 * gives.
 * @param {string} projectDir
 * @returns {Promise<{found: import('../../foundation/discovery/unknown-core-props.mjs').UnknownCoreProp[], uses: number, skipped: string | null}>}
 */
export async function findUnknownCoreProps(projectDir) {
  const notChecked = (/** @type {string} */ reason) => ({
    found: [],
    uses: 0,
    skipped: `${reason}, so the props were not checked.`,
  });
  const files = listProjectSourceFiles(projectDir, '');
  // A declaration beyond the files doctor reads could add a prop to every
  // component.
  if (files.length >= SOURCE_FILE_LIMIT)
    return notChecked('the project has more source files than doctor reads');
  const compiler = projectTypeScript([projectDir]);
  if (!('ts' in compiler))
    return {found: [], uses: 0, skipped: compiler.skipped};
  const {ts} = compiler;
  const relative = (/** @type {string} */ file) =>
    path.relative(projectDir, file).split(path.sep).join('/');
  /** @type {import('../../foundation/discovery/unknown-core-props.mjs').PageCorePropUse[]} */
  const uses = [];
  /** @type {string[]} */
  const jsxDeclarations = [];
  /** @type {string[]} */
  const corePages = [];
  /** @type {typeof import('../../foundation/discovery/core-props.mjs').scanCoreProps | null} */
  let scanCoreProps = null;
  for (const file of files) {
    let text;
    try {
      text = readTextFile(file);
    } catch {
      continue;
    }
    if (widensJsx(file, text)) jsxDeclarations.push(file);
    if (notPageCode(relative(file)) || !text.includes('@astryxdesign/core'))
      continue;
    corePages.push(file);
    if (OTHER_JSX_RUNTIME.test(text)) continue;
    // The scanner loads only when a page imports Core.
    scanCoreProps ??= (
      await import('../../foundation/discovery/core-props.mjs')
    ).scanCoreProps;
    for (const use of scanCoreProps(text) ?? [])
      uses.push({...use, file: relative(file), path: file});
  }
  const judged = await judgeCoreProps({
    projectDir,
    // Doctor says a project on another JSX runtime is not checked whatever
    // its props are.
    runtimeFirst: true,
    uses,
    pages: corePages,
    readDocs: async (names, cwd) => {
      const {COMPONENT_BATCH_SELECTOR_LIMIT, component: componentAnswer} =
        await import('../component/component.mjs');
      return readCoreDocs(
        componentAnswer,
        names,
        cwd,
        COMPONENT_BATCH_SELECTOR_LIMIT,
      );
    },
    typescript: () => ({ts}),
    jsxDeclarations: () => jsxDeclarations,
  });
  return {...judged, uses: judged.skipped ? 0 : uses.length};
}

/**
 * Each file in the project's own source with icon imports that do not match
 * the project's icon sets (see `iconImportFindings`): an icon from a set that
 * is not in the list, or from a set later in the list than one that draws the
 * same meaning, and an icon-named import of an npm package that does not
 * resolve, that no path alias (`compilerOptions.paths` or `baseUrl`) maps, and
 * that the project's package.json does not declare. A file reads only as
 * a syntax tree. Read without executing app code.
 * @param {string} projectDir
 * @param {{sets: import('../../foundation/discovery/icon-set-discovery.mjs').DiscoveredIconSet[], choice: import('../../foundation/discovery/icon-set-discovery.mjs').IconSetChoice}} iconSets
 * @returns {Array<{file: string, imports: import('../../foundation/discovery/icon-imports.mjs').IconImportFinding[]}>}
 */
export function findIconImports(projectDir, iconSets) {
  const declared = declaredPackages(projectDir, {ownName: true});
  // Only a file that names a set's module, a wrapped library, or an
  // icon-named export is parsed.
  const needles = [
    ...new Set(
      iconSets.sets.flatMap(set => [
        set.data.module,
        ...set.data.icons.flatMap(icon => (icon.module ? [icon.module] : [])),
        ...(set.data.source ? [set.data.source.package] : []),
      ]),
    ),
  ];
  /** @type {Map<any, Map<string, string>>} */
  const wrappedRead = new Map();
  /** @type {Array<{file: string, imports: import('../../foundation/discovery/icon-imports.mjs').IconImportFinding[]}>} */
  const found = [];
  for (const file of listProjectSourceFiles(projectDir, '')) {
    let source;
    try {
      source = readTextFile(file);
    } catch {
      continue;
    }
    if (
      !/Icon\b/u.test(source) &&
      !needles.some(each => source.includes(each))
    ) {
      continue;
    }
    const fromDir = path.dirname(file);
    const imports = iconImportFindings(
      source,
      iconSets,
      module =>
        !declared.has(splitSpecifier(module).name) &&
        resolveIconModule(module, fromDir) === null &&
        !projectMapsImport(module, file),
      wrappedRead,
    );
    if (!imports || imports.length === 0) continue;
    found.push({
      file: path.relative(projectDir, file).split(path.sep).join('/'),
      imports,
    });
  }
  return found.sort((a, b) => compareText(a.file, b.file));
}

/** @param {string} projectDir */
export async function discoverDoctorThemes(projectDir) {
  const project = await Project.load(projectDir, {core: 'project'});
  return project.themes();
}

/**
 * Resolve one discovered theme's built module and stylesheets.
 * @param {import('../../foundation/discovery/theme-discovery.mjs').DiscoveredTheme} theme
 * @param {{cwd: string, ownerThemeCount: number, sharedSlug?: boolean}} options
 */
export function resolveDoctorThemeImports(theme, options) {
  return resolveThemeImports(theme, options);
}

/**
 * A finding for each relative import of a package theme's built module and
 * stylesheets that names no file its package ships (see
 * `shippedImportFindings`). A local theme is no package: none.
 * @param {import('../../foundation/config/theme-state.mjs').ResolvedAppTheme} theme
 * @returns {import('../../foundation/integrations/shipped-imports.mjs').ShippedImportFinding[]}
 */
export function themeShippedImportFindings(theme) {
  if (theme.source === 'local') return [];
  const moduleFile = realDoctorFile(theme.moduleFile);
  if (!moduleFile) return [];
  // The package that ships the module: the nearest package.json with a name
  // (a build folder may hold one that only sets "type").
  let packageDir = path.dirname(moduleFile);
  for (;;) {
    const name = readPackageJson(path.join(packageDir, 'package.json'))?.name;
    if (typeof name === 'string' && name !== '') break;
    const parent = path.dirname(packageDir);
    if (parent === packageDir) return [];
    packageDir = parent;
  }
  // The app's bundler builds from the package's files where they are,
  // installed or linked, so those files are what it ships here; doctor never
  // asks npm.
  return shippedImportFindings(packageDir, {
    files: filesOnDisk(packageDir),
    entries: [theme.moduleFile, theme.stylesheetFile, theme.fontStylesheetFile]
      .filter(file => typeof file === 'string')
      .map(file => realDoctorFile(file) ?? file),
  }).findings;
}

/** @param {string} projectDir */
export function discoverDoctorUnmigratedCopies(projectDir) {
  return discoverUnmigratedThemeCopies(projectDir);
}

/**
 * The real path of a file, links resolved; null when it does not exist.
 * @param {string} file
 * @returns {string | null}
 */
export function realDoctorFile(file) {
  try {
    return fs.realpathSync(file);
  } catch {
    return null;
  }
}

/**
 * Where each `<Name prop={value}>` value of a module is declared (see
 * `elementPropOrigins`).
 * @param {string} file
 * @param {Parameters<typeof elementPropOrigins>[1]} element
 */
export function doctorElementPropOrigins(file, element) {
  return elementPropOrigins(file, element);
}

/**
 * The stylesheets the app's registered themes load, read from the theme
 * module the CLI writes for them: an import of one is theme wiring, never
 * page styling. A package stylesheet matches by its name; a local one by
 * the file it names.
 * @param {string} target the scanned folder or file
 * @returns {{has: (spec: string, rel: string) => boolean}}
 */
export function doctorThemeWiring(target) {
  const none = {has: () => false};
  let base;
  try {
    base = fs.statSync(target).isDirectory() ? target : path.dirname(target);
  } catch {
    return none;
  }
  /** @type {Set<string>} */
  const names = new Set();
  /** @type {Set<string>} */
  const files = new Set();
  try {
    const {configured, module, projectDir} = readThemeStateForWiring(base);
    if (!configured || !module.expectedOriginal) return none;
    // (Only a stylesheet from its theme's recorded owner: the owner's
    // package, or a file in a local theme's folder. Another import in the
    // module is no wiring.)
    for (const {spec, owner} of themeModuleStylesheets(
      module.expectedOriginal.toString('utf-8'),
      module.typescript,
    )) {
      if (!isLocalThemeOwnerForWiring(owner)) {
        if (spec.startsWith(`${owner}/`)) names.add(spec);
        continue;
      }
      const file = path.resolve(path.dirname(module.file), spec);
      const folder = path.resolve(projectDir, owner);
      if (!path.relative(folder, file).startsWith('..')) files.add(file);
    }
  } catch {
    return none;
  }
  return {
    has: (spec, rel) =>
      names.has(spec) ||
      (spec.startsWith('.') &&
        files.has(path.resolve(base, path.dirname(rel), spec))),
  };
}

/**
 * Whether a module renders an element imported by name from a module (see
 * `rendersElement`).
 * @param {string} file
 * @param {Parameters<typeof rendersElement>[1]} element
 */
export function doctorRendersElement(file, element) {
  return rendersElement(file, element);
}

/**
 * The value each `<Name prop=…>` element of a module gives `prop` (see
 * `elementPropValues`).
 * @param {string} file
 * @param {Parameters<typeof elementPropValues>[1]} element
 */
export function doctorElementPropValues(file, element) {
  return elementPropValues(file, element);
}

/**
 * Whether a module renders an `<html>` that fixes the page's scheme (see
 * `htmlElementSetsScheme`).
 * @param {string} file
 */
export function doctorHtmlSetsScheme(file) {
  return htmlElementSetsScheme(file);
}

/**
 * The `@import` specifiers of a stylesheet, quoted or in `url()`, in any case
 * (see `cssImports`); empty for CSS that does not parse.
 * @param {string} css
 * @returns {Set<string>}
 */
export function doctorStylesheetImports(css) {
  return new Set(cssImports(css));
}

/**
 * What a stylesheet loads when loading is all it does: the `@import`
 * specifiers of a sheet whose only rules are `@import` rules and `@layer`
 * order statements (the setup stylesheet the getting-started steps write).
 * Null when it holds any other rule, a `@layer` block, or does not parse.
 * Comments never count.
 * @param {string} css
 * @returns {string[] | null}
 */
export function doctorStylesheetOnlyLoads(css) {
  /** @type {string[]} */
  const specs = [];
  try {
    for (const node of postcss().parse(css).nodes) {
      if (node.type === 'comment') continue;
      if (node.type !== 'atrule') return null;
      const name = node.name.toLowerCase();
      if (name === 'layer' && !node.nodes) continue;
      if (name !== 'import') return null;
      const [spec] = cssImports(`@import ${node.params};`);
      if (!spec) return null;
      specs.push(spec);
    }
  } catch {
    return null;
  }
  return specs;
}

/**
 * The names of a stylesheet's at-rules, lowercased, read with postcss so
 * comments are ignored (`@stylex;` is `stylex`); empty for CSS that does not
 * parse.
 * @param {string} css
 * @returns {Set<string>}
 */
export function doctorStylesheetAtRules(css) {
  /** @type {Set<string>} */
  const names = new Set();
  try {
    postcss()
      .parse(css)
      .walkAtRules(rule => {
        names.add(rule.name.toLowerCase());
      });
  } catch {
    // Not valid CSS: no rules.
  }
  return names;
}

/**
 * The project folder of a path `doctor --built` checks: the nearest folder
 * at or above it that holds a package.json, or null.
 * @param {string} target
 * @param {string} cwd
 * @returns {string | null}
 */
export function builtProjectRoot(target, cwd) {
  let dir = path.resolve(cwd, target);
  try {
    if (!fs.statSync(dir).isDirectory()) dir = path.dirname(dir);
  } catch {
    dir = path.resolve(cwd);
  }
  for (let at = dir; ; at = path.dirname(at)) {
    if (fs.existsSync(path.join(at, 'package.json'))) return at;
    if (path.dirname(at) === at) return null;
  }
}

/**
 * The file a local stylesheet `@import` names, from the stylesheet that
 * imports it: a relative path, or a package's file as Node resolves it
 * (`@fontsource/inter/index.css`). Null for a URL (http, https, `//`) or an
 * import that does not resolve.
 * @param {string} specifier
 * @param {string} fromFile
 * @returns {string | null}
 */
export function doctorStylesheetImportFile(specifier, fromFile) {
  if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(specifier)) return null;
  const isFile = (/** @type {string} */ f) => {
    try {
      return fs.statSync(f).isFile();
    } catch {
      return false;
    }
  };
  // A bare name is a file beside the stylesheet first (`@import
  // "faces.css"`, as a browser reads it), then a package.
  const beside = path.resolve(path.dirname(fromFile), specifier);
  if (isFile(beside)) return beside;
  if (/^\.{1,2}\//.test(specifier)) return null;
  try {
    // Packages resolve from where the stylesheet really is (a linked
    // install, as pnpm makes, keeps its own dependencies there).
    let real = fromFile;
    try {
      real = fs.realpathSync(fromFile);
    } catch {
      real = fromFile;
    }
    const file = createRequire(real).resolve(specifier);
    return isFile(file) ? file : null;
  } catch {
    return null;
  }
}

/**
 * Stylesheets the page-color reading does not follow: Astryx's own, which
 * set the page's scheme and theme colors themselves, and Tailwind's, whose
 * palette paints nothing until a class uses it.
 */
const NOT_THE_APPS_COLORS = /^(?:@astryxdesign\/|tailwindcss(?:\/|$))/u;

/** The same stylesheets reached by a path: an installed copy of either package. */
const NOT_THE_APPS_FILES =
  /\/node_modules\/(?:\.pnpm\/[^/]+\/node_modules\/)?(?:@astryxdesign\/|tailwindcss\/)/u;

/** A selector or variant that switches colors on a dark class or attribute. */
const DARK_CLASS =
  /\.dark(?![\w-])|\[data-(?:theme|mode|color-scheme|color-mode)\s*=\s*["']?dark["'\]\s]/iu;

/** How deep the reading follows `@import` chains, and how many sheets it reads. */
const COLOR_IMPORT_DEPTH = 4;
const COLOR_SHEET_LIMIT = 200;

/** The alpha below which a color is a tint over the surface, not the surface. */
const OPAQUE = 0.95;

/**
 * Whether a CSS color literal is an opaque light color, such as a page or
 * card surface: any fixed color the CLI's color reader reads (a hex, a named
 * color in any case, a color function or a `color-mix()` of fixed colors)
 * with a relative luminance of 0.7 or more. A translucent color, a
 * variable, a keyword, or a color the reader cannot read is not.
 * @param {string} literal
 */
export function isLightColorLiteral(literal) {
  const text = literal.trim().toLowerCase();
  const rgb = parseColor(text);
  return (
    rgb !== null && alphaOf(text) >= OPAQUE && relativeLuminance(rgb) >= 0.7
  );
}

/** A `color-mix()` in a value, read whole: its parts are not its color. */
const COLOR_MIX = /\bcolor-mix\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\)/giu;

/** A variable or a URL in a value, which names a color without being one. */
const NOT_A_LITERAL = /\b(?:var|url)\([^)]*\)/giu;

/**
 * A declaration that paints a surface a fixed light color: a `background` or
 * `background-color` with a light literal, or a custom property whose whole
 * value is one (a token such as `--background: #fff`).
 * @param {{prop: string, value: string}} decl
 */
function paintsFixedLightSurface({prop, value}) {
  const name = prop.toLowerCase();
  if (name.startsWith('--')) return isLightColorLiteral(value);
  if (name !== 'background' && name !== 'background-color') return false;
  if (/light-dark\(/iu.test(value)) return false;
  const mixes = [...value.matchAll(COLOR_MIX)].map(match => match[0]);
  const literals = value.replace(COLOR_MIX, ' ').replace(NOT_A_LITERAL, ' ');
  return [
    ...mixes,
    ...colorsIn(literals),
    ...literals
      .split(/[\s,/()]+/u)
      .filter(word => namedColorHex(word.toLowerCase())),
  ].some(isLightColorLiteral);
}

/**
 * Whether a parsed selector is the page root itself: `:root` or `html`, or a
 * `:where()` or `:is()` that holds one, alone or followed by `:not()`
 * conditions only. `:root:not(.dark)` and `:where(html:not([data-theme]))`
 * are the root on every page they do not exclude; `html[data-theme="light"]`,
 * `:root.light` or a descendant applies only to some pages or elements.
 * Comments never count.
 * @param {any} selector a postcss-selector-parser selector
 * @returns {boolean}
 */
function isPageRoot(selector) {
  const [first, ...rest] = selector.nodes.filter(
    (/** @type {any} */ node) => node.type !== 'comment',
  );
  if (!first) return false;
  const value = String(first.value ?? '').toLowerCase();
  const root =
    (first.type === 'tag' && value === 'html') ||
    (first.type === 'pseudo' && value === ':root') ||
    (first.type === 'pseudo' &&
      (value === ':where' || value === ':is') &&
      first.nodes.some(isPageRoot));
  return (
    root &&
    rest.every(
      (/** @type {any} */ node) =>
        node.type === 'pseudo' && String(node.value).toLowerCase() === ':not',
    )
  );
}

/** A `color-scheme` value that fixes the scheme instead of following the OS. */
const FIXED_SCHEME = /^(?:only\s+)?(?:light|dark)(?:\s+only)?$/iu;

/**
 * Whether a declaration fixes the page's color scheme: a `color-scheme` of
 * `light` or `dark` in a rule whose selector list names the page root itself
 * (see isPageRoot), outside any `@media` query and any other rule. A `color-scheme` on the
 * body, on a component, on a dark variant alone, under a media query, or
 * with both schemes does not.
 * @param {any} node
 */
function fixesPageScheme(node) {
  if (node.prop.toLowerCase() !== 'color-scheme') return false;
  if (!FIXED_SCHEME.test(node.value.trim())) return false;
  if (node.parent?.type !== 'rule') return false;
  for (let parent = node.parent.parent; parent; parent = parent.parent) {
    if (parent.type === 'rule') return false;
    if (parent.type === 'atrule' && parent.name.toLowerCase() === 'media') {
      return false;
    }
  }
  try {
    return selectorParser()()
      .astSync(node.parent.selector)
      .nodes.some(isPageRoot);
  } catch {
    return false;
  }
}

/**
 * Whether a declaration sits in a dark-mode scope, a rule on a dark class or
 * a `prefers-color-scheme` query, where light text colors are expected.
 * @param {any} node
 */
function inDarkScope(node) {
  for (let parent = node.parent; parent; parent = parent.parent) {
    if (parent.type === 'rule' && DARK_CLASS.test(parent.selector)) return true;
    if (
      parent.type === 'atrule' &&
      /prefers-color-scheme\s*:\s*dark/iu.test(parent.params)
    ) {
      return true;
    }
  }
  return false;
}

/**
 * The outermost cascade layer a declaration sits in, or null when it is
 * unlayered.
 * @param {any} node
 * @returns {string | null}
 */
function cascadeLayer(node) {
  /** @type {string | null} */
  let layer = null;
  for (let parent = node.parent; parent; parent = parent.parent) {
    if (parent.type === 'atrule' && parent.name.toLowerCase() === 'layer') {
      layer = parent.params.trim();
    }
  }
  return layer;
}

/**
 * @typedef {{file: string, line: number}} StylesheetPlace
 * @typedef {{
 *   scheme: StylesheetPlace | null,
 *   followsOs: StylesheetPlace | null,
 *   darkClass: StylesheetPlace | null,
 *   lightSurface: StylesheetPlace | null,
 * }} PageColorSignals
 */

/**
 * How an app's stylesheets paint the page's colors, read with postcss so
 * comments never count. The reading starts at the `files` that no other of
 * them imports, so each sheet is read with the layer its import gives it,
 * and follows each
 * `@import` it can resolve (a relative file or a package's stylesheet), up
 * to four levels deep and 200 sheets, but never Astryx's own stylesheets or
 * Tailwind's. Each signal is the first
 * place found, or null:
 * - `scheme`: a `color-scheme` of `light` or `dark` on the page root (see
 *   fixesPageScheme), unlayered or in a layer that an app `@layer` order
 *   statement lists after Core's `reset` (a sheet imported with `layer(…)`
 *   sits in that layer);
 * - `followsOs`: a `prefers-color-scheme: dark` media query or variant, or a
 *   `light-dark()` value;
 * - `darkClass`: a selector or Tailwind variant on a dark class or
 *   attribute (`.dark`, `[data-theme="dark"]`);
 * - `lightSurface`: a fixed light surface color (see paintsFixedLightSurface).
 * @param {string[]} files
 * @returns {PageColorSignals}
 */
export function doctorPageColorSignals(files) {
  /** @type {PageColorSignals} */
  const signals = {
    scheme: null,
    followsOs: null,
    darkClass: null,
    lightSurface: null,
  };
  /** @type {Set<string>} */
  const read = new Set();
  /** @type {string[][]} */
  const layerOrders = [];
  /** @type {Array<{place: StylesheetPlace, layer: string}>} */
  const layeredPins = [];
  /** @type {Set<string>} */
  const imported = new Set();
  for (const file of files) {
    let css;
    try {
      css = readTextFile(file);
    } catch {
      continue;
    }
    for (const spec of cssImports(css)) {
      const target = doctorStylesheetImportFile(spec, file);
      if (target) imported.add(target);
    }
  }
  const entries = files.filter(file => !imported.has(file));
  /** @type {Array<{file: string, depth: number, layer: string | null, media: boolean}>} */
  const queue = (entries.length > 0 ? entries : files).map(file => ({
    file,
    depth: 0,
    layer: null,
    media: false,
  }));
  while (queue.length > 0 && read.size < COLOR_SHEET_LIMIT) {
    const {
      file,
      depth,
      layer: importLayer,
      media: importMedia,
    } = /** @type {{file: string, depth: number, layer: string | null, media: boolean}} */ (
      queue.shift()
    );
    if (read.has(file)) continue;
    read.add(file);
    let root;
    try {
      const css = readTextFile(file);
      if (css.slice(0, 600).includes(THEME_BUILD_MARKER)) continue;
      root = postcss().parse(css);
    } catch {
      continue;
    }
    const place = (/** @type {any} */ node) => ({
      file,
      line: node.source?.start?.line ?? 1,
    });
    root.walk((/** @type {any} */ node) => {
      if (node.type === 'atrule') {
        const name = node.name.toLowerCase();
        if (name === 'import') {
          if (depth >= COLOR_IMPORT_DEPTH) return;
          const [spec] = cssImports(`@import ${node.params};`);
          if (!spec || NOT_THE_APPS_COLORS.test(spec)) return;
          const target = doctorStylesheetImportFile(spec, file);
          if (
            target &&
            target.endsWith('.css') &&
            !NOT_THE_APPS_FILES.test(target.split(path.sep).join('/'))
          ) {
            const conditions = node.params.replace(
              /^\s*(?:url\([^)]*\)|(["'])[^"']*\1)/u,
              '',
            );
            const layered = /\blayer(?:\(\s*([^)]*?)\s*\))?/iu.exec(conditions);
            const mediaList = conditions
              .replace(/\blayer(?:\([^)]*\))?/giu, '')
              .replace(/\bsupports\((?:[^()]|\([^()]*\))*\)/giu, '')
              .trim();
            queue.push({
              file: target,
              depth: depth + 1,
              layer: importLayer ?? (layered ? (layered[1] ?? '') : null),
              media: importMedia || mediaList !== '',
            });
          }
          return;
        }
        if (name === 'layer' && !node.nodes) {
          layerOrders.push(
            node.params
              .split(',')
              .map((/** @type {string} */ layer) => layer.trim()),
          );
        }
        if (/prefers-color-scheme\s*:\s*dark/iu.test(node.params)) {
          signals.followsOs ??= place(node);
        } else if (
          (name === 'custom-variant' || name === 'variant') &&
          DARK_CLASS.test(node.params)
        ) {
          signals.darkClass ??= place(node);
        }
      } else if (node.type === 'rule') {
        if (DARK_CLASS.test(node.selector)) signals.darkClass ??= place(node);
      } else if (node.type === 'decl') {
        if (!importMedia && fixesPageScheme(node)) {
          const layer = importLayer ?? cascadeLayer(node);
          if (layer === null) signals.scheme ??= place(node);
          else layeredPins.push({place: place(node), layer});
        }
        if (/light-dark\(/iu.test(node.value)) {
          signals.followsOs ??= place(node);
        }
        if (paintsFixedLightSurface(node) && !inDarkScope(node)) {
          signals.lightSurface ??= place(node);
        }
      }
    });
  }
  const afterReset = (/** @type {string} */ layer) =>
    layerOrders.some(order => {
      const reset = order.indexOf('reset');
      return reset !== -1 && order.indexOf(layer) > reset;
    });
  for (const pin of layeredPins) {
    if (afterReset(pin.layer)) signals.scheme ??= pin.place;
  }
  return signals;
}

/**
 * The `@astryxdesign/core` range a package's peerDependencies declare, and
 * whether it accepts `coreVersion` (spec:AST-017/FR12). The one rule every
 * doctor check uses to compare a package with the installed Core:
 * `theme-core-peers` for added theme packages, `integration-core-range` for
 * every other loaded integration.
 * @param {{peerDependencies?: Record<string, unknown>} | null | undefined} pkg
 * @param {string | null | undefined} coreVersion
 * Any declared string is judged by `satisfiesRange`, so an empty range
 * accepts every Core; only a missing range is `null`.
 * @returns {{range: string | null, accepts: boolean}}
 */
export function corePeerRange(pkg, coreVersion) {
  const raw = pkg?.peerDependencies?.['@astryxdesign/core'];
  const range = typeof raw === 'string' ? raw.trim() : null;
  return {
    range,
    accepts:
      range !== null &&
      typeof coreVersion === 'string' &&
      coreVersion !== '' &&
      satisfiesRange(coreVersion, range),
  };
}

/** @param {string} projectDir */
export function findDoctorCoreDir(projectDir) {
  return findProjectCoreDir(projectDir);
}

/** @param {string} projectDir @param {string} packageName */
export function findDoctorInstalledPackage(projectDir, packageName) {
  return findInstalledPackage(projectDir, packageName);
}

/**
 * Names of the `@astryxdesign/theme-*` packages installed in the nearest
 * `node_modules` at or above `cwd`, looking up to six levels.
 * @param {string} cwd
 * @returns {string[]}
 */
export function listDoctorThemePackages(cwd) {
  let dir = path.resolve(cwd);
  let nodeModules = null;
  for (let level = 0; level < 6; level++) {
    const candidate = path.join(dir, 'node_modules');
    if (fs.existsSync(candidate)) {
      nodeModules = candidate;
      break;
    }
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  if (!nodeModules) return [];
  const scopeDir = path.join(nodeModules, '@astryxdesign');
  let entries;
  try {
    entries = fs.readdirSync(scopeDir, {withFileTypes: true});
  } catch {
    return [];
  }
  /** @type {string[]} */
  const names = [];
  for (const entry of entries) {
    if (!entry.name.startsWith('theme-')) continue;
    // pnpm links packages into node_modules/.pnpm, and a symlink entry does
    // not report itself as a directory, so check what it points to.
    let isDirectory = entry.isDirectory();
    if (!isDirectory && entry.isSymbolicLink()) {
      try {
        isDirectory = fs
          .statSync(path.join(scopeDir, entry.name))
          .isDirectory();
      } catch {
        isDirectory = false;
      }
    }
    if (isDirectory) names.push(`@astryxdesign/${entry.name}`);
  }
  return names;
}

/** @param {string} file */
export function readPackageJson(file) {
  try {
    return JSON.parse(readTextFile(file));
  } catch {
    return null;
  }
}

/**
 * The integrations installed for the computer, and, outside a project, which
 * of them the folder loads (spec AST-081 FR12): those it uses, the issues in
 * their contributions, and the names of the integrations the folder loads
 * itself, whose copies win. Also how such a package is updated: the command
 * beside a CLI installed for the computer, or by the tool whose package set
 * runs this CLI.
 * @param {string} cwd
 * @returns {Promise<{computerIntegrations: import('../../foundation/integrations/computer-integrations.mjs').ComputerIntegrationCandidate[], loadedComputerIntegrations: string[], computerIntegrationIssues: Array<{package: string, severity: string, message: string}>, folderIntegrations: string[], integrationUpdate: ((name: string) => string | null) | null, integrationsUpdateWithTool: boolean}>}
 */
export async function computerIntegrationsOutside(cwd) {
  const computerIntegrations = computerIntegrationCandidates(cwd);
  const globalCopy = isGlobalCopy(CLI_ROOT);
  const update = {
    integrationUpdate: globalCopy
      ? (/** @type {string} */ name) => globalUpdateBesideCli(CLI_ROOT, name)
      : null,
    integrationsUpdateWithTool: hostedRun() != null,
  };
  const none = {
    computerIntegrations,
    loadedComputerIntegrations: [],
    computerIntegrationIssues: [],
    folderIntegrations: [],
    ...update,
  };
  if (computerIntegrations.length === 0) return none;
  /** @type {import('../../foundation/config/project.mjs').Project} */
  let project;
  try {
    project = await Project.load(cwd, {core: 'project'});
  } catch {
    return none;
  }
  /** @type {Array<{name: string, __computer?: boolean, __loadError?: string}>} */
  const loaded = project.loadedIntegrations;
  const used = loaded.filter(doctorChecksOutside).map(i => i.name);
  // The everyday commands count these issues when they point at doctor, so
  // doctor names them. Where doctor reads no Core, they name a comparison
  // with Core components themselves.
  const names = new Set(used);
  const doctorReadsCore = project.coreDir() != null;
  /** @type {Array<{package: string, severity: string, message: string}>} */
  let issues = [];
  try {
    issues = (await project.issues())
      .filter(
        issue =>
          names.has(issue.package) && pointsToDoctor(issue, {doctorReadsCore}),
      )
      .map(issue => ({
        package: issue.package,
        severity: issue.severity,
        message: issue.message,
      }));
  } catch {
    // The integrations loaded; only their issues could not be read.
  }
  return {
    computerIntegrations,
    loadedComputerIntegrations: used,
    computerIntegrationIssues: issues,
    folderIntegrations: loaded.filter(i => !i.__computer).map(i => i.name),
    ...update,
  };
}

/**
 * Inside a project: the integrations installed for the computer it could add
 * (spec AST-081 FR12), leaving out every package it loads or declares.
 * @param {string} cwd
 * @param {string[]} loadedNames the integrations the project loads
 * @returns {Promise<import('../../foundation/integrations/computer-integrations.mjs').ComputerIntegrationCandidate[]>}
 */
export async function computerIntegrationsToAdd(cwd, loadedNames) {
  const installed = new Set([...loadedNames, ...declaredPackageNames(cwd)]);
  return availableComputerIntegrations(cwd, installed);
}

/**
 * The package names the folder's package.json declares, nearest first.
 * @param {string} cwd
 * @returns {string[]}
 */
function declaredPackageNames(cwd) {
  for (let dir = path.resolve(cwd); ;) {
    if (fs.existsSync(path.join(dir, 'package.json'))) {
      return readDeclaredDependencies(dir).map(d => d.name);
    }
    const parent = path.dirname(dir);
    if (parent === dir) return [];
    dir = parent;
  }
}

/**
 * The computer-level agent text's setting, its state on disk, and the command
 * the skill file tells agents to run and the install step it records for when
 * that command is not found (each null when there is no file, or it names
 * none).
 * @returns {{settings: import('../../foundation/env/user-settings.mjs').ComputerAgentTextSettings, entries: Array<{path: string, state: import('../../foundation/agent-docs/computer-agent-text.mjs').ComputerAgentTextState, link?: true}>, command: string | null, install: string | null, folders: Array<{path: string, state: import('../../foundation/agent-docs/managed-skill-file.mjs').ManagedFileState}>}}
 */
export function computerAgentTextState() {
  const settings = computerAgentTextSettings();
  let command = null;
  let install = null;
  try {
    const text = fs.readFileSync(computerSkillFile(), 'utf8');
    command = skillCommandOf(text);
    install = skillInstallStepOf(text);
  } catch {
    // No skill file, or one that cannot be read: no command to check.
  }
  const text = renderComputerAgentText({
    command: COMPUTER_COMMAND,
    install: computerInstallStep({for: 'judge'}),
  });
  return {
    settings,
    entries: inspectComputerAgentText({links: settings.links}),
    command,
    install,
    // The folders outside any project `init --to <folder>` saved.
    folders: computerSkillFolders().map(folder => ({
      path: folder,
      state: managedFileState(savedComputerFolderSkillFile(folder), text),
    })),
  };
}

export {displayHomePath};

/**
 * The release facts doctor reports, read here so the checks stay pure
 * (spec AST-081 FR5, FR6, FR10; architecture:cli-surface INV21): who
 * answered, the newest release the computer knows of, how far the global copy
 * or the project is behind, and every `astryx` on the search path with the
 * command that upgrades it.
 * @param {string} cwd
 * @param {{project: boolean}} options
 * @returns {{answeredBy: {cli: string, core: string | null, copy: string}, latest: string | null, globalBehind: ReturnType<typeof globalBehind> | null, projectLag: ReturnType<typeof projectLag> | null, lastNoticeSkip: ReturnType<typeof lastNoticeSkip>, lastCheckFailure: ReturnType<typeof lastCheckFailure>, stateLock: ReturnType<typeof stateLockHolder>, searchPathCommands: Array<import('../../foundation/env/search-path.mjs').SearchPathCommand & {upgrade: string | null, runner: boolean}>}}
 */
export function releaseFacts(cwd, {project}) {
  const answered = answeredBy(cwd);
  return {
    answeredBy: answered,
    latest: knownLatestRelease(),
    lastNoticeSkip: lastNoticeSkip(),
    lastCheckFailure: lastCheckFailure(),
    stateLock: stateLockHolder(),
    globalBehind:
      !project && isGlobalCopy(CLI_ROOT)
        ? globalBehind({self: {version: answered.cli, root: CLI_ROOT}})
        : null,
    // The project's version is its own CLI's, or, with none, its Core's:
    // installed, else locked, else declared, as the daily notice reads it.
    projectLag: project
      ? projectLag({
          cwd,
          current:
            (answered.copy === 'starting' && projectCoreVersion(cwd)) ||
            answered.cli,
        })
      : null,
    searchPathCommands: astryxCommandsOnSearchPath().map(row => ({
      ...row,
      upgrade: row.cliRoot ? globalUpgradeCommand(row.cliRoot) : null,
      // A package runner's temporary install, which it puts first on the
      // search path only for the run it starts.
      runner: row.cliRoot ? installPlaceOf(row.cliRoot).runner : false,
    })),
  };
}

/** Whether `cwd` is outside every project. */
export function outsideProject(/** @type {string} */ cwd) {
  return isOutsideProject(cwd);
}

/**
 * The commands that bring a project's own CLI and Core to one release, with
 * the project's package manager: Core up to the CLI, then its codemods, when
 * the CLI is newer; else the CLI to the Core's release. Null when no
 * command fits (see `alignCliAndCore`).
 * @param {string} cwd
 * @param {string} cli
 * @param {string} core
 * @returns {string | null}
 */
export function alignCommand(cwd, cli, core) {
  return alignCliAndCore({cwd, cli, core});
}

/**
 * The Core release the project at `cwd` names: installed, else locked, else
 * declared; the version the daily hint and notice compare against (spec
 * AST-081 FR2). Null outside a project or when it names none.
 * @param {string} cwd
 * @returns {string | null}
 */
export function projectCoreVersion(cwd) {
  return coreVersionOf(readReleaseFacts(cwd));
}

/**
 * Whether the project at `cwd` installs its own CLI (spec AST-081 FR2).
 * @param {string} cwd
 * @returns {boolean}
 */
export function projectHasOwnCli(cwd) {
  return Boolean(readReleaseFacts(cwd).cli);
}

/**
 * The command that adds the CLI at `version` with the project's package
 * manager, and the Core it matches: from a folder whose package.json declares
 * no Astryx package, in the Astryx project above at that project's Core; null
 * when there is none (see `cliInstallAdvice`). For a project that declares
 * the CLI already, the command installs its dependencies (`declared`).
 * @param {string} cwd
 * @param {string} version
 * @returns {{command: string, core: string, declared: boolean} | null}
 */
export function addCliCommandFor(cwd, version) {
  const advice = cliInstallAdvice({cwd, core: version});
  return advice?.command
    ? {command: advice.command, core: advice.core, declared: advice.declared}
    : null;
}

/**
 * The command that adds a package to the project of `cwd`; null in a folder
 * that belongs to no project or whose package.json is not the project's (see
 * `projectAddCommand`).
 * @param {string} cwd
 * @returns {((name: string) => string) | null}
 */
export function installCommandFor(cwd) {
  return projectAddCommand(cwd);
}

/**
 * The command that installs the project's dependencies, when the project
 * `cwd` belongs to lists `name`, so a `name` that is not installed comes from
 * installing them; null otherwise (see `listedPackageInstall`).
 * @param {string} cwd
 * @param {string} name
 * @returns {string | null}
 */
export function dependencyInstallFor(cwd, name) {
  return listedPackageInstall(cwd, name);
}

/**
 * The command that installs the Core a theme's peer range accepts, with the
 * project's package manager; one version is saved exactly in a project that
 * pins its Core (see `addVerbFor`), and a range is quoted for the shell.
 * @param {string} projectDir
 * @param {string} range
 * @returns {string}
 */
export function coreAddCommand(projectDir, range) {
  const spec = `@astryxdesign/core@${range}`;
  return `${addVerbFor(projectDir, range)} ${isValidSemver(range) ? spec : `'${spec}'`}`;
}

/**
 * Whether `cwd` is inside a project whose package.json is not the project's,
 * so advice points at the project's folder (see `installFolder`).
 * @param {string} cwd
 * @returns {boolean}
 */
export function insideProjectElsewhere(cwd) {
  return installFolder(cwd)?.moved === true;
}

/** Folders `doctor --built` never reads: installs and version control. */
const BUILT_SKIPPED_DIRS = new Set(['node_modules', '.git', '.hg', '.sl']);

/** Folders that hold build output: read for stylesheets, never as source. */
const BUILD_OUTPUT_DIRS = new Set(['.next', 'dist', 'build', 'out', '.output']);

/** `doctor --built` reads at most this many files, of at most this size. */
export const BUILT_FILE_LIMIT = 20000;
export const BUILT_FILE_MAX_MB = 5;
const BUILT_FILE_MAX_BYTES = BUILT_FILE_MAX_MB * 1024 * 1024;

/**
 * The path `doctor --built` checks for paths given to `doctor` as words, or
 * null when one of them names nothing on disk: the path itself when there is
 * one, else the folder that holds them all. That folder must be `cwd` or a
 * folder in it, so the check never reaches past the project. Relative to
 * `cwd`; `.` is `cwd`.
 * @param {string} cwd
 * @param {string[]} paths
 * @returns {string | null}
 */
export function builtTargetOf(cwd, paths) {
  const resolved = paths.map(p => path.resolve(cwd, p));
  if (resolved.length === 0 || !resolved.every(p => fs.existsSync(p)))
    return null;
  if (paths.length === 1) return paths[0];
  const root = path.resolve(cwd);
  const inside = (/** @type {string} */ folder, /** @type {string} */ p) =>
    p === folder ||
    p.startsWith(folder.endsWith(path.sep) ? folder : `${folder}${path.sep}`);
  const folders = resolved.map(p =>
    fs.statSync(p).isDirectory() ? p : path.dirname(p),
  );
  if (!folders.every(f => inside(root, f))) return null;
  let shared = folders[0];
  while (shared !== root && !folders.every(f => inside(shared, f)))
    shared = path.dirname(shared);
  return path.relative(root, shared) || '.';
}

/**
 * The absolute path `doctor --built` checks, or null when it does not exist.
 * @param {string} cwd
 * @param {string} target
 * @returns {string | null}
 */
export function resolveBuiltPath(cwd, target) {
  const resolved = path.resolve(cwd, target);
  return fs.existsSync(resolved) ? resolved : null;
}

/**
 * The files under a `doctor --built` path, in a stable order: each with its
 * path relative to the folder (a file's own name when the path is one file),
 * whether it sits in build output, and a reader that returns its text, or
 * null when it cannot be read or is over 5 MB. Installs and version control
 * are skipped; at most `fileLimit` files are listed.
 * @param {string} target an existing absolute path
 * @param {{fileLimit?: number}} [options] `fileLimit`: BUILT_FILE_LIMIT
 *   unless the caller reads fewer
 * @returns {{files: {rel: string, built: boolean, read: () => string | null}[], truncated: boolean, missing?: number}}
 */
export function readBuiltPath(target, {fileLimit = BUILT_FILE_LIMIT} = {}) {
  /** @param {string} file */
  const reader = file => () => {
    try {
      if (fs.statSync(file).size > BUILT_FILE_MAX_BYTES) return null;
      return fs.readFileSync(file, 'utf8');
    } catch {
      return null;
    }
  };
  if (!fs.statSync(target).isDirectory()) {
    const inBuild = path
      .dirname(target)
      .split(path.sep)
      .some(part => BUILD_OUTPUT_DIRS.has(part));
    /** @type {{rel: string, built: boolean, read: () => string | null}[]} */
    const files = [
      {rel: path.basename(target), built: inBuild, read: reader(target)},
    ];
    let missing = 0;
    // A built page carries its styles and scripts in files it links: read
    // the local ones beside it, as built output.
    if (/\.html?$/iu.test(target)) {
      // A link inside an HTML comment is not one the page loads.
      const page = (reader(target)() ?? '').replace(/<!--[\s\S]*?-->/g, ' ');
      const seen = new Set([path.resolve(target)]);
      for (const match of page.matchAll(
        /<(?:link|script)\b[^>]*?\b(?:href|src)\s*=\s*(?:"([^"#?]+)|'([^'#?]+)|([^\s"'#?>]+))/giu,
      )) {
        const href = match[1] ?? match[2] ?? match[3];
        if (/^(?:[a-z][\w+.-]*:|\/\/)/iu.test(href)) continue;
        // A root-relative link names a file from the build root: the page's
        // folder or the nearest folder above it that holds the file.
        let file = path.resolve(path.dirname(target), href.replace(/^\//u, ''));
        if (href.startsWith('/')) {
          for (let dir = path.dirname(target); ; dir = path.dirname(dir)) {
            const candidate = path.join(dir, href);
            if (fs.existsSync(candidate)) {
              file = candidate;
              break;
            }
            if (path.dirname(dir) === dir) break;
          }
        }
        if (seen.has(file)) continue;
        if (!fs.existsSync(file)) {
          // Only a missing stylesheet could have held Astryx styles; a
          // missing favicon or manifest changes nothing.
          if (
            /\.css$/iu.test(href) ||
            /\brel\s*=\s*["']?stylesheet/iu.test(match[0])
          ) {
            missing++;
          }
          continue;
        }
        seen.add(file);
        files.push({
          rel: path
            .relative(path.dirname(target), file)
            .split(path.sep)
            .join('/'),
          built: true,
          read: reader(file),
        });
      }
    }
    return {files, truncated: false, missing};
  }
  /** @type {{rel: string, built: boolean, read: () => string | null}[]} */
  const files = [];
  // A path that is itself build output (`--built dist`) is read as built.
  /** @type {{dir: string, built: boolean}[]} */
  const stack = [
    {dir: target, built: BUILD_OUTPUT_DIRS.has(path.basename(target))},
  ];
  while (stack.length > 0) {
    const {dir, built} = /** @type {{dir: string, built: boolean}} */ (
      stack.pop()
    );
    let entries;
    try {
      entries = fs.readdirSync(dir, {withFileTypes: true});
    } catch {
      continue;
    }
    entries.sort((a, b) => compareText(a.name, b.name));
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (BUILT_SKIPPED_DIRS.has(entry.name)) continue;
        stack.push({
          dir: full,
          built: built || BUILD_OUTPUT_DIRS.has(entry.name),
        });
      } else if (entry.isFile()) {
        if (files.length >= fileLimit) return {files, truncated: true};
        files.push({
          rel: path.relative(target, full).split(path.sep).join('/'),
          built,
          read: reader(full),
        });
      }
    }
  }
  return {files, truncated: false};
}

/**
 * The integration packages whose components count as Astryx for a `--built`
 * path, read without running anything: each dependency the nearest
 * package.json above the path declares whose installed copy, resolved the way
 * the CLI autolinks integrations (a workspace root's hoisted copy included),
 * holds an integration manifest. Every `@astryxdesign/*` package counts
 * beside them.
 * @param {string} target the path as given
 * @param {string} cwd
 * @returns {string[]}
 */
export function builtIntegrationPackages(target, cwd) {
  const root = builtProjectRoot(target, cwd);
  return root
    ? [
        ...new Set(
          scanAutolinkCandidates(root).map(candidate => candidate.spec),
        ),
      ]
    : [];
}

/**
 * The install line for the font families a known package loads (an open
 * font with a known Fontsource package), as the project's integration
 * install guidance gives it, else in the project's package manager, and
 * whether it loads every family given. A family no known package loads (a
 * self-hosted face) gets none: its package name would be a guess.
 * @param {string} projectDir
 * @param {string[]} families
 * @returns {Promise<{line: string | null, coversAll: boolean}>}
 */
export async function fontPackagesInstallLine(projectDir, families) {
  const {fontsourceSuggestion, installLine} =
    await import('./font-packages.mjs');
  const known = families.map(family => {
    const s = fontsourceSuggestion(family);
    return s?.known ? s.pkg : null;
  });
  const packages = [
    ...new Set(
      known.filter(/** @returns {pkg is string} */ pkg => Boolean(pkg)),
    ),
  ];
  return {
    line: packages.length ? installLine(projectDir, packages) : null,
    coversAll: known.every(Boolean),
  };
}

/**
 * What doctor reads about the project's skill places.
 * @typedef {object} SkillPlacesReport
 * @property {string[]} places The saved places, as astryx.config saves them; `agents-md` when nothing is saved.
 * @property {Array<{path: string, place: string, skill?: string, state: import('../../foundation/agent-docs/managed-skill-file.mjs').ManagedFileState}>} files
 *   Each file of a saved `skills` or folder place against this release's project skill, and each integration skill's (`skill`), relative to the folder doctor runs in.
 * @property {Array<{package: string, message: string}>} skillProblems Why each skill an integration declares was left out.
 * @property {string[]} leftovers Skill files Astryx wrote for an integration the project no longer has.
 * @property {string[]} linkedOut Why each saved place linked out of the project was not checked.
 * @property {string[]} skillsFolderFiles The project skill copies in the project skills folders (`.agents/skills`, `.claude/skills`).
 * @property {string | null} renderError Why the project skill could not be rendered, when a skill place is saved and it could not.
 * @property {string[]} blockFiles The project's agent files that hold the Astryx block.
 * @property {string[]} skillFiles The project skill files present in the project skills folders, saved or not.
 * @property {string[]} plainNamed Project skills folders named `astryx`, the computer-level skill's name.
 * @property {boolean} computerSkill Whether the computer-level skill file is present.
 */

/**
 * Read the project's skill places for doctor: the saved places and each of
 * their files against this release's project skill, the agent files holding
 * the block, the skill files present, and whether the computer-level skill is
 * there.
 * @param {string} cwd
 * @returns {Promise<SkillPlacesReport>}
 */
export async function readSkillPlaces(cwd) {
  const root = resolveAgentDocsRoot(cwd) ?? cwd;
  /** @param {string} file */
  const shown = file =>
    path.relative(cwd, file).split(path.sep).join('/') || '.';
  /** @param {string} file */
  const read = file => {
    try {
      return fs.readFileSync(file, 'utf8');
    } catch {
      return null;
    }
  };
  // In the home folder or a settings folder, the skill folders are the
  // computer's (the computer-level skill and its links), not a project's:
  // nothing there is scanned as a project place (INV31).
  let atHome = false;
  try {
    assertAgentDocsTarget(root);
  } catch (err) {
    if (!(err instanceof AgentDocsHomeError)) throw err;
    atHome = true;
  }
  const places = atHome ? [] : await readProjectPlaces(root);
  const skillPlaces = places.filter(
    place => place.kind === 'skills' || place.kind === 'folder',
  );
  /** @type {SkillPlacesReport['files']} */
  const files = [];
  // A place linked out of the project is not the project's: init and
  // upgrade refuse it, so its files are not judged.
  /** @type {string[]} */
  const linkedOut = [];
  const inside = skillPlaces.filter(place => {
    const escape = skillPlaceEscape(place, root);
    if (escape) linkedOut.push(escape);
    return !escape;
  });
  /** @type {SkillPlacesReport['skillProblems']} */
  const skillProblems = [];
  /** @type {string[]} */
  const leftovers = [];
  let renderError = null;
  if (inside.length > 0) {
    try {
      const text = renderProjectSkill(await renderProjectAgentDocsBlock(root));
      const declared = await integrationSkillFiles(root);
      // A package that did not load is the integration checks' to report.
      skillProblems.push(
        ...declared.problems.filter(problem => !problem.unread),
      );
      const keep = declared.keep;
      for (const place of inside) {
        for (const {file, state} of inspectSkillPlace(place, root, text)) {
          files.push({path: shown(file), place: savedName(place), state});
        }
        for (const each of declared.skills) {
          for (const {file, state} of inspectSkillPlace(
            place,
            root,
            each.text,
            each.name,
          )) {
            files.push({
              path: shown(file),
              place: savedName(place),
              skill: each.name,
              state,
            });
          }
        }
        for (const file of declared.complete
          ? leftoverIntegrationSkills(place, root, keep)
          : []) {
          leftovers.push(shown(file));
        }
      }
    } catch (err) {
      renderError = err instanceof Error ? err.message : String(err);
    }
  }
  // A project that keeps only the block still loses a left-out skill's
  // pointer line, so its problems are read either way.
  if (skillPlaces.length === 0) {
    try {
      skillProblems.push(
        ...(await integrationSkillFiles(root)).problems.filter(
          problem => !problem.unread,
        ),
      );
    } catch {
      // Unreadable integrations are the integration checks' to report.
    }
  }
  const blockFiles = AGENT_DOC_PATHS.map(rel => path.join(root, rel))
    .filter(file => holdsAstryxBlock(read(file) ?? ''))
    .map(shown);
  // The project skills folders, where agents read project skills; one linked
  // out of the project (such as `.claude` linked to `~/.claude`) holds the
  // computer's skills, not the project's, so it is not read.
  const projectFolders = (atHome ? [] : PROJECT_SKILL_FOLDERS).filter(folder =>
    resolvesInside(
      path.join(root, folder, PROJECT_SKILL_NAME, 'SKILL.md'),
      root,
    ),
  );
  // The project skill copies in those folders.
  const skillsFolderFiles = projectFolders
    .map(folder => path.join(root, folder, PROJECT_SKILL_NAME, 'SKILL.md'))
    .filter(file => read(file) != null)
    .map(shown);
  // Every project skill copy that is there: the project skills folders and
  // the folder places saved in the project.
  const skillFiles = [
    ...new Set([
      ...projectFolders.map(folder =>
        path.join(root, folder, PROJECT_SKILL_NAME, 'SKILL.md'),
      ),
      ...inside
        .filter(place => place.kind === 'folder')
        .flatMap(place => placeSkillFiles(place, root)),
    ]),
  ]
    .filter(file => read(file) != null)
    .map(shown);
  const plainNamed = projectFolders
    .map(folder => path.join(root, folder, COMPUTER_SKILL_NAME))
    .filter(dir => fs.existsSync(path.join(dir, 'SKILL.md')))
    .map(shown);
  return {
    places: atHome ? ['agents-md'] : places.map(savedName),
    files,
    renderError,
    linkedOut,
    skillProblems,
    leftovers,
    blockFiles,
    skillFiles,
    skillsFolderFiles,
    plainNamed,
    computerSkill: fs.existsSync(computerSkillFile()),
  };
}
