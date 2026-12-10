// Copyright (c) Meta Platforms, Inc. and affiliates.

// The `astryx.shell` takeover for Expo-prebuilt apps (plugin/shell.js; the generator's readers are the library's): what it reads from the app's package.json, what
// it writes to Info.plist, the Xcode project, the Android manifest, app/build.gradle and the Android files; that a value
// the app already has wins; and that running it twice changes nothing. Run: node --test plugin/.
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const {readShell, shellOwnership, applyShellConfig, applyShellInfoPlist, applyShellEntitlements, applyShellXcodeProject, applyShellAndroidManifest, applyShellStrings, applyShellAppBuildGradle, writeShellAndroidFiles, writeShellIosFiles, expoOrientation, HTTP_CACHE_META} = require('./shell');
// The library beside this package in the repository: its shell generator's PNG writer and font fixtures.
const LIBRARY_SHELL = path.join(__dirname, '..', '..', 'react-native', 'platform', 'shell');
const {encodePng} = require(path.join(LIBRARY_SHELL, 'png'));
const {staticFont} = require(path.join(LIBRARY_SHELL, 'fonts.fixtures.cjs'));

/** A throwaway app folder: package.json with `astryx` (`shell` given), a viewer folder and a Figtree face. */
function app(shell, {capabilities = ['web']} = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-shell-takeover-'));
  fs.mkdirSync(path.join(root, 'bundles', 'viewer', 'assets'), {recursive: true});
  fs.writeFileSync(path.join(root, 'bundles', 'viewer', 'index.html'), '<!doctype html>');
  fs.writeFileSync(path.join(root, 'bundles', 'viewer', 'assets', 'app.js'), 'x');
  fs.writeFileSync(path.join(root, 'bundles', 'viewer', '.hidden'), 'skip');
  fs.mkdirSync(path.join(root, 'assets', 'fonts'), {recursive: true});
  fs.writeFileSync(path.join(root, 'assets', 'fonts', 'Figtree-Regular.ttf'), staticFont({family: 'Figtree', postScriptName: 'Figtree-Regular'}));
  const pkg = {name: 'fixture', astryx: {capabilities}};
  if (shell !== undefined) pkg.astryx.shell = shell;
  fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify(pkg));
  test.after(() => fs.rmSync(root, {recursive: true, force: true}));
  return root;
}

const SHELL = {
  name: 'Fixture',
  fonts: ['assets/fonts/*.ttf'],
  resources: [{path: 'bundles/viewer'}],
  links: [{scheme: 'fixture'}],
  ios: {bundleIdentifier: 'org.example.fixture', backup: 'none', httpCache: 'memory', infoPlist: {ITSAppUsesNonExemptEncryption: false, AstryxCrashReports: true}},
  android: {applicationId: 'org.example.fixture', httpCache: 'memory', metaData: {'org.astryx.platform.cleartextPolicy': 'disabled'}},
};

test('no astryx.shell block: nothing to take over', () => {
  assert.equal(readShell(app(undefined)), null);
  assert.equal(readShell(path.join(os.tmpdir(), 'astryx-no-such-app')), null);
});

test('reads the block by the generator\'s rules, with the resource files and the launch faces', () => {
  const shell = readShell(app(SHELL));
  assert.equal(shell.ios.backup, 'none');
  assert.equal(shell.android.backup, 'none'); // the generator's default
  assert.deepEqual(shell.launchFonts, ['Figtree-Regular']);
  assert.deepEqual(shell.resources[0].files.map(([relative]) => relative), ['assets/app.js', 'index.html']);
  assert.deepEqual(shell.resources[0].android.noCompress, ['html', 'js']);
  assert.throws(() => readShell(app({...SHELL, ios: {...SHELL.ios, nope: 1}})), /nope/);
});

