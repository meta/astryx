// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The `astryx.shell` takeover for an app whose ios/ and android/ folders Expo writes
// (`expo prebuild`) instead of the platform's shell generator (platform/shell): the app's `astryx.shell` block
// (package.json) — and the app's `shell/` folder beside it, the one the generator copies from — applied to Expo's
// project, so an app keeps ONE description whichever shell builds it. Read by the generator's own rules
// (shell/manifest.js normalizeShell); no plugin option turns it on: an app with no `astryx.shell` block gets nothing
// from here.
//
// The rule everywhere: merge, never replace. A value the app's own Expo config (app.json / app.config.js) sets explicitly
// wins over the block; the block is the app's own declaration, so it wins over another plugin's or the template's
// default; arrays are deduplicated; running prebuild again changes nothing.
//
// Written:
// - Expo config, only where the app's Expo config is silent (applyShellConfig): `ios.bundleIdentifier` /
//   `android.package` (shell.ios.bundleIdentifier / shell.android.applicationId), `version`, `ios.buildNumber` /
//   `android.versionCode` (shell.version / shell.build, when the block sets them), `orientation` (from
//   shell.orientation.phone), `ios.supportsTablet` (shell.ios.devices, when set); `ios.privacyManifests`: the app's
//   `shell/ios/PrivacyInfo.xcprivacy` merged with the app config's own manifest and the capabilities' required-reason
//   entries (Expo writes the file from it).
// - iOS Info.plist: `ios.infoPlist` (the app's declared keys), `CFBundleDisplayName` (shell.displayName, when the block
//   sets it: Expo has no display-name field and derives the label from `name`), `CFBundleLocalizations`
//   (shell.localizations), `AstryxBackup` (`ios.backup: none`), `AstryxHTTPCache` (`ios.httpCache: memory`),
//   `AstryxLaunchFonts` (the launch theme's faces derived from `fonts`, what AstryxFontWarmup warms), `UIAppFonts` (the
//   font files this module adds, below), the `links` URL schemes, and `UIViewControllerBasedStatusBarAppearance` = YES
//   (AstryxRootViewController forwards the status bar to the navigation host on screen; Expo's template says NO).
// - iOS entitlements: `ios.entitlements`, keys the app config's `ios.entitlements` sets win.
// - iOS project: each `resources` folder as a folder reference (`../<path>` from ios/, copied whole into the bundle under
//   its name, as the generator's project does); the font files (`../<font>`); `InfoPlist.xcstrings` (from shell/ios,
//   unless the app config sets `locales`); ASSETCATALOG_COMPILER_APPICON_NAME = shell.ios.icon when that is not AppIcon.
// - iOS files: the app icon — every `shell/ios/*.appiconset` copied as is into Images.xcassets, or the one set derived
//   from `astryx.shell.icon` (one 1024×1024 PNG, shell/icon.js: the generator's bytes) — unless the app config sets
//   `icon` / `ios.icon` / `android.icon` / `android.adaptiveIcon`; `InfoPlist.xcstrings`.
// - Android manifest: `android.backup` (`none`: allowBackup=false + the data-extraction rules file; `system`:
//   allowBackup=true), `android.httpCache` (meta-data `org.astryx.platform.httpCache`), `android.predictiveBack`
//   (enableOnBackInvokedCallback), `android.metaData`, and the `links` VIEW/BROWSABLE intent filters on MainActivity.
// - Android strings: `app_name` = shell.displayName, when the block sets it (the launcher label).
// - Android files: each `resources` folder copied to `app/src/main/assets/<name>/`, and the folders' extensions in
//   `androidResources.noCompress` (app/build.gradle), as the generator writes them; the font files under
//   `assets/fonts/`; the launcher icons — `shell/android/res/mipmap-*` copied as is (adaptive XML and monochrome
//   included), or the bitmaps derived from `astryx.shell.icon` — after removing the template's `ic_launcher*` files (a
//   .png beside the template's .webp of the same name is a duplicate resource), under the same app-config rule as iOS.
// - The generated pre-entry `.astryx/` in the app (shell/entry.js: the plural-rules data, the font registry, then
//   `shell.entry`), written at prebuild; the app's own entry file imports it and registers `main`.
// - Profiles: the block's `profiles` named by the environment variable ASTRYX_SHELL_PROFILE at prebuild (comma-separated,
//   applied in order; shell/manifest.js selectedProfiles, the generator's own rule), with the generator's semantics —
//   `entry`, `displayName`, `version`, `build`, `icon`, `ios.icon`, `orientation`, `ios.infoPlist` (a test build's
//   `profileOnly` keys included), `ios.entitlements`, `android.metaData` — and an unknown name fails the prebuild with
//   the generator's error. With a profile applied, the launch-argument module selection a testing profile declares:
//   iOS `AstryxLaunchModules` (`launchModules`) and `AstryxLaunchModuleArguments` (`AstryxLaunchModule` + the
//   `launchArgumentAliases`), Android meta-data `org.astryx.platform.launchModules` / `…launchModuleExtras`; the Expo
//   host (platform/expo, platform/android-expo) runs a listed module a launch argument names instead of `main`.
//   Without a profile (the variable unset or empty) nothing changes from a prebuild before profiles, except that the keys
//   only a profile writes (those launch keys and the `profileOnly` Info.plist keys) are removed from a native project an
//   earlier profiled prebuild left, so a shipped build never keeps a test build's keys.
//
// Font FILES: added here unless the app config's `expo-font` entry already lists a file of the same name (one copy in
// the bundle either way).
//
// Not written (the app's Expo config, or another Expo plugin, owns them): the project name (`name`: the Xcode project
// and scheme), the launch screen (expo-splash-screen), `ios.minimumOsVersion`, `android.minSdkVersion` and
// `android.properties` (expo-build-properties; the package's own podspec and Gradle floors still apply). Not under Expo:
// the default launch module (`launchModule`: Expo's shell runs `main`, whatever the block or a profile names).
//
// The pure functions take plain data (shell.test.cjs runs them); index.js wires them into Expo's mods.
'use strict';

