// Copyright (c) Meta Platforms, Inc. and affiliates.

// `astryx-react-native create <name> [--template …]`: a new app folder from a template (platform/shell/templates/create/
// common plus the template's folder), its dependencies installed, its ios/ and android/ shells written by `shell`. The
// core templates (starter, tabs, artifacts-lite) and the showcase templates (the doc app's showcase apps, listed in
// the generated create-showcase.json) all ship in this package, so `create --template <name>` needs no other package
// and no network for the template (resolveTemplate). Template files are plain text with `{{placeholder}}` substitutions (PLACEHOLDERS
// below); a file stored under another name (RENAMES: `_package.json`, `_gitignore`, which npm or a nested package.json
// would otherwise claim inside this package) is written under its real one. The verb reads and writes the machine
// through `io` (../io.js): the working directory, the output and the tools it runs (the install, `shell`).
'use strict';

const fs = require('fs');
const path = require('path');

const {UsageError} = require('../io');
const semver = require('../semver');
const {PACKAGE_MANAGERS, DEFAULT_PACKAGE_MANAGER, commandsFor} = require('../packageManager');

const PACKAGE = require('../../src/platform-packages.json').core;
const PACKAGE_ROOT = path.resolve(__dirname, '../../..');
const TEMPLATES_DIR = path.join(PACKAGE_ROOT, 'platform', 'shell', 'templates', 'create');
/** The showcase templates' index (generated with them; scripts/generate-create-templates.mjs): their names. */
const SHOWCASE_INDEX = path.join(PACKAGE_ROOT, 'platform', 'shell', 'templates', 'create-showcase.json');
const COMMON = 'common';
const DEFAULT_TEMPLATE = 'starter';

// Nothing below reads a template at load time: the dispatcher loads every verb for `--help`, and a pack without a
// template folder must still answer it. Each value is read on first use.
const once = read => {
  let value;
  let done = false;
  return () => (done ? value : ((value = read()), (done = true), value));
};
/** versions.json: the toolchain versions every created app depends on (ships with the core templates). */
const versions = once(() => require(path.join(TEMPLATES_DIR, 'versions.json')));
/** The showcase template names from the index (none when the index is absent: an older pack). */
const showcaseTemplates = once(() => (fs.existsSync(SHOWCASE_INDEX) ? JSON.parse(fs.readFileSync(SHOWCASE_INDEX, 'utf8')).templates : []));
/** Every template name create accepts, the default first: the folders beside common/ in this package, plus the index. */
const templates = once(() => {
  const local = fs.existsSync(TEMPLATES_DIR) ? fs.readdirSync(TEMPLATES_DIR, {withFileTypes: true}).filter(entry => entry.isDirectory() && entry.name !== COMMON).map(entry => entry.name) : [];
  return [...new Set([...local, ...showcaseTemplates()])].sort((a, b) => (a === DEFAULT_TEMPLATE ? -1 : b === DEFAULT_TEMPLATE ? 1 : a < b ? -1 : 1));
});
/**
 * Template files that cannot be stored under their written path inside this package, stored path → written path: npm
 * drops .gitignore from a tarball (and .watchmanconfig, the Watchman root marker Metro needs, is kept beside it), a nested package.json is a package, a `.bundle/` folder is a dotfolder npm's
 * ignores can swallow (Bundler's config: gems under the app's vendor/bundle, never the machine's global gem dir), and a
 * `__tests__/*.test.tsx` would be a test of this package (the release keeps tests out of the tarball), so the app's Jest
 * smoke test is stored as plain text.
 */
const RENAMES = {'_package.json': 'package.json', '_gitignore': '.gitignore', '_watchmanconfig': '.watchmanconfig', '_bundle/config': '.bundle/config', 'tests/App.test.tsx.txt': '__tests__/App.test.tsx'};
/** The release tarball's base name (`npm pack`: the scope without @, a dash, the name). */
const TARBALL_BASE = `${PACKAGE.replace(/^@/, '').replace('/', '-')}-`;
/**
 * The tuned iOS Hermes engine package (the -O3 + ThinLTO build of React Native's own Hermes tag; packages/hermes-engine-ios
 * in the source repository): an optional dependency of every created app, pinned to versions.json's `hermesEngineIos`,
 * so the Podfile helper gives the app's Release builds the tuned engine. Written in the same form as this package's
 * dependency (hermesEngineSpec); none when there is no such form (a plain version: the public registry does not carry
 * it). Optional: an install that cannot fetch it still succeeds, and Release then keeps React Native's stock engine.
 */
