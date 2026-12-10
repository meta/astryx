// Copyright (c) Meta Platforms, Inc. and affiliates.

// The shell manifest: `astryx.shell` in an app's package.json (docs/architecture/app-shell.md §2.2), read beside the
// config plugin's options (`astryx.capabilities`, `permissions`, `web`, `android`, which the plugin's `normalize`
// checks). `readManifest` finds the app, parses both, applies the named profiles and returns plain data the writers
// (ios.js, android.js) consume. Every check fails the run with the accepted keys or shape in the message, as the plugin's
// do: a typo never silently does nothing.
'use strict';

const fs = require('fs');
const path = require('path');

const PACKAGE = require('../src/platform-packages.json').core;
const plugin = require('../plugin');
const {validate} = require('../plugin/schema');
/** The manifest's shape (generated from manifest.d.ts by schema.mjs): validated first, then the rules below. */
const SCHEMA = require('./manifest.schema.json');

/**
 * The generated shell's revision: bumped when what the generator writes changes in a way an app must take (2: the shell
 * activity's revision 2, an AppCompatActivity with a gated back callback for Android 16). The generated MainActivity
 * names it, so `shell --check` reports a shell written by an older generator and says to regenerate.
 */
const SHELL_REVISION = 2;

const SHELL_KEYS = ['name', 'displayName', 'entry', 'launchModule', 'launchModules', 'launchArgumentAliases', 'version', 'build', 'links', 'icon', 'fonts', 'resources', 'localizations', 'orientation', 'ios', 'android', 'profiles'];
const IOS_KEYS = ['bundleIdentifier', 'minimumOsVersion', 'devices', 'icon', 'infoPlist', 'entitlements', 'backup', 'httpCache', 'launchScreen'];
const ANDROID_KEYS = ['applicationId', 'namespace', 'minSdkVersion', 'properties', 'metaData', 'backup', 'predictiveBack', 'httpCache'];
const BACKUPS = ['none', 'system'];
/** Where the app's HTTP responses (and on Android its images) may be cached: on disk (the default) or in memory only. */
const HTTP_CACHES = ['disk', 'memory'];
/** What a profile may change: the per-build identity and entry, never the project's name, ids or capability list. */
const PROFILE_KEYS = ['displayName', 'entry', 'launchModule', 'launchModules', 'launchArgumentAliases', 'version', 'build', 'icon', 'orientation', 'ios', 'android'];
const PROFILE_IOS_KEYS = ['icon', 'infoPlist', 'entitlements'];
const PROFILE_ANDROID_KEYS = ['properties', 'metaData'];
const ORIENTATIONS = ['portrait', 'portrait-upside-down', 'landscape-left', 'landscape-right'];
const DEVICES = ['phone', 'tablet'];
const SCHEME = /^[a-z][a-z0-9+.-]*$/;
const HOST = /^[A-Za-z0-9_][A-Za-z0-9_.-]*$/;
const IDENTIFIER = /^[A-Za-z_][A-Za-z0-9_]*$/;
const PROJECT_NAME = /^[A-Za-z][A-Za-z0-9]*$/;
const BUNDLE_ID = /^[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/;
const APPLICATION_ID = /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/;
const VERSION = /^\d+(\.\d+){0,2}$/;
const OS_VERSION = /^\d+(\.\d+)?$/;
/** A module beside package.json, named without its extension; never a dot name (`.astryx` is the generator's, `..` leaves the app). */
const ENTRY = /^[A-Za-z0-9_][A-Za-z0-9_.-]*$/;
const LOCALE = /^[a-z]{2,3}(-[A-Za-z0-9]+)*$/;
const PLIST_KEY = /^[A-Za-z][A-Za-z0-9_.-]*$/;
/** Apple's own Info.plist key families (an app may set them; the generator's own keys are refused below). */
const APPLE_KEY = /^(CFBundle|UI|NS|LS|ITS|CA|BG|UT|GC|MK|CK|WK|NF)[A-Z]/;
/** The keys the generator or the plugin writes: the app's manifest owns them through other fields. */
const PLATFORM_OWNED_KEYS = new Set([
  // CFBundleName is not here: the template's `$(PRODUCT_NAME)` (the shell name) is the default, and an app may set its own.
  'CFBundleDevelopmentRegion', 'CFBundleDisplayName', 'CFBundleExecutable', 'CFBundleIdentifier', 'CFBundleInfoDictionaryVersion', 'CFBundleLocalizations', 'CFBundlePackageType', 'CFBundleShortVersionString', 'CFBundleSignature', 'CFBundleURLTypes', 'CFBundleVersion',
  'UIAppFonts', 'UIApplicationSceneManifest', 'UILaunchStoryboardName', 'UILaunchScreen', 'UISupportedInterfaceOrientations', 'UISupportedInterfaceOrientations~ipad', 'UIBackgroundModes', 'UIViewControllerBasedStatusBarAppearance', 'LSRequiresIPhoneOS', 'UIRequiredDeviceCapabilities', 'NSAppTransportSecurity', 'RCTNewArchEnabled',
]);
/** Core's launch keys (read by AstryxSceneDelegate); the manifest sets them through `entry` and `launchModule(s)`. */
const SHELL_KEYS_IOS = ['AstryxLaunchModule', 'AstryxLaunchModules', 'AstryxLaunchModuleArguments', 'AstryxBundleRoot', 'AstryxMetroPort', 'AstryxBackup', 'AstryxHTTPCache', 'AstryxLaunchFonts'];
/** The `<application>` meta-data names the platform reads from an app's manifest (its process-start hooks' opt-outs). */
const DECLARED_META_DATA = ['org.astryx.platform.cleartextPolicy', 'org.astryx.platform.fontScale', 'org.astryx.platform.imagePipeline', 'org.astryx.platform.preview.imagePipeline'];
/** The meta-data names the generator writes (the launch keys, read by AstryxReactActivity; the HTTP cache policy, by AstryxPlatformInitializer). */
const SHELL_META_DATA = ['org.astryx.platform.launchModule', 'org.astryx.platform.launchModules', 'org.astryx.platform.launchModuleExtras', 'org.astryx.platform.bundleRoot', 'org.astryx.platform.httpCache'];

const DECLARATIONS = path.join(__dirname, '..', 'declarations');

/** The smallest manifest that generates (printed when an app has none). */
const MINIMAL_SHELL = JSON.stringify({astryx: {shell: {name: 'MyApp', ios: {bundleIdentifier: 'com.example.myapp'}, android: {applicationId: 'com.example.myapp'}}}}, null, 2);

function fail(message) {
  throw new Error(`${PACKAGE} shell: ${message}`);
}

const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);

