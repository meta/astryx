// Copyright (c) Meta Platforms, Inc. and affiliates.

// The hermetic export helper (platform/shell/hermetic.js): input resolution from the manifest, the script's arguments,
// the shell check before a build (written when absent, refused on drift), and the script's own usage errors.
// `node --test platform/shell/hermetic.test.cjs`. Fixtures are temporary folders; no build runs (the spawn is stubbed).
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {test} = require('node:test');

const hermetic = require('./hermetic');

const MANIFEST = {
  shell: {
    name: 'StarterApp',
    displayName: 'Starter',
    version: '1.2',
    build: 3,
    ios: {bundleIdentifier: 'org.example.starter', minimumOsVersion: '15.1'},
    android: {applicationId: 'org.example.starter'},
    profiles: {dev: {displayName: 'Starter Dev'}},
  },
};

function fixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-hermetic-'));
  fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify({name: 'starter', private: true, astryx: MANIFEST}, null, 2));
  return root;
}

test('inputs: the module comes from astryx.shell.name, the bundle id defaults to the manifest\'s', () => {
  const app = fixture();
  const resolved = hermetic.resolveIos({appRoot: app, name: 'proto_123', out: path.join(app, 'out/proto_123')});
  assert.equal(resolved.module, 'StarterApp');
  assert.equal(resolved.bundleId, 'org.example.starter');
  assert.equal(resolved.build, '1');
  assert.equal(hermetic.resolveIos({appRoot: app, name: 'p', out: 'x', bundleId: 'com.other.id', build: 42}).bundleId, 'com.other.id');
});

test('inputs: names, bundle ids, build numbers and jobs are checked before anything runs', () => {
  const app = fixture();
  assert.throws(() => hermetic.resolveIos({appRoot: app, name: 'bad-name', out: 'x'}), /letters, digits and underscores/);
  assert.throws(() => hermetic.resolveIos({appRoot: app, name: 'p', out: 'x', bundleId: 'bad id'}), /invalid bundle identifier/);
  assert.throws(() => hermetic.resolveIos({appRoot: app, name: 'p', out: 'x', build: 'abc'}), /invalid build number/);
  assert.throws(() => hermetic.resolveIos({appRoot: app, name: 'p', out: 'x', jobs: 9}), /jobs/);
  assert.throws(() => hermetic.resolveIos({appRoot: app, name: 'p'}), /out is required/);
});

test('the script\'s arguments carry every resolved input and only the options given', () => {
  const app = fixture();
  const resolved = hermetic.resolveIos({appRoot: app, name: 'proto_1', out: '/tmp/x/proto_1', build: 7});
  const args = hermetic.iosArgs(resolved, {verify: true, skipBuild: true, dd: '/tmp/dd', jobs: 2, displayName: 'Shown'});
  assert.deepEqual(args, ['--app', resolved.appRoot, '--module', 'StarterApp', '--name', 'proto_1', '--bundle-id', 'org.example.starter', '--out', '/tmp/x/proto_1', '--build', '7', '--display-name', 'Shown', '--dd', '/tmp/dd', '--skip-build', '--verify', '--jobs', '2']);
  assert.deepEqual(hermetic.iosArgs(resolved).slice(-2), ['--build', '7']);
});

test('before a build, an absent ios/ is generated, a clean one kept and a drifted one refused', async () => {
  const app = fixture();
  assert.equal(await hermetic.ensureIosShell(app), 'written');
  assert.ok(fs.existsSync(path.join(app, 'ios/StarterApp.xcodeproj/project.pbxproj')));
  assert.ok(fs.existsSync(path.join(app, 'ios/StarterApp/SceneDelegate.swift')));
  assert.equal(await hermetic.ensureIosShell(app), 'clean');
  fs.appendFileSync(path.join(app, 'ios/StarterApp/AppDelegate.swift'), '\n// hand edit\n');
  await assert.rejects(hermetic.ensureIosShell(app), /differs from what package\.json generates[\s\S]*AppDelegate\.swift: differs/);
});

test('before a build, the pre-entry is written when absent and refused when edited or added to (the bundle root would ship it)', async () => {
  const app = fixture();
  assert.equal(await hermetic.ensureIosShell(app), 'written');
  const entry = path.join(app, '.astryx/entry.js');
  const generated = fs.readFileSync(entry, 'utf8');
  // Gone (a checkout that never ran shell for it, or a cleaned folder): written again, the platform kept.
  fs.rmSync(path.join(app, '.astryx'), {recursive: true});
  assert.equal(await hermetic.ensureIosShell(app), 'clean');
  assert.equal(fs.readFileSync(entry, 'utf8'), generated);
  // Edited: refused, and the edit is left as it is.
  fs.appendFileSync(entry, "import './hack';\n");
  await assert.rejects(hermetic.ensureIosShell(app), /\.astryx\/ \(the pre-entry\) differs from what package\.json generates[\s\S]*\.astryx\/entry\.js: differs/);
  assert.match(fs.readFileSync(entry, 'utf8'), /hack/);
  // A file the generator does not write (a hand-added module beside it): refused.
  fs.writeFileSync(entry, generated);
  fs.writeFileSync(path.join(app, '.astryx/fonts.js'), 'globalThis.x = 1;\n');
  await assert.rejects(hermetic.ensureIosShell(app), /\.astryx\/fonts\.js: not generated/);
  fs.rmSync(path.join(app, '.astryx/fonts.js'));
  assert.equal(await hermetic.ensureIosShell(app), 'clean');
  // The Android export goes through the same check.
  fs.appendFileSync(entry, '// edited\n');
  await assert.rejects(hermetic.ensureShell(app, 'android'), /\.astryx\/entry\.js: differs/);
});