const HERMES_ENGINE_PACKAGE = '@astryxdesign/hermes-engine-ios';
const HERMES_ENGINE_TARBALL_BASE = `${HERMES_ENGINE_PACKAGE.replace(/^@/, '').replace('/', '-')}-`;
/** The folder name as given: a package name's characters (npm lower-cases it) starting with a letter. */
const NAME = /^[A-Za-z][A-Za-z0-9._-]*$/;
/** A display name goes into JSX text, a string literal and a plist: plain words. */
const DISPLAY_NAME = /^[A-Za-z0-9][A-Za-z0-9 ._-]*$/;
/** Template files copied byte for byte (never rendered). */
const BINARY = /\.(png|jpg|jpeg|ttf|otf)$/i;
/**
 * `{{name}}` in a template file, with the `=` before it, if any (`style={{width}}`). Spaces inside the braces are allowed
 * (`{{ name }}`): a formatter with bracket spacing writes a placeholder in JSX text that way, and the name is still read
 * (and a misspelt one still fails).
 */
const PLACEHOLDER = /(=\s*)?\{\{[ \t]*([A-Za-z]+)[ \t]*\}\}/g;
/** Script files, where `={{width}}` is a JSX attribute holding an object shorthand: code, never a placeholder. */
const SCRIPT = /\.(?:[cm]?js|jsx|ts|tsx)$/;
/** What a template may ask for, with where each value comes from. */
const PLACEHOLDERS = ['name', 'displayName', 'shellName', 'appId', 'packageSpec', 'packageVersion', 'react', 'reactNative', 'pm', 'pmInstall', 'pmRun', 'pmExec'];

/** `a, b or c`. */
const list = items => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} or ${items[items.length - 1]}`);

const usage = once(() => {
  const TEMPLATES = templates();
  const SHOWCASE_TEMPLATES = showcaseTemplates();
  return `Usage: create <name> [--template ${TEMPLATES.join('|')}] [--package-manager ${PACKAGE_MANAGERS.join('|')}] [--display-name <words>]
              [--package <spec>] [--no-install] [--no-shell] [--dir <parent>]

  create <name>     a new app in ./<name> from the template, then installs its dependencies and runs \`shell\` in it
                    (ios/ and android/ exist afterwards; they are generated, not committed). Refuses a folder that is
                    not empty. Needs Node 22.13 or newer. The app's bundle identifier and application id start as
                    com.example.<name>: set yours in package.json (astryx.shell.ios / .android) before a store build.
  --template        ${list(TEMPLATES)} (default ${DEFAULT_TEMPLATE}): starter is a two-screen native stack,
                    artifacts-lite tabs inside a stack opening Markdown, tabs two drawn tabs and no stack (starter and tabs
                    run on iOS and Android); the doc app's showcase apps, on the package's public API:
                    ${SHOWCASE_TEMPLATES.join(', ')}
  --package-manager npm (default), pnpm or yarn — the install, and the commands the app's README names (each one runs
                    in the release tests). pnpm: create writes pnpm-workspace.yaml with minimumReleaseAgeExclude for
                    this package's scopes only (pnpm 11 otherwise holds back versions published in the last day, a
                    release candidate among them), and an .npmrc \`registry=\` line when npm ran create with a registry
                    other than the public one (pnpm reads the registry from .npmrc, not npm_config_registry); then
                    \`pnpm install\` and \`shell\`, as with npm. yarn: classic, or Berry with the
                    node_modules linker (create writes .yarnrc.yml: React Native does not run under Plug'n'Play)
  --display-name    the name on the home screen (default: the words of <name>, capitalised)
  --package         what package.json depends on for ${PACKAGE}: a version or a tarball path, read from where you
                    run this and written relative to the new app (default: the tarball \`npx --package\` ran this
                    from, else a ${TARBALL_BASE}<version>.tgz release tarball beside the new folder, else this
                    version — a prerelease with no tarball stops here: it is not on the registry). The app also gets
                    the tuned iOS Hermes engine (@astryxdesign/hermes-engine-ios) as an optional dependency in the same
                    form (the registry alias's scope, or its tarball beside this package's); astryx.ios.hermes "stock"
                    in package.json opts Release out of it
  --no-install      write the files only (implies --no-shell: the generator needs the installed dependencies)
  --no-shell        install, but do not write ios/ and android/ (run \`shell\` in the app later)
  --dir             the parent folder (default: the working directory)
`;
});

/** The verb's own failure (exit 1 under the dispatcher, which prefixes `create:`). */
function fail(message) {
  throw new Error(message);
}