function unknownKeys(object, keys, where) {
  const extra = Object.keys(object).filter(key => !keys.includes(key));
  if (extra.length) fail(`${where} has unknown keys ${extra.join(', ')} (the keys are ${keys.join(', ')})`);
}

/** The Info.plist keys the declarations mark as the app's to set (`ios.infoPlist[].owner === 'app'`). */
function declaredAppKeys() {
  const keys = new Set();
  for (const name of fs.readdirSync(DECLARATIONS).filter(file => file.endsWith('.json') && file !== 'schema.json').sort()) {
    const decl = JSON.parse(fs.readFileSync(path.join(DECLARATIONS, name), 'utf8'));
    for (const entry of decl.ios?.infoPlist ?? []) if (entry.owner === 'app') keys.add(entry.key);
  }
  return keys;
}

/** The app-owned Info.plist keys a declaration marks `profileOnly`: a profile may set them, the base manifest may not. */
function profileOnlyKeys() {
  const keys = new Set();
  for (const name of fs.readdirSync(DECLARATIONS).filter(file => file.endsWith('.json') && file !== 'schema.json').sort()) {
    const decl = JSON.parse(fs.readFileSync(path.join(DECLARATIONS, name), 'utf8'));
    for (const entry of decl.ios?.infoPlist ?? []) if (entry.owner === 'app' && entry.profileOnly === true) keys.add(entry.key);
  }
  return keys;
}

/** The Info.plist keys the shell generator writes from manifest fields (`owner: shell` in the declarations). */
function declaredShellKeys() {
  const keys = new Set();
  for (const name of fs.readdirSync(DECLARATIONS).filter(file => file.endsWith('.json') && file !== 'schema.json').sort()) {
    const decl = JSON.parse(fs.readFileSync(path.join(DECLARATIONS, name), 'utf8'));
    for (const entry of decl.ios?.infoPlist ?? []) if (entry.owner === 'shell') keys.add(entry.key);
  }
  return keys;
}

/**
 * The Info.plist keys the plugin writes (`owner: plugin`), each with the capability whose declaration carries it — the
 * manifest's `web` / `permissions` options set them. `capabilities` (lower-case names) limits the set to the linked
 * capabilities: a usage string a capability the app does not link would write (the camera's NSCameraUsageDescription in
 * an app with the media capability's picker only) is the app's own Apple key then, set through `ios.infoPlist`.
 */
function declaredPluginKeys(capabilities) {
  const keys = new Set();
  for (const name of fs.readdirSync(DECLARATIONS).filter(file => file.endsWith('.json') && file !== 'schema.json').sort()) {
    const decl = JSON.parse(fs.readFileSync(path.join(DECLARATIONS, name), 'utf8'));
    if (capabilities !== undefined && decl.capability !== 'core' && !capabilities.includes(decl.capability)) continue;
    for (const entry of decl.ios?.infoPlist ?? []) if (entry.owner === 'plugin') keys.add(entry.key);
    for (const usage of decl.ios?.usageStrings ?? []) keys.add(usage.key);
  }
  return keys;
}

/** A plist value from JSON: strings, numbers, booleans, arrays and objects of the same (null is refused). */
function checkPlistValue(value, where) {
  if (value === null || value === undefined) fail(`${where} is null; a plist has no null`);
  if (Array.isArray(value)) value.forEach((item, index) => checkPlistValue(item, `${where}[${index}]`));
  else if (isObject(value)) for (const [key, item] of Object.entries(value)) {
    if (!PLIST_KEY.test(key)) fail(`${where} has a key ${JSON.stringify(key)} that is not a plist key`);
    checkPlistValue(item, `${where}.${key}`);
  }
  else if (!['string', 'number', 'boolean'].includes(typeof value)) fail(`${where} is a ${typeof value}; a plist value is a string, number, boolean, array or object`);
}