test('exportIos runs the script with those arguments (spawn stubbed) and reports its exit code', async () => {
  const app = fixture();
  const calls = [];
  const spawn = (command, args, options) => {
    calls.push({command, args, options});
    return {status: 0};
  };
  const result = await hermetic.exportIos({appRoot: app, name: 'proto_9', out: path.join(app, 'proto_9'), verify: true, spawn, env: {DEVELOPER_DIR: '/X.app/Contents/Developer'}});
  assert.equal(result.status, 0);
  assert.equal(result.shell, 'written');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].command, 'bash');
  assert.equal(calls[0].args[0], hermetic.IOS_SCRIPT);
  assert.ok(calls[0].args.includes('--verify'));
  assert.equal(calls[0].options.env.DEVELOPER_DIR, '/X.app/Contents/Developer');
  assert.equal(hermetic.buildEnv({env: {ENTRY_FILE: 'evil.js', A: '1'}}).ENTRY_FILE, undefined, 'an ambient ENTRY_FILE never reaches the shipped build');
  assert.equal(hermetic.buildEnv({env: {A: '1'}}).A, '1');
  const failing = await hermetic.exportIos({appRoot: app, name: 'proto_9', out: path.join(app, 'proto_9'), spawn: () => ({status: 1})});
  assert.equal(failing.status, 1);
});

test('the script refuses bad usage with exit 2 before touching anything', () => {
  const run = args => spawnSync('bash', [hermetic.IOS_SCRIPT, ...args], {encoding: 'utf8'});
  assert.equal(run([]).status, 2);
  assert.match(run([]).stderr, /--app, --module, --name, --bundle-id and --out are required/);
  assert.equal(run(['--app', '.', '--module', '1bad', '--name', 'n', '--bundle-id', 'a.b', '--out', 'o']).status, 2);
  assert.equal(run(['--bogus']).status, 2);
  const help = run(['--help']);
  assert.equal(help.status, 0);
  assert.match(help.stdout, /Hermetic iOS export/);
});

test('Android inputs: application id from the manifest, version code from the build, both checked', () => {
  const app = fixture();
  const resolved = hermetic.resolveAndroid({appRoot: app, name: 'proto_android_1', out: path.join(app, 'proto_android_1'), build: 12});
  assert.deepEqual([resolved.module, resolved.applicationId, resolved.versionCode], ['StarterApp', 'org.example.starter', '12']);
  assert.throws(() => hermetic.resolveAndroid({appRoot: app, name: 'p', out: 'x', applicationId: 'nodots'}), /invalid application id/);
  assert.throws(() => hermetic.resolveAndroid({appRoot: app, name: 'p', out: 'x', versionCode: '0'}), /invalid version code/);
  assert.throws(() => hermetic.resolveAndroid({appRoot: app, name: 'p', out: 'x', workers: 8}), /workers/);
});

test('Android: the Gradle Release build and the export script get the application id and version code', () => {
  const app = fixture();
  const resolved = hermetic.resolveAndroid({appRoot: app, name: 'proto_android_1', out: '/tmp/x/proto_android_1', versionCode: 5});
  assert.deepEqual(hermetic.androidGradleArgs(resolved, {workers: 2}), ['-PastryxApplicationId=org.example.starter', '-PastryxVersionCode=5', '-PreactNativeArchitectures=arm64-v8a', '--max-workers=2', ':app:assembleRelease']);
  assert.deepEqual(hermetic.androidArgs(resolved, {verify: true}), ['--app-dir', resolved.appRoot, '--name', 'proto_android_1', '--application-id', 'org.example.starter', '--out', '/tmp/x/proto_android_1', '--version-code', '5', '--verify']);
});

test('Android: without the platform\'s export script the export says so; with it, gradle (through sh) then the script (through bash) run (stubbed)', async () => {
  const app = fixture();
  if (!fs.existsSync(hermetic.ANDROID_SCRIPT)) {
    await assert.rejects(hermetic.exportAndroid({appRoot: app, name: 'p_1', out: path.join(app, 'p_1'), spawn: () => ({status: 0})}), /no hermetic Android export/);
    return;
  }
  const calls = [];
  const result = await hermetic.exportAndroid({appRoot: app, name: 'p_1', out: path.join(app, 'p_1'), spawn: (command, args) => (calls.push([command, args]), {status: 0})});
  assert.equal(result.status, 0);
  assert.equal(result.shell, 'written');
  // The Gradle wrapper runs through sh; the shell check before it has already refused a wrapper that is not 0755.
  assert.equal(calls[0][0], 'sh');
  assert.ok(calls[0][1][0].endsWith(path.join('android', 'gradlew')));
  assert.deepEqual(calls[1].slice(0, 1), ['bash']);
  assert.equal(calls[1][1][0], hermetic.ANDROID_SCRIPT);
});

