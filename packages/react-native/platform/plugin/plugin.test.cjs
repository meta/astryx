// Copyright (c) Meta Platforms, Inc. and affiliates.

// The config plugin's pure functions (plugin/index.js): what it writes for listed capabilities, that it merges and never
// replaces, that it is idempotent, and the binding first-consumer rules (design note §7). Run: node --test plugin/.
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {applyInfoPlist, applyPrivacyManifest, applyPodfile, applyGradleProperties, applyAndroidManifest, androidWarnings, extensionNotices, normalize} = require('./index');
const {validateExtensionDeclaration, validateContractFields, previewKeys, HARDWARE_CLASS_USAGE_KEYS} = require('./declarations');

/** Whether this tree carries the preview capability (the open package's export leaves it out: scripts/preview-paths.json). */
const HAS_PREVIEW = require('node:fs').existsSync(require('node:path').join(__dirname, '..', 'declarations', 'preview.json'));
const NO_PREVIEW = HAS_PREVIEW ? false : 'this tree has no preview capability';
const ALL = ['camera', 'controls', 'media', 'microphone', 'navigation', 'pdf', 'preview', 'web'].filter(cap => cap !== 'preview' || HAS_PREVIEW);
const PODFILE = `require Pod::Executable.execute_command('node', ['-p', 'x'])
platform :ios, min_ios_version_supported
prepare_react_native_project!
target 'App' do
  config = use_native_modules!
  use_react_native!(:path => config[:reactNativePath])
end
`;
const manifest = () => ({
  manifest: {
    $: {'xmlns:android': 'http://schemas.android.com/apk/res/android'},
    'uses-permission': [{$: {'android:name': 'android.permission.INTERNET'}}],
    application: [
      {
        $: {'android:name': '.MainApplication'},
        activity: [
          {
            $: {'android:name': '.MainActivity', 'android:configChanges': 'keyboard|orientation'},
            'intent-filter': [{action: [{$: {'android:name': 'android.intent.action.MAIN'}}]}],
          },
        ],
      },
    ],
  },
});
const permissions = root => root.manifest['uses-permission'].map(node => node.$['android:name']).sort();

test('rejects an unknown capability', () => {
  assert.throws(() => normalize({capabilities: ['camera', 'bluetooth']}), HAS_PREVIEW ? /unknown capabilities bluetooth \(the capabilities are [a-z, ]*preview \(host-only: the host app\)[a-z, ]*\)/ : /unknown capabilities bluetooth \(the capabilities are [a-z, ]*\)/);
});

test('core only: no usage strings, no background modes; Android gets the network-state permission', () => {
  assert.deepEqual(applyInfoPlist({CFBundleName: 'App'}, {capabilities: []}), {CFBundleName: 'App'});
  assert.deepEqual(permissions(applyAndroidManifest(manifest(), {capabilities: []})), ['android.permission.ACCESS_NETWORK_STATE', 'android.permission.INTERNET']);
});

test('camera: the default purpose string, overridable; the app value wins over the default', () => {
  assert.match(applyInfoPlist({}, {capabilities: ['camera']}).NSCameraUsageDescription, /camera/);
  assert.equal(applyInfoPlist({}, {capabilities: ['camera'], permissions: {camera: 'Scan documents'}}).NSCameraUsageDescription, 'Scan documents');
  assert.equal(applyInfoPlist({NSCameraUsageDescription: "The app's own"}, {capabilities: ['camera']}).NSCameraUsageDescription, "The app's own");
  assert.equal(applyInfoPlist({NSCameraUsageDescription: "The app's own"}, {capabilities: ['camera'], permissions: {camera: 'Override'}}).NSCameraUsageDescription, 'Override');
  assert.ok(permissions(applyAndroidManifest(manifest(), {capabilities: ['camera']})).includes('android.permission.CAMERA'));
});

test('writes nothing for capabilities not listed', () => {
  const plist = applyInfoPlist({}, {capabilities: ['pdf']});
  assert.equal(plist.NSCameraUsageDescription, undefined);
  assert.equal(plist.UIBackgroundModes, undefined);
  assert.ok(!permissions(applyAndroidManifest(manifest(), {capabilities: ['pdf']})).includes('android.permission.CAMERA'));
});

test('media: background audio merged into the app’s modes, foreground-service permissions', () => {
  assert.deepEqual(applyInfoPlist({UIBackgroundModes: ['fetch', 'audio']}, {capabilities: ['media']}).UIBackgroundModes, ['fetch', 'audio']);
  assert.deepEqual(applyInfoPlist({UIBackgroundModes: ['fetch']}, {capabilities: ['media']}).UIBackgroundModes, ['fetch', 'audio']);
  const perms = permissions(applyAndroidManifest(manifest(), {capabilities: ['media']}));
  assert.ok(perms.includes('android.permission.FOREGROUND_SERVICE') && perms.includes('android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK'));
});

test('microphone: the usage string and RECORD_AUDIO only when listed; permissions.microphone sets the text', () => {
  const plist = applyInfoPlist({}, {capabilities: ['microphone']});
  assert.equal(plist.NSMicrophoneUsageDescription, 'Allow $(PRODUCT_NAME) to use the microphone to record audio.');
  assert.equal(applyInfoPlist({}, {capabilities: ['microphone'], permissions: {microphone: 'Record voice notes'}}).NSMicrophoneUsageDescription, 'Record voice notes');
  assert.ok(permissions(applyAndroidManifest(manifest(), {capabilities: ['microphone']})).includes('android.permission.RECORD_AUDIO'));
  // An app that does not list it carries neither (the media capability plays audio; it never records).
  assert.equal(applyInfoPlist({}, {capabilities: ['camera', 'media']}).NSMicrophoneUsageDescription, undefined);
  assert.ok(!permissions(applyAndroidManifest(manifest(), {capabilities: ['camera', 'media']})).includes('android.permission.RECORD_AUDIO'));
});

test('web: one URL type of its own (idempotent, never duplicating the app’s scheme), the claim key, the hosts merged', () => {
  const options = {capabilities: ['web'], web: {callbackScheme: 'myapp', statelessCallbackHosts: ['cert']}};
  const once = applyInfoPlist({CFBundleURLTypes: [{CFBundleURLSchemes: ['other']}], AstryxAuthStatelessCallbackHosts: ['mine']}, options);
  const twice = applyInfoPlist(once, options);
  assert.deepEqual(twice, once);
  assert.equal(once.CFBundleURLTypes.filter(type => type.CFBundleURLName === 'org.astryx.platform.auth').length, 1);
  assert.deepEqual(once.CFBundleURLTypes.find(type => type.CFBundleURLName === 'org.astryx.platform.auth').CFBundleURLSchemes, ['myapp']);
  assert.equal(once.AstryxAuthClaimsOpenURL, undefined, 'no key turns the URL claim on: the app\'s delegates make the call');
  assert.deepEqual(once.AstryxAuthStatelessCallbackHosts, ['mine', 'cert']);
  const appHasIt = applyInfoPlist({CFBundleURLTypes: [{CFBundleURLSchemes: ['myapp']}]}, options);
  assert.equal(appHasIt.CFBundleURLTypes.length, 1);
  // The key an earlier prebuild wrote is dropped (it would log a fault at every launch).
  assert.equal(applyInfoPlist({AstryxAuthClaimsOpenURL: true}, options).AstryxAuthClaimsOpenURL, undefined);
});

test('web, Android: a host-limited filter on the redirect activity only — never a scheme-wide filter on MainActivity', () => {
  const root = applyAndroidManifest(manifest(), {capabilities: ['web'], web: {callbackScheme: 'myapp', callbackHosts: ['__sso__']}});
  const activities = root.manifest.application[0].activity;
  const redirect = activities.find(activity => activity.$['android:name'] === 'org.astryx.platform.web.AstryxAuthRedirectActivity');
  assert.ok(redirect);
  const data = redirect['intent-filter'][0].data.map(node => node.$);
  assert.deepEqual(data, [{'android:scheme': 'myapp', 'android:host': 'oauth'}, {'android:host': '__sso__'}]);
  // Only `oauth` by default; no vendor host unless the app asks.
  const plain = applyAndroidManifest(manifest(), {capabilities: ['web'], web: {callbackScheme: 'myapp'}});
  const hosts = plain.manifest.application[0].activity.find(activity => activity.$['android:name'].endsWith('AstryxAuthRedirectActivity'))['intent-filter'][0].data.map(node => node.$['android:host']);
  assert.deepEqual(hosts, ['oauth']);
  assert.ok(data.every(entry => entry['android:host']), 'every data element names a host');
  const main = activities.find(activity => activity.$['android:name'] === '.MainActivity');
  const mainSchemes = (main['intent-filter'] ?? []).flatMap(filter => filter.data ?? []).filter(node => node.$['android:scheme'] === 'myapp');
  assert.deepEqual(mainSchemes, []);
  // Running it again keeps one redirect activity.
  const again = applyAndroidManifest(root, {capabilities: ['web'], web: {callbackScheme: 'myapp', callbackHosts: ['__sso__']}});
  assert.equal(again.manifest.application[0].activity.filter(activity => activity.$['android:name'] === redirect.$['android:name']).length, 1);
});

test('web, Android: the app’s own scheme filter on MainActivity (its own scheme equal to the callback scheme) is left as it is, and none is added', () => {
  const app = manifest();
  const main = app.manifest.application[0].activity[0];
  main['intent-filter'].push({action: [{$: {'android:name': 'android.intent.action.VIEW'}}], data: [{$: {'android:scheme': 'myapp'}}]});
  const before = JSON.stringify(main['intent-filter']);
  const root = applyAndroidManifest(app, {capabilities: ['web'], web: {callbackScheme: 'myapp'}});
  assert.equal(JSON.stringify(root.manifest.application[0].activity[0]['intent-filter']), before);
});

const PROJECT = {host: '__sso__', authorize: ['https://sso.example.com/oauth/authorize'], clientParameter: 'app_id', ownClientIds: ['123'], clientShape: '^[0-9]+$'};

test('projectCallbackHosts: written only when given, merged by host (iOS array, Android meta-data JSON); its host joins the filter', () => {
  assert.equal(applyInfoPlist({}, {capabilities: HAS_PREVIEW ? ['web', 'preview'] : ['web'], web: {callbackScheme: 'myapp'}}).AstryxAuthProjectCallbackHosts, undefined);
  const options = {capabilities: ['web'], web: {callbackScheme: 'myapp', projectCallbackHosts: [PROJECT]}};
  const app = {host: 'cert', authorize: ['https://cert.example.com/a'], ownClientIds: ['9']};
  const stale = {host: '__sso__', authorize: ['https://old.example.com/x'], ownClientIds: ['1']};
  const plist = applyInfoPlist({AstryxAuthProjectCallbackHosts: [app, stale]}, options);
  assert.deepEqual(plist.AstryxAuthProjectCallbackHosts, [app, PROJECT]);
  assert.deepEqual(applyInfoPlist(plist, options), plist);
  const root = applyAndroidManifest(manifest(), options);
  const redirect = root.manifest.application[0].activity.find(activity => activity.$['android:name'].endsWith('AstryxAuthRedirectActivity'));
  const meta = Object.fromEntries(redirect['meta-data'].map(node => [node.$['android:name'], node.$['android:value']]));
  assert.deepEqual(JSON.parse(meta['org.astryx.platform.auth.projectCallbackHosts']), [PROJECT]);
  assert.deepEqual(redirect['intent-filter'][0].data.map(node => node.$['android:host']), ['oauth', '__sso__']);
  assert.deepEqual(applyAndroidManifest(root, options), root);
});

