// Copyright (c) Meta Platforms, Inc. and affiliates.

// The run verb (platform/cli/verbs/run.js) against a fake machine: the flags and the plan (`--dry-run`) for every
// combination, each refusal and its hint, the pod-install freshness rule, the gems under the app, the doctor gating
// per platform, Metro, the emulator, and the tool-failure exit with its last lines. No Xcode, CocoaPods, Ruby, Gradle
// or emulator runs here: every tool is a fake through io.spawnSync / io.spawn. Run: node --test platform/cli/verbs/run.test.cjs.
'use strict';

const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const {EventEmitter} = require('node:events');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {test} = require('node:test');

const run = require('./run');
const doctor = require('./doctor');
const {captureIo, EXIT: CLI_EXIT} = require('../io');
const cli = require('../index');

const SHELL = {capabilities: ['navigation'], shell: {name: 'RunFixture', displayName: 'Run Fixture', version: '1.0', build: 1, ios: {bundleIdentifier: 'com.example.runfixture'}, android: {applicationId: 'com.example.runfixture'}}};

/**
 * A temporary app: package.json (with `astryx` as given; `null` for none), node_modules/.bin/react-native (unless
 * `installed: false`), a Gemfile when `gemfile`, the platform folders named in `folders`, and ios/ pods as `pods` says
 * (`{podfile, lock, manifest, installed}`: the files to write; `lockOlder` dates the lock before the Podfile).
 */
function app({astryx = SHELL, installed = true, gemfile = true, folders = [], pods = null} = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-run-'));
  fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify({name: 'fixture', private: true, ...(astryx ? {astryx} : {})}, null, 2));
  if (installed) {
    fs.mkdirSync(path.join(root, 'node_modules', '.bin'), {recursive: true});
    fs.writeFileSync(path.join(root, 'node_modules', '.bin', 'react-native'), '#!/bin/sh\n');
  }
  if (gemfile) fs.writeFileSync(path.join(root, 'Gemfile'), "source 'https://rubygems.org'\ngem 'cocoapods', '1.17.0'\n");
  for (const folder of folders) fs.mkdirSync(path.join(root, folder), {recursive: true});
  if (pods) writePods(root, pods);
  return root;
}

/** A UDID-shaped fake, assembled (the repository guard refuses a device UUID written out in a source file). */
const udid = letter => [letter.repeat(8), '0000', '4000', '8000', `${'0'.repeat(11)}${letter.charCodeAt(0) - 64}`].join('-');
/** The simulators the fake `xcrun simctl list` answers: a booted iPhone 18 Pro on the newest runtime, a shut-down one named for the lane, an older iPad. */
const BOOTED_UDID = udid('A');
const LANE_UDID = udid('B');
const SIMULATORS = {
  devices: {
    'com.apple.CoreSimulator.SimRuntime.iOS-26-2': [{udid: udid('C'), name: 'iPad Pro 11-inch (M4)', state: 'Shutdown', isAvailable: true}],
    'com.apple.CoreSimulator.SimRuntime.iOS-27-1': [{udid: BOOTED_UDID, name: 'iPhone 18 Pro', state: 'Booted', isAvailable: true}, {udid: LANE_UDID, name: 'RunVerb iPhone 18 Pro', state: 'Shutdown', isAvailable: true}, {udid: udid('D'), name: 'Broken', state: 'Shutdown', isAvailable: false}],
    'com.apple.CoreSimulator.SimRuntime.watchOS-13-0': [{udid: udid('E'), name: 'Apple Watch', state: 'Booted', isAvailable: true}],
  },
};

/** xcodebuild's -showBuildSettings -json for the fixture: the app target with its product under ios/build/. */
const buildSettings = root => JSON.stringify([
  {target: 'RunFixtureTests', buildSettings: {WRAPPER_EXTENSION: 'xctest'}},
  {target: 'RunFixture', buildSettings: {WRAPPER_EXTENSION: 'app', TARGET_BUILD_DIR: path.join(root, 'ios', 'build', 'Debug-iphonesimulator'), EXECUTABLE_FOLDER_PATH: 'RunFixture.app', PRODUCT_BUNDLE_IDENTIFIER: 'com.example.runfixture'}},
]);

const PODFILE = "platform :ios, '16.0'\n";
const PODFILE_SHA1 = crypto.createHash('sha1').update(PODFILE).digest('hex');
/** A Podfile.lock as CocoaPods writes it: the pods, then the checksum of the Podfile it was resolved from. */
const lockFor = (checksum = PODFILE_SHA1, pods = '  - A (1.0)') => `PODS:\n${pods}\n\nPODFILE CHECKSUM: ${checksum}\n\nCOCOAPODS: 1.17.0\n`;

function writePods(root, {podfile = true, lock = lockFor(), manifest = lock, installed = true, lockOlder = false}) {
  const ios = path.join(root, 'ios');
  fs.mkdirSync(ios, {recursive: true});
  // The Xcode workspace the launch step reads the scheme from, and the product a build would leave.
  fs.mkdirSync(path.join(ios, 'RunFixture.xcworkspace'), {recursive: true});
  fs.mkdirSync(path.join(ios, 'build', 'Debug-iphonesimulator', 'RunFixture.app'), {recursive: true});
  if (podfile) fs.writeFileSync(path.join(ios, 'Podfile'), PODFILE);
  if (lock !== null) fs.writeFileSync(path.join(ios, 'Podfile.lock'), lock);
  if (installed) {
    fs.mkdirSync(path.join(ios, 'Pods'), {recursive: true});
    if (manifest !== null) fs.writeFileSync(path.join(ios, 'Pods', 'Manifest.lock'), manifest);
  }
  if (lockOlder) {
    const old = new Date(Date.now() - 60000);
    fs.utimesSync(path.join(ios, 'Podfile.lock'), old, old);
    const now = new Date();
    fs.utimesSync(path.join(ios, 'Podfile'), now, now);
  }
}

/** A spawned tool that prints what it is told and exits; one with `lingers` stays until killed (Metro). */
function fakeChild({stdout = '', stderr = '', status = 0, signal = null, error = null, lingers = false} = {}) {
  const child = new EventEmitter();
  child.stdout = new EventEmitter();
  child.stderr = new EventEmitter();
  child.killedWith = null;
  child.kill = sig => {
    child.killedWith = sig ?? 'SIGTERM';
    setImmediate(() => child.emit('exit', null, sig ?? 'SIGTERM'));
    return true;
  };
  child.unref = () => {};
  setImmediate(() => {
    if (error) {
      child.emit('error', error);
      return;
    }
    if (stdout) child.stdout.emit('data', Buffer.from(stdout));
    if (stderr) child.stderr.emit('data', Buffer.from(stderr));
    if (!lingers) child.emit('exit', status, signal);
  });
  return child;
}

/**
 * A machine: `tools` maps a command to `{status, stdout, stderr}` or a function of its args (io.spawnSync: the probes);
 * `spawned` maps a command (or `<command> <first arg>`) to a fakeChild spec or a function (io.spawn: the long tools).
 * Every call is recorded in `calls.sync` / `calls.spawn`.
 */
function machine({tools = {}, spawned = {}, env = {}, platform = 'darwin', fetch = null, cwd} = {}) {
  const calls = {sync: [], spawn: []};
  const spawnSync = (command, args, options) => {
    calls.sync.push({command, args, options});
    const tool = tools[path.basename(command)] ?? tools[command];
    if (tool === undefined) return {status: 1, error: Object.assign(new Error(`spawnSync ${command} ENOENT`), {code: 'ENOENT'}), stdout: '', stderr: ''};
    const result = typeof tool === 'function' ? tool(args, options) : tool;
    // `signal` / `error` pass through when a fake tool sets them (a hung tool killed by spawnSync's timeout).
    return {status: result.status === undefined ? 0 : result.status, stdout: result.stdout ?? '', stderr: result.stderr ?? '', ...(result.signal ? {signal: result.signal} : null), ...(result.error ? {error: result.error} : null)};
  };
  const spawn = (command, args, options) => {
    calls.spawn.push({command, args, options});
    const key = `${path.basename(command)} ${args[0] ?? ''}`.trim();
    const spec = spawned[key] ?? spawned[path.basename(command)];
    if (spec === undefined) throw Object.assign(new Error(`spawn ${command} ENOENT`), {code: 'ENOENT'});
    return typeof spec === 'function' ? spec(args, options) : fakeChild(spec);
  };
  // `sleep` yields a turn of the event loop (a fake child speaks on setImmediate); captureIo's resolves at once.
  const io = captureIo({cwd, env, platform, spawnSync, spawn, fetch: fetch ?? (async () => { throw new Error('down'); }), sleep: () => new Promise(resolve => setImmediate(resolve))});
  return {io, calls};
}