function checkInfoPlist(infoPlist, where, {inProfile = false, capabilities} = {}) {
  if (infoPlist === undefined) return {};
  if (!isObject(infoPlist)) fail(`${where} must be an object of Info.plist keys`);
  const appKeys = declaredAppKeys();
  const pluginKeys = declaredPluginKeys(capabilities);
  const profileOnly = profileOnlyKeys();
  for (const [key, value] of Object.entries(infoPlist)) {
    // A test build's key (declared `profileOnly`): a profile may set it, so a shipped shell — the base manifest, or a profile
    // that leaves it out — never carries it.
    if (profileOnly.has(key) && !inProfile) fail(`${where}.${key} may be set only in a profile (astryx.shell.profiles.<name>.ios.infoPlist): it is a test build's key`);
    if (PLATFORM_OWNED_KEYS.has(key) || SHELL_KEYS_IOS.includes(key) || declaredShellKeys().has(key)) fail(`${where}.${key} is written by the generator (set it through the manifest's own fields: name, displayName, version, build, entry, launchModule, links, fonts, localizations, orientation, ios.backup, ios.httpCache)`);
    if (pluginKeys.has(key)) fail(`${where}.${key} is written by the config plugin for a capability this app links: set it through astryx.web / astryx.permissions`);
    if (key === 'UIRequiresFullScreen' || key === 'UIRequiresFullScreenIgnoredStartingWithVersion') fail(`${where}.${key}: a generated shell is resizable by construction (one scene, every tablet orientation); the full-screen opt-out is not written`);
    if (!APPLE_KEY.test(key) && !appKeys.has(key)) fail(`${where}.${key} is not an Apple key nor one the platform declares as the app's (${[...appKeys].sort().join(', ') || 'none'})`);
    checkPlistValue(value, `${where}.${key}`);
  }
  return {...infoPlist};
}

function checkEntitlements(entitlements, where) {
  if (entitlements === undefined) return null;
  if (!isObject(entitlements)) fail(`${where} must be an object of entitlement keys`);
  for (const [key, value] of Object.entries(entitlements)) {
    if (!PLIST_KEY.test(key)) fail(`${where} has a key ${JSON.stringify(key)} that is not an entitlement key`);
    checkPlistValue(value, `${where}.${key}`);
  }
  return Object.keys(entitlements).length ? {...entitlements} : null;
}

/**
 * A relative folder path under the app, one segment or more, each segment non-empty, not `.`, not `..`, not starting
 * with a dot, with no backslash, slash or NUL inside it (so neither an absolute path nor `a//b` nor `a/../b` matches).
 */
const RESOURCE_PATH = /^(?:(?!\.)[^\\/\0]+\/)*(?!\.)[^\\/\0]+$/;
const RESOURCE_IOS_KINDS = ['folderReference'];

/** A relative file path under the app: no absolute path, no empty, `.`, `..` or hidden segment, no backslash. */
const APP_FILE_PATH = /^(?:[^\\/\0.][^\\/\0]*\/)*[^\\/\0.][^\\/\0]*$/;

/**
 * `astryx.shell.icon`: the app icon as one app-relative PNG (`"assets/icon.png"`, 1024×1024, opaque — checked when the
 * file is read, icon.js), from which both platforms' icon sets are derived. Null when not set: the app's own
 * `shell/ios/<set>.appiconset` and `shell/android/res/mipmap-*` (or the template's) are used, as before.
 */
