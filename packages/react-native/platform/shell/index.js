// Copyright (c) Meta Platforms, Inc. and affiliates.

// The shell generator (docs/architecture/app-shell.md): `generate` turns an app's manifest into the files of its ios/ and
// android/ folders and its pre-entry (.astryx/entry.js, entry.js), `write` puts them on disk (and removes what the generator does not know, build output aside), `check`
// compares a generated set with the folders on disk, `saveLock` copies ios/Podfile.lock back to the committed copy.
// `npx astryx-react-native shell` (cli.js) is the command over these.
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const {readManifest, findAppRoot} = require('./manifest');
const {iosFiles} = require('./ios');
const {normalizePbxproj, stableStringify, carryToolManagedSettings, privacyManifestCovers} = require('./format');
const {androidFiles} = require('./android');
const {entryFiles, pluralRulesData, ENTRY_DIR, ENTRY_FILE, GENERATED_FILE, GENERATED_NOTE} = require('./entry');
const {deriveFontRegistry, fontsManifest, launchFontNames} = require('./fonts');
const {deriveIcons} = require('./icon');

const PACKAGE = require('../src/platform-packages.json').core;
const PLATFORMS = ['ios', 'android'];
/** The app folder that holds what the generator copies in: icons, the launch screen, the privacy manifest, the lock. */
const ASSETS_DIR = 'shell';
/** Build output and tool state inside the generated folders: never written, never removed, never compared. */
const KEPT = {
  ios: [/^Pods(\/|$)/, /^build(\/|$)/, /\.xcworkspace(\/|$)/, /^\.xcode\.env\.local$/, /xcuserdata(\/|$)/, /^\.spm-/, /^DerivedData(\/|$)/],
  [ENTRY_DIR]: [],
  android: [/^\.gradle(\/|$)/, /^\.cxx(\/|$)/, /^build(\/|$)/, /^app\/build(\/|$)/, /^app\/\.cxx(\/|$)/, /^local\.properties$/, /^\.idea(\/|$)/, /\.iml$/, /^\.kotlin(\/|$)/],
};

function fail(message) {
  throw new Error(`${PACKAGE} shell: ${message}`);
}

function isKept(platform, relative) {
  return KEPT[platform].some(pattern => pattern.test(relative));
}

// ---- Inputs ------------------------------------------------------------------------------------------------------------

/** A glob's matches under `root`: `*` and `?` in path segments, `**` for any depth; sorted, app-relative, posix. */
function expandGlob(root, glob) {
  const segments = glob.split(/[\\/]/).filter(Boolean);
  const toRegExp = segment => new RegExp(`^${segment.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^/]*').replace(/\?/g, '[^/]')}$`);
  const results = [];
  const walk = (dir, index, prefix) => {
    if (index === segments.length) return;
    const segment = segments[index];
    const last = index === segments.length - 1;
    if (!fs.existsSync(dir)) return;
    if (segment === '**') {
      walk(dir, index + 1, prefix);
      for (const entry of fs.readdirSync(dir, {withFileTypes: true})) if (entry.isDirectory() && entry.name !== 'node_modules' && !entry.name.startsWith('.')) walk(path.join(dir, entry.name), index, `${prefix}${entry.name}/`);
      return;
    }
    const matcher = toRegExp(segment);
    for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
      if (!matcher.test(entry.name)) continue;
      if (last && entry.isFile()) results.push(`${prefix}${entry.name}`);
      else if (!last && entry.isDirectory()) walk(path.join(dir, entry.name), index + 1, `${prefix}${entry.name}/`);
    }
  };
  walk(root, 0, '');
  return results.sort();
}

/**
 * The manifest's font files, app-relative: the globs' matches in order, minus the matches of `!`-prefixed globs
 * (`"!assets/fonts/Figtree-?00.ttf"` keeps a duplicate face out). A glob matching nothing and a duplicate file name both
 * fail.
 */
function resolveFonts(appRoot, globs) {
  let fonts = [];
  for (const glob of globs) {
    const negated = glob.startsWith('!');
    const matches = expandGlob(appRoot, negated ? glob.slice(1) : glob);
    if (!matches.length) fail(`astryx.shell.fonts: ${JSON.stringify(glob)} matches no file under the app`);
    fonts = negated ? fonts.filter(font => !matches.includes(font)) : [...fonts, ...matches];
  }
  const unique = [...new Set(fonts)].sort();
  const names = new Map();
  for (const font of unique) {
    const name = path.basename(font);
    if (names.has(name)) fail(`astryx.shell.fonts: two fonts are named ${name} (${names.get(name)}, ${font}); both platforms place fonts by file name`);
    names.set(name, font);
  }
  return unique;
}

