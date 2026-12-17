// Copyright (c) Meta Platforms, Inc. and affiliates.

// The plain-dependency smoke's own logic (packages/react-native-expo/scripts/plain-dependency-smoke.mjs): its arguments, the plainness
// guard, the screen read-backs and the summary a gate reads. No network, device or toolchain:
// `node --test scripts/plain-dependency-smoke.test.mjs` (in packages/react-native-expo; `npm test` runs it).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {test} from 'node:test';
import {
  PLAIN_LABELS,
  HERMES_BYTECODE_MAGIC,
  apkEngineProblems,
  engineProblems,
  logcatProblems,
  missingLabels,
  parseArgs,
  peerTargets,
  plainnessProblems,
  rawScreenColours,
  stepsFor,
  summaryText,
  wrapWords,
} from './plain-dependency-smoke.mjs';

function scratchApp(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'plain-smoke-test-'));
  for (const [file, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, file)), {recursive: true});
    fs.writeFileSync(path.join(dir, file), text);
  }
  return dir;
}

const PLAIN_PACKAGE = JSON.stringify({name: 'PlainRn', dependencies: {'react-native': '0.88.2', '@astryxdesign/react-native': 'file:x.tgz'}});
const STOCK_PODFILE = "require Pod::Executable.execute_command('node', ['-p', 'require.resolve(\"react-native/scripts/react_native_pods.rb\")'])\n# astryx_capabilities would go here\ntarget 'PlainRn' do\n  use_react_native!\nend\n";

test('arguments: flavour, platform and tarball; device flags only for their platform; --only names steps of the run', () => {
  const args = parseArgs(['--flavour', 'rn', '--platform', 'android', '--tarball', 'x.tgz', '--out', '/tmp/o', '--serial', 'emulator-5554', '--keep']);
  assert.deepEqual([args.flavour, args.platform, args.tarball, args.out, args.serial, args.keep, args.abi, args.adb], ['rn', 'android', 'x.tgz', '/tmp/o', 'emulator-5554', true, 'arm64-v8a', 'adb']);
  assert.equal(parseArgs(['--flavour=expo', '--platform=ios', '--app', '/tmp/app', '--udid', 'ABC', '--wrap', 'queue run --']).udid, 'ABC');
  assert.equal(parseArgs(['--flavour', 'rn', '--platform', 'ios', '--tarball', 'x.tgz', '--wrap', 'queue run --']).wrap, 'queue run --');
  assert.deepEqual(wrapWords(' queue  run -- '), ['queue', 'run', '--']);
  assert.deepEqual(wrapWords(null), []);
  assert.match(parseArgs(['--flavour', 'rn', '--platform', 'ios', '--tarball', 'x.tgz']).out, /dist\/plain-dependency-smoke\/rn-ios$/);
  assert.deepEqual(parseArgs(['--flavour', 'rn', '--platform', 'ios', '--tarball', 'x.tgz', '--only', 'guard, build']).only, ['guard', 'build']);
  assert.throws(() => parseArgs(['--platform', 'ios', '--tarball', 'x.tgz']), /--flavour \(none\): rn or expo/);
  assert.throws(() => parseArgs(['--flavour', 'flutter', '--platform', 'ios', '--tarball', 'x.tgz']), /--flavour flutter/);
  assert.throws(() => parseArgs(['--flavour', 'rn', '--platform', 'web', '--tarball', 'x.tgz']), /--platform web: android or ios/);
  assert.throws(() => parseArgs(['--flavour', 'rn', '--platform', 'ios']), /--tarball <tgz> is needed/);
  assert.throws(() => parseArgs(['--flavour', 'rn', '--platform', 'ios', '--tarball']), /--tarball needs a value/);
  assert.throws(() => parseArgs(['--flavour', 'rn', '--platform', 'ios', '--tarball', 'x.tgz', '--serial', 's']), /--serial and --apk are for --platform android/);
  assert.throws(() => parseArgs(['--flavour', 'rn', '--platform', 'android', '--tarball', 'x.tgz', '--udid', 'u']), /--udid is for --platform ios/);
  assert.throws(() => parseArgs(['--flavour', 'rn', '--platform', 'android', '--tarball', 'x.tgz', '--only', 'prebuild']), /--only prebuild: steps of this run are/);
  assert.throws(() => parseArgs(['--flavour', 'expo', '--platform', 'ios', '--tarball', 'x.tgz', '--expo-sdk', 'latest']), /--expo-sdk latest/);
  assert.throws(() => parseArgs(['--flavour', 'rn', '--platform', 'ios', '--tarball', 'x.tgz', '--bogus']), /unknown argument --bogus/);
});