/** The options from the arguments after the verb; a wrong flag is a UsageError (exit 2 with the usage). `cwd` (io.cwd()) resolves --dir. */
function parseCreate(argv, cwd) {
  if (typeof cwd !== 'string') throw new Error('parseCreate needs the working directory (io.cwd())');
  const options = {name: null, template: DEFAULT_TEMPLATE, packageManager: DEFAULT_PACKAGE_MANAGER, displayName: null, packageSpec: null, install: true, shell: true, dir: cwd, help: false};
  const args = [...argv];
  if (args[0] === 'create') args.shift();
  while (args.length) {
    const arg = args.shift();
    const value = () => {
      if (!args.length || args[0].startsWith('--')) throw new UsageError(`${arg} needs a value`);
      return args.shift();
    };
    if (arg === '--template') {
      options.template = value();
      if (!templates().includes(options.template)) throw new UsageError(`--template ${options.template}: ${list(templates())}`);
    } else if (arg === '--package-manager') {
      options.packageManager = value();
      if (!PACKAGE_MANAGERS.includes(options.packageManager)) throw new UsageError(`--package-manager ${options.packageManager}: ${list(PACKAGE_MANAGERS)}`);
    } else if (arg === '--display-name') options.displayName = value();
    else if (arg === '--package') options.packageSpec = value();
    else if (arg === '--no-install') options.install = false;
    else if (arg === '--no-shell') options.shell = false;
    else if (arg === '--dir') options.dir = path.resolve(cwd, value());
    else if (arg === '--help' || arg === '-h') options.help = true;
    else if (arg.startsWith('--')) throw new UsageError(`unknown argument ${arg}`);
    else if (options.name === null) options.name = arg;
    else throw new UsageError(`one name only (${options.name}, ${arg})`);
  }
  if (!options.install) options.shell = false;
  return options;
}

/** `my-app`, `my_app.v2`, `MyApp` → the words. */
function words(name) {
  return name.split(/[^A-Za-z0-9]+/).filter(Boolean).flatMap(word => word.replace(/([a-z0-9])([A-Z])/g, '$1 $2').split(' '));
}

/** The names derived from the folder name: the Xcode/Gradle project (PascalCase), the ids (lower-case) and the display name. */
function derive(name, displayName) {
  if (!NAME.test(name)) fail(`"${name}" is not a folder name the generator can use: letters, digits, ".", "_" and "-", starting with a letter`);
  const parts = words(name);
  const shellName = parts.map(word => word[0].toUpperCase() + word.slice(1)).join('');
  if (!/^[A-Za-z][A-Za-z0-9]*$/.test(shellName)) fail(`"${name}" gives no project name (letters and digits, starting with a letter)`);
  const display = displayName ?? parts.map(word => word[0].toUpperCase() + word.slice(1)).join(' ');
  if (!DISPLAY_NAME.test(display)) fail(`display name "${display}" must be plain words (letters, digits, spaces, ".", "_", "-")`);
  const id = parts.join('').toLowerCase();
  return {name: name.toLowerCase(), shellName, displayName: display, appId: `com.example.${id}`};
}

/**
 * The tarball `npx --package <spec>` ran this verb from, when it did: npm puts the spec in `npm_config_package` verbatim
 * (`./rc9.tgz`, `../dist/x.tgz`, `/abs/x.tgz`, `file:…`; a registry spec is not a path and yields null). The file is
 * the one to depend on whatever its name — a renamed tarball has no version in its name to find.
 */
function npxPackageTarball(env, cwd) {
  const spec = env?.npm_config_package;
  if (!spec || typeof spec !== 'string') return null;
  const file = spec.startsWith('file:') ? spec.slice('file:'.length) : spec;
  if (!spec.startsWith('file:') && /^[a-z][a-z0-9+.-]*:/i.test(spec) && !/^[A-Za-z]:[\\/]/.test(spec)) return null;
  if (!/\.(?:tgz|tar\.gz)$/i.test(file) && !/^(?:\.{1,2}[\\/]|[\\/]|[A-Za-z]:[\\/])/.test(file)) return null;
  const absolute = path.resolve(cwd, file);
  return fs.existsSync(absolute) ? absolute : null;
}

/**
 * Whether `npx --package <spec>` fetched this package from a registry (`@astryxdesign/react-native@next`, `…@0.1.0-rc.9`,
 * a bare name): the version the verb runs as is then on the registry an app installs from — npm has just resolved it —
 * so the app may depend on it by exact version. A path or URL spec is not a registry fetch.
 */
function npxRegistrySpec(env, ownName = PACKAGE) {
  const spec = env?.npm_config_package;
  if (!spec || typeof spec !== 'string') return false;
  if (spec.startsWith('file:') || /^(?:\.{1,2}[\\/]|[\\/]|[A-Za-z]:[\\/])/.test(spec) || /\.(?:tgz|tar\.gz)$/i.test(spec)) return false;
  if (/^(?:https?|git(?:\+[a-z]+)?|ssh|github):/i.test(spec)) return false;
  return [PACKAGE, ownName].some(name => spec === name || spec.startsWith(`${name}@`)) || spec.startsWith('npm:');
}