test('projectCallbackHosts: the shape is checked', () => {
  const run = entry => () => normalize({capabilities: ['web'], web: {callbackScheme: 'myapp', projectCallbackHosts: [entry]}});
  assert.throws(run({...PROJECT, extra: 1}), /unknown keys extra/);
  assert.throws(run({...PROJECT, host: 'Bad Host'}), /host/);
  assert.throws(run({...PROJECT, authorize: []}), /authorize/);
  assert.throws(run({...PROJECT, authorize: ['http://sso.example.com/oauth']}), /not https/);
  assert.throws(run({...PROJECT, authorize: ['https://sso.example.com/']}), /origin root/);
  assert.throws(run({...PROJECT, authorize: ['https://sso.example.com/a?next=x']}), /query/);
  assert.throws(run({...PROJECT, ownClientIds: []}), /ownClientIds/);
  assert.throws(run({...PROJECT, clientParameter: 'app id'}), /clientParameter/);
  assert.throws(run({...PROJECT, clientShape: '('}), /does not compile/);
  assert.doesNotThrow(run({...PROJECT, authorize: ['http://localhost:8080/authorize']}));
});

test('the redirect activity is merged: the app’s own children stay', () => {
  const app = manifest();
  app.manifest.application[0].activity.push({
    $: {'android:name': 'org.astryx.platform.web.AstryxAuthRedirectActivity', 'android:theme': '@style/Mine'},
    'meta-data': [{$: {'android:name': 'org.astryx.platform.auth.projectCallbackHosts', 'android:value': '${astryxProjectCallbackHosts}'}}, {$: {'android:name': 'mine', 'android:value': 'kept'}}],
  });
  const root = applyAndroidManifest(app, {capabilities: ['web'], web: {callbackScheme: 'myapp'}});
  const redirect = root.manifest.application[0].activity.find(activity => activity.$['android:name'].endsWith('AstryxAuthRedirectActivity'));
  assert.equal(redirect.$['android:theme'], '@style/Mine');
  const meta = Object.fromEntries(redirect['meta-data'].map(node => [node.$['android:name'], node.$['android:value']]));
  assert.equal(meta['org.astryx.platform.auth.projectCallbackHosts'], '${astryxProjectCallbackHosts}');
  assert.equal(meta.mine, 'kept');
  assert.equal(meta['org.astryx.platform.auth.callbackScheme'], 'myapp');
});

test('warns about a host-less MainActivity filter on the callback scheme', () => {
  const app = manifest();
  app.manifest.application[0].activity[0]['intent-filter'].push({data: [{$: {'android:scheme': 'myapp'}}]});
  assert.match(androidWarnings(app, {capabilities: ['web'], web: {callbackScheme: 'myapp'}})[0], /MainActivity has an intent filter on the callback scheme "myapp" with no host/);
  const limited = manifest();
  limited.manifest.application[0].activity[0]['intent-filter'].push({data: [{$: {'android:scheme': 'myapp', 'android:host': 'catalog'}}]});
  assert.deepEqual(androidWarnings(limited, {capabilities: ['web'], web: {callbackScheme: 'myapp'}}), []);
});

test('Android: fontScale joins the main activity’s configChanges only with android.fontScaleInPlace', () => {
  const plain = applyAndroidManifest(manifest(), {capabilities: []});
  assert.equal(plain.manifest.application[0].activity[0].$['android:configChanges'], 'keyboard|orientation');
  const inPlace = applyAndroidManifest(manifest(), {capabilities: [], android: {fontScaleInPlace: true}});
  assert.equal(inPlace.manifest.application[0].activity[0].$['android:configChanges'], 'keyboard|orientation|fontScale');
});

test('preview: the local-network string; Android cleartext config unless the app has its own', {skip: NO_PREVIEW}, () => {
  assert.match(applyInfoPlist({}, {capabilities: ['preview']}).NSLocalNetworkUsageDescription, /local network/);
  assert.equal(applyAndroidManifest(manifest(), {capabilities: ['preview']}).manifest.application[0].$['android:networkSecurityConfig'], '@xml/astryx_network_security_config');
  const own = manifest();
  own.manifest.application[0].$['android:networkSecurityConfig'] = '@xml/mine';
  assert.equal(applyAndroidManifest(own, {capabilities: ['preview']}).manifest.application[0].$['android:networkSecurityConfig'], '@xml/mine');
});

const FT = 'NSPrivacyAccessedAPICategoryFileTimestamp';
const DISK = 'NSPrivacyAccessedAPICategoryDiskSpace';
const BOOT = 'NSPrivacyAccessedAPICategorySystemBootTime';
const DEFAULTS = 'NSPrivacyAccessedAPICategoryUserDefaults';
const RN_TEMPLATE_MANIFEST = {NSPrivacyAccessedAPITypes: [{NSPrivacyAccessedAPIType: FT, NSPrivacyAccessedAPITypeReasons: ['C617.1']}, {NSPrivacyAccessedAPIType: DEFAULTS, NSPrivacyAccessedAPITypeReasons: ['CA92.1']}, {NSPrivacyAccessedAPIType: BOOT, NSPrivacyAccessedAPITypeReasons: ['35F9.1']}], NSPrivacyCollectedDataTypes: [], NSPrivacyTracking: false};
const typesOf = manifest => Object.fromEntries(manifest.NSPrivacyAccessedAPITypes.map(entry => [entry.NSPrivacyAccessedAPIType, entry.NSPrivacyAccessedAPITypeReasons]));

test('the privacy manifest gets core\'s and the listed capabilities\' required-reason lines (declarations ios.privacy), merged by family; nothing for an unlisted capability; idempotent', () => {
  // Core alone over React Native's template manifest: disk space is added (storage's getInfo); file timestamps gain no
  // second code (core's C617.1 is the template's); the template's own lines stay; entries ordered by family.
  const core = applyPrivacyManifest(RN_TEMPLATE_MANIFEST, {capabilities: []});
  assert.deepEqual(typesOf(core), {[FT]: ['C617.1'], [BOOT]: ['35F9.1'], [DISK]: ['E174.1'], [DEFAULTS]: ['CA92.1']});
  assert.deepEqual(core.NSPrivacyAccessedAPITypes.map(entry => entry.NSPrivacyAccessedAPIType), [FT, BOOT, DISK, DEFAULTS]);
  assert.equal(core.NSPrivacyTracking, false);
  assert.deepEqual(core.NSPrivacyCollectedDataTypes, []);
  // The input is not mutated.
  assert.equal(RN_TEMPLATE_MANIFEST.NSPrivacyAccessedAPITypes.length, 3);
  // Idempotent: the merged manifest merged again is the same data.
  assert.deepEqual(applyPrivacyManifest(core, {capabilities: []}), core);
  // An empty manifest: core's lines and the two flags.
  assert.deepEqual(applyPrivacyManifest({}, {capabilities: []}), {NSPrivacyAccessedAPITypes: [{NSPrivacyAccessedAPIType: FT, NSPrivacyAccessedAPITypeReasons: ['C617.1']}, {NSPrivacyAccessedAPIType: DISK, NSPrivacyAccessedAPITypeReasons: ['E174.1']}], NSPrivacyCollectedDataTypes: [], NSPrivacyTracking: false});
  if (HAS_PREVIEW) {
    // The preview capability's system boot time joins an app manifest that lacked it; the app's own reasons are kept and
    // the capability's added, sorted; a second entry for one family folds into the first.
    const own = {NSPrivacyAccessedAPITypes: [{NSPrivacyAccessedAPIType: BOOT, NSPrivacyAccessedAPITypeReasons: ['8FFB.1']}, {NSPrivacyAccessedAPIType: FT, NSPrivacyAccessedAPITypeReasons: ['DDA9.1']}, {NSPrivacyAccessedAPIType: FT, NSPrivacyAccessedAPITypeReasons: ['3B52.1']}], NSPrivacyTracking: true, NSPrivacyCollectedDataTypes: [{NSPrivacyCollectedDataType: 'NSPrivacyCollectedDataTypeName'}]};
    const merged = applyPrivacyManifest(own, {capabilities: ['preview']});
    assert.deepEqual(typesOf(merged), {[FT]: ['3B52.1', 'C617.1', 'DDA9.1'], [BOOT]: ['35F9.1', '8FFB.1'], [DISK]: ['E174.1']});
    // The app's own statements stay: tracking and collected data types are the app's, not the platform's.
    assert.equal(merged.NSPrivacyTracking, true);
    assert.equal(merged.NSPrivacyCollectedDataTypes.length, 1);
  }
  // Capabilities calling no required-reason API add nothing beyond core's lines.
  assert.deepEqual(typesOf(applyPrivacyManifest({}, {capabilities: ['camera', 'controls', 'media', 'navigation', 'pdf', 'web']})), {[FT]: ['C617.1'], [DISK]: ['E174.1']});
  // An entry without a family name is refused (an app's manifest the plugin cannot merge into).
  assert.throws(() => applyPrivacyManifest({NSPrivacyAccessedAPITypes: [{NSPrivacyAccessedAPITypeReasons: ['C617.1']}]}, {capabilities: []}), /without an NSPrivacyAccessedAPIType/);
  // An app's own reason for a platform value (core's `appReasons`): `privacy.displaysAvailableBytes` adds disk space
  // 85F4.1 beside the platform's E174.1; false or absent adds nothing; an unknown option is refused by name.
  assert.deepEqual(typesOf(applyPrivacyManifest({}, {privacy: {displaysAvailableBytes: true}}))[DISK], ['85F4.1', 'E174.1']);
  assert.deepEqual(typesOf(applyPrivacyManifest({}, {privacy: {displaysAvailableBytes: false}}))[DISK], ['E174.1']);
  assert.deepEqual(normalize({privacy: {displaysAvailableBytes: true}}).privacy, {displaysAvailableBytes: true});
  assert.deepEqual(normalize({}).privacy, {});
  assert.throws(() => normalize({privacy: {showsFreeSpace: true}}), /privacy has unknown key showsFreeSpace \(the keys are displaysAvailableBytes\)/);
  assert.throws(() => normalize({privacy: {displaysAvailableBytes: 'yes'}}), /privacy/);
});