test('Info.plist: the shell keys, launch faces, link scheme and view-controller status bar; the block beats defaults, the app\'s Expo config beats the block', () => {
  const shell = readShell(app(SHELL));
  const template = {UIViewControllerBasedStatusBarAppearance: false, CFBundleURLTypes: [{CFBundleURLSchemes: ['expo-app']}], AstryxCrashReports: false};
  const out = applyShellInfoPlist(template, shell, {});
  assert.equal(out.AstryxBackup, 'none');
  assert.equal(out.AstryxHTTPCache, 'memory');
  assert.deepEqual(out.AstryxLaunchFonts, ['Figtree-Regular']);
  assert.equal(out.ITSAppUsesNonExemptEncryption, false);
  assert.equal(out.AstryxCrashReports, true, 'the block wins over a template or another plugin\'s value');
  assert.equal(out.UIViewControllerBasedStatusBarAppearance, true, 'the template default is replaced');
  assert.deepEqual(out.CFBundleURLTypes, [{CFBundleURLSchemes: ['expo-app']}, {CFBundleURLName: 'org.example.fixture.links', CFBundleURLSchemes: ['fixture']}]);
  assert.deepEqual(applyShellInfoPlist(out, shell, {}), out, 'idempotent');
  // The app's own Expo config wins over the block (a purpose string, the status bar key).
  assert.equal(applyShellInfoPlist({AstryxCrashReports: false}, shell, {AstryxCrashReports: false}).AstryxCrashReports, false);
  assert.equal(applyShellInfoPlist({NSCameraUsageDescription: 'Allow $(PRODUCT_NAME) to access your camera'}, readShell(app({...SHELL, ios: {...SHELL.ios, infoPlist: {NSCameraUsageDescription: 'Scan documents'}}})), {}).NSCameraUsageDescription, 'Scan documents');
  // The app's own Expo config sets the status bar key: kept.
  assert.equal(applyShellInfoPlist(template, shell, {UIViewControllerBasedStatusBarAppearance: false}).UIViewControllerBasedStatusBarAppearance, false);
  // A scheme already declared elsewhere adds no URL type.
  assert.deepEqual(applyShellInfoPlist({CFBundleURLTypes: [{CFBundleURLSchemes: ['fixture']}]}, shell, {}).CFBundleURLTypes, [{CFBundleURLSchemes: ['fixture']}]);
});

test('Info.plist: system backup and disk cache write nothing', () => {
  const shell = readShell(app({...SHELL, ios: {bundleIdentifier: 'org.example.fixture'}, fonts: [], links: []}));
  const out = applyShellInfoPlist({}, shell, {});
  assert.equal(out.AstryxBackup, undefined);
  assert.equal(out.AstryxHTTPCache, undefined);
  assert.equal(out.AstryxLaunchFonts, undefined);
  assert.equal(out.CFBundleURLTypes, undefined);
});

/** The slice of the `xcode` package's project object the takeover uses. */
function project() {
  let next = 0;
  const objects = {PBXFileReference: {}, PBXBuildFile: {}, phase: {files: []}, main: {children: []}};
  return {
    objects,
    pbxFileReferenceSection: () => objects.PBXFileReference,
    pbxBuildFileSection: () => objects.PBXBuildFile,
    getTarget: type => (type === 'com.apple.product-type.application' ? {uuid: 'TARGET'} : null),
    pbxResourcesBuildPhaseObj: uuid => (uuid === 'TARGET' ? objects.phase : null),
    getFirstProject: () => ({firstProject: {mainGroup: 'MAIN'}}),
    getPBXGroupByKey: key => (key === 'MAIN' ? objects.main : null),
    generateUuid: () => `UUID${++next}`,
  };
}

test('Xcode project: each resource folder as a folder reference in Resources, once', () => {
  const shell = readShell(app(SHELL));
  const xcode = project();
  assert.deepEqual(applyShellXcodeProject(xcode, shell), ['../bundles/viewer']);
  const [ref] = Object.values(xcode.objects.PBXFileReference).filter(value => typeof value === 'object');
  assert.deepEqual(ref, {isa: 'PBXFileReference', lastKnownFileType: 'folder', name: 'viewer', path: '../bundles/viewer', sourceTree: '"<group>"'});
  assert.equal(xcode.objects.phase.files.length, 1);
  assert.equal(xcode.objects.main.children.length, 1);
  assert.deepEqual(applyShellXcodeProject(xcode, shell), [], 'a second run adds nothing');
  assert.equal(xcode.objects.phase.files.length, 1);
});

const manifest = () => ({
  manifest: {
    application: [{$: {'android:name': '.MainApplication', 'android:allowBackup': 'true'}, activity: [{$: {'android:name': '.MainActivity'}, 'intent-filter': [{action: [{$: {'android:name': 'android.intent.action.MAIN'}}]}]}]}],
  },
});

test('Android manifest: no backup + rules, the cache and declared meta-data, the link filter; idempotent', () => {
  const shell = readShell(app({...SHELL, android: {...SHELL.android, predictiveBack: true}}));
  const out = applyShellAndroidManifest(manifest(), shell);
  const application = out.manifest.application[0];
  assert.equal(application.$['android:allowBackup'], 'false');
  assert.equal(application.$['android:dataExtractionRules'], '@xml/astryx_data_extraction_rules');
  assert.equal(application.$['android:enableOnBackInvokedCallback'], 'true');
  assert.deepEqual(application['meta-data'].map(node => [node.$['android:name'], node.$['android:value']]), [['org.astryx.platform.cleartextPolicy', 'disabled'], [HTTP_CACHE_META, 'memory']]);
  const filters = application.activity[0]['intent-filter'];
  assert.equal(filters.length, 2);
  assert.deepEqual(filters[1].data, [{$: {'android:scheme': 'fixture'}}]);
  assert.deepEqual(applyShellAndroidManifest(out, shell), out, 'idempotent');
});