/** The manifest's icon file (`astryx.shell.icon`), read; a missing file fails naming the key. */
function readIconFile(appRoot, icon) {
  const file = path.join(appRoot, icon);
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) fail(`astryx.shell.icon: ${JSON.stringify(icon)} is not a file under the app`);
  return fs.readFileSync(file);
}

/**
 * The manifest's resource folders (`astryx.shell.resources`), each with its files: `{path, name, ios, android, files:
 * [relative path, Buffer][], extensions: string[]}`. A path that is not a folder under the app fails; an empty folder
 * fails too (nothing to bundle). Symbolic links are not followed out of the folder (a link's target must stay inside).
 */
function resolveResources(appRoot, resources) {
  return resources.map(resource => {
    const folder = path.join(appRoot, resource.path);
    const real = fs.existsSync(folder) ? fs.realpathSync(folder) : null;
    if (real === null || !fs.statSync(real).isDirectory()) fail(`astryx.shell.resources: ${JSON.stringify(resource.path)} is not a folder under the app`);
    if (!real.startsWith(fs.realpathSync(appRoot) + path.sep)) fail(`astryx.shell.resources: ${JSON.stringify(resource.path)} resolves outside the app`);
    const files = filesUnderFolder(real);
    if (!files.length) fail(`astryx.shell.resources: ${JSON.stringify(resource.path)} holds no file`);
    const extensions = [...new Set(files.map(([relative]) => path.posix.extname(relative).slice(1).toLowerCase()).filter(Boolean))].sort();
    return {...resource, files, extensions, android: {...resource.android, noCompress: resource.android.noCompress ?? extensions}};
  });
}

/** Every regular file under `dir`, recursively, as [relative POSIX path, Buffer] pairs, sorted; `.DS_Store` and hidden entries skipped; a symlink out of `dir` fails. */
function filesUnderFolder(dir) {
  const root = fs.realpathSync(dir);
  const out = [];
  const walk = (current, prefix) => {
    for (const entry of fs.readdirSync(current, {withFileTypes: true}).sort((a, b) => (a.name < b.name ? -1 : 1))) {
      if (entry.name.startsWith('.')) continue;
      const full = path.join(current, entry.name);
      const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
      const real = fs.realpathSync(full);
      if (!real.startsWith(root + path.sep)) fail(`astryx.shell.resources: ${relative} links outside its folder`);
      const stat = fs.statSync(real);
      if (stat.isDirectory()) walk(real, relative);
      else if (stat.isFile()) out.push([relative, fs.readFileSync(real)]);
    }
  };
  walk(root, '');
  return out;
}

/**
 * The folders Metro watches beyond the app (metro.config.js `watchFolders`), app-relative: Release bundle inputs on
 * Android. The config is the app's own module; a config that cannot be loaded fails the run (the app's bundling would
 * fail the same way).
 */
async function metroWatchFolders(appRoot) {
  const file = path.join(appRoot, 'metro.config.js');
  if (!fs.existsSync(file)) return [];
  let config;
  try {
    config = require(file);
    if (typeof config === 'function') config = await config({});
    config = await config;
  } catch (error) {
    fail(`metro.config.js could not be loaded (${error.message}); the generator reads its watchFolders for the Release bundle inputs`);
  }
  const folders = Array.isArray(config?.watchFolders) ? config.watchFolders : [];
  // App-relative, posix, through real paths (a config resolves its folders from its own real location); a workspace
  // package outside the app is `../../packages/<name>` (Gradle resolves it from rootDir/..).
  // The real path of a folder that may not exist yet: its nearest existing ancestor's real path plus the rest.
  const real = target => {
    const missing = [];
    let current = path.resolve(target);
    while (!fs.existsSync(current)) {
      missing.unshift(path.basename(current));
      const parent = path.dirname(current);
      if (parent === current) return path.resolve(target);
      current = parent;
    }
    return path.join(fs.realpathSync.native(current), ...missing);
  };
  const base = real(appRoot);
  return [...new Set(folders.map(folder => path.relative(base, real(path.resolve(appRoot, folder))).split(path.sep).join('/')).filter(Boolean))].sort();
}