test('the Podfile gets the helper after use_native_modules!, once, and follows the list', () => {
  const once = applyPodfile(PODFILE, {capabilities: ['pdf', 'camera']});
  assert.equal(applyPodfile(once, {capabilities: ['pdf', 'camera']}), once);
  assert.match(once, /use_native_modules!\n  astryx_capabilities\(%w\[camera pdf\]\)/);
  assert.equal(once.match(/astryx_capabilities\(/g).length, 1);
  assert.match(applyPodfile(once, {capabilities: []}), /astryx_capabilities\(%w\[\]\)/);
});

test('navigation, listed, links the stack and tabs host natives: the Podfile helper call and the Gradle property carry it, no notice, no host declarations', () => {
  const options = normalize({capabilities: ['navigation', 'pdf']});
  assert.deepEqual(options.linked, ['navigation', 'pdf']);
  assert.match(applyPodfile(PODFILE, {capabilities: ['navigation', 'pdf']}), /astryx_capabilities\(%w\[navigation pdf\]\)/);
  assert.deepEqual(applyGradleProperties([], {capabilities: ['navigation', 'pdf']}), [{type: 'property', key: 'astryxCapabilities', value: 'navigation,pdf'}]);
  const plist = applyInfoPlist({}, {capabilities: ['navigation']});
  assert.deepEqual(Object.keys(plist).filter(key => key !== 'NSPrivacyAccessedAPITypes'), []);
  assert.equal(permissions(applyAndroidManifest(manifest(), {capabilities: ['navigation']})).length, permissions(applyAndroidManifest(manifest(), {capabilities: []})).length);
});

test('navigation links the tabs host too: its subspec folder holds the tabs host natives, registered with the capability, and the declaration holds no names back', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const ios = path.join(__dirname, '..', 'ios', 'navigation');
  for (const file of ['AstryxTabsHostView.mm', 'AstryxTabScreenView.mm', 'AstryxTabAccessoryView.mm']) assert.ok(fs.existsSync(path.join(ios, file)), file);
  const registration = fs.readFileSync(path.join(ios, 'AstryxPlatformNavigationRevisions.mm'), 'utf8');
  for (const view of ['AstryxTabsHostView', 'AstryxTabScreenView', 'AstryxTabAccessoryView']) assert.ok(registration.includes(`@"${view}"`), view);
  const declaration = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'declarations', 'navigation.json'), 'utf8'));
  assert.equal(declaration.reserved, undefined);
  assert.equal(declaration.status, undefined);
});

test('navigation, unlisted, links nothing of it', () => {
  assert.doesNotMatch(applyPodfile(PODFILE, {capabilities: ['pdf']}), /navigation/);
  assert.deepEqual(applyGradleProperties([], {capabilities: ['pdf']}), [{type: 'property', key: 'astryxCapabilities', value: 'pdf'}]);
  assert.deepEqual(normalize({capabilities: []}).linked, []);
});

test('a tab name is not a capability: refused like any unknown name', () => {
  assert.throws(() => normalize({capabilities: ['navigation', 'tabs']}), /unknown capabilities tabs/);
});

test('a reserved capability (fixture declaration) is accepted, declares nothing and links nowhere, with one notice', () => {
  // Nothing real is reserved now (navigation shipped); the reserved path runs against a copy of the plugin whose
  // declarations folder holds a fixture `status: "reserved"` declaration beside one shipped capability.
  const fs = require('node:fs');
  const os = require('node:os');
  const path = require('node:path');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-plugin-'));
  for (const dir of ['plugin', 'declarations', 'src']) fs.mkdirSync(path.join(root, dir));
  // The plugin's shipped files (its tests left out), so the copy resolves its own modules and schema.
  for (const file of fs.readdirSync(__dirname).filter(name => !name.includes('.test.') && !name.endsWith('.d.ts'))) fs.copyFileSync(path.join(__dirname, file), path.join(root, 'plugin', file));
  for (const file of ['platform-packages.json', 'capabilityLinkNames.json']) fs.copyFileSync(path.join(__dirname, '..', 'src', file), path.join(root, 'src', file));
  for (const file of ['schema.json', 'core.json', 'pdf.json']) fs.copyFileSync(path.join(__dirname, '..', 'declarations', file), path.join(root, 'declarations', file));
  const empty = {ios: {frameworks: [], usageStrings: [], backgroundModes: [], infoPlist: []}, android: {libraries: [], permissions: [], components: [], features: []}};
  fs.writeFileSync(path.join(root, 'declarations', 'later.json'), JSON.stringify({schemaVersion: 1, capability: 'later', status: 'reserved', summary: 'fixture', reserved: {codegenLibrary: 'AstryxPlatformSpec', components: ['AstryxLaterView']}, ...empty}));
  const plugin = require(path.join(root, 'plugin', 'index.js'));
  const options = plugin.normalize({capabilities: ['later', 'pdf']});
  assert.deepEqual(options.capabilities, ['later', 'pdf']);
  assert.deepEqual(options.linked, ['pdf']);
  assert.match(plugin.applyPodfile(PODFILE, {capabilities: ['later', 'pdf']}), /astryx_capabilities\(%w\[pdf\]\)/);
  assert.deepEqual(plugin.applyGradleProperties([], {capabilities: ['later', 'pdf']}), [{type: 'property', key: 'astryxCapabilities', value: 'pdf'}]);
  fs.rmSync(root, {recursive: true, force: true});
});

test('gradle.properties gets one astryxCapabilities entry', () => {
  const entries = applyGradleProperties([{type: 'property', key: 'hermesEnabled', value: 'true'}], {capabilities: ALL});
  const again = applyGradleProperties(entries, {capabilities: ALL});
  assert.deepEqual(again, entries);
  assert.deepEqual(entries.filter(entry => entry.key === 'astryxCapabilities'), [{type: 'property', key: 'astryxCapabilities', value: ALL.join(',')}]);
});

test('every capability at once is idempotent', () => {
  const options = {capabilities: ALL, web: {callbackScheme: 'astryx', statelessCallbackHosts: ['cert'], projectCallbackHosts: [PROJECT]}};
  const plist = applyInfoPlist({}, options);
  assert.deepEqual(applyInfoPlist(plist, options), plist);
  const root = applyAndroidManifest(manifest(), options);
  assert.deepEqual(applyAndroidManifest(root, options), root);
});

// A framework template Podfile's head: its RN defaults use `||=`, so a value set before them wins.
const TEMPLATE_PODFILE = `require File.join(File.dirname(\`node --print "require.resolve('react-native/package.json')"\`), "scripts/react_native_pods")

require 'json'
podfile_properties = JSON.parse(File.read(File.join(__dir__, 'Podfile.properties.json'))) rescue {}

ENV['RCT_USE_RN_DEP'] ||= podfile_properties['ios.buildReactNativeFromSource'] == 'true' ? '0' : '1'
ENV['RCT_USE_PREBUILT_RNCORE'] ||= podfile_properties['ios.buildReactNativeFromSource'] == 'true' ? '0' : '1'
platform :ios, podfile_properties['ios.deploymentTarget'] || '16.4'

prepare_react_native_project!

target 'HelloWorld' do
  config = use_native_modules!(config_command)
  use_react_native!(:path => config[:reactNativePath])
end
`;