test('Android manifest: system backup keeps backup on; an app meta-data value wins', () => {
  const shell = readShell(app({...SHELL, android: {...SHELL.android, backup: 'system'}}));
  const root = manifest();
  root.manifest.application[0]['meta-data'] = [{$: {'android:name': HTTP_CACHE_META, 'android:value': 'disk'}}];
  const application = applyShellAndroidManifest(root, shell).manifest.application[0];
  assert.equal(application.$['android:allowBackup'], 'true');
  assert.equal(application.$['android:dataExtractionRules'], undefined);
  assert.equal(application['meta-data'].find(node => node.$['android:name'] === HTTP_CACHE_META).$['android:value'], 'disk');
});

test('app/build.gradle: one noCompress block for the folders, replaced on a re-run', () => {
  const shell = readShell(app(SHELL));
  const gradle = 'apply plugin: "com.android.application"\n\nandroid {\n    namespace "x"\n}\n';
  const once = applyShellAppBuildGradle(gradle, shell);
  assert.match(once, /androidResources \{\n {8}noCompress \+= \['html', 'js'\]\n {4}\}/);
  assert.equal(applyShellAppBuildGradle(once, shell), once);
  assert.throws(() => applyShellAppBuildGradle('plugins {}\n', shell), /android \{/);
});

test('Android files: the folder under assets/<name>/ (replaced exactly) and the extraction rules', () => {
  const shell = readShell(app(SHELL));
  const androidRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-shell-android-'));
  test.after(() => fs.rmSync(androidRoot, {recursive: true, force: true}));
  const stale = path.join(androidRoot, 'app/src/main/assets/viewer/stale.js');
  fs.mkdirSync(path.dirname(stale), {recursive: true});
  fs.writeFileSync(stale, 'old');
  writeShellAndroidFiles(androidRoot, shell);
  assert.equal(fs.readFileSync(path.join(androidRoot, 'app/src/main/assets/viewer/index.html'), 'utf8'), '<!doctype html>');
  assert.ok(fs.existsSync(path.join(androidRoot, 'app/src/main/assets/viewer/assets/app.js')));
  assert.ok(!fs.existsSync(stale), 'a file gone from the app is gone from assets');
  assert.ok(!fs.existsSync(path.join(androidRoot, 'app/src/main/assets/viewer/.hidden')));
  assert.match(fs.readFileSync(path.join(androidRoot, 'app/src/main/res/xml/astryx_data_extraction_rules.xml'), 'utf8'), /<cloud-backup>/);
});

// ---- The rest of the block under Expo: identity, display name, icon, fonts, privacy, strings, entitlements ----------

/** A solid opaque size² image. */
function solid(size, rgb = [10, 120, 200]) {
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i += 1) data.set([...rgb, 255], i * 4);
  return {width: size, height: size, data};
}

/** The app's shell/ folder: an AppIcon + AppIconDev set, adaptive launcher icons, a privacy manifest, localized strings. */
function withShellFolder(root) {
  const put = (rel, content) => {
    fs.mkdirSync(path.dirname(path.join(root, rel)), {recursive: true});
    fs.writeFileSync(path.join(root, rel), content);
  };
  for (const set of ['AppIcon', 'AppIconDev']) {
    put(`shell/ios/${set}.appiconset/Contents.json`, '{"images":[{"filename":"AppIcon.png","idiom":"universal","platform":"ios","size":"1024x1024"}]}');
    put(`shell/ios/${set}.appiconset/AppIcon.png`, `png-${set}`);
  }
  put('shell/ios/LaunchScreen.storyboard', '<storyboard/>');
  put('shell/ios/InfoPlist.xcstrings', '{"sourceLanguage":"en","strings":{}}');
  put('shell/ios/PrivacyInfo.xcprivacy', '<?xml version="1.0" encoding="UTF-8"?>\n<plist version="1.0"><dict><key>NSPrivacyAccessedAPITypes</key><array><dict><key>NSPrivacyAccessedAPIType</key><string>NSPrivacyAccessedAPICategoryFileTimestamp</string><key>NSPrivacyAccessedAPITypeReasons</key><array><string>C617.1</string></array></dict></array><key>NSPrivacyTracking</key><false/></dict></plist>');
  for (const density of ['mdpi', 'xxxhdpi']) for (const name of ['ic_launcher', 'ic_launcher_round', 'ic_launcher_foreground']) put(`shell/android/res/mipmap-${density}/${name}.png`, `${density}-${name}`);
  put('shell/android/res/mipmap-anydpi-v26/ic_launcher.xml', '<adaptive-icon/>');
  put('shell/android/res/values/colors.xml', '<resources/>'); // not a launcher icon: left alone
  return root;
}

const FULL = {...SHELL, displayName: 'Fixture App', localizations: ['en', 'fr'], ios: {...SHELL.ios, entitlements: {'com.apple.developer.associated-domains': ['applinks:example.org']}}};