const fs = require('fs');
const path = require('path');
const {library} = require('./core');

const HTTP_CACHE_META = 'org.astryx.platform.httpCache';
/** Info.plist keys AstryxSceneDelegate reads (platform/ios/app/AstryxShellConfiguration.h); the Expo host reads the same. */
const LAUNCH_MODULES_KEY = 'AstryxLaunchModules';
const LAUNCH_ARGUMENTS_KEY = 'AstryxLaunchModuleArguments';
/** The launch argument's own name (always read; the aliases follow it). */
const LAUNCH_ARGUMENT = 'AstryxLaunchModule';
const NO_COMPRESS_MARK = '// @astryxdesign/react-native shell resources';

/** Every regular file under `dir` as [relative POSIX path, Buffer] pairs, sorted; hidden entries skipped. */
function filesUnder(dir) {
  const out = [];
  const walk = (current, prefix) => {
    for (const entry of fs.readdirSync(current, {withFileTypes: true}).sort((a, b) => (a.name < b.name ? -1 : 1))) {
      if (entry.name.startsWith('.')) continue;
      const full = path.join(current, entry.name);
      const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) walk(full, relative);
      else if (entry.isFile()) out.push([relative, fs.readFileSync(full)]);
    }
  };
  if (fs.existsSync(dir)) walk(dir, '');
  return out;
}

/**
 * What the app's `shell/` folder (the generator's input beside package.json, shell/index.js ASSETS_DIR) holds for an
 * Expo build: the iOS app icon sets, the privacy manifest, the localized Info.plist strings, the Android launcher icons.
 */
function readShellAssets(projectRoot) {
  const ios = path.join(projectRoot, 'shell', 'ios');
  const res = path.join(projectRoot, 'shell', 'android', 'res');
  const iconSets = fs.existsSync(ios)
    ? fs.readdirSync(ios, {withFileTypes: true}).filter(entry => entry.isDirectory() && entry.name.endsWith('.appiconset')).map(entry => entry.name).sort().map(name => ({name, files: filesUnder(path.join(ios, name))}))
    : [];
  const read = file => (fs.existsSync(file) ? fs.readFileSync(file) : null);
  const mipmaps = fs.existsSync(res)
    ? fs.readdirSync(res, {withFileTypes: true}).filter(entry => entry.isDirectory() && /^mipmap-/.test(entry.name)).map(entry => entry.name).sort().flatMap(folder => filesUnder(path.join(res, folder)).map(([relative, content]) => [`${folder}/${relative}`, content]))
    : [];
  return {iconSets, privacy: read(path.join(ios, 'PrivacyInfo.xcprivacy')), xcstrings: read(path.join(ios, 'InfoPlist.xcstrings')), mipmaps};
}

