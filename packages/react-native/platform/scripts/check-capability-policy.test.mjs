// Copyright (c) Meta Platforms, Inc. and affiliates.

// Self-test of the core-or-opt-in check (check-capability-policy.mjs): the repository passes; a copy of the package's
// declarations, podspec, Gradle module, core manifest and core sources passes; and each way something an app asks for
// can land in core instead of a capability fails by name, pointing at the rule — a usage string, a permission, a
// background mode, a privacy family or reason code, a gated framework or library, a manifest element, a call into a
// gated API, a podspec that links more than Core by default. The same entry moved into an opt-in capability passes.
// Stale and reasonless exceptions fail too. `npm run platform:test:plugin`.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {after, test} from 'node:test';

import {PACKAGE, RULE, checkCapabilityPolicy, readGradleCoreDependencies, readPodspec, readDeclarations, readPolicy, stripSource} from './check-capability-policy.mjs';

const PLATFORM = path.join(PACKAGE, 'platform');

const made = [];
after(() => {
  for (const root of made) fs.rmSync(root, {recursive: true, force: true});
});

/** A copy of what the check reads, in a temporary package folder (removed after the run). */
function fixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'capability-policy-'));
  made.push(root);
  const copy = rel => fs.cpSync(path.join(PACKAGE, rel), path.join(root, rel), {recursive: true});
  for (const rel of ['AstryxPlatform.podspec', 'platform/declarations', 'platform/ios', 'platform/common', 'platform/android/src/main', 'platform/android/build.gradle', 'platform/scripts/capability-policy.json']) copy(rel);
  return root;
}

const editJson = (file, edit) => {
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  edit(data);
  fs.writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`);
};
const declaration = (root, name) => path.join(root, 'platform/declarations', `${name}.json`);
const run = root => checkCapabilityPolicy({packageDir: root});
const failsWith = (root, pattern) => {
  const {findings} = run(root);
  assert.ok(findings.some(finding => pattern.test(finding)), `expected a finding matching ${pattern}, got:\n${findings.join('\n') || '(none)'}`);
  assert.ok(findings.every(finding => finding.includes(RULE)), 'every finding names the rule');
  return findings;
};
const passes = root => assert.deepEqual(run(root).findings, []);
/** A new opt-in capability `contacts`, declared the way the plugin and the podspec read one. */
function addContacts(root, edit = () => {}) {
  const decl = JSON.parse(fs.readFileSync(declaration(root, 'microphone'), 'utf8'));
  decl.capability = 'contacts';
  decl.summary = 'A fixture capability.';
  decl.ios.usageStrings = [];
  decl.android.permissions = [];
  edit(decl);
  fs.writeFileSync(declaration(root, 'contacts'), `${JSON.stringify(decl, null, 2)}\n`);
}

test('the repository: core holds only what the policy lists, with the plugin and the podspec agreeing', () => {
  const {findings, optIn} = checkCapabilityPolicy({plugin: true});
  assert.deepEqual(findings, []);
  assert.ok(!optIn.includes('core'));
  for (const name of ['camera', 'media', 'microphone', 'pdf', 'photos', 'web']) assert.ok(optIn.includes(name), name);
  // The native half of the library's components is core's: its sources are held to the rule as core's.
  for (const name of ['controls', 'navigation']) assert.ok(!optIn.includes(name), name);
  assert.deepEqual(readDeclarations(PLATFORM).inCore, ['controls', 'navigation']);
});

test('every core exception has a one-line reason', () => {
  for (const [kind, entries] of Object.entries(readPolicy().core)) for (const [key, entry] of Object.entries(entries)) assert.ok((entry.reason ?? '').trim(), `core.${kind}.${key}`);
});

test('stripSource: a `/*` inside a line comment or a string opens nothing; strings blank or stay', () => {
  const text = '// MIME `image/*` maps to .image\nlet a = "video/*"\nAVCaptureDevice.x()\n/* block\n LAContext */ b();\nlet c = \'"\'; CLLocationManager()';
  const code = stripSource(text);
  assert.match(code, /AVCaptureDevice\.x\(\)/);
  assert.match(code, /CLLocationManager\(\)/);
  assert.doesNotMatch(code, /LAContext|video|image/);
  assert.equal(code.split('\n').length, text.split('\n').length);
  assert.match(stripSource('x("android.permission.CAMERA") // android.permission.SMS', {strings: 'keep'}), /^x\("android\.permission\.CAMERA"\)\s*$/);
});