// ---- Generate ----------------------------------------------------------------------------------------------------------

/**
 * Everything the shell is, as `{ios: Map, android: Map, entry: Map, manifest, warnings}`: each map's keys are paths under
 * the platform folder (`entry`: under .astryx/), values `{content: Buffer | string, mode?}`. `options.profiles` names the
 * manifest profiles to apply. The pre-entry is platform-independent: it is generated with any platform (`platforms` may
 * also name ENTRY_DIR alone; `withEntry: false` leaves it out, for `--ensure` writing an absent platform beside a present
 * pre-entry).
 */
async function generate(root, {profiles = [], platforms = PLATFORMS, withEntry = true} = {}) {
  const appRoot = path.resolve(root);
  const manifest = readManifest(appRoot, {profiles});
  const warnings = [...(manifest.warnings ?? [])];
  const fonts = resolveFonts(appRoot, manifest.shell.fonts);
  const resources = resolveResources(appRoot, manifest.shell.resources);
  const assets = path.join(appRoot, ASSETS_DIR);
  // The font registry, derived from the files (fonts.js): the JavaScript side's twin of UIAppFonts and the Android assets.
  let registry = null;
  // The faces the iOS shell warms at launch (AstryxFontWarmup): the default theme's family, when the app registers it.
  let launchFonts = [];
  if (fonts.length) {
    const derived = deriveFontRegistry(fonts.map(file => ({path: file, buffer: fs.readFileSync(path.join(appRoot, file))})));
    warnings.push(...derived.warnings);
    registry = fontsManifest(derived.faces);
    launchFonts = launchFontNames(derived.faces);
  }
  // The app icon, derived from the manifest's one PNG (icon.js) for both platforms; null leaves the app's own sets.
  const icons = manifest.shell.icon ? deriveIcons(readIconFile(appRoot, manifest.shell.icon), {label: manifest.shell.icon, setName: manifest.shell.ios.icon}) : null;
  const out = {manifest, warnings, ios: null, android: null, entry: withEntry && platforms.length ? entryFiles(manifest, pluralRulesData(appRoot), {fonts: registry}) : null};
  if (platforms.includes('ios')) {
    const lockFile = path.join(assets, 'ios', 'Podfile.lock');
    out.ios = iosFiles(manifest, {fonts, launchFonts, resources, icons: icons?.ios ?? null, assets: path.join(assets, 'ios'), podfileLock: fs.existsSync(lockFile) ? fs.readFileSync(lockFile) : null, warnings});
  }
  if (platforms.includes('android')) {
    out.android = androidFiles(manifest, {fonts, resources, icons: icons?.android ?? null, assets: path.join(assets, 'android'), watchFolders: await metroWatchFolders(appRoot), warnings});
  }
  return out;
}

// ---- Write and check ------------------------------------------------------------------------------------------------------

/** Every file under `dir` (relative, posix, sorted), the kept patterns left out. */
function existingFiles(dir, platform) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  const walk = (current, prefix) => {
    for (const entry of fs.readdirSync(current, {withFileTypes: true})) {
      const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (isKept(platform, relative) || entry.name === '.DS_Store') continue;
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) walk(full, relative);
      else out.push(relative);
    }
  };
  walk(dir, '');
  return out.sort();
}

function toBuffer(content) {
  return Buffer.isBuffer(content) ? content : Buffer.from(content, 'utf8');
}

/**
 * Whether a file on disk matches its generated content. A project.pbxproj matches when it says the same after the
 * build settings React Native's `pod install` writes are left out (format.js), so a project `pod install` has touched is
 * neither rewritten nor reported. The app's PrivacyInfo.xcprivacy matches when it still carries everything the generated
 * one declares (`pod install` aggregates the pods' manifests into it: the entries come back in React Native's order,
 * sometimes with a reason an RN pod adds; format.js `privacyManifestCovers`), so a manifest `pod install` rewrote is
 * neither rewritten nor reported either, while a dropped family or reason, or a changed tracking statement, is. Any
 * other file matches byte for byte.
 */