/**
 * The app's `astryx.shell` block, normalized by the generator's own rules (shell/manifest.js normalizeShell), with what
 * the takeover derives from files: the resource folders (`resources[].files`, `extensions`), the font files and launch
 * faces, the app's `shell/` folder (`assets`) and the derived icons (`icons`, from `astryx.shell.icon`). `raw` keeps the
 * block as written (a default the generator fills is not a value the app declared). null when the app's package.json has
 * no `astryx.shell` block (or no package.json). `capabilities`: the plugin's listed capabilities (the keys they write are
 * refused in `ios.infoPlist`, as the generator refuses them).
 */
function readShell(projectRoot, capabilities = [], {env = process.env} = {}) {
  let pkg;
  try {
    pkg = JSON.parse(fs.readFileSync(path.join(projectRoot, 'package.json'), 'utf8'));
  } catch {
    pkg = null;
  }
  const block = pkg?.astryx?.shell;
  // No block and no profile asked for: nothing to read (the generator's modules stay unloaded).
  if (block === undefined && !env?.ASTRYX_SHELL_PROFILE) return null;
  // The generator's readers, from the library the app installed (core.js library: the adapter's seam).
  const {shell: generator} = library(projectRoot);
  const {normalizeShell, selectedProfiles} = generator.manifest;
  const profiles = selectedProfiles([], {env});
  if (block === undefined) {
    // A profile asked for with no block to take it from: the generator's unknown-profile error (no block, no profiles),
    // never a prebuild that silently builds the base app.
    if (profiles.length) normalizeShell({name: 'App', ios: {bundleIdentifier: 'app.none'}, android: {applicationId: 'app.none'}}, {profiles});
    return null;
  }
  const {resolveFonts, resolveResources} = generator.index;
  const {deriveFontRegistry, launchFontNames} = generator.fonts;
  const {deriveIcons} = generator.icon;
  const shell = normalizeShell(block, {profiles, capabilities});
  const raw = declaredWithProfiles(block, shell.applied);
  const fonts = resolveFonts(projectRoot, shell.fonts);
  const launchFonts = fonts.length ? launchFontNames(deriveFontRegistry(fonts.map(file => ({path: file, buffer: fs.readFileSync(path.join(projectRoot, file))}))).faces) : [];
  const assets = readShellAssets(projectRoot);
  let icons = null;
  if (shell.icon) {
    // The generator's rule: one picture, or hand-kept sets, never both.
    if (assets.iconSets.some(set => set.name === `${shell.ios.icon}.appiconset`)) throw new Error(`astryx.shell.icon is set and shell/ios/${shell.ios.icon}.appiconset exists: the icon set is derived from the manifest's PNG — remove the folder, or the key`);
    if (assets.mipmaps.length) throw new Error('astryx.shell.icon is set and shell/android/res has mipmap-* folders: the launcher icons are derived from the manifest\'s PNG — remove them, or the key');
    const file = path.join(projectRoot, shell.icon);
    if (!fs.existsSync(file) || !fs.statSync(file).isFile()) throw new Error(`astryx.shell.icon: ${JSON.stringify(shell.icon)} is not a file under the app`);
    icons = deriveIcons(fs.readFileSync(file), {label: shell.icon, setName: shell.ios.icon});
  }
  return {...shell, raw, projectRoot, resources: resolveResources(projectRoot, shell.resources), fontFiles: fonts, launchFonts, assets, icons};
}

/**
 * The block as written with the applied profiles' own values over it (scalars replace; `orientation`, `ios` and
 * `android` merge one level deep), so a value a profile sets counts as declared (`raw`: a profile's `displayName` is
 * written as the block's would be).
 */
function declaredWithProfiles(block, applied = []) {
  const out = {...block, ios: {...(block.ios ?? {})}, android: {...(block.android ?? {})}, ...(block.orientation ? {orientation: {...block.orientation}} : null)};
  for (const name of applied) {
    const profile = block.profiles?.[name] ?? {};
    for (const [key, value] of Object.entries(profile)) {
      if (['ios', 'android', 'orientation'].includes(key) && value && typeof value === 'object') out[key] = {...(out[key] ?? {}), ...value};
      else out[key] = value;
    }
  }
  return out;
}

/** Whether the app's own Expo config names an app icon (then Expo's icon plugin owns the icons, not the block). */
const appSetsIcon = config => Boolean(config?.icon || config?.ios?.icon || config?.android?.icon || config?.android?.adaptiveIcon);

/** The file names an `expo-font` entry in the app config's plugins already lists (its own copy goes in the bundle). */
function expoFontNames(config) {
  const names = new Set();
  for (const entry of config?.plugins ?? []) {
    const [name, options] = Array.isArray(entry) ? entry : [entry, undefined];
    if (name !== 'expo-font' || !options || typeof options !== 'object') continue;
    for (const list of [options.fonts, options.ios?.fonts, options.android?.fonts]) {
      for (const font of Array.isArray(list) ? list : []) {
        const file = typeof font === 'string' ? font : font?.fontDefinitions?.[0]?.path ?? font?.path;
        if (typeof file === 'string') names.add(path.basename(file));
      }
    }
  }
  return names;
}