test("the helper's require comes before the Podfile's ENV defaults (a template) and before platform (bare): the developer's RCT_USE_PREBUILT_RNCORE is recorded before the template's default line", () => {
  const lineOf = (text, pattern) => text.split('\n').findIndex(line => pattern.test(line));
  const template = applyPodfile(TEMPLATE_PODFILE, {capabilities: ['pdf']});
  assert.ok(lineOf(template, /astryx_platform'\) # /) < lineOf(template, /^ENV\['RCT_USE_RN_DEP'\]/));
  assert.ok(lineOf(template, /astryx_platform'\) # /) > lineOf(template, /scripts\/react_native_pods/));
  assert.equal(applyPodfile(template, {capabilities: ['pdf']}), template);
  const bare = applyPodfile(PODFILE, {capabilities: ['pdf']});
  assert.equal(lineOf(bare, /astryx_platform'\) # /), lineOf(bare, /^platform :ios/) - 1);
});

// The helper records the developer's RCT_USE_PREBUILT_RNCORE when the file loads and sets nothing then; the helper call
// (astryx_react_native_core, what astryx_capabilities runs) sets the source build by default ('0') or the prebuilt core
// with `prebuilt_core: true` ('1'), unless the developer set the variable. Needs a Ruby (CocoaPods' own); skipped where
// there is none.
const ruby = require('child_process').spawnSync('ruby', ['--version']).status === 0;
test("the Podfile helper builds React Native's core from source by default; `prebuilt_core: true` opts in to the prebuilt core; the developer's RCT_USE_PREBUILT_RNCORE wins; after use_react_native! it refuses", {skip: !ruby && 'no ruby'}, () => {
  const helper = require('path').join(__dirname, '..', 'scripts', 'podfile', 'astryx_platform.rb');
  const run = (env, body) => {
    const script = `require ${JSON.stringify(helper)}; ${body}`;
    const base = Object.fromEntries(Object.entries(process.env).filter(([key]) => key !== 'RCT_USE_PREBUILT_RNCORE' && key !== 'RCT_USE_RN_DEP'));
    const out = require('child_process').spawnSync('ruby', ['-e', script], {env: {...base, ...env}, encoding: 'utf8'});
    return {status: out.status, stdout: out.stdout, stderr: out.stderr};
  };
  const after = "print ENV['RCT_USE_PREBUILT_RNCORE'].inspect, ' ', ENV['RCT_USE_RN_DEP'].inspect";
  // Loading sets nothing: the choice is made when the helper call runs, before use_react_native! reads it.
  assert.equal(run({}, after).stdout, 'nil nil');
  // The default (`prebuilt_core: false`): the source build; the opt-in: the prebuilt core.
  assert.equal(run({}, `astryx_react_native_core(false); ${after}`).stdout, '"0" nil');
  assert.equal(run({}, `astryx_react_native_core(true); ${after}`).stdout, '"1" nil');
  // An empty value counts as unset (a CI wrapper exporting it empty must not bring the prebuilt asserts back).
  assert.equal(run({RCT_USE_PREBUILT_RNCORE: ''}, `astryx_react_native_core(false); ${after}`).stdout, '"0" nil');
  // A value the developer set for this pod install wins over the option, either way.
  assert.equal(run({RCT_USE_PREBUILT_RNCORE: '1'}, `astryx_react_native_core(false); ${after}`).stdout, '"1" nil');
  assert.equal(run({RCT_USE_PREBUILT_RNCORE: '0'}, `astryx_react_native_core(true); ${after}`).stdout, '"0" nil');
  // A template's own default line after the require does not count as the developer's: the default still builds from source.
  assert.equal(run({}, `ENV['RCT_USE_PREBUILT_RNCORE'] ||= '1'; astryx_react_native_core(false); ${after}`).stdout, '"0" nil');
  // Not a boolean: refused. After use_react_native! (React Native's core utils already set up): refused by name.
  assert.match(run({}, "begin; astryx_react_native_core('yes'); rescue => e; print e.message; end").stdout, /prebuilt_core must be true or false/);
  const setUp = "class ReactNativeCoreUtils; @@react_native_version = '0.88.0'; end; begin; astryx_react_native_core(false); rescue => e; print e.message; end";
  assert.match(run({}, setUp).stdout, /call it before use_react_native!/);
});

// The tuned engine package: resolved through Node from the app's ios/ folder; used only for React Native's Hermes
// version and only with a file name, an existing tarball and a sha256 in its astryxHermes record.
test('the Podfile helper finds the installed tuned Hermes engine package and refuses a mismatched or malformed one', {skip: !ruby && 'no ruby'}, () => {
  const fsx = require('fs');
  const pathx = require('path');
  const os = require('os');
  const helper = pathx.join(__dirname, '..', 'scripts', 'podfile', 'astryx_platform.rb');
  const app = fsx.mkdtempSync(pathx.join(os.tmpdir(), 'astryx-hermes-pkg-'));
  const pkgDir = pathx.join(app, 'node_modules', '@astryxdesign', 'hermes-engine-ios');
  fsx.mkdirSync(pathx.join(app, 'ios'), {recursive: true});
  const run = body => require('child_process').spawnSync('ruby', ['-e', `require ${JSON.stringify(helper)}; r = astryx_hermes_package_tarball(ARGV[0], ARGV[1]); print r.map { |x| x.to_s }.join('|')`, body, pathx.join(app, 'ios')], {encoding: 'utf8'});
  assert.equal(run('1.2.3').stdout, '|', 'not installed: [nil, nil]');
  fsx.mkdirSync(pkgDir, {recursive: true});
  const write = record => fsx.writeFileSync(pathx.join(pkgDir, 'package.json'), JSON.stringify({name: '@astryxdesign/hermes-engine-ios', version: '1.2.3-o3-thinlto.1', astryxHermes: record}));
  write({hermesVersion: '1.2.3', tarball: 'engine.tar.gz', sha256: 'ab'});
  assert.match(run('1.2.3').stdout, /^\|.*is missing engine\.tar\.gz$/);
  fsx.writeFileSync(pathx.join(pkgDir, 'engine.tar.gz'), 'x');
  assert.equal(run('1.2.3').stdout, `${fsx.realpathSync(pkgDir)}/engine.tar.gz|@astryxdesign/hermes-engine-ios@1.2.3-o3-thinlto.1|ab`);
  assert.match(run('9.9.9').stdout, /carries Hermes 1\.2\.3, React Native uses 9\.9\.9/);
  write({hermesVersion: '1.2.3', tarball: '../engine.tar.gz', sha256: 'ab'});
  assert.match(run('1.2.3').stdout, /names a tarball outside its folder/);
  write({hermesVersion: '1.2.3'});
  assert.match(run('1.2.3').stdout, /has no astryxHermes record/);
  fsx.rmSync(app, {recursive: true, force: true});
});

// A registry's own name for the engine package (`<scope>/astryx-hermes-engine-ios`, as the shermes package): found only
// when the app's package.json lists it; the open name, installed, still wins; an unlisted scoped package is ignored.
test('the Podfile helper finds a registry-named tuned Hermes engine package only when the app lists it; the open name wins', {skip: !ruby && 'no ruby'}, () => {
  const fsx = require('fs');
  const pathx = require('path');
  const os = require('os');
  const helper = pathx.join(__dirname, '..', 'scripts', 'podfile', 'astryx_platform.rb');
  const app = fsx.mkdtempSync(pathx.join(os.tmpdir(), 'astryx-hermes-scope-'));
  fsx.mkdirSync(pathx.join(app, 'ios'), {recursive: true});
  const run = body => require('child_process').spawnSync('ruby', ['-e', `require ${JSON.stringify(helper)}; r = astryx_hermes_package_tarball(ARGV[0], ARGV[1]); print r.map { |x| x.to_s }.join('|')`, body, pathx.join(app, 'ios')], {encoding: 'utf8'});
  const install = (name, sha256) => {
    const dir = pathx.join(app, 'node_modules', ...name.split('/'));
    fsx.mkdirSync(dir, {recursive: true});
    fsx.writeFileSync(pathx.join(dir, 'engine.tar.gz'), 'x');
    fsx.writeFileSync(pathx.join(dir, 'package.json'), JSON.stringify({name, version: '1.2.3-o3-thinlto.1', astryxHermes: {hermesVersion: '1.2.3', tarball: 'engine.tar.gz', sha256}}));
    return fsx.realpathSync(dir);
  };
  const list = deps => fsx.writeFileSync(pathx.join(app, 'package.json'), JSON.stringify({name: 'app', ...deps}));
  list({});
  const scoped = install('@acme/astryx-hermes-engine-ios', 'cd');
  assert.equal(run('1.2.3').stdout, '|', 'a scoped package the app does not list is ignored');
  list({dependencies: {'@acme/other-engine-ios': '1.0.0'}});
  assert.equal(run('1.2.3').stdout, '|', 'another base name is not the engine package');
  list({dependencies: {'@acme/astryx-hermes-engine-ios': '1.2.3-o3-thinlto.1'}});
  assert.equal(run('1.2.3').stdout, `${scoped}/engine.tar.gz|@acme/astryx-hermes-engine-ios@1.2.3-o3-thinlto.1|cd`);
  list({optionalDependencies: {'@acme/astryx-hermes-engine-ios': '1.2.3-o3-thinlto.1'}});
  assert.match(run('1.2.3').stdout, /\|@acme\/astryx-hermes-engine-ios@1\.2\.3-o3-thinlto\.1\|cd$/, 'optionalDependencies count too');
  assert.match(run('9.9.9').stdout, /^\|@acme\/astryx-hermes-engine-ios@1\.2\.3-o3-thinlto\.1 carries Hermes 1\.2\.3, React Native uses 9\.9\.9$/, 'a mismatched registry-named package is refused as the open one');
  const open = install('@astryxdesign/hermes-engine-ios', 'ab');
  assert.equal(run('1.2.3').stdout, `${open}/engine.tar.gz|@astryxdesign/hermes-engine-ios@1.2.3-o3-thinlto.1|ab`, 'the open name wins over a listed registry name');
  fsx.rmSync(app, {recursive: true, force: true});
});

test('a canary.1 Podfile (the old package name) loses its lines: no require of a package that is gone', () => {
  const legacy = PODFILE.replace(
    'use_native_modules!',
    "use_native_modules!\n  astryx_platform_capabilities(%w[camera]) # @astryx-exploration/react-native-platform capabilities",
  ).replace(/^/, "require File.join(File.dirname(`node --print \"require.resolve('@astryx-exploration/react-native-platform/package.json')\"`), 'scripts/podfile/astryx_platform') # @astryx-exploration/react-native-platform capabilities\n");
  const next = applyPodfile(legacy, {capabilities: ['camera']});
  assert.doesNotMatch(next, /@astryx-exploration\/react-native-platform/);
  assert.equal(next.match(/astryx_capabilities\(/g).length, 1);
  assert.doesNotMatch(next, /astryx_platform_capabilities/);
});

test("a canary.1 gradle.properties loses astryxPlatformCapabilities: one list, astryxCapabilities", () => {
  const entries = applyGradleProperties([{type: 'property', key: 'astryxPlatformCapabilities', value: 'camera'}], {capabilities: ['pdf']});
  assert.deepEqual(entries.filter(entry => entry.type === 'property').map(entry => [entry.key, entry.value]), [['astryxCapabilities', 'pdf']]);
});

test('normalize refuses what would otherwise do nothing silently', () => {
  assert.throws(() => normalize({capabilities: 'camera'}), /capabilities must be an array/);
  assert.throws(() => normalize({capabilites: ['camera']}), /options has unknown keys capabilites/);
  assert.throws(() => normalize({capabilities: ['web'], web: {callbackScheme: 'MyApp://'}}), /not a lower-case URL scheme/);
  assert.throws(() => normalize({capabilities: ['web'], web: {callbakScheme: 'myapp'}}), /web has unknown keys callbakScheme/);
  assert.throws(() => normalize({permissions: {camra: 'x'}}), /permissions has unknown key camra/);
  assert.throws(() => normalize({permissions: {camera: {default: 'x'}}}), /permissions.camera must be a non-empty string/);
  assert.throws(() => normalize({android: {fontScale: true}}), /android has unknown keys fontScale/);
  assert.deepEqual(normalize({web: {callbackScheme: 'myapp'}}).warnings, ['web options are set but the web capability is not listed: they are ignored']);
  assert.equal(normalize({permissions: {camera: 'Scan codes'}}).warnings.length, 1);
  assert.deepEqual(normalize({capabilities: ['camera'], permissions: {camera: 'Scan codes'}}).warnings, []);
});

test('web.privateHardening writes AstryxWebViewPrivateHardening only with the web capability', () => {
  assert.equal(applyInfoPlist({}, {capabilities: ['web'], web: {callbackScheme: 'myapp', privateHardening: true}}).AstryxWebViewPrivateHardening, true);
  assert.equal(applyInfoPlist({}, {capabilities: ['web'], web: {callbackScheme: 'myapp'}}).AstryxWebViewPrivateHardening, undefined);
});

// ---- Platform extensions (declarations format 2): permissions written through the one path, nothing linked, Preview refused ----------

/** A valid extension declaration (the barometer of the design note), with `patch` applied over it. */
const barometer = (patch = {}) => ({
  $schema: '@astryxdesign/react-native/platform/declarations/schema.json',
  schemaVersion: 2,
  extension: 'barometer',
  version: '1.2.0',
  platform: '^0.1',
  summary: 'Air pressure from the device barometer, and a chart view.',
  modules: ['AstryxExtBarometer'],
  views: ['AstryxExtChartView'],
  testing: {interface: {entry: '.', name: 'BarometerExtension'}, double: {entry: './testing', name: 'mockBarometer'}},
  ios: {frameworks: ['CoreMotion'], usageStrings: [{key: 'NSMotionUsageDescription', option: 'motion', default: 'Allow $(PRODUCT_NAME) to read air pressure.'}]},
  android: {libraries: [], permissions: [{name: 'android.permission.HIGH_SAMPLING_RATE_SENSORS'}], components: [], features: ['android.hardware.sensor.barometer (required=false)']},
  ...patch,
});

/**
 * A throwaway app root holding an installed extension package (`node_modules/@acme/astryx-ext-barometer`) and an
 * app-relative one (`extensions/thermo`); `packages` maps a package directory to `{packageJson, declaration}` overrides.
 * Answers `{root, context, remove}`.
 */
function extensionProject(packages = {}) {
  const fs = require('node:fs');
  const os = require('node:os');
  const path = require('node:path');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-app-'));
  const write = (dir, packageJson, declaration) => {
    fs.mkdirSync(path.join(root, dir), {recursive: true});
    fs.writeFileSync(path.join(root, dir, 'package.json'), JSON.stringify(packageJson));
    if (declaration !== null) fs.writeFileSync(path.join(root, dir, packageJson.astryxExtension ?? 'astryx-extension.json'), typeof declaration === 'string' ? declaration : JSON.stringify(declaration));
  };
  const defaults = {
    'node_modules/@acme/astryx-ext-barometer': {
      packageJson: {name: '@acme/astryx-ext-barometer', version: '1.2.0', astryxExtension: 'astryx-extension.json', exports: {'.': './src/index.ts', './testing': './src/testing.ts', './package.json': './package.json'}},
      declaration: barometer(),
    },
    'extensions/thermo': {
      packageJson: {name: 'thermo', version: '0.3.0', astryxExtension: 'declaration.json'},
      declaration: barometer({extension: 'thermo', version: '0.3.0', modules: ['AstryxExtThermometer'], views: [], testing: {interface: {entry: '.', name: 'ThermoExtension'}, double: {entry: './testing', name: 'mockThermo'}}, ios: {usageStrings: []}, android: {permissions: [{name: 'android.permission.BODY_SENSORS'}, {name: 'android.permission.BLUETOOTH', maxSdkVersion: 30}]}}),
    },
  };
  for (const [dir, entry] of Object.entries({...defaults, ...packages})) {
    if (entry === null) continue;
    write(dir, {...defaults[dir]?.packageJson, ...entry.packageJson}, entry.declaration === undefined ? defaults[dir].declaration : entry.declaration);
  }
  return {root, context: {projectRoot: root}, remove: () => fs.rmSync(root, {recursive: true, force: true})};
}

test('extensions: a listed extension’s permissions are written through the one path — the usage string (default, override, app value) and the uses-permission entries; idempotent; nothing without the listing', () => {
  const {context, remove} = extensionProject();
  try {
    const options = {capabilities: ['pdf'], extensions: ['@acme/astryx-ext-barometer', './extensions/thermo']};
    const plist = applyInfoPlist({CFBundleName: 'App'}, options, context);
    assert.equal(plist.NSMotionUsageDescription, 'Allow $(PRODUCT_NAME) to read air pressure.');
    assert.deepEqual(applyInfoPlist(plist, options, context), plist);
    assert.equal(applyInfoPlist({}, {...options, permissions: {motion: 'Shows air pressure on the dive screen'}}, context).NSMotionUsageDescription, 'Shows air pressure on the dive screen');
    assert.equal(applyInfoPlist({NSMotionUsageDescription: "The app's own"}, options, context).NSMotionUsageDescription, "The app's own");
    assert.equal(applyInfoPlist({NSMotionUsageDescription: "The app's own"}, {...options, permissions: {motion: 'Override'}}, context).NSMotionUsageDescription, 'Override');
    // Only the usage string: an extension writes no other Info.plist key.
    assert.deepEqual(Object.keys(plist).sort(), ['CFBundleName', 'NSMotionUsageDescription']);
    const root = applyAndroidManifest(manifest(), options, context);
    assert.deepEqual(permissions(root), ['android.permission.ACCESS_NETWORK_STATE', 'android.permission.BLUETOOTH', 'android.permission.BODY_SENSORS', 'android.permission.HIGH_SAMPLING_RATE_SENSORS', 'android.permission.INTERNET']);
    assert.equal(root.manifest['uses-permission'].find(node => node.$['android:name'] === 'android.permission.BLUETOOTH').$['android:maxSdkVersion'], '30');
    assert.deepEqual(applyAndroidManifest(root, options, context), root);
    // The app's own declaration of the same permission stays as it is.
    const own = manifest();
    own.manifest['uses-permission'].push({$: {'android:name': 'android.permission.BODY_SENSORS', 'android:maxSdkVersion': '29'}});
    assert.equal(permissions(applyAndroidManifest(own, options, context)).filter(name => name === 'android.permission.BODY_SENSORS').length, 1);
    // Not listed: nothing of it.
    assert.equal(applyInfoPlist({}, {capabilities: ['pdf']}, context).NSMotionUsageDescription, undefined);
    assert.ok(!permissions(applyAndroidManifest(manifest(), {capabilities: ['pdf']}, context)).includes('android.permission.BODY_SENSORS'));
  } finally {
    remove();
  }
});

test('extensions: nothing is linked for an extension (autolinking’s job) — the Podfile helper call and the Gradle property stay capability-only; normalize lists it sorted by name', () => {
  const {context, remove} = extensionProject();
  try {
    const options = {capabilities: ['pdf'], extensions: ['./extensions/thermo', '@acme/astryx-ext-barometer', '@acme/astryx-ext-barometer']};
    const checked = normalize(options, context);
    assert.deepEqual(checked.extensions.map(entry => [entry.name, entry.spec]), [['barometer', '@acme/astryx-ext-barometer'], ['thermo', './extensions/thermo']]);
    assert.deepEqual(checked.linked, ['pdf']);
    assert.match(applyPodfile(PODFILE, options, context), /astryx_capabilities\(%w\[pdf\]\)/);
    assert.doesNotMatch(applyPodfile(PODFILE, options, context), /barometer|thermo/);
    assert.deepEqual(applyGradleProperties([], options, context), [{type: 'property', key: 'astryxCapabilities', value: 'pdf'}]);
    assert.deepEqual(normalize({capabilities: []}, context).extensions, []);
  } finally {
    remove();
  }
});

test('extensions: one notice per extension and platform names the permissions it declares', () => {
  const {context, remove} = extensionProject();
  try {
    const notices = extensionNotices({extensions: ['@acme/astryx-ext-barometer', './extensions/thermo']}, context);
    assert.deepEqual(notices.map(notice => notice.platform), ['ios', 'android', 'ios', 'android']);
    assert.match(notices[0].text, /^extension "barometer" \(@acme\/astryx-ext-barometer\) declares Info\.plist NSMotionUsageDescription \(permissions\.motion\): written unless the app has its own value$/);
    assert.match(notices[1].text, /declares uses-permission android\.permission\.HIGH_SAMPLING_RATE_SENSORS: added unless the app declares it$/);
    assert.match(notices[2].text, /^extension "thermo" \(\.\/extensions\/thermo\) declares no Info\.plist usage string$/);
    assert.match(notices[3].text, /android\.permission\.BODY_SENSORS, android\.permission\.BLUETOOTH \(maxSdkVersion 30\)/);
    assert.deepEqual(extensionNotices({capabilities: ['camera']}, context), []);
  } finally {
    remove();
  }
});

test('extensions: permissions.<option> reaches an extension’s usage string, and an extension’s option is a known key; a usage string without a default needs the option', () => {
  const noDefault = barometer({ios: {usageStrings: [{key: 'NSMotionUsageDescription', option: 'motion'}]}});
  const {context, remove} = extensionProject({'node_modules/@acme/astryx-ext-barometer': {declaration: noDefault}});
  try {
    const options = {extensions: ['@acme/astryx-ext-barometer']};
    assert.throws(() => applyInfoPlist({}, options, context), /extension "barometer" needs NSMotionUsageDescription; pass permissions\.motion/);
    assert.equal(applyInfoPlist({}, {...options, permissions: {motion: 'Shows air pressure'}}, context).NSMotionUsageDescription, 'Shows air pressure');
    assert.equal(applyInfoPlist({NSMotionUsageDescription: 'Mine'}, options, context).NSMotionUsageDescription, 'Mine');
    assert.deepEqual(normalize({...options, permissions: {motion: 'x'}}, context).warnings, []);
    assert.throws(() => normalize({permissions: {motion: 'x'}}, context), /permissions has unknown key motion/);
    assert.match(extensionNotices(options, context)[0].text, /NSMotionUsageDescription \(permissions\.motion, no default: required\)/);
  } finally {
    remove();
  }
});

test('extensions: a default purpose string is allowed for hardware-class keys only; a consent-grade key is declared without one and the app supplies permissions.<option>', () => {
  const where = 'astryx-extension.json';
  const location = {key: 'NSLocationWhenInUseUsageDescription', option: 'location'};
  assert.deepEqual(validateExtensionDeclaration(barometer({ios: {usageStrings: [location]}}), where), []);
  assert.match(validateExtensionDeclaration(barometer({ios: {usageStrings: [{...location, default: 'Allow $(PRODUCT_NAME) to use your location.'}]}}), where).join('\n'), /NSLocationWhenInUseUsageDescription is a consent-grade key and carries no default: the app supplies permissions\.location \(a default is allowed for hardware-class keys only: NSBluetoothAlwaysUsageDescription, .*NSMotionUsageDescription, NSNFCReaderUsageDescription\)/);
  for (const key of ['NSMicrophoneUsageDescription', 'NSContactsUsageDescription', 'NSHealthShareUsageDescription', 'NSPhotoLibraryUsageDescription', 'NSUserTrackingUsageDescription']) {
    assert.ok(validateExtensionDeclaration(barometer({ios: {usageStrings: [{key, option: 'x', default: 'y'}]}}), where).some(finding => finding.includes('is a consent-grade key and carries no default')), key);
  }
  for (const key of HARDWARE_CLASS_USAGE_KEYS) assert.deepEqual(validateExtensionDeclaration(barometer({ios: {usageStrings: [{key, option: 'hw', default: 'Allow $(PRODUCT_NAME) to use it.'}]}}), where), [], key);
  assert.deepEqual(HARDWARE_CLASS_USAGE_KEYS, ['NSBluetoothAlwaysUsageDescription', 'NSBluetoothPeripheralUsageDescription', 'NSCameraUsageDescription', 'NSLocalNetworkUsageDescription', 'NSMotionUsageDescription', 'NSNFCReaderUsageDescription']);
  // At prebuild: the app's words or nothing.
  const {context, remove} = extensionProject({'node_modules/@acme/astryx-ext-barometer': {declaration: barometer({ios: {usageStrings: [location]}})}});
  try {
    assert.throws(() => applyInfoPlist({}, {extensions: ['@acme/astryx-ext-barometer']}, context), /extension "barometer" needs NSLocationWhenInUseUsageDescription; pass permissions\.location/);
    assert.equal(applyInfoPlist({}, {extensions: ['@acme/astryx-ext-barometer'], permissions: {location: 'Finds dive sites near you'}}, context).NSLocationWhenInUseUsageDescription, 'Finds dive sites near you');
    assert.equal(applyInfoPlist({NSLocationWhenInUseUsageDescription: 'Mine'}, {extensions: ['@acme/astryx-ext-barometer']}, context).NSLocationWhenInUseUsageDescription, 'Mine');
  } finally {
    remove();
  }
});

test('extensions: the Preview rule — a declaration has no Preview slot; a Preview key anywhere in it is refused, and so is a capability-only key', () => {
  const where = 'astryx-extension.json';
  const preview = findings => findings.filter(finding => /names Preview/.test(finding));
  assert.deepEqual(preview(validateExtensionDeclaration(barometer({preview: {capabilities: {motion: 'allow'}}}), where)), [`${where}: preview names Preview: extensions are never served to Preview projects and a project can never use their permissions, so a declaration has no Preview slot`]);
  assert.equal(preview(validateExtensionDeclaration(barometer({android: {permissions: [{name: 'android.permission.BODY_SENSORS', preview: 'consent'}]}}), where)).length, 1);
  assert.equal(preview(validateExtensionDeclaration(barometer({ios: {usageStrings: [{key: 'NSMotionUsageDescription', option: 'motion', previewCapability: 'motion'}]}}), where)).length, 1);
  assert.deepEqual(previewKeys(barometer()), []);
  assert.deepEqual(previewKeys({a: {preview: 1, list: [{Preview: 2}]}}), ['a.preview', 'a.list[0].Preview']);
  // What the plugin writes only for the Astryx capability owning it is refused in an extension's file.
  for (const [patch, key] of [
    [{ios: {usageStrings: [], backgroundModes: ['audio']}}, 'ios.backgroundModes'],
    [{android: {permissions: [], cleartextNetworkConfig: true}}, 'android.cleartextNetworkConfig'],
    [{android: {permissions: [], redirectActivity: {}}}, 'android.redirectActivity'],
    [{android: {permissions: [], mainActivityConfigChanges: ['fontScale']}}, 'android.mainActivityConfigChanges'],
    [{internal: {apps: ['org.astryx']}}, 'internal'],
    [{status: 'reserved'}, 'status'],
  ]) {
    assert.ok(validateExtensionDeclaration(barometer(patch), where).some(finding => finding.startsWith(`${where}: ${key} is capability-only`)), key);
  }
  // Only usage-description keys: an extension cannot declare another Info.plist key through its permissions.
  assert.ok(validateExtensionDeclaration(barometer({ios: {usageStrings: [{key: 'AstryxTrustedPreviewOrigins', option: 'origins', default: 'x'}]}}), where).some(finding => /is not a usage-description key/.test(finding)));
  // The plugin fails the prebuild with the findings.
  const {context, remove} = extensionProject({'node_modules/@acme/astryx-ext-barometer': {declaration: barometer({preview: 'allow'})}});
  try {
    assert.throws(() => normalize({extensions: ['@acme/astryx-ext-barometer']}, context), /is not a valid extension declaration:\n {2}node_modules\/@acme\/astryx-ext-barometer\/astryx-extension\.json: preview names Preview/);
    assert.throws(() => applyInfoPlist({}, {extensions: ['@acme/astryx-ext-barometer']}, context), /names Preview/);
    assert.throws(() => applyAndroidManifest(manifest(), {extensions: ['@acme/astryx-ext-barometer']}, context), /names Preview/);
  } finally {
    remove();
  }
});

test('extensions: the three contract fields are required — the typed interface, the test double and both permission lists — and the rest of the format holds (fail on a missing one)', () => {
  const where = 'astryx-extension.json';
  assert.deepEqual(validateExtensionDeclaration(barometer(), where), []);
  const missing = (patch, pattern) => assert.ok(validateExtensionDeclaration(barometer(patch), where).some(finding => pattern.test(finding)), `${JSON.stringify(patch)} → ${pattern}`);
  missing({testing: undefined}, /no `testing` field \(the entry's typed interface and test double\)/);
  missing({testing: {double: {entry: './testing', name: 'mockBarometer'}}}, /testing\.interface is missing \(the typed interface the entry satisfies\)/);
  missing({testing: {interface: {entry: '.', name: 'BarometerExtension'}}}, /testing\.double is missing \(the in-memory test double\)/);
  missing({testing: [{interface: {entry: '.', name: 'A'}, double: {entry: './testing', name: 'b'}}]}, /`testing` is one object here/);
  missing({testing: {interface: {entry: '.', name: 'Barometer Extension'}, double: {entry: './testing', name: 'mockBarometer'}}}, /testing\.interface\.name `Barometer Extension` is not an identifier/);
  missing({testing: {interface: {entry: 'src/index.ts', name: 'BarometerExtension'}, double: {entry: './testing', name: 'mockBarometer'}}}, /testing\.interface\.entry `src\/index\.ts` is not an exports key/);
  missing({ios: {frameworks: ['CoreMotion']}}, /ios\.usageStrings is missing/);
  missing({android: {libraries: []}}, /android\.permissions is missing/);
  missing({ios: undefined}, /ios is missing/);
  missing({android: undefined}, /android is missing/);
  // The contract suite is optional for an extension; when given it is checked like the others.
  assert.deepEqual(validateExtensionDeclaration(barometer({testing: {...barometer().testing, contract: {entry: './testing', name: 'describeBarometerContract'}}}), where), []);
  missing({testing: {...barometer().testing, contract: {entry: './testing'}}}, /testing\.contract is \{entry, name\}/);
  // The format, the names, the prefix, the version and the range.
  missing({schemaVersion: 1}, /schemaVersion is 1; an extension declaration is format 2/);
  missing({extension: 'Barometer'}, /"Barometer" is not an extension name/);
  missing({extension: 'b'}, /is not an extension name/);
  missing({extension: 'barometer-'}, /is not an extension name/);
  assert.deepEqual(validateExtensionDeclaration(barometer({extension: 'baro-2'}), where), []);
  missing({modules: ['Barometer']}, /modules Barometer does not carry the reserved AstryxExt prefix/);
  missing({views: ['AstryxBarometerView']}, /views AstryxBarometerView does not carry the reserved AstryxExt prefix/);
  missing({views: ['AstryxExtBarometer']}, /views AstryxExtBarometer is listed twice/);
  missing({modules: undefined}, /modules is missing/);
  missing({platform: 'latest'}, /platform "latest" is not a semver range/);
  missing({version: undefined}, /version is missing/);
  missing({unknownKey: 1}, /has unknown keys unknownKey/);
  missing({ios: {usageStrings: [{key: 'NSMotionUsageDescription', option: 'Motion Sensor'}]}}, /option "Motion Sensor" is not a plugin option name/);
  missing({ios: {usageStrings: [{key: 'NSMotionUsageDescription', option: 'motion'}, {key: 'NSCameraUsageDescription', option: 'motion'}]}}, /option motion already names NSMotionUsageDescription/);
  missing({android: {permissions: [{name: 'not a permission'}]}}, /"not a permission" is not a uses-permission name/);
  missing({android: {permissions: [{name: 'android.permission.BLUETOOTH', maxSdkVersion: '30'}]}}, /maxSdkVersion is an integer/);
  assert.deepEqual(validateExtensionDeclaration(barometer({platform: '>=0.1.0 <0.3.0'}), where), []);
  assert.deepEqual(validateExtensionDeclaration(barometer({platform: '0.1.x'}), where), []);
  // With the package: the version must be the package's, and `entry` one of its exports keys.
  const packageJson = {name: '@acme/astryx-ext-barometer', version: '1.3.0', exports: {'.': './src/index.ts'}};
  const withPackage = validateExtensionDeclaration(barometer(), where, {packageJson});
  assert.ok(withPackage.some(finding => /version 1\.2\.0 differs from the package's 1\.3\.0/.test(finding)));
  assert.ok(withPackage.some(finding => /testing\.double\.entry `\.\/testing` is not an exports key of the package \(\.\)/.test(finding)));
  // A capability declaration cannot be listed as an extension.
  const camera = JSON.parse(require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'declarations', 'camera.json'), 'utf8'));
  assert.ok(validateExtensionDeclaration(camera, 'camera.json').some(finding => /a capability declaration cannot be listed as an extension/.test(finding)));
});

test('extensions: the shared contract-field check, as the capability declarations use it (object or array; contract required)', () => {
  const field = {interface: {entry: './camera', name: 'CameraCapabilityModule'}, double: {entry: './testing', name: 'mockCameraCapability'}, contract: {entry: './testing', name: 'describeCameraContract'}};
  assert.deepEqual(validateContractFields(field, 'camera.json'), []);
  assert.deepEqual(validateContractFields([field, {...field, interface: {entry: '.', name: 'CoreCapabilityModule'}}], 'core.json'), []);
  assert.deepEqual(validateContractFields({interface: field.interface, double: field.double}, 'camera.json'), ['camera.json: testing.contract is missing (the contract suite)']);
  assert.deepEqual(validateContractFields([], 'core.json'), ['core.json: `testing` is an empty array']);
  assert.match(validateContractFields([field, {interface: field.interface}], 'core.json').join('\n'), /core\.json\[1\]: testing\.double is missing/);
  assert.match(validateContractFields({...field, extra: 1}, 'camera.json').join('\n'), /testing has unknown keys extra/);
  assert.deepEqual(validateContractFields(field, 'camera.json', {exportsKeys: new Set(['.', './testing'])}), ['camera.json: testing.interface.entry `./camera` is not an exports key of the package (., ./testing)']);
  // Every shipped capability declaration passes it with the package's exports keys.
  const fs = require('node:fs');
  const path = require('node:path');
  const exportsKeys = new Set(Object.keys(JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'package.json'), 'utf8')).exports));
  for (const file of fs.readdirSync(path.join(__dirname, '..', 'declarations')).filter(name => name.endsWith('.json') && name !== 'schema.json' && name !== 'index.json')) {
    const decl = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'declarations', file), 'utf8'));
    if (decl.testing === undefined) continue;
    assert.deepEqual(validateContractFields(decl.testing, file, {exportsKeys}), [], file);
  }
});

test('extensions: what cannot be resolved fails the prebuild — a package that is not installed, not an extension, a missing or unreadable declaration file, a non-array option, two packages for one name', () => {
  const {root, context, remove} = extensionProject({
    'node_modules/plain-lib': {packageJson: {name: 'plain-lib', version: '1.0.0'}, declaration: null},
    'node_modules/@acme/astryx-ext-dangling': {packageJson: {name: '@acme/astryx-ext-dangling', version: '1.0.0', astryxExtension: 'missing.json'}, declaration: null},
    'node_modules/@acme/astryx-ext-broken': {packageJson: {name: '@acme/astryx-ext-broken', version: '1.0.0', astryxExtension: 'astryx-extension.json'}, declaration: '{not json'},
    'node_modules/@acme/astryx-ext-twin': {packageJson: {name: '@acme/astryx-ext-twin', version: '1.2.0', astryxExtension: 'astryx-extension.json'}, declaration: barometer()},
  });
  try {
    assert.throws(() => normalize({extensions: 'x'}, context), /extensions must be an array/);
    assert.throws(() => normalize({extensions: [1]}, context), /extensions lists 1, not a package name/);
    assert.throws(() => normalize({extensions: ['@acme/astryx-ext-nope']}, context), /extensions "@acme\/astryx-ext-nope": package @acme\/astryx-ext-nope is not installed/);
    assert.throws(() => normalize({extensions: ['./extensions/nope']}, context), /directory \.\/extensions\/nope has no package\.json/);
    assert.throws(() => normalize({extensions: ['plain-lib']}, context), /names no astryxExtension declaration file: it is not a platform extension/);
    assert.throws(() => normalize({extensions: ['@acme/astryx-ext-dangling']}, context), /astryxExtension names missing\.json, which does not exist in the package/);
    assert.throws(() => normalize({extensions: ['@acme/astryx-ext-broken']}, context), /astryx-extension\.json is not JSON/);
    assert.throws(() => normalize({extensions: ['@acme/astryx-ext-barometer', '@acme/astryx-ext-twin']}, context), /both declare the extension "barometer"/);
    // The project root decides where packages resolve from: the same list fails from an unrelated root.
    assert.throws(() => normalize({extensions: ['@acme/astryx-ext-barometer']}, {projectRoot: require('node:os').tmpdir()}), /is not installed/);
    assert.equal(normalize({extensions: ['@acme/astryx-ext-barometer']}, {projectRoot: root}).extensions.length, 1);
    // A declaration path that leaves the package, lexically or through a link, is refused.
    const fs = require('node:fs');
    const path = require('node:path');
    fs.writeFileSync(path.join(root, 'outside.json'), JSON.stringify(barometer()));
    fs.writeFileSync(path.join(root, 'node_modules/@acme/astryx-ext-twin/package.json'), JSON.stringify({name: '@acme/astryx-ext-twin', version: '1.2.0', astryxExtension: '../../../outside.json'}));
    assert.throws(() => normalize({extensions: ['@acme/astryx-ext-twin']}, context), /points outside the package/);
    fs.symlinkSync(path.join(root, 'outside.json'), path.join(root, 'node_modules/@acme/astryx-ext-twin/linked.json'));
    fs.writeFileSync(path.join(root, 'node_modules/@acme/astryx-ext-twin/package.json'), JSON.stringify({name: '@acme/astryx-ext-twin', version: '1.2.0', astryxExtension: 'linked.json'}));
    assert.throws(() => normalize({extensions: ['@acme/astryx-ext-twin']}, context), /is a link to a file outside the package/);
  } finally {
    remove();
  }
});

test('extensions: an extension’s option follows the one-option-one-key rule against the capabilities (a shared key keeps its option)', () => {
  // The camera capability declares NSCameraUsageDescription under `camera`: an extension needing the same key uses the same option …
  const sameKey = barometer({ios: {usageStrings: [{key: 'NSCameraUsageDescription', option: 'camera', default: 'Allow $(PRODUCT_NAME) to scan.'}]}});
  // … never that option for another key, nor another option for that key.
  const optionTaken = barometer({ios: {usageStrings: [{key: 'NSMotionUsageDescription', option: 'camera', default: 'x'}]}});
  const keyTaken = barometer({ios: {usageStrings: [{key: 'NSCameraUsageDescription', option: 'scanner', default: 'x'}]}});
  for (const [declaration, pattern] of [[sameKey, null], [optionTaken, /extension "barometer" declares permissions\.camera for NSMotionUsageDescription, but camera uses that option for NSCameraUsageDescription: one option names one key/], [keyTaken, /declares NSCameraUsageDescription under permissions\.scanner, but camera declares it under permissions\.camera: use the same option/]]) {
    const {context, remove} = extensionProject({'node_modules/@acme/astryx-ext-barometer': {declaration}});
    try {
      if (pattern) assert.throws(() => normalize({extensions: ['@acme/astryx-ext-barometer']}, context), pattern);
      else {
        // The camera capability is not listed: the extension's string is written and `permissions.camera` overrides it.
        assert.equal(applyInfoPlist({}, {extensions: ['@acme/astryx-ext-barometer']}, context).NSCameraUsageDescription, 'Allow $(PRODUCT_NAME) to scan.');
        assert.equal(applyInfoPlist({}, {capabilities: ['camera'], extensions: ['@acme/astryx-ext-barometer'], permissions: {camera: 'Scan documents'}}, context).NSCameraUsageDescription, 'Scan documents');
      }
    } finally {
      remove();
    }
  }
});

// A JSON Schema validator (draft-07) from the package's development dependencies (or a root install); without one the schema test skips.
const Ajv = (() => {
  try {
    return require(require.resolve('ajv', {paths: [require('node:path').join(__dirname, '..', '..'), require('node:path').join(__dirname, '..', '..', '..', '..')]}));
  } catch {
    return null;
  }
})();
const skipSchema = Ajv == null && 'ajv is not installed here (install the package\'s development dependencies), so declarations/schema.json cannot be compiled';

test('declarations/schema.json: every capability declaration validates as format 1, an extension declaration as format 2, and the extension kind refuses what the checks refuse', {skip: skipSchema}, () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const schema = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'declarations', 'schema.json'), 'utf8'));
  const validate = new Ajv({allErrors: true}).compile(schema);
  for (const file of fs.readdirSync(path.join(__dirname, '..', 'declarations')).filter(name => name.endsWith('.json') && name !== 'schema.json' && name !== 'index.json')) {
    assert.ok(validate(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'declarations', file), 'utf8'))), `${file}: ${JSON.stringify(validate.errors)}`);
  }
  assert.ok(validate(barometer()), JSON.stringify(validate.errors));
  assert.ok(validate(barometer({testing: {...barometer().testing, contract: {entry: './testing', name: 'describeBarometerContract'}}, ios: {usageStrings: []}, android: {permissions: []}})));
  assert.ok(validate(barometer({ios: {usageStrings: [{key: 'NSLocationWhenInUseUsageDescription', option: 'location'}]}})), JSON.stringify(validate.errors));
  for (const patch of [
    {preview: {}},
    {testing: undefined},
    {testing: {interface: {entry: '.', name: 'BarometerExtension'}}},
    {testing: [barometer().testing]},
    {ios: {frameworks: []}},
    {android: {libraries: []}},
    {ios: {usageStrings: [], backgroundModes: ['audio']}},
    {android: {permissions: [], cleartextNetworkConfig: true}},
    {ios: {usageStrings: [{key: 'AstryxTrustedPreviewOrigins', option: 'origins'}]}},
    {ios: {usageStrings: [{key: 'NSLocationWhenInUseUsageDescription', option: 'location', default: 'x'}]}},
    {android: {permissions: [{name: 'android.permission.BODY_SENSORS', preview: 'consent'}]}},
    {modules: ['Barometer']},
    {extension: 'Barometer'},
    {extension: 'barometer-'},
    {schemaVersion: 1},
    {unknownKey: true},
  ]) {
    assert.equal(validate(barometer(patch)), false, JSON.stringify(patch));
  }
  // The capability kind stays format 1 and is closed too (a key it does not list is refused, so a typo in a declaration
  // is caught by the layout check): a capability file cannot claim format 2, and an extension file cannot claim format 1.
  const camera = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'declarations', 'camera.json'), 'utf8'));
  assert.ok(validate(camera), JSON.stringify(validate.errors));
  assert.equal(validate({...camera, later: true}), false);
  assert.equal(validate({...camera, schemaVersion: 2}), false);
  assert.equal(validate({...barometer(), schemaVersion: 1}), false);
});