test('steps: the guard runs before any build; Expo prebuilds; each platform has its build and device steps', () => {
  assert.deepEqual(stepsFor('rn', 'android'), ['create', 'install', 'guard', 'tsc', 'bundle', 'assemble', 'engine', 'app-install', 'launch', 'labels', 'screenshot', 'logcat']);
  assert.deepEqual(stepsFor('expo', 'ios'), ['create', 'install', 'prebuild', 'guard', 'tsc', 'bundle', 'pods', 'build', 'engine', 'app-install', 'launch', 'labels', 'screenshot']);
});

test('peer targets: React Native from the library\'s peer range, the Expo SDK major from the Expo package\'s peer', () => {
  const {reactNative, expoSdk} = peerTargets();
  assert.match(reactNative, /^>=0\.\d+\.\d+ <0\.\d+\.\d+$/);
  assert.match(expoSdk, /^\d+$/);
});

test('plainness guard: a stock app passes; every Astryx mark is named', () => {
  const plain = scratchApp({'package.json': PLAIN_PACKAGE, 'ios/Podfile': STOCK_PODFILE, 'android/gradle.properties': 'newArchEnabled=true\n# astryxCapabilities=controls\n', 'app.json': JSON.stringify({expo: {name: 'PlainExpo', plugins: ['expo-font']}}), 'babel.config.js': "module.exports = {presets: ['module:@react-native/babel-preset']};\n"});
  assert.deepEqual(plainnessProblems(plain), []);

  const marked = scratchApp({
    'package.json': JSON.stringify({name: 'x', astryx: {capabilities: ['controls']}, dependencies: {'@astryxdesign/react-native': '0.0.1', '@astryxdesign/react-native-expo': '0.0.1'}}),
    'ios/Podfile': `${STOCK_PODFILE}require_relative '../node_modules/@astryxdesign/react-native/platform/scripts/podfile/astryx_platform'\nastryx_capabilities(%w[controls])\n`,
    'android/gradle.properties': 'astryxCapabilities=controls\n',
    'app.json': JSON.stringify({expo: {plugins: [['@astryxdesign/react-native-expo', {capabilities: ['controls']}]]}}),
    '.astryx/entry.js': '',
    'babel.config.js': "module.exports = {plugins: ['@astryxdesign/react-native/babel']};\n",
  });
  const problems = plainnessProblems(marked);
  for (const expected of [/ios\/Podfile calls the Astryx Podfile helper/, /astryxCapabilities/, /app\.json lists the Astryx plugin: @astryxdesign\/react-native-expo/, /\.astryx\/ folder/, /astryx block/, /depends on @astryxdesign\/react-native-expo/, /Babel plugin/]) {
    assert.ok(problems.some(problem => expected.test(problem)), `${expected} in ${JSON.stringify(problems)}`);
  }
  assert.equal(problems.length, 7);

  assert.deepEqual(plainnessProblems(scratchApp({'package.json': JSON.stringify({name: 'x', dependencies: {}})})), ['package.json does not depend on @astryxdesign/react-native']);
  assert.deepEqual(plainnessProblems(scratchApp({'package.json': PLAIN_PACKAGE, 'app.json': JSON.stringify({plugins: ['@astryxdesign/react-native-expo']})})), ['app.json lists the Astryx plugin: @astryxdesign/react-native-expo']);
});

test('labels: a UiAutomator dump or an idb read-back must hold every label of the screen', () => {
  const xml = `<hierarchy>${PLAIN_LABELS.map((label, index) => `<node index="${index}" text="${index === 2 ? '' : label}" content-desc="${index === 2 ? label : ''}" />`).join('')}</hierarchy>`;
  assert.deepEqual(missingLabels(xml), []);
  assert.deepEqual(missingLabels(xml.replace('Plain row 2', 'Row two')), ['Plain row 2']);
  assert.deepEqual(missingLabels('<node text="Plain switch, on" /><node text="Plain text" />', ['Plain switch', 'Plain text', 'Plain button']), ['Plain button']);
  assert.deepEqual(missingLabels('<node text="Plain button extra" />', ['Plain button']), []);
  assert.deepEqual(missingLabels('<node text="Not Plain button" />', ['Plain button']), ['Plain button']);
  const json = JSON.stringify(PLAIN_LABELS.map(label => ({AXLabel: label, type: 'Button', children: []})));
  assert.deepEqual(missingLabels(json), []);
  assert.deepEqual(missingLabels(JSON.stringify([{AXLabel: 'Plain text', children: [{AXValue: 'Plain field'}]}]), ['Plain text', 'Plain field', 'Plain list']), ['Plain list']);
});