/**
 * What this module writes for the app given its Expo config (decided once, at plugin time, from what the app set itself):
 * `icons` (the block's icons — hand-kept sets or derived — unless the app config names an icon), `fonts` (the block's
 * font files no `expo-font` entry lists by name), `xcstrings` (shell/ios/InfoPlist.xcstrings unless the app config sets
 * `locales`), `displayName` (only a display name the block sets itself).
 */
function shellOwnership(shell, config) {
  const hasIcons = Boolean(shell.icons || shell.assets.iconSets.length || shell.assets.mipmaps.length);
  const listed = expoFontNames(config);
  return {
    icons: hasIcons && !appSetsIcon(config),
    fonts: shell.fontFiles.filter(font => !listed.has(path.basename(font))),
    xcstrings: Boolean(shell.assets.xcstrings) && !config?.locales,
    displayName: shell.raw.displayName !== undefined,
  };
}

/** Expo's one `orientation` for the block's phone orientations: portrait, landscape, or both (`default`). */
function expoOrientation(list) {
  if (list.every(value => value.startsWith('portrait'))) return 'portrait';
  if (list.every(value => value.startsWith('landscape'))) return 'landscape';
  return 'default';
}

/** Two privacy manifests (Expo's `ios.privacyManifests` shape) as one: entries by API type with their reasons joined. */
function mergePrivacy(a = {}, b = {}) {
  const out = {...b, ...a};
  const byType = new Map();
  for (const entry of [...(a.NSPrivacyAccessedAPITypes ?? []), ...(b.NSPrivacyAccessedAPITypes ?? [])]) {
    const type = entry?.NSPrivacyAccessedAPIType;
    const current = byType.get(type) ?? {...entry, NSPrivacyAccessedAPITypeReasons: []};
    current.NSPrivacyAccessedAPITypeReasons = [...new Set([...current.NSPrivacyAccessedAPITypeReasons, ...(entry.NSPrivacyAccessedAPITypeReasons ?? [])])];
    byType.set(type, current);
  }
  if (byType.size) out.NSPrivacyAccessedAPITypes = [...byType.values()];
  for (const key of ['NSPrivacyCollectedDataTypes', 'NSPrivacyTrackingDomains']) {
    const seen = new Set();
    const list = [...(a[key] ?? []), ...(b[key] ?? [])].filter(item => {
      const id = JSON.stringify(item);
      if (seen.has(id)) return false;
      seen.add(id);
      return true;
    });
    if (list.length || a[key] !== undefined || b[key] !== undefined) out[key] = list;
  }
  if (a.NSPrivacyTracking !== undefined) out.NSPrivacyTracking = a.NSPrivacyTracking;
  return out;
}

/**
 * The app's Expo config with what the block declares filled in where the app's own config is silent (see the file
 * comment). `privacy`: the capabilities' required-reason pass (index.js applyPrivacyManifest with the plugin's options).
 * Pure; a second run changes nothing.
 */
function applyShellConfig(config, shell, {privacy = manifest => manifest} = {}) {
  const out = {...config, ios: {...(config.ios ?? {})}, android: {...(config.android ?? {})}};
  if (!out.ios.bundleIdentifier) out.ios.bundleIdentifier = shell.ios.bundleIdentifier;
  if (!out.android.package) out.android.package = shell.android.applicationId;
  if (out.version === undefined && shell.raw.version !== undefined) out.version = shell.version;
  if (shell.raw.build !== undefined) {
    if (out.ios.buildNumber === undefined) out.ios.buildNumber = String(shell.build);
    if (out.android.versionCode === undefined) out.android.versionCode = shell.build;
  }
  if (out.orientation === undefined && shell.raw.orientation?.phone) out.orientation = expoOrientation(shell.orientation.phone);
  if (out.ios.supportsTablet === undefined && shell.raw.ios?.devices) out.ios.supportsTablet = shell.ios.devices.includes('tablet');
  let own = {};
  if (shell.assets.privacy) {
    const {parsePlist} = library().shell.format;
    own = parsePlist(shell.assets.privacy.toString('utf8'), 'shell/ios/PrivacyInfo.xcprivacy');
  }
  out.ios.privacyManifests = privacy(mergePrivacy(config.ios?.privacyManifests ?? {}, own));
  return out;
}

