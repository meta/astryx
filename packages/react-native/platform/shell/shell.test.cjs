// Copyright (c) Meta Platforms, Inc. and affiliates.

// The shell generator (platform/shell): the manifest's checks, both platforms' files for a consumer app (profiles
// composing: dev + testing), determinism, --check on a clean, an edited and a pod-installed shell. `node --test
// platform/shell/`. Fixtures are temporary folders; nothing touches a real app.
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const {execFileSync} = require('node:child_process');
const path = require('node:path');
const {test} = require('node:test');

const shell = require('./index');
const {normalizeShell, normalizePreview, readManifest, PREVIEW_KEYS} = require('./manifest');
const {normalizePbxproj, parsePbxproj} = require('./format');
const cli = require('./cli');
const {staticFont, variableFont} = require('./fonts.fixtures.cjs');
const {decodePng, encodePng} = require('./png');
const manifestModule = require('./manifest');

/** Whether this tree carries the preview capability (the open package's export leaves it out: scripts/preview-paths.json). */
const HAS_PREVIEW = fs.existsSync(path.join(__dirname, '..', 'declarations', 'preview.json'));
const NO_PREVIEW = HAS_PREVIEW ? false : 'this tree has no preview capability';

const MANIFEST = {
  capabilities: ['camera', 'media', 'web'],
  permissions: {camera: 'Take a photo to save as a private artifact.'},
  web: {callbackScheme: 'artifactsrnastryx', statelessCallbackHosts: ['cert'], projectCallbackHosts: [{host: '__sso__', authorize: ['$(ASTRYX_SSO_AUTHORIZE)'], clientParameter: 'app_id', ownClientIds: ['$(ASTRYX_SSO_OWN_CLIENT_ID)']}]},
  android: {fontScaleInPlace: true},
  shell: {
    name: 'ArtifactRnAstryx',
    displayName: 'Sample RN Astryx',
    entry: 'index.app',
    launchModule: 'ArtifactsLive',
    version: '1.0',
    build: 7,
    links: [{scheme: 'artifactsrnastryx', hosts: ['open']}],
    fonts: ['assets/fonts/*.ttf', '!assets/fonts/Figtree-?00.ttf'],
    orientation: {phone: ['portrait'], tablet: ['portrait', 'portrait-upside-down', 'landscape-left', 'landscape-right']},
    ios: {bundleIdentifier: 'org.astryx.artifacts.rnastryx', minimumOsVersion: '15.1', devices: ['phone', 'tablet'], icon: 'AppIcon', infoPlist: {AstryxAppRuntimeClientIdentity: true, ITSAppUsesNonExemptEncryption: false}},
    android: {applicationId: 'org.astryx.artifacts.rnastryx', properties: {edgeToEdgeEnabled: true}},
    profiles: {
      dev: {displayName: 'Sample RN Dev', ios: {icon: 'AppIconDev'}},
      testing: {entry: 'index.testing', launchModules: ['ArtifactsLiveMock', 'ArtifactsUnmountBench']},
    },
  },
};

/** This checkout's library (the generator's own, standing in when a fixture app installs none). */
const LIBRARY_ROOT = path.resolve(__dirname, '..', '..');
/** The plural-rules data package's version the library depends on, and the locale-data names the fixture's copy has. */
const DATA_VERSION = require('../../package.json').dependencies['@formatjs/intl-pluralrules'];
const DATA_NAMES = ['ar', 'de', 'en', 'fr', 'he', 'kok', 'kok-Latn', 'pt', 'pt-PT', 'sr', 'zh'];

/** A stand-in of the polyfill package in an app's node_modules (what the pre-entry's imports resolve to). */
function installData(root, {version = DATA_VERSION, names = DATA_NAMES} = {}) {
  const dir = path.join(root, 'node_modules/@formatjs/intl-pluralrules');
  fs.mkdirSync(path.join(dir, 'locale-data'), {recursive: true});
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({name: '@formatjs/intl-pluralrules', version, exports: {'.': './index.js', './locale-data/*': './locale-data/*'}}));
  for (const name of names) {
    fs.writeFileSync(path.join(dir, `locale-data/${name}.js`), '// data\n');
    fs.writeFileSync(path.join(dir, `locale-data/${name}.d.ts`), 'export {};\n');
  }
}

/** A temporary app folder with the manifest, two fonts (one a duplicate copy left out by the negated glob), an icon set, a lock and the plural-rules data package. */
function fixture(manifest = MANIFEST, {assets = true, data = true} = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-shell-'));
  if (data) installData(root);
  fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify({name: 'fixture', private: true, astryx: manifest}, null, 2));
  fs.mkdirSync(path.join(root, 'assets/fonts'), {recursive: true});
  // Real (minimal) TrueType files, so the font registry derives from them; Figtree-400 is the duplicate the manifest's
  // negation removes.
  fs.writeFileSync(path.join(root, 'assets/fonts/Figtree-Regular.ttf'), staticFont({family: 'Figtree', subfamily: 'Regular', postScriptName: 'Figtree-Regular', weightClass: 400}));
  fs.writeFileSync(path.join(root, 'assets/fonts/Figtree-400.ttf'), staticFont({family: 'Figtree', subfamily: 'Regular', postScriptName: 'Figtree-Regular', weightClass: 400}));
  fs.writeFileSync(path.join(root, 'assets/fonts/Figtree-Bold.ttf'), staticFont({family: 'Figtree', subfamily: 'Bold', postScriptName: 'Figtree-Bold', weightClass: 700}));
  // A resource folder (astryx.shell.resources, when a manifest names it): a bundled web app's shape.
  fs.mkdirSync(path.join(root, 'assets/viewer/c'), {recursive: true});
  fs.writeFileSync(path.join(root, 'assets/viewer/index.html'), '<!doctype html>');
  fs.writeFileSync(path.join(root, 'assets/viewer/host.js'), 'export {}');
  fs.writeFileSync(path.join(root, 'assets/viewer/c/chunk-A.js'), 'export const a = 1');
  fs.writeFileSync(path.join(root, 'assets/viewer/c/core.wasm'), 'wasm');
  fs.writeFileSync(path.join(root, 'assets/viewer/.DS_Store'), 'junk');
  if (assets) {
    for (const icon of ['AppIcon', 'AppIconDev']) {
      fs.mkdirSync(path.join(root, `shell/ios/${icon}.appiconset`), {recursive: true});
      fs.writeFileSync(path.join(root, `shell/ios/${icon}.appiconset/Contents.json`), `{"images":[],"info":{"author":"xcode","version":1}}`);
      fs.writeFileSync(path.join(root, `shell/ios/${icon}.appiconset/${icon}-1024.png`), `png-${icon}`);
    }
    fs.writeFileSync(path.join(root, 'shell/ios/Podfile.lock'), 'PODS:\n  - AstryxPlatform (0.1.0)\n');
    fs.mkdirSync(path.join(root, 'shell/android/res/mipmap-xxxhdpi'), {recursive: true});
    fs.writeFileSync(path.join(root, 'shell/android/res/mipmap-xxxhdpi/ic_launcher.png'), 'png');
  }
  return root;
}

/**
 * `fixture`, with the library installed in the app as a stand-in folder of its own (its package.json and its
 * plural-data modules, no node_modules), so the generator resolves the plural-rules data from the app's install the way
 * an installed package does: never from this package's own development install.
 */
function isolatedFixture(manifest = MANIFEST, options = {}) {
  const root = fixture(manifest, options);
  const library = path.join(root, 'node_modules/@astryxdesign/react-native');
  fs.mkdirSync(path.join(library, 'src/shell'), {recursive: true});
  fs.copyFileSync(path.join(LIBRARY_ROOT, 'package.json'), path.join(library, 'package.json'));
  fs.symlinkSync(path.join(LIBRARY_ROOT, 'src/shell/plural-data'), path.join(library, 'src/shell/plural-data'), 'dir');
  return root;
}

const text = (files, name) => {
  const entry = files.get(name);
  assert.ok(entry, `${name} is generated (have ${[...files.keys()].join(', ')})`);
  return Buffer.isBuffer(entry.content) ? entry.content.toString('utf8') : entry.content;
};

// ---- The manifest ------------------------------------------------------------------------------------------------------------

test('the manifest: defaults, profiles composing in order, and the keys a profile may not change', () => {
  const base = normalizeShell(MANIFEST.shell);
  assert.equal(base.launchModule, 'ArtifactsLive');
  assert.deepEqual(base.launchModules, []);
  assert.equal(base.android.namespace, 'org.astryx.artifacts.rnastryx');
  assert.deepEqual(base.profiles, ['dev', 'testing']);
  const both = normalizeShell(MANIFEST.shell, {profiles: ['dev', 'testing']});
  assert.equal(both.displayName, 'Sample RN Dev');
  assert.equal(both.ios.icon, 'AppIconDev');
  assert.equal(both.entry, 'index.testing');
  assert.deepEqual(both.launchModules, ['ArtifactsLiveMock', 'ArtifactsUnmountBench']);
  assert.deepEqual(both.applied, ['dev', 'testing']);
  assert.equal(both.name, 'ArtifactRnAstryx');
  assert.throws(() => normalizeShell(MANIFEST.shell, {profiles: ['ship']}), /no profile "ship" \(the profiles are dev, testing\)/);
  assert.throws(() => normalizeShell({...MANIFEST.shell, profiles: {dev: {name: 'Other'}}}), /profiles\.dev has unknown keys name/);
  const defaults = normalizeShell({name: 'App', ios: {bundleIdentifier: 'org.example.app'}, android: {applicationId: 'org.example.app'}});
  assert.deepEqual([defaults.displayName, defaults.entry, defaults.launchModule, defaults.version, defaults.build, defaults.ios.icon, defaults.ios.devices], ['App', 'index', 'App', '1.0', 1, 'AppIcon', ['phone', 'tablet']]);
  assert.deepEqual(defaults.orientation, {phone: ['portrait'], tablet: ['portrait', 'portrait-upside-down', 'landscape-left', 'landscape-right']});
});

test('the manifest refuses what a typo or a hand-written key would be', () => {
  const withShell = patch => normalizeShell({...MANIFEST.shell, ...patch});
  assert.throws(() => withShell({bundleId: 'x'}), /unknown keys bundleId/);
  assert.throws(() => withShell({name: 'Artifact RN'}), /astryx\.shell\.name must be a project name/);
  assert.throws(() => withShell({entry: 'index.js'}), /bundle root without its extension/);
  // The pre-entry's folder and a name leaving the app are never the app's entry.
  for (const entry of ['.astryx', '..', '.hidden']) assert.throws(() => withShell({entry}), /not starting with a dot/);
  assert.throws(() => withShell({profiles: {testing: {entry: '.astryx'}}}), /not starting with a dot/);
  assert.throws(() => withShell({links: [{scheme: 'Sample://'}]}), /lower-case URL scheme/);
  assert.throws(() => withShell({links: [{scheme: 'a'}, {scheme: 'a'}]}), /lists a scheme twice/);
  assert.throws(() => withShell({fonts: ['../fonts/*.ttf']}), /app-relative globs/);
  assert.throws(() => withShell({orientation: {phone: ['upside']}}), /must be one of "portrait", "portrait-upside-down"/); // the schema's wording
  assert.throws(() => withShell({ios: {...MANIFEST.shell.ios, devices: []}}), /non-empty subset of phone, tablet/);
  assert.throws(() => withShell({android: {applicationId: 'Org.Example'}}), /application id/);
  assert.throws(() => withShell({android: {applicationId: 'org.example.app', minSdkVersion: 21}}), /at least 24/);
  // No way to ask for android:defaultLocale (AST-082 FR5/FR5b; README "Locale and number formatting"): not an android key.
  assert.throws(() => withShell({android: {applicationId: 'org.example.app', defaultLocale: 'en-US'}}), /defaultLocale/);
  // Escape hatches: Apple keys and the declared app-owned keys pass; the generator's, the plugin's and unknown ones fail.
  assert.throws(() => withShell({ios: {...MANIFEST.shell.ios, infoPlist: {UIAppFonts: []}}}), /written by the generator/);
  assert.throws(() => withShell({ios: {...MANIFEST.shell.ios, infoPlist: {AstryxLaunchModules: ['X']}}}), /written by the generator/);
  assert.throws(() => withShell({ios: {...MANIFEST.shell.ios, infoPlist: {NSCameraUsageDescription: 'x'}}}), /written by the config plugin/);
  assert.throws(() => withShell({ios: {...MANIFEST.shell.ios, infoPlist: {AstryxAuthClaimsOpenURL: true}}}), /not an Apple key nor one the platform declares/); // deprecated: no key turns the URL claim on
  assert.throws(() => withShell({ios: {...MANIFEST.shell.ios, infoPlist: {MyOwnKey: true}}}), /not an Apple key nor one the platform declares/);
  assert.throws(() => withShell({ios: {...MANIFEST.shell.ios, infoPlist: {UIFileSharingEnabled: null}}}), /UIFileSharingEnabled matches none of/); // the schema refuses null before the plist rule
  assert.throws(() => withShell({android: {applicationId: 'org.example.app', metaData: {'org.astryx.platform.launchModule': 'X'}}}), /written from launchModule/);
  assert.throws(() => withShell({android: {applicationId: 'org.example.app', metaData: {'com.other': 'x'}}}), /not a meta-data name the platform reads/);
  assert.throws(() => withShell({android: {applicationId: 'org.example.app', properties: {astryxCapabilities: 'camera'}}}), /written from astryx\.capabilities/);
  const ok = withShell({ios: {...MANIFEST.shell.ios, infoPlist: {UIFileSharingEnabled: true, AstryxAuthCallbackSchemes: ['artifactsrnastryx']}}, android: {applicationId: 'org.example.app', metaData: {'org.astryx.platform.cleartextPolicy': 'disabled'}}});
  assert.equal(ok.ios.infoPlist.UIFileSharingEnabled, true);
});

test('readManifest: the plugin options are the plugin\'s, with no deprecation warning; a missing block says where to look', () => {
  const root = fixture();
  const manifest = readManifest(root);
  assert.deepEqual(manifest.plugin.capabilities, ['camera', 'media', 'web']);
  assert.deepEqual(manifest.plugin.warnings.filter(warning => /claimsOpenURL/.test(warning)), []);
  assert.equal(manifest.plugin.web.callbackScheme, 'artifactsrnastryx');
  fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify({name: 'x', astryx: {capabilities: []}}));
  assert.throws(() => readManifest(root), /no astryx\.shell block\. The least the generator needs:\n\{\n  "astryx": \{\n    "shell": \{\n      "name": "MyApp",\n      "ios": \{\n        "bundleIdentifier": "com\.example\.myapp"\n      \},\n      "android": \{\n        "applicationId": "com\.example\.myapp"\n      \}/);
  fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify({name: 'x', astryx: {...MANIFEST, web: {...MANIFEST.web, claimsOpenURL: true}}}));
  assert.throws(() => readManifest(root), /claimsOpenURL is not a shell option/);
  fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify({name: 'x', astryx: {...MANIFEST, capabilities: ['camera', 'nope']}}));
  assert.throws(() => readManifest(root), /unknown capabilities nope/);
});