test('the options are checked against options.schema.json: unknown keys name the allowed ones, types and shapes are the schema’s', () => {
  const {validate} = require('./schema');
  const schema = require('./options.schema.json');
  assert.deepEqual(validate(schema, {capabilities: ['camera'], permissions: {camera: 'Scan'}, web: {callbackScheme: 'myapp', projectCallbackHosts: [PROJECT]}, android: {fontScaleInPlace: true}}, 'options'), []);
  assert.throws(() => normalize('camera'), /options must be an object/);
  assert.throws(() => normalize({capabilities: ['camera'], extra: 1}), /options has unknown keys extra \(the keys are capabilities, permissions, privacy, web, ios, android, appearance, extensions\)/);
  assert.throws(() => normalize({web: {callbakScheme: 'x'}}), /web has unknown keys callbakScheme \(the keys are callbackScheme, callbackHosts, statelessCallbackHosts, claimsOpenURL, projectCallbackHosts, privateHardening\)/);
  assert.throws(() => normalize({android: 'yes'}), /android must be an object/);
  assert.throws(() => normalize({web: {callbackHosts: 'oauth'}}), /web\.callbackHosts must be an array/);
  assert.throws(() => normalize({web: {callbackHosts: ['oauth', 1]}}), /web\.callbackHosts\[1\] must be a string/);
  assert.throws(() => normalize({web: {claimsOpenURL: 'no'}}), /web\.claimsOpenURL must be true or false/);
  assert.throws(() => normalize({android: {fontScaleInPlace: 1}}), /android\.fontScaleInPlace must be true or false/);
  assert.throws(() => normalize({capabilities: [1]}), /capabilities\[0\] must be a string/);
  assert.throws(() => normalize({permissions: {camera: ''}}), /permissions\.camera must be a non-empty string/);
  assert.throws(() => normalize({web: {projectCallbackHosts: {}}}), /web\.projectCallbackHosts must be an array/);
  assert.throws(() => normalize({web: {projectCallbackHosts: [{host: 'a'}]}}), /web\.projectCallbackHosts\[0\] needs authorize, ownClientIds/);
  // The schema and the declarations agree: every usage-string option a declaration names is a permissions key the schema takes.
  assert.equal(schema.properties.permissions.additionalProperties.type, 'string');
  const fs = require('node:fs');
  const path = require('node:path');
  const declarationsDir = path.join(__dirname, '..', 'declarations');
  // `./declarations` (index.json) lists the folder.
  const index = JSON.parse(fs.readFileSync(path.join(declarationsDir, 'index.json'), 'utf8'));
  assert.equal(index.core, 'core');
  assert.deepEqual([...index.capabilities, ...index.reserved].sort(), require('./index').CAPABILITIES);
});