const mergeArray = (current, added) => [...new Set([...(Array.isArray(current) ? current : []), ...added])];

/**
 * Info.plist with the shell's platform keys merged in (see the file comment; `shell.own` from shellOwnership decides the
 * display name and the font files). `appInfoPlist` is the app's own Expo config
 * `ios.infoPlist` (what the app asked for, as against the template's and other plugins' defaults): a key it sets is never
 * overridden; any other value of a key the block declares is.
 */
function applyShellInfoPlist(plist, shell, appInfoPlist = {}) {
  const out = {...plist};
  // The block is the app's own declaration, so it wins over a value another plugin or the template wrote (expo-camera's
  // default camera purpose string, the template's status bar key); only the app's own Expo config (`ios.infoPlist`)
  // wins over it.
  const set = (key, value) => {
    if (appInfoPlist[key] === undefined) out[key] = value;
  };
  for (const [key, value] of Object.entries(shell.ios.infoPlist ?? {})) {
    if (Array.isArray(value)) out[key] = mergeArray(out[key], value);
    else set(key, value);
  }
  const own = shell.own ?? {};
  if (own.displayName) set('CFBundleDisplayName', shell.displayName);
  if (shell.localizations?.length) out.CFBundleLocalizations = appInfoPlist.CFBundleLocalizations ?? mergeArray(out.CFBundleLocalizations, shell.localizations);
  if (own.fonts?.length) out.UIAppFonts = mergeArray(out.UIAppFonts, own.fonts.map(font => path.basename(font)));
  if (shell.ios.backup === 'none') set('AstryxBackup', 'none');
  if (shell.ios.httpCache === 'memory') set('AstryxHTTPCache', 'memory');
  if (shell.launchFonts?.length) out.AstryxLaunchFonts = mergeArray(out.AstryxLaunchFonts, shell.launchFonts);
  set('UIViewControllerBasedStatusBarAppearance', true);
  applyLaunchSelection(out, shell, appInfoPlist);
  const schemes = shell.links.map(link => link.scheme);
  const types = Array.isArray(out.CFBundleURLTypes) ? out.CFBundleURLTypes.map(type => ({...type})) : [];
  const present = new Set(types.flatMap(type => type.CFBundleURLSchemes ?? []));
  const missing = schemes.filter(scheme => !present.has(scheme));
  if (missing.length) {
    const name = `${shell.ios.bundleIdentifier}.links`;
    const own = types.find(type => type.CFBundleURLName === name);
    if (own) own.CFBundleURLSchemes = mergeArray(own.CFBundleURLSchemes, missing);
    else types.push({CFBundleURLName: name, CFBundleURLSchemes: missing});
    out.CFBundleURLTypes = types;
  }
  return out;
}

/**
 * The launch-argument module selection (a profile's `launchModules` / `launchArgumentAliases`) in Info.plist, written
 * only with a profile applied; without one, the keys only a profile writes are removed (an earlier profiled prebuild's
 * project), unless the app's own `ios.infoPlist` sets them.
 */
function applyLaunchSelection(out, shell, appInfoPlist = {}) {
  const profiled = (shell.applied ?? []).length > 0;
  const put = (key, value) => {
    if (appInfoPlist[key] !== undefined) return;
    if (value === undefined) delete out[key];
    else out[key] = value;
  };
  put(LAUNCH_MODULES_KEY, profiled && shell.launchModules?.length ? [...shell.launchModules] : undefined);
  put(LAUNCH_ARGUMENTS_KEY, profiled && shell.launchArgumentAliases?.length ? [LAUNCH_ARGUMENT, ...shell.launchArgumentAliases] : undefined);
  if (!profiled) {
    const {profileOnlyKeys} = library().shell.manifest;
    for (const key of profileOnlyKeys()) put(key, undefined);
  }
  return out;
}

const unquote = value => (typeof value === 'string' ? value.replace(/^"(.*)"$/, '$1') : value);
const quote = value => (/^[A-Za-z0-9_./]+$/.test(value) ? value : JSON.stringify(value));

