#!/usr/bin/env node
// Copyright (c) Meta Platforms, Inc. and affiliates.

// check:app-imports — every package a created app resolves from its own folder is one the app declares.
//
// npm and yarn hoist every package into the app's node_modules, so an app can reach a package it never declared (a
// dependency of this package, of React Native, of the CLI) and nothing notices; pnpm's node_modules gives the app only
// what its package.json lists. rc.16's generated pre-entry imported `@formatjs/intl-pluralrules/locale-data/en.js`
// (this package's dependency) from the app's `.astryx/entry.js`, and every pnpm app's bundle and build failed
// ("Unable to resolve module"). This check reads what the package writes into an app and what it resolves
// from one, for every `create` template:
//   template      the app's own files (index.js, App.tsx, the Jest test, babel/metro/jest/react-native configs and
//                 tsconfig.json): every import or require, Babel's presets and plugins, Jest's preset and setup files,
//                 tsconfig's `extends` and `types`
//   pre-entry     `.astryx/entry.js` and the font module the shell generator writes (shell.generate on the created app)
//   native        the generated android/ and ios/ files: a `node_modules/<package>` path the build reads (Gradle,
//                 CocoaPods, Xcode), and React Native's Gradle plugin defaults (codegen, the Hermes compiler), which
//                 point into the app's node_modules unless the generated build sets them
//   preview       the `preview bundle` wrapper entry, the Preview Metro configuration (`preview bundle`, `--single-file`,
//                 `preview`'s dev server) and the Watchman-off Metro configuration `run` writes when Watchman does not
//                 answer: all written into the project and resolved from it
// A package passes when the created app declares it (dependencies or devDependencies), when it is this package
// itself (a subpath its `exports` names), or a Node built-in; a dependency of a declared package passes only when the
// text resolves it from that package's folder (`require.resolve('<dep>/…', {paths: [require.resolve('<declared>/
// package.json')]})`: ANCHORED below). Prints one line per finding and `check:app-imports: PASS|FAIL`; exit 1 on FAIL.
//
//   node scripts/check-app-imports.mjs
import fs from 'node:fs';
import path from 'node:path';
import {builtinModules, createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {moduleSpecifiers} from './module-specifiers.mjs';
import {ownedMkdtemp, ownedRemove} from './owned-dir.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const PACKAGE_ROOT = path.resolve(HERE, '..');
const require = createRequire(import.meta.url);
const PACKAGE = JSON.parse(fs.readFileSync(path.join(PACKAGE_ROOT, 'package.json'), 'utf8'));
export const OWN_NAME = '@astryxdesign/react-native';

/**
 * Dependencies of a declared package that generated text may reach only from that package's folder: the request, the
 * package whose folder it is resolved from. Each must appear with `require.resolve('<anchor>/package.json'` in the
 * same text (React Native's Gradle plugin, codegen and Hermes compiler; the CLI plugin and Metro behind
 * `react-native bundle`).
 */
export const ANCHORED = new Map([
  ['@react-native/gradle-plugin', 'react-native'],
  ['@react-native/codegen', 'react-native'],
  ['hermes-compiler', 'react-native'],
  ['@react-native/community-cli-plugin', 'react-native'],
  ['metro', 'react-native'],
]);

/** The package name of a bare specifier (`@scope/name/sub` → `@scope/name`, `name/sub` → `name`), or null for a relative or absolute path. */
export function packageName(specifier) {
  if (typeof specifier !== 'string' || !specifier || specifier.startsWith('.') || specifier.startsWith('/') || /^[A-Za-z]:[\\/]/.test(specifier)) return null;
  const bare = specifier.startsWith('module:') ? specifier.slice('module:'.length) : specifier;
  const parts = bare.split('/');
  return bare.startsWith('@') ? parts.slice(0, 2).join('/') : parts[0];
}

/** Whether `specifier` is this package or one of the subpaths its `exports` names (`*` patterns included). */
export function isOwnSubpath(specifier, exportsField = PACKAGE.exports) {
  if (specifier === OWN_NAME) return true;
  if (!specifier.startsWith(`${OWN_NAME}/`)) return false;
  const sub = `.${specifier.slice(OWN_NAME.length)}`;
  return Object.keys(exportsField ?? {}).some(key => (key.includes('*') ? new RegExp(`^${key.split('*').map(part => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[^]+')}$`).test(sub) : key === sub));
}

const BUILTINS = new Set([...builtinModules, ...builtinModules.map(name => `node:${name}`)]);

/**
 * The verdict for one specifier the app resolves: null when fine, else why not. `declared`: the app's dependency
 * names; `text`: the whole text it came from (for an anchored request).
 */
export function problem(specifier, declared, text = '') {
  if (BUILTINS.has(specifier) || BUILTINS.has(specifier.split('/')[0])) return null;
  const name = packageName(specifier);
  if (name === null) return null;
  if (name === OWN_NAME) return isOwnSubpath(specifier) ? null : `${specifier} is not a subpath ${OWN_NAME}'s exports name`;
  if (declared.has(name)) return null;
  const anchor = ANCHORED.get(name);
  if (anchor && declared.has(anchor) && anchoredRequest(text, anchor)) return null;
  return anchor
    ? `${name} is not declared by the app: resolve it from ${anchor}'s folder (require.resolve('${name}/…', {paths: [require.resolve('${anchor}/package.json')]}))`
    : `${name} is not declared by the app (pnpm gives an app only the packages its package.json lists)`;
}

/** Whether `text` resolves from `anchor`'s folder (`require.resolve('<anchor>/package.json'`), in either quote style and however the call wraps. */
function anchoredRequest(text, anchor) {
  const escaped = anchor.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
  return new RegExp(`\\brequire\\s*\\.\\s*resolve\\s*\\(\\s*(['"])${escaped}\\/package\\.json\\1`).test(text);
}

/** The bare specifiers a JavaScript or TypeScript text imports or requires (with `require.resolve`), with lines. */
export function codeSpecifiers(text) {
  return moduleSpecifiers(text).map(({value, line}) => ({specifier: value, line}));
}

/** The packages a config file names outside import/require: Babel presets and plugins, Jest's preset/setup files, tsconfig's extends and types. */
export function configSpecifiers(file, text) {
  const out = [];
  if (/^babel\.config\.[cm]?js$/.test(path.basename(file))) {
    for (const match of text.matchAll(/['"]((?:module:)?(?:@[\w.-]+\/)?[\w.-]+(?:\/[\w./-]+)?)['"]/g)) {
      if (/(presets|plugins)/.test(text.slice(Math.max(0, match.index - 400), match.index))) out.push({specifier: match[1].replace(/^module:/, ''), line: text.slice(0, match.index).split('\n').length});
    }
  }
  if (/^jest\.config\.[cm]?js$/.test(path.basename(file))) {
    for (const key of ['preset', 'setupFiles', 'setupFilesAfterEnv', 'testEnvironment']) {
      const block = new RegExp(`\\b${key}\\s*:\\s*(\\[[^\\]]*\\]|'[^']*'|"[^"]*")`).exec(text);
      if (!block) continue;
      for (const value of block[1].matchAll(/['"]([^'"]+)['"]/g)) out.push({specifier: value[1], line: text.slice(0, block.index).split('\n').length});
    }
  }
  if (path.basename(file) === 'tsconfig.json') {
    const json = JSON.parse(text);
    if (typeof json.extends === 'string') out.push({specifier: json.extends, line: 1});
    for (const type of json.compilerOptions?.types ?? []) out.push({specifier: type.startsWith('@') ? type : `@types/${type}`, line: 1, alternatives: [type]});
  }
  return out;
}

/** `node_modules/<package>` paths a native build file reads (comment lines left out: `//`, `#`, `*`). */
export function nativePathSpecifiers(text) {
  const out = [];
  text.split('\n').forEach((raw, index) => {
    const line = raw.trim();
    if (line.startsWith('//') || line.startsWith('#') || line.startsWith('*') || line.startsWith('/*')) return;
    for (const match of line.matchAll(/node_modules\/((?:@[\w.-]+\/)?[\w.-]+)/g)) if (match[1] !== '.bin') out.push({specifier: match[1], line: index + 1});
  });
  return out;
}

/** React Native's Gradle plugin reads codegen and the Hermes compiler from the app's node_modules unless the build sets these. */
export const GRADLE_PLUGIN_DEFAULTS = [
  ['codegenDir', '@react-native/codegen'],
  ['hermesCommand', 'hermes-compiler'],
];

/** Findings for the generated app/build.gradle: a plugin default left pointing at an undeclared package. */
export function gradleDefaultProblems(text, declared) {
  const lines = text.split('\n').filter(line => !line.trim().startsWith('//'));
  return GRADLE_PLUGIN_DEFAULTS.filter(([setting, name]) => !declared.has(name) && !lines.some(line => new RegExp(`^\\s*${setting}\\s*=`).test(line))).map(([setting, name]) => ({
    specifier: name,
    why: `react { ${setting} } is not set, so React Native's Gradle plugin reads node_modules/${name} in the app, which the app does not declare`,
  }));
}

/** Every finding for one text: `{file, line, specifier, why}`. `kind`: code, config, native. */
export function textFindings(file, text, declared, kind) {
  const found = [];
  const add = (specifier, line, alternatives = []) => {
    if ([specifier, ...alternatives].some(candidate => problem(candidate, declared, text) === null)) return;
    found.push({file, line, specifier, why: problem(specifier, declared, text)});
  };
  if (kind === 'code' || kind === 'config') for (const {specifier, line} of codeSpecifiers(text)) add(specifier, line);
  if (kind === 'config') for (const {specifier, line, alternatives} of configSpecifiers(file, text)) add(specifier, line, alternatives);
  if (kind === 'native') for (const {specifier, line} of nativePathSpecifiers(text)) add(specifier, line);
  return found;
}

/** The marker in the scratch folder (./owned-dir.mjs): only a folder carrying it is removed. */
const SCRATCH_MARKER = '.astryx-app-imports';

const CODE_FILE = /\.(?:[cm]?js|jsx|tsx?)$/;
const CONFIG_FILE = /^(babel|metro|jest)\.config\.[cm]?js$|^react-native\.config\.js$|^tsconfig\.json$/;
const NATIVE_FILE = /(\.gradle|Podfile|\.pbxproj|\.xcode\.env|\.properties)$/;

/** A stand-in of the plural-rules data package in a scratch app (the generator checks it resolves; the text is what is checked). */
function standInData(appDir) {
  const version = PACKAGE.dependencies['@formatjs/intl-pluralrules'];
  const dir = path.join(appDir, 'node_modules/@formatjs/intl-pluralrules');
  fs.mkdirSync(path.join(dir, 'locale-data'), {recursive: true});
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({name: '@formatjs/intl-pluralrules', version}));
  fs.writeFileSync(path.join(dir, 'locale-data/en.js'), '// stand-in\n');
}

/** Every finding for every template: `{template, file, line, specifier, why}`. */
export async function checkAppImports({templates = null} = {}) {
  const create = require('../platform/cli/verbs/create.js');
  const shell = require('../platform/shell/index.js');
  // The Preview verb is absent from a tree without the Preview code (the open package's export).
  const previewVerb = path.join(HERE, '../platform/cli/verbs/preview.js');
  const preview = fs.existsSync(previewVerb) ? require(previewVerb) : null;
  const run = require('../platform/cli/verbs/run.js');
  const watchman = require('../platform/cli/watchman.js');
  const findings = [];
  const scratch = ownedMkdtemp('astryx-app-imports-', SCRATCH_MARKER, 'check-app-imports.mjs');
  try {
    for (const template of templates ?? create.TEMPLATES) {
      const appDir = path.join(scratch, template);
      const files = create.generateApp(template, create.values({name: 'check-app', packageManager: 'npm', packageSpec: '0.0.0', parent: scratch}));
      const pkg = JSON.parse(files.get('package.json'));
      const declared = new Set([...Object.keys(pkg.dependencies ?? {}), ...Object.keys(pkg.devDependencies ?? {})]);
      const push = (file, list) => findings.push(...list.map(finding => ({template, ...finding, file})));
      for (const [relative, content] of files) {
        if (Buffer.isBuffer(content)) continue;
        const base = path.basename(relative);
        if (CONFIG_FILE.test(base)) push(relative, textFindings(relative, content, declared, 'config'));
        else if (CODE_FILE.test(relative)) push(relative, textFindings(relative, content, declared, 'code'));
      }
      // The shells and the pre-entry, generated for the created app as `shell` writes them.
      for (const [relative, content] of files) {
        // metro.config.js (read above as text) loads @react-native/metro-config, which a scratch app has not installed;
        // without it the generator reads no extra watch folders, which changes nothing this check reads.
        if (relative === 'metro.config.js') continue;
        fs.mkdirSync(path.dirname(path.join(appDir, relative)), {recursive: true});
        fs.writeFileSync(path.join(appDir, relative), content);
      }
      standInData(appDir);
      const generated = await shell.generate(appDir);
      for (const [prefix, map] of [['.astryx', generated.entry], ['android', generated.android], ['ios', generated.ios]]) {
        for (const [relative, {content}] of map ?? new Map()) {
          if (Buffer.isBuffer(content)) continue;
          const file = `${prefix}/${relative}`;
          if (prefix === '.astryx' && CODE_FILE.test(relative)) push(file, textFindings(file, content, declared, 'code'));
          else if (NATIVE_FILE.test(relative)) push(file, textFindings(file, content, declared, 'native'));
          if (file === 'android/app/build.gradle') push(file, gradleDefaultProblems(content, declared).map(finding => ({...finding, line: 1})));
        }
      }
      // What `preview bundle` writes into the project and Metro resolves from there.
      if (preview) {
        push(preview.BUNDLE_ENTRY_FILE, textFindings(preview.BUNDLE_ENTRY_FILE, preview.bundleEntrySource('./index', {singleFile: true}), declared, 'code'));
        push(preview.BUNDLE_CONFIG_FILE, textFindings(preview.BUNDLE_CONFIG_FILE, preview.previewConfigSource(undefined, {inlineAssets: true, useWatchman: false}), declared, 'code'));
        push(preview.DEV_SERVER_CONFIG_FILE, textFindings(preview.DEV_SERVER_CONFIG_FILE, preview.previewConfigSource(undefined, {verb: 'dev server'}), declared, 'code'));
      }
      // The Watchman-off Metro config `run` (and `preview`) write beside the project when Watchman does not answer.
      push(run.METRO_CONFIG_FILE, textFindings(run.METRO_CONFIG_FILE, watchman.watchmanOffConfigSource({verb: 'run', pid: 0}), declared, 'code'));
    }
  } finally {
    ownedRemove(scratch, SCRATCH_MARKER);
  }
  return findings;
}

async function main() {
  const findings = await checkAppImports();
  // One line per package and file (the three templates share most files).
  const seen = new Map();
  for (const finding of findings) {
    const key = `${finding.file}:${finding.line}:${finding.specifier}`;
    if (!seen.has(key)) seen.set(key, {...finding, templates: []});
    seen.get(key).templates.push(finding.template);
  }
  for (const finding of seen.values()) console.error(`check:app-imports: ${finding.file}:${finding.line} (${finding.templates.join(', ')}): ${finding.why}`);
  console.log(`check:app-imports: ${seen.size ? `FAIL (${seen.size} finding${seen.size === 1 ? '' : 's'})` : 'PASS'}`);
  return seen.size ? 1 : 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = await main();