function sameContent(relative, onDisk, generated) {
  if (onDisk.equals(generated)) return true;
  if (relative.endsWith('.xcprivacy')) return privacyManifestCovers(onDisk.toString('utf8'), generated.toString('utf8'));
  if (!relative.endsWith('.pbxproj')) return false;
  try {
    // Sorted keys: CocoaPods' Xcodeproj rewrites the project with its objects in another order; the data is what counts.
    return stableStringify(normalizePbxproj(onDisk.toString('utf8'))) === stableStringify(normalizePbxproj(generated.toString('utf8')));
  } catch {
    return false;
  }
}

/** Removes empty folders left under `dir` after a write (never `dir` itself). */
function pruneEmptyDirs(dir) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    if (!entry.isDirectory()) continue;
    const full = path.join(dir, entry.name);
    pruneEmptyDirs(full);
    if (!fs.readdirSync(full).length) fs.rmdirSync(full);
  }
}

/**
 * Writes one platform's files under `<appRoot>/<platform>`: files whose content is already identical are left untouched
 * (their mtimes too, so Xcode and Gradle see no change), files the generator does not know are removed (build output
 * aside). Returns `{written, removed, unchanged}` counts.
 */
/**
 * `ios/Podfile.lock`: the committed copy (`shell/ios/Podfile.lock`) is written when the app has no lock yet — a fresh
 * clone, a cleaned folder — so `pod install` reproduces the recorded resolution. A lock already there is `pod install`'s
 * (the sandbox's `Pods/Manifest.lock` matches it): generating over it would put the two out of sync and fail the next
 * build, so it is left as it is; `--check` reports one that differs from the committed copy, and `--save-lock` makes the
 * change durable. A lock in an app with no committed copy is left alone too.
 */
const LOCK = 'Podfile.lock';

function writePlatform(appRoot, platform, files) {
  const dir = path.join(appRoot, platform);
  const counts = {written: 0, removed: 0, unchanged: 0, kept: []};
  for (const relative of existingFiles(dir, platform)) {
    if (relative === LOCK && platform === 'ios') {
      if (files.has(LOCK) && !sameContent(LOCK, fs.readFileSync(path.join(dir, LOCK)), toBuffer(files.get(LOCK).content))) counts.kept.push(LOCK);
      files = new Map([...files].filter(([name]) => name !== LOCK));
      continue;
    }
    if (!files.has(relative)) {
      fs.rmSync(path.join(dir, relative));
      counts.removed += 1;
    }
  }
  for (const [relative, {content, mode}] of files) {
    const full = path.join(dir, relative);
    let next = toBuffer(content);
    const exists = fs.existsSync(full);
    if (exists && sameContent(relative, fs.readFileSync(full), next) && (mode === undefined || (fs.statSync(full).mode & 0o777) === mode)) {
      counts.unchanged += 1;
      continue;
    }
    // A project written over a pod-installed one keeps the tool-managed settings pod install wrote (a profile switch or
    // a version bump never needs a fresh pod install).
    if (exists && relative.endsWith('.pbxproj')) next = Buffer.from(carryToolManagedSettings(fs.readFileSync(full, 'utf8'), next.toString('utf8')));
    fs.mkdirSync(path.dirname(full), {recursive: true});
    fs.writeFileSync(full, next);
    if (mode !== undefined) fs.chmodSync(full, mode);
    counts.written += 1;
  }
  pruneEmptyDirs(dir);
  return counts;
}

/** The differences between a generated set and the folder on disk: `{missing, extra, changed}` (relative paths). */
function comparePlatform(appRoot, platform, files) {
  const dir = path.join(appRoot, platform);
  const existing = new Set(existingFiles(dir, platform));
  const missing = [];
  const changed = [];
  for (const [relative, {content, mode}] of files) {
    if (!existing.has(relative)) {
      missing.push(relative);
      continue;
    }
    const full = path.join(dir, relative);
    if (!sameContent(relative, fs.readFileSync(full), toBuffer(content)) || (mode !== undefined && (fs.statSync(full).mode & 0o777) !== mode)) changed.push(relative);
  }
  const extra = [...existing].filter(relative => !files.has(relative) && !(relative === LOCK && platform === 'ios')).sort();
  // A lock pod install changed is a `--check` finding with its own remedy (`--save-lock`), not a generated-file drift.
  const lock = platform === 'ios' && changed.includes(LOCK) ? [LOCK] : [];
  return {missing: missing.sort(), extra, changed: changed.filter(relative => relative !== LOCK).sort(), lock, total: files.size};
}