/** Adds one file or folder reference (path relative to ios/) to the app target's Resources phase and the main group, once. */
function addResource(project, phase, mainGroup, relativePath, fileType) {
  const references = project.pbxFileReferenceSection();
  if (Object.values(references).some(ref => typeof ref === 'object' && unquote(ref.path) === relativePath)) return false;
  const name = path.posix.basename(relativePath);
  const fileRef = project.generateUuid();
  const buildFile = project.generateUuid();
  references[fileRef] = {isa: 'PBXFileReference', lastKnownFileType: fileType, name: quote(name), path: quote(relativePath), sourceTree: '"<group>"'};
  references[`${fileRef}_comment`] = name;
  const builds = project.pbxBuildFileSection();
  builds[buildFile] = {isa: 'PBXBuildFile', fileRef, fileRef_comment: name};
  builds[`${buildFile}_comment`] = `${name} in Resources`;
  phase.files.push({value: buildFile, comment: `${name} in Resources`});
  mainGroup.children.push({value: fileRef, comment: name});
  return true;
}

/**
 * The Xcode project (the `xcode` package's project object Expo's withXcodeProject hands over) with the shell's resources
 * in the app target's Resources phase and the main group: each resource folder as a folder reference, the font files
 * `shell.own` adds, and `<projectName>/InfoPlist.xcstrings` when it is copied; and, when the block's icons are written
 * and its set is not "AppIcon", that set as the app icon build setting. A reference already at the same path is left
 * alone. Returns the paths added.
 */
function applyShellXcodeProject(project, shell, {projectName = null} = {}) {
  const own = shell.own ?? {};
  const entries = [
    ...shell.resources.filter(resource => resource.ios === 'folderReference').map(resource => [path.posix.join('..', resource.path), 'folder']),
    ...(own.fonts ?? []).map(font => [path.posix.join('..', font), 'file']),
    ...(own.xcstrings && projectName ? [[`${projectName}/InfoPlist.xcstrings`, 'text.json.xcstrings']] : []),
  ];
  const added = [];
  if (entries.length) {
    const target = project.getTarget('com.apple.product-type.application');
    if (!target) throw new Error('@astryxdesign/react-native: the Xcode project has no application target to add the shell resources to');
    const phase = project.pbxResourcesBuildPhaseObj(target.uuid);
    const mainGroup = project.getPBXGroupByKey(project.getFirstProject().firstProject.mainGroup);
    for (const [relativePath, fileType] of entries) if (addResource(project, phase, mainGroup, relativePath, fileType)) added.push(relativePath);
  }
  if (own.icons && shell.ios.icon !== 'AppIcon') {
    for (const config of Object.values(project.pbxXCBuildConfigurationSection())) {
      if (typeof config === 'object' && config.buildSettings?.ASSETCATALOG_COMPILER_APPICON_NAME !== undefined) config.buildSettings.ASSETCATALOG_COMPILER_APPICON_NAME = quote(shell.ios.icon);
    }
  }
  return added;
}

/** The entitlements plist with the block's `ios.entitlements` merged in: a key the app config's own `ios.entitlements` sets wins; arrays are joined. */
function applyShellEntitlements(entitlements, shell, appEntitlements = {}) {
  const out = {...entitlements};
  for (const [key, value] of Object.entries(shell.ios.entitlements ?? {})) {
    if (appEntitlements[key] !== undefined) continue;
    out[key] = Array.isArray(value) ? mergeArray(out[key], value) : value;
  }
  return out;
}

/** Android strings.xml (Expo's xml2js shape) with `app_name` = the block's display name, when the block sets one. */
function applyShellStrings(strings, shell) {
  if (!(shell.own ?? {}).displayName) return strings;
  const root = JSON.parse(JSON.stringify(strings ?? {}));
  root.resources = root.resources ?? {};
  const list = (root.resources.string = Array.isArray(root.resources.string) ? root.resources.string : []);
  const entry = list.find(item => item?.$?.name === 'app_name');
  if (entry) entry._ = shell.displayName;
  else list.push({$: {name: 'app_name', translatable: 'false'}, _: shell.displayName});
  return root;
}

/**
 * Writes the iOS files under ios/<projectName>/: the app icon sets (each hand-kept `shell/ios/*.appiconset` as is, or
 * the set derived from `astryx.shell.icon`; a set of the same name is replaced exactly, so Expo's placeholder goes) and
 * InfoPlist.xcstrings.
 */
function writeShellIosFiles(iosRoot, projectName, shell) {
  const own = shell.own ?? {};
  const app = path.join(iosRoot, projectName);
  const writeSet = (name, files) => {
    const dir = path.join(app, 'Images.xcassets', name);
    fs.rmSync(dir, {recursive: true, force: true});
    for (const [relative, content] of files) {
      const file = path.join(dir, ...relative.split('/'));
      fs.mkdirSync(path.dirname(file), {recursive: true});
      fs.writeFileSync(file, content);
    }
  };
  if (own.icons) {
    if (shell.icons) writeSet(`${shell.ios.icon}.appiconset`, [...shell.icons.ios]);
    else for (const set of shell.assets.iconSets) writeSet(set.name, set.files);
  }
  if (own.xcstrings) fs.writeFileSync(path.join(app, 'InfoPlist.xcstrings'), shell.assets.xcstrings);
}

