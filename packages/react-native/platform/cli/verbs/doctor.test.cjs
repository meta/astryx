// Copyright (c) Meta Platforms, Inc. and affiliates.

// The doctor verb (platform/cli/verbs/doctor.js) against a fake machine: every item's ok, fail and skip paths, the
// exit code, --json, and the usage errors. Run: node --test platform/cli/verbs/doctor.test.cjs.
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {test} = require('node:test');

const doctor = require('./doctor');
const shell = require('../../shell/index');
const {captureIo, EXIT} = require('../io');
const cli = require('../index');

const PACKAGE = require('../../../package.json');

const MANIFEST = {
  capabilities: ['camera'],
  permissions: {camera: 'Take a photo to save as a private artifact.'},
  shell: {
    name: 'DoctorFixture',
    displayName: 'Doctor Fixture',
    version: '1.0',
    build: 1,
    ios: {bundleIdentifier: 'org.astryx.fixture.doctor', icon: 'AppIcon'},
    android: {applicationId: 'org.astryx.fixture.doctor'},
  },
};

/** A temporary app with a valid manifest, an icon set, a launcher icon, a committed lock and the two required peers installed. */
function app({manifest = MANIFEST, peers = {react: '19.3.0', 'react-native': '0.88.0'}, lock = true, toolchain = true} = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-doctor-'));
  fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify({name: 'fixture', private: true, ...(manifest ? {astryx: manifest} : {})}, null, 2));
  fs.mkdirSync(path.join(root, 'shell/ios/AppIcon.appiconset'), {recursive: true});
  fs.writeFileSync(path.join(root, 'shell/ios/AppIcon.appiconset/Contents.json'), '{"images":[],"info":{"author":"xcode","version":1}}');
  fs.writeFileSync(path.join(root, 'shell/ios/AppIcon.appiconset/AppIcon-1024.png'), 'png');
  fs.mkdirSync(path.join(root, 'shell/android/res/mipmap-xxxhdpi'), {recursive: true});
  fs.writeFileSync(path.join(root, 'shell/android/res/mipmap-xxxhdpi/ic_launcher.png'), 'png');
  if (lock) fs.writeFileSync(path.join(root, 'shell/ios/Podfile.lock'), 'PODS:\n  - AstryxPlatform (0.1.0)\n');
  const installed = {...peers, ...(toolchain ? {'@react-native-community/cli': '20.2.0', '@react-native/babel-preset': '0.88.0'} : {})};
  for (const [name, version] of Object.entries(installed)) {
    fs.mkdirSync(path.join(root, 'node_modules', name), {recursive: true});
    fs.writeFileSync(path.join(root, 'node_modules', name, 'package.json'), JSON.stringify({name, version}));
  }
  // The library's plural-rules data dependency, as npm installs it beside the app: the shell's pre-entry imports it.
  const data = path.join(root, 'node_modules/@formatjs/intl-pluralrules');
  fs.mkdirSync(path.join(data, 'locale-data'), {recursive: true});
  fs.writeFileSync(path.join(data, 'package.json'), JSON.stringify({name: '@formatjs/intl-pluralrules', version: PACKAGE.dependencies['@formatjs/intl-pluralrules']}));
  fs.writeFileSync(path.join(data, 'locale-data/en.js'), '// data\n');
  if (toolchain) {
    fs.writeFileSync(path.join(root, 'metro.config.js'), 'module.exports = {};\n');
    fs.writeFileSync(path.join(root, 'babel.config.js'), "module.exports = {presets: ['module:@react-native/babel-preset'], plugins: ['@astryxdesign/react-native/babel']};\n");
  }
  return root;
}

/** A machine where every tool answers: macOS, Xcode, CocoaPods, JDK 17 at JAVA_HOME, an SDK folder, a free port. */
function machine(root, overrides = {}) {
  const sdk = path.join(root, 'sdk');
  for (const part of ['platform-tools', 'platforms', 'build-tools']) fs.mkdirSync(path.join(sdk, part), {recursive: true});
  const jdk = path.join(root, 'jdk');
  fs.mkdirSync(path.join(jdk, 'bin'), {recursive: true});
  fs.writeFileSync(path.join(jdk, 'bin', 'java'), '');
  const tools = {
    npm: {stdout: '11.0.0\n'},
    yarn: {status: 1},
    xcodebuild: {stdout: 'Xcode 26.1\nBuild version 17B100\n'},
    pod: {stdout: '1.16.2\n'},
    [path.join(jdk, 'bin', 'java')]: {stderr: 'openjdk version "17.0.12" 2024-07-16\n'},
    ...(overrides.tools ?? {}),
  };
  const spawnSync = (command, args) => {
    const tool = tools[command];
    if (!tool) return {status: 1, error: Object.assign(new Error(`spawnSync ${command} ENOENT`), {code: 'ENOENT'}), stdout: '', stderr: ''};
    if (typeof tool === 'function') return tool(args);
    return {status: tool.status ?? 0, stdout: tool.stdout ?? '', stderr: tool.stderr ?? ''};
  };
  return captureIo({
    cwd: root,
    platform: 'darwin',
    nodeVersion: 'v22.13.0',
    env: {JAVA_HOME: jdk, ANDROID_HOME: sdk, ...(overrides.env ?? {})},
    spawnSync,
    portFree: async () => true,
    ...Object.fromEntries(Object.entries(overrides).filter(([key]) => !['tools', 'env'].includes(key))),
  });
}