test('reads the app\'s shell/ folder: the icon sets, launcher icons, privacy manifest and localized strings', () => {
  const shell = readShell(withShellFolder(app(FULL)));
  assert.deepEqual(shell.assets.iconSets.map(set => set.name), ['AppIcon.appiconset', 'AppIconDev.appiconset']);
  assert.deepEqual(shell.assets.mipmaps.map(([relative]) => relative), ['mipmap-anydpi-v26/ic_launcher.xml', 'mipmap-mdpi/ic_launcher.png', 'mipmap-mdpi/ic_launcher_foreground.png', 'mipmap-mdpi/ic_launcher_round.png', 'mipmap-xxxhdpi/ic_launcher.png', 'mipmap-xxxhdpi/ic_launcher_foreground.png', 'mipmap-xxxhdpi/ic_launcher_round.png']);
  assert.ok(shell.assets.privacy && shell.assets.xcstrings);
  assert.equal(shell.icons, null);
  assert.equal(shell.raw.displayName, 'Fixture App');
});

test('astryx.shell.icon: derived by the generator\'s code; hand-kept sets beside it fail as the generator does', () => {
  const root = app({...SHELL, icon: 'assets/icon.png'});
  fs.writeFileSync(path.join(root, 'assets', 'icon.png'), encodePng(solid(1024), {alpha: false}));
  const shell = readShell(root);
  assert.deepEqual([...shell.icons.ios.keys()], ['Contents.json', 'AppIcon-1024.png']);
  assert.ok(shell.icons.android.has('mipmap-xxxhdpi/ic_launcher.png'));
  withShellFolder(root);
  assert.throws(() => readShell(root), /AppIcon\.appiconset exists/);
});

test('ownership: an icon, expo-font files and locales in the app\'s Expo config win; the display name only when the block sets one', () => {
  const shell = readShell(withShellFolder(app(FULL)));
  const own = shellOwnership(shell, {});
  assert.equal(own.icons, true);
  assert.deepEqual(own.fonts, ['assets/fonts/Figtree-Regular.ttf']);
  assert.equal(own.xcstrings, true);
  assert.equal(own.displayName, true);
  for (const config of [{icon: './assets/icon.png'}, {ios: {icon: './a.png'}}, {android: {adaptiveIcon: {foregroundImage: './f.png'}}}, {android: {icon: './a.png'}}]) assert.equal(shellOwnership(shell, config).icons, false, JSON.stringify(config));
  assert.deepEqual(shellOwnership(shell, {plugins: [['expo-font', {fonts: ['./assets/fonts/Figtree-Regular.ttf']}]]}).fonts, [], 'a file expo-font lists by name is not added twice');
  assert.deepEqual(shellOwnership(shell, {plugins: ['expo-font', ['expo-font', {fonts: ['./other/Inter.ttf']}]]}).fonts, ['assets/fonts/Figtree-Regular.ttf']);
  assert.equal(shellOwnership(shell, {locales: {fr: './fr.json'}}).xcstrings, false);
  assert.equal(shellOwnership(readShell(app(SHELL)), {}).displayName, false, 'the generator\'s default (the name) is not a declared display name');
  assert.equal(shellOwnership(readShell(app(SHELL)), {}).icons, false, 'no icon anywhere: nothing to write');
});

test('Expo config: identity, version and build, orientation and devices only where the app\'s config is silent; idempotent', () => {
  const shell = readShell(app({...SHELL, version: '2.1', build: 42, orientation: {phone: ['portrait']}, ios: {...SHELL.ios, devices: ['phone']}}));
  const filled = applyShellConfig({name: 'Fixture'}, shell);
  assert.equal(filled.ios.bundleIdentifier, 'org.example.fixture');
  assert.equal(filled.android.package, 'org.example.fixture');
  assert.equal(filled.version, '2.1');
  assert.equal(filled.ios.buildNumber, '42');
  assert.equal(filled.android.versionCode, 42);
  assert.equal(filled.orientation, 'portrait');
  assert.equal(filled.ios.supportsTablet, false);
  assert.deepEqual(applyShellConfig(filled, shell), filled, 'idempotent');
  const app_ = {version: '9.0', orientation: 'default', ios: {bundleIdentifier: 'com.example.host', buildNumber: '7', supportsTablet: true}, android: {package: 'com.example.host', versionCode: 7}};
  const kept = applyShellConfig(app_, shell);
  for (const [key, value] of [['version', '9.0'], ['orientation', 'default']]) assert.equal(kept[key], value);
  assert.deepEqual([kept.ios.bundleIdentifier, kept.ios.buildNumber, kept.ios.supportsTablet, kept.android.package, kept.android.versionCode], ['com.example.host', '7', true, 'com.example.host', 7]);
  // A block without version/build/orientation/devices declares none: the generator's defaults are not written.
  const bare = applyShellConfig({}, readShell(app(SHELL)));
  for (const value of [bare.version, bare.ios.buildNumber, bare.android.versionCode, bare.orientation, bare.ios.supportsTablet]) assert.equal(value, undefined);
  assert.deepEqual([expoOrientation(['portrait']), expoOrientation(['portrait', 'portrait-upside-down']), expoOrientation(['landscape-left']), expoOrientation(['portrait', 'landscape-left'])], ['portrait', 'portrait', 'landscape', 'default']);
});