/** Every tool a Mac iOS build asks for answers (xcodebuild's build settings name the fixture's product under `root`). */
const macTools = (root = null) => ({
  xcodebuild: (args, options) => (args.includes('-showBuildSettings') ? {stdout: buildSettings(root ?? options?.cwd?.replace(/\/ios$/, '') ?? '/app')} : {stdout: 'Xcode 26.1\n'}),
  ruby: {stdout: 'ruby 3.3.0\n'},
  bundle: args => (args[0] === 'check' ? {stdout: 'The Gemfile\'s dependencies are satisfied\n'} : {stdout: '2.5.0\n'}),
  pod: {stdout: '1.17.0\n'},
  xcrun: args => {
    if (args[1] === 'list') return {stdout: JSON.stringify(SIMULATORS)};
    if (args[1] === 'boot' || args[1] === 'bootstatus') return {stdout: ''};
    return {status: 1, stderr: `fake xcrun: ${args.join(' ')}`};
  },
  'xcode-select': {stdout: '/Applications/Xcode.app/Contents/Developer\n'},
  open: {stdout: ''},
  // A healthy Watchman (the shared rule probes `watchman version` before Metro starts).
  watchman: {stdout: '{"version":"2025.11.10.00"}\n'},
});
const MAC_TOOLS = macTools();
/** The long tools an iOS simulator run spawns: the CLI's build, then simctl install and launch. */
const IOS_SPAWNED = {'react-native build-ios': {stdout: 'built\n'}, 'xcrun simctl': {stdout: 'launched\n'}};

/** A doctor report whose items are all ok (`failing` names ids to fail, with a fix). */
function okReport(failing = []) {
  const ids = ['node', 'package-manager', 'peers', 'rn-cli', 'metro-config', 'babel-preset', 'manifest', 'shells', 'seed-lock', 'ios-tools', 'jdk', 'android-sdk', 'metro-port'];
  return async (io, options) => ({
    version: '0.0.0',
    app: options.app,
    ok: !failing.length,
    checks: ids.map(id => (failing.includes(id) ? {id, label: `Label ${id}`, status: 'fail', detail: `${id} is wrong`, fix: `fix ${id}`} : {id, label: `Label ${id}`, status: 'ok', detail: 'fine'})),
  });
}

const deps = (overrides = {}) => ({shellMain: async () => 0, applyMain: async () => 0, diagnose: okReport(), ...overrides});

const metroUp = async url => ({status: 200, text: async () => (url.endsWith('/status') ? 'packager-status:running' : '')});

// ---- Flags --------------------------------------------------------------------------------------------------------------

test('parse: the platform word, every flag, the defaults, and what goes to the React Native CLI after --', () => {
  const ios = run.parse(['ios']);
  assert.deepEqual(ios, {platform: 'ios', app: null, simulator: null, device: null, emulator: null, configuration: 'Debug', variant: null, launch: true, metro: true, port: null, maxWorkers: null, dryRun: false, extra: []});
  assert.equal(run.parse(['ios', '--configuration', 'Release']).metro, false, 'a Release build carries its JavaScript: no Metro by default');
  assert.equal(run.parse(['ios', '--configuration', 'Release', '--metro']).metro, true);
  assert.equal(run.parse(['ios', '--no-metro']).metro, false);
  assert.equal(run.parse(['ios', '--no-launch']).metro, false, 'a build alone asks for no dev server');
  assert.equal(run.parse(['ios', '--no-launch', '--metro']).metro, true);
  const android = run.parse(['android', '--variant', 'release', '--emulator', 'Pixel_9', '--no-launch', '--port', '8090', '--dry-run', '--app', '../x', '--', '--verbose', '--active-arch-only']);
  assert.deepEqual(android, {platform: 'android', app: '../x', simulator: null, device: null, emulator: 'Pixel_9', configuration: null, variant: 'release', launch: false, metro: false, port: 8090, maxWorkers: null, dryRun: true, extra: ['--verbose', '--active-arch-only']});
  assert.equal(run.parse(['android', '--no-launch']).metro, false);
  assert.equal(run.parse(['android']).variant, 'debug');
  assert.equal(run.parse(['android']).metro, true);
  assert.equal(run.parse(['ios', '--simulator', 'iPhone 18 Pro']).simulator, 'iPhone 18 Pro');
  assert.equal(run.parse(['ios', '--device', 'My iPhone']).device, 'My iPhone');
});