test('the podspec and Gradle readers: Core frameworks, the default subspec, always-on dependencies only', () => {
  const podspec = readPodspec(fs.readFileSync(path.join(PACKAGE, 'AstryxPlatform.podspec'), 'utf8'));
  assert.deepEqual(podspec.defaultSubspecs, ['Core']);
  assert.ok(podspec.frameworks.includes('Security'));
  assert.deepEqual(podspec.literalSubspecs, []);
  assert.ok(podspec.derivesFromDeclarations);
  const gradle = "dependencies {\n  implementation 'a:b:1'\n  // implementation 'commented:out:1'\n  if (astryxCapabilities.contains('camera')) {\n    implementation 'androidx.camera:camera-core:1'\n  }\n  api 'c:d:2'\n}\nother { implementation 'x:y:3' }\n";
  assert.deepEqual(readGradleCoreDependencies(gradle), ['a:b:1', 'c:d:2']);
  const gradleCore = readGradleCoreDependencies(fs.readFileSync(path.join(PLATFORM, 'android/build.gradle'), 'utf8'));
  assert.ok(gradleCore.some(dep => dep.startsWith('androidx.core:core')));
  assert.ok(!gradleCore.some(dep => dep.startsWith('androidx.camera')));
});

test('a copy of the package passes', () => passes(fixture()));

test('a usage string in core fails; the same in an opt-in capability passes', () => {
  const usage = {key: 'NSContactsUsageDescription', option: 'contacts', default: 'Allow $(PRODUCT_NAME) to read your contacts.', owner: 'plugin'};
  const root = fixture();
  editJson(declaration(root, 'core'), decl => decl.ios.usageStrings.push(usage));
  failsWith(root, /declarations\/core\.json: ios\.usageStrings has NSContactsUsageDescription/);
  const moved = fixture();
  addContacts(moved, decl => decl.ios.usageStrings.push(usage));
  passes(moved);
});

test('a usage string or background mode smuggled in as a plain Info.plist entry of core fails', () => {
  const root = fixture();
  editJson(declaration(root, 'core'), decl => decl.ios.infoPlist.push({key: 'NSLocationWhenInUseUsageDescription', value: 'x', owner: 'plugin', note: 'x'}, {key: 'UIBackgroundModes', value: 'location', owner: 'plugin', note: 'x'}));
  failsWith(root, /ios\.infoPlist has NSLocationWhenInUseUsageDescription/);
  failsWith(root, /ios\.infoPlist has UIBackgroundModes/);
});

test('a runtime permission in core fails; the listed install-time one passes', () => {
  const root = fixture();
  editJson(declaration(root, 'core'), decl => decl.android.permissions.push({name: 'android.permission.READ_CONTACTS', owner: 'plugin'}));
  failsWith(root, /android\.permissions has android\.permission\.READ_CONTACTS/);
  const moved = fixture();
  addContacts(moved, decl => decl.android.permissions.push({name: 'android.permission.READ_CONTACTS', owner: 'plugin'}));
  passes(moved);
});

test('a background mode, an Android feature or a gated manifest entry in core fails', () => {
  const root = fixture();
  editJson(declaration(root, 'core'), decl => {
    decl.ios.backgroundModes.push('location');
    decl.android.features.push('android.hardware.location.gps (required=false)');
    decl.android.manifestEntries.push({kind: 'uses-feature', name: 'android.hardware.nfc', on: 'manifest', value: 'x', owner: 'plugin', note: 'x'});
  });
  failsWith(root, /ios\.backgroundModes has location/);
  failsWith(root, /android\.features has android\.hardware\.location\.gps/);
  failsWith(root, /android\.manifestEntries has a uses-feature entry/);
});

test("a privacy family or reason code core does not list fails, in the declaration and in core's manifest", () => {
  const root = fixture();
  editJson(declaration(root, 'core'), decl => {
    decl.ios.privacy.accessedApiTypes.push({category: 'NSPrivacyAccessedAPICategoryUserDefaults', reasons: ['CA92.1'], note: 'x'});
    decl.ios.privacy.accessedApiTypes[0].reasons.push('3B52.1');
  });
  failsWith(root, /ios\.privacy names NSPrivacyAccessedAPICategoryUserDefaults/);
  failsWith(root, /reason codes 3B52\.1 the policy does not list/);
  const manifest = fixture();
  const file = path.join(manifest, 'platform/ios/PrivacyInfo.xcprivacy');
  fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace('<key>NSPrivacyAccessedAPITypes</key>\n\t<array>', '<key>NSPrivacyAccessedAPITypes</key>\n\t<array>\n\t\t<dict>\n\t\t\t<key>NSPrivacyAccessedAPIType</key>\n\t\t\t<string>NSPrivacyAccessedAPICategorySystemBootTime</string>\n\t\t\t<key>NSPrivacyAccessedAPITypeReasons</key>\n\t\t\t<array>\n\t\t\t\t<string>35F9.1</string>\n\t\t\t</array>\n\t\t</dict>').replace('<key>NSPrivacyTracking</key>\n\t<false/>', '<key>NSPrivacyTracking</key>\n\t<true/>'));
  failsWith(manifest, /ios\/PrivacyInfo\.xcprivacy: declares NSPrivacyAccessedAPICategorySystemBootTime/);
  failsWith(manifest, /NSPrivacyTracking is not false/);
});

test('an app-side privacy option core does not list fails', () => {
  const root = fixture();
  editJson(declaration(root, 'core'), decl => decl.ios.privacy.accessedApiTypes[1].appReasons.push({reason: '7D9E.1', option: 'reportsFreeSpace', note: 'x'}));
  failsWith(root, /app reason 7D9E\.1 \(privacy\.reportsFreeSpace\)/);
});