test('Expo config: the privacy manifest = the app\'s shell/ios file + the app config\'s own + the capabilities\' reasons', () => {
  const shell = readShell(withShellFolder(app(FULL)));
  const privacy = manifest => ({...manifest, NSPrivacyAccessedAPITypes: [...manifest.NSPrivacyAccessedAPITypes, {NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategoryDiskSpace', NSPrivacyAccessedAPITypeReasons: ['E174.1']}]});
  const config = {ios: {privacyManifests: {NSPrivacyAccessedAPITypes: [{NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategoryFileTimestamp', NSPrivacyAccessedAPITypeReasons: ['3B52.1']}], NSPrivacyTracking: true}}};
  const out = applyShellConfig(config, shell, {privacy}).ios.privacyManifests;
  assert.deepEqual(out.NSPrivacyAccessedAPITypes[0], {NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategoryFileTimestamp', NSPrivacyAccessedAPITypeReasons: ['3B52.1', 'C617.1']});
  assert.equal(out.NSPrivacyTracking, true, 'the app config\'s value wins');
  assert.equal(out.NSPrivacyAccessedAPITypes.at(-1).NSPrivacyAccessedAPIType, 'NSPrivacyAccessedAPICategoryDiskSpace');
  // Through the real required-reason pass (index.js), a second run adds nothing.
  const {applyPrivacyManifest} = require('./core').library().plugin;
  const real = manifest => applyPrivacyManifest(manifest, {capabilities: ['web']}, {});
  const once = applyShellConfig({}, shell, {privacy: real});
  assert.deepEqual(applyShellConfig(once, shell, {privacy: real}).ios.privacyManifests, once.ios.privacyManifests);
});

test('Info.plist: the display name (the app\'s own wins), localizations and the font files', () => {
  const shell = readShell(withShellFolder(app(FULL)));
  shell.own = shellOwnership(shell, {});
  const out = applyShellInfoPlist({CFBundleDisplayName: 'Fixture', UIAppFonts: ['Other.ttf']}, shell, {});
  assert.equal(out.CFBundleDisplayName, 'Fixture App');
  assert.deepEqual(out.CFBundleLocalizations, ['en', 'fr']);
  assert.deepEqual(out.UIAppFonts, ['Other.ttf', 'Figtree-Regular.ttf']);
  assert.deepEqual(applyShellInfoPlist(out, shell, {}), out, 'idempotent');
  assert.equal(applyShellInfoPlist({CFBundleDisplayName: 'Mine'}, shell, {CFBundleDisplayName: 'Mine'}).CFBundleDisplayName, 'Mine');
  assert.deepEqual(applyShellInfoPlist({CFBundleLocalizations: ['de']}, shell, {CFBundleLocalizations: ['de']}).CFBundleLocalizations, ['de']);
});

test('entitlements: merged; a key the app config sets wins', () => {
  const shell = readShell(app(FULL));
  assert.deepEqual(applyShellEntitlements({'aps-environment': 'development'}, shell, {}), {'aps-environment': 'development', 'com.apple.developer.associated-domains': ['applinks:example.org']});
  assert.deepEqual(applyShellEntitlements({'com.apple.developer.associated-domains': ['applinks:a.org']}, shell, {}), {'com.apple.developer.associated-domains': ['applinks:a.org', 'applinks:example.org']});
  assert.deepEqual(applyShellEntitlements({'com.apple.developer.associated-domains': ['applinks:mine.org']}, shell, {'com.apple.developer.associated-domains': ['applinks:mine.org']}), {'com.apple.developer.associated-domains': ['applinks:mine.org']});
});

test('Xcode project: the font files and InfoPlist.xcstrings as resources; a non-default icon set as the app icon setting', () => {
  const shell = readShell(withShellFolder(app({...FULL, ios: {...FULL.ios, icon: 'AppIconDev'}})));
  shell.own = shellOwnership(shell, {});
  const xcode = project();
  const configs = {A: {buildSettings: {ASSETCATALOG_COMPILER_APPICON_NAME: 'AppIcon'}}, A_comment: 'Debug', B: {buildSettings: {PRODUCT_NAME: 'x'}}};
  xcode.pbxXCBuildConfigurationSection = () => configs;
  assert.deepEqual(applyShellXcodeProject(xcode, shell, {projectName: 'Fixture'}), ['../bundles/viewer', '../assets/fonts/Figtree-Regular.ttf', 'Fixture/InfoPlist.xcstrings']);
  const types = Object.values(xcode.objects.PBXFileReference).filter(value => typeof value === 'object').map(ref => [ref.path, ref.lastKnownFileType]);
  assert.deepEqual(types, [['../bundles/viewer', 'folder'], ['"../assets/fonts/Figtree-Regular.ttf"', 'file'], ['Fixture/InfoPlist.xcstrings', 'text.json.xcstrings']]);
  assert.equal(configs.A.buildSettings.ASSETCATALOG_COMPILER_APPICON_NAME, 'AppIconDev');
  assert.equal(configs.B.buildSettings.ASSETCATALOG_COMPILER_APPICON_NAME, undefined);
  assert.deepEqual(applyShellXcodeProject(xcode, shell, {projectName: 'Fixture'}), [], 'a second run adds nothing');
});

test('Android strings: app_name = the block\'s display name, only when it sets one', () => {
  const shell = readShell(app(FULL));
  shell.own = shellOwnership(shell, {});
  const strings = {resources: {string: [{$: {name: 'app_name'}, _: 'Fixture'}, {$: {name: 'expo_runtime_version'}, _: '1'}]}};
  const out = applyShellStrings(strings, shell);
  assert.equal(out.resources.string[0]._, 'Fixture App');
  assert.equal(out.resources.string[1]._, '1');
  assert.deepEqual(applyShellStrings(out, shell), out);
  assert.deepEqual(applyShellStrings({resources: {}}, shell).resources.string, [{$: {name: 'app_name', translatable: 'false'}, _: 'Fixture App'}]);
  const plain = readShell(app(SHELL));
  plain.own = shellOwnership(plain, {});
  assert.deepEqual(applyShellStrings(strings, plain), strings);
});

test('iOS files: the hand-kept icon sets as is over Expo\'s placeholder, InfoPlist.xcstrings; nothing when the app config names an icon', () => {
  const shell = readShell(withShellFolder(app(FULL)));
  shell.own = shellOwnership(shell, {});
  const ios = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-shell-ios-'));
  test.after(() => fs.rmSync(ios, {recursive: true, force: true}));
  const placeholder = path.join(ios, 'Fixture/Images.xcassets/AppIcon.appiconset/App-Icon-1024x1024@1x.png');
  fs.mkdirSync(path.dirname(placeholder), {recursive: true});
  fs.writeFileSync(placeholder, 'expo');
  fs.writeFileSync(path.join(ios, 'Fixture/Images.xcassets/Contents.json'), '{}');
  writeShellIosFiles(ios, 'Fixture', shell);
  assert.ok(!fs.existsSync(placeholder), 'Expo\'s placeholder set is replaced exactly');
  assert.equal(fs.readFileSync(path.join(ios, 'Fixture/Images.xcassets/AppIcon.appiconset/AppIcon.png'), 'utf8'), 'png-AppIcon');
  assert.equal(fs.readFileSync(path.join(ios, 'Fixture/Images.xcassets/AppIconDev.appiconset/AppIcon.png'), 'utf8'), 'png-AppIconDev');
  assert.equal(fs.readFileSync(path.join(ios, 'Fixture/Images.xcassets/Contents.json'), 'utf8'), '{}', 'the catalog itself is left alone');
  assert.ok(fs.existsSync(path.join(ios, 'Fixture/InfoPlist.xcstrings')));
  // The app config names its own icon: Expo's set stays.
  const theirs = readShell(withShellFolder(app(FULL)));
  theirs.own = shellOwnership(theirs, {icon: './assets/icon.png'});
  const ios2 = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-shell-ios-'));
  test.after(() => fs.rmSync(ios2, {recursive: true, force: true}));
  fs.mkdirSync(path.join(ios2, 'Fixture'), {recursive: true});
  writeShellIosFiles(ios2, 'Fixture', theirs);
  assert.ok(!fs.existsSync(path.join(ios2, 'Fixture/Images.xcassets')));
});

test('iOS files: the set derived from astryx.shell.icon', () => {
  const root = app({...SHELL, icon: 'assets/icon.png'});
  fs.writeFileSync(path.join(root, 'assets', 'icon.png'), encodePng(solid(1024), {alpha: false}));
  const shell = readShell(root);
  shell.own = shellOwnership(shell, {});
  const ios = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-shell-ios-'));
  test.after(() => fs.rmSync(ios, {recursive: true, force: true}));
  writeShellIosFiles(ios, 'Fixture', shell);
  assert.deepEqual(fs.readdirSync(path.join(ios, 'Fixture/Images.xcassets/AppIcon.appiconset')).sort(), ['AppIcon-1024.png', 'Contents.json']);
});

test('Android files: the font files, the launcher icons as is after the template\'s ic_launcher* go; other resources stay', () => {
  const shell = readShell(withShellFolder(app(FULL)));
  shell.own = shellOwnership(shell, {});
  const androidRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-shell-android-'));
  test.after(() => fs.rmSync(androidRoot, {recursive: true, force: true}));
  const res = path.join(androidRoot, 'app/src/main/res');
  for (const rel of ['mipmap-hdpi/ic_launcher.webp', 'mipmap-mdpi/ic_launcher.webp', 'mipmap-mdpi/ic_launcher_monochrome.webp', 'mipmap-anydpi-v26/ic_launcher_round.xml', 'mipmap-mdpi/other.png', 'values/colors.xml']) {
    fs.mkdirSync(path.dirname(path.join(res, rel)), {recursive: true});
    fs.writeFileSync(path.join(res, rel), 'template');
  }
  writeShellAndroidFiles(androidRoot, shell);
  const list = dir => fs.readdirSync(path.join(res, dir)).sort();
  assert.deepEqual(list('mipmap-mdpi'), ['ic_launcher.png', 'ic_launcher_foreground.png', 'ic_launcher_round.png', 'other.png']);
  assert.deepEqual(list('mipmap-hdpi'), [], 'a density the app does not ship loses the template icon (no stale launcher bitmap)');
  assert.deepEqual(list('mipmap-anydpi-v26'), ['ic_launcher.xml']);
  assert.equal(fs.readFileSync(path.join(res, 'mipmap-xxxhdpi/ic_launcher.png'), 'utf8'), 'xxxhdpi-ic_launcher');
  assert.equal(fs.readFileSync(path.join(res, 'values/colors.xml'), 'utf8'), 'template');
  assert.ok(fs.existsSync(path.join(androidRoot, 'app/src/main/assets/fonts/Figtree-Regular.ttf')));
  writeShellAndroidFiles(androidRoot, shell);
  assert.deepEqual(list('mipmap-mdpi'), ['ic_launcher.png', 'ic_launcher_foreground.png', 'ic_launcher_round.png', 'other.png'], 'idempotent');
});

// Profiles under Expo: ASTRYX_SHELL_PROFILE at prebuild applies the block's profiles by the generator's rules
// (shell/manifest.js selectedProfiles + normalizeShell), with the testing profile's launch-argument selection written for
// the Expo host; unset, nothing changes.
const PROFILED = {
  ...SHELL,
  entry: 'index.app',
  launchModule: 'FixtureApp',
  profiles: {
    dev: {displayName: 'Fixture Dev', ios: {icon: 'AppIconDev'}},
    testing: {
      entry: 'index.testing',
      launchModules: ['FixtureMock', 'FixturePerf'],
      launchArgumentAliases: ['FixtureModule'],
      ios: {infoPlist: {AstryxCrashReportsTestTrigger: true}},
      android: {metaData: {'org.astryx.platform.imagePipeline': 'disabled'}},
    },
  },
};
const launchMeta = out => Object.fromEntries((out.manifest.application[0]['meta-data'] ?? []).map(node => [node.$['android:name'], node.$['android:value']]).filter(([name]) => /launchModule/.test(name)));

test('profiles: unset (or empty) ASTRYX_SHELL_PROFILE applies the base block and writes no launch selection', () => {
  for (const env of [{}, {ASTRYX_SHELL_PROFILE: ''}, {ASTRYX_SHELL_PROFILE: ' , '}]) {
    const shell = readShell(app(PROFILED), ['web'], {env});
    assert.deepEqual(shell.applied, []);
    assert.equal(shell.entry, 'index.app');
    const plist = applyShellInfoPlist({}, shell, {});
    assert.equal(plist.AstryxLaunchModules, undefined);
    assert.equal(plist.AstryxLaunchModuleArguments, undefined);
    assert.equal(plist.AstryxLaunchModule, undefined, 'the default module stays Expo\'s main');
    assert.equal(plist.AstryxCrashReportsTestTrigger, undefined);
    assert.deepEqual(launchMeta(applyShellAndroidManifest(manifest(), shell)), {});
  }
});

test('profiles: testing writes its entry, launch modules, argument names and profile keys (iOS + Android); idempotent', () => {
  const shell = readShell(app(PROFILED), ['web'], {env: {ASTRYX_SHELL_PROFILE: 'testing'}});
  assert.deepEqual(shell.applied, ['testing']);
  assert.equal(shell.entry, 'index.testing');
  const plist = applyShellInfoPlist({}, shell, {});
  assert.deepEqual(plist.AstryxLaunchModules, ['FixtureMock', 'FixturePerf']);
  assert.deepEqual(plist.AstryxLaunchModuleArguments, ['AstryxLaunchModule', 'FixtureModule']);
  assert.equal(plist.AstryxLaunchModule, undefined, 'the default module stays Expo\'s main');
  assert.equal(plist.AstryxCrashReportsTestTrigger, true);
  assert.deepEqual(applyShellInfoPlist(plist, shell, {}), plist, 'idempotent');
  const out = applyShellAndroidManifest(manifest(), shell);
  assert.deepEqual(launchMeta(out), {'org.astryx.platform.launchModules': 'FixtureMock,FixturePerf', 'org.astryx.platform.launchModuleExtras': 'AstryxLaunchModule,FixtureModule'});
  assert.ok(out.manifest.application[0]['meta-data'].some(node => node.$['android:name'] === 'org.astryx.platform.imagePipeline' && node.$['android:value'] === 'disabled'));
  assert.deepEqual(applyShellAndroidManifest(out, shell), out, 'idempotent');
});

test('profiles: a later prebuild without a profile removes the keys only a profile writes; the app\'s own Info.plist value wins', () => {
  const testing = readShell(app(PROFILED), ['web'], {env: {ASTRYX_SHELL_PROFILE: 'testing'}});
  const base = readShell(app(PROFILED), ['web'], {env: {}});
  const plist = applyShellInfoPlist(applyShellInfoPlist({}, testing, {}), base, {});
  for (const key of ['AstryxLaunchModules', 'AstryxLaunchModuleArguments', 'AstryxCrashReportsTestTrigger']) assert.equal(plist[key], undefined, key);
  assert.deepEqual(launchMeta(applyShellAndroidManifest(applyShellAndroidManifest(manifest(), testing), base)), {});
  // Another testing profile's list replaces the first one's.
  const other = readShell(app({...PROFILED, profiles: {...PROFILED.profiles, testing: {...PROFILED.profiles.testing, launchModules: ['FixtureOther'], launchArgumentAliases: undefined}}}), ['web'], {env: {ASTRYX_SHELL_PROFILE: 'testing'}});
  assert.deepEqual(launchMeta(applyShellAndroidManifest(applyShellAndroidManifest(manifest(), testing), other)), {'org.astryx.platform.launchModules': 'FixtureOther'});
  const again = applyShellInfoPlist(applyShellInfoPlist({}, testing, {}), other, {});
  assert.deepEqual(again.AstryxLaunchModules, ['FixtureOther']);
  assert.equal(again.AstryxLaunchModuleArguments, undefined);
  const kept = applyShellInfoPlist({AstryxLaunchModules: ['Mine']}, base, {AstryxLaunchModules: ['Mine']});
  assert.deepEqual(kept.AstryxLaunchModules, ['Mine']);
});

test('profiles: several, in order, with the generator\'s semantics (display name, icon set) through the Expo config', () => {
  const shell = readShell(app(PROFILED), ['web'], {env: {ASTRYX_SHELL_PROFILE: 'dev, testing'}});
  assert.deepEqual(shell.applied, ['dev', 'testing']);
  assert.equal(shell.displayName, 'Fixture Dev');
  assert.equal(shell.ios.icon, 'AppIconDev');
  assert.equal(shell.raw.displayName, 'Fixture Dev', 'a profile\'s value counts as declared');
  shell.own = shellOwnership(shell, {});
  assert.equal(shell.own.displayName, true);
  assert.equal(applyShellInfoPlist({}, shell, {}).CFBundleDisplayName, 'Fixture Dev');
  assert.equal(applyShellStrings({resources: {string: []}}, shell).resources.string[0]._, 'Fixture Dev');
});

test('profiles: an unknown name fails with the generator\'s error, also with no block', () => {
  const {normalizeShell} = require(path.join(LIBRARY_SHELL, 'manifest'));
  let expected;
  try {
    normalizeShell(PROFILED, {profiles: ['nope']});
  } catch (error) {
    expected = error.message;
  }
  assert.match(expected, /no profile "nope" \(the profiles are dev, testing\)/);
  assert.throws(() => readShell(app(PROFILED), ['web'], {env: {ASTRYX_SHELL_PROFILE: 'nope'}}), {message: expected});
  assert.throws(() => readShell(app(undefined), ['web'], {env: {ASTRYX_SHELL_PROFILE: 'testing'}}), /no profile "testing" \(the profiles are none\)/);
  assert.equal(readShell(app(undefined), ['web'], {env: {}}), null);
});

test('profiles: the pre-entry imports the profile\'s entry (the generator\'s own write)', async () => {
  const {writeShellEntry} = require('./shell');
  const root = app(PROFILED);
  // The plural-rules data package as an installer puts it in the app (the generator resolves it from the library, else
  // the app), so the case runs where the package's own dependencies are not installed.
  const data = path.join(root, 'node_modules/@formatjs/intl-pluralrules');
  fs.mkdirSync(path.join(data, 'locale-data'), {recursive: true});
  fs.writeFileSync(path.join(data, 'package.json'), JSON.stringify({name: '@formatjs/intl-pluralrules', version: require(path.join(LIBRARY_SHELL, '..', '..', 'package.json')).dependencies['@formatjs/intl-pluralrules']}));
  fs.writeFileSync(path.join(data, 'locale-data/en.js'), '// data\n');
  await writeShellEntry(root, ['testing']);
  assert.match(fs.readFileSync(path.join(root, '.astryx', 'entry.js'), 'utf8'), /^import '\.\.\/index\.testing';$/m);
  await writeShellEntry(root, []);
  const base = fs.readFileSync(path.join(root, '.astryx', 'entry.js'), 'utf8');
  assert.match(base, /^import '\.\.\/index\.app';$/m);
  assert.doesNotMatch(base, /index\.testing/);
});