/**
 * The dist-tag the npx registry spec named (`<name>@next` → `next`), or null for a version, a range or no tag: an app
 * created from a tag keeps following it (`npm:<name>@next`) only where the written spec is an alias anyway; under the
 * public name a tag would be a moving target, so the exact version is written there.
 */
function npxDistTag(env, ownName = PACKAGE) {
  const spec = env?.npm_config_package;
  if (!spec || typeof spec !== 'string') return null;
  const bare = spec.startsWith('npm:') ? spec.slice('npm:'.length) : spec;
  for (const name of [PACKAGE, ownName]) {
    if (!bare.startsWith(`${name}@`)) continue;
    const tag = bare.slice(name.length + 1);
    return tag && !semver.parse(tag) && !semver.validRange?.(tag) && /^[A-Za-z][\w.-]*$/.test(tag) ? tag : null;
  }
  return null;
}

/**
 * How the new app names this package in its dependencies when the spec is a registry version. The package running
 * `create` may be published under another name than the public import name (a company registry's own scope; the
 * import name stays `@astryxdesign/react-native`): then the dependency is the npm alias
 * `npm:<own name>@<version>` — the bare version under the public name would 404 there. Under the public name, the version.
 */
function registryDependencySpec(own, env = process.env) {
  if (own.name === PACKAGE) return own.version;
  const tag = npxDistTag(env, own.name);
  return `npm:${own.name}@${tag ?? own.version}`;
}

/**
 * This package as installed: its published name and version, and the registry its publishConfig names (a registry pack
 * may carry another name than the import name, and says which registry serves it).
 */
function ownPackage() {
  const {name, version, publishConfig} = require(path.join(PACKAGE_ROOT, 'package.json'));
  return {name, version, registry: typeof publishConfig?.registry === 'string' ? publishConfig.registry : null};
}

/**
 * The package spec written for this package when `--package` is not given, in order: the tarball `npx --package` ran
 * this from (any file name); a `${TARBALL_BASE}<version>.tgz` release tarball beside the new folder (this version's,
 * else the newest); this exact version when `npx --package` fetched the package from a registry (it is there); else a
 * published version — only for a release: a prerelease (`0.1.0-rc.9`) run from a local install is not known to be on
 * the registry a consumer installs from, so with no tarball found the verb stops before writing and asks for
 * `--package ./file.tgz`.
 */
function defaultPackageSpec(parent, {env = process.env, cwd = parent, appDir = null, own = ownPackage()} = {}) {
  const {version} = own;
  const fromNpx = npxPackageTarball(env, cwd);
  if (fromNpx) return resolvePackageSpec(fromNpx, cwd, appDir ?? path.join(parent, 'app'));
  const tarballs = fs.existsSync(parent) ? fs.readdirSync(parent).filter(file => file.startsWith(TARBALL_BASE) && file.endsWith('.tgz')) : [];
  const exact = tarballs.find(file => file === `${TARBALL_BASE}${version}.tgz`);
  // Several tarballs and none of this version: the newest by version (not by name: rc.10 is newer than rc.2).
  const versioned = tarballs.filter(file => semver.parse(tarballVersion(file)));
  const tarball = exact ?? [...versioned].sort((a, b) => semver.compare(tarballVersion(a), tarballVersion(b)))[versioned.length - 1];
  if (tarball) return `file:../${tarball}`;
  // Fetched by npx from a registry: this exact version is there (the `next` tag path of a release candidate); under
  // another published name, as the npm alias (registryDependencySpec).
  if (npxRegistrySpec(env, own.name)) return registryDependencySpec(own, env);
  if (semver.parse(version)?.prerelease.length) {
    fail(`${own.name} ${version} is a prerelease, which may not be on the registry an app installs from, and no release tarball (${TARBALL_BASE}<version>.tgz) is beside the new folder: pass --package ./<file>.tgz (the tarball you have) or --package ${own.name === PACKAGE ? version : `'npm:${own.name}@${version}'`} if it is published, or run this through \`npx --package <spec> astryx-react-native create …\` (a tarball path or the registry spec) so the app depends on what you ran`);
  }
  return registryDependencySpec(own, env);
}

function tarballVersion(file) {
  return file.slice(TARBALL_BASE.length, -'.tgz'.length);
}

/** The README's and the next-step lines' commands for the app's manager (../packageManager.js). */
function commands(packageManager) {
  const pm = commandsFor(packageManager);
  return {pm: pm.name, pmInstall: pm.install, pmRun: pm.run, pmExec: pm.exec};
}