test('a gated framework in the Core subspec or a gated library in the always-on Gradle block fails; under a capability it passes', () => {
  const root = fixture();
  const podspec = path.join(root, 'AstryxPlatform.podspec');
  fs.writeFileSync(podspec, fs.readFileSync(podspec, 'utf8').replace("core.frameworks = 'AVFoundation',", "core.frameworks = 'CoreLocation', 'AVFoundation',"));
  failsWith(root, /AstryxPlatform\.podspec Core frameworks: links CoreLocation in core/);
  const gradle = fixture();
  const file = path.join(gradle, 'platform/android/build.gradle');
  fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace("    implementation 'androidx.core:core:1.13.1'", "    implementation 'androidx.core:core:1.13.1'\n    implementation 'androidx.biometric:biometric:1.1.0'"));
  failsWith(gradle, /android\/build\.gradle \(always-on dependencies\): links androidx\.biometric:biometric:1\.1\.0 in core/);
  const underCapability = fixture();
  const file2 = path.join(underCapability, 'platform/android/build.gradle');
  fs.writeFileSync(file2, fs.readFileSync(file2, 'utf8').replace("        implementation 'com.google.zxing:core:3.5.3'", "        implementation 'com.google.zxing:core:3.5.3'\n        implementation 'androidx.biometric:biometric:1.1.0'"));
  passes(underCapability);
});

test("a permission, feature or foreground-service type in core's AndroidManifest.xml fails", () => {
  const root = fixture();
  const file = path.join(root, 'platform/android/src/main/AndroidManifest.xml');
  fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace('<application>', '<uses-feature android:name="android.hardware.nfc" android:required="false" />\n    <application>'));
  failsWith(root, /AndroidManifest\.xml: declares a hardware feature/);
});

test("a call into a gated API in core's sources fails with its line; the same file in a capability's folder passes", () => {
  const source = '// Copyright (c) Meta Platforms, Inc. and affiliates.\n\n#import <CoreLocation/CoreLocation.h>\n\n// CLLocationManager in a comment does not count.\nstatic void AstryxWhere(void)\n{\n  CLLocationManager *manager = [CLLocationManager new];\n  (void)manager;\n}\n';
  const root = fixture();
  fs.mkdirSync(path.join(root, 'platform/ios/location'), {recursive: true});
  fs.writeFileSync(path.join(root, 'platform/ios/location/AstryxLocation.mm'), source);
  failsWith(root, /ios\/location\/AstryxLocation\.mm:8: calls CLLocationManager in core/);
  addContacts(root, decl => (decl.capability = 'location'));
  fs.renameSync(declaration(root, 'contacts'), declaration(root, 'location'));
  passes(root);
  const android = fixture();
  const kotlin = path.join(android, 'platform/android/src/main/java/org/astryx/platform/AstryxFixtureWork.kt');
  fs.writeFileSync(kotlin, '// Copyright (c) Meta Platforms, Inc. and affiliates.\npackage org.astryx.platform\n\nimport android.Manifest\n\nval wanted = Manifest.permission.READ_CONTACTS\nval message = "uses BiometricPrompt" // a name in a message is not a call\n');
  const findings = failsWith(android, /AstryxFixtureWork\.kt: names android\.permission\.READ_CONTACTS in core/);
  assert.ok(!findings.some(finding => finding.includes('BiometricPrompt')));
});

test('a podspec that links more than Core by default, or names a subspec by hand, fails', () => {
  const root = fixture();
  const podspec = path.join(root, 'AstryxPlatform.podspec');
  fs.writeFileSync(podspec, fs.readFileSync(podspec, 'utf8').replace("s.default_subspecs = 'Core'", "s.default_subspecs = 'Core', 'Camera'").replace("  s.subspec 'Core' do |core|", "  s.subspec 'Location' do |location|\n  end\n\n  s.subspec 'Core' do |core|"));
  failsWith(root, /default_subspecs is \["Core","Camera"\]/);
  failsWith(root, /names subspecs Location by hand/);
});

test('a second declaration claiming core fails', () => {
  const root = fixture();
  addContacts(root, decl => (decl.capability = 'core'));
  failsWith(root, /declarations\/contacts\.json: claims to be core/);
});

test('a stale or reasonless exception fails', () => {
  const root = fixture();
  editJson(path.join(root, 'platform/scripts/capability-policy.json'), policy => {
    policy.core.androidPermissions['android.permission.INTERNET'] = {reason: 'x'};
    policy.core.gatedApis.gone = {file: 'ios/gone/AstryxGone.mm', api: 'location', reason: ''};
  });
  failsWith(root, /core\.androidPermissions lists android\.permission\.INTERNET, which core no longer holds/);
  failsWith(root, /core\.gatedApis\.gone lists ios\/gone\/AstryxGone\.mm location, which core no longer calls/);
  failsWith(root, /core\.gatedApis\.gone has no one-line reason/);
});