test('readManifest: astryx.preview is checked here (not handed to the plugin) and returned; absent, it is null', () => {
  const root = fixture();
  assert.equal(readManifest(root).preview, null);
  const preview = {module: 'Sample', name: 'Sample app', port: 8090, entry: 'index.js', requires: ['AstryxFilePicker', 'AstryxFilePicker'], ignoreHostCheck: false, fonts: {Inter: {400: 'Inter-Regular', 700: 'Inter-Bold'}}};
  fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify({name: 'x', astryx: {...MANIFEST, preview}}));
  const manifest = readManifest(root);
  assert.deepEqual(manifest.preview, {...preview, requires: ['AstryxFilePicker']});
  assert.equal('preview' in manifest.pluginOptions, false);
  assert.deepEqual(manifest.plugin.capabilities, ['camera', 'media', 'web']);
  assert.deepEqual(PREVIEW_KEYS, ['module', 'name', 'port', 'entry', 'requires', 'ignoreHostCheck', 'fonts', 'launch']);
  assert.deepEqual(normalizePreview({launch: {backgroundColor: '#1A2B3C'}}), {launch: {backgroundColor: '#1a2b3c'}});
  assert.deepEqual(normalizePreview({launch: {}}), {launch: {}});
  assert.throws(() => normalizePreview({launch: {backgroundColor: 'red'}}), /launch\.backgroundColor must be a hex colour/);
  assert.throws(() => normalizePreview({launch: {image: 'splash.png'}}), /astryx\.preview\.launch has unknown keys image/);
  assert.throws(() => normalizePreview({launch: '#fff'}), /astryx\.preview\.launch must be an object/);
  assert.deepEqual(normalizePreview({}), {});
  assert.deepEqual(normalizePreview({requires: ['A']}), {requires: ['A']});
  assert.throws(() => normalizePreview({require: ['A']}), /astryx\.preview has unknown keys require/);
  assert.throws(() => normalizePreview({port: 70000}), /astryx\.preview\.port must be an integer from 1 to 65535/);
  assert.throws(() => normalizePreview({requires: 'AstryxFilePicker'}), /astryx\.preview\.requires must be an array of non-empty strings/);
  assert.throws(() => normalizePreview({ignoreHostCheck: 'yes'}), /ignoreHostCheck must be true or false/);
  assert.throws(() => normalizePreview({fonts: {Inter: {bold: 'Inter-Bold'}}}), /astryx\.preview\.fonts\.Inter\.bold must be a weight/);
  assert.throws(() => normalizePreview({module: 'not a module'}), /astryx\.preview\.module must be an AppRegistry module name/);
  assert.throws(() => normalizePreview([]), /astryx\.preview must be an object/);
});

// ---- Generation --------------------------------------------------------------------------------------------------------------