const byId = report => Object.fromEntries(report.checks.map(check => [check.id, check]));

test('a ready app on a complete machine: every item ok, exit 0', async () => {
  const root = app();
  await shell.write(root);
  const io = machine(root);
  assert.equal(await doctor.run([], io), 0, io.out);
  const lines = io.out.trimEnd().split('\n');
  assert.equal(lines.at(-1), 'doctor: ready');
  assert.match(io.out, /^ok {4}Node: 22\.13\.0 \(>=22\.13\.0\)\n/);
  assert.match(io.out, /ok {4}npm, pnpm or yarn: npm 11\.0\.0; the app uses npm\b/);
  assert.match(io.out, /ok {4}Peer dependencies: react 19\.3\.0, react-native 0\.88\.0 \(optional ones not installed: /);
  assert.match(io.out, /ok {4}React Native CLI: @react-native-community\/cli 20\.2\.0\n/);
  assert.match(io.out, /ok {4}metro\.config\.js: present\n/);
  assert.match(io.out, /ok {4}Babel preset: @react-native\/babel-preset 0\.88\.0, named in babel\.config\.js\n/);
  assert.match(io.out, /ok {4}Import rewrite: @astryxdesign\/react-native\/babel in babel\.config\.js\n/);
  assert.match(io.out, /ok {4}astryx\.shell manifest: DoctorFixture \(package\.json\)\n/);
  assert.match(io.out, /ok {4}Generated ios\/ and android\/: match package\.json\n/);
  assert.match(io.out, /ok {4}Committed Podfile lock: shell\/ios\/Podfile\.lock\n/);
  assert.match(io.out, /ok {4}iOS: Xcode and CocoaPods: Xcode 26\.1, CocoaPods 1\.16\.2\n/);
  assert.match(io.out, /ok {4}Android: JDK 17: 17\.0\.12 \(JAVA_HOME=/);
  assert.match(io.out, /ok {4}Android: SDK: .*sdk \(platform-tools, platforms, build-tools\)\n/);
  assert.match(io.out, /ok {4}Metro port 8081: free\n/);
  assert.equal(io.err, '');
});

test('--json: the report as data, the same items', async () => {
  const root = app();
  await shell.write(root);
  const io = machine(root);
  assert.equal(await doctor.run(['--json'], io), 0);
  const report = JSON.parse(io.out);
  assert.equal(report.version, PACKAGE.version);
  assert.equal(report.app, root);
  assert.equal(report.ok, true);
  const ids = report.checks.map(check => check.id);
  const optional = ['apply', 'meta-data-names']; // present only when the apply verb ships / the meta-data rename has
  assert.deepEqual(ids.filter(id => !optional.includes(id)), ['node', 'package-manager', 'peers', 'rn-cli', 'metro-config', 'babel-preset', 'import-rewrite', 'manifest', 'capability-use', 'shells', 'seed-lock', 'ios-tools', 'jdk', 'android-sdk', 'android-webview', 'metro-port']);
  for (const check of report.checks) {
    assert.ok(['ok', 'fail', 'warn', 'skip', 'info'].includes(check.status), check.id);
    assert.equal(typeof check.label, 'string');
    assert.equal(typeof check.detail, 'string');
    if (check.status !== 'ok' && check.status !== 'skip') assert.equal(typeof check.fix, 'string', `${check.id} carries a fix`);
  }
});

test('Node below engines, no package manager, a busy Metro port: each fails with its fix, exit 1', async () => {
  const root = app();
  await shell.write(root);
  const io = machine(root, {nodeVersion: 'v20.19.0', tools: {npm: {status: 1}}, portFree: async port => port !== 8081});
  assert.equal(await doctor.run([], io), 1);
  const report = byId(await doctor.diagnose(io));
  assert.equal(report.node.status, 'fail');
  assert.match(report.node.detail, /20\.19\.0 is outside >=22\.13\.0/);
  assert.match(report.node.fix, /install Node >=22\.13\.0/);
  assert.equal(report['package-manager'].status, 'fail');
  assert.equal(report['metro-port'].status, 'fail');
  assert.match(report['metro-port'].fix, /RCT_METRO_PORT=<n>/);
  assert.match(io.out, /FAIL {2}Node: 20\.19\.0 is outside >=22\.13\.0\n {6}→ install Node/);
  assert.match(io.out, /\ndoctor: 3 items to fix\n$/);
});

test('--port and RCT_METRO_PORT pick the port tested', async () => {
  const root = app();
  await shell.write(root);
  const asked = [];
  const io = machine(root, {env: {RCT_METRO_PORT: '8090'}, portFree: async port => (asked.push(port), true)});
  await doctor.run([], io);
  assert.deepEqual(asked, [8090]);
  assert.match(io.out, /Metro port 8090: free/);
  await doctor.run(['--port', '9000'], io);
  assert.deepEqual(asked, [8090, 9000]);
});

test('peer dependencies: a missing required peer and a version outside its range, with the install line', async () => {
  const root = app({peers: {react: '18.3.1'}});
  await shell.write(root);
  const report = byId(await doctor.diagnose(machine(root)));
  assert.equal(report.peers.status, 'fail');
  assert.equal(report.peers.detail, 'react-native is not installed; react 18.3.1 is outside >=19.0.0');
  assert.equal(report.peers.fix, 'npm install react-native@">=0.88.0 <0.89.0" react@">=19.0.0" in the app');
});

test('every install line names the app\'s own package manager (its lockfile or packageManager field), never npm on a pnpm app', async () => {
  for (const [marker, name, add, addDev] of [
    ['pnpm-lock.yaml', 'pnpm', 'pnpm add', 'pnpm add -D'],
    ['yarn.lock', 'yarn', 'yarn add', 'yarn add -D'],
    ['package-lock.json', 'npm', 'npm install', 'npm install -D'],
  ]) {
    const root = app({peers: {react: '18.3.1'}, toolchain: false});
    fs.writeFileSync(path.join(root, marker), '');
    await shell.write(root);
    const io = machine(root, {tools: {[name]: {stdout: '11.10.0\n'}}});
    const report = byId(await doctor.diagnose(io, {versions: {'@react-native-community/cli': '20.2.0'}}));
    assert.equal(report.peers.fix, `${add} react-native@">=0.88.0 <0.89.0" react@">=19.0.0" in the app`, marker);
    assert.equal(report['rn-cli'].fix, `${addDev} @react-native-community/cli@"20.2.0" in the app`, marker);
    assert.match(report['package-manager'].detail, new RegExp(`the app uses ${name} \\(${marker.replace('.', '\\.')}\\)`), marker);
  }
  // An app folder whose path has a space names its lockfile whole.
  const inner = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx doctor space-'));
  fs.cpSync(app(), inner, {recursive: true});
  fs.writeFileSync(path.join(inner, 'pnpm-lock.yaml'), '');
  await shell.write(inner);
  assert.match(byId(await doctor.diagnose(machine(inner, {tools: {pnpm: {stdout: '11.10.0\n'}}})))['package-manager'].detail, /the app uses pnpm \(pnpm-lock\.yaml\)$/);
  // The packageManager field decides too; the manager it names missing from PATH is a warning with the fix.
  const fielded = app();
  fs.writeFileSync(path.join(fielded, 'package.json'), JSON.stringify({...JSON.parse(fs.readFileSync(path.join(fielded, 'package.json'), 'utf8')), packageManager: 'pnpm@11.10.0'}));
  await shell.write(fielded);
  const missing = byId(await doctor.diagnose(machine(fielded)))['package-manager'];
  assert.equal(missing.status, 'warn');
  assert.match(missing.detail, /the app uses pnpm \(package\.json packageManager\), which is not on PATH/);
  assert.match(missing.fix, /^install pnpm/);
});

test('an optional peer installed outside its range fails; installed inside it is listed', async () => {
  const root = app({peers: {react: '19.3.0', 'react-native': '0.88.0', 'react-native-safe-area-context': '3.0.0'}});
  await shell.write(root);
  const report = byId(await doctor.diagnose(machine(root)));
  assert.equal(report.peers.status, 'fail');
  // The range is the package's own (platform/peer-ranges); the test reads it rather than pinning it.
  const safeAreaRange = require('../../../package.json').peerDependencies['react-native-safe-area-context'];
  assert.ok(report.peers.detail.includes(`react-native-safe-area-context 3.0.0 is outside ${safeAreaRange}`), report.peers.detail);
  fs.writeFileSync(path.join(root, 'node_modules/react-native-safe-area-context/package.json'), JSON.stringify({name: 'react-native-safe-area-context', version: '5.6.2'}));
  const fixed = byId(await doctor.diagnose(machine(root)));
  assert.equal(fixed.peers.status, 'ok');
  assert.match(fixed.peers.detail, /react-native-safe-area-context 5\.6\.2/);
});

test('the manifest: a bad astryx.shell is the generator\'s own message; a missing one; no package.json at all', async () => {
  const bad = app({manifest: {...MANIFEST, shell: {...MANIFEST.shell, name: 'has space'}}});
  let report = byId(await doctor.diagnose(machine(bad)));
  assert.equal(report.manifest.status, 'fail');
  assert.match(report.manifest.detail, /name/);
  assert.match(report.manifest.fix, /platform\/shell\/manifest\.d\.ts/);
  assert.equal(report.shells.status, 'fail');
  assert.equal(report.shells.detail, 'not checked: the manifest did not read');

  const none = app({manifest: null});
  report = byId(await doctor.diagnose(machine(none)));
  assert.equal(report.manifest.status, 'fail');
  assert.match(report.manifest.detail, /has no astryx\.shell block/);

  const empty = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-doctor-empty-'));
  const io = machine(empty);
  io.cwd = () => path.join(empty, 'nowhere');
  fs.mkdirSync(path.join(empty, 'nowhere'));
  report = byId(await doctor.diagnose(io));
  assert.equal(report.manifest.status, 'fail');
  assert.match(report.manifest.detail, /no package\.json at or above/);
  assert.match(report.manifest.fix, /--app <dir>/);
  assert.equal(report.peers.status, 'fail');
  assert.equal(report['seed-lock'].status, 'fail');
  report = byId(await doctor.diagnose(io, {app: path.join(empty, 'missing')}));
  assert.equal(report.manifest.status, 'fail', '--app pointing at a folder with no package.json');
});

test('generated shells: not generated → run shell; one platform generated is ok with a pointer; a hand edit is drift', async () => {
  const root = app();
  let report = byId(await doctor.diagnose(machine(root)));
  assert.equal(report.shells.status, 'fail');
  assert.equal(report.shells.detail, 'not generated yet');
  assert.equal(report.shells.fix, 'run `astryx-react-native shell`');

  await shell.write(root, {platforms: ['ios']});
  report = byId(await doctor.diagnose(machine(root)));
  assert.equal(report.shells.status, 'ok', report.shells.detail);
  assert.match(report.shells.detail, /android\/ not generated: run `astryx-react-native shell --platform android`/);

  await shell.write(root);
  fs.writeFileSync(path.join(root, 'ios/Podfile'), 'edited');
  report = byId(await doctor.diagnose(machine(root)));
  assert.equal(report.shells.status, 'fail');
  assert.match(report.shells.detail, /1 file differ \(ios\/Podfile\)/);
  assert.match(report.shells.fix, /run `astryx-react-native shell` to regenerate/);

  await shell.write(root);
  fs.writeFileSync(path.join(root, 'ios/Podfile.lock'), 'PODS:\n  - AstryxPlatform (0.2.0)\n');
  report = byId(await doctor.diagnose(machine(root)));
  assert.equal(report.shells.status, 'fail');
  assert.match(report.shells.detail, /ios\/Podfile\.lock differs from the committed lock/);
  assert.match(report.shells.fix, /shell --save-lock/);
});

test('the committed lock: absent before any pod install is a pointer (warn); absent once ios/Podfile.lock exists fails', async () => {
  const root = app({lock: false});
  let report = byId(await doctor.diagnose(machine(root)));
  assert.equal(report['seed-lock'].status, 'warn');
  assert.match(report['seed-lock'].detail, /shell\/ios\/Podfile\.lock is absent \(no pod install yet\)/);
  assert.equal(report['seed-lock'].fix, 'run pod install in ios/, then `astryx-react-native shell --save-lock`');
  fs.mkdirSync(path.join(root, 'ios'), {recursive: true});
  fs.writeFileSync(path.join(root, 'ios/Podfile.lock'), 'PODS:\n');
  report = byId(await doctor.diagnose(machine(root)));
  assert.equal(report['seed-lock'].status, 'fail');
  assert.match(report['seed-lock'].detail, /a fresh clone resolves pods anew/);
  assert.equal(report['seed-lock'].fix, 'run `astryx-react-native shell --save-lock` to commit ios/Podfile.lock');
});

test('--platform scopes the toolchain items; without it a wholly absent toolchain is a warning, a partial one fails', async () => {
  const root = app();
  await shell.write(root);
  // A Mac set up for iOS only: no JDK, no SDK → warnings, exit 0.
  let io = machine(root, {env: {JAVA_HOME: undefined, ANDROID_HOME: undefined}});
  let report = await doctor.diagnose(io);
  assert.equal(report.ok, true);
  assert.equal(byId(report).jdk.status, 'warn');
  assert.match(byId(report).jdk.detail, /^not set up for Android \(java is not on PATH and JAVA_HOME is unset\)/);
  assert.match(byId(report).jdk.fix, /--platform ios to scope this check$/);
  assert.equal(byId(report)['android-sdk'].status, 'warn');
  // A JDK but no SDK is a half-finished setup: it fails.
  io = machine(root, {env: {ANDROID_HOME: undefined}});
  report = byId(await doctor.diagnose(io));
  assert.equal(report.jdk.status, 'ok');
  assert.equal(report['android-sdk'].status, 'fail');
  // --platform ios: the Android items are skipped whatever the machine has; --platform android skips iOS.
  report = byId(await doctor.diagnose(machine(root, {env: {ANDROID_HOME: undefined}}), {platform: 'ios'}));
  assert.equal(report.jdk.status, 'skip');
  assert.equal(report.jdk.detail, 'outside --platform ios');
  assert.equal(report['android-sdk'].status, 'skip');
  assert.equal(report['ios-tools'].status, 'ok');
  report = byId(await doctor.diagnose(machine(root, {tools: {xcodebuild: undefined, pod: undefined}}), {platform: 'android'}));
  assert.equal(report['ios-tools'].status, 'skip');
  assert.equal(report['ios-tools'].detail, 'outside --platform android');
  assert.equal(report.jdk.status, 'ok');
  // Under --platform android a missing Android tool is a failure even when both are missing.
  report = byId(await doctor.diagnose(machine(root, {env: {JAVA_HOME: undefined, ANDROID_HOME: undefined}}), {platform: 'android'}));
  assert.equal(report.jdk.status, 'fail');
  assert.equal(report['android-sdk'].status, 'fail');
  // The flag through the dispatcher, and its usage error.
  io = machine(root, {env: {JAVA_HOME: undefined, ANDROID_HOME: undefined}});
  assert.equal(await cli.main(['doctor', '--platform', 'ios'], io), 0, io.out);
  assert.match(io.out, /skip {2}Android: JDK 17: outside --platform ios\n/);
  io = captureIo();
  assert.equal(await cli.main(['doctor', '--platform', 'web'], io), EXIT.USAGE);
  assert.match(io.err, /^doctor: --platform web: ios or android/);
});

test('iOS tools: skipped off macOS; Xcode or CocoaPods missing names the one and its install', async () => {
  const root = app();
  let report = byId(await doctor.diagnose(machine(root, {platform: 'linux'})));
  assert.equal(report['ios-tools'].status, 'skip');
  assert.equal(report['ios-tools'].detail, 'not on this OS');
  assert.equal(report['ios-tools'].fix, undefined);

  report = byId(await doctor.diagnose(machine(root, {tools: {pod: {status: 127}}})));
  assert.equal(report['ios-tools'].status, 'fail');
  assert.equal(report['ios-tools'].detail, 'CocoaPods (pod) not found');
  assert.match(report['ios-tools'].fix, /gem install cocoapods/);

  // Neither tool, no scope: a Mac set up for Android only — a warning that names both installs and the scope flag.
  report = byId(await doctor.diagnose(machine(root, {tools: {xcodebuild: undefined, pod: undefined}})));
  assert.equal(report['ios-tools'].status, 'warn');
  assert.equal(report['ios-tools'].detail, 'not set up for iOS (neither found)');
  assert.match(report['ios-tools'].fix, /xcode-select/);
  assert.match(report['ios-tools'].fix, /cocoapods/);
  assert.match(report['ios-tools'].fix, /--platform android to scope this check$/);
  report = byId(await doctor.diagnose(machine(root, {tools: {xcodebuild: undefined, pod: undefined}}), {platform: 'ios'}));
  assert.equal(report['ios-tools'].status, 'fail');
  assert.equal(report['ios-tools'].detail, 'Xcode (xcodebuild) and CocoaPods (pod) not found');
});

test('JDK: JAVA_HOME without bin/java, a JDK below 17, java on PATH, the macOS selector, nothing at all', async () => {
  const root = app();
  const io = machine(root);
  const jdk = io.env.JAVA_HOME;
  let report = byId(await doctor.diagnose(machine(root, {env: {JAVA_HOME: path.join(root, 'not-a-jdk')}})));
  assert.equal(report.jdk.status, 'fail');
  assert.match(report.jdk.detail, /has no bin\/java/);

  report = byId(await doctor.diagnose(machine(root, {tools: {[path.join(jdk, 'bin', 'java')]: {stderr: 'openjdk version "11.0.2" 2019-01-15\n'}}})));
  assert.equal(report.jdk.status, 'fail');
  assert.match(report.jdk.detail, /11\.0\.2 .* is below 17/);
  assert.match(report.jdk.fix, /JDK 17/);

  report = byId(await doctor.diagnose(machine(root, {platform: 'linux', env: {JAVA_HOME: undefined}, tools: {java: {stderr: 'openjdk version "21.0.4" 2024-07-16\n'}}})));
  assert.equal(report.jdk.status, 'ok');
  assert.equal(report.jdk.detail, '21.0.4 (java on PATH)');

  report = byId(await doctor.diagnose(machine(root, {env: {JAVA_HOME: undefined}, tools: {'/usr/libexec/java_home': {stdout: `${jdk}\n`}}})));
  assert.equal(report.jdk.status, 'ok', report.jdk.detail);
  assert.match(report.jdk.detail, /17\.0\.12 \(\/usr\/libexec\/java_home → /);

  report = byId(await doctor.diagnose(machine(root, {platform: 'linux', env: {JAVA_HOME: undefined}})));
  assert.equal(report.jdk.status, 'fail');
  assert.equal(report.jdk.detail, 'java is not on PATH and JAVA_HOME is unset');
});

test('Android SDK: unset, a missing folder, a folder without the SDK parts, ANDROID_SDK_ROOT as the fallback', async () => {
  const root = app();
  let report = byId(await doctor.diagnose(machine(root, {env: {ANDROID_HOME: undefined}})));
  assert.equal(report['android-sdk'].status, 'fail');
  assert.match(report['android-sdk'].detail, /ANDROID_HOME \(or ANDROID_SDK_ROOT\) is unset/);
  assert.match(report['android-sdk'].fix, /export ANDROID_HOME=/);

  report = byId(await doctor.diagnose(machine(root, {env: {ANDROID_HOME: path.join(root, 'gone')}})));
  assert.match(report['android-sdk'].detail, /does not exist/);

  fs.mkdirSync(path.join(root, 'bare'));
  report = byId(await doctor.diagnose(machine(root, {env: {ANDROID_HOME: path.join(root, 'bare')}})));
  assert.match(report['android-sdk'].detail, /holds no SDK folders/);
  assert.match(report['android-sdk'].fix, /SDK Manager/);

  const io = machine(root);
  const sdk = io.env.ANDROID_HOME;
  report = byId(await doctor.diagnose(machine(root, {env: {ANDROID_HOME: undefined, ANDROID_SDK_ROOT: sdk}})));
  assert.equal(report['android-sdk'].status, 'ok');
});

test('usage: an unknown flag, a flag without its value, a bad port → exit 2 with the verb\'s usage, through the dispatcher', async () => {
  for (const argv of [['doctor', '--bogus'], ['doctor', '--app'], ['doctor', '--port', 'eighty']]) {
    const io = captureIo();
    assert.equal(await cli.main(argv, io), EXIT.USAGE, argv.join(' '));
    assert.match(io.err, /^doctor: .*\n\nUsage: doctor \[--app <dir>\]/);
    assert.equal(io.out, '');
  }
  const io = captureIo();
  assert.equal(await cli.main(['doctor', '--help'], io), EXIT.OK);
  assert.equal(io.out, doctor.usage);
});

test('the exit code through the dispatcher is 1 on a failing item, 0 when ready', async () => {
  const root = app();
  await shell.write(root);
  let io = machine(root);
  assert.equal(await cli.main(['doctor'], io), 0, io.out);
  io = machine(root, {platform: 'linux', env: {JAVA_HOME: undefined}});
  assert.equal(await cli.main(['doctor'], io), 1);
  assert.match(io.out, /skip {2}iOS: Xcode and CocoaPods: not on this OS\n/);
  assert.match(io.out, /FAIL {2}Android: JDK 17/);
});

test('the toolchain create writes: the React Native CLI, metro.config.js and the Babel preset named in babel.config.js, at the pinned versions', async () => {
  const bare = app({toolchain: false});
  let report = byId(await doctor.diagnose(machine(bare), {versions: null}));
  assert.equal(report['rn-cli'].status, 'fail');
  assert.equal(report['rn-cli'].detail, '@react-native-community/cli is not installed');
  assert.match(report['rn-cli'].fix, /^npm install -D @react-native-community\/cli in the app/);
  assert.equal(report['metro-config'].status, 'fail');
  assert.match(report['metro-config'].fix, /getDefaultConfig/);
  assert.equal(report['babel-preset'].status, 'fail');
  assert.equal(report['babel-preset'].detail, '@react-native/babel-preset is not installed');

  // Pinned versions from the create verb: the install line names them; a version off the pin fails.
  const versions = {'@react-native-community/cli': '20.2.0', '@react-native/babel-preset': '0.88.0'};
  report = byId(await doctor.diagnose(machine(bare), {versions}));
  assert.equal(report['rn-cli'].fix, 'npm install -D @react-native-community/cli@"20.2.0" in the app');
  const full = app();
  fs.writeFileSync(path.join(full, 'node_modules/@react-native-community/cli/package.json'), JSON.stringify({name: '@react-native-community/cli', version: '19.0.0'}));
  report = byId(await doctor.diagnose(machine(full), {versions}));
  assert.equal(report['rn-cli'].status, 'fail');
  assert.equal(report['rn-cli'].detail, '@react-native-community/cli 19.0.0 is not the template\'s 20.2.0');
  assert.equal(report['babel-preset'].status, 'ok');

  // The preset installed but babel.config.js absent, then present without naming it.
  const preset = app();
  fs.unlinkSync(path.join(preset, 'babel.config.js'));
  report = byId(await doctor.diagnose(machine(preset), {versions: null}));
  assert.equal(report['babel-preset'].status, 'fail');
  assert.match(report['babel-preset'].detail, /babel\.config\.js is absent/);
  fs.writeFileSync(path.join(preset, 'babel.config.js'), 'module.exports = {presets: []};\n');
  report = byId(await doctor.diagnose(machine(preset), {versions: null}));
  assert.match(report['babel-preset'].detail, /does not name it/);
  assert.match(report['babel-preset'].fix, /module:@react-native\/babel-preset/);
});

test('the import rewrite: a warning with the size cost when babel.config.js lacks it, ok when it loads it, skipped without the file', async () => {
  const root = app();
  fs.writeFileSync(path.join(root, 'babel.config.js'), "module.exports = {presets: ['module:@react-native/babel-preset']};\n");
  let report = byId(await doctor.diagnose(machine(root), {versions: null}));
  assert.equal(report['import-rewrite'].status, 'warn');
  assert.match(report['import-rewrite'].detail, /does not load @astryxdesign\/react-native\/babel: every import from the package root bundles the whole catalog \(a one-button app bundles \d+\.\d MB of JavaScript instead of \d+\.\d MB\)/);
  assert.equal(report['import-rewrite'].fix, "add plugins: ['@astryxdesign/react-native/babel'] to babel.config.js");
  fs.writeFileSync(path.join(root, 'babel.config.js'), "module.exports = {presets: ['module:@react-native/babel-preset'], plugins: [require.resolve('@astryxdesign/react-native/babel')]};\n");
  report = byId(await doctor.diagnose(machine(root), {versions: null}));
  assert.equal(report['import-rewrite'].status, 'ok');
  fs.unlinkSync(path.join(root, 'babel.config.js'));
  report = byId(await doctor.diagnose(machine(root), {versions: null}));
  assert.equal(report['import-rewrite'].status, 'skip');
});

test('declarations applied to an app\'s own native projects: through the apply verb\'s checkApply when it ships', async () => {
  const own = app({manifest: {capabilities: ['camera'], permissions: {camera: 'Take a photo.'}}});
  fs.mkdirSync(path.join(own, 'ios'));
  fs.mkdirSync(path.join(own, 'android'));
  const calls = [];
  const apply = {checkApply: async (root, platforms) => (calls.push([root, platforms]), {clean: true, differing: [], notes: ['Podfile already carries the platform']})};
  let item = await doctor.checkApplied(own, false, apply);
  assert.equal(item.status, 'ok');
  assert.deepEqual(calls, [[own, ['ios', 'android']]]);
  assert.match(item.detail, /ios and android carry the declarations \(Podfile already carries the platform\)/);

  item = await doctor.checkApplied(own, false, {checkApply: async () => ({clean: false, differing: [{file: 'ios/App/Info.plist', state: 'differs'}, {file: 'android/app/src/main/AndroidManifest.xml', state: 'missing'}], notes: []})});
  assert.equal(item.status, 'fail');
  assert.equal(item.detail, '2 files (ios/App/Info.plist differs, android/app/src/main/AndroidManifest.xml missing)');
  assert.equal(item.fix, 'run `astryx-react-native apply` to write them');

  item = await doctor.checkApplied(own, false, {checkApply: async () => { throw new Error('no astryx block'); }});
  assert.equal(item.status, 'fail');
  assert.equal(item.detail, 'no astryx block');

  item = await doctor.checkApplied(own, true, apply);
  assert.equal(item.status, 'skip', 'a generated-shell app is not applied to');
  const none = app({manifest: {capabilities: []}});
  item = await doctor.checkApplied(none, false, apply);
  assert.equal(item.status, 'skip');
  assert.equal(item.detail, 'no ios/ or android/ folder');
  assert.equal(await doctor.checkApplied(own, false, null), null, 'absent until the apply verb ships');

  // Through diagnose: the item is in the list only with the module.
  const report = await doctor.diagnose(machine(own), {apply});
  assert.ok(report.checks.some(check => check.id === 'apply'));
  const without = await doctor.diagnose(machine(own), {apply: null});
  assert.ok(!without.checks.some(check => check.id === 'apply'));
});

test('old Android meta-data names: nothing until the package has renamed them; then a warning naming where they are', async () => {
  // The rename has not shipped while the generator's declared names still carry the old prefix.
  assert.equal(doctor.currentMetaDataPrefix(['org.astryx.exploration.platform.cleartextPolicy']), null);
  assert.equal(doctor.currentMetaDataPrefix(['org.astryx.platform.cleartextPolicy']), 'org.astryx.platform');
  const root = app();
  assert.equal(doctor.checkMetaDataNames(root, {prefix: null}), null);

  let item = doctor.checkMetaDataNames(root, {prefix: 'org.astryx.platform'});
  assert.equal(item.status, 'ok');
  // The app's own astryx block carries an old name.
  const stale = app({manifest: {...MANIFEST, shell: {...MANIFEST.shell, android: {...MANIFEST.shell.android, metaData: {'org.astryx.exploration.platform.fontScale': 'system'}}}}});
  item = doctor.checkMetaDataNames(stale, {prefix: 'org.astryx.platform'});
  assert.equal(item.status, 'warn');
  assert.equal(item.detail, 'package.json astryx block: org.astryx.exploration.platform.*');
  assert.match(item.fix, /rename to org\.astryx\.platform\.\* before 0\.2\.0/);
  // A hand-kept manifest in an app without astryx.shell.
  const own = app({manifest: {capabilities: ['camera'], permissions: {camera: 'Take a photo.'}}});
  fs.mkdirSync(path.join(own, 'android/app/src/main'), {recursive: true});
  fs.writeFileSync(path.join(own, 'android/app/src/main/AndroidManifest.xml'), '<manifest><application><meta-data android:name="org.astryx.exploration.auth.claimsOpenURL" android:value="true"/></application></manifest>');
  item = doctor.checkMetaDataNames(own, {prefix: 'org.astryx.platform'});
  assert.equal(item.status, 'warn');
  assert.equal(item.detail, 'android/app/src/main/AndroidManifest.xml: org.astryx.exploration.auth.*');
  // A generated manifest (astryx.shell present) is the generator's business, not the app's.
  fs.mkdirSync(path.join(stale, 'android/app/src/main'), {recursive: true});
  fs.writeFileSync(path.join(stale, 'android/app/src/main/AndroidManifest.xml'), '<manifest>org.astryx.exploration.platform.launchModule</manifest>');
  item = doctor.checkMetaDataNames(stale, {prefix: 'org.astryx.platform'});
  assert.equal(item.detail, 'package.json astryx block: org.astryx.exploration.platform.*');
  // Through diagnose, with the prefix injected.
  const report = byId(await doctor.diagnose(machine(stale), {metaDataPrefix: 'org.astryx.platform'}));
  assert.equal(report['meta-data-names'].status, 'warn');
});

test('--scope preview: the native build items are informational (never a failure); what Preview needs still checks', async () => {
  const root = app();
  // No JDK, no SDK, no Xcode: a machine that only previews.
  const io = machine(root, {env: {JAVA_HOME: undefined, ANDROID_HOME: undefined}, tools: {xcodebuild: undefined, pod: undefined}});
  const report = await doctor.diagnose(io, {scope: 'preview'});
  const items = byId(report);
  for (const id of ['jdk', 'android-sdk']) {
    assert.equal(items[id].status, 'info', id);
    assert.match(items[id].detail, /not needed for Astryx Preview/);
  }
  if (items['ios-tools'].status !== 'skip') assert.equal(items['ios-tools'].status, 'info');
  assert.equal(items.node.status, 'ok');
  assert.ok(report.checks.every(check => check.status !== 'fail' || !doctor.NATIVE_BUILD_ITEMS.has(check.id)));
  // The flag through the dispatcher, its mark, and its usage error.
  const run = machine(root, {env: {JAVA_HOME: undefined, ANDROID_HOME: undefined}});
  await cli.main(['doctor', '--scope', 'preview'], run);
  assert.match(run.out, /info {2}Android: JDK 17: .*not needed for Astryx Preview/);
  const bad = captureIo();
  assert.equal(await cli.main(['doctor', '--scope', 'native'], bad), EXIT.USAGE);
  assert.match(bad.err, /--scope native: preview/);
});

test('Android System WebView (Preview): without adb or a device an info line states what the host checks (multi-profile); one device → its provider version, FAIL at 83 or older (the stock API 30 image), ok otherwise; two devices → info; skipped outside --platform android', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-doctor-webview-'));
  const adb = path.join(root, 'sdk', 'platform-tools', 'adb');
  const withAdb = (devices, dumps = {}) => {
    fs.mkdirSync(path.dirname(adb), {recursive: true});
    fs.writeFileSync(adb, '');
    return machine(root, {tools: {[adb]: args => {
      if (args[0] === 'devices') return {status: 0, stdout: `List of devices attached\n${devices.map(serial => `${serial}\tdevice`).join('\n')}\n`};
      if (args[2] === 'shell' && args[3] === 'dumpsys' && args[4] === 'webviewupdate') return dumps.webviewupdate ? {status: 0, stdout: dumps.webviewupdate} : {status: 1, stdout: ''};
      if (args[2] === 'shell' && args[3] === 'dumpsys' && args[4] === 'package') return dumps[args[5]] ? {status: 0, stdout: dumps[args[5]]} : {status: 0, stdout: 'Package not found\n'};
      return {status: 1, stdout: ''};
    }}});
  };
  // No adb at all (the machine's PATH has none): an info line, never a failure.
  let item = doctor.checkAndroidWebView(machine(root, {env: {ANDROID_HOME: path.join(root, 'nowhere')}}));
  assert.equal(item.status, 'info');
  assert.match(item.detail, /^adb is not available\. Preview refuses to start when the WebView lacks multi-profile support/);
  assert.match(item.fix, /API 30 emulator image.s WebView 83 lacks multi-profile support, API 33 and later images have it/);
  // adb, no device.
  item = doctor.checkAndroidWebView(withAdb([]));
  assert.equal(item.status, 'info');
  assert.match(item.detail, /^no device or emulator connected\. Preview refuses to start when the WebView lacks multi-profile support/);
  // The stock API 30 image: WebView 83 → FAIL with the fix.
  item = doctor.checkAndroidWebView(withAdb(['emulator-5554'], {webviewupdate: 'Current WebView package (name, version): (com.google.android.webview, 83.0.4103.106)\n'}));
  assert.equal(item.status, 'fail');
  assert.match(item.detail, /emulator-5554: com\.google\.android\.webview 83\.0\.4103\.106 lacks multi-profile support, so Preview refuses to start/);
  assert.match(item.fix, /update Android System WebView from Play, or use a recent emulator image \(API 33 or later; tested: Preview starts on WebView 133\)/);
  // The API 36 image's WebView (measured: Preview starts on 133): ok at 133 or newer.
  item = doctor.checkAndroidWebView(withAdb(['emulator-5556'], {webviewupdate: 'Current WebView package (name, version): (com.google.android.webview, 139.0.7258.158)\n'}));
  assert.equal(item.status, 'ok');
  assert.match(item.detail, /emulator-5556: com\.google\.android\.webview 139\.0\.7258\.158 \(Preview tested to start on WebView 133\)/);
  // API 26 with Chrome 69 as the provider: FAIL, and no "API 30 image" clause (that is 83's).
  item = doctor.checkAndroidWebView(withAdb(['emulator-5564'], {webviewupdate: 'Current WebView package (name, version): (com.android.chrome, 69.0.3497.100)\n'}));
  assert.equal(item.status, 'fail');
  assert.match(item.detail, /emulator-5564: com\.android\.chrome 69\.0\.3497\.100 lacks multi-profile support, so Preview refuses to start$/);
  assert.match(item.fix, /tested: Preview starts on WebView 133/);
  // No webviewupdate service (an older Android): the package dump is the fallback.
  item = doctor.checkAndroidWebView(withAdb(['R58M1'], {'com.google.android.webview': 'Packages:\n  Package [com.google.android.webview]\n    versionName=120.0.6099.230\n'}));
  // Between 84 and 132 nothing is measured: unverified (info), with the tested bounds named.
  assert.equal(item.status, 'info');
  assert.match(item.detail, /R58M1: com\.google\.android\.webview 120\.0\.6099\.230 — unverified for Preview \(tested: starts on 133; 83 and older lack the feature\)/);
  // Two devices: info.
  item = doctor.checkAndroidWebView(withAdb(['a', 'b']));
  assert.equal(item.status, 'info');
  assert.match(item.detail, /2 devices connected/);
});

test('capabilities in use: a sheet imported without controls fails with the line to add; linked, it is ok; under --scope preview it is informational', async () => {
  const root = app({manifest: {...MANIFEST, capabilities: ['navigation']}});
  fs.writeFileSync(path.join(root, 'App.tsx'), "import {BottomSheet} from '@astryxdesign/react-native';\nexport default BottomSheet;\n");
  const failed = byId(await doctor.diagnose(machine(root)))['capability-use'];
  assert.equal(failed.status, 'fail');
  assert.equal(failed.label, 'Capabilities in use');
  assert.match(failed.detail, /BottomSheet \(App\.tsx:1\) needs the "controls" capability/);
  assert.match(failed.fix, /^add "controls" to package\.json astryx\.capabilities/);
  const io = machine(root);
  assert.equal(await doctor.run([], io), 1);
  assert.match(io.out, /FAIL {2}Capabilities in use: BottomSheet/);
  assert.equal(byId(await doctor.diagnose(machine(root), {scope: 'preview'}))['capability-use'].status, 'info');
  const linked = app({manifest: {...MANIFEST, capabilities: ['navigation', 'controls']}});
  fs.writeFileSync(path.join(linked, 'App.tsx'), "import {BottomSheet} from '@astryxdesign/react-native';\n");
  assert.equal(byId(await doctor.diagnose(machine(linked)))['capability-use'].status, 'ok');
});