/**
 * Files a manager needs beside package.json, written path → text: Yarn Berry installs Plug'n'Play by default, which
 * React Native does not run under (its CLI sets the same linker); Yarn classic ignores the file. pnpm's files depend on
 * the app (managerFiles).
 */
const MANAGER_FILES = {
  yarn: {'.yarnrc.yml': "# React Native needs a node_modules folder: Yarn 2+ would otherwise install Plug'n'Play (Yarn 1 ignores this file).\nnodeLinker: node-modules\n"},
};

/** The registry npm uses when none is configured: no `registry=` line is needed for it. */
const PUBLIC_REGISTRY = 'https://registry.npmjs.org/';

/** `@scope/name` → `@scope`; null for an unscoped name. */
const scopeOf = name => (typeof name === 'string' && /^@[^/]+\//.test(name) ? name.slice(0, name.indexOf('/')) : null);

/**
 * The package scopes pnpm 11's minimumReleaseAge must not hold back: this package's public scope and, when the running pack is published under another scope (a company registry's own name), that one —
 * a release candidate is installed the day it is published. Every other package keeps pnpm's default age gate.
 */
function releaseAgeExcludes(own) {
  return [...new Set([scopeOf(PACKAGE), scopeOf(own?.name)].filter(Boolean))].map(scope => `${scope}/*`);
}

/**
 * The registry `npm` ran `create` with (`npx --registry <url>`, `npm_config_registry`), when it is not the public one:
 * pnpm 11 reads the registry from .npmrc or `--registry`, never from npm_config_registry, so a pnpm app gets the line in
 * its .npmrc and installs from the same place with no flag (now, and every `pnpm install` after).
 */
function inheritedRegistry(env) {
  const value = env?.npm_config_registry;
  if (typeof value !== 'string' || !/^https?:\/\/\S+$/i.test(value.trim())) return null;
  const url = value.trim().replace(/\/*$/, '/');
  return url.toLowerCase() === PUBLIC_REGISTRY ? null : url;
}

/** The manager's files for this app, written path → text (MANAGER_FILES plus pnpm's pnpm-workspace.yaml). */
function managerFiles(pm, own) {
  if (pm !== 'pnpm') return MANAGER_FILES[pm] ?? {};
  const excludes = releaseAgeExcludes(own);
  return {
    'pnpm-workspace.yaml': `# pnpm 11 holds back versions published in the last day (minimumReleaseAge); these scopes ship release candidates\n# installed the day they are published. Every other package keeps the default.\nminimumReleaseAgeExclude:\n${excludes.map(pattern => `  - '${pattern}'`).join('\n')}\n`,
  };
}

/** `existing` .npmrc text with a top-level `registry=<url>` unless it already names one. */
function mergeRegistry(existing, registry) {
  if (/^\s*registry\s*=/m.test(existing)) return existing;
  const body = existing.replace(/\n*$/, '');
  return `# The registry npm ran create with (pnpm reads it from here, not from npm_config_registry).\nregistry=${registry}\n${body ? `${body}\n` : ''}`;
}

/**
 * A `--package` value as the new app's package.json should carry it. A tarball or folder path (`./x.tgz`, `../x.tgz`,
 * `/abs/x.tgz`, `file:…`) is what the person typed relative to THEIR working directory; written verbatim it would be
 * read relative to the new app's folder (`npm install` ENOENT, two levels off). It becomes a `file:` spec relative to
 * the app folder, like the default `file:../<tarball>`, so the app and its tarball move together. A version, range,
 * tag or registry spec is written as given.
 */
function resolvePackageSpec(spec, cwd, appDir) {
  if (spec === null || spec === undefined) return spec;
  const file = spec.startsWith('file:') ? spec.slice('file:'.length) : spec;
  // A URL (https:, git+ssh:, npm:) is never a local path, whatever it ends with.
  if (!spec.startsWith('file:') && /^[a-z][a-z0-9+.-]*:/i.test(spec) && !/^[A-Za-z]:[\\/]/.test(spec)) return spec;
  const isPath = spec.startsWith('file:') || /^(?:\.{1,2}[\\/]|[\\/]|[A-Za-z]:[\\/])/.test(file) || /\.(?:tgz|tar\.gz)$/i.test(file);
  if (!isPath) return spec;
  const absolute = path.resolve(cwd, file);
  let relative = path.relative(appDir, absolute).split(path.sep).join('/');
  if (!relative.startsWith('.')) relative = `./${relative}`;
  return `file:${relative}`;
}

/**
 * The created app's dependency spec for the tuned Hermes engine package, matching how it depends on this package:
 * a registry alias (`npm:@scope/astryx-react-native@…`, a company registry's published name) → the engine's alias in the
 * same scope (`npm:@scope/astryx-hermes-engine-ios@<pin>`; the app's .npmrc already routes that scope); a release tarball
 * (`file:…/astryxdesign-react-native-<v>.tgz`) → the engine's tarball beside it when there is one; anything else → null
 * (no dependency written). `appDir`: the new app's folder (file: specs are relative to it).
 */
function hermesEngineSpec(packageSpec, appDir, pins = versions()) {
  const pin = pins.hermesEngineIos;
  if (typeof pin !== 'string' || !pin || typeof packageSpec !== 'string') return null;
  const alias = /^npm:(@[^/@]+)\/astryx-react-native@/.exec(packageSpec);
  if (alias) return `npm:${alias[1]}/astryx-hermes-engine-ios@${pin}`;
  const file = /^file:(.+\.(?:tgz|tar\.gz))$/i.exec(packageSpec);
  if (file && appDir) {
    const tarball = path.join(path.dirname(path.resolve(appDir, file[1])), `${HERMES_ENGINE_TARBALL_BASE}${pin}.tgz`);
    if (fs.existsSync(tarball)) {
      let relative = path.relative(appDir, tarball).split(path.sep).join('/');
      if (!relative.startsWith('.')) relative = `./${relative}`;
      return `file:${relative}`;
    }
  }
  return null;
}

/** The placeholder values for one app. `cwd`: where `--package` paths are read from (the person's working directory). */
function values({name, displayName = null, packageManager = DEFAULT_PACKAGE_MANAGER, packageSpec = null, parent, cwd = null, env = process.env, own = ownPackage()}) {
  if (typeof parent !== 'string') throw new Error('values needs the parent folder');
  const derived = derive(name, displayName);
  const appDir = path.join(parent, derived.name);
  const spec = packageSpec === null ? defaultPackageSpec(parent, {env, cwd: cwd ?? parent, appDir, own}) : resolvePackageSpec(packageSpec, cwd ?? parent, appDir);
  return {
    ...derived,
    packageSpec: spec,
    hermesEngineSpec: hermesEngineSpec(spec, appDir),
    own,
    packageVersion: require(path.join(PACKAGE_ROOT, 'package.json')).version,
    react: versions().react,
    reactNative: versions().reactNative,
    registry: inheritedRegistry(env),
    ...commands(packageManager),
  };
}

/**
 * Every file of a template, common first, keyed by the written path (RENAMES applied): the source file for each.
 * `dir`: the template's own folder (resolveTemplate's; default: this package's templates/create/<template>, where every
 * template ships). common/ is always this package's.
 */
function templateFiles(template, dir = null) {
  if (!templates().includes(template)) fail(`no template "${template}" (${templates().join(', ')})`);
  const own = dir ?? path.join(TEMPLATES_DIR, template);
  if (!fs.existsSync(own)) fail(missingTemplate(template));
  const out = new Map();
  for (const root of [path.join(TEMPLATES_DIR, COMMON), own]) {
    const walk = (dir, prefix) => {
      for (const entry of fs.readdirSync(dir, {withFileTypes: true}).sort((a, b) => (a.name < b.name ? -1 : 1))) {
        if (entry.name === '.DS_Store') continue;
        const stored = prefix ? `${prefix}/${entry.name}` : entry.name;
        if (entry.isDirectory()) walk(path.join(dir, entry.name), stored);
        else out.set(RENAMES[stored] ?? stored, path.join(dir, entry.name));
      }
    };
    walk(root, '');
  }
  return out;
}

/**
 * The placeholders `render` reads in the text of the template file `where`: `{key, index, length}` for each `{{key}}`
 * (or `{{ key }}`). In a script file a `{{word}}` right after `=` (`source={{uri}}` or `source={{ uri }}`, a JSX
 * attribute holding an object shorthand) is code, whatever the word; anywhere else `{{word}}` is a placeholder, so a
 * misspelt one is still caught. Formatted code never has `{{word}}` elsewhere: an object as a JSX child, a block in a
 * block on one line or a type `{{word}}` is not code a formatter prints.
 */
function placeholdersIn(text, where) {
  const script = SCRIPT.test(where);
  const out = [];
  for (const match of text.matchAll(PLACEHOLDER)) {
    if (script && match[1] !== undefined) continue;
    const prefix = match[1]?.length ?? 0;
    out.push({key: match[2], index: match.index + prefix, length: match[0].length - prefix});
  }
  return out;
}

/** A template file's text with every placeholder replaced; an unknown placeholder fails. */
function render(text, vars, where) {
  let out = '';
  let at = 0;
  for (const {key, index, length} of placeholdersIn(text, where)) {
    if (!PLACEHOLDERS.includes(key) || vars[key] === undefined) fail(`${where} asks for {{${key}}}, which the generator does not provide (${PLACEHOLDERS.join(', ')})`);
    out += text.slice(at, index) + vars[key];
    at = index + length;
  }
  return out + text.slice(at);
}

/**
 * The rendered files of a template: `Map<relative, string>`. package.json is the template's with `devDependencies`
 * filled from versions.json (the template stays valid JSON; one list of toolchain versions for every template).
 */
function generateApp(template, vars, dir = null) {
  const out = new Map();
  for (const [relative, source] of templateFiles(template, dir)) {
    // Binary assets (the default icons under shell/) are copied as they are; text is rendered.
    if (BINARY.test(relative)) {
      out.set(relative, fs.readFileSync(source));
      continue;
    }
    let text = render(fs.readFileSync(source, 'utf8'), vars, `${template}/${relative}`);
    if (relative === 'package.json') {
      const json = JSON.parse(text);
      json.devDependencies = {...json.devDependencies, ...versions().devDependencies};
      // The tuned iOS Hermes engine (HERMES_ENGINE_PACKAGE), optional: Release builds use it when it is installed.
      if (vars.hermesEngineSpec) json.optionalDependencies = {...json.optionalDependencies, [HERMES_ENGINE_PACKAGE]: vars.hermesEngineSpec};
      text = `${JSON.stringify(json, null, 2)}\n`;
    }
    out.set(relative, text);
  }
  // A dependency written as a registry alias (`npm:@scope/name@…`) to this package's own published name: the app's
  // .npmrc routes that scope to the registry this package's publishConfig names, so `npm install` / `npm ci` in the app
  // never asks the public registry for it. Not for a file: tarball or the public name (nothing to route). Merged with a
  // template .npmrc when one exists; skipped when it already says so.
  const npmrc = npmrcLine(vars.packageSpec, vars.own);
  if (npmrc) out.set('.npmrc', mergeNpmrc(out.get('.npmrc') ?? '', npmrc));
  const registry = vars.pm === 'pnpm' ? vars.registry : null;
  if (registry) out.set('.npmrc', mergeRegistry(out.get('.npmrc') ?? '', registry));
  for (const [relative, text] of Object.entries(managerFiles(vars.pm, vars.own))) out.set(relative, text);
  return out;
}

/**
 * The `.npmrc` line a registry-alias dependency needs (`@scope:registry=<url>`), or null when the spec routes nowhere:
 * the alias must name this package's own scoped name and this package's publishConfig must name a registry (the pack
 * says where it lives; another scope is the person's own registry setup).
 */
function npmrcLine(packageSpec, own) {
  const match = /^npm:((@[^/@]+)\/[^@]+)/.exec(packageSpec ?? '');
  if (!match || !own?.registry || !own.name?.startsWith(`${match[2]}/`) || match[1] !== own.name) return null;
  return {scope: match[2], registry: own.registry};
}

/** `existing` .npmrc text with `@scope:registry=<url>` added unless that scope is already routed to that host. */
function mergeNpmrc(existing, {scope, registry}) {
  const lines = existing.split(/\r?\n/);
  const sameHost = url => url.replace(/\/+$/, '').toLowerCase() === registry.replace(/\/+$/, '').toLowerCase();
  const already = lines.some(line => {
    const m = new RegExp(`^\\s*${scope.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}:registry\\s*=\\s*(\\S+)`).exec(line);
    return m && sameHost(m[1]);
  });
  if (already) return existing;
  const kept = lines.filter(line => !new RegExp(`^\\s*${scope.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}:registry\\s*=`).test(line));
  const body = kept.join('\n').replace(/\n*$/, '');
  return `${body ? `${body}\n` : ''}# ${scope} packages come from the registry that publishes this one (the dependency on it is an alias there).\n${scope}:registry=${registry}\n`;
}

/**
 * The error for a template this package names but does not carry: a pack made before the showcase templates came back
 * into the package (0.0.1-rc.43 to rc.46 shipped them as @astryxdesign/react-native-templates, which create no longer
 * reads), or a damaged install.
 */
function missingTemplate(template) {
  return `template "${template}" is missing from this package (${path.join(TEMPLATES_DIR, template)}); every template ships in ${PACKAGE} itself, ` +
    `so reinstall it, or run create from a release that carries the template (npx --package ${PACKAGE}@<version> astryx-react-native create …)`;
}

/**
 * The folder a template is read from: this package's templates/create/<template> (core and showcase templates alike).
 * Returns {dir, source: 'package', from, cleanup: null} (the shape callers have used since templates came from
 * elsewhere). `localDir`: where to look (tests point it at another folder).
 */
function resolveTemplate(template, {localDir = TEMPLATES_DIR} = {}) {
  if (!templates().includes(template)) fail(`no template "${template}" (${templates().join(', ')})`);
  const local = path.join(localDir, template);
  if (!fs.existsSync(local)) fail(missingTemplate(template));
  return {dir: local, source: 'package', from: PACKAGE_ROOT, cleanup: null};
}

function runTool(io, command, args, cwd) {
  const result = io.spawnSync(command, args, {cwd, stdio: 'inherit', shell: io.platform === 'win32'});
  if (result.error) fail(`${command} could not run (${result.error.message})`);
  if (result.status !== 0) fail(`${command} ${args.join(' ')} exited with ${result.status}`);
}

/** Creates the app against `io`: `{dir, files, installed, shell}`. */
async function create(options, io) {
  const write = text => io.stdout.write(text);
  if (!options.name) throw new UsageError('a name is needed');
  const parent = options.dir ?? io.cwd();
  const derived = derive(options.name, options.displayName);
  const dir = path.join(parent, options.name);
  if (fs.existsSync(dir) && fs.readdirSync(dir).filter(name => name !== '.DS_Store').length) fail(`${dir} exists and is not empty; choose another name or an empty folder`);
  const vars = values({name: options.name, displayName: options.displayName, packageManager: options.packageManager, packageSpec: options.packageSpec, parent, cwd: io.cwd(), env: io.env});
  const files = generateApp(options.template, vars, resolveTemplate(options.template).dir);
  for (const [relative, content] of files) {
    const full = path.join(dir, relative);
    fs.mkdirSync(path.dirname(full), {recursive: true});
    fs.writeFileSync(full, content);
  }
  write(`create: ${path.relative(io.cwd(), dir) || '.'}/ written (${files.size} files, template ${options.template}, ${derived.shellName} / ${derived.displayName}; ${PACKAGE} ${vars.packageSpec})\n`);
  const result = {dir, files: [...files.keys()], installed: false, shell: false};
  if (!options.install) {
    write(`create: next: ${vars.pmInstall} && ${vars.pmExec} astryx-react-native shell (in ${options.name}/)\n`);
    return result;
  }
  write(`create: ${vars.pmInstall} in ${options.name}/\n`);
  runTool(io, options.packageManager, ['install'], dir);
  result.installed = true;
  if (!options.shell) {
    write(`create: next: ${vars.pmExec} astryx-react-native shell (in ${options.name}/)\n`);
    return result;
  }
  // The installed package's own `shell` (the version the app depends on), run in this process against the same io: its
  // dispatcher when it has one, the older shell entry point otherwise, this package's dispatcher as the last resort.
  const installed = path.join(dir, 'node_modules', PACKAGE, 'platform');
  const entry = [path.join(installed, 'cli', 'index.js'), path.join(installed, 'shell', 'cli.js')].find(file => fs.existsSync(file)) ?? path.join(__dirname, '..', 'index.js');
  const code = await require(entry).main(['shell', '--app', dir], io);
  if (code !== 0) fail(`shell exited with ${code} in ${options.name}/`);
  result.shell = true;
  write(`create: done. cd ${options.name} && ${vars.pmExec} astryx-react-native run ios\n`);
  return result;
}

/** The verb: the arguments after `create` (the dispatcher has answered --help). */
async function run(argv, io) {
  const options = parseCreate(argv, io.cwd());
  if (options.help) {
    io.stdout.write(usage());
    return 0;
  }
  await create(options, io);
  return 0;
}

module.exports = {
  name: 'create',
  summary: 'a new app in ./<name> from a shipped template, its dependencies installed and its shells written',
  run,
  create, parseCreate, commands, MANAGER_FILES, managerFiles, releaseAgeExcludes, inheritedRegistry, mergeRegistry, PUBLIC_REGISTRY, PACKAGE_MANAGERS, RENAMES, TARBALL_BASE, HERMES_ENGINE_PACKAGE, hermesEngineSpec, generateApp, templateFiles, resolveTemplate, SHOWCASE_INDEX, render, placeholdersIn, values, derive, defaultPackageSpec, npxDistTag, npxPackageTarball, npxRegistrySpec, ownPackage, registryDependencySpec, resolvePackageSpec, npmrcLine, mergeNpmrc, PLACEHOLDERS, DEFAULT_TEMPLATE, TEMPLATES_DIR};
// Read on first use (nothing reads a template folder when the module loads).
Object.defineProperties(module.exports, {
  usage: {enumerable: true, get: usage},
  USAGE: {enumerable: true, get: usage},
  TEMPLATES: {enumerable: true, get: templates},
  SHOWCASE_TEMPLATES: {enumerable: true, get: showcaseTemplates},
  VERSIONS: {enumerable: true, get: versions},
});