test('logcat: a fatal exception, a JavaScript exception or a red box fails; ordinary lines pass', () => {
  assert.deepEqual(logcatProblems('I/ReactNativeJS( 123): Running "PlainRn"\nW/ActivityManager: slow\n'), []);
  assert.equal(logcatProblems('E/AndroidRuntime( 9): FATAL EXCEPTION: main\nE/AndroidRuntime( 9): com.facebook.react.common.JavascriptException: TypeError\n').length, 2);
  assert.equal(logcatProblems('E/ReactNativeJS( 9): Invariant Violation\n').length, 1);
});

test('screen: one flat colour is blank; a drawn screen has colours; 12- and 16-byte headers', () => {
  const raw = (width, height, header, paint) => {
    const buffer = Buffer.alloc(header + width * height * 4);
    buffer.writeUInt32LE(width, 0);
    buffer.writeUInt32LE(height, 4);
    buffer.writeUInt32LE(1, 8);
    for (let pixel = 0; pixel < width * height; pixel++) buffer.writeUInt32LE(paint(pixel), header + pixel * 4);
    return buffer;
  };
  assert.deepEqual(rawScreenColours(raw(10, 20, 16, () => 0xffffffff)), {width: 10, height: 20, colours: 1});
  assert.equal(rawScreenColours(raw(10, 20, 12, pixel => (pixel % 7) * 0x10101)).colours, 7);
  assert.equal(rawScreenColours(Buffer.alloc(4)).colours, 0);
  assert.equal(rawScreenColours(raw(10, 20, 16, () => 0).subarray(0, 100)).colours, 0, 'a truncated capture is not a screen');
});

test('engine: the Static Hermes on line and the tuned-engine line fail; off and stock lines pass', () => {
  assert.deepEqual(engineProblems('[astryx] Static Hermes: off (static_hermes: false); Release builds bundle as React Native does\n[astryx] Hermes: Release builds use React Native\'s stock engine\n'), []);
  assert.equal(engineProblems('[astryx] Static Hermes: on for Release builds (shermes 0.13)\n').length, 1);
  assert.equal(engineProblems('[astryx] Hermes: Release builds use the tuned -O3 + ThinLTO engine (Hermes 0.13)\n').length, 1);
});

test('summary: PASS, FAIL on any failure, INCOMPLETE when a step was skipped and none failed', () => {
  const meta = {tarball: '/x/astryxdesign-react-native-0.1.0.tgz', sha256: 'ab', flavour: 'rn', platform: 'android', versions: 'react-native 0.88.2', node: 'v22.13.0'};
  assert.equal(summaryText(meta, [{step: 'guard', status: 'PASS', detail: 'plain', seconds: 0.1}]), 'tarball: astryxdesign-react-native-0.1.0.tgz sha256 ab\nflavour: rn  platform: android\nversions: react-native 0.88.2\nnode: v22.13.0\nPASS guard plain (0.1s)\nresult: PASS\n');
  assert.match(summaryText(meta, [{step: 'guard', status: 'PASS', detail: 'plain'}, {step: 'labels', status: 'SKIP', detail: 'not run: no --serial named a device'}]), /\nresult: INCOMPLETE\n$/);
  assert.match(summaryText({...meta, tarball: null}, [{step: 'guard', status: 'FAIL', detail: 'not a plain app'}, {step: 'labels', status: 'SKIP', detail: 'x'}]), /^tarball: \(the app at --app\)[\s\S]*\nresult: FAIL\n$/);
});

test('Android engine: React Native\'s Hermes library for the ABI, no Astryx engine file, a Hermes bytecode bundle', () => {
  const bytecode = Buffer.concat([HERMES_BYTECODE_MAGIC, Buffer.from([0x60, 0, 0, 0])]);
  const names = ['AndroidManifest.xml', 'assets/index.android.bundle', 'lib/arm64-v8a/libhermesvm.so', 'lib/arm64-v8a/libreactnative.so'];
  assert.deepEqual(apkEngineProblems(names, 'arm64-v8a', bytecode), []);
  assert.deepEqual(apkEngineProblems(['lib/x86_64/libhermes.so'], 'x86_64', bytecode), []);
  assert.match(apkEngineProblems(names, 'x86_64', bytecode).join('\n'), /no React Native Hermes library \(lib\/x86_64\/libhermes\.so/);
  assert.match(apkEngineProblems([...names, 'assets/AstryxStaticHermes.json'], 'arm64-v8a', bytecode).join('\n'), /Astryx engine files in the APK: assets\/AstryxStaticHermes\.json/);
  assert.match(apkEngineProblems(names, 'arm64-v8a', Buffer.from('var __BUNDLE_START_TIME__')).join('\n'), /is not Hermes bytecode/);
  assert.match(apkEngineProblems(names, 'arm64-v8a', null).join('\n'), /is not Hermes bytecode/);
});