async function write(root, options = {}) {
  const appRoot = path.resolve(root);
  const generated = await generate(appRoot, options);
  const result = {warnings: generated.warnings, manifest: generated.manifest, platforms: {}};
  for (const platform of PLATFORMS) if (generated[platform]) result.platforms[platform] = writePlatform(appRoot, platform, generated[platform]);
  if (generated.entry) result.entry = writePlatform(appRoot, ENTRY_DIR, generated.entry);
  return result;
}

async function check(root, options = {}) {
  const appRoot = path.resolve(root);
  const generated = await generate(appRoot, options);
  const result = {warnings: generated.warnings, manifest: generated.manifest, platforms: {}, isClean: true};
  for (const platform of PLATFORMS) {
    if (!generated[platform]) continue;
    const diff = comparePlatform(appRoot, platform, generated[platform]);
    result.platforms[platform] = diff;
    if (diff.missing.length || diff.extra.length || diff.changed.length || diff.lock.length) result.isClean = false;
  }
  if (generated.entry) {
    result.entry = comparePlatform(appRoot, ENTRY_DIR, generated.entry);
    if (result.entry.missing.length || result.entry.extra.length || result.entry.changed.length) result.isClean = false;
  }
  return result;
}

/**
 * The app's pre-entry for a tool that bundles the app the way a build does (the release-graph and Metro-resolution
 * gates, the bundle composition report): null for an app without astryx.shell (it bundles its own index), else the
 * absolute path of `.astryx/entry.js`, its folder's files written first when absent (as `--ensure` does). A present
 * file that differs from the manifest fails (as `--check` does), and so does a manifest that cannot generate one: a
 * shell app is never bundled from its index by mistake.
 */
/**
 * Whether .astryx/ as it is on disk is exactly what an earlier (or this) package version wrote — so a differing folder
 * is an upgrade to regenerate, not a hand edit to refuse. Reads the folder's marker (GENERATED_FILE) and checks every
 * file it names against its recorded digest, and that no other file is there. Returns `{upgradable: true, from}` (the
 * version that wrote it), or `{upgradable: false, why}`: 'no marker' (a folder from before the marker, or a hand-made
 * one), 'edited: <files>' (a digest differs), 'extra: <files>' (files the generator never wrote).
 */