test('the plugin’s URL type holds the current scheme alone: three prebuilds, a scheme change and the scheme dropped leave no duplicate and no stale entry', () => {
  const app = {CFBundleURLTypes: [{CFBundleURLName: 'own', CFBundleURLSchemes: ['other']}]};
  const first = {capabilities: ['web'], web: {callbackScheme: 'myapp'}};
  const second = {capabilities: ['web'], web: {callbackScheme: 'myapp2'}};
  const plist = applyInfoPlist(applyInfoPlist(applyInfoPlist(app, first), second), second);
  const own = plist.CFBundleURLTypes.filter(type => type.CFBundleURLName === 'org.astryx.platform.auth');
  assert.equal(own.length, 1);
  assert.deepEqual(own[0].CFBundleURLSchemes, ['myapp2']);
  assert.deepEqual(plist.CFBundleURLTypes[0], {CFBundleURLName: 'own', CFBundleURLSchemes: ['other']});
  // The scheme dropped (or `web` unlisted): the plugin's entry goes, the app's stays.
  assert.deepEqual(applyInfoPlist(plist, {capabilities: ['web']}).CFBundleURLTypes, [{CFBundleURLName: 'own', CFBundleURLSchemes: ['other']}]);
  assert.deepEqual(applyInfoPlist(plist, {capabilities: ['pdf']}).CFBundleURLTypes, [{CFBundleURLName: 'own', CFBundleURLSchemes: ['other']}]);
  // A duplicate of the plugin's entry left by an earlier run collapses to one.
  const doubled = {CFBundleURLTypes: [{CFBundleURLName: 'org.astryx.platform.auth', CFBundleURLSchemes: ['old']}, {CFBundleURLName: 'org.astryx.platform.auth', CFBundleURLSchemes: ['myapp']}]};
  assert.deepEqual(applyInfoPlist(doubled, first).CFBundleURLTypes, [{CFBundleURLName: 'org.astryx.platform.auth', CFBundleURLSchemes: ['myapp']}]);
  // No URL types at all stays that way for an app without a scheme.
  assert.equal(applyInfoPlist({}, {capabilities: ['web']}).CFBundleURLTypes, undefined);
});

