// Copyright (c) Meta Platforms, Inc. and affiliates.

// `astryx-react-native apply [--check]` (apply.js): the plugin's declarations applied to a bare React Native app's own
// native projects, in place and idempotently; `--check` compares as data. Node's test runner: `node --test`.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {test} = require('node:test');

const apply = require('./apply');
const cli = require('../index');
const {EXIT, UsageError, captureIo} = require('../io');
const {parsePlist, parseXml} = require('../../shell/format');

const OPTIONS = {capabilities: ['camera', 'media'], permissions: {camera: 'Scan a document.'}};

/** A bare app: its own iOS target and Android project as React Native's template writes them (trimmed). */
function bareApp(astryx = OPTIONS, {ios = true, android = true} = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-apply-'));
  fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify({name: 'bare', private: true, astryx}, null, 2));
  if (ios) {
    fs.mkdirSync(path.join(root, 'ios/Bare'), {recursive: true});
    fs.mkdirSync(path.join(root, 'ios/BareTests'), {recursive: true});
    fs.mkdirSync(path.join(root, 'ios/Pods/Target Support Files'), {recursive: true});
    fs.writeFileSync(
      path.join(root, 'ios/Bare/Info.plist'),
      `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleDisplayName</key>
  <string>Bare</string>
  <key>NSPhotoLibraryUsageDescription</key>
  <string>The app's own words.</string>
</dict>
</plist>
`,
    );
    fs.writeFileSync(path.join(root, 'ios/BareTests/Info.plist'), '<?xml version="1.0" encoding="UTF-8"?>\n<plist version="1.0"><dict/></plist>\n');
    fs.writeFileSync(
      path.join(root, 'ios/Podfile'),
      `require Pod::Executable.execute_command('node', ['-p', 'require.resolve("react-native/scripts/react_native_pods.rb")']).strip
platform :ios, '16.0'
target 'Bare' do
  config = use_native_modules!
  use_react_native!(:path => config[:reactNativePath])
end
`,
    );
  }
  if (android) {
    fs.mkdirSync(path.join(root, 'android/app/src/main'), {recursive: true});
    fs.writeFileSync(path.join(root, 'android/gradle.properties'), '# The app\norg.gradle.jvmargs=-Xmx2048m\nnewArchEnabled=true\n');
    fs.writeFileSync(
      path.join(root, 'android/app/src/main/AndroidManifest.xml'),
      `<manifest xmlns:android="http://schemas.android.com/apk/res/android">
    <uses-permission android:name="android.permission.INTERNET" />
    <application android:name=".MainApplication" android:label="@string/app_name" android:allowBackup="false" android:theme="@style/AppTheme">
      <activity android:name=".MainActivity" android:exported="true" android:launchMode="singleTask">
        <intent-filter>
            <action android:name="android.intent.action.MAIN" />
            <category android:name="android.intent.category.LAUNCHER" />
        </intent-filter>
      </activity>
    </application>
</manifest>
`,
    );
  }
  return root;
}

const read = (root, file) => fs.readFileSync(path.join(root, file), 'utf8');