function entryUpgradeable(appRoot, generatedNames = null) {
  const dir = path.join(appRoot, ENTRY_DIR);
  const markerFile = path.join(dir, GENERATED_FILE);
  if (!fs.existsSync(markerFile)) {
    // Before the marker (0.0.1-rc.17 and earlier) every generated file opened with the generator's header. A folder
    // holding only such files, all with names this generator writes, is its predecessor's output as far as can be told
    // — regenerated, with the old folder moved aside (`aside`), since a hand edit inside one cannot be ruled out.
    const present = existingFiles(dir, ENTRY_DIR);
    if (!present.length || !generatedNames) return {upgradable: false, why: 'no marker'};
    const header = Buffer.from(GENERATED_NOTE);
    const foreign = present.filter(name => !generatedNames.includes(name) || name === GENERATED_FILE);
    if (foreign.length) return {upgradable: false, why: `no marker, and not the generator's: ${foreign.sort().join(', ')}`};
    const unheaded = present.filter(name => {
      const bytes = fs.readFileSync(path.join(dir, name));
      return !(name.endsWith('.json') ? true : bytes.subarray(0, header.length).equals(header));
    });
    if (unheaded.length) return {upgradable: false, why: `no marker, and without the generator's header: ${unheaded.sort().join(', ')}`};
    return {upgradable: true, from: 'before the marker', aside: true};
  }
  let marker;
  try {
    marker = JSON.parse(fs.readFileSync(markerFile, 'utf8'));
  } catch {
    return {upgradable: false, why: 'the marker is unreadable'};
  }
  if (!marker || typeof marker !== 'object' || typeof marker.version !== 'string' || !marker.files || typeof marker.files !== 'object') return {upgradable: false, why: 'the marker is unreadable'};
  const present = existingFiles(dir, ENTRY_DIR).filter(name => name !== GENERATED_FILE);
  const edited = [];
  for (const [name, digest] of Object.entries(marker.files)) {
    const file = path.join(dir, name);
    if (!fs.existsSync(file)) {
      edited.push(name);
      continue;
    }
    if (crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex') !== digest) edited.push(name);
  }
  if (edited.length) return {upgradable: false, why: `edited: ${edited.sort().join(', ')}`};
  const extra = present.filter(name => !(name in marker.files)).sort();
  if (extra.length) return {upgradable: false, why: `extra: ${extra.join(', ')}`};
  return {upgradable: true, from: marker.version};
}

/** The one line said when .astryx/ was regenerated after an upgrade. */
const upgradedLine = () => `Updated ${ENTRY_DIR}/ for ${PACKAGE} ${require('../../package.json').version}`;

/**
 * The app's pre-entry for a tool that bundles the app the way a build does (the release-graph and Metro-resolution
 * gates, the bundle composition report): null for an app without astryx.shell (it
 * bundles its own index), else the absolute path of `.astryx/entry.js`, its folder's files written first when absent
 * (as `--ensure` does). A present folder that differs from the manifest is regenerated when it is exactly what an
 * earlier package version wrote (`autoUpgrade`, on by default: the marker's digests all match — an upgrade, said in one
 * line through `log`), and fails otherwise (as `--check` does: a hand edit, a folder without the marker), as does a
 * manifest that cannot generate one: a shell app is never bundled from its index by mistake.
 */
async function ensureEntry(root, {autoUpgrade = true, log = line => process.stderr.write(`${line}\n`)} = {}) {
  const appRoot = path.resolve(root);
  let manifest;
  try {
    manifest = JSON.parse(fs.readFileSync(path.join(appRoot, 'package.json'), 'utf8'));
  } catch {
    return null;
  }
  if (!manifest?.astryx || typeof manifest.astryx !== 'object' || !('shell' in manifest.astryx)) return null;
  const generated = await generate(appRoot, {platforms: [ENTRY_DIR]});
  const dir = path.join(appRoot, ENTRY_DIR);
  // The marker is written only with the whole folder (a fresh one, or an upgrade): added to a folder that already has
  // files it would vouch for content it never saw — a folder from before the marker must read as "no marker".
  const fresh = existingFiles(dir, ENTRY_DIR).length === 0;
  for (const [relative, {content}] of generated.entry) {
    const file = path.join(dir, relative);
    if (fs.existsSync(file)) continue;
    if (relative === GENERATED_FILE && !fresh) continue;
    // Written through a temporary file and a rename, so gate steps generating it at once on a fresh tree never read a
    // half-written file (they write the same bytes; the last rename wins). The temporary file sits beside .astryx/, not
    // in it: a concurrent compare of the folder never sees it, and a crash leaves nothing in the generator's folder.
    fs.mkdirSync(path.dirname(file), {recursive: true});
    const temporary = path.join(appRoot, `.astryx-entry.${process.pid}.${Date.now()}.tmp`);
    fs.writeFileSync(temporary, toBuffer(content));
    fs.renameSync(temporary, file);
  }
  let diff = comparePlatform(appRoot, ENTRY_DIR, generated.entry);
  if ((diff.missing.length || diff.changed.length || diff.extra.length) && autoUpgrade) {
    const upgraded = upgradeEntry(appRoot, generated.entry, diff);
    if (upgraded) {
      if (upgraded.line) log(upgraded.line);
      diff = comparePlatform(appRoot, ENTRY_DIR, generated.entry);
    }
  }
  if (diff.missing.length || diff.changed.length || diff.extra.length) fail(entryDiffMessage(appRoot, diff, generated.entry));
  return path.join(dir, ENTRY_FILE);
}

/** Writes `content` to `file` through a temporary file beside .astryx/ and a rename: a parallel reader never sees a torn file. */
function writeAtomically(appRoot, file, content) {
  fs.mkdirSync(path.dirname(file), {recursive: true});
  const temporary = path.join(appRoot, `.astryx-entry.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 8)}.tmp`);
  fs.writeFileSync(temporary, toBuffer(content));
  fs.renameSync(temporary, file);
}

/**
 * The upgrade of a .astryx/ that differs from what this version generates, when it is safe: `{line}` once done (the
 * line to say; empty for a silent adoption), or null when the folder is not an earlier version's output (then the caller
 * refuses). Three cases, every file written through a temporary file and a rename (parallel gate steps read whole files):
 *  - only the marker is missing and every file is byte-identical → the marker is written, nothing said (adoption);
 *  - the marker's digests all match → the folder is an earlier version's output: regenerated, one line;
 *  - no marker, but every file is one the generator names and opens with its header → the folder is moved aside by
 *    exact path to `.astryx.before-upgrade-to-<this version>/` (never deleted by the generator: a hand edit inside a
 *    header-bearing file is never lost), a fresh folder written, the line names where the old one went.
 */
function upgradeEntry(appRoot, files, diff) {
  const dir = path.join(appRoot, ENTRY_DIR);
  if (!diff.changed.length && !diff.extra.length && diff.missing.length === 1 && diff.missing[0] === GENERATED_FILE) {
    writeAtomically(appRoot, path.join(dir, GENERATED_FILE), files.get(GENERATED_FILE).content);
    return {line: ''};
  }
  const upgrade = entryUpgradeable(appRoot, [...files.keys()]);
  if (!upgrade.upgradable) return null;
  let aside = null;
  if (upgrade.aside) {
    // Named after the upgrade, not a writer the folder cannot name (it has no marker): `.astryx.before-upgrade-to-<v>/`.
    const base = path.join(appRoot, `${ENTRY_DIR}.before-upgrade-to-${require('../../package.json').version}`);
    aside = base;
    for (let n = 2; fs.existsSync(aside); n++) aside = `${base}-${n}`;
    fs.renameSync(dir, aside);
  }
  for (const [relative, {content}] of files) writeAtomically(appRoot, path.join(dir, relative), content);
  // What the generator no longer writes goes (an upgrade from a marker folder rewrites in place; the aside case starts empty).
  for (const relative of existingFiles(dir, ENTRY_DIR)) if (!files.has(relative)) fs.rmSync(path.join(dir, relative), {force: true});
  pruneEmptyDirs(dir);
  return {line: `${upgradedLine()}${aside ? `; the previous folder is in ${path.basename(aside)}/` : ''}`};
}

/** Kept for callers of the earlier name: adoption only (the marker added to a byte-identical folder), true when done. */
function adoptMarker(appRoot, files, diff) {
  if (diff.changed.length || diff.extra.length || diff.missing.length !== 1 || diff.missing[0] !== GENERATED_FILE) return false;
  writeAtomically(appRoot, path.join(appRoot, ENTRY_DIR, GENERATED_FILE), files.get(GENERATED_FILE).content);
  return true;
}

/** The refusal for a .astryx/ that differs and is not an upgrade: what differs, why it was not regenerated, the remedy. */
function entryDiffMessage(appRoot, diff, files = null) {
  const upgrade = entryUpgradeable(appRoot, files ? [...files.keys()] : null);
  const why = upgrade.upgradable ? '' : upgrade.why === 'no marker' ? '; it carries no generator marker (written before 0.0.1-rc.18, or by hand)' : `; ${upgrade.why.startsWith('edited') ? 'edited by hand' : upgrade.why}`;
  return `${ENTRY_DIR}/ differs from package.json (${[...diff.missing.map(name => `${name} missing`), ...diff.changed.map(name => `${name} differs`), ...diff.extra.map(name => `${name} not generated`)].join(', ')})${why}: run \`shell\` to write it again`;
}

/** Copies ios/Podfile.lock to the committed copy (shell/ios/Podfile.lock); `{saved: path}` or fails without a lock. */
function saveLock(appRoot) {
  const lock = path.join(appRoot, 'ios', 'Podfile.lock');
  if (!fs.existsSync(lock)) fail('ios/Podfile.lock does not exist; run pod install first');
  const target = path.join(appRoot, ASSETS_DIR, 'ios', 'Podfile.lock');
  fs.mkdirSync(path.dirname(target), {recursive: true});
  fs.copyFileSync(lock, target);
  return {saved: path.relative(appRoot, target)};
}

module.exports = {generate, write, check, saveLock, ensureEntry, entryUpgradeable, entryDiffMessage, adoptMarker, upgradeEntry, upgradedLine, GENERATED_FILE, findAppRoot, resolveFonts, resolveResources, expandGlob, metroWatchFolders, comparePlatform, writePlatform, existingFiles, sameContent, PLATFORMS, ASSETS_DIR, ENTRY_DIR, KEPT};