test('iOS: the launch fonts the shell warms are the default theme family\'s upright faces, by weight', async () => {
  const {launchFontNames, DEFAULT_LAUNCH_FAMILY} = require('./fonts');
  // The default family is the generated Neutral theme's first body family (the theme the library starts in).
  const neutral = fs.readFileSync(path.join(__dirname, '..', '..', 'src', 'theme', 'generated', 'neutralTheme.ts'), 'utf8');
  assert.equal(/\bbody:\s*\[\s*(['"])([^'"]+)\1/.exec(neutral)?.[2], DEFAULT_LAUNCH_FAMILY); // however the list is laid out
  const face = (family, weight, style = 'normal') => ({file: `${family}-${weight}`, family, style, weight, postScriptName: `${family}-${style}-${weight}`, variable: false});
  assert.deepEqual(launchFontNames([face('Figtree', 700), face('DMSans', 400), face('Figtree', 400), face('Figtree', 400, 'italic')]), ['Figtree-normal-400', 'Figtree-normal-700']);
  assert.deepEqual(launchFontNames([face('DMSans', 400)]), []);
  const {ios} = await shell.generate(fixture());
  assert.match(text(ios, 'ArtifactRnAstryx/Info.plist'), /<key>AstryxLaunchFonts<\/key>\n\t<array>\n\t\t<string>Figtree-Regular<\/string>\n\t\t<string>Figtree-Bold<\/string>\n\t<\/array>/);
  assert.throws(() => normalizeShell({...MANIFEST.shell, ios: {...MANIFEST.shell.ios, infoPlist: {AstryxLaunchFonts: ['X']}}}), /written by the generator/);
  const none = await shell.generate(fixture({...MANIFEST, shell: {...MANIFEST.shell, fonts: []}}));
  assert.doesNotMatch(text(none.ios, 'ArtifactRnAstryx/Info.plist'), /AstryxLaunchFonts/);
});

test('a retired astryx.stage block is ignored with one warning naming the fix; the shell is the same as without it', async () => {
  const {RETIRED_STAGE_WARNING, normalizeStage} = require('./manifest');
  const plain = await shell.generate(fixture());
  const retired = await shell.generate(fixture({...MANIFEST, stage: {source: 'package'}}));
  assert.deepEqual(retired.warnings, [RETIRED_STAGE_WARNING]);
  assert.match(RETIRED_STAGE_WARNING, /delete the "stage" block/);
  assert.equal(retired.manifest.stage, null);
  assert.equal(text(retired.ios, 'ArtifactRnAstryx/Info.plist'), text(plain.ios, 'ArtifactRnAstryx/Info.plist'));
  assert.equal(normalizeStage({anything: true}), null, 'the deprecated checker accepts any value');
});

test('iOS: the template project with the manifest, the launch keys, the fonts, the icon set and the plugin\'s declarations', async () => {
  const root = fixture();
  const {ios, warnings} = await shell.generate(root);
  assert.deepEqual(warnings, []);
  const plist = text(ios, 'ArtifactRnAstryx/Info.plist');
  assert.match(plist, /<key>CFBundleDisplayName<\/key>\n\t<string>Sample RN Astryx<\/string>/);
  assert.match(plist, /<key>AstryxLaunchModule<\/key>\n\t<string>ArtifactsLive<\/string>/);
  assert.doesNotMatch(plist, /AstryxLaunchModules/);
  // The bundle root is the generated pre-entry, which imports the manifest's entry last.
  assert.match(plist, /<key>AstryxBundleRoot<\/key>\n\t<string>\.astryx\/entry<\/string>/);
  assert.match(plist, /<key>AstryxMetroPort<\/key>\n\t<string>\$\(RCT_METRO_PORT\)<\/string>/);
  assert.match(plist, /<key>UIAppFonts<\/key>\n\t<array>\n\t\t<string>Figtree-Bold.ttf<\/string>\n\t\t<string>Figtree-Regular.ttf<\/string>\n\t<\/array>/);
  assert.doesNotMatch(plist, /Figtree-400/);
  assert.match(plist, /<key>NSCameraUsageDescription<\/key>\n\t<string>Take a photo to save as a private artifact.<\/string>/);
  assert.match(plist, /<key>UIBackgroundModes<\/key>\n\t<array>\n\t\t<string>audio<\/string>/);
  assert.match(plist, /<key>AstryxAuthStatelessCallbackHosts<\/key>\n\t<array>\n\t\t<string>cert<\/string>/);
  assert.match(plist, /<string>\$\(ASTRYX_SSO_AUTHORIZE\)<\/string>/);
  assert.doesNotMatch(plist, /AstryxAuthClaimsOpenURL/);
  assert.match(plist, /<key>AstryxAppRuntimeClientIdentity<\/key>\n\t<true\/>/);
  assert.match(plist, /<key>ITSAppUsesNonExemptEncryption<\/key>\n\t<false\/>/);
  assert.match(plist, /<key>UIViewControllerBasedStatusBarAppearance<\/key>\n\t<true\/>/);
  // ProMotion: the template's CADisableMinimumFrameDurationOnPhone stays on by default; an app may set it in ios.infoPlist.
  assert.match(plist, /<key>CADisableMinimumFrameDurationOnPhone<\/key>\n\t<true\/>/);
  // Backup: the system's defaults unless the manifest opts out (Info.plist AstryxBackup = none; the platform's start pass reads it).
  assert.doesNotMatch(plist, /AstryxBackup/);
  const noBackup = await shell.generate(fixture({...MANIFEST, shell: {...MANIFEST.shell, ios: {...MANIFEST.shell.ios, backup: 'none'}}}));
  assert.match(text(noBackup.ios, 'ArtifactRnAstryx/Info.plist'), /<key>AstryxBackup<\/key>\n\t<string>none<\/string>/);
  assert.throws(() => manifestModule.normalizeShell({...MANIFEST.shell, ios: {...MANIFEST.shell.ios, infoPlist: {AstryxBackup: 'none'}}}), /written by the generator/);
  // HTTP cache: on disk unless the manifest says memory (Info.plist AstryxHTTPCache = memory; the platform's +load reads it).
  assert.doesNotMatch(plist, /AstryxHTTPCache/);
  const memoryCache = await shell.generate(fixture({...MANIFEST, shell: {...MANIFEST.shell, ios: {...MANIFEST.shell.ios, httpCache: 'memory'}, android: {...MANIFEST.shell.android, httpCache: 'memory'}}}));
  assert.match(text(memoryCache.ios, 'ArtifactRnAstryx/Info.plist'), /<key>AstryxHTTPCache<\/key>\n\t<string>memory<\/string>/);
  assert.match(text(memoryCache.android, 'app/src/main/AndroidManifest.xml'), /android:name="org.astryx.platform.httpCache" android:value="memory"/);
  const diskCache = await shell.generate(fixture({...MANIFEST, shell: {...MANIFEST.shell, ios: {...MANIFEST.shell.ios, httpCache: 'disk'}, android: {...MANIFEST.shell.android, httpCache: 'disk'}}}));
  assert.doesNotMatch(text(diskCache.ios, 'ArtifactRnAstryx/Info.plist'), /AstryxHTTPCache/);
  assert.doesNotMatch(text(diskCache.android, 'app/src/main/AndroidManifest.xml'), /platform.httpCache/);
  assert.throws(() => manifestModule.normalizeShell({...MANIFEST.shell, ios: {...MANIFEST.shell.ios, httpCache: 'ephemeral'}}), /httpCache must be one of/);
  assert.throws(() => manifestModule.normalizeShell({...MANIFEST.shell, android: {...MANIFEST.shell.android, httpCache: 'none'}}), /httpCache must be one of/);
  assert.throws(() => manifestModule.normalizeShell({...MANIFEST.shell, ios: {...MANIFEST.shell.ios, infoPlist: {AstryxHTTPCache: 'memory'}}}), /written by the generator/);
  assert.throws(() => manifestModule.normalizeShell({...MANIFEST.shell, android: {...MANIFEST.shell.android, metaData: {'org.astryx.platform.httpCache': 'memory'}}}), /android.httpCache/);
  // A usage string the plugin writes for a linked capability is refused in ios.infoPlist (permissions.camera sets it); the
  // same key in an app without that capability is the app's own Apple key (core's file picker offers the camera source on it).
  assert.throws(() => manifestModule.normalizeShell({...MANIFEST.shell, ios: {...MANIFEST.shell.ios, infoPlist: {NSCameraUsageDescription: 'Take a photo.'}}}, {capabilities: ['camera', 'media']}), /written by the config plugin for a capability this app links/);
  const pickerOnly = manifestModule.normalizeShell({...MANIFEST.shell, ios: {...MANIFEST.shell.ios, infoPlist: {NSCameraUsageDescription: 'Take a photo.'}}}, {capabilities: ['media']});
  assert.equal(pickerOnly.ios.infoPlist.NSCameraUsageDescription, 'Take a photo.');
  // CFBundleName: the template's $(PRODUCT_NAME) unless the app sets its own; the display name stays the manifest's.
  assert.match(plist, /<key>CFBundleName<\/key>\n\t<string>\$\(PRODUCT_NAME\)<\/string>/);
  const named = await shell.generate(fixture({...MANIFEST, shell: {...MANIFEST.shell, ios: {...MANIFEST.shell.ios, infoPlist: {CFBundleName: 'Sample RN Astryx'}}}}));
  assert.match(text(named.ios, 'ArtifactRnAstryx/Info.plist'), /<key>CFBundleName<\/key>\n\t<string>Sample RN Astryx<\/string>/);
  assert.throws(() => manifestModule.normalizeShell({...MANIFEST.shell, ios: {...MANIFEST.shell.ios, infoPlist: {CFBundleDisplayName: 'x'}}}), /written by the generator/);
  const capped = await shell.generate(fixture({...MANIFEST, shell: {...MANIFEST.shell, ios: {...MANIFEST.shell.ios, infoPlist: {CADisableMinimumFrameDurationOnPhone: false}}}}));
  assert.match(text(capped.ios, 'ArtifactRnAstryx/Info.plist'), /<key>CADisableMinimumFrameDurationOnPhone<\/key>\n\t<false\/>/);
  assert.match(plist, /UISceneDelegateClassName<\/key>\n\t\t\t\t\t<string>\$\(PRODUCT_MODULE_NAME\).SceneDelegate<\/string>/);
  // One URL type: the app's link scheme is the callback scheme too, so the plugin adds none of its own.
  assert.equal(plist.match(/CFBundleURLSchemes/g).length, 1);
  assert.match(plist, /<key>UISupportedInterfaceOrientations<\/key>\n\t<array>\n\t\t<string>UIInterfaceOrientationPortrait<\/string>\n\t<\/array>/);

  const project = text(ios, 'ArtifactRnAstryx.xcodeproj/project.pbxproj');
  const parsed = parsePbxproj(project);
  const settings = Object.values(parsed.objects).filter(object => object.isa === 'XCBuildConfiguration' && object.buildSettings.PRODUCT_NAME).map(object => object.buildSettings);
  assert.equal(settings.length, 2);
  for (const config of settings) {
    assert.equal(config.PRODUCT_BUNDLE_IDENTIFIER, 'org.astryx.artifacts.rnastryx');
    assert.equal(config.PRODUCT_NAME, 'ArtifactRnAstryx');
    assert.equal(config.CURRENT_PROJECT_VERSION, '7');
    assert.equal(config.MARKETING_VERSION, '1.0');
    assert.equal(config.TARGETED_DEVICE_FAMILY, '1,2');
    assert.equal(config.IPHONEOS_DEPLOYMENT_TARGET, '15.1');
    assert.equal(config.ASSETCATALOG_COMPILER_APPICON_NAME, 'AppIcon');
    // Not a project setting: the build's environment (`run --port`) must reach Info.plist's $(RCT_METRO_PORT) (a project
    // value beat it and the app asked 8081 first — the LogBox "Packager status check" warning on every other port).
    assert.equal(config.RCT_METRO_PORT, undefined);
    assert.equal(config.INFOPLIST_FILE, 'ArtifactRnAstryx/Info.plist');
    assert.ok(config.OTHER_LDFLAGS.includes('-ObjC'), 'the template\'s -ObjC stays');
    assert.equal(config.CODE_SIGN_ENTITLEMENTS, undefined);
  }
  assert.doesNotMatch(project, /HelloWorld/);
  assert.match(project, /\/\* Figtree-Bold.ttf in Resources \*\//);
  assert.match(project, /path = "\.\.\/assets\/fonts\/Figtree-Bold.ttf";/);
  assert.match(project, /\/\* PrivacyInfo.xcprivacy in Resources \*\//);
  // The pre-entry unless the build sets ENTRY_FILE (a probe build's own entry is kept).
  assert.match(project, /export ENTRY_FILE=\\"\$\{ENTRY_FILE:-\.astryx\/entry\.js\}\\"/);
  // Metro's workers in the bundle phase: METRO_MAX_WORKERS, else ASTRYX_SLOT_MAX_WORKERS, else 8, before the build's own
  // EXTRA_PACKAGER_ARGS (a later --max-workers there wins).
  assert.ok(project.includes('export EXTRA_PACKAGER_ARGS=\\"--max-workers ${METRO_MAX_WORKERS:-${ASTRYX_SLOT_MAX_WORKERS:-8}} ${EXTRA_PACKAGER_ARGS:-}\\"\\n'), 'the bundle phase bounds Metro\'s workers');
  // The app's privacy manifest: React Native's template lines plus core's (disk space; file timestamps are the template's
  // already) — the linked capabilities (camera, media, web) call no required-reason API, so nothing of theirs; the flags.
  const privacy = text(ios, 'ArtifactRnAstryx/PrivacyInfo.xcprivacy');
  assert.match(privacy, /<key>NSPrivacyAccessedAPIType<\/key>\n\t\t\t<string>NSPrivacyAccessedAPICategoryDiskSpace<\/string>\n\t\t\t<key>NSPrivacyAccessedAPITypeReasons<\/key>\n\t\t\t<array>\n\t\t\t\t<string>E174.1<\/string>\n\t\t\t<\/array>/);
  assert.match(privacy, /NSPrivacyAccessedAPICategoryFileTimestamp<\/string>\n\t\t\t<key>NSPrivacyAccessedAPITypeReasons<\/key>\n\t\t\t<array>\n\t\t\t\t<string>C617.1<\/string>\n\t\t\t<\/array>/);
  assert.match(privacy, /NSPrivacyAccessedAPICategoryUserDefaults<\/string>/);
  assert.equal(privacy.match(/<key>NSPrivacyAccessedAPIType<\/key>/g).length, 4);
  assert.match(privacy, /<key>NSPrivacyTracking<\/key>\n\t<false\/>/);
  assert.match(privacy, /<key>NSPrivacyCollectedDataTypes<\/key>\n\t<array\/>/);
  // Idempotent: the generated manifest, placed as the app's own, generates byte-identically.
  const again = fixture();
  fs.writeFileSync(path.join(again, 'shell/ios/PrivacyInfo.xcprivacy'), privacy);
  assert.equal(text((await shell.generate(again)).ios, 'ArtifactRnAstryx/PrivacyInfo.xcprivacy'), privacy);
  if (HAS_PREVIEW) {
    // An app's own manifest keeps its statements and gains the capabilities' lines: preview's system boot time, with the
    // app's own code for the family kept beside it.
    const ownManifest = fixture({...MANIFEST, capabilities: ['preview']});
    fs.writeFileSync(path.join(ownManifest, 'shell/ios/PrivacyInfo.xcprivacy'), '<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n<plist version="1.0">\n<dict>\n\t<key>NSPrivacyAccessedAPITypes</key>\n\t<array>\n\t\t<dict>\n\t\t\t<key>NSPrivacyAccessedAPIType</key>\n\t\t\t<string>NSPrivacyAccessedAPICategorySystemBootTime</string>\n\t\t\t<key>NSPrivacyAccessedAPITypeReasons</key>\n\t\t\t<array>\n\t\t\t\t<string>8FFB.1</string>\n\t\t\t</array>\n\t\t</dict>\n\t</array>\n\t<key>NSPrivacyTracking</key>\n\t<false/>\n</dict>\n</plist>\n');
    const ownPrivacy = text((await shell.generate(ownManifest)).ios, 'ArtifactRnAstryx/PrivacyInfo.xcprivacy');
    assert.match(ownPrivacy, /NSPrivacyAccessedAPICategorySystemBootTime<\/string>\n\t\t\t<key>NSPrivacyAccessedAPITypeReasons<\/key>\n\t\t\t<array>\n\t\t\t\t<string>35F9.1<\/string>\n\t\t\t\t<string>8FFB.1<\/string>\n\t\t\t<\/array>/);
    assert.doesNotMatch(ownPrivacy, /NSPrivacyAccessedAPICategoryUserDefaults/);
    assert.equal(ownPrivacy.match(/<key>NSPrivacyAccessedAPIType<\/key>/g).length, 3);
  }
  // The app's own reason for a platform value: `privacy.displaysAvailableBytes` (an app that shows storage's free
  // bytes) adds disk space 85F4.1 beside the platform's E174.1.
  const displays = text((await shell.generate(fixture({...MANIFEST, privacy: {displaysAvailableBytes: true}}))).ios, 'ArtifactRnAstryx/PrivacyInfo.xcprivacy');
  assert.match(displays, /NSPrivacyAccessedAPICategoryDiskSpace<\/string>\n\t\t\t<key>NSPrivacyAccessedAPITypeReasons<\/key>\n\t\t\t<array>\n\t\t\t\t<string>85F4.1<\/string>\n\t\t\t\t<string>E174.1<\/string>\n\t\t\t<\/array>/);
  assert.doesNotMatch(privacy, /85F4\.1/);
  // A manifest the generator cannot read fails by file.
  const broken = fixture();
  fs.writeFileSync(path.join(broken, 'shell/ios/PrivacyInfo.xcprivacy'), '<plist version="1.0"><dict><string>no key</string></dict></plist>');
  await assert.rejects(() => shell.generate(broken), /shell\/ios\/PrivacyInfo\.xcprivacy: expected <key>/);
  assert.equal(text(ios, 'ArtifactRnAstryx/SceneDelegate.swift').includes('class SceneDelegate: AstryxSceneDelegate {}'), true);
  assert.equal(text(ios, 'ArtifactRnAstryx/AppDelegate.swift').includes('@main\nclass AppDelegate: AstryxAppDelegate {}'), true);
  assert.ok(ios.has('ArtifactRnAstryx/Images.xcassets/AppIcon.appiconset/AppIcon-1024.png'));
  assert.ok(ios.has('ArtifactRnAstryx/Images.xcassets/AppIconDev.appiconset/AppIconDev-1024.png'));
  assert.equal(text(ios, 'Podfile.lock'), 'PODS:\n  - AstryxPlatform (0.1.0)\n');
  const podfile = text(ios, 'Podfile');
  assert.match(podfile, /target 'ArtifactRnAstryx' do/);
  assert.match(podfile, /astryx_capabilities\(%w\[camera media web\]\)/);
  assert.match(podfile, /ASTRYX_POD_TESTS/);
  // The test-spec pod is named by autolinking's path (the node_modules link relative to ios/), never a resolved real path:
  // CocoaPods refuses one pod from two sources.
  assert.match(podfile, /pod 'AstryxPlatform', :path => '\.\.\/node_modules\/@astryxdesign\/react-native', :testspecs => \['Tests', 'HostedTests'\]/);
  // Every XCTest pod install patches the generated app host (scene + photo library purpose string), inside the same block.
  assert.match(podfile, /if ENV\['ASTRYX_POD_TESTS'\] == '1'[\s\S]*post_integrate do \|_installer\|[\s\S]*'\.\.\/node_modules\/@astryxdesign\/react-native', 'platform', 'scripts', 'ios-test-host-scene\.sh'[\s\S]*\n  end\n/);
  assert.doesNotMatch(podfile, /require\.resolve\('@astryxdesign\/react-native\/package\.json'\)"`\), :testspecs/);
  assert.match(text(ios, 'ArtifactRnAstryx.xcodeproj/xcshareddata/xcschemes/ArtifactRnAstryx.xcscheme'), /<Testables \/>/);
  // The default launch screen is plain: a systemBackground view, no label, image or text of any kind (no display name,
  // no "Powered by React Native"), so the launch looks like the first screen's background.
  const launch = text(ios, 'ArtifactRnAstryx/LaunchScreen.storyboard');
  assert.match(launch, /launchScreen="YES"/);
  assert.match(launch, /systemColor="systemBackgroundColor"/);
  assert.doesNotMatch(launch, /<label\b|<imageView\b|<button\b|\btext="|Powered by|Sample RN Astryx|HelloWorld/);
});

test('iOS launch screen: the default is the storyboard (UILaunchStoryboardName, no UILaunchScreen); ios.launchScreen writes the UILaunchScreen dictionary instead — the colour set, the optional image set — and both sets must be among the app\'s own', async () => {
  // Default: the storyboard, and never both keys (UILaunchStoryboardName would win and a colour set would be ignored).
  const {ios: byDefault} = await shell.generate(fixture());
  const defaultPlist = text(byDefault, 'ArtifactRnAstryx/Info.plist');
  assert.match(defaultPlist, /<key>UILaunchStoryboardName<\/key>\n\t<string>LaunchScreen<\/string>/);
  assert.doesNotMatch(defaultPlist, /UILaunchScreen</);
  // Colour only.
  const withColor = (launchScreen, sets) => {
    const root = fixture({...MANIFEST, shell: {...MANIFEST.shell, ios: {...MANIFEST.shell.ios, launchScreen}}});
    for (const [name, kind] of sets) {
      fs.mkdirSync(path.join(root, `shell/ios/${name}.${kind}`), {recursive: true});
      fs.writeFileSync(path.join(root, `shell/ios/${name}.${kind}/Contents.json`), kind === 'colorset' ? '{"colors":[{"idiom":"universal","color":{"color-space":"srgb","components":{"red":"0.1","green":"0.2","blue":"0.3","alpha":"1"}}}],"info":{"author":"xcode","version":1}}' : '{"images":[],"info":{"author":"xcode","version":1}}');
    }
    return root;
  };
  const {ios: colour} = await shell.generate(withColor({color: 'LaunchBackground'}, [['LaunchBackground', 'colorset']]));
  const colourPlist = text(colour, 'ArtifactRnAstryx/Info.plist');
  assert.doesNotMatch(colourPlist, /UILaunchStoryboardName/);
  assert.match(colourPlist, /<key>UILaunchScreen<\/key>\n\t<dict>\n\t\t<key>UIColorName<\/key>\n\t\t<string>LaunchBackground<\/string>\n\t<\/dict>/);
  assert.ok(colour.has('ArtifactRnAstryx/Images.xcassets/LaunchBackground.colorset/Contents.json'), 'the colour set is in the catalog');
  assert.ok(colour.has('ArtifactRnAstryx/LaunchScreen.storyboard'), 'the storyboard file stays in the project (unused; the pbxproj references it)');
  // Colour + image.
  const {ios: both} = await shell.generate(withColor({color: 'LaunchBackground', image: 'LaunchLogo'}, [['LaunchBackground', 'colorset'], ['LaunchLogo', 'imageset']]));
  assert.match(text(both, 'ArtifactRnAstryx/Info.plist'), /<key>UILaunchScreen<\/key>\n\t<dict>\n\t\t<key>UIColorName<\/key>\n\t\t<string>LaunchBackground<\/string>\n\t\t<key>UIImageName<\/key>\n\t\t<string>LaunchLogo<\/string>\n\t<\/dict>/);
  // A set the app does not keep: refused (iOS would fall back to white/black).
  await assert.rejects(() => shell.generate(withColor({color: 'LaunchBackground'}, [])), /astryx\.shell\.ios\.launchScreen\.color is "LaunchBackground" but shell\/ios\/LaunchBackground\.colorset\/Contents\.json does not exist/);
  await assert.rejects(() => shell.generate(withColor({color: 'LaunchBackground', image: 'LaunchLogo'}, [['LaunchBackground', 'colorset']])), /astryx\.shell\.ios\.launchScreen\.image is "LaunchLogo" but shell\/ios\/LaunchLogo\.imageset\/Contents\.json does not exist/);
  // Shape: colour required, names are asset-catalog identifiers, no other keys; UILaunchScreen is not an infoPlist key the app may set directly.
  await assert.rejects(() => shell.generate(withColor({image: 'LaunchLogo'}, [['LaunchLogo', 'imageset']])), /ios\.launchScreen needs color/);
  await assert.rejects(() => shell.generate(withColor({color: 'launch-bg'}, [])), /ios\.launchScreen\.color/);
  await assert.rejects(() => shell.generate(withColor({color: 'LaunchBackground', storyboard: 'x'}, [['LaunchBackground', 'colorset']])), /ios\.launchScreen/);
  await assert.rejects(() => shell.generate(fixture({...MANIFEST, shell: {...MANIFEST.shell, ios: {...MANIFEST.shell.ios, infoPlist: {...MANIFEST.shell.ios.infoPlist, UILaunchScreen: {UIColorName: 'X'}}}}})), /UILaunchScreen/);
});

test('Android: the template project with the manifest, the launch meta-data, the links, the plugin\'s declarations and the build-time placeholders', async () => {
  const root = fixture();
  fs.writeFileSync(path.join(root, 'metro.config.js'), `module.exports = {watchFolders: [require('path').resolve(__dirname, '../shared')]};`);
  const {android, warnings} = await shell.generate(root);
  assert.deepEqual(warnings, []);
  const manifest = text(android, 'app/src/main/AndroidManifest.xml');
  assert.match(manifest, /android:name="org.astryx.platform.launchModule" android:value="ArtifactsLive"/);
  assert.doesNotMatch(manifest, /platform\.launchModules/);
  assert.match(manifest, /<data android:scheme="artifactsrnastryx" \/>\n\s*<data android:host="open" \/>/);
  assert.match(manifest, /android:name="android.permission.CAMERA"/);
  assert.match(manifest, /android:configChanges="[^"]*\|fontScale"/);
  assert.match(manifest, /AstryxAuthRedirectActivity/);
  assert.match(manifest, /android:name="org.astryx.platform.auth.projectCallbackHosts" android:value="\$\{astryxProjectCallbackHosts\}"/);
  assert.doesNotMatch(manifest, /networkSecurityConfig/); // no preview capability listed
  // No android:defaultLocale (AST-082 FR5/FR5b: on the emulator it made results depend on the order screens ran in and
  // emptied the locale list, so plural calls threw); the generator never writes it and the manifest has no key for it.
  assert.doesNotMatch(manifest, /defaultLocale/);
  // Backup parity with iPhone by default: allowBackup false plus the extraction rules excluding every domain from both sections.
  assert.match(manifest, /android:allowBackup="false"/);
  // The bundle root for a Debug build's Metro (AstryxReactApplication reads it; Info.plist AstryxBundleRoot's twin).
  // The generated pre-entry, which imports the manifest's entry (index.app) last.
  assert.match(manifest, /android:name="org.astryx.platform.bundleRoot" android:value="\.astryx\/entry"/);
  const testingAndroid = text((await shell.generate(fixture(MANIFEST), {profiles: ['testing']})).android, 'app/src/main/AndroidManifest.xml');
  assert.match(testingAndroid, /platform.bundleRoot" android:value="\.astryx\/entry"/);
  assert.match(manifest, /android:dataExtractionRules="@xml\/astryx_data_extraction_rules"/);
  const rules = text(android, 'app/src/main/res/xml/astryx_data_extraction_rules.xml');
  for (const section of ['cloud-backup', 'device-transfer']) {
    const body = new RegExp(`<${section}>([\\s\\S]*?)</${section}>`).exec(rules)[1];
    for (const domain of ['root', 'file', 'database', 'sharedpref', 'external']) assert.match(body, new RegExp(`<exclude domain="${domain}" path="." />`));
  }
  const system = await shell.generate(fixture({...MANIFEST, shell: {...MANIFEST.shell, android: {...MANIFEST.shell.android, backup: 'system'}}}));
  const systemManifest = text(system.android, 'app/src/main/AndroidManifest.xml');
  assert.match(systemManifest, /android:allowBackup="true"/);
  assert.doesNotMatch(systemManifest, /defaultLocale/);
  assert.doesNotMatch(systemManifest, /dataExtractionRules/);
  assert.ok(!system.android.has('app/src/main/res/xml/astryx_data_extraction_rules.xml'));
  assert.throws(() => manifestModule.normalizeShell({...MANIFEST.shell, android: {...MANIFEST.shell.android, backup: 'cloud'}}), /must be one of/);
  const gradle = text(android, 'app/build.gradle');
  assert.match(gradle, /namespace "org.astryx.artifacts.rnastryx"/);
  assert.match(gradle, /applicationId\(\(project.findProperty\("astryxApplicationId"\) \?: "org.astryx.artifacts.rnastryx"\).toString\(\)\)/);
  assert.match(gradle, /versionCode\(\(project.findProperty\("astryxVersionCode"\) \?: "7"\).toString\(\).toInteger\(\)\)/);
  assert.match(gradle, /versionName "1.0"/);
  assert.match(gradle, /entryFile = file\("\.\.\/\.\.\/\.astryx\/entry\.js"\)/);
  // Metro's workers for the Release bundle, always bounded: METRO_MAX_WORKERS, else ASTRYX_SLOT_MAX_WORKERS, else 8.
  assert.ok(gradle.includes('    extraPackagerArgs = ["--max-workers", (System.getenv("METRO_MAX_WORKERS") ?: System.getenv("ASTRYX_SLOT_MAX_WORKERS") ?: "8").toString()]\n'), 'react {} bounds Metro\'s workers from the environment, default 8');
  assert.equal(gradle.match(/^ {4}extraPackagerArgs =/gm).length, 1);
  assert.ok(gradle.indexOf('extraPackagerArgs = [') > gradle.indexOf('react {\n') && gradle.indexOf('extraPackagerArgs = [') < gradle.indexOf('autolinkLibrariesWithApp()'), 'inside react {}');
  assert.match(gradle, /astryxSetting\("ASTRYX_SSO_AUTHORIZE"\)/);
  assert.match(gradle, /fileTree\("\$\{rootDir\}\/..\/..\/shared"\)/);
  assert.match(gradle, /astryxReleaseSigning \? signingConfigs.release : signingConfigs.debug/);
  assert.doesNotMatch(gradle, /com\.helloworld/);
  const properties = text(android, 'gradle.properties');
  assert.match(properties, /^astryxCapabilities=camera,media,web$/m);
  assert.match(properties, /^edgeToEdgeEnabled=true$/m);
  assert.equal(properties.match(/^edgeToEdgeEnabled=/gm).length, 1);
  assert.match(text(android, 'settings.gradle'), /rootProject.name = 'ArtifactRnAstryx'/);
  assert.match(text(android, 'app/src/main/java/org/astryx/artifacts/rnastryx/MainActivity.kt'), /class MainActivity : AstryxReactActivity\(\)/);
  assert.match(text(android, 'app/src/main/java/org/astryx/artifacts/rnastryx/MainApplication.kt'), /PackageList\(this\).packages/);
  assert.match(text(android, 'app/src/main/java/org/astryx/artifacts/rnastryx/MainApplication.kt'), /override fun loadReactNative\(\) = ReactNativeApplicationEntryPoint.loadReactNative\(this\)/);
  assert.match(text(android, 'app/src/main/res/values/strings.xml'), /<string name="app_name">Sample RN Astryx<\/string>/);
  assert.ok(android.has('app/src/main/assets/fonts/Figtree-Bold.ttf'));
  assert.ok(!android.has('app/src/main/assets/fonts/Figtree-400.ttf'));
  assert.ok(android.has('app/src/main/res/mipmap-xxxhdpi/ic_launcher.png'));
  assert.ok(!android.has('app/src/main/res/mipmap-mdpi/ic_launcher.png'), 'the app\'s icons replace the template\'s');
  assert.equal(android.get('gradlew').mode, 0o755);
});

test('profiles: dev + testing compose; a shipped shell lists no test module anywhere', async () => {
  const root = fixture();
  const ship = await shell.generate(root);
  const both = await shell.generate(root, {profiles: ['dev', 'testing']});
  assert.deepEqual(both.manifest.shell.applied, ['dev', 'testing']);
  const plist = text(both.ios, 'ArtifactRnAstryx/Info.plist');
  assert.match(plist, /<key>AstryxLaunchModules<\/key>\n\t<array>\n\t\t<string>ArtifactsLiveMock<\/string>\n\t\t<string>ArtifactsUnmountBench<\/string>/);
  assert.match(plist, /<string>Sample RN Dev<\/string>/);
  assert.match(plist, /<key>AstryxBundleRoot<\/key>\n\t<string>\.astryx\/entry<\/string>/);
  assert.match(text(both.entry, 'entry.js'), /^import '\.\.\/index\.testing';$/m);
  assert.match(text(both.ios, 'ArtifactRnAstryx.xcodeproj/project.pbxproj'), /ASSETCATALOG_COMPILER_APPICON_NAME = AppIconDev;/);
  assert.match(text(both.android, 'app/src/main/AndroidManifest.xml'), /launchModules" android:value="ArtifactsLiveMock,ArtifactsUnmountBench"/);
  assert.match(text(both.android, 'app/build.gradle'), /entryFile = file\("\.\.\/\.\.\/\.astryx\/entry\.js"\)/);
  for (const files of [ship.ios, ship.android, ship.entry]) {
    for (const [, {content}] of files) {
      const body = Buffer.isBuffer(content) ? content.toString('latin1') : content;
      assert.doesNotMatch(body, /ArtifactsLiveMock|ArtifactsUnmountBench|index\.testing/);
    }
  }
});

// ---- The pre-entry (.astryx/entry.js) -----------------------------------------------------------------------------------

test('the pre-entry: en, then each declared language once, then the manifest\'s entry; the bundle root on both platforms', async () => {
  const {entrySource, dataName, pluralRulesData, ENTRY_ROOT} = require('./entry');
  const root = isolatedFixture();
  const {entry} = await shell.generate(root);
  // The font registry derived from the manifest's fonts rides beside the pre-entry, which registers it before the app's entry.
  assert.deepEqual([...entry.keys()], ['fonts.json', 'fonts.js', 'entry.js', '.generated.json']);
  assert.equal(
    text(entry, 'entry.js'),
    [
      '// Generated by @astryxdesign/react-native shell from package.json (astryx.shell). Do not edit: .astryx/ is written again by every build.',
      "import '@astryxdesign/react-native/shell/plural-data/en';",
      "import '@astryxdesign/react-native/shell';",
      "import './fonts.js';",
      "import '../index.app';",
      '',
    ].join('\n'),
  );
  // The registration module: imports only in the pre-entry, so the ES module order guarantees it runs before the entry.
  assert.equal(
    text(entry, 'fonts.js'),
    [
      '// Generated by @astryxdesign/react-native shell from package.json (astryx.shell). Do not edit: .astryx/ is written again by every build.',
      "import {registerShellFonts} from '@astryxdesign/react-native/shell';",
      "import shellFonts from './fonts.json';",
      '',
      'registerShellFonts(shellFonts);',
      '',
    ].join('\n'),
  );
  assert.deepEqual(JSON.parse(text(entry, 'fonts.json')), {
    version: 1,
    faces: [
      {file: 'Figtree-Regular', family: 'Figtree', style: 'normal', weight: 400, postScriptName: 'Figtree-Regular', variable: false},
      {file: 'Figtree-Bold', family: 'Figtree', style: 'normal', weight: 700, postScriptName: 'Figtree-Bold', variable: false},
    ],
  });
  // No fonts in the manifest: no registry file, no registration lines.
  const fontless = await shell.generate(isolatedFixture({...MANIFEST, shell: {...MANIFEST.shell, fonts: []}}));
  assert.deepEqual([...fontless.entry.keys()], ['entry.js', '.generated.json']);
  assert.doesNotMatch(text(fontless.entry, 'entry.js'), /fonts\.js/);
  assert.equal(ENTRY_ROOT, '.astryx/entry');
  // Declared localizations, in manifest order after en (deduplicated, en once); a region or script tag uses its
  // language's data unless CLDR gives it rules of its own (pt-PT).
  const localized = await shell.generate(isolatedFixture({...MANIFEST, shell: {...MANIFEST.shell, localizations: ['ar', 'en-GB', 'he', 'pt-BR', 'pt-PT', 'zh-Hant', 'ar-EG']}}));
  assert.deepEqual(
    text(localized.entry, 'entry.js').split('\n').filter(line => line.startsWith('import ') && line !== "import './fonts.js';"),
    [...['en', 'ar', 'he', 'pt', 'pt-PT', 'zh'].map(name => `import '@astryxdesign/react-native/shell/plural-data/${name}';`), "import '@astryxdesign/react-native/shell';", "import '../index.app';"],
  );
  // The names: the data package's locale files that the library also has a module for (the fixture's data package
  // names two, kok and kok-Latn, that @formatjs/intl-pluralrules 6.3.1 does not have, so the library has no module).
  assert.deepEqual(pluralRulesData(root), {version: DATA_VERSION, names: [...DATA_NAMES].filter(name => fs.existsSync(path.join(LIBRARY_ROOT, 'src/shell/plural-data', `${name}.ts`))).sort()});
  assert.ok(!pluralRulesData(root).names.includes('kok'));
  assert.equal(dataName('PT-pt', DATA_NAMES), 'pt-PT');
  assert.equal(dataName('kok-Latn', DATA_NAMES), 'kok-Latn');
  assert.equal(dataName('kok-Deva', DATA_NAMES), 'kok');
  assert.equal(dataName('sr-Latn', DATA_NAMES), 'sr');
  // No conditionals, no require, nothing but data imports, the library's shell entry, the font registration and the entry.
  // Every bare import names the library (an app always declares it): never its dependency, which pnpm keeps from the app.
  for (const line of entrySource(localized.manifest, {names: DATA_NAMES}).split('\n').slice(1).filter(Boolean)) assert.match(line, /^import '(@astryxdesign\/react-native\/shell\/plural-data\/[A-Za-z-]+|@astryxdesign\/react-native\/shell|\.\.\/index\.app)';$/);
  for (const line of entrySource(localized.manifest, {names: DATA_NAMES}, {fonts: true}).split('\n').slice(1).filter(Boolean)) assert.match(line, /^import '(@astryxdesign\/react-native\/shell\/plural-data\/[A-Za-z-]+|@astryxdesign\/react-native\/shell|\.\/fonts\.js|\.\.\/index\.app)';$/);
});

test('the pre-entry needs the plural-rules data where the app resolves modules, at the library\'s version, with rules for each declared language', async () => {
  await assert.rejects(() => shell.generate(isolatedFixture(MANIFEST, {data: false})), /@formatjs\/intl-pluralrules does not resolve from @astryxdesign\/react-native .* or the app .*Reinstall the app's dependencies \(npm install\)/s);
  const old = isolatedFixture(MANIFEST, {data: false});
  installData(old, {version: '0.0.1'});
  await assert.rejects(() => shell.generate(old), new RegExp(`resolves at 0\\.0\\.1 \\(.*\\), but @astryxdesign/react-native depends on ${DATA_VERSION.replace(/\./g, '\\.')}`));
  await assert.rejects(() => shell.generate(isolatedFixture({...MANIFEST, shell: {...MANIFEST.shell, localizations: ['en', 'tlh']}})), /"tlh" has no plural rules in @formatjs\/intl-pluralrules/);
  // The platforms generate from the same check: an app without the package gets no shell at all, never one without data.
  await assert.rejects(() => shell.generate(isolatedFixture(MANIFEST, {data: false}), {platforms: ['ios']}), /does not resolve from @astryxdesign\/react-native/);
});

/**
 * An app as pnpm installs it (its default isolated node_modules): the library's real folder in the store
 * (node_modules/.pnpm/<id>/node_modules/@astryxdesign/react-native), linked from the app's node_modules; the
 * library's dependency (the data package) beside it in the store and nowhere in the app's node_modules. `modules`:
 * the locale names the library has plural-data modules for (null: a library that predates them).
 */
function pnpmFixture({modules = ['ar', 'en'], appData = false, lockfile = 'pnpm-lock.yaml', slim = false} = {}) {
  const root = fixture(MANIFEST, {data: false});
  const store = path.join(root, 'node_modules/.pnpm/@astryxdesign+react-native@0.1.0/node_modules');
  const library = path.join(store, '@astryxdesign/react-native');
  fs.mkdirSync(library, {recursive: true});
  fs.writeFileSync(path.join(library, 'package.json'), JSON.stringify({name: '@astryxdesign/react-native', version: '0.1.0', dependencies: {'@formatjs/intl-pluralrules': DATA_VERSION}}));
  if (modules && slim) {
    // The slim package: no TypeScript source copy, only the compiled lib/ modules (and their declarations).
    fs.mkdirSync(path.join(library, 'lib/src/shell/plural-data'), {recursive: true});
    for (const name of modules) {
      fs.writeFileSync(path.join(library, `lib/src/shell/plural-data/${name}.js`), `"use strict";\n\nrequire("@formatjs/intl-pluralrules/locale-data/${name}.js");\n`);
      fs.writeFileSync(path.join(library, `lib/src/shell/plural-data/${name}.d.ts`), 'export {};\n');
    }
  } else if (modules) {
    fs.mkdirSync(path.join(library, 'src/shell/plural-data'), {recursive: true});
    for (const name of modules) fs.writeFileSync(path.join(library, `src/shell/plural-data/${name}.ts`), `import '@formatjs/intl-pluralrules/locale-data/${name}.js';\n`);
  }
  installData(path.join(store, '..'), {names: ['ar', 'de', 'en']}); // → <store>/@formatjs/intl-pluralrules
  fs.mkdirSync(path.join(root, 'node_modules/@astryxdesign'), {recursive: true});
  fs.symlinkSync(library, path.join(root, 'node_modules/@astryxdesign/react-native'), 'dir');
  if (appData) installData(root); // the rc.16 workaround: the app lists the data package itself
  if (lockfile) fs.writeFileSync(path.join(root, lockfile), '');
  return {root, library, store};
}

test('pnpm\'s isolated node_modules: the pre-entry reaches the data through the library (resolved from the library\'s store folder, never from the app), and an app that also lists the data package keeps working', async () => {
  const {root, library, store} = pnpmFixture();
  assert.ok(!fs.existsSync(path.join(root, 'node_modules/@formatjs')), 'the app\'s node_modules has no @formatjs (pnpm gives an app only what it declares)');
  const {libraryRoot, pluralRulesData} = require('./entry');
  assert.equal(libraryRoot(root).root, fs.realpathSync(library), 'the library the app resolves, at its real (store) folder');
  // The data names: the library's modules that the data package (beside the library in the store) has a file for.
  assert.deepEqual(pluralRulesData(root), {version: DATA_VERSION, names: ['ar', 'en']});
  const generated = await shell.generate(root);
  const entry = text(generated.entry, 'entry.js');
  assert.match(entry, /^import '@astryxdesign\/react-native\/shell\/plural-data\/en';$/m);
  for (const specifier of [...entry.matchAll(/^import '([^']+)';$/gm)].map(match => match[1])) {
    assert.ok(specifier.startsWith('.') || specifier === '@astryxdesign/react-native/shell' || specifier.startsWith('@astryxdesign/react-native/shell/plural-data/'), `${specifier}: the app declares only the library`);
  }
  // The rc.16 workaround (the app lists @formatjs/intl-pluralrules too): the same pre-entry; that copy is unused.
  const workaround = pnpmFixture({appData: true});
  assert.equal(text((await shell.generate(workaround.root)).entry, 'entry.js'), entry);
  assert.ok(fs.existsSync(path.join(store, '@formatjs/intl-pluralrules/package.json')));
});

test('the slim package (no src/ TypeScript): the locale data names come from its compiled lib/ modules, and the pre-entry is the same as with sources', async () => {
  const {root} = pnpmFixture({slim: true});
  const {pluralRulesData} = require('./entry');
  assert.deepEqual(pluralRulesData(root), {version: DATA_VERSION, names: ['ar', 'en']});
  const slimEntry = text((await shell.generate(root)).entry, 'entry.js');
  const sources = pnpmFixture();
  assert.equal(slimEntry, text((await shell.generate(sources.root)).entry, 'entry.js'));
  // Neither layout: the library predates the modules (the message is unchanged).
  const none = pnpmFixture({modules: null});
  assert.throws(() => pluralRulesData(none.root), /has no shell\/plural-data modules \(it predates them\)/);
});

test('settings.gradle: React Native\'s Gradle plugin from React Native\'s folder, as a String path (Gradle 9 finds no plugin through `new File(…)`); codegen and hermesc set from there too', async () => {
  const {android} = await shell.generate(fixture());
  const settings = text(android, 'settings.gradle');
  const includes = settings.split('\n').filter(line => line.includes('includeBuild('));
  assert.equal(includes.length, 2, settings);
  for (const line of includes) {
    assert.match(line, /includeBuild\(providers\.exec \{ workingDir\(rootDir\); commandLine\(System\.getenv\("NODE_BINARY"\) \?: "node", "--print", "\(\(\) => \{.*require\.resolve\('@react-native\/gradle-plugin\/package\.json', \{paths: \[require\.resolve\('react-native\/package\.json'\)\]\}\).*\}\)\(\)"\) \}\.standardOutput\.asText\.get\(\)\.trim\(\)\)/);
    assert.doesNotMatch(line, /new File\(|node_modules\/@react-native\/gradle-plugin/);
  }
  assert.equal(new Set(includes.map(gradlePluginScript)).size, 1, 'both includeBuild lines run the same script');
  const build = text(android, 'app/build.gradle');
  assert.match(build, /^ {4}codegenDir = file\(astryxReactNativeDependency\("@react-native\/codegen"\)\)$/m);
  assert.match(build, /^ {4}hermesCommand = astryxReactNativeDependency\("hermes-compiler"\) \+ "\/hermesc\/%OS-BIN%\/hermesc"/m);
  assert.match(build, /^def astryxReactNativeDependency\(String name\) \{$/m);
});

/** The Node script an includeBuild line of settings.gradle prints the Gradle plugin's folder with (its Groovy string, unescaped). */
function gradlePluginScript(line) {
  const literal = line.match(/"--print", ("(?:[^"\\]|\\.)*")\)/)[1];
  return literal.slice(1, -1).replace(/\\(.)/g, '$1');
}

function writePackage(dir, name, extra = {}) {
  fs.mkdirSync(dir, {recursive: true});
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({name, version: '0.88.0'}));
  for (const [file, content] of Object.entries(extra)) {
    fs.mkdirSync(path.dirname(path.join(dir, file)), {recursive: true});
    fs.writeFileSync(path.join(dir, file), content);
  }
}

test('the Gradle plugin builds where it is when it sits under the app\'s node_modules, and from a copy in the Android project when it resolves into a package store outside the app (pnpm\'s global virtual store)', async () => {
  const {android} = await shell.generate(fixture());
  const script = gradlePluginScript(text(android, 'settings.gradle').split('\n').find(line => line.includes('includeBuild(')));
  const run = root => {
    fs.mkdirSync(path.join(root, 'android'), {recursive: true});
    return execFileSync(process.execPath, ['--print', script], {cwd: path.join(root, 'android'), encoding: 'utf8'}).trim();
  };
  // npm / yarn / pnpm's default layout: React Native and its plugin under the app's own node_modules.
  const local = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-gradle-plugin-local-'));
  writePackage(path.join(local, 'node_modules/react-native'), 'react-native');
  writePackage(path.join(local, 'node_modules/@react-native/gradle-plugin'), '@react-native/gradle-plugin');
  assert.equal(run(local), fs.realpathSync(path.join(local, 'node_modules/@react-native/gradle-plugin')));
  assert.ok(!fs.existsSync(path.join(local, 'android/.react-native-gradle-plugin')), 'nothing copied');
  // The global virtual store: the app's node_modules/react-native links into a store outside the app.
  const app = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-gradle-plugin-app-'));
  const store = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-gradle-plugin-store-'));
  const rn = path.join(store, 'links/react-native/0.88.0/h1/node_modules/react-native');
  const plugin = path.join(store, 'links/react-native/0.88.0/h1/node_modules/@react-native/gradle-plugin');
  writePackage(rn, 'react-native');
  writePackage(plugin, '@react-native/gradle-plugin', {'settings.gradle.kts': 'rootProject.name = "gradle-plugin-root"\n', 'build/old.jar': 'x', '.gradle/cache': 'x', 'shared/build/y.class': 'y'});
  fs.mkdirSync(path.join(app, 'node_modules'), {recursive: true});
  fs.symlinkSync(rn, path.join(app, 'node_modules/react-native'), 'dir');
  const copy = path.join(fs.realpathSync(app), 'android/.react-native-gradle-plugin');
  assert.equal(run(app), copy);
  assert.equal(fs.readFileSync(path.join(copy, 'settings.gradle.kts'), 'utf8'), 'rootProject.name = "gradle-plugin-root"\n');
  for (const output of ['build', '.gradle', 'shared/build']) assert.ok(!fs.existsSync(path.join(copy, output)), `${output}: a store build output is not copied`);
  assert.equal(fs.readFileSync(path.join(copy, '.astryx-source'), 'utf8'), fs.realpathSync(plugin));
  fs.writeFileSync(path.join(copy, 'kept'), '');
  assert.equal(run(app), copy);
  assert.ok(fs.existsSync(path.join(copy, 'kept')), 'the same store folder: the copy is reused');
  // Root build.gradle: libraries resolving into a store build into this project's build folder.
  const root = text(android, 'build.gradle');
  assert.match(root, /^subprojects \{$/m);
  assert.match(root, /layout\.buildDirectory = rootProject\.layout\.buildDirectory\.dir\("package-store\/"/);
  assert.match(root, /contains\("node_modules"\)/);
});

test('a library that predates the plural-data modules is refused with the app\'s own package manager\'s commands; so is a missing data package', async () => {
  for (const [lockfile, exec, install] of [['pnpm-lock.yaml', 'pnpm exec', 'pnpm install'], ['yarn.lock', 'yarn', 'yarn install'], ['package-lock.json', 'npx', 'npm install']]) {
    const old = pnpmFixture({modules: null, lockfile});
    await assert.rejects(() => shell.generate(old.root), new RegExp(`@astryxdesign/react-native 0\\.1\\.0 at .* has no shell/plural-data modules \\(it predates them\\).*\\(${exec} astryx-react-native shell\\)`, 's'), lockfile);
    const bare = pnpmFixture({lockfile});
    fs.rmSync(path.join(bare.store, '@formatjs'), {recursive: true});
    await assert.rejects(() => shell.generate(bare.root), new RegExp(`does not resolve from @astryxdesign/react-native .*Reinstall the app's dependencies \\(${install}\\)`, 's'), lockfile);
  }
});

test('the data version check: exact, caret and tilde specs', () => {
  const {satisfies} = require('./entry');
  assert.equal(satisfies('6.3.1', '6.3.1'), true);
  assert.equal(satisfies('6.3.2', '6.3.1'), false);
  assert.equal(satisfies('6.4.0', '^6.3.1'), true);
  assert.equal(satisfies('7.0.0', '^6.3.1'), false);
  assert.equal(satisfies('6.3.0', '^6.3.1'), false);
  assert.equal(satisfies('6.3.9', '~6.3.1'), true);
  assert.equal(satisfies('6.4.0', '~6.3.1'), false);
  assert.equal(satisfies('0.2.5', '^0.2.1'), true);
  assert.equal(satisfies('0.3.0', '^0.2.1'), false);
});

test('ensureEntry: null for an app without astryx.shell; writes an absent pre-entry (with the font registry); fails on one that differs', async () => {
  const plain = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-shell-'));
  fs.writeFileSync(path.join(plain, 'package.json'), JSON.stringify({name: 'plain'}));
  assert.equal(await shell.ensureEntry(plain), null);
  const generatedNames = ['.generated.json', 'entry.js', 'fonts.js', 'fonts.json'];
  const root = isolatedFixture();
  const file = await shell.ensureEntry(root);
  assert.equal(file, path.join(root, '.astryx/entry.js'));
  assert.match(fs.readFileSync(file, 'utf8'), /^import '\.\.\/index\.app';$/m);
  assert.equal(await shell.ensureEntry(root), file, 'present and current: used as it is');
  assert.deepEqual(fs.readdirSync(path.join(root, '.astryx')).sort(), generatedNames, 'no temporary file is left behind');
  assert.deepEqual(fs.readdirSync(root).filter(name => name.startsWith('.astryx-entry.')), [], 'nor beside the folder');
  // Two at once on a fresh tree (parallel gate steps): both succeed with the same files.
  const fresh = isolatedFixture();
  const [a, b] = await Promise.all([shell.ensureEntry(fresh), shell.ensureEntry(fresh)]);
  assert.equal(a, b);
  assert.deepEqual(fs.readdirSync(path.join(fresh, '.astryx')).sort(), generatedNames);
  // One file of the folder gone (the font registry): written again, the rest kept.
  fs.rmSync(path.join(fresh, '.astryx/fonts.json'));
  assert.equal(await shell.ensureEntry(fresh), a);
  assert.deepEqual(fs.readdirSync(path.join(fresh, '.astryx')).sort(), generatedNames);
  fs.appendFileSync(file, '// edited\n');
  await assert.rejects(() => shell.ensureEntry(root), /\.astryx\/ differs from package.json \(entry\.js differs\); edited by hand: run `shell` to write it again/);
  await assert.rejects(() => shell.ensureEntry(isolatedFixture(MANIFEST, {data: false})), /does not resolve from @astryxdesign\/react-native/);
});

test('ensureEntry after a package upgrade: a .astryx/ an earlier version wrote (its marker\'s digests all match) is regenerated with one line; a hand-edited one, one with an extra file, and one without the marker are refused; autoUpgrade: false refuses too; the shell verb\'s --ensure and --check --auto-upgrade do the same', async () => {
  const {version} = require('../../package.json');
  const marker = root => JSON.parse(fs.readFileSync(path.join(root, '.astryx/.generated.json'), 'utf8'));
  // What "an earlier version wrote": today's files, with the marker's version and the entry's content as that version had them.
  const olderOutput = root => {
    const entry = path.join(root, '.astryx/entry.js');
    const older = fs.readFileSync(entry, 'utf8').replace(/^\/\/.*\n/, '// generated by an earlier release\n');
    fs.writeFileSync(entry, older);
    const m = marker(root);
    m.version = '0.0.1-rc.17';
    m.files['entry.js'] = require('crypto').createHash('sha256').update(older).digest('hex');
    fs.writeFileSync(path.join(root, '.astryx/.generated.json'), `${JSON.stringify(m, null, 2)}\n`);
    return older;
  };
  const lines = [];
  const log = line => lines.push(line);
  // 1. Pristine output of rc.17 → regenerated, one line, current afterwards.
  const root = fixture();
  await shell.ensureEntry(root, {log});
  assert.equal(marker(root).version, version);
  const older = olderOutput(root);
  assert.deepEqual(shell.entryUpgradeable(root), {upgradable: true, from: '0.0.1-rc.17'});
  assert.equal(await shell.ensureEntry(root, {log}), path.join(root, '.astryx/entry.js'));
  assert.deepEqual(lines, [`Updated .astryx/ for @astryxdesign/react-native ${version}`]);
  assert.notEqual(fs.readFileSync(path.join(root, '.astryx/entry.js'), 'utf8'), older);
  assert.equal(marker(root).version, version);
  assert.equal((await shell.check(root, {platforms: [shell.ENTRY_DIR]})).isClean, true);
  lines.length = 0;
  assert.equal(await shell.ensureEntry(root, {log}), path.join(root, '.astryx/entry.js'));
  assert.deepEqual(lines, [], 'current: nothing said');
  // 2. Hand-edited (a digest differs): refused, naming the hand edit; autoUpgrade: false refuses a pristine older one too.
  const edited = fixture();
  await shell.ensureEntry(edited, {log});
  olderOutput(edited);
  fs.appendFileSync(path.join(edited, '.astryx/entry.js'), '// mine\n');
  assert.match(shell.entryUpgradeable(edited).why, /^edited: entry\.js$/);
  await assert.rejects(() => shell.ensureEntry(edited, {log}), /\.astryx\/ differs from package\.json \(.*entry\.js differs.*\); edited by hand: run `shell` to write it again/);
  const frozen = fixture();
  await shell.ensureEntry(frozen, {log});
  olderOutput(frozen);
  await assert.rejects(() => shell.ensureEntry(frozen, {log, autoUpgrade: false}), /\.astryx\/ differs from package\.json/);
  // 3. An extra file beside the generator's: refused (not an upgrade).
  const extra = fixture();
  await shell.ensureEntry(extra, {log});
  olderOutput(extra);
  fs.writeFileSync(path.join(extra, '.astryx/notes.js'), '');
  assert.match(shell.entryUpgradeable(extra).why, /^extra: notes\.js$/);
  await assert.rejects(() => shell.ensureEntry(extra, {log}), /notes\.js not generated\); extra: notes\.js: run `shell`/);
  // 3b. No marker but every file byte-for-byte current (a checkout from before the marker): the marker is adopted, silently.
  const adopt = fixture();
  await shell.ensureEntry(adopt, {log});
  fs.rmSync(path.join(adopt, '.astryx/.generated.json'));
  lines.length = 0;
  assert.equal(await shell.ensureEntry(adopt, {log}), path.join(adopt, '.astryx/entry.js'));
  assert.deepEqual(lines, []);
  assert.equal(marker(adopt).version, version);
  // 4. No marker (a folder from before rc.18, as rc.16's) whose files all open with the generator's header and bear its names:
  // regenerated, the old folder moved aside by exact path (never deleted), the line says where.
  const unmarked = fixture();
  await shell.ensureEntry(unmarked, {log});
  fs.rmSync(path.join(unmarked, '.astryx/.generated.json'));
  const older2 = fs.readFileSync(path.join(unmarked, '.astryx/entry.js'), 'utf8').replace(/\n$/, '\n// an older release\'s tail\n');
  fs.writeFileSync(path.join(unmarked, '.astryx/entry.js'), older2);
  assert.deepEqual(shell.entryUpgradeable(unmarked), {upgradable: false, why: 'no marker'}, 'without the generated names, no judgement');
  lines.length = 0;
  assert.equal(await shell.ensureEntry(unmarked, {log}), path.join(unmarked, '.astryx/entry.js'));
  assert.equal(lines.length, 1);
  assert.match(lines[0], new RegExp(`^Updated \\.astryx/ for @astryxdesign/react-native ${version.replace(/\./g, '\\.')}; the previous folder is in \\.astryx\\.before-upgrade-to-${version.replace(/\./g, '\\.')}/$`));
  const asideDir = lines[0].match(/in (\.astryx\.before-upgrade-to-[\w.-]+)\//)[1];
  assert.equal(fs.readFileSync(path.join(unmarked, asideDir, 'entry.js'), 'utf8'), older2, 'the old folder is kept as it was');
  assert.equal(marker(unmarked).version, version);
  assert.equal((await shell.check(unmarked, {platforms: [shell.ENTRY_DIR]})).isClean, true);
  // 4b. No marker and a file WITHOUT the generator's header (a hand-made entry): refused, naming it; nothing moved.
  const handmade = fixture();
  await shell.ensureEntry(handmade, {log});
  fs.rmSync(path.join(handmade, '.astryx/.generated.json'));
  fs.writeFileSync(path.join(handmade, '.astryx/entry.js'), "import './my-entry';\n");
  await assert.rejects(() => shell.ensureEntry(handmade, {log}), /no marker, and without the generator's header: entry\.js: run `shell` to write it again/);
  assert.equal(fs.readFileSync(path.join(handmade, '.astryx/entry.js'), 'utf8'), "import './my-entry';\n");
  assert.ok(!fs.readdirSync(handmade).some(name => name.startsWith('.astryx.before-')));
  // 4c. No marker and a file the generator never names: refused, naming it.
  const foreign = fixture();
  await shell.ensureEntry(foreign, {log});
  fs.rmSync(path.join(foreign, '.astryx/.generated.json'));
  fs.writeFileSync(path.join(foreign, '.astryx/extra.js'), '');
  await assert.rejects(() => shell.ensureEntry(foreign, {log}), /no marker, and not the generator's: extra\.js/);
  // 4d. Every write goes through a temporary file beside .astryx/ and a rename: none is left behind.
  for (const root2 of [root, unmarked, adopt]) assert.deepEqual(fs.readdirSync(root2).filter(name => name.startsWith('.astryx-entry.')), [], 'no temporary file left');
  // 5. The verb: --ensure regenerates a pristine older folder with the line; --check --auto-upgrade too; plain --check still reports.
  const out = [];
  const stdout = process.stdout.write.bind(process.stdout);
  const stderr = process.stderr.write.bind(process.stderr);
  process.stdout.write = chunk => (out.push(String(chunk)), true);
  process.stderr.write = chunk => (out.push(String(chunk)), true);
  try {
    const verb = fixture();
    await shell.write(verb);
    olderOutput(verb);
    assert.equal(await cli.main(['shell', '--app', verb, '--ensure']), 0, out.join(''));
    assert.match(out.join(''), new RegExp(`Updated \\.astryx/ for @astryxdesign/react-native ${version.replace(/\./g, '\\.')}`));
    assert.equal(marker(verb).version, version);
    olderOutput(verb);
    out.length = 0;
    assert.notEqual(await cli.main(['shell', '--app', verb, '--check', '--platform', 'android']), 0, 'plain --check reports the drift');
    out.length = 0;
    fs.appendFileSync(path.join(verb, '.astryx/entry.js'), '// mine\n');
    assert.notEqual(await cli.main(['shell', '--app', verb, '--check', '--platform', 'android', '--auto-upgrade']), 0, 'a hand edit is never upgraded');
    assert.match(out.join(''), /shell: differences \(\.astryx\/ edited by hand\); run `shell` to regenerate/);
    fs.writeFileSync(path.join(verb, '.astryx/entry.js'), fs.readFileSync(path.join(verb, '.astryx/entry.js'), 'utf8').replace('// mine\n', ''));
    out.length = 0;
    assert.equal(await cli.main(['shell', '--app', verb, '--check', '--platform', 'android', '--auto-upgrade']), 0, out.join(''));
    assert.match(out.join(''), /Updated \.astryx\/ for @astryxdesign\/react-native/);
    assert.equal(marker(verb).version, version);
  } finally {
    process.stdout.write = stdout;
    process.stderr.write = stderr;
  }
});

test('the pre-entry: written with any platform, deterministic, --check reports an edit and an extra file, --ensure writes it when absent', async () => {
  const root = fixture();
  const first = await shell.generate(root);
  const second = await shell.generate(root, {platforms: ['ios']});
  assert.equal(text(first.entry, 'entry.js'), text(second.entry, 'entry.js'));
  const written = await shell.write(root, {platforms: ['android']});
  assert.equal(written.entry.written, 4);
  assert.ok(fs.existsSync(path.join(root, '.astryx/entry.js')) && fs.existsSync(path.join(root, '.astryx/fonts.json')) && fs.existsSync(path.join(root, '.astryx/fonts.js')));
  assert.equal((await shell.write(root, {platforms: ['android']})).entry.written, 0, 'writing again leaves it untouched');
  let result = await shell.check(root, {platforms: ['android']});
  assert.equal(result.isClean, true);
  fs.appendFileSync(path.join(root, '.astryx/entry.js'), "import './hack';\n");
  fs.writeFileSync(path.join(root, '.astryx/other.js'), 'x');
  result = await shell.check(root, {platforms: ['android']});
  assert.equal(result.isClean, false);
  assert.deepEqual(result.entry.changed, ['entry.js']);
  assert.deepEqual(result.entry.extra, ['other.js']);
  await shell.write(root, {platforms: ['android']});
  assert.equal((await shell.check(root, {platforms: ['android']})).isClean, true);
  assert.ok(!fs.existsSync(path.join(root, '.astryx/other.js')), 'the folder is the generator\'s');
  // --ensure on a checkout with the platforms written but the pre-entry gone writes it, and never overwrites an edit.
  const out = [];
  const stdout = process.stdout.write.bind(process.stdout);
  const stderr = process.stderr.write.bind(process.stderr);
  process.stdout.write = chunk => (out.push(String(chunk)), true);
  process.stderr.write = chunk => (out.push(String(chunk)), true);
  try {
    await shell.write(root);
    fs.rmSync(path.join(root, '.astryx'), {recursive: true});
    assert.equal(await cli.main(['shell', '--app', root, '--ensure']), 0, out.join(''));
    assert.match(out.join(''), /\.astryx\/ written: the pre-entry/);
    assert.equal(fs.readFileSync(path.join(root, '.astryx/entry.js'), 'utf8'), text(first.entry, 'entry.js'));
    fs.appendFileSync(path.join(root, '.astryx/entry.js'), '// edited\n');
    out.length = 0;
    assert.equal(await cli.main(['shell', '--app', root, '--ensure']), 1);
    assert.match(out.join(''), /\.astryx\/entry\.js: differs/);
    assert.match(fs.readFileSync(path.join(root, '.astryx/entry.js'), 'utf8'), /\/\/ edited/);
  } finally {
    process.stdout.write = stdout;
    process.stderr.write = stderr;
  }
});

test('generation is deterministic and --check is clean after a write, reports an edit, an extra file and a removed one', async () => {
  const root = fixture();
  const first = await shell.generate(root);
  const second = await shell.generate(root);
  for (const platform of ['ios', 'android']) {
    assert.deepEqual([...first[platform].keys()], [...second[platform].keys()]);
    for (const [name, {content}] of first[platform]) assert.ok(Buffer.from(content).equals(Buffer.from(second[platform].get(name).content)), `${platform}/${name} is stable`);
  }
  const written = await shell.write(root);
  assert.equal(written.platforms.ios.removed, 0);
  assert.ok(written.platforms.ios.written > 10);
  let result = await shell.check(root);
  assert.equal(result.isClean, true);
  // Writing again changes nothing (and keeps mtimes: every file is unchanged).
  const again = await shell.write(root);
  assert.equal(again.platforms.ios.written, 0);
  assert.equal(again.platforms.android.written, 0);
  // A hand edit, an extra file and a removal.
  fs.appendFileSync(path.join(root, 'ios/ArtifactRnAstryx/SceneDelegate.swift'), '\nfunc hack() {}\n');
  fs.writeFileSync(path.join(root, 'android/app/src/main/java/Extra.kt'), 'class Extra');
  fs.rmSync(path.join(root, 'android/settings.gradle'));
  fs.mkdirSync(path.join(root, 'ios/Pods'), {recursive: true});
  fs.writeFileSync(path.join(root, 'ios/Pods/Manifest.lock'), 'x'); // build output: never compared
  result = await shell.check(root);
  assert.equal(result.isClean, false);
  assert.deepEqual(result.platforms.ios.changed, ['ArtifactRnAstryx/SceneDelegate.swift']);
  assert.deepEqual(result.platforms.ios.extra, []);
  assert.deepEqual(result.platforms.android.extra, ['app/src/main/java/Extra.kt']);
  assert.deepEqual(result.platforms.android.missing, ['settings.gradle']);
  // A write puts it right: the edit is overwritten, the extra file removed, the missing one back; build output stays.
  await shell.write(root);
  assert.equal((await shell.check(root)).isClean, true);
  assert.ok(fs.existsSync(path.join(root, 'ios/Pods/Manifest.lock')));
  assert.ok(!fs.existsSync(path.join(root, 'android/app/src/main/java/Extra.kt')));
});

test('a privacy manifest pod install aggregated (React Native\'s entry order, a reason an RN pod adds) neither differs nor is rewritten; a dropped reason or a changed tracking statement does', {skip: NO_PREVIEW}, async () => {
  const root = fixture({...MANIFEST, capabilities: ['preview']});
  await shell.write(root);
  const file = path.join(root, 'ios/ArtifactRnAstryx/PrivacyInfo.xcprivacy');
  const generated = fs.readFileSync(file, 'utf8');
  assert.equal((await shell.check(root)).isClean, true);
  // What React Native 0.88's `pod install` leaves: the same families and reasons, in its own order, with its own
  // whitespace (two-space indents, the dict keys as the aggregator writes them), plus a reason one of its pods declares.
  const {parsePlist} = require('./format');
  const data = parsePlist(generated);
  const entries = data.NSPrivacyAccessedAPITypes;
  assert.equal(entries.length, 4, 'file timestamp, boot time, disk space, user defaults');
  const reordered = [entries[2], entries[3], entries[1], entries[0]].map(entry => entry.NSPrivacyAccessedAPIType === 'NSPrivacyAccessedAPICategoryUserDefaults' ? {...entry, NSPrivacyAccessedAPITypeReasons: [...entry.NSPrivacyAccessedAPITypeReasons, '1C8F.1']} : entry);
  const aggregated = `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n<plist version="1.0">\n<dict>\n  <key>NSPrivacyAccessedAPITypes</key>\n  <array>\n${reordered.map(entry => `    <dict>\n      <key>NSPrivacyAccessedAPIType</key>\n      <string>${entry.NSPrivacyAccessedAPIType}</string>\n      <key>NSPrivacyAccessedAPITypeReasons</key>\n      <array>\n${entry.NSPrivacyAccessedAPITypeReasons.map(reason => `        <string>${reason}</string>`).join('\n')}\n      </array>\n    </dict>`).join('\n')}\n  </array>\n  <key>NSPrivacyCollectedDataTypes</key>\n  <array/>\n  <key>NSPrivacyTracking</key>\n  <false/>\n</dict>\n</plist>\n`;
  fs.writeFileSync(file, aggregated);
  assert.notEqual(aggregated, generated);
  const result = await shell.check(root);
  assert.equal(result.isClean, true, JSON.stringify(result.platforms.ios));
  // A write leaves the aggregated file as pod install left it (rewriting would only invite the next pod install to reorder it again).
  const again = await shell.write(root);
  assert.equal(again.platforms.ios.written, 0);
  assert.equal(fs.readFileSync(file, 'utf8'), aggregated);
  // A family or reason of ours missing, or the tracking statement changed, is reported and rewritten.
  fs.writeFileSync(file, aggregated.replace('        <string>E174.1</string>\n', ''));
  assert.deepEqual((await shell.check(root)).platforms.ios.changed, ['ArtifactRnAstryx/PrivacyInfo.xcprivacy']);
  fs.writeFileSync(file, aggregated.replace('<false/>', '<true/>'));
  assert.deepEqual((await shell.check(root)).platforms.ios.changed, ['ArtifactRnAstryx/PrivacyInfo.xcprivacy']);
  fs.writeFileSync(file, 'not a plist');
  assert.deepEqual((await shell.check(root)).platforms.ios.changed, ['ArtifactRnAstryx/PrivacyInfo.xcprivacy']);
  await shell.write(root);
  assert.equal(fs.readFileSync(file, 'utf8'), generated);
});

test('a project pod install has touched (its tool-managed settings) neither differs nor is rewritten; an identity edit does', async () => {
  const root = fixture();
  await shell.write(root);
  const file = path.join(root, 'ios/ArtifactRnAstryx.xcodeproj/project.pbxproj');
  const original = fs.readFileSync(file, 'utf8');
  // What react_native_post_install writes: a flag, the node_modules path, USE_HERMES, SWIFT conditions.
  const touched = original.replace(/PRODUCT_NAME = ArtifactRnAstryx;\n/g, 'PRODUCT_NAME = ArtifactRnAstryx;\n\t\t\t\tREACT_NATIVE_PATH = "${PODS_ROOT}/../../node_modules/react-native";\n\t\t\t\tUSE_HERMES = true;\n\t\t\t\tOTHER_CFLAGS = ("$(inherited)", "-DRCT_REMOVE_LEGACY_ARCH=1");\n');
  fs.writeFileSync(file, touched);
  assert.equal((await shell.check(root)).isClean, true);
  const written = await shell.write(root);
  assert.equal(written.platforms.ios.written, 0);
  assert.equal(fs.readFileSync(file, 'utf8'), touched, 'the pod-installed project is left alone');
  // The normalized forms agree; an identity edit (the bundle id) is a difference.
  assert.deepEqual(normalizePbxproj(touched), normalizePbxproj(original));
  // CocoaPods saves the project through Xcodeproj, which writes the objects in its own order and adds the settings at the
  // project level: still the same data (the third compile attempt of the lane found the comparison was order-sensitive).
  const sections = touched.split(/(\/\* Begin PBXBuildFile section \*\/\n)([\s\S]*?)(\/\* End PBXBuildFile section \*\/)/);
  assert.equal(sections.length, 5, 'the PBXBuildFile section is found');
  const reordered = sections[0] + sections[1] + sections[2].split('\n').filter(Boolean).reverse().join('\n') + '\n' + sections[3] + sections[4];
  const projectLevel = reordered.replace(/(83CBBA201A601CBA00E9B192 \/\* Debug \*\/ = \{\n\t\t\tisa = XCBuildConfiguration;\n\t\t\tbuildSettings = \{\n)/, '$1\t\t\t\tPODFILE_DIR = "$(SRCROOT)";\n\t\t\t\tREACT_NATIVE_PATH = "${PODS_ROOT}/../../node_modules/react-native";\n');
  assert.notEqual(projectLevel, touched);
  fs.writeFileSync(file, projectLevel);
  assert.equal((await shell.check(root)).isClean, true, 'a re-saved project with project-level tool settings is unchanged');
  assert.equal((await shell.write(root)).platforms.ios.written, 0);
  assert.equal(fs.readFileSync(file, 'utf8'), projectLevel);
  // A manifest change that touches the project (a build-number bump here: CURRENT_PROJECT_VERSION; a profile that changes
  // an identity setting would do the same) rewrites it — and carries pod install's settings over, so the bundle phase
  // keeps REACT_NATIVE_PATH without a fresh pod install (found in a consumer app's first adoption build).
  const packageJson = path.join(root, 'package.json');
  const bumped = JSON.parse(fs.readFileSync(packageJson, 'utf8'));
  bumped.astryx.shell.build = 8;
  fs.writeFileSync(packageJson, JSON.stringify(bumped, null, 2));
  const switched = await shell.write(root);
  assert.equal(switched.platforms.ios.written >= 1, true, 'the bump rewrites the project');
  const after = fs.readFileSync(file, 'utf8');
  assert.match(after, /CURRENT_PROJECT_VERSION = 8;/);
  assert.match(after, /REACT_NATIVE_PATH = "\$\{PODS_ROOT\}\/\.\.\/\.\.\/node_modules\/react-native";/);
  assert.match(after, /PODFILE_DIR = "\$\(SRCROOT\)";/);
  assert.match(after, /OTHER_CFLAGS = \(\n\t\t\t\t\t"\$\(inherited\)",\n\t\t\t\t\t"-DRCT_REMOVE_LEGACY_ARCH=1",\n\t\t\t\t\);/);
  assert.equal((await shell.check(root)).isClean, true, 'the carried settings are tool-managed: not drift');
  bumped.astryx.shell.build = 7;
  fs.writeFileSync(packageJson, JSON.stringify(bumped, null, 2));
  await shell.write(root);
  fs.writeFileSync(file, touched);
  fs.writeFileSync(file, touched.replace(/org\.astryx\.artifacts\.rnastryx/g, 'org.example.other'));
  const result = await shell.check(root);
  assert.deepEqual(result.platforms.ios.changed, ['ArtifactRnAstryx.xcodeproj/project.pbxproj']);
});

test('React Native\'s core choice is the plugin\'s astryx.ios.prebuiltCore: the generated Podfile carries the opt-in prebuilt_core: true from it, and the shell key names it', async () => {
  const root = fixture();
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  const podfileLine = async () => text((await shell.generate(root, {platforms: ['ios']})).ios, 'Podfile').split('\n').find(line => line.includes('astryx_capabilities('));
  assert.doesNotMatch(await podfileLine(), /prebuilt_core/, 'nothing given: the helper\'s default (React\'s core built from source)');
  fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify({...pkg, astryx: {...pkg.astryx, ios: {prebuiltCore: true}}}, null, 2));
  assert.match(await podfileLine(), /^\s*astryx_capabilities\(%w\[[a-z ]*\], prebuilt_core: true\) # @astryxdesign\/react-native capabilities$/);
  // Under the shell by mistake: the error names the plugin key.
  assert.throws(() => normalizeShell({...MANIFEST.shell, ios: {...MANIFEST.shell.ios, prebuiltCore: false}}), /astryx\.shell\.ios\.prebuiltCore is not a shell key: set astryx\.ios\.prebuiltCore .*`prebuilt_core: false`/);
  assert.throws(() => normalizeShell({...MANIFEST.shell, ios: {...MANIFEST.shell.ios, prebuiltCore: true}}), /`prebuilt_core: true`/);
});

const WITH_RESOURCES = {...MANIFEST, shell: {...MANIFEST.shell, resources: [{path: 'assets/viewer'}]}};

test('resources: the manifest entry defaults (a folder reference on iOS, copied assets on Android, every extension uncompressed) and what it refuses', () => {
  const resources = normalizeShell(WITH_RESOURCES.shell).resources;
  assert.deepEqual(resources, [{path: 'assets/viewer', name: 'viewer', ios: 'folderReference', android: {assets: true, noCompress: null}}]);
  const explicit = normalizeShell({...MANIFEST.shell, resources: [{path: 'models/cat', ios: 'folderReference', android: {assets: true, noCompress: ['BIN', 'json', 'bin']}}]}).resources[0];
  assert.deepEqual(explicit.android, {assets: true, noCompress: ['bin', 'json']});
  assert.deepEqual(normalizeShell(MANIFEST.shell).resources, []);
  for (const bad of ['/assets/viewer', '../viewer', 'assets/../viewer', 'assets/./viewer', 'assets/.hidden', 'assets//viewer', 'assets\\viewer', '']) {
    assert.throws(() => normalizeShell({...MANIFEST.shell, resources: [{path: bad}]}), /app-relative folder path/, bad);
  }
  assert.throws(() => normalizeShell({...MANIFEST.shell, resources: [{path: 'node_modules/x'}]}), /node_modules, ios or android/);
  assert.throws(() => normalizeShell({...MANIFEST.shell, resources: [{path: 'ios/Pods'}]}), /node_modules, ios or android/);
  assert.throws(() => normalizeShell({...MANIFEST.shell, resources: [{path: 'a/viewer'}, {path: 'b/viewer'}]}), /two resources are named viewer/);
  assert.throws(() => normalizeShell({...MANIFEST.shell, resources: [{path: 'assets/fonts'}]}), /resources\[0\]\.path: a folder named fonts/);
  assert.throws(() => normalizeShell({...MANIFEST.shell, resources: [{path: 'assets/fonts', android: {assets: false}}]}), /named fonts/, 'refused for iOS-only entries too');
  assert.throws(() => normalizeShell({...MANIFEST.shell, resources: [{path: 'assets/viewer', ios: 'copy'}]}), /ios must be "folderReference"/);
  assert.throws(() => normalizeShell({...MANIFEST.shell, resources: [{path: 'assets/viewer', android: {noCompress: ['.wasm']}}]}), /file extensions/);
  assert.throws(() => normalizeShell({...MANIFEST.shell, resources: [{path: 'assets/viewer', extra: 1}]}), /extra/);
  assert.throws(() => normalizeShell({...MANIFEST.shell, resources: 'assets/viewer'}), /must be an array/);
  // A profile may not change the folders (the project's identity, as fonts).
  assert.throws(() => normalizeShell({...MANIFEST.shell, profiles: {dev: {resources: []}}}, {profiles: ['dev']}), /resources/);
});

test('resources: the folder is read whole (hidden entries skipped), its extensions become the Android noCompress list, and a missing, empty or escaping folder fails', () => {
  const root = fixture(WITH_RESOURCES);
  const [resource] = shell.resolveResources(root, normalizeShell(WITH_RESOURCES.shell).resources);
  assert.deepEqual(resource.files.map(([relative]) => relative), ['c/chunk-A.js', 'c/core.wasm', 'host.js', 'index.html']);
  assert.deepEqual(resource.extensions, ['html', 'js', 'wasm']);
  assert.deepEqual(resource.android.noCompress, ['html', 'js', 'wasm']);
  const explicit = shell.resolveResources(root, normalizeShell({...MANIFEST.shell, resources: [{path: 'assets/viewer', android: {noCompress: ['wasm']}}]}).resources)[0];
  assert.deepEqual(explicit.android.noCompress, ['wasm']);
  // An empty list is the opt-out: everything compressed, no noCompress block.
  assert.deepEqual(shell.resolveResources(root, normalizeShell({...MANIFEST.shell, resources: [{path: 'assets/viewer', android: {noCompress: []}}]}).resources)[0].android.noCompress, []);
  assert.throws(() => shell.resolveResources(root, normalizeShell({...MANIFEST.shell, resources: [{path: 'assets/missing'}]}).resources), /is not a folder under the app/);
  assert.throws(() => shell.resolveResources(root, normalizeShell({...MANIFEST.shell, resources: [{path: 'assets/fonts/Figtree-Bold.ttf'}]}).resources), /is not a folder under the app/);
  fs.mkdirSync(path.join(root, 'assets/empty'));
  assert.throws(() => shell.resolveResources(root, normalizeShell({...MANIFEST.shell, resources: [{path: 'assets/empty'}]}).resources), /holds no file/);
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-shell-outside-'));
  fs.writeFileSync(path.join(outside, 'secret.txt'), 'x');
  fs.symlinkSync(outside, path.join(root, 'assets/escape'));
  assert.throws(() => shell.resolveResources(root, normalizeShell({...MANIFEST.shell, resources: [{path: 'assets/escape'}]}).resources), /resolves outside the app/);
  fs.symlinkSync(path.join(outside, 'secret.txt'), path.join(root, 'assets/viewer/leak.txt'));
  assert.throws(() => shell.resolveResources(root, normalizeShell(WITH_RESOURCES.shell).resources), /links outside its folder/);
});

test('resources: iOS gets a folder reference in the Resources phase; Android gets the files under assets/<name>/ and the noCompress block; --check is clean after a write', async () => {
  const root = fixture(WITH_RESOURCES);
  const {ios, android, warnings} = await shell.generate(root);
  assert.deepEqual(warnings, []);
  const project = text(ios, 'ArtifactRnAstryx.xcodeproj/project.pbxproj');
  assert.match(project, /lastKnownFileType = folder; name = viewer; path = \.\.\/assets\/viewer; sourceTree = "<group>";/);
  assert.match(project, /\/\* viewer in Resources \*\/ = \{isa = PBXBuildFile; fileRef = /);
  assert.ok(!ios.has('ArtifactRnAstryx/viewer/index.html'), 'a reference, not a copy');
  for (const file of ['index.html', 'host.js', 'c/chunk-A.js', 'c/core.wasm']) assert.ok(android.has(`app/src/main/assets/viewer/${file}`), file);
  assert.ok(!android.has('app/src/main/assets/viewer/.DS_Store'));
  assert.equal(text(android, 'app/src/main/assets/viewer/c/core.wasm'), 'wasm');
  const gradle = text(android, 'app/build.gradle');
  assert.match(gradle, /androidResources \{\n        noCompress \+= \["html", "js", "wasm"\]\n    \}/);
  // A base manifest without resources writes neither.
  const plain = await shell.generate(fixture());
  assert.ok(!text(plain.android, 'app/build.gradle').includes('noCompress'));
  assert.ok(!text(plain.ios, 'ArtifactRnAstryx.xcodeproj/project.pbxproj').includes('lastKnownFileType = folder;'));
  // Android assets off: a folder reference on iOS only.
  const iosOnly = await shell.generate(fixture({...MANIFEST, shell: {...MANIFEST.shell, resources: [{path: 'assets/viewer', android: {assets: false}}]}}));
  assert.ok(!iosOnly.android.has('app/src/main/assets/viewer/index.html'));
  assert.ok(!text(iosOnly.android, 'app/build.gradle').includes('noCompress'));
  assert.match(text(iosOnly.ios, 'ArtifactRnAstryx.xcodeproj/project.pbxproj'), /lastKnownFileType = folder; name = viewer;/);
  await shell.write(root);
  const result = await shell.check(root);
  assert.equal(result.isClean, true, JSON.stringify(result.platforms));
  assert.ok(fs.existsSync(path.join(root, 'android/app/src/main/assets/viewer/c/core.wasm')));
  // A changed resource file is a changed generated file on Android.
  fs.writeFileSync(path.join(root, 'assets/viewer/c/core.wasm'), 'wasm2');
  const changed = await shell.check(root);
  assert.deepEqual(changed.platforms.android.changed, ['app/src/main/assets/viewer/c/core.wasm']);
});

/** A 1024² opaque PNG for `astryx.shell.icon` fixtures (a flat colour; the derivation is tested pixel by pixel in icon.test.cjs). */
function iconPng(size = 1024, {alpha = 255, rgb = [30, 90, 200]} = {}) {
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i += 1) data.set([...rgb, alpha], i * 4);
  return encodePng({width: size, height: size, data});
}

/** The fixture with `astryx.shell.icon` set and no hand-kept icon sets (the derivation replaces them). */
function iconFixture(manifest = MANIFEST, {png = iconPng()} = {}) {
  const root = fixture({...manifest, shell: {...manifest.shell, icon: 'assets/icon.png'}});
  fs.writeFileSync(path.join(root, 'assets/icon.png'), png);
  fs.rmSync(path.join(root, 'shell/ios/AppIcon.appiconset'), {recursive: true});
  fs.rmSync(path.join(root, 'shell/android/res/mipmap-xxxhdpi'), {recursive: true});
  return root;
}

test('icon: one 1024² PNG derives the iOS single-size set and the Android launcher bitmaps, with no icon warning; --check covers them', async () => {
  const root = iconFixture();
  const {ios, android, warnings} = await shell.generate(root);
  assert.deepEqual(JSON.parse(text(ios, 'ArtifactRnAstryx/Images.xcassets/AppIcon.appiconset/Contents.json')), {images: [{filename: 'AppIcon-1024.png', idiom: 'universal', platform: 'ios', size: '1024x1024'}], info: {author: 'xcode', version: 1}});
  const written = decodePng(ios.get('ArtifactRnAstryx/Images.xcassets/AppIcon.appiconset/AppIcon-1024.png').content, 'ios');
  assert.deepEqual([written.width, written.hasAlpha, Array.from(written.data.subarray(0, 3))], [1024, false, [30, 90, 200]]);
  for (const [density, size] of [['mdpi', 48], ['hdpi', 72], ['xhdpi', 96], ['xxhdpi', 144], ['xxxhdpi', 192]]) {
    assert.equal(decodePng(android.get(`app/src/main/res/mipmap-${density}/ic_launcher.png`).content, density).width, size);
    assert.equal(decodePng(android.get(`app/src/main/res/mipmap-${density}/ic_launcher_round.png`).content, density).hasAlpha, true);
  }
  // The other hand-kept set (AppIconDev) still rides along; no warning about a missing icon set or launcher icons.
  assert.ok(ios.has('ArtifactRnAstryx/Images.xcassets/AppIconDev.appiconset/AppIconDev-1024.png'));
  assert.deepEqual(warnings.filter(warning => /icon|mipmap/i.test(warning)), []);
  // Written, clean; a changed source PNG is drift on both platforms; the same PNG again is not.
  await shell.write(root);
  assert.equal((await shell.check(root)).isClean, true);
  fs.writeFileSync(path.join(root, 'assets/icon.png'), iconPng(1024, {rgb: [200, 30, 30]}));
  const changed = await shell.check(root);
  assert.equal(changed.isClean, false);
  assert.ok(changed.platforms.ios.changed.includes('ArtifactRnAstryx/Images.xcassets/AppIcon.appiconset/AppIcon-1024.png'));
  assert.ok(changed.platforms.android.changed.includes('app/src/main/res/mipmap-xxxhdpi/ic_launcher.png'));
  fs.writeFileSync(path.join(root, 'assets/icon.png'), iconPng());
  assert.equal((await shell.check(root)).isClean, true);
});

test('icon: a profile may bring its own PNG (a testing build\'s badge); the derived set follows ios.icon\'s name', async () => {
  const root = iconFixture({...MANIFEST, shell: {...MANIFEST.shell, profiles: {...MANIFEST.shell.profiles, dev: {...MANIFEST.shell.profiles.dev, icon: 'assets/icon-dev.png'}}}});
  fs.writeFileSync(path.join(root, 'assets/icon-dev.png'), iconPng(1024, {rgb: [255, 200, 0]}));
  fs.rmSync(path.join(root, 'shell/ios/AppIconDev.appiconset'), {recursive: true});
  const {ios} = await shell.generate(root, {profiles: ['dev']});
  const dev = decodePng(ios.get('ArtifactRnAstryx/Images.xcassets/AppIconDev.appiconset/AppIconDev-1024.png').content, 'dev');
  assert.deepEqual(Array.from(dev.data.subarray(0, 3)), [255, 200, 0]);
  assert.equal(ios.has('ArtifactRnAstryx/Images.xcassets/AppIcon.appiconset/AppIcon-1024.png'), false, 'the profile\'s set name replaces the base one');
});

test('icon: the manifest key is an app-relative PNG path; the file must exist, be 1024² and opaque; a hand-kept set beside the key fails naming both', async () => {
  assert.throws(() => normalizeShell({...MANIFEST.shell, icon: 42}), /icon must be a string/); // the schema's wording (manifest.d.ts) comes first
  assert.throws(() => normalizeShell({...MANIFEST.shell, icon: '  '}), /astryx\.shell\.icon must be an app-relative path to one 1024×1024 PNG/);
  assert.throws(() => normalizeShell({...MANIFEST.shell, icon: '../icon.png'}), /astryx\.shell\.icon must be an app-relative file path/);
  assert.throws(() => normalizeShell({...MANIFEST.shell, icon: 'assets/icon.jpg'}), /astryx\.shell\.icon must name a PNG file/);
  assert.throws(() => normalizeShell({...MANIFEST.shell, icon: 'ios/icon.png'}), /may not be under node_modules, ios or android/);
  assert.equal(normalizeShell({...MANIFEST.shell, icon: './assets/icon.png'}).icon, 'assets/icon.png');
  assert.equal(normalizeShell(MANIFEST.shell).icon, null);
  const missing = iconFixture();
  fs.rmSync(path.join(missing, 'assets/icon.png'));
  await assert.rejects(shell.generate(missing), /astryx\.shell\.icon: "assets\/icon\.png" is not a file under the app/);
  await assert.rejects(shell.generate(iconFixture(MANIFEST, {png: iconPng(512)})), /astryx\.shell\.icon: assets\/icon\.png is 512×512; the app icon is one 1024×1024 PNG/);
  await assert.rejects(shell.generate(iconFixture(MANIFEST, {png: iconPng(1024, {alpha: 0})})), /has transparent pixels; App Store Connect refuses/);
  // Both the key and a hand-kept set: refused, per platform.
  const both = fixture({...MANIFEST, shell: {...MANIFEST.shell, icon: 'assets/icon.png'}});
  fs.writeFileSync(path.join(both, 'assets/icon.png'), iconPng());
  await assert.rejects(shell.generate(both, {platforms: ['ios']}), /astryx\.shell\.icon is set and shell\/ios\/AppIcon\.appiconset exists: the icon set is derived from the manifest's PNG — remove the folder, or the key/);
  await assert.rejects(shell.generate(both, {platforms: ['android']}), /astryx\.shell\.icon is set and shell\/android\/res has mipmap-\* folders: the launcher icons are derived/);
});

test('fonts: a glob matching nothing fails, a duplicate file name fails, the negation removes matches', () => {
  const root = fixture();
  assert.deepEqual(shell.resolveFonts(root, ['assets/fonts/*.ttf']), ['assets/fonts/Figtree-400.ttf', 'assets/fonts/Figtree-Bold.ttf', 'assets/fonts/Figtree-Regular.ttf']);
  assert.deepEqual(shell.resolveFonts(root, ['assets/fonts/*.ttf', '!assets/fonts/Figtree-?00.ttf']), ['assets/fonts/Figtree-Bold.ttf', 'assets/fonts/Figtree-Regular.ttf']);
  assert.throws(() => shell.resolveFonts(root, ['assets/fonts/*.otf']), /matches no file/);
  fs.mkdirSync(path.join(root, 'more'));
  fs.writeFileSync(path.join(root, 'more/Figtree-Bold.ttf'), 'x');
  assert.throws(() => shell.resolveFonts(root, ['assets/fonts/*.ttf', 'more/*.ttf']), /two fonts are named Figtree-Bold.ttf/);
});

test('without app assets the template\'s icon set and launcher icons stand in, with a warning each; a lock is optional', async () => {
  const root = fixture(MANIFEST, {assets: false});
  const {ios, android, warnings} = await shell.generate(root);
  assert.equal(warnings.length, 2);
  assert.match(warnings[0], /no AppIcon.appiconset under shell\/ios/);
  assert.match(warnings[1], /no launcher icons under shell\/android\/res/);
  assert.ok(ios.has('ArtifactRnAstryx/Images.xcassets/AppIcon.appiconset/Contents.json'));
  assert.ok(!ios.has('Podfile.lock'));
  assert.ok(android.has('app/src/main/res/mipmap-mdpi/ic_launcher.png'));
});

test('the lock: seeded from the committed copy when absent, kept as pod install left it, reported by --check until --save-lock', async () => {
  const root = fixture(MANIFEST);
  // A fresh clone: write seeds ios/Podfile.lock from shell/ios/Podfile.lock.
  await shell.write(root, {platforms: ['ios']});
  assert.equal(fs.readFileSync(path.join(root, 'ios/Podfile.lock'), 'utf8'), 'PODS:\n  - AstryxPlatform (0.1.0)\n');
  assert.ok((await shell.check(root, {platforms: ['ios']})).isClean);
  // pod install changes it (a podspec checksum, a new pod): the next write keeps the installed lock — generating over it
  // would put Pods/Manifest.lock out of sync and fail the build — and says so.
  fs.writeFileSync(path.join(root, 'ios/Podfile.lock'), 'PODS:\n  - AstryxPlatform (0.2.0)\n');
  const written = await shell.write(root, {platforms: ['ios']});
  assert.deepEqual(written.platforms.ios.kept, ['Podfile.lock']);
  assert.equal(fs.readFileSync(path.join(root, 'ios/Podfile.lock'), 'utf8'), 'PODS:\n  - AstryxPlatform (0.2.0)\n');
  // --check reports the lock on its own line (not as generated-file drift) until --save-lock makes it the committed copy.
  const checked = await shell.check(root, {platforms: ['ios']});
  assert.equal(checked.isClean, false);
  assert.deepEqual(checked.platforms.ios.lock, ['Podfile.lock']);
  assert.deepEqual(checked.platforms.ios.changed, []);
  shell.saveLock(root);
  assert.ok((await shell.check(root, {platforms: ['ios']})).isClean);
  assert.deepEqual((await shell.write(root, {platforms: ['ios']})).platforms.ios.kept, []);
});

test('save-lock copies the installed lock to the committed copy', async () => {
  const root = fixture(MANIFEST, {assets: false});
  assert.throws(() => shell.saveLock(root), /run pod install first/);
  fs.mkdirSync(path.join(root, 'ios'), {recursive: true});
  fs.writeFileSync(path.join(root, 'ios/Podfile.lock'), 'PODS:\n');
  assert.deepEqual(shell.saveLock(root), {saved: 'shell/ios/Podfile.lock'});
  assert.equal(fs.readFileSync(path.join(root, 'shell/ios/Podfile.lock'), 'utf8'), 'PODS:\n');
});

test('no android:defaultLocale is ever generated, and one in the app\'s res/ fails the run (API 36 empties getLocales())', async () => {
  const root = fixture(MANIFEST);
  const {android} = await shell.generate(root);
  for (const [relative, {content}] of android) {
    if (/\.(xml|gradle|properties|kt|java)$/.test(relative)) assert.doesNotMatch(String(content), /defaultLocale|locales_config|localeConfig/, relative);
  }
  fs.mkdirSync(path.join(root, 'shell/android/res/xml'), {recursive: true});
  fs.writeFileSync(path.join(root, 'shell/android/res/xml/locales_config.xml'), '<locale-config xmlns:android="http://schemas.android.com/apk/res/android" android:defaultLocale="en">\n  <locale android:name="en" />\n</locale-config>\n');
  await assert.rejects(() => shell.generate(root), /carries android:defaultLocale/);
});

test('Android 16 back: the shell revision in MainActivity, predictive back opt-in, and an AppTheme that descends from Theme.AppCompat', async () => {
  const root = fixture(MANIFEST);
  const {android} = await shell.generate(root);
  const activity = text(android, 'app/src/main/java/org/astryx/artifacts/rnastryx/MainActivity.kt');
  // The revision names the generator that wrote the shell: an older shell differs, so --check reports it and says to regenerate.
  assert.match(activity, new RegExp(`// Shell revision ${manifestModule.SHELL_REVISION}\\.\\n`));
  assert.match(activity, /class MainActivity : AstryxReactActivity\(\)/);
  assert.equal(normalizeShell(MANIFEST.shell).revision, manifestModule.SHELL_REVISION);
  // Predictive back: off by default on Android 13–15 (no enableOnBackInvokedCallback written; Android 16 at target 36 turns
  // it on whatever the manifest says), on there when the project opts in.
  assert.doesNotMatch(text(android, 'app/src/main/AndroidManifest.xml'), /enableOnBackInvokedCallback/);
  assert.equal(normalizeShell(MANIFEST.shell).android.predictiveBack, false);
  const opted = await shell.generate(fixture({...MANIFEST, shell: {...MANIFEST.shell, android: {...MANIFEST.shell.android, predictiveBack: true}}}));
  assert.match(text(opted.android, 'app/src/main/AndroidManifest.xml'), /android:enableOnBackInvokedCallback="true"/);
  assert.throws(() => normalizeShell({...MANIFEST.shell, android: {...MANIFEST.shell.android, predictiveBack: 'yes'}}), /predictiveBack must be true or false/);
  // The template's AppTheme (Theme.AppCompat.DayNight.NoActionBar) passes; an app's own styles.xml with another parent fails with its line.
  assert.match(text(android, 'app/src/main/res/values/styles.xml'), /parent="Theme\.AppCompat\./);
  fs.mkdirSync(path.join(root, 'shell/android/res/values'), {recursive: true});
  fs.writeFileSync(path.join(root, 'shell/android/res/values/styles.xml'), '<resources>\n    <style name="AppTheme" parent="android:Theme.Material.Light">\n    </style>\n</resources>\n');
  await assert.rejects(() => shell.generate(root), /shell\/android\/res\/values\/styles\.xml:2: <style name="AppTheme" parent="android:Theme\.Material\.Light"> — AppTheme must descend from Theme\.AppCompat/);
  fs.writeFileSync(path.join(root, 'shell/android/res/values/styles.xml'), '<resources>\n    <style name="AppTheme" parent="Theme.Material3.DayNight.NoActionBar">\n    </style>\n</resources>\n');
  await shell.generate(root);
});

test('--ensure: writes a platform with nothing generated, checks one with generated files (the verify step and a runner build on it)', async () => {
  const root = fixture(MANIFEST);
  fs.mkdirSync(path.join(root, 'android/app/build'), {recursive: true}); // stale build output from before the generator
  const out = [];
  const stdout = process.stdout.write.bind(process.stdout);
  const stderr = process.stderr.write.bind(process.stderr);
  process.stdout.write = chunk => (out.push(String(chunk)), true);
  process.stderr.write = chunk => (out.push(String(chunk)), true);
  try {
    assert.equal(await cli.main(['shell', '--app', root, '--ensure']), 0, out.join(''));
    assert.match(out.join(''), /ios\/ written \(\d+ files\): it held no generated file/);
    assert.match(out.join(''), /android\/ written/);
    assert.ok(fs.existsSync(path.join(root, 'android/gradlew')) && fs.existsSync(path.join(root, 'ios/Podfile')));
    // Second run: both present and clean.
    out.length = 0;
    assert.equal(await cli.main(['shell', '--app', root, '--ensure']), 0, out.join(''));
    assert.match(out.join(''), /ios and android match package.json/);
    // A hand edit in a present folder still fails; the other platform is untouched.
    fs.writeFileSync(path.join(root, 'ios/Podfile'), 'edited');
    out.length = 0;
    assert.equal(await cli.main(['shell', '--app', root, '--ensure']), 1);
    assert.match(out.join(''), /ios\/Podfile: differs/);
    assert.equal(fs.readFileSync(path.join(root, 'ios/Podfile'), 'utf8'), 'edited', 'ensure never overwrites a present folder');
  } finally {
    process.stdout.write = stdout;
    process.stderr.write = stderr;
  }
});

test('--if-present: a folder holding only build output from before the generator counts as absent', async () => {
  const root = fixture(MANIFEST);
  fs.mkdirSync(path.join(root, 'ios/Pods'), {recursive: true});
  fs.writeFileSync(path.join(root, 'ios/Pods/Manifest.lock'), 'PODS:\n');
  fs.mkdirSync(path.join(root, 'ios/ArtifactRnAstryx.xcworkspace'), {recursive: true});
  fs.mkdirSync(path.join(root, 'android/app/build'), {recursive: true});
  const out = [];
  const stdout = process.stdout.write.bind(process.stdout);
  const stderr = process.stderr.write.bind(process.stderr);
  process.stdout.write = chunk => (out.push(String(chunk)), true);
  process.stderr.write = chunk => (out.push(String(chunk)), true);
  try {
    assert.equal(await cli.main(['shell', '--app', root, '--check', '--if-present']), 0, out.join(''));
    assert.match(out.join(''), /ios\/ holds no generated file \(build output only\); nothing to compare/);
    assert.match(out.join(''), /android\/ holds no generated file/);
    // One generated file present makes the folder a real one: the rest is missing.
    fs.writeFileSync(path.join(root, 'ios/Podfile'), 'x');
    assert.equal(await cli.main(['shell', '--app', root, '--check', '--if-present']), 1);
    assert.match(out.join(''), /ios\/ArtifactRnAstryx\/Info.plist: missing/);
    // With a platform written, a missing pre-entry is reported, not skipped (a shell run writes both).
    await shell.write(root);
    fs.rmSync(path.join(root, '.astryx'), {recursive: true});
    out.length = 0;
    assert.equal(await cli.main(['shell', '--app', root, '--check', '--if-present']), 1, out.join(''));
    assert.match(out.join(''), /\.astryx\/entry\.js: missing/);
    assert.doesNotMatch(out.join(''), /\.astryx\/ is not present/);
  } finally {
    process.stdout.write = stdout;
    process.stderr.write = stderr;
  }
});

test('the command: arguments, exit codes', async () => {
  assert.deepEqual(cli.parse(['shell', '--platform', 'ios', '--profile', 'dev,testing', '--profile', 'x', '--check']), {platforms: ['ios'], profiles: ['dev', 'testing', 'x'], mode: 'check', app: null, ifPresent: false});
  assert.throws(() => cli.parse(['--platform', 'web']), /ios or android/);
  assert.throws(() => cli.parse(['--bogus']), /unknown argument/);
  const root = fixture();
  const out = [];
  const stdout = process.stdout.write.bind(process.stdout);
  const stderr = process.stderr.write.bind(process.stderr);
  process.stdout.write = chunk => (out.push(String(chunk)), true);
  process.stderr.write = chunk => (out.push(String(chunk)), true);
  try {
    // No shell written yet: --check reports every file missing; --if-present skips the absent folders.
    assert.equal(await cli.main(['shell', '--app', root, '--check']), 1);
    assert.equal(await cli.main(['shell', '--app', root, '--check', '--if-present']), 0);
    assert.match(out.join(''), /ios\/ is not present; nothing to compare/);
    assert.equal(await cli.main(['shell', '--app', root]), 0);
    assert.equal(await cli.main(['shell', '--app', root, '--check']), 0);
    fs.writeFileSync(path.join(root, 'ios/Hand.swift'), 'x');
    assert.equal(await cli.main(['shell', '--app', root, '--check']), 1);
    assert.match(out.join(''), /ios\/Hand.swift: not generated \(hand-written\?\)/);
    assert.equal(await cli.main(['shell', '--app', root, '--profile', 'nope']), 2).catch?.(() => {});
  } catch (error) {
    assert.match(error.message, /no profile "nope"/);
  } finally {
    process.stdout.write = stdout;
    process.stderr.write = stderr;
  }
});

test('the JSON Schema (manifest.schema.json, from manifest.d.ts) names exactly the keys manifest.js accepts', () => {
  const schema = JSON.parse(fs.readFileSync(path.join(__dirname, 'manifest.schema.json'), 'utf8'));
  assert.deepEqual(Object.keys(schema.properties).sort(), [...manifestModule.SHELL_KEYS].sort());
  assert.deepEqual(Object.keys(schema.definitions.ShellProfile.properties).sort(), [...manifestModule.PROFILE_KEYS].sort());
  assert.deepEqual(schema.definitions.ShellOrientation.enum, manifestModule.ORIENTATIONS);
  assert.deepEqual(schema.definitions.ShellDevice.enum, manifestModule.DEVICES);
  assert.deepEqual(schema.required, ['name', 'ios', 'android']);
  // The two halves' keys, as the generator checks them.
  assert.deepEqual(Object.keys(schema.definitions.ShellIos.properties).sort(), ['backup', 'bundleIdentifier', 'devices', 'entitlements', 'httpCache', 'icon', 'infoPlist', 'launchScreen', 'minimumOsVersion']);
  assert.deepEqual(Object.keys(schema.definitions.ShellAndroid.properties).sort(), ['applicationId', 'backup', 'httpCache', 'metaData', 'minSdkVersion', 'namespace', 'predictiveBack', 'properties']);
  assert.deepEqual(schema.definitions.ShellHttpCache.enum, manifestModule.HTTP_CACHES);
  // A declaration's profileOnly key (a test build's): refused in the base manifest, accepted in a profile — for every one
  // the declarations carry (none today; the crash-capture series declares AstryxCrashReportsTestTrigger).
  for (const key of manifestModule.profileOnlyKeys()) {
    assert.throws(() => manifestModule.normalizeShell({...MANIFEST.shell, ios: {...MANIFEST.shell.ios, infoPlist: {[key]: true}}}), /may be set only in a profile/);
    const withProfile = manifestModule.normalizeShell({...MANIFEST.shell, profiles: {testing: {ios: {infoPlist: {[key]: true}}}}}, {profiles: ['testing']});
    assert.equal(withProfile.ios.infoPlist[key], true);
  }
  assert.deepEqual(schema.definitions.ShellBackup.enum, manifestModule.BACKUPS);
});

test('resizable by construction: the shell sources and templates read no process-wide screen, orientation or idiom state, and the Info.plist prerequisites hold', async () => {
  // Apple's app-resizability rules: UIScene lifecycle, UIWindow(windowScene:), no UIScreen.main, no orientation or idiom
  // branches, no shared application/device state; a launch screen key, every tablet orientation (or none), no full-screen opt-out.
  const forbidden = /UIScreen|mainScreen|interfaceOrientation|statusBarOrientation|userInterfaceIdiom|UI_USER_INTERFACE_IDIOM|UIApplication\.shared|sharedApplication|keyWindow|UIDevice|UIRequiresFullScreen/;
  const sources = [];
  const walk = dir => {
    for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(h|mm|m|swift|plist|storyboard|pbxproj)$/.test(entry.name)) sources.push(full);
    }
  };
  walk(path.join(__dirname, '../ios/app'));
  walk(path.join(__dirname, 'templates/ios'));
  for (const file of sources) assert.doesNotMatch(fs.readFileSync(file, 'utf8'), forbidden, path.relative(path.join(__dirname, '..'), file));
  const root = fixture();
  const {ios} = await shell.generate(root);
  for (const [name, {content}] of ios) if (/\.(swift|plist|storyboard|pbxproj)$/.test(name)) assert.doesNotMatch(Buffer.from(content).toString('utf8'), forbidden, name);
  const plist = text(ios, 'ArtifactRnAstryx/Info.plist');
  assert.match(plist, /<key>UILaunchStoryboardName<\/key>/);
  assert.match(plist, /<key>UIApplicationSceneManifest<\/key>/);
  assert.doesNotMatch(plist, /UIRequiresFullScreen/);
  const tablet = /<key>UISupportedInterfaceOrientations~ipad<\/key>\n\t<array>([\s\S]*?)<\/array>/.exec(plist)[1];
  assert.equal((tablet.match(/<string>/g) || []).length, 4);
  // The manifest refuses the full-screen opt-out outright.
  assert.throws(() => manifestModule.normalizeShell({...MANIFEST.shell, ios: {...MANIFEST.shell.ios, infoPlist: {UIRequiresFullScreen: true}}}), /resizable/);
});