test('apply writes the declarations into the app\'s own files once; a second run changes nothing; --check agrees', async () => {
  const root = bareApp();
  const plans = apply.planApply(root, OPTIONS);
  assert.deepEqual(plans.map(plan => plan.file), ['ios/Bare/Info.plist', 'ios/Bare/PrivacyInfo.xcprivacy', 'ios/Podfile', 'android/gradle.properties', 'android/app/src/main/AndroidManifest.xml']);
  assert.ok(plans.every(plan => !plan.same), 'every file lacks the declarations before apply');
  const first = apply.writePlan(root, plans);
  assert.equal(first.written.length, 5);
  assert.match(first.notes.join('\n'), /PrivacyInfo\.xcprivacy is new: add it to the Bare target's Copy Bundle Resources/);
  // The test bundle's Info.plist is not a target's; Pods are skipped.
  assert.equal(read(root, 'ios/BareTests/Info.plist').includes('NSCameraUsageDescription'), false);
  const info = parsePlist(read(root, 'ios/Bare/Info.plist'));
  assert.equal(info.NSCameraUsageDescription, 'Scan a document.');
  assert.equal(info.NSPhotoLibraryUsageDescription, "The app's own words.", 'the app\'s own usage string stays');
  assert.equal(info.CFBundleDisplayName, 'Bare');
  const privacy = parsePlist(read(root, 'ios/Bare/PrivacyInfo.xcprivacy'));
  assert.ok(Array.isArray(privacy.NSPrivacyAccessedAPITypes) && privacy.NSPrivacyAccessedAPITypes.length);
  assert.match(read(root, 'ios/Podfile'), /use_native_modules!\n  astryx_capabilities\(%w\[camera media\]\) # @astryxdesign\/react-native capabilities\n  use_react_native!/);
  assert.match(read(root, 'android/gradle.properties'), /^org\.gradle\.jvmargs=-Xmx2048m\nnewArchEnabled=true\nastryxCapabilities=camera,media\n$/m);
  const manifest = parseXml(read(root, 'android/app/src/main/AndroidManifest.xml'));
  assert.ok(manifest.manifest['uses-permission'].some(node => node.$['android:name'] === 'android.permission.CAMERA'));
  assert.ok(manifest.manifest['uses-permission'].some(node => node.$['android:name'] === 'android.permission.INTERNET'), 'the app\'s own permission stays');
  assert.equal(manifest.manifest.application[0].activity[0].$['android:launchMode'], 'singleTask', 'the app\'s activity is untouched');
  // Again: nothing to write.
  const second = apply.writePlan(root, apply.planApply(root, OPTIONS));
  assert.deepEqual(second.written, []);
  assert.equal(second.unchanged.length, 5);
  assert.deepEqual(second.notes, []);
  // --check as data: a reformatted but equal manifest is not a difference; a dropped permission is.
  let io = captureIo({cwd: () => root});
  assert.equal(await apply.run(['--check'], io), EXIT.OK);
  assert.match(io.out, /carry the declarations/);
  assert.deepEqual(apply.checkApply(root), {clean: true, differing: [], notes: []});
  fs.writeFileSync(path.join(root, 'android/app/src/main/AndroidManifest.xml'), read(root, 'android/app/src/main/AndroidManifest.xml').replace(/\s*<uses-permission android:name="android.permission.CAMERA" \/>/, ''));
  io = captureIo();
  assert.equal(await apply.run(['--check', '--app', root], io), EXIT.FAILURE);
  assert.match(io.out, /android\/app\/src\/main\/AndroidManifest\.xml: differs\napply: 1 file\(s\) would change/);
  assert.deepEqual(apply.checkApply(root).differing, [{file: 'android/app/src/main/AndroidManifest.xml', state: 'differs'}]);
});

test('a Podfile integrated by hand (require + astryx_capabilities without the marker) is replaced, not duplicated; a manifest without an XML declaration keeps none', () => {
  const root = bareApp();
  fs.writeFileSync(
    path.join(root, 'ios/Podfile'),
    `require_relative '../node_modules/@astryxdesign/react-native/platform/scripts/podfile/astryx_platform'
platform :ios, '16.0'
target 'Bare' do
  config = use_native_modules!
  astryx_capabilities(%w[camera])
  use_react_native!(:path => config[:reactNativePath])
end
`,
  );
  apply.writePlan(root, apply.planApply(root, OPTIONS));
  const podfile = read(root, 'ios/Podfile');
  assert.equal((podfile.match(/astryx_platform/g) ?? []).length, 1, 'one require');
  assert.equal((podfile.match(/astryx_capabilities\(/g) ?? []).length, 1, 'one call');
  assert.match(podfile, /use_native_modules!\n  astryx_capabilities\(%w\[camera media\]\) # @astryxdesign\/react-native capabilities\n/);
  assert.doesNotMatch(podfile, /require_relative/);
  assert.ok(apply.planApply(root, OPTIONS).every(plan => plan.same), 'a second run changes nothing');
  // The fixture's manifest has no XML declaration: the written one has none either (asData compares as data anyway).
  const manifest = read(root, 'android/app/src/main/AndroidManifest.xml');
  assert.doesNotMatch(manifest, /^<\?xml/);
  assert.match(manifest, /^<manifest xmlns:android=/);
});

test('apply refuses an app that generates its shell, an app without the astryx block, and a platform folder without a project', () => {
  const shellApp = bareApp({capabilities: [], shell: {name: 'Shell', ios: {bundleIdentifier: 'a.b'}, android: {applicationId: 'a.b'}}});
  assert.throws(() => apply.readOptions(shellApp), /has an astryx\.shell block: this app generates its native shell — run `shell`/);
  const plain = bareApp(undefined);
  fs.writeFileSync(path.join(plain, 'package.json'), JSON.stringify({name: 'plain'}));
  assert.throws(() => apply.readOptions(plain), /has no "astryx" block; the least apply needs:\n\{\n  "astryx": \{\n    "capabilities": \[\]/);
  const noTarget = bareApp(OPTIONS, {android: false});
  fs.rmSync(path.join(noTarget, 'ios/Bare'), {recursive: true});
  assert.throws(() => apply.planApply(noTarget, OPTIONS), /ios\/ has no <Target>\/Info\.plist/);
  const androidOnly = bareApp(OPTIONS, {ios: false});
  assert.deepEqual(apply.planApply(androidOnly, OPTIONS).map(plan => plan.file), ['android/gradle.properties', 'android/app/src/main/AndroidManifest.xml']);
  assert.deepEqual(apply.planApply(androidOnly, OPTIONS, ['android']).length, 2);
  assert.throws(() => apply.planApply(androidOnly, OPTIONS, ['ios']), /has no ios\/ or android\/ project/);
});

test('apply ignores a retired astryx.stage block and says once to delete it', async () => {
  const root = bareApp({...OPTIONS, stage: {source: 'package'}});
  const io = captureIo({cwd: () => root});
  assert.equal(await apply.run([], io), 0);
  assert.match(io.err, /^apply: astryx\.stage is no longer read .*delete the "stage" block/m);
  assert.equal(parsePlist(read(root, 'ios/Bare/Info.plist')).NSCameraUsageDescription, 'Scan a document.');
});

test('apply is a verb of the command line: the contract, the dispatcher\'s routing, usage errors as exit 2 with the usage, --platform', async () => {
  assert.equal(apply.name, 'apply');
  assert.match(apply.usage, /^Usage: apply \[--check\] \[--platform ios\|android\] \[--app <dir>\]\n/);
  assert.match(apply.usage, /an app with astryx\.shell runs `shell`/);
  assert.ok(cli.verbNames().includes('apply'));
  assert.deepEqual(cli.VERB_ORDER.slice(0, 4), ['create', 'shell', 'run', 'apply']);
  const root = bareApp(OPTIONS, {ios: false});
  let io = captureIo();
  assert.equal(await cli.main(['apply', '--platform', 'android', '--app', root], io), EXIT.OK);
  assert.match(io.out, /apply: 2 written, 0 unchanged — android\/gradle\.properties, android\/app\/src\/main\/AndroidManifest\.xml/);
  io = captureIo();
  assert.equal(await cli.main(['apply', '--platform', 'web'], io), EXIT.USAGE);
  assert.match(io.err, /apply: --platform web: ios or android/);
  assert.match(io.err, /Usage: apply/);
  assert.throws(() => apply.parse(['--profile', 'dev'], '/'), UsageError);
  // A manifest/project error is the verb's exit 1 under the dispatcher (a bare message, prefixed by the dispatcher)...
  const plain = bareApp(undefined);
  fs.writeFileSync(path.join(plain, 'package.json'), JSON.stringify({name: 'plain'}));
  io = captureIo();
  assert.equal(await cli.main(['apply', '--app', plain], io), EXIT.FAILURE);
  assert.match(io.err, /apply: .*has no "astryx" block/);
  // ...and exit 2 through the older entry point, as `shell`'s.
  io = captureIo();
  assert.equal(await apply.main(['apply', '--app', plain], io), 2);
  assert.match(io.err, /apply: .*has no "astryx" block/);
  io = captureIo();
  assert.equal(await apply.main(['--help'], io), EXIT.OK);
  assert.match(io.out, /^Usage: apply/);
});