function checkIcon(raw, where) {
  if (raw === undefined) return null;
  if (typeof raw !== 'string' || !raw.trim()) fail(`${where} must be an app-relative path to one 1024×1024 PNG, such as "assets/icon.png"`);
  const value = raw.replace(/^\.\//, '');
  if (!APP_FILE_PATH.test(value) || path.isAbsolute(value)) fail(`${where} must be an app-relative file path such as "assets/icon.png" (no "..", "." or hidden segments)`);
  if (!/\.png$/i.test(value)) fail(`${where} must name a PNG file (the one 1024×1024 picture both platforms' icons are derived from)`);
  if (['node_modules', 'ios', 'android'].includes(value.split('/')[0])) fail(`${where} may not be under node_modules, ios or android`);
  return value;
}

/**
 * `astryx.shell.resources`: folders of the app copied whole into the app bundle (a bundled web app, a model, a data
 * set), each `{path, ios?: 'folderReference', android?: {assets?: boolean, noCompress?: string[]}}`. iOS adds the
 * folder to the generated project as a folder reference (Copy Bundle Resources keeps it a directory the app finds by
 * name; dotfiles ride along — Xcode copies the folder whole); Android copies it to `app/src/main/assets/<basename>/`
 * (hidden entries skipped) and lists its extensions as `noCompress` (so every file is readable by offset, ranges
 * included) unless the entry names the list itself — an APK-wide setting matched as a path suffix (`js` also matches
 * `.mjs`), so a big folder names the few extensions it reads by offset. Two entries never share a basename (both
 * platforms place folders by it) and none is named `fonts`; a path may not be the app itself, its node_modules, or a
 * platform folder.
 */
function checkResources(raw) {
  if (raw === undefined) return [];
  if (!Array.isArray(raw)) fail('astryx.shell.resources must be an array of {path, ios?, android?} entries');
  const seen = new Map();
  return raw.map((entry, index) => {
    const where = `astryx.shell.resources[${index}]`;
    if (!isObject(entry)) fail(`${where} must be an object with path`);
    unknownKeys(entry, ['path', 'ios', 'android'], where);
    const value = entry.path;
    if (typeof value !== 'string' || !RESOURCE_PATH.test(value)) {
      fail(`${where}.path must be an app-relative folder path such as "assets/viewer" (no "..", "." or hidden segments)`);
    }
    const first = value.split('/')[0];
    if (['node_modules', 'ios', 'android'].includes(first)) fail(`${where}.path may not be under node_modules, ios or android`);
    const name = path.posix.basename(value);
    // Both platforms place folders by name: `fonts` is the folder the generator fills from `fonts` (Android assets/fonts).
    if (name === 'fonts') fail(`${where}.path: a folder named fonts collides with the fonts the generator places (assets/fonts on Android)`);
    if (seen.has(name)) fail(`${where}.path: two resources are named ${name} (${seen.get(name)}, ${value}); both platforms place folders by name`);
    seen.set(name, value);
    const ios = entry.ios === undefined ? 'folderReference' : entry.ios;
    if (!RESOURCE_IOS_KINDS.includes(ios)) fail(`${where}.ios must be ${RESOURCE_IOS_KINDS.map(kind => JSON.stringify(kind)).join(' or ')}`);
    let android = {assets: true, noCompress: null};
    if (entry.android !== undefined) {
      if (!isObject(entry.android)) fail(`${where}.android must be an object with assets and/or noCompress`);
      unknownKeys(entry.android, ['assets', 'noCompress'], `${where}.android`);
      if (entry.android.assets !== undefined && typeof entry.android.assets !== 'boolean') fail(`${where}.android.assets must be a boolean`);
      if (entry.android.noCompress !== undefined && (!Array.isArray(entry.android.noCompress) || entry.android.noCompress.some(ext => typeof ext !== 'string' || !/^[a-z0-9]+$/i.test(ext)))) fail(`${where}.android.noCompress must be an array of file extensions such as "wasm" (no dot)`);
      android = {assets: entry.android.assets ?? true, noCompress: entry.android.noCompress ? [...new Set(entry.android.noCompress.map(ext => ext.toLowerCase()))].sort() : null};
    }
    return {path: value, name, ios, android};
  });
}

function checkOrientation(orientation, where) {
  if (orientation === undefined) return undefined;
  if (!isObject(orientation)) fail(`${where} must be {phone: [...], tablet: [...]}`);
  unknownKeys(orientation, DEVICES, where);
  const out = {};
  for (const device of DEVICES) {
    const list = orientation[device];
    if (list === undefined) continue;
    if (!Array.isArray(list) || !list.length) fail(`${where}.${device} must list at least one of ${ORIENTATIONS.join(', ')}`);
    const unknown = list.filter(item => !ORIENTATIONS.includes(item));
    if (unknown.length) fail(`${where}.${device} has ${unknown.join(', ')} (the orientations are ${ORIENTATIONS.join(', ')})`);
    out[device] = [...new Set(list)];
  }
  return out;
}

function checkLaunchModules(list, where) {
  if (list === undefined) return undefined;
  if (!Array.isArray(list) || list.some(name => typeof name !== 'string' || !IDENTIFIER.test(name))) fail(`${where} must be an array of AppRegistry module names`);
  return [...new Set(list)];
}

/** Other names the launch argument / intent extra may go by (an app's earlier name, kept for a release); never the platform's own. */
function checkLaunchArgumentAliases(list, where) {
  if (list === undefined) return undefined;
  if (!Array.isArray(list) || list.some(name => typeof name !== 'string' || !IDENTIFIER.test(name))) fail(`${where} must be an array of argument names (letters, digits, _)`);
  if (list.includes('AstryxLaunchModule')) fail(`${where} lists AstryxLaunchModule, which is always accepted`);
  return [...new Set(list)];
}

function checkString(value, where, pattern, what) {
  if (typeof value !== 'string' || !pattern.test(value)) fail(`${where} must be ${what}`);
  return value;
}

/** A profile's overrides, checked against the profile key sets. */
function checkProfile(profile, where, {capabilities} = {}) {
  if (!isObject(profile)) fail(`${where} must be an object`);
  unknownKeys(profile, PROFILE_KEYS, where);
  const out = {};
  if (profile.displayName !== undefined) out.displayName = checkDisplayName(profile.displayName, `${where}.displayName`);
  if (profile.entry !== undefined) out.entry = checkString(profile.entry, `${where}.entry`, ENTRY, 'a bundle root such as "index" or "index.app" (no extension, not starting with a dot)');
  if (profile.launchModule !== undefined) out.launchModule = checkString(profile.launchModule, `${where}.launchModule`, IDENTIFIER, 'an AppRegistry module name');
  if (profile.launchModules !== undefined) out.launchModules = checkLaunchModules(profile.launchModules, `${where}.launchModules`);
  if (profile.launchArgumentAliases !== undefined) out.launchArgumentAliases = checkLaunchArgumentAliases(profile.launchArgumentAliases, `${where}.launchArgumentAliases`);
  if (profile.version !== undefined) out.version = checkString(profile.version, `${where}.version`, VERSION, 'a version such as "1.0" or "1.2.3"');
  if (profile.build !== undefined) out.build = checkBuild(profile.build, `${where}.build`);
  if (profile.icon !== undefined) out.icon = checkIcon(profile.icon, `${where}.icon`);
  if (profile.orientation !== undefined) out.orientation = checkOrientation(profile.orientation, `${where}.orientation`);
  if (profile.ios !== undefined) {
    if (!isObject(profile.ios)) fail(`${where}.ios must be an object`);
    unknownKeys(profile.ios, PROFILE_IOS_KEYS, `${where}.ios`);
    out.ios = {};
    if (profile.ios.icon !== undefined) out.ios.icon = checkString(profile.ios.icon, `${where}.ios.icon`, PROJECT_NAME, 'an app icon set name such as "AppIcon"');
    if (profile.ios.infoPlist !== undefined) out.ios.infoPlist = checkInfoPlist(profile.ios.infoPlist, `${where}.ios.infoPlist`, {inProfile: true, capabilities});
    if (profile.ios.entitlements !== undefined) out.ios.entitlements = checkEntitlements(profile.ios.entitlements, `${where}.ios.entitlements`);
  }
  if (profile.android !== undefined) {
    if (!isObject(profile.android)) fail(`${where}.android must be an object`);
    unknownKeys(profile.android, PROFILE_ANDROID_KEYS, `${where}.android`);
    out.android = {};
    if (profile.android.properties !== undefined) out.android.properties = checkProperties(profile.android.properties, `${where}.android.properties`);
    if (profile.android.metaData !== undefined) out.android.metaData = checkMetaData(profile.android.metaData, `${where}.android.metaData`);
  }
  return out;
}

function checkDisplayName(value, where) {
  if (typeof value !== 'string' || !value.trim() || /[\r\n]/.test(value)) fail(`${where} must be a one-line, non-empty name`);
  return value;
}

function checkBuild(value, where) {
  const number = typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value;
  if (!Number.isInteger(number) || number < 1 || number > 2100000000) fail(`${where} must be a positive integer (Android's versionCode ceiling applies)`);
  return number;
}

function checkProperties(properties, where) {
  if (!isObject(properties)) fail(`${where} must be an object of gradle.properties entries`);
  const out = {};
  for (const [key, value] of Object.entries(properties)) {
    if (!/^[A-Za-z_][A-Za-z0-9_.-]*$/.test(key)) fail(`${where} has a key ${JSON.stringify(key)} that is not a Gradle property name`);
    if (key === 'astryxCapabilities') fail(`${where}.astryxCapabilities is written from astryx.capabilities`);
    if (!['string', 'number', 'boolean'].includes(typeof value)) fail(`${where}.${key} must be a string, number or boolean`);
    out[key] = String(value);
  }
  return out;
}

/** `disk` (left out) or `memory`. */
function checkHttpCache(value, where) {
  if (value === undefined) return 'disk';
  if (!HTTP_CACHES.includes(value)) fail(`${where} must be one of ${HTTP_CACHES.join(', ')}`);
  return value;
}

function checkMetaData(metaData, where) {
  if (!isObject(metaData)) fail(`${where} must be an object of <application> meta-data values`);
  const out = {};
  for (const [key, value] of Object.entries(metaData)) {
    if (SHELL_META_DATA.includes(key)) fail(`${where}.${key} is written from launchModule / launchModules / entry / android.httpCache`);
    if (!DECLARED_META_DATA.includes(key)) fail(`${where}.${key} is not a meta-data name the platform reads (${DECLARED_META_DATA.join(', ')})`);
    if (typeof value !== 'string' || !value.trim()) fail(`${where}.${key} must be a non-empty string`);
    out[key] = value;
  }
  return out;
}

/**
 * `astryx.shell`, checked and completed with its defaults. `profiles` names the profiles to apply, in order (each one's
 * overrides merge over the previous: scalars replace, `infoPlist` / `properties` / `metaData` merge by key, lists
 * replace).
 */
function normalizeShell(raw, {profiles = [], capabilities} = {}) {
  if (!isObject(raw)) fail(`astryx.shell must be an object; the least the generator needs:\n${MINIMAL_SHELL}`);
  // The shape first (manifest.schema.json): an unknown key lists the allowed ones, a wrong type names the key.
  // A plugin option written under the shell by mistake, before the schema's unknown-key rule names it blindly: React
  // Native's core choice is `astryx.ios.prebuiltCore` (the plugin's; the generated Podfile carries it as `prebuilt_core:`,
  // whatever the helper's default is — the message names the key and the value given, not a default).
  if (isObject(raw) && isObject(raw.ios) && raw.ios.prebuiltCore !== undefined) fail(`astryx.shell.ios.prebuiltCore is not a shell key: set astryx.ios.prebuiltCore (the config plugin's option, beside astryx.capabilities); the generated Podfile then carries \`prebuilt_core: ${raw.ios.prebuiltCore === true ? 'true' : 'false'}\``);
  if (isObject(raw) && isObject(raw.ios) && raw.ios.hermes !== undefined) fail(`astryx.shell.ios.hermes is not a shell key: set astryx.ios.hermes (the config plugin's option, beside astryx.capabilities); the generated Podfile then carries \`hermes: :${raw.ios.hermes === 'stock' ? 'stock' : 'tuned'}\` when it is "stock"`);
  const [problem] = validate(SCHEMA, raw, 'astryx.shell');
  if (problem) fail(problem.message);
  unknownKeys(raw, SHELL_KEYS, 'astryx.shell');
  const name = checkString(raw.name, 'astryx.shell.name', PROJECT_NAME, 'a project name: letters and digits, starting with a letter (the Xcode target and the Gradle root project)');
  const displayName = checkDisplayName(raw.displayName ?? name, 'astryx.shell.displayName');
  const entry = raw.entry === undefined ? 'index' : checkString(raw.entry, 'astryx.shell.entry', ENTRY, 'a bundle root such as "index" or "index.app" (no extension, not starting with a dot)');
  if (entry.endsWith('.js') || entry.endsWith('.ts') || entry.endsWith('.tsx')) fail('astryx.shell.entry is the bundle root without its extension ("index", not "index.js")');
  const launchModule = raw.launchModule === undefined ? name : checkString(raw.launchModule, 'astryx.shell.launchModule', IDENTIFIER, 'an AppRegistry module name');
  const launchModules = checkLaunchModules(raw.launchModules, 'astryx.shell.launchModules') ?? [];
  const launchArgumentAliases = checkLaunchArgumentAliases(raw.launchArgumentAliases, 'astryx.shell.launchArgumentAliases') ?? [];
  const version = raw.version === undefined ? '1.0' : checkString(raw.version, 'astryx.shell.version', VERSION, 'a version such as "1.0" or "1.2.3"');
  const build = raw.build === undefined ? 1 : checkBuild(raw.build, 'astryx.shell.build');
  if (raw.links !== undefined && !Array.isArray(raw.links)) fail('astryx.shell.links must be an array of {scheme, hosts?}');
  const links = (raw.links ?? []).map((link, index) => {
    const where = `astryx.shell.links[${index}]`;
    if (!isObject(link)) fail(`${where} must be {scheme, hosts?}`);
    unknownKeys(link, ['scheme', 'hosts'], where);
    const scheme = checkString(link.scheme, `${where}.scheme`, SCHEME, 'a lower-case URL scheme (letters, digits, + . -; no "://")');
    if (link.hosts !== undefined && (!Array.isArray(link.hosts) || !link.hosts.length || link.hosts.some(host => typeof host !== 'string' || !HOST.test(host)))) fail(`${where}.hosts must be a non-empty array of host names (leave it out to match every host)`);
    return {scheme, hosts: link.hosts ? [...new Set(link.hosts)] : []};
  });
  const schemes = links.map(link => link.scheme);
  if (new Set(schemes).size !== schemes.length) fail('astryx.shell.links lists a scheme twice: give one entry per scheme, with all of its hosts');
  if (raw.fonts !== undefined && (!Array.isArray(raw.fonts) || raw.fonts.some(glob => typeof glob !== 'string' || !glob.replace(/^!/, '').trim() || path.isAbsolute(glob.replace(/^!/, '')) || glob.split(/[\\/]/).includes('..')))) fail('astryx.shell.fonts must be an array of app-relative globs such as "assets/fonts/*.ttf" (a "!" prefix removes matches)');
  const icon = checkIcon(raw.icon, 'astryx.shell.icon');
  const fonts = raw.fonts ?? [];
  const resources = checkResources(raw.resources);
  if (raw.localizations !== undefined && (!Array.isArray(raw.localizations) || !raw.localizations.length || raw.localizations.some(code => typeof code !== 'string' || !LOCALE.test(code)))) fail('astryx.shell.localizations must be a non-empty array of language tags such as "en", "ar", "pt-BR"');
  const localizations = raw.localizations ? [...new Set(raw.localizations)] : null;
  const orientation = {phone: ['portrait'], tablet: [...ORIENTATIONS], ...(checkOrientation(raw.orientation, 'astryx.shell.orientation') ?? {})};

  if (!isObject(raw.ios)) fail('astryx.shell.ios must be an object with at least bundleIdentifier');
  unknownKeys(raw.ios, IOS_KEYS, 'astryx.shell.ios');
  const ios = {
    bundleIdentifier: checkString(raw.ios.bundleIdentifier, 'astryx.shell.ios.bundleIdentifier', BUNDLE_ID, 'a reverse-DNS bundle identifier'),
    minimumOsVersion: raw.ios.minimumOsVersion === undefined ? null : checkString(raw.ios.minimumOsVersion, 'astryx.shell.ios.minimumOsVersion', OS_VERSION, 'an iOS version such as "15.1"'),
    devices: raw.ios.devices === undefined ? [...DEVICES] : (() => {
      const list = raw.ios.devices;
      if (!Array.isArray(list) || !list.length || list.some(device => !DEVICES.includes(device))) fail(`astryx.shell.ios.devices must be a non-empty subset of ${DEVICES.join(', ')}`);
      return DEVICES.filter(device => list.includes(device));
    })(),
    icon: raw.ios.icon === undefined ? 'AppIcon' : checkString(raw.ios.icon, 'astryx.shell.ios.icon', PROJECT_NAME, 'an app icon set name such as "AppIcon"'),
    infoPlist: checkInfoPlist(raw.ios.infoPlist, 'astryx.shell.ios.infoPlist', {capabilities}),
    entitlements: checkEntitlements(raw.ios.entitlements, 'astryx.shell.ios.entitlements'),
    backup: raw.ios.backup === undefined ? 'system' : (() => {
      if (!BACKUPS.includes(raw.ios.backup)) fail(`astryx.shell.ios.backup must be one of ${BACKUPS.join(', ')}`);
      return raw.ios.backup;
    })(),
    httpCache: checkHttpCache(raw.ios.httpCache, 'astryx.shell.ios.httpCache'),
    launchScreen: raw.ios.launchScreen === undefined ? null : (() => {
      const where = 'astryx.shell.ios.launchScreen';
      if (!isObject(raw.ios.launchScreen)) fail(`${where} must be an object: {color: "<colour set>", image?: "<image set>"}`);
      unknownKeys(raw.ios.launchScreen, ['color', 'image'], where);
      return {
        color: checkString(raw.ios.launchScreen.color, `${where}.color`, PROJECT_NAME, 'a colour set name such as "LaunchBackground" (shell/ios/<color>.colorset)'),
        image: raw.ios.launchScreen.image === undefined ? null : checkString(raw.ios.launchScreen.image, `${where}.image`, PROJECT_NAME, 'an image set name such as "LaunchLogo" (shell/ios/<image>.imageset)'),
      };
    })(),
  };

  if (!isObject(raw.android)) fail('astryx.shell.android must be an object with at least applicationId');
  unknownKeys(raw.android, ANDROID_KEYS, 'astryx.shell.android');
  const applicationId = checkString(raw.android.applicationId, 'astryx.shell.android.applicationId', APPLICATION_ID, 'an application id such as "org.example.app" (lower-case segments)');
  const android = {
    applicationId,
    namespace: raw.android.namespace === undefined ? applicationId : checkString(raw.android.namespace, 'astryx.shell.android.namespace', APPLICATION_ID, 'a package name such as "org.example.app"'),
    minSdkVersion: raw.android.minSdkVersion === undefined ? null : (() => {
      if (!Number.isInteger(raw.android.minSdkVersion) || raw.android.minSdkVersion < 24) fail('astryx.shell.android.minSdkVersion must be an integer of at least 24 (the platform\'s floor)');
      return raw.android.minSdkVersion;
    })(),
    properties: raw.android.properties === undefined ? {} : checkProperties(raw.android.properties, 'astryx.shell.android.properties'),
    metaData: raw.android.metaData === undefined ? {} : checkMetaData(raw.android.metaData, 'astryx.shell.android.metaData'),
    backup: raw.android.backup === undefined ? 'none' : (() => {
      if (!BACKUPS.includes(raw.android.backup)) fail(`astryx.shell.android.backup must be one of ${BACKUPS.join(', ')}`);
      return raw.android.backup;
    })(),
    predictiveBack: raw.android.predictiveBack === undefined ? false : (() => {
      if (typeof raw.android.predictiveBack !== 'boolean') fail('astryx.shell.android.predictiveBack must be true or false');
      return raw.android.predictiveBack;
    })(),
    httpCache: checkHttpCache(raw.android.httpCache, 'astryx.shell.android.httpCache'),
  };

  if (raw.profiles !== undefined && !isObject(raw.profiles)) fail('astryx.shell.profiles must be an object of named profiles');
  const profileDefinitions = {};
  for (const [profileName, profile] of Object.entries(raw.profiles ?? {})) {
    if (!/^[a-z][a-z0-9-]*$/.test(profileName)) fail(`astryx.shell.profiles has a name ${JSON.stringify(profileName)}; profile names are lower-case (letters, digits, -)`);
    profileDefinitions[profileName] = checkProfile(profile, `astryx.shell.profiles.${profileName}`, {capabilities});
  }

  const shell = {revision: SHELL_REVISION, name, displayName, entry, launchModule, launchModules, launchArgumentAliases, version, build, links, icon, fonts, resources, localizations, orientation, ios, android, profiles: Object.keys(profileDefinitions).sort(), applied: []};
  for (const profileName of profiles) {
    const profile = profileDefinitions[profileName];
    if (!profile) fail(`no profile ${JSON.stringify(profileName)} (the profiles are ${Object.keys(profileDefinitions).sort().join(', ') || 'none'})`);
    for (const key of ['displayName', 'entry', 'launchModule', 'launchModules', 'launchArgumentAliases', 'version', 'build', 'icon']) if (profile[key] !== undefined) shell[key] = profile[key];
    if (profile.orientation) shell.orientation = {...shell.orientation, ...profile.orientation};
    if (profile.ios) {
      if (profile.ios.icon !== undefined) shell.ios.icon = profile.ios.icon;
      if (profile.ios.infoPlist) shell.ios.infoPlist = {...shell.ios.infoPlist, ...profile.ios.infoPlist};
      if (profile.ios.entitlements !== undefined) shell.ios.entitlements = profile.ios.entitlements ? {...(shell.ios.entitlements ?? {}), ...profile.ios.entitlements} : shell.ios.entitlements;
    }
    if (profile.android) {
      if (profile.android.properties) shell.android.properties = {...shell.android.properties, ...profile.android.properties};
      if (profile.android.metaData) shell.android.metaData = {...shell.android.metaData, ...profile.android.metaData};
    }
    shell.applied.push(profileName);
  }
  return shell;
}

/** The nearest folder at or above `from` with a package.json. */
function findAppRoot(from) {
  let dir = path.resolve(from);
  for (;;) {
    if (fs.existsSync(path.join(dir, 'package.json'))) return dir;
    const parent = path.dirname(dir);
    if (parent === dir) fail(`no package.json at or above ${from}`);
    dir = parent;
  }
}

/**
 * The app's manifest: `{appRoot, name, plugin, shell}` — `plugin` is the config plugin's normalized options (the
 * capability list, permissions, web and Android options; the generated shell's AstryxSceneDelegate and AstryxAppDelegate
 * make the sign-in's URL claim themselves), `shell` the normalized shell block with `profiles` applied.
 */
/**
 * The keys of `astryx.preview`, the block a project that runs inside the host app's Preview may carry beside `shell`
 * (all optional): what the CLI's `preview` verb reads to serve it (`module`, `name`, `port`, `entry`) and what the
 * host app hands the host prelude it evaluates in the project's runtime (`requires`, `ignoreHostCheck`, `fonts`; the
 * prelude's `sanitizePreludeOptions` reads those three and nothing else) or its Preview route (`launch`: the project's
 * colour behind it until its first frame). Neither the shell generator nor the config plugin acts on it; it is checked
 * here so a typo fails at `shell` time with the keys named.
 */
const PREVIEW_KEYS = ['module', 'name', 'port', 'entry', 'requires', 'ignoreHostCheck', 'fonts', 'launch'];
/** `astryx.preview.launch`: what the host app's Preview shows behind the project until its first frame. */
const LAUNCH_KEYS = ['backgroundColor'];
const HEX_COLOR = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
/** A font table as the prelude takes it: family → weight (`100`…`900`) → the PostScript name registered for it. */
const FONT_WEIGHT = /^[1-9]00$/;

function checkStringList(value, where) {
  if (!Array.isArray(value) || value.some(item => typeof item !== 'string' || item.length === 0)) fail(`${where} must be an array of non-empty strings`);
  return [...new Set(value)];
}

/** `astryx.preview`, checked (a missing block is null: a project need not carry one). */
function normalizePreview(raw) {
  if (raw === undefined || raw === null) return null;
  if (!isObject(raw)) fail('astryx.preview must be an object');
  unknownKeys(raw, PREVIEW_KEYS, 'astryx.preview');
  const out = {};
  if (raw.module !== undefined) out.module = checkString(raw.module, 'astryx.preview.module', IDENTIFIER, 'an AppRegistry module name');
  if (raw.name !== undefined) out.name = checkDisplayName(raw.name, 'astryx.preview.name');
  if (raw.entry !== undefined) out.entry = checkString(raw.entry, 'astryx.preview.entry', /^[\w./-]+$/, 'an entry file such as "index.js"');
  if (raw.port !== undefined) {
    if (!Number.isInteger(raw.port) || raw.port < 1 || raw.port > 65535) fail('astryx.preview.port must be an integer from 1 to 65535');
    out.port = raw.port;
  }
  if (raw.requires !== undefined) out.requires = checkStringList(raw.requires, 'astryx.preview.requires');
  if (raw.ignoreHostCheck !== undefined) {
    if (typeof raw.ignoreHostCheck !== 'boolean') fail('astryx.preview.ignoreHostCheck must be true or false');
    out.ignoreHostCheck = raw.ignoreHostCheck;
  }
  if (raw.fonts !== undefined) {
    if (!isObject(raw.fonts)) fail('astryx.preview.fonts must be an object: family → weight → PostScript name');
    for (const [family, faces] of Object.entries(raw.fonts)) {
      if (!isObject(faces)) fail(`astryx.preview.fonts.${family} must be an object: weight → PostScript name`);
      for (const [weight, name] of Object.entries(faces)) {
        if (!FONT_WEIGHT.test(weight) || typeof name !== 'string' || name.length === 0) fail(`astryx.preview.fonts.${family}.${weight} must be a weight (100…900) with a PostScript name`);
      }
    }
    out.fonts = raw.fonts;
  }
  if (raw.launch !== undefined) {
    if (!isObject(raw.launch)) fail('astryx.preview.launch must be an object ({backgroundColor})');
    unknownKeys(raw.launch, LAUNCH_KEYS, 'astryx.preview.launch');
    const launch = {};
    if (raw.launch.backgroundColor !== undefined) {
      if (typeof raw.launch.backgroundColor !== 'string' || !HEX_COLOR.test(raw.launch.backgroundColor)) fail('astryx.preview.launch.backgroundColor must be a hex colour (#rgb, #rrggbb or #rrggbbaa)');
      launch.backgroundColor = raw.launch.backgroundColor.toLowerCase();
    }
    out.launch = launch;
  }
  return out;
}

/**
 * `astryx.stage` held the settings of the `stage` verb, which the package no longer ships. For one minor a block left in
 * package.json is accepted and ignored, with this warning (the shell generator and `apply` print it); it is refused
 * after that.
 */
const RETIRED_STAGE_WARNING = 'astryx.stage is no longer read (the package no longer ships the retired `stage` verb): delete the "stage" block from the astryx section of package.json';

/** @deprecated `astryx.stage` is no longer read; kept for one minor so existing callers keep working. */
const STAGE_KEYS = ['source', 'provider'];

/**
 * @deprecated `astryx.stage` is no longer read: this accepts any value and returns null. Kept for one minor so existing
 * callers keep working.
 */
function normalizeStage(_raw) {
  return null;
}

/** The warnings for an app's `astryx` block that are not errors: `[RETIRED_STAGE_WARNING]` when it still sets `stage`. */
function manifestWarnings(astryx) {
  return isObject(astryx) && astryx.stage !== undefined ? [RETIRED_STAGE_WARNING] : [];
}

/** The environment variable that names the profiles to apply when no explicit list is given (comma-separated). */
const PROFILE_ENV = 'ASTRYX_SHELL_PROFILE';

/**
 * The profiles a run applies: an explicit list (the command line's `--profile`) when it names any, else the names in
 * ASTRYX_SHELL_PROFILE (comma-separated, trimmed, empty names dropped), else none (the base block). The one selection
 * every writer of the shell's files uses, so the same environment gives the same files whichever tool writes them.
 */
function selectedProfiles(profiles = [], {env = process.env} = {}) {
  if (profiles.length) return [...profiles];
  const raw = env?.[PROFILE_ENV];
  return typeof raw === 'string' ? raw.split(',').map(name => name.trim()).filter(Boolean) : [];
}

function readManifest(appRoot, {profiles = []} = {}) {
  const file = path.join(appRoot, 'package.json');
  let json;
  try {
    json = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    fail(`${file} could not be read (${error.message})`);
  }
  if (!isObject(json.astryx) || json.astryx.shell === undefined) fail(`${file} has no astryx.shell block. The least the generator needs:\n${MINIMAL_SHELL}\n(name: the Xcode project and Gradle root project; the rest — displayName, version, links, fonts, localizations, profiles — has defaults; the platform README's "Generated app shells" lists every key)`);
  // `stage` is the retired `stage` block: ignored here, reported by manifestWarnings.
  const {shell: rawShell, preview: rawPreview, stage: _retiredStage, ...rawPlugin} = json.astryx;
  // The plugin's options, checked by the plugin (unknown keys, capability names, usage strings, web and Android).
  if (rawPlugin.web?.claimsOpenURL !== undefined) fail('astryx.web.claimsOpenURL is not a shell option: the generated shell\'s AstryxSceneDelegate and AstryxAppDelegate make the sign-in\'s URL claim themselves');
  const pluginOptions = rawPlugin;
  const pluginNormalized = plugin.normalize(pluginOptions);
  const shell = normalizeShell(rawShell, {profiles, capabilities: pluginNormalized.capabilities});
  const preview = normalizePreview(rawPreview);
  return {appRoot, packageName: typeof json.name === 'string' ? json.name : null, pluginOptions, plugin: pluginNormalized, shell, preview, stage: null, warnings: manifestWarnings(json.astryx)};
}

module.exports = {SHELL_REVISION, readManifest, selectedProfiles, PROFILE_ENV, normalizeShell, normalizePreview, normalizeStage, manifestWarnings, RETIRED_STAGE_WARNING, findAppRoot, profileOnlyKeys, SHELL_KEYS, PREVIEW_KEYS, STAGE_KEYS, PROFILE_KEYS, ORIENTATIONS, DEVICES, BACKUPS, HTTP_CACHES, DECLARED_META_DATA, SHELL_META_DATA, SHELL_KEYS_IOS};