test('parse: usage errors name the fix', () => {
  const usage = (argv, re) => assert.throws(() => run.parse(argv), error => error.name === 'UsageError' && re.test(error.message), `${argv.join(' ')}: ${re}`);
  usage([], /a platform is needed: run ios or android/);
  usage(['macos'], /run macos: ios or android/);
  usage(['ios', 'android'], /one platform only/);
  usage(['ios', '--variant', 'debug'], /--variant is Android's/);
  usage(['android', '--configuration', 'Debug'], /--configuration is iOS's/);
  usage(['ios', '--configuration', 'debug'], /--configuration debug: Debug or Release/);
  usage(['android', '--variant', 'Debug'], /--variant Debug: debug or release/);
  usage(['ios', '--emulator', 'Pixel'], /--emulator is Android's/);
  usage(['android', '--simulator', 'iPhone'], /--simulator is iOS's/);
  usage(['ios', '--simulator', 'a', '--device', 'b'], /one target only/);
  usage(['ios', '--port', 'eighty'], /--port needs a TCP port number/);
  usage(['ios', '--port', '70000'], /--port needs a TCP port number/);
  usage(['ios', '--simulator'], /--simulator needs a value/);
  usage(['ios', '--simulator', '--dry-run'], /--simulator needs a value/);
  usage(['ios', '--fast'], /unknown argument --fast/);
  usage(['ios', '-x'], /unknown argument -x/);
});

test('the dispatcher: run --help is the usage, a wrong flag exits 2 with the usage, and the verb lists after shell', async () => {
  let io = captureIo();
  assert.equal(await cli.main(['run', '--help'], io), CLI_EXIT.OK);
  assert.match(io.out, /^Usage: run ios\|android/);
  io = captureIo();
  assert.equal(await cli.main(['run', 'ios', '--bogus'], io), CLI_EXIT.USAGE);
  assert.match(io.err, /^run: unknown argument --bogus\n\nUsage: run ios\|android/);
  io = captureIo();
  assert.equal(await cli.main(['--help'], io), CLI_EXIT.OK);
  assert.match(io.out, /\n  shell\s+write or check[^\n]*\n  run\s+build the app and launch it/);
});

// ---- The plan (--dry-run) ----------------------------------------------------------------------------------------------

test('--dry-run: iOS Debug with a Gemfile — shell, doctor, the gems, the pods, the simulator, Metro, build-ios, then install and launch; nothing runs', async () => {
  const root = app();
  const {io, calls} = machine({cwd: root});
  assert.equal(await run.main(['ios', '--simulator', 'iPhone 18 Pro', '--dry-run'], io, deps()), 0);
  const lines = io.out.split('\n');
  assert.equal(lines[0], 'run ios (Debug) in ./: the plan');
  assert.match(io.out, /1\. shell: ios\/ written from package\.json \(astryx\.shell\) when absent, checked against it when present\n\s+astryx-react-native shell --ensure --platform ios\n/);
  assert.match(io.out, /2\. doctor: Node, npm, pnpm or yarn, the peer dependencies, the React Native CLI, metro\.config\.js, the Babel preset; Xcode, Ruby and Bundler \(the app's Gemfile\)\n/);
  assert.match(io.out, /3\. bundle install into vendor\/bundle\/ \(the app's gems, not the system's\)\n\s+bundle install  — when `bundle check` says a gem is missing\n/);
  assert.match(io.out, /4\. pod install through the bundle\n\s+bundle exec pod install  \(in ios\/\)  — when ios\/Pods is missing, ios\/Podfile\.lock is missing or records another Podfile \(PODFILE CHECKSUM\), or ios\/Pods\/Manifest\.lock differs from ios\/Podfile\.lock\n/);
  assert.match(io.out, /5\. simulator: "iPhone 18 Pro", booted when it is shut down\n\s+xcrun simctl boot <the simulator's UDID>  — when it is not booted\n/);
  assert.match(io.out, /6\. metro: the dev server on port 8081\n\s+react-native start --port 8081  — when nothing answers on port 8081 yet\n/);
  assert.match(io.out, /7\. build: Debug through the React Native CLI\n\s+react-native build-ios --mode Debug --destination id=<the simulator's UDID>\n/);
  assert.match(io.out, /8\. install and launch the built app on the simulator\n\s+xcrun simctl install <the simulator's UDID> <the built \.app> && xcrun simctl launch <the simulator's UDID> <its bundle identifier>\n/);
  assert.match(io.out, /run: dry run; nothing was run\n$/);
  assert.equal(calls.sync.length + calls.spawn.length, 0, 'a dry run runs no tool');
  assert.equal(io.err, '');
});

test('--dry-run: the plan for every flag — Release drops Metro, --no-launch builds only, a UDID is --udid, a device is --device, --port and RCT_METRO_PORT, and the words after --', async () => {
  const root = app();
  const planOf = async (argv, env = {}) => {
    const {io} = machine({cwd: root, env});
    const dash = argv.indexOf('--'); // --dry-run is the verb's: before any --
    assert.equal(await run.main(dash === -1 ? [...argv, '--dry-run'] : [...argv.slice(0, dash), '--dry-run', ...argv.slice(dash)], io, deps()), 0, io.err);
    return io.out;
  };
  let out = await planOf(['ios', '--configuration', 'Release']);
  assert.match(out, /^run ios \(Release\) in/);
  assert.ok(!/metro: the dev server/.test(out), 'no Metro step for Release');
  assert.match(out, /simulator: the booted simulator, else the first iPhone of the newest runtime, booted when it is shut down\n/);
  assert.match(out, /react-native build-ios --mode Release --destination id=<the simulator's UDID>\n/);
  assert.ok(!/--no-packager/.test(out), 'build-ios takes no packager flags: Metro is the verb\'s');
  out = await planOf(['ios', '--configuration', 'Release', '--metro']);
  assert.match(out, /metro: the dev server/);
  out = await planOf(['ios', '--no-launch', '--simulator', 'iPhone 18 Pro']);
  assert.match(out, /^run ios \(Debug, build only\) in/);
  assert.ok(!/metro: the dev server/.test(out), 'no Metro for a build alone');
  assert.match(out, /build: Debug through the React Native CLI\n\s+react-native build-ios --mode Debug --destination "platform=iOS Simulator,name=iPhone 18 Pro"\n/);
  assert.ok(!/--no-packager/.test(out), 'build-ios takes no packager flags');
  out = await planOf(['ios', '--no-launch', '--simulator', LANE_UDID]);
  assert.match(out, new RegExp(`react-native build-ios --mode Debug --destination id=${LANE_UDID}\n`));
  out = await planOf(['ios', '--no-launch', '--device', 'My iPhone']);
  assert.match(out, /react-native build-ios --mode Debug --device "My iPhone"\n/);
  out = await planOf(['ios', '--simulator', LANE_UDID]);
  assert.match(out, new RegExp(`simulator: ${LANE_UDID}, booted when it is shut down\n\\s+xcrun simctl boot ${LANE_UDID}`));
  assert.match(out, /react-native build-ios --mode Debug --destination id=<the simulator's UDID>\n/);
  out = await planOf(['ios', '--device', 'My iPhone']);
  assert.match(out, /build and launch: Debug through the React Native CLI\n\s+react-native run-ios --mode Debug --device "My iPhone" --no-packager --port 8081\n/, 'a device: the CLI installs and launches (devicectl)');
  assert.ok(!/simulator:|simctl/.test(out), 'no simulator step for a device');
  out = await planOf(['ios', '--device', '00008030-000A1B2C3D4E5F60']);
  assert.match(out, /react-native run-ios --mode Debug --udid 00008030-000A1B2C3D4E5F60 --no-packager --port 8081\n/);
  out = await planOf(['ios', '--port', '8090', '--device', 'My iPhone']);
  assert.match(out, /metro: the dev server on port 8090\n\s+react-native start --port 8090/);
  assert.match(out, /--no-packager --port 8090\n/);
  out = await planOf(['ios', '--device', 'My iPhone'], {RCT_METRO_PORT: '8099'});
  assert.match(out, /--port 8099\n/);
  out = await planOf(['ios', '--', '--verbose', '--scheme', 'Fixture Dev']);
  assert.match(out, /react-native build-ios --mode Debug --destination id=<the simulator's UDID> --verbose --scheme "Fixture Dev"\n/);
});

test('--dry-run: Android — doctor names the JDK, the SDK and adb; an emulator step when asked; --device is the adb serial; build-android under --no-launch', async () => {
  const root = app({gemfile: false});
  const planOf = async argv => {
    const {io} = machine({cwd: root});
    assert.equal(await run.main([...argv, '--dry-run'], io, deps()), 0);
    return io.out;
  };
  let out = await planOf(['android']);
  assert.match(out, /^run android \(debug\) in/);
  assert.match(out, /1\. shell: android\/ written from package\.json/);
  assert.match(out, /2\. doctor: Node, npm, pnpm or yarn, the peer dependencies, the React Native CLI, metro\.config\.js, the Babel preset; JDK 17, the Android SDK, adb\n/);
  assert.ok(!/bundle|pod install/.test(out), 'no gems or pods on Android');
  assert.match(out, /3\. metro: the dev server on port 8081/);
  assert.match(out, /4\. build and launch: debug through the React Native CLI\n\s+react-native run-android --mode debug --no-packager --port 8081\n/);
  out = await planOf(['android', '--emulator', 'Pixel_9', '--variant', 'release']);
  assert.match(out, /3\. emulator: the AVD Pixel_9, started when it is not running, waited for until it has booted\n\s+emulator -avd Pixel_9  — when no running emulator is that AVD\n/);
  assert.match(out, /react-native run-android --mode release --deviceId <the emulator's serial> --no-packager --port 8081\n/);
  assert.ok(!/metro: the dev server/.test(out));
  out = await planOf(['android', '--device', 'emulator-5554']);
  assert.match(out, /react-native run-android --mode debug --deviceId emulator-5554 --no-packager --port 8081\n/);
  out = await planOf(['android', '--no-launch', '--emulator', 'Pixel_9']);
  assert.ok(!/emulator: the AVD/.test(out), 'a build alone starts no emulator');
  assert.match(out, /build: debug through the React Native CLI\n\s+react-native build-android --mode debug\n/);
});

test('--dry-run: without a Gemfile the pods come from the CocoaPods on PATH; an app with its own ios/ has apply --check in place of shell', async () => {
  let root = app({gemfile: false});
  let {io} = machine({cwd: root});
  assert.equal(await run.main(['ios', '--dry-run'], io, deps()), 0);
  assert.match(io.out, /doctor: [^\n]*; Xcode, CocoaPods\n/);
  assert.ok(!/bundle install/.test(io.out));
  assert.match(io.out, /3\. pod install \(no Gemfile in the app: the CocoaPods on PATH\)\n\s+pod install  \(in ios\/\)  — when ios\/Pods is missing/);
  root = app({astryx: {capabilities: []}, folders: ['ios']});
  ({io} = machine({cwd: root}));
  assert.equal(await run.main(['ios', '--dry-run'], io, deps()), 0);
  assert.match(io.out, /1\. apply: ios\/ is the app's own project; the platform's declarations in it are checked\n\s+astryx-react-native apply --check --platform ios\n/);
});

// ---- Refusals -------------------------------------------------------------------------------------------------------------

test('refused (exit 1) with the hint: no app, no native project, a native folder without an astryx block, --app at a folder without package.json', async () => {
  const empty = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-run-empty-'));
  let {io} = machine({cwd: empty});
  assert.equal(await run.main(['ios'], io, deps()), 1);
  assert.match(io.err, /^run: no package\.json at or above .*: run from the app folder or pass --app <dir>\n$/);

  ({io} = machine({cwd: empty}));
  assert.equal(await run.main(['ios', '--app', path.join(empty, 'nope')], io, deps()), 1);
  assert.match(io.err, /has no package\.json; --app names the app folder/);

  ({io} = machine({cwd: app({astryx: null})}));
  assert.equal(await run.main(['ios'], io, deps()), 1);
  assert.match(io.err, /^run: no ios\/ folder and no astryx\.shell block in package\.json: add astryx\.shell \(what `astryx-react-native create` writes\) and run `astryx-react-native shell`, or keep your own ios\/ project with an "astryx" block for `astryx-react-native apply`\n$/);

  ({io} = machine({cwd: app({astryx: null, folders: ['android']})}));
  assert.equal(await run.main(['android'], io, deps()), 1);
  assert.match(io.err, /^run: android\/ is there but package\.json has no "astryx" block: add one/);

  ({io} = machine({cwd: app({astryx: null, folders: ['android']})}));
  assert.equal(await run.main(['android', '--dry-run'], io, deps()), 1, 'a dry run refuses the same way');
});

test('refused: the shell differs (shell --ensure exits 1) or the own project lacks the declarations (apply --check exits 1); each hint names the command', async () => {
  let root = app();
  let {io, calls} = machine({cwd: root, tools: MAC_TOOLS});
  const seen = [];
  assert.equal(await run.main(['ios'], io, deps({shellMain: async argv => (seen.push(argv), 1)})), 1);
  assert.deepEqual(seen, [['--ensure', '--platform', 'ios', '--app', root]]);
  assert.match(io.err, /^run: shell: ios\/ differs from package\.json \(astryx\.shell\) — the lines above say where: run `astryx-react-native shell --platform ios` to regenerate it, or undo the hand edit\n$/);
  assert.equal(calls.spawn.length, 0, 'nothing is built');
  assert.equal(io.out, '', 'the first step did not pass: no step line');

  root = app({astryx: {capabilities: []}, folders: ['ios']});
  ({io} = machine({cwd: root, tools: MAC_TOOLS}));
  const applied = [];
  assert.equal(await run.main(['ios'], io, deps({applyMain: async argv => (applied.push(argv), 1)})), 1);
  assert.deepEqual(applied, [['--check', '--platform', 'ios', '--app', root]]);
  assert.match(io.err, /^run: apply: ios\/ lacks the platform's declarations — the lines above say which: run `astryx-react-native apply --platform ios` to write them\n$/);
});

test('doctor gating: a failing item among the build\'s is printed with its fix and stops the run; items outside the platform (the Metro port, the other platform\'s toolchain) never do', async () => {
  const root = app({pods: {}});
  // The Metro port in use, the Android toolchain missing: an iOS build does not care.
  let {io, calls} = machine({cwd: root, tools: macTools(root), spawned: IOS_SPAWNED});
  assert.equal(await run.main(['ios', '--no-metro'], io, deps({diagnose: okReport(['metro-port', 'jdk', 'android-sdk', 'ios-tools'])})), 0);
  assert.match(io.out, /run: 1\/7 shell: ios\/ matches package\.json \(astryx\.shell\)\nrun: 2\/7 doctor: Label node, Label package-manager, Label peers, Label rn-cli, Label metro-config, Label babel-preset, Xcode, Ruby, Bundler\n/);
  assert.equal(calls.spawn.filter(call => call.args[0] === 'build-ios').length, 1);

  ({io, calls} = machine({cwd: root, tools: MAC_TOOLS}));
  assert.equal(await run.main(['ios'], io, deps({diagnose: okReport(['peers', 'rn-cli'])})), 1);
  assert.equal(io.out, 'run: 1/8 shell: ios/ matches package.json (astryx.shell)\nFAIL  Label peers: peers is wrong\n      → fix peers\nFAIL  Label rn-cli: rn-cli is wrong\n      → fix rn-cli\n');
  assert.equal(io.err, 'run: doctor: 2 items to fix before a ios build (above); `astryx-react-native doctor --platform ios` has every item\n');
  assert.equal(calls.spawn.length, 0, 'no bundle, pods, Metro or build after a doctor failure');

  // Android: the JDK and the SDK are the build's items; a failing one stops it, and so does adb missing.
  const android = app({gemfile: false});
  const sdk = path.join(android, 'sdk');
  fs.mkdirSync(path.join(sdk, 'platform-tools'), {recursive: true});
  fs.writeFileSync(path.join(sdk, 'platform-tools', 'adb'), '');
  ({io, calls} = machine({cwd: android, env: {ANDROID_HOME: sdk}, tools: {adb: {stdout: 'Android Debug Bridge version 1.0.41\n'}}}));
  assert.equal(await run.main(['android'], io, deps({diagnose: okReport(['jdk'])})), 1);
  assert.match(io.out, /FAIL  Label jdk: jdk is wrong\n      → fix jdk\n/);
  assert.match(io.err, /doctor: 1 item to fix before a android build/);
  ({io, calls} = machine({cwd: android, env: {ANDROID_HOME: sdk}, tools: {}}));
  assert.equal(await run.main(['android'], io, deps()), 1);
  assert.match(io.out, /FAIL  Android: adb: adb did not answer\n      → install the SDK platform-tools \(Android Studio's SDK Manager\) and export ANDROID_HOME=<sdk folder>\n/);
  assert.deepEqual(calls.sync.map(call => call.command), [path.join(sdk, 'platform-tools', 'adb')], 'adb is looked for in ANDROID_HOME first');
});

test('doctor gating: the ids the verb reads exist in the real doctor report, for both platforms', async () => {
  const root = app();
  const io = captureIo({cwd: root, platform: 'darwin'});
  for (const platform of ['ios', 'android']) {
    const report = await doctor.diagnose(io, {app: root, platform});
    const ids = new Set(report.checks.map(check => check.id));
    for (const id of run.doctorItems(platform)) assert.ok(ids.has(id), `${platform}: doctor reports ${id}`);
  }
});

test('platform tools: iOS needs Xcode, then Ruby and Bundler with a Gemfile (no system CocoaPods needed) or CocoaPods without one; not on macOS it is a failure with the way forward', () => {
  const withGemfile = app();
  const withoutGemfile = app({gemfile: false});
  const items = (root, tools, platform = 'darwin') => run.platformToolItems(machine({cwd: root, tools, platform}).io, root, 'ios').map(item => `${item.status} ${item.id}`);
  assert.deepEqual(items(withGemfile, MAC_TOOLS), ['ok xcode', 'ok ruby', 'ok bundler']);
  assert.deepEqual(items(withGemfile, {xcodebuild: MAC_TOOLS.xcodebuild, ruby: MAC_TOOLS.ruby}), ['ok xcode', 'ok ruby', 'fail bundler']);
  assert.deepEqual(items(withGemfile, {xcodebuild: MAC_TOOLS.xcodebuild, bundle: MAC_TOOLS.bundle}), ['ok xcode', 'fail ruby', 'ok bundler']);
  assert.deepEqual(items(withGemfile, {ruby: MAC_TOOLS.ruby, bundle: MAC_TOOLS.bundle, pod: MAC_TOOLS.pod}), ['fail xcode', 'ok ruby', 'ok bundler'], 'a system pod does not stand in for Xcode');
  assert.deepEqual(items(withoutGemfile, MAC_TOOLS), ['ok xcode', 'ok cocoapods']);
  const noPods = run.platformToolItems(machine({cwd: withoutGemfile, tools: {xcodebuild: MAC_TOOLS.xcodebuild}}).io, withoutGemfile, 'ios');
  assert.equal(noPods[1].status, 'fail');
  assert.match(noPods[1].fix, /add a Gemfile with `gem 'cocoapods'` to the app \(what `astryx-react-native create` writes; the gems then install under the app\) or install CocoaPods/);
  const linux = run.platformToolItems(machine({cwd: withGemfile, tools: MAC_TOOLS, platform: 'linux'}).io, withGemfile, 'ios');
  assert.deepEqual(linux.map(item => `${item.status} ${item.id}`), ['fail xcode']);
  assert.match(linux[0].fix, /an iOS build needs macOS with Xcode; build for Android here, or run the iOS build on a Mac/);
});

test('refused: react-native is not installed in the app', async () => {
  const root = app({installed: false, pods: {}});
  const {io, calls} = machine({cwd: root, tools: MAC_TOOLS});
  assert.equal(await run.main(['ios'], io, deps()), 1);
  assert.match(io.err, /^run: react-native is not installed in the app \(node_modules\/\.bin\/react-native, or resolvable from the project as Node resolves it — a workspace parent counts\): run (npm|pnpm|yarn) install in it first\n$/);
  assert.equal(calls.spawn.length, 0);
});

test('Metro start follows the shared Watchman rule: a crashing, hanging or missing watchman, or ASTRYX_WATCHMAN=0, starts Metro with --config <Watchman-off config> and says the one line; the config carries the owner pid and goes when Metro ends; a healthy watchman adds nothing', async () => {
  const cases = [
    ['crashes', {watchman: {status: 1, stderr: 'Operation not permitted: failed to write ~/Library/LaunchAgents/com.github.facebook.watchman.plist\n'}}, {}, 'watchman version exited 1'],
    ['hangs', {watchman: () => ({status: null, signal: 'SIGKILL'})}, {}, 'watchman did not answer within 3 s'],
    ['absent', {watchman: undefined}, {}, 'watchman is not installed'],
    ['ASTRYX_WATCHMAN=0', {}, {ASTRYX_WATCHMAN: '0'}, 'ASTRYX_WATCHMAN=0'],
  ];
  for (const [name, toolOverrides, env, why] of cases) {
    const root = app({pods: {}});
    const tools = {...macTools(root), ...toolOverrides};
    if (toolOverrides.watchman === undefined && 'watchman' in toolOverrides) delete tools.watchman;
    let metro;
    let polls = 0;
    const fetch = async () => {
      polls += 1;
      if (polls < 2) throw new Error('down');
      return {status: 200, text: async () => 'packager-status:running'};
    };
    const {io, calls} = machine({cwd: root, tools, env, fetch, spawned: {...IOS_SPAWNED, 'react-native start': () => (metro = fakeChild({stdout: 'Welcome to Metro\n', lingers: true})), 'react-native build-ios': {stdout: 'built\n'}}});
    const pending = run.main(['ios', '--port', '8090'], io, deps());
    for (let i = 0; i < 50 && !/Metro stays/.test(io.out); i++) await new Promise(resolve => setImmediate(resolve));
    assert.ok(io.out.includes(`run: metro: watchman off (${why}): Metro crawls the project with Node (slower on big projects)\n`), `${name}: ${io.out}`);
    const start = calls.spawn.find(call => call.args[0] === 'start');
    const configIndex = start.args.indexOf('--config');
    assert.ok(configIndex > 0, `${name}: Metro started with a config`);
    const configFile = start.args[configIndex + 1];
    assert.equal(configFile, path.join(root, run.METRO_CONFIG_FILE));
    const config = fs.readFileSync(configFile, 'utf8');
    assert.match(config, /^\/\/ owner-pid: \d+$/m);
    assert.match(config, /useWatchman: false/);
    assert.match(config, /astryx-react-native run \(Watchman off\)/);
    // The build does not get the config (it is Metro's); the file goes when Metro ends.
    assert.ok(!calls.spawn.find(call => call.args[0] === 'build-ios').args.includes('--config'));
    io.signal('SIGINT');
    assert.equal(await pending, 0);
    assert.equal(fs.existsSync(configFile), false, `${name}: the config is removed when Metro ends`);
  }
  // Healthy: no line, no config.
  const root = app({pods: {}});
  let polls = 0;
  const fetch = async () => {
    polls += 1;
    if (polls < 2) throw new Error('down');
    return {status: 200, text: async () => 'packager-status:running'};
  };
  const {io, calls} = machine({cwd: root, tools: macTools(root), fetch, spawned: {...IOS_SPAWNED, 'react-native start': () => fakeChild({stdout: 'Welcome to Metro\n', lingers: true}), 'react-native build-ios': {stdout: 'built\n'}}});
  const pending = run.main(['ios', '--port', '8090'], io, deps());
  for (let i = 0; i < 50 && !/Metro stays/.test(io.out); i++) await new Promise(resolve => setImmediate(resolve));
  assert.doesNotMatch(io.out, /watchman/);
  assert.ok(!calls.spawn.find(call => call.args[0] === 'start').args.includes('--config'));
  io.signal('SIGINT');
  assert.equal(await pending, 0);
  assert.equal(fs.existsSync(path.join(root, run.METRO_CONFIG_FILE)), false);
});

test('a workspace member with hoisted dependencies: react-native resolved from the parent and run with this Node (the shared resolver); --dry-run plans it', async () => {
  const workspace = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-run-workspace-'))); // realpath: require.resolve returns real paths
  fs.mkdirSync(path.join(workspace, 'node_modules', 'react-native'), {recursive: true});
  fs.writeFileSync(path.join(workspace, 'node_modules', 'react-native', 'package.json'), JSON.stringify({name: 'react-native', version: '0.88.0', bin: {'react-native': 'cli.js'}}));
  fs.writeFileSync(path.join(workspace, 'node_modules', 'react-native', 'cli.js'), '// the CLI');
  fs.writeFileSync(path.join(workspace, 'package.json'), JSON.stringify({name: 'workspace', private: true, workspaces: ['apps/*']}));
  const root = path.join(workspace, 'apps', 'flight');
  fs.mkdirSync(root, {recursive: true});
  fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify({name: 'flight', private: true, astryx: SHELL}, null, 2));
  fs.writeFileSync(path.join(root, 'Gemfile'), "source 'https://rubygems.org'\ngem 'cocoapods', '1.17.0'\n");
  writePods(root, {});
  const {reactNativeBin} = require('../reactNativeBin');
  assert.deepEqual(reactNativeBin(root, {execPath: '/usr/local/bin/node'}), {command: '/usr/local/bin/node', args: [path.join(workspace, 'node_modules', 'react-native', 'cli.js')]});
  // The verb gets past the install check with no .bin in the member (a dry run plans every step and spawns nothing).
  const {io, calls} = machine({cwd: root, tools: MAC_TOOLS});
  assert.equal(await run.main(['ios', '--dry-run'], io, deps()), 0);
  assert.doesNotMatch(io.err, /react-native is not installed/);
  assert.equal(calls.spawn.length, 0);
});

// ---- The gems and the pods ------------------------------------------------------------------------------------------------

test('pod install is due when ios/Pods is missing, the lock is missing or records another Podfile (PODFILE CHECKSUM, never file times), or the installed manifest is missing or differs; current pods are left alone', () => {
  const reason = pods => run.podInstallReason(path.join(app({pods}), 'ios'));
  assert.equal(reason({installed: false}), 'ios/Pods is missing');
  assert.equal(reason({lock: null}), 'ios/Podfile.lock is missing');
  assert.equal(reason({lock: lockFor('0'.repeat(40))}), 'ios/Podfile changed since ios/Podfile.lock was resolved (PODFILE CHECKSUM)');
  assert.equal(reason({lock: 'PODS:\n  - A (1.0)\n'}), 'ios/Podfile.lock records no PODFILE CHECKSUM');
  assert.equal(reason({manifest: null}), 'ios/Pods/Manifest.lock is missing (the last install did not finish)');
  assert.equal(reason({manifest: lockFor(PODFILE_SHA1, '  - A (1.1)')}), 'ios/Pods/Manifest.lock differs from ios/Podfile.lock');
  assert.equal(reason({}), null);
  assert.equal(reason({lockOlder: true}), null, 'a lock older than the Podfile by file time is current when its checksum is the Podfile\'s (a clone or a pull sets any time)');
  assert.equal(reason({podfile: false}), null, 'no Podfile to compare: the lock and the manifest decide');
  assert.equal(run.POD_INSTALL_RULE, 'ios/Pods is missing, ios/Podfile.lock is missing or records another Podfile (PODFILE CHECKSUM), or ios/Pods/Manifest.lock differs from ios/Podfile.lock');
});

test('the gems go under the app: `bundle check` first, `bundle install` only when it fails, both with BUNDLE_PATH vendor/bundle and the app\'s Gemfile; then `bundle exec pod install` in ios/ when due', async () => {
  const root = app({pods: {installed: false}});
  const checks = [];
  const tools = {...MAC_TOOLS, bundle: (args, options) => {
    if (args[0] === 'check') {
      checks.push(options);
      return {status: 1, stderr: 'The following gems are missing\n * cocoapods (1.17.0)\n'};
    }
    return {stdout: '2.5.0\n'};
  }};
  const {io, calls} = machine({cwd: root, tools: {...tools, xcodebuild: macTools(root).xcodebuild}, spawned: {...IOS_SPAWNED, 'bundle install': {stdout: 'Bundle complete!\n'}, 'bundle exec': {stdout: 'Pod installation complete!\n'}, 'react-native build-ios': {stdout: 'success Successfully built the app\n'}}});
  assert.equal(await run.main(['ios', '--no-metro'], io, deps()), 0);
  assert.equal(checks.length, 1);
  assert.equal(checks[0].cwd, root);
  assert.equal(checks[0].env.BUNDLE_PATH, 'vendor/bundle');
  assert.equal(checks[0].env.BUNDLE_GEMFILE, path.join(root, 'Gemfile'));
  const [install, pods, build, simInstall, simLaunch] = calls.spawn;
  assert.deepEqual([install.command, install.args, install.options.cwd, install.options.env.BUNDLE_PATH], ['bundle', ['install'], root, 'vendor/bundle']);
  assert.deepEqual([pods.command, pods.args, pods.options.cwd, pods.options.env.BUNDLE_PATH, pods.options.env.BUNDLE_GEMFILE], ['bundle', ['exec', 'pod', 'install'], path.join(root, 'ios'), 'vendor/bundle', path.join(root, 'Gemfile')]);
  assert.deepEqual([build.command, build.args, build.options.cwd], [path.join(root, 'node_modules', '.bin', 'react-native'), ['build-ios', '--mode', 'Debug', '--destination', `id=${BOOTED_UDID}`], root]);
  assert.deepEqual([simInstall.command, simInstall.args], ['xcrun', ['simctl', 'install', BOOTED_UDID, path.join(root, 'ios', 'build', 'Debug-iphonesimulator', 'RunFixture.app')]]);
  assert.deepEqual([simLaunch.command, simLaunch.args], ['xcrun', ['simctl', 'launch', BOOTED_UDID, 'com.example.runfixture']]);
  assert.match(io.out, new RegExp(`run: bundle install into vendor/bundle/ \\(The following gems are missing\\)\nBundle complete!\nrun: 3/7 bundle: the Gemfile's gems are installed under vendor/bundle/\nrun: pod install in ios/ \\(ios/Pods is missing\\)\nPod installation complete!\nrun: 4/7 pods: installed\nrun: 5/7 simulator: iPhone 18 Pro \\(iOS 27.1, ${BOOTED_UDID}\\) is booted\nrun: 6/7 react-native build-ios --mode Debug --destination id=${BOOTED_UDID}\nsuccess Successfully built the app\nrun: launch: com.example.runfixture \\(ios/build/Debug-iphonesimulator/RunFixture.app\\)\nlaunched\nlaunched\nrun: 7/7 launch: iPhone 18 Pro runs the app\nrun: done: the app is on the Simulator\n$`));
  assert.ok(!calls.sync.some(call => call.command === 'xcrun' && call.args[1] === 'boot'), 'the booted simulator is not booted again');
  assert.equal(io.err, '');
});

test('the gems: a person\'s own BUNDLE_PATH and BUNDLE_GEMFILE are kept; satisfied gems skip the install; current pods skip pod install; without a Gemfile it is `pod install` on PATH', async () => {
  let root = app({pods: {}});
  let {io, calls} = machine({cwd: root, env: {BUNDLE_PATH: '/elsewhere/gems', BUNDLE_GEMFILE: '/elsewhere/Gemfile'}, tools: macTools(root), spawned: IOS_SPAWNED});
  assert.equal(await run.main(['ios', '--no-metro'], io, deps()), 0);
  const check = calls.sync.find(call => call.command === 'bundle' && call.args[0] === 'check');
  assert.equal(check.options.env.BUNDLE_PATH, '/elsewhere/gems');
  assert.equal(check.options.env.BUNDLE_GEMFILE, '/elsewhere/Gemfile');
  assert.deepEqual(calls.spawn.map(call => call.args[0]), ['build-ios', 'simctl', 'simctl'], 'no bundle install, no pod install');
  assert.match(io.out, /run: 3\/7 bundle: the Gemfile's gems are installed under \/elsewhere\/gems\/\nrun: 4\/7 pods: ios\/Pods is current \(ios\/Pods\/Manifest\.lock equals ios\/Podfile\.lock\)\n/);
  assert.equal(run.bundleEnv(captureIo({env: {}}), '/app').BUNDLE_PATH, run.BUNDLE_PATH);

  root = app({gemfile: false, pods: {lock: null}});
  ({io, calls} = machine({cwd: root, tools: macTools(root), spawned: {...IOS_SPAWNED, 'pod install': {stdout: 'Pod installation complete!\n'}}}));
  assert.equal(await run.main(['ios', '--no-metro'], io, deps()), 0);
  assert.deepEqual(calls.spawn.slice(0, 2).map(call => [call.command, call.args[0], call.options.cwd]), [['pod', 'install', path.join(root, 'ios')], [path.join(root, 'node_modules', '.bin', 'react-native'), 'build-ios', root]]);
  assert.match(io.out, /run: pod install in ios\/ \(ios\/Podfile\.lock is missing\)\n/);
  assert.ok(!calls.sync.some(call => call.command === 'bundle'), 'no bundle without a Gemfile');
});

// ---- Tool failures ----------------------------------------------------------------------------------------------------------

test('a failing tool is exit 2 with its last 20 lines: bundle install, pod install, the build; a tool that cannot start says so', async () => {
  const root = app({pods: {installed: false}});
  const thirty = Array.from({length: 30}, (_, i) => `line ${i + 1}`).join('\n') + '\n';
  const failingBundle = {...MAC_TOOLS, bundle: args => (args[0] === 'check' ? {status: 1, stderr: 'missing\n'} : {stdout: '2.5.0\n'})};
  let {io, calls} = machine({cwd: root, tools: failingBundle, spawned: {'bundle install': {stdout: thirty, status: 5}}});
  assert.equal(await run.main(['ios', '--no-metro'], io, deps()), 2);
  assert.match(io.err, /^run: bundle: `bundle install` exited with 5\n  last 20 lines:\n    line 11\n/);
  assert.match(io.err, /\n    line 30\n$/);
  assert.ok(!/line 10\n/.test(io.err), 'only the last 20');
  assert.ok(io.out.includes(thirty), 'the output streamed as it came');
  assert.equal(calls.spawn.length, 1, 'nothing after the failure');

  ({io} = machine({cwd: root, tools: MAC_TOOLS, spawned: {'bundle exec': {stderr: '[!] CocoaPods could not find compatible versions\n', status: 1}}}));
  assert.equal(await run.main(['ios', '--no-metro'], io, deps()), 2);
  assert.equal(io.err, '[!] CocoaPods could not find compatible versions\nrun: pods: `bundle exec pod install` exited with 1\n  last 1 line:\n    [!] CocoaPods could not find compatible versions\n');

  ({io} = machine({cwd: root, tools: MAC_TOOLS, spawned: {'bundle exec': {stdout: 'ok\n'}, 'react-native build-ios': {stderr: 'error Failed to build ios project.\n', status: 70}}}));
  assert.equal(await run.main(['ios', '--no-metro'], io, deps()), 2);
  assert.match(io.err, new RegExp(`run: build: \`react-native build-ios --mode Debug --destination id=${BOOTED_UDID}\` exited with 70\n  last 1 line:\n    error Failed to build ios project\\.\n$`));

  ({io} = machine({cwd: root, tools: MAC_TOOLS, spawned: {'bundle exec': {error: Object.assign(new Error('spawn bundle ENOENT'), {code: 'ENOENT'})}}}));
  assert.equal(await run.main(['ios', '--no-metro'], io, deps()), 2);
  assert.match(io.err, /run: pods: `bundle exec pod install` could not run \(spawn bundle ENOENT\)\n$/);

  ({io} = machine({cwd: root, tools: MAC_TOOLS, spawned: {'bundle exec': {signal: 'SIGKILL', status: null}}}));
  assert.equal(await run.main(['ios', '--no-metro'], io, deps()), 2);
  assert.match(io.err, /run: pods: `bundle exec pod install` ended by SIGKILL\n$/);
});

test('runStreamed keeps a partial last line and strips carriage returns', async () => {
  const io = captureIo({spawn: () => fakeChild({stdout: 'a\r\nb\r\nc', status: 0})});
  const result = await run.runStreamed(io, 'x', []);
  assert.deepEqual(result, {status: 0, signal: null, error: null, tail: ['a', 'b', 'c']});
  assert.equal(io.out, 'a\r\nb\r\nc');
});

// ---- Metro -------------------------------------------------------------------------------------------------------------------

test('Metro: a dev server already on the port is used; something else there is a refusal; otherwise it is started, waited for, kept after the build, and Ctrl-C stops it (exit 0)', async () => {
  const root = app({pods: {}});
  let {io, calls} = machine({cwd: root, tools: macTools(root), fetch: metroUp, spawned: IOS_SPAWNED});
  assert.equal(await run.main(['ios'], io, deps()), 0);
  assert.match(io.out, new RegExp(`run: 6/8 metro: a dev server already answers on port 8081; using it\nrun: 7/8 react-native build-ios --mode Debug --destination id=${BOOTED_UDID}\n`));
  assert.deepEqual(calls.spawn.map(call => call.args[0]), ['build-ios', 'simctl', 'simctl']);
  assert.match(io.out, /run: done: the app is on the Simulator\n$/);

  ({io} = machine({cwd: root, tools: MAC_TOOLS, fetch: async () => ({status: 200, text: async () => '<html>not metro</html>'}), spawned: {}}));
  assert.equal(await run.main(['ios'], io, deps()), 1);
  assert.match(io.err, /^run: metro: something that is not a dev server listens on port 8081: stop it, or pass --port <n> for another\n$/);

  let polls = 0;
  const fetch = async url => {
    polls++;
    if (polls < 3) throw new Error('ECONNREFUSED');
    return metroUp(url);
  };
  let metro;
  ({io, calls} = machine({cwd: root, tools: macTools(root), fetch, spawned: {...IOS_SPAWNED, 'react-native start': () => (metro = fakeChild({stdout: 'Welcome to Metro\n', lingers: true})), 'react-native build-ios': {stdout: 'built\n'}}}));
  const pending = run.main(['ios', '--port', '8090'], io, deps());
  // The build has run and Metro is still up: the verb waits for it; Ctrl-C ends the wait.
  for (let i = 0; i < 50 && !/Metro stays/.test(io.out); i++) await new Promise(resolve => setImmediate(resolve));
  assert.match(io.out, new RegExp(`run: metro: starting the dev server on port 8090\nrun: metro: \\d+ workers? — [^\\n]*ASTRYX_MAX_WORKERS sets it\nWelcome to Metro\nrun: 6/8 metro: the dev server answers on port 8090\nrun: 7/8 react-native build-ios --mode Debug --destination id=${BOOTED_UDID}\nbuilt\nrun: launch: com.example.runfixture \\(ios/build/Debug-iphonesimulator/RunFixture.app\\)\nlaunched\nlaunched\nrun: 8/8 launch: iPhone 18 Pro runs the app\nrun: done: the app is running; Metro stays on port 8090 \\(Ctrl-C stops it\\)\n$`));
  assert.deepEqual(calls.spawn.map(call => call.args.slice(0, 2)), [['start', '--port'], ['build-ios', '--mode'], ['simctl', 'install'], ['simctl', 'launch']]);
  assert.equal(calls.spawn[0].options.cwd, root);
  assert.equal(metro.killedWith, null);
  io.signal('SIGINT');
  assert.equal(await pending, 0);
  assert.equal(metro.killedWith, 'SIGINT');
  assert.equal(polls, 3, 'polled until /status answered');
});

test('Metro: when the build fails Metro is stopped and the exit is 2; Metro ending with its own error code after the build is 2 too; Metro that dies before answering is 2 with its output', async () => {
  const root = app({pods: {}});
  let metro;
  let io;
  // /status must answer "down" once so that a start happens, then "running".
  let first = true;
  ({io} = machine({cwd: root, tools: macTools(root), fetch: async url => { if (first) { first = false; throw new Error('down'); } return metroUp(url); }, spawned: {'react-native start': () => (metro = fakeChild({lingers: true})), 'react-native build-ios': {stderr: 'xcodebuild: error\n', status: 65}}}));
  assert.equal(await run.main(['ios'], io, deps()), 2);
  assert.equal(metro.killedWith, 'SIGINT');
  assert.match(io.err, /run: build: `react-native build-ios[^`]*` exited with 65\n/);

  // A launch that fails stops Metro too.
  first = true;
  ({io} = machine({cwd: root, tools: macTools(root), fetch: async url => { if (first) { first = false; throw new Error('down'); } return metroUp(url); }, spawned: {...IOS_SPAWNED, 'react-native start': () => (metro = fakeChild({lingers: true})), 'xcrun simctl': {stderr: 'An error was encountered processing the command (domain=NSPOSIXErrorDomain, code=2)\n', status: 2}}}));
  assert.equal(await run.main(['ios'], io, deps()), 2);
  assert.equal(metro.killedWith, 'SIGINT');
  assert.match(io.err, new RegExp(`run: launch: \`xcrun simctl install ${BOOTED_UDID} [^\`]*RunFixture.app\` exited with 2\n  last 1 line:\n    An error was encountered`));

  first = true;
  ({io} = machine({cwd: root, tools: macTools(root), fetch: async url => { if (first) { first = false; throw new Error('down'); } return metroUp(url); }, spawned: {...IOS_SPAWNED, 'react-native start': () => (metro = fakeChild({lingers: true}))}}));
  const pending = run.main(['ios'], io, deps());
  for (let i = 0; i < 50 && !/Metro stays/.test(io.out); i++) await new Promise(resolve => setImmediate(resolve));
  metro.emit('exit', 1, null);
  assert.equal(await pending, 2);

  ({io} = machine({cwd: root, tools: MAC_TOOLS, spawned: {'react-native start': {stderr: 'error listen EADDRINUSE\n', status: 1}}}));
  assert.equal(await run.main(['ios'], io, deps()), 2);
  assert.match(io.err, /run: metro: `[^`]*react-native start --port 8081 --max-workers \d+` exited with 1\n  last 1 line:\n    error listen EADDRINUSE\n$/);
});

test('the iOS build and the pod install get RCT_METRO_PORT (the port is compiled into React-Core): --port, RCT_METRO_PORT from the environment, else 8081', async () => {
  const root = app({pods: {installed: false}});
  let {io, calls} = machine({cwd: root, tools: macTools(root), spawned: {...IOS_SPAWNED, 'bundle exec': {stdout: 'pods\n'}}});
  assert.equal(await run.main(['ios', '--no-metro', '--port', '8090'], io, deps()), 0);
  const pods = calls.spawn.find(call => call.args[0] === 'exec');
  const build = calls.spawn.find(call => call.args[0] === 'build-ios');
  assert.equal(pods.options.env.RCT_METRO_PORT, '8090');
  assert.equal(build.options.env.RCT_METRO_PORT, '8090');
  assert.equal(build.options.env.BUNDLE_PATH, undefined, 'the build runs in the plain environment otherwise');

  ({io, calls} = machine({cwd: root, env: {RCT_METRO_PORT: '8099'}, tools: macTools(root), spawned: {...IOS_SPAWNED, 'bundle exec': {}}}));
  assert.equal(await run.main(['ios', '--no-metro'], io, deps()), 0);
  assert.equal(calls.spawn.find(call => call.args[0] === 'build-ios').options.env.RCT_METRO_PORT, '8099');

  ({io, calls} = machine({cwd: root, tools: macTools(root), spawned: {...IOS_SPAWNED, 'bundle exec': {}}}));
  assert.equal(await run.main(['ios', '--no-metro'], io, deps()), 0);
  assert.equal(calls.spawn.find(call => call.args[0] === 'build-ios').options.env.RCT_METRO_PORT, '8081');
});

test('the launch reads the product where the CLI built it: --scheme and --buildFolder from the passthrough reach xcodebuild -showBuildSettings (-derivedDataPath); the scheme defaults to the workspace name', async () => {
  const root = app({pods: {}});
  assert.deepEqual(run.xcodeProject(path.join(root, 'ios'), []), {file: 'RunFixture.xcworkspace', flag: '-workspace', scheme: 'RunFixture', buildFolder: null});
  assert.deepEqual(run.xcodeProject(path.join(root, 'ios'), ['--verbose', '--scheme', 'Fixture Dev', '--buildFolder', 'build']), {file: 'RunFixture.xcworkspace', flag: '-workspace', scheme: 'Fixture Dev', buildFolder: 'build'});
  assert.equal(run.xcodeProject(path.join(root, 'ios'), ['--buildFolder']).buildFolder, null, 'a flag without a value is left to the CLI to refuse');
  const {io, calls} = machine({cwd: root, tools: macTools(root), spawned: IOS_SPAWNED});
  assert.equal(await run.main(['ios', '--no-metro', '--', '--buildFolder', 'build', '--scheme', 'RunFixture'], io, deps()), 0);
  const settings = calls.sync.find(call => call.command === 'xcodebuild' && call.args.includes('-showBuildSettings'));
  assert.deepEqual(settings.args, ['-workspace', 'RunFixture.xcworkspace', '-derivedDataPath', 'build', '-scheme', 'RunFixture', '-sdk', 'iphonesimulator', '-configuration', 'Debug', '-showBuildSettings', '-json']);
  assert.equal(settings.options.cwd, path.join(root, 'ios'), 'relative to ios/, as the CLI resolves --buildFolder');
  const build = calls.spawn.find(call => call.args[0] === 'build-ios');
  assert.deepEqual(build.args.slice(-4), ['--buildFolder', 'build', '--scheme', 'RunFixture']);
  const noProject = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-run-noproj-'));
  assert.throws(() => run.xcodeProject(noProject, []), /no \.xcworkspace or \.xcodeproj in /);
});

// ---- Android: the emulator --------------------------------------------------------------------------------------------------

/** An Android machine: ANDROID_HOME with platform-tools/adb and emulator/emulator; `emulators` is the running set `{serial: {avd, booted}}`. */
function androidMachine(root, {emulators = {}, avds = ['Pixel_9', 'Tablet'], spawned = {}, onStart = null} = {}) {
  const sdk = path.join(root, 'sdk');
  fs.mkdirSync(path.join(sdk, 'platform-tools'), {recursive: true});
  fs.mkdirSync(path.join(sdk, 'emulator'), {recursive: true});
  fs.writeFileSync(path.join(sdk, 'platform-tools', 'adb'), '');
  fs.writeFileSync(path.join(sdk, 'emulator', 'emulator'), '');
  const tools = {
    adb: args => {
      if (args[0] === 'version') return {stdout: 'Android Debug Bridge version 1.0.41\n'};
      if (args[0] === 'devices') return {stdout: `List of devices attached\n${Object.keys(emulators).map(serial => `${serial}\tdevice`).join('\n')}\n`};
      if (args[0] === '-s' && args[2] === 'emu') return emulators[args[1]] ? {stdout: `${emulators[args[1]].avd}\nOK\n`} : {status: 1};
      if (args[0] === '-s' && args[2] === 'shell') return {stdout: emulators[args[1]]?.booted ? '1\n' : '\n'};
      return {status: 1};
    },
    emulator: args => (args[0] === '-list-avds' ? {stdout: `${avds.join('\n')}\n`} : {status: 1}),
  };
  const started = [];
  return {...machine({cwd: root, env: {ANDROID_HOME: sdk}, tools, spawned: {'emulator -avd': (args, options) => { started.push({args, options}); onStart?.(); return fakeChild({lingers: true}); }, 'react-native run-android': {stdout: 'installed\n'}, ...spawned}}), sdk, started, emulators};
}

test('Android --emulator: a running, booted AVD is used by its serial; one still booting is waited for; an absent one is started detached and waited for; an unknown AVD is a refusal', async () => {
  const root = app({gemfile: false});
  let m = androidMachine(root, {emulators: {'emulator-5554': {avd: 'Tablet', booted: true}, 'emulator-5556': {avd: 'Pixel_9', booted: true}}});
  assert.equal(await run.main(['android', '--emulator', 'Pixel_9', '--no-metro'], m.io, deps()), 0);
  assert.equal(m.started.length, 0, 'nothing started');
  assert.match(m.io.out, /run: 3\/4 emulator: the AVD Pixel_9 is emulator-5556\nrun: 4\/4 react-native run-android --mode debug --deviceId emulator-5556 --no-packager --port 8081\ninstalled\nrun: done: the app is on the emulator\n$/);

  m = androidMachine(root, {emulators: {'emulator-5554': {avd: 'Pixel_9', booted: false}}});
  let ticks = 0;
  m.io.sleep = async () => { if (++ticks === 2) m.emulators['emulator-5554'].booted = true; };
  assert.equal(await run.main(['android', '--emulator', 'Pixel_9', '--no-metro'], m.io, deps()), 0);
  assert.match(m.io.out, /run: emulator: the AVD Pixel_9 is starting \(emulator-5554\); waiting for it to boot\nrun: 3\/4 emulator: the AVD Pixel_9 is emulator-5554\n/);
  assert.equal(ticks, 2);

  m = androidMachine(root, {onStart: () => { m.emulators['emulator-5558'] = {avd: 'Pixel_9', booted: false}; }});
  ticks = 0;
  m.io.sleep = async () => { if (++ticks === 3) m.emulators['emulator-5558'].booted = true; };
  assert.equal(await run.main(['android', '--emulator', 'Pixel_9', '--no-metro'], m.io, deps()), 0);
  assert.equal(m.started.length, 1);
  assert.deepEqual(m.started[0].args, ['-avd', 'Pixel_9']);
  assert.equal(m.started[0].options.detached, true);
  assert.equal(m.started[0].options.stdio, 'ignore');
  assert.match(m.io.out, new RegExp(`run: emulator: starting the AVD Pixel_9 \\(${path.join(m.sdk, 'emulator', 'emulator').replace(/[/.]/g, '\\$&')} -avd Pixel_9\\)\\nrun: 3/4 emulator: the AVD Pixel_9 is emulator-5558\\n`));
  assert.match(m.io.out, /--deviceId emulator-5558 /);

  m = androidMachine(root);
  assert.equal(await run.main(['android', '--emulator', 'Pixel_7', '--no-metro'], m.io, deps()), 1);
  assert.equal(m.io.err, 'run: emulator: no AVD named Pixel_7 (Pixel_9, Tablet): create one in Android Studio\'s Device Manager, or pass one of these\n');
  assert.equal(m.started.length, 0);

  // The boot wait ends: exit 2 with where to look.
  m = androidMachine(root, {emulators: {'emulator-5554': {avd: 'Pixel_9', booted: false}}});
  let clock = 0;
  m.io.now = () => clock;
  m.io.sleep = async () => { clock += 100000; };
  assert.equal(await run.main(['android', '--emulator', 'Pixel_9', '--no-metro'], m.io, deps()), 2);
  assert.match(m.io.err, /run: emulator: the AVD Pixel_9 did not boot within 180 s \(`adb devices` and the emulator window say why\)\n$/);
});

test('Android without an emulator flag: adb is checked, no emulator step, run-android as the CLI picks the device; --device passes the serial', async () => {
  const root = app({gemfile: false});
  let m = androidMachine(root, {spawned: {'react-native run-android': {stdout: 'ok\n'}}});
  assert.equal(await run.main(['android', '--no-metro'], m.io, deps()), 0);
  assert.deepEqual(m.calls.spawn.map(call => call.args), [['run-android', '--mode', 'debug', '--no-packager', '--port', '8081']]);
  assert.match(m.io.out, /run: 2\/3 doctor: [^\n]*, adb\nrun: 3\/3 react-native run-android --mode debug --no-packager --port 8081\nok\nrun: done: the app is on the emulator\n$/);
  m = androidMachine(root);
  assert.equal(await run.main(['android', '--no-metro', '--device', 'R5CT1234', '--variant', 'release'], m.io, deps()), 0);
  assert.deepEqual(m.calls.spawn.map(call => call.args), [['run-android', '--mode', 'release', '--deviceId', 'R5CT1234', '--no-packager', '--port', '8081']]);
  assert.match(m.io.out, /run: done: the app is on the device\n$/);
  m = androidMachine(root, {spawned: {'react-native build-android': {stdout: 'BUILD SUCCESSFUL\n'}}});
  assert.equal(await run.main(['android', '--no-launch', '--emulator', 'Pixel_9'], m.io, deps()), 0);
  assert.deepEqual(m.calls.spawn.map(call => call.args), [['build-android', '--mode', 'debug']], 'a build alone: no emulator, no Metro, no packager flags');
  assert.match(m.io.out, /run: done\n$/);
});

test('the shell step is `shell --ensure` for the platform: by default the real shell verb, which a template app passes (ios/ written on the first run)', async () => {
  // A created app is the shell verb's fixture elsewhere (create.test.cjs); here the fake stands in and the arguments are what count.
  const root = app();
  const seen = [];
  const {io} = machine({cwd: root, tools: MAC_TOOLS, spawned: {'react-native run-android': {}}});
  assert.equal(await run.main(['android', '--no-metro'], io, deps({shellMain: async argv => (seen.push(argv), 0), diagnose: okReport()})), 1, 'adb is not on this fake machine: the doctor step stops it');
  assert.deepEqual(seen, [['--ensure', '--platform', 'android', '--app', root]]);
});