/**
 * Writes the generated pre-entry `.astryx/` in the app (shell/entry.js through the generator's own write) with the
 * applied profiles (readShell's `applied`: a profile's `entry` is the one imported), so the app's entry file can import
 * it; returns the generator's counts.
 */
async function writeShellEntry(projectRoot, profiles = []) {
  const shellIndex = library(projectRoot).shell.index;
  const result = await shellIndex.write(projectRoot, {platforms: [shellIndex.ENTRY_DIR], withEntry: true, profiles});
  return result.entry;
}

const attr = (node, name) => node?.$?.[name];

/** The AndroidManifest (Expo's xml2js shape) with the shell's platform entries merged in (see the file comment). */
function applyShellAndroidManifest(manifestRoot, shell) {
  const {DATA_EXTRACTION_RULES} = library().shell.android;
  const root = JSON.parse(JSON.stringify(manifestRoot));
  const manifest = root.manifest;
  const application = (manifest.application = manifest.application ?? [{$: {}}])[0];
  application.$ = application.$ ?? {};
  if (shell.android.backup === 'system') {
    if (application.$['android:allowBackup'] === undefined || application.$['android:allowBackup'] === 'false') application.$['android:allowBackup'] = 'true';
  } else {
    application.$['android:allowBackup'] = 'false';
    if (application.$['android:dataExtractionRules'] === undefined) application.$['android:dataExtractionRules'] = `@xml/${DATA_EXTRACTION_RULES}`;
  }
  if (shell.android.predictiveBack && application.$['android:enableOnBackInvokedCallback'] === undefined) application.$['android:enableOnBackInvokedCallback'] = 'true';
  const metaData = (application['meta-data'] ?? []).map(node => ({...node, $: {...node.$}}));
  const putMeta = (name, value) => {
    if (!metaData.some(node => attr(node, 'android:name') === name)) metaData.push({$: {'android:name': name, 'android:value': value}});
  };
  for (const [name, value] of Object.entries(shell.android.metaData ?? {})) putMeta(name, value);
  if (shell.android.httpCache === 'memory') putMeta(HTTP_CACHE_META, 'memory');
  // The launch-argument module selection (AstryxLaunchModules.kt): replaced by each prebuild with a profile applied, and
  // removed without one (only a profile writes it).
  const {LAUNCH_MODULES_META, LAUNCH_EXTRAS_META} = library().shell.android;
  const profiled = (shell.applied ?? []).length > 0;
  const replaceMeta = (name, value) => {
    const at = metaData.findIndex(node => attr(node, 'android:name') === name);
    if (at >= 0) metaData.splice(at, 1);
    if (value !== undefined) metaData.push({$: {'android:name': name, 'android:value': value}});
  };
  replaceMeta(LAUNCH_MODULES_META, profiled && shell.launchModules?.length ? shell.launchModules.join(',') : undefined);
  replaceMeta(LAUNCH_EXTRAS_META, profiled && shell.launchArgumentAliases?.length ? [LAUNCH_ARGUMENT, ...shell.launchArgumentAliases].join(',') : undefined);
  if (metaData.length) application['meta-data'] = metaData;
  else delete application['meta-data'];
  const main = (application.activity ?? []).find(activity => /\.MainActivity$/.test(attr(activity, 'android:name') ?? ''));
  if (main && shell.links.length) {
    main['intent-filter'] = main['intent-filter'] ?? [];
    for (const link of shell.links) {
      const data = [{$: {'android:scheme': link.scheme}}, ...link.hosts.map(host => ({$: {'android:host': host}}))];
      const same = main['intent-filter'].some(filter => JSON.stringify((filter.data ?? []).map(node => node.$)) === JSON.stringify(data.map(node => node.$)));
      if (same) continue;
      main['intent-filter'].push({
        action: [{$: {'android:name': 'android.intent.action.VIEW'}}],
        category: [{$: {'android:name': 'android.intent.category.DEFAULT'}}, {$: {'android:name': 'android.intent.category.BROWSABLE'}}],
        data,
      });
    }
  }
  return root;
}

/** The extensions the copied resource folders keep uncompressed (`resources[].android.noCompress`). */
function shellNoCompress(shell) {
  return [...new Set(shell.resources.filter(resource => resource.android.assets !== false).flatMap(resource => resource.android.noCompress ?? []))].sort();
}