/** The lines of hermetic-android.sh from the first line that starts with `from` to the first later line that contains `to`. */
function scriptSection(from, to) {
  const lines = fs.readFileSync(hermetic.ANDROID_SCRIPT, 'utf8').split('\n');
  const start = lines.findIndex(line => line.startsWith(from));
  const end = lines.findIndex((line, index) => index > start && line.includes(to));
  assert.ok(start >= 0 && end > start, `no section ${from} … ${to} in ${hermetic.ANDROID_SCRIPT}`);
  return lines.slice(start, end + 1).join('\n');
}

test('Android export: a wrapper copied without its executable bit is exported 0755, and --verify runs ./gradlew as the remote builder does', () => {
  if (!fs.existsSync(hermetic.ANDROID_SCRIPT)) return;
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-hermetic-wrapper-'));
  const A = path.join(root, 'app', 'android');
  fs.mkdirSync(path.join(A, 'gradle', 'wrapper'), {recursive: true});
  for (const name of ['gradle-wrapper.jar', 'gradle-wrapper.properties']) fs.writeFileSync(path.join(A, 'gradle', 'wrapper', name), '');
  // A wrapper in JavaScript behind its #! line: it runs only when executed directly (`sh ./gradlew` fails on it), and it
  // records the task it was given.
  fs.writeFileSync(path.join(A, 'gradlew'), "#!/usr/bin/env node\nrequire('node:fs').writeFileSync('ran.txt', process.argv[2] + '\\n');\n");
  fs.writeFileSync(path.join(A, 'gradlew.bat'), '');
  fs.chmodSync(path.join(A, 'gradlew'), 0o644);
  const OUT = path.join(root, 'out', 'proto_android_1');
  const WORK = path.join(root, 'work');
  fs.mkdirSync(WORK);
  const copy = scriptSection('# 3. Fresh export directory.', 'chmod 0755 "$OUT/gradlew"');
  const verify = scriptSection('  V="$WORK/verify/$NAME"', 'die "the export does not build');
  const script = ['set -euo pipefail', 'die() { printf \'%s\\n\' "$*" >&2; exit 1; }', copy, verify].join('\n');
  try {
    const result = spawnSync('bash', ['-c', script], {encoding: 'utf8', env: {...process.env, A, OUT, WORK, NAME: 'proto_android_1', WORKERS: '1'}});
    assert.equal(result.status, 0, result.stderr);
    assert.equal(fs.statSync(path.join(OUT, 'gradlew')).mode & 0o777, 0o755);
    assert.equal(fs.statSync(path.join(A, 'gradlew')).mode & 0o777, 0o644, 'the app\'s own wrapper keeps its mode');
    assert.equal(fs.readFileSync(path.join(WORK, 'verify', 'proto_android_1', 'ran.txt'), 'utf8'), 'assembleRelease\n');
  } finally {
    fs.rmSync(root, {recursive: true, force: true});
  }
});

test('Android export: Metro\'s workers are ASTRYX_SLOT_MAX_WORKERS, else 8, unless METRO_MAX_WORKERS is set; a bad value is refused', () => {
  if (!fs.existsSync(hermetic.ANDROID_SCRIPT)) return;
  // The worker line comes before the toolchain check, so a missing JDK stops the run right after it (nothing is built).
  const run = env => {
    const clean = Object.fromEntries(Object.entries(process.env).filter(([key]) => !['METRO_MAX_WORKERS', 'ASTRYX_SLOT_MAX_WORKERS'].includes(key)));
    return spawnSync('bash', [hermetic.ANDROID_SCRIPT, '--app-dir', os.tmpdir(), '--name', 'p_1', '--application-id', 'org.example.p', '--out', path.join(os.tmpdir(), 'p_1')], {encoding: 'utf8', env: {...clean, JAVA_HOME: path.join(os.tmpdir(), 'astryx-no-jdk'), ...env}});
  };
  const workers = result => /^Metro workers: (\S+)$/m.exec(result.stdout)?.[1];
  assert.equal(workers(run({})), '8');
  assert.equal(workers(run({ASTRYX_SLOT_MAX_WORKERS: '2'})), '2');
  assert.equal(workers(run({ASTRYX_SLOT_MAX_WORKERS: ''})), '8');
  assert.equal(workers(run({ASTRYX_SLOT_MAX_WORKERS: '2', METRO_MAX_WORKERS: '3'})), '3');
  for (const bad of ['0', 'many', '-1']) {
    const result = run({ASTRYX_SLOT_MAX_WORKERS: bad});
    assert.equal(result.status, 1);
    assert.equal(workers(result), undefined);
    assert.match(result.stderr, /must be a whole number, 1 or more/);
  }
});