test('the Podfile helper follows a multi-line use_native_modules! call, skips a commented-out one, and goes after every live call', () => {
  const multi = PODFILE.replace('config = use_native_modules!', "config = use_native_modules!(\n    ['../node_modules']\n  )");
  const once = applyPodfile(multi, {capabilities: ['pdf']});
  assert.match(once, /use_native_modules!\(\n {4}\['\.\.\/node_modules'\]\n {2}\)\n {2}astryx_capabilities\(%w\[pdf\]\)/);
  assert.equal(applyPodfile(once, {capabilities: ['pdf']}), once);
  const commented = PODFILE.replace('config = use_native_modules!', "# config = use_native_modules! # later\n  config = use_native_modules!");
  const afterLive = applyPodfile(commented, {capabilities: ['pdf']});
  assert.equal(afterLive.match(/astryx_capabilities\(/g).length, 1);
  assert.match(afterLive, /\n {2}config = use_native_modules!\n {2}astryx_capabilities\(%w\[pdf\]\)/);
  assert.throws(() => applyPodfile(PODFILE.replace('config = use_native_modules!', '# config = use_native_modules!'), {capabilities: []}), /no use_native_modules! call to follow \(a commented-out call does not count\)/);
  assert.throws(() => applyPodfile(PODFILE.replace('config = use_native_modules!', 'config = use_native_modules!('), {capabilities: []}), /use_native_modules! call on line 5 opens a parenthesis that never closes/);
  const two = `${PODFILE}\ntarget 'Extension' do\n    config = use_native_modules!\nend\n`;
  const both = applyPodfile(two, {capabilities: ['pdf']});
  assert.equal(both.match(/astryx_capabilities\(%w\[pdf\]\)/g).length, 2);
  assert.match(both, /\n {4}config = use_native_modules!\n {4}astryx_capabilities\(/);
  assert.equal(applyPodfile(both, {capabilities: ['pdf']}), both);
});

test('android.cleartextPolicy and android.imagePipeline (previewImagePipeline deprecated) write the install hooks’ meta-data exactly, and only when given', () => {
  const meta = root => Object.fromEntries((root.manifest.application[0]['meta-data'] ?? []).map(node => [node.$['android:name'], node.$['android:value']]));
  if (HAS_PREVIEW) assert.deepEqual(meta(applyAndroidManifest(manifest(), {capabilities: ['preview']})), {});
  // An app without the project host may turn both off (the pipeline off: it configures Fresco itself).
  const off = applyAndroidManifest(manifest(), {capabilities: ['camera'], android: {cleartextPolicy: false, imagePipeline: false}});
  assert.deepEqual(meta(off), {'org.astryx.platform.cleartextPolicy': 'disabled', 'org.astryx.platform.imagePipeline': 'disabled'});
  // Idempotent, and `true` sets the value back to `on` (what the initializers read as the default).
  assert.deepEqual(applyAndroidManifest(off, {capabilities: ['camera'], android: {cleartextPolicy: false, imagePipeline: false}}), off);
  const on = applyAndroidManifest(off, {capabilities: ['camera'], android: {cleartextPolicy: true, imagePipeline: true}});
  assert.deepEqual(meta(on), {'org.astryx.platform.cleartextPolicy': 'on', 'org.astryx.platform.imagePipeline': 'on'});
  assert.equal(on.manifest.application[0]['meta-data'].length, 2);
  // Unset leaves the app's own entry; the Preview one is written only with the capability listed, and warns otherwise.
  assert.deepEqual(meta(applyAndroidManifest(off, {capabilities: ['camera']})), meta(off));
  assert.deepEqual(meta(applyAndroidManifest(manifest(), {capabilities: [], android: {previewImagePipeline: false}})), {});
  const deprecated = 'android.previewImagePipeline is deprecated (the image pipeline set-up moved to core): set android.imagePipeline; the old key is read for one minor';
  assert.deepEqual(normalize({android: {previewImagePipeline: false}}).warnings, ['android.previewImagePipeline is set but the preview capability is not listed: it is ignored', deprecated]);
  if (HAS_PREVIEW) assert.deepEqual(normalize({capabilities: ['preview'], android: {previewImagePipeline: true}}).warnings, [deprecated]);
  // The core hook's option writes the core key for every app; the deprecated option writes both keys when preview is listed.
  assert.deepEqual(meta(applyAndroidManifest(manifest(), {capabilities: [], android: {imagePipeline: false}})), {'org.astryx.platform.imagePipeline': 'disabled'});
  if (HAS_PREVIEW) assert.deepEqual(meta(applyAndroidManifest(manifest(), {capabilities: ['preview'], android: {previewImagePipeline: true}})), {'org.astryx.platform.imagePipeline': 'on', 'org.astryx.platform.preview.imagePipeline': 'on'});
  if (HAS_PREVIEW) assert.deepEqual(meta(applyAndroidManifest(manifest(), {capabilities: ['preview'], android: {imagePipeline: true, previewImagePipeline: true}})), {'org.astryx.platform.imagePipeline': 'on', 'org.astryx.platform.preview.imagePipeline': 'on'});
  assert.throws(() => normalize({android: {cleartextPolicy: 'disabled'}}), /android\.cleartextPolicy must be true or false/);
});


test('ios.hermes: "stock" writes `hermes: :stock` on the helper call (the opt-out); "tuned" and unset write nothing (the helper\'s default); another value is refused', () => {
  assert.match(applyPodfile(PODFILE, {capabilities: ['pdf'], ios: {hermes: 'stock'}}), /astryx_capabilities\(%w\[pdf\], hermes: :stock\)/);
  assert.match(applyPodfile(PODFILE, {capabilities: ['pdf'], ios: {hermes: 'stock', prebuiltCore: true}}), /astryx_capabilities\(%w\[pdf\], prebuilt_core: true, hermes: :stock\)/);
  assert.match(applyPodfile(PODFILE, {capabilities: ['pdf'], ios: {hermes: 'tuned'}}), /astryx_capabilities\(%w\[pdf\]\) /);
  const once = applyPodfile(PODFILE, {capabilities: ['pdf'], ios: {hermes: 'stock'}});
  assert.equal(applyPodfile(once, {capabilities: ['pdf'], ios: {hermes: 'stock'}}), once);
  assert.doesNotMatch(applyPodfile(once, {capabilities: ['pdf']}), /hermes:/);
  assert.throws(() => applyPodfile(PODFILE, {capabilities: ['pdf'], ios: {hermes: 'fast'}}), /hermes/);
});

test('ios.prebuiltCore: true writes `prebuilt_core: true` on the helper call (the prebuilt-core opt-in); the default writes the plain call (source build)', () => {
  assert.match(applyPodfile(PODFILE, {capabilities: ['pdf'], ios: {prebuiltCore: true}}), /astryx_capabilities\(%w\[pdf\], prebuilt_core: true\)/);
  assert.match(applyPodfile(PODFILE, {capabilities: ['pdf'], ios: {prebuiltCore: false}}), /astryx_capabilities\(%w\[pdf\]\)/);
  assert.match(applyPodfile(PODFILE, {capabilities: ['pdf']}), /astryx_capabilities\(%w\[pdf\]\)/);
  const once = applyPodfile(PODFILE, {capabilities: ['pdf'], ios: {prebuiltCore: true}});
  assert.equal(applyPodfile(once, {capabilities: ['pdf'], ios: {prebuiltCore: true}}), once);
  assert.doesNotMatch(applyPodfile(once, {capabilities: ['pdf']}), /prebuilt_core/);
  assert.equal(normalize({}).ios.prebuiltCore, false);
  assert.equal(normalize({ios: {prebuiltCore: true}}).ios.prebuiltCore, true);
  assert.throws(() => normalize({ios: {prebuiltCore: 'no'}}), /ios\.prebuiltCore must be true or false/);
  assert.throws(() => normalize({ios: {prebuildCore: true}}), /ios has unknown keys prebuildCore \(the keys are prebuiltCore, hermes\)/);
});

test('the project host’s per-project image cache cannot be turned off (a hard error naming the key); the plain-http rule off is a warning', {skip: NO_PREVIEW}, () => {
  // Security review of the image pipeline pin (the project host keeps projects' images apart through the pipeline's cache keys).
  assert.throws(() => normalize({capabilities: ['preview'], android: {imagePipeline: false}}), /android\.imagePipeline: false cannot be set with the preview capability listed: the project host's per-project image cache is what keeps projects' images apart; remove the key \(or the preview capability\)/);
  assert.throws(() => normalize({capabilities: ['preview', 'camera'], android: {previewImagePipeline: false}}), /android\.previewImagePipeline: false cannot be set with the preview capability listed/);
  assert.throws(() => applyAndroidManifest(manifest(), {capabilities: ['preview'], android: {imagePipeline: false}}), /cannot be set with the preview capability listed/);
  // Without the project host the key is the app's call, silently.
  assert.deepEqual(normalize({capabilities: ['camera'], android: {imagePipeline: false}}).warnings, []);
  assert.deepEqual(normalize({capabilities: ['preview'], android: {imagePipeline: true}}).warnings, []);
  // The plain-http rule off: a warning, for any app.
  const [warning] = normalize({capabilities: ['camera'], android: {cleartextPolicy: false}}).warnings;
  assert.match(warning, /^android\.cleartextPolicy: false turns the plain-http rule off for every React Native OkHttp client in the app/);
  assert.deepEqual(normalize({capabilities: ['camera'], android: {cleartextPolicy: true}}).warnings, []);
});

test('appearance.launchLinkParameter writes Info.plist AstryxAppearanceLaunchLinkParameter and the <application> meta-data exactly, only when given', () => {
  const meta = root => Object.fromEntries((root.manifest.application[0]['meta-data'] ?? []).map(node => [node.$['android:name'], node.$['android:value']]));
  // Not opted in: nothing written on either platform.
  assert.equal(applyInfoPlist({}, {capabilities: []}).AstryxAppearanceLaunchLinkParameter, undefined);
  assert.deepEqual(meta(applyAndroidManifest(manifest(), {capabilities: []})), {});
  assert.equal(normalize({}).appearance.launchLinkParameter, null);
  // Opted in: the parameter's name, on both platforms; idempotent; a changed name replaces the old one.
  const plist = applyInfoPlist({}, {capabilities: [], appearance: {launchLinkParameter: 'mode'}});
  assert.equal(plist.AstryxAppearanceLaunchLinkParameter, 'mode');
  assert.deepEqual(applyInfoPlist(plist, {capabilities: [], appearance: {launchLinkParameter: 'mode'}}), plist);
  const once = applyAndroidManifest(manifest(), {capabilities: [], appearance: {launchLinkParameter: 'mode'}});
  assert.deepEqual(meta(once), {'org.astryx.platform.appearance.launchLinkParameter': 'mode'});
  assert.deepEqual(applyAndroidManifest(once, {capabilities: [], appearance: {launchLinkParameter: 'mode'}}), once);
  const renamed = applyAndroidManifest(once, {capabilities: [], appearance: {launchLinkParameter: 'theme'}});
  assert.deepEqual(meta(renamed), {'org.astryx.platform.appearance.launchLinkParameter': 'theme'});
  // Unset leaves the app's own entry.
  assert.deepEqual(meta(applyAndroidManifest(once, {capabilities: []})), meta(once));
  assert.equal(applyInfoPlist(plist, {capabilities: []}).AstryxAppearanceLaunchLinkParameter, 'mode');
  // A name that is not a query parameter's, or an unknown key, fails the prebuild.
  assert.throws(() => normalize({appearance: {launchLinkParameter: 'mode=dark'}}), /appearance\.launchLinkParameter "mode=dark" is not a query parameter name/);
  assert.throws(() => normalize({appearance: {launchLinkParameter: ''}}), /launchLinkParameter/);
  assert.throws(() => normalize({appearance: {persist: true}}), /persist/);
});