/** app/build.gradle with the plugin's `androidResources.noCompress` block for the resource folders (replaced each run). */
function applyShellAppBuildGradle(text, shell) {
  const lines = text.split('\n');
  const start = lines.findIndex(line => line.includes(`${NO_COMPRESS_MARK} begin`));
  const end = lines.findIndex(line => line.includes(`${NO_COMPRESS_MARK} end`));
  const rest = start >= 0 && end > start ? [...lines.slice(0, start), ...lines.slice(end + 1)] : lines;
  const extensions = shellNoCompress(shell);
  if (!extensions.length) return rest.join('\n');
  const at = rest.findIndex(line => /^android\s*\{\s*$/.test(line));
  if (at < 0) throw new Error('@astryxdesign/react-native: app/build.gradle has no top-level `android {` block for the shell resources\' noCompress list');
  rest.splice(at + 1, 0, `    ${NO_COMPRESS_MARK} begin`, '    androidResources {', `        noCompress += [${extensions.map(ext => JSON.stringify(ext).replace(/"/g, "'")).join(', ')}]`, '    }', `    ${NO_COMPRESS_MARK} end`);
  return rest.join('\n');
}

/**
 * Writes the Android files: each resource folder under `app/src/main/assets/<name>/` (the folder replaced exactly, so a
 * file removed from the app goes too), the font files `shell.own` adds under `assets/fonts/`, the launcher icons when
 * `shell.own.icons` (the template's `ic_launcher*` removed first) and, for `android.backup: none`, the data-extraction
 * rules file (written when absent).
 */
function writeShellAndroidFiles(androidRoot, shell) {
  const {DATA_EXTRACTION_RULES, DATA_EXTRACTION_RULES_XML} = library().shell.android;
  for (const resource of shell.resources.filter(entry => entry.android.assets !== false)) {
    const name = path.basename(resource.path);
    const dir = path.join(androidRoot, 'app', 'src', 'main', 'assets', name);
    fs.rmSync(dir, {recursive: true, force: true});
    for (const [relative, content] of resource.files) {
      const file = path.join(dir, ...relative.split('/'));
      fs.mkdirSync(path.dirname(file), {recursive: true});
      fs.writeFileSync(file, content);
    }
  }
  const own = shell.own ?? {};
  const main = path.join(androidRoot, 'app', 'src', 'main');
  for (const font of own.fonts ?? []) {
    const file = path.join(main, 'assets', 'fonts', path.basename(font));
    fs.mkdirSync(path.dirname(file), {recursive: true});
    fs.copyFileSync(path.join(shell.projectRoot ?? '', font), file);
  }
  if (own.icons) {
    // The template's launcher icons go first: its ic_launcher.webp beside a copied ic_launcher.png is a duplicate
    // resource, and its adaptive XML names a foreground the app may not have.
    const res = path.join(main, 'res');
    for (const folder of fs.existsSync(res) ? fs.readdirSync(res).filter(name => /^mipmap-/.test(name)) : []) {
      for (const name of fs.readdirSync(path.join(res, folder))) if (/^ic_launcher/.test(name)) fs.rmSync(path.join(res, folder, name));
    }
    const files = shell.icons ? [...shell.icons.android] : shell.assets.mipmaps;
    for (const [relative, content] of files) {
      const file = path.join(res, ...relative.split('/'));
      fs.mkdirSync(path.dirname(file), {recursive: true});
      fs.writeFileSync(file, content);
    }
  }
  if (shell.android.backup !== 'system') {
    const file = path.join(androidRoot, 'app', 'src', 'main', 'res', 'xml', `${DATA_EXTRACTION_RULES}.xml`);
    if (!fs.existsSync(file)) {
      fs.mkdirSync(path.dirname(file), {recursive: true});
      fs.writeFileSync(file, DATA_EXTRACTION_RULES_XML);
    }
  }
}

module.exports = {readShell, readShellAssets, declaredWithProfiles, applyLaunchSelection, LAUNCH_MODULES_KEY, LAUNCH_ARGUMENTS_KEY, shellOwnership, applyShellConfig, applyShellInfoPlist, applyShellEntitlements, applyShellXcodeProject, applyShellAndroidManifest, applyShellStrings, applyShellAppBuildGradle, writeShellAndroidFiles, writeShellIosFiles, writeShellEntry, shellNoCompress, expoOrientation, mergePrivacy, HTTP_CACHE_META, NO_COMPRESS_MARK};
