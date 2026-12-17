// Copyright (c) Meta Platforms, Inc. and affiliates.

// Static Hermes build step: the split (split.mjs) and the build decisions and fallbacks (unit.mjs), with fake tools in
// place of shermes, clang and hermesc (runs on any machine: `node --test`).
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {test} from 'node:test';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import vm from 'node:vm';

import {MARKER, SplitError, parseRules, splitBundle} from './split.mjs';
import {FRAMEWORK_BUNDLE, RECORD, bytecodeSourceHash, linkList, main, plan, registrationC, reset} from './unit.mjs';
import {checkApp} from './check-app.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const S1 = parseRules(fs.readFileSync(path.join(HERE, 's1.json'), 'utf8'));

// A Metro-shaped Release bundle: a prelude defining __d/__r, a polyfill, modules (one per line) and the closing require.
const PRELUDE = 'var __BUNDLE_START_TIME__=0,__DEV__=false;globalThis.__m={};globalThis.__log=[];globalThis.__d=function(f,id,deps){if(__m[id])return;__m[id]={f:f,deps:deps,exports:{},done:false};};globalThis.__r=function(id){var m=__m[id];if(!m.done){m.done=true;m.f(globalThis,__r,m.exports,m.deps);}return m.exports;};';
const POLYFILL = '(function (global) { global.__log.push("polyfill"); })(globalThis);';
const mod = (id, deps, body) => `__d(function (global, _$$_REQUIRE, exports, _dependencyMap) {${body}},${id},${JSON.stringify(deps)});`;
const MODULES = [
  ['/repo/apps/a/node_modules/.pnpm/react@19.3.0/node_modules/react/index.js', mod(0, [3], 'global.__log.push("react"); _$$_REQUIRE(_dependencyMap[0]);')],
  ['/repo/apps/a/App.tsx', mod(1, [0, 2], 'global.__log.push("app"); _$$_REQUIRE(_dependencyMap[0]); _$$_REQUIRE(_dependencyMap[1]);')],
  ['/repo/apps/a/node_modules/react-native/Libraries/Renderer/implementations/ReactFabric-prod.js', mod(2, [], 'global.__log.push("renderer");')],
  ['/repo/apps/a/node_modules/.pnpm/scheduler@0.27.0/node_modules/scheduler/index.native.js', mod(3, [], 'global.__log.push("scheduler");')],
  ['/repo/packages/react-native/src/Button.tsx', mod(4, [], 'global.__log.push("library");')],
];

function fixture({closing = ['__r(1);'], comment = true} = {}) {
  const lines = [PRELUDE, POLYFILL, ...MODULES.map(([, line]) => line), ...closing];
  if (comment) lines.push('//# sourceMappingURL=main.jsbundle.map');
  const sources = ['__prelude__', '/repo/apps/a/node_modules/@react-native/js-polyfills/error-guard.js', ...MODULES.map(([source]) => source)];
  const map = {version: 3, sections: sources.map((source, line) => ({offset: {line, column: 0}, map: {version: 3, sources: [source], names: [], mappings: 'AAAA'}}))};
  return {js: lines.join('\n') + '\n', map};
}

const runScripts = (...scripts) => {
  const context = vm.createContext({});
  for (const script of scripts) vm.runInContext(script, context);
  return Array.from(context.__log);
};

test('S1: the runtime sections and React, the renderer and the scheduler go native; the rest stays bytecode', () => {
  const {js, map} = fixture();
  const split = splitBundle(js, map, S1);
  assert.deepEqual(split.stats.native.modules, 3);
  assert.deepEqual(split.stats.app.modules, 2);
  assert.equal(split.stats.runtimeSections, 2);
  assert.ok(split.native.startsWith(PRELUDE + '\n' + POLYFILL + '\n'));
  assert.ok(split.native.endsWith(`globalThis.${MARKER} = ${JSON.stringify(split.key)};\n`));
  assert.ok(!split.native.includes('"app"') && split.app.includes('"app"') && split.app.includes('"library"'));
  assert.ok(split.app.trimEnd().endsWith('__r(1);'), 'the closing require ends the app part');
  assert.ok(!split.app.includes('sourceMappingURL'));
  assert.deepEqual(split.stats.nativeModules, ['react/index.js', 'react-native/Libraries/Renderer/implementations/ReactFabric-prod.js', 'scheduler/index.native.js']);
});

test('the two parts, run one after the other, do what the whole bundle does', () => {
  const {js, map} = fixture();
  const split = splitBundle(js, map, S1);
  assert.deepEqual(runScripts(split.native, split.app), runScripts(js));
  assert.deepEqual(runScripts(js), ['polyfill', 'app', 'react', 'scheduler', 'renderer']);
});

test('the app part refuses to run without its own framework part', () => {
  const {js, map} = fixture();
  const split = splitBundle(js, map, S1);
  assert.throws(() => runScripts(split.app), /framework part did not run/);
  const other = splitBundle(js.replace('"polyfill"', '"polyfill2"'), map, S1);
  assert.notEqual(other.key, split.key);
  assert.throws(() => runScripts(other.native, split.app), /framework part did not run/);
  const context = vm.createContext({__astryxStaticHermes: {reason: 'no unit linked'}});
  assert.throws(() => vm.runInContext(split.app, context), /did not run: no unit linked/);
});

test('the app part names the missing record when no loader ran (an app repackaged without its Static Hermes files)', () => {
  const {js, map} = fixture();
  const split = splitBundle(js, map, S1);
  assert.throws(() => runScripts(split.app), /did not run: no Static Hermes record \(AstryxStaticHermes\.json\) beside main\.jsbundle/);
});

// check-app.mjs: an app folder with Hermes-bytecode-shaped files (magic, version, 20-byte source hash, then strings).
function hbc(hashByte, ...strings) {
  return Buffer.concat([Buffer.from([0xc6, 0x1f, 0xbc, 0x03, 0xc1, 0x03, 0x19, 0x1f, 99, 0, 0, 0]), Buffer.alloc(20, hashByte), Buffer.from(strings.join('\0'), 'latin1')]);
}
function appFolder(t, {record = true, framework = true, wholeMain = false, recordHash, binaryKey = true} = {}) {
  const app = fs.mkdtempSync(path.join(os.tmpdir(), 'sh-check-app-'));
  t.after(() => fs.rmSync(app, {recursive: true, force: true}));
  const key = 'ab'.repeat(32);
  fs.writeFileSync(path.join(app, 'main.jsbundle'), wholeMain ? hbc(1, 'whole bundle') : hbc(1, MARKER, key, 'app'));
  if (framework) fs.writeFileSync(path.join(app, FRAMEWORK_BUNDLE), hbc(2, MARKER, key, 'react'));
  if (record) fs.writeFileSync(path.join(app, RECORD), JSON.stringify({version: 1, key, appSourceHash: recordHash ?? '01'.repeat(20), framework: FRAMEWORK_BUNDLE}));
  fs.writeFileSync(path.join(app, 'App'), Buffer.concat([Buffer.alloc(64), Buffer.from(binaryKey ? key : 'cd'.repeat(32), 'latin1')]));
  return app;
}

test('check-app: a complete split app passes, a whole bundle without a record passes', t => {
  const app = appFolder(t);
  const ok = checkApp(app, {binary: path.join(app, 'App')});
  assert.equal(ok.kind, 'split');
  assert.deepEqual(ok.problems, []);
  assert.ok(ok.facts.some(f => /links the unit/.test(f)));
  const whole = checkApp(appFolder(t, {wholeMain: true, record: false, framework: false}));
  assert.equal(whole.kind, 'whole');
  assert.deepEqual(whole.problems, []);
});

test('check-app: a split main.jsbundle missing its record or framework part fails (the app would stop at launch)', t => {
  const noRecord = checkApp(appFolder(t, {record: false, framework: false}));
  assert.match(noRecord.problems.join('\n'), /AstryxStaticHermes\.json is missing: main\.jsbundle is a split app part/);
  assert.match(noRecord.problems.join('\n'), /astryx-sh-framework\.jsbundle is missing too/);
  assert.match(checkApp(appFolder(t, {framework: false})).problems.join('\n'), /astryx-sh-framework\.jsbundle \(the framework part, AstryxStaticHermes\.json\) is missing/);
  assert.match(checkApp(appFolder(t, {recordHash: '09'.repeat(20)})).problems.join('\n'), /is not the app part AstryxStaticHermes\.json records/);
  assert.match(checkApp(appFolder(t, {wholeMain: true})).problems.join('\n'), /present but main\.jsbundle is a whole bundle/);
  const app = appFolder(t, {binaryKey: false});
  assert.match(checkApp(app, {binary: path.join(app, 'App')}).problems.join('\n'), /does not link the unit/);
});

test('check-app CLI: exit 0 on a complete app, 1 naming each problem, 2 on bad usage', t => {
  const cli = path.join(HERE, 'check-app.mjs');
  const app = appFolder(t);
  assert.equal(spawnSync(process.execPath, [cli, app, '--binary', path.join(app, 'App')]).status, 0);
  const broken = spawnSync(process.execPath, [cli, appFolder(t, {record: false})], {encoding: 'utf8'});
  assert.equal(broken.status, 1);
  assert.match(broken.stderr, /static-hermes: AstryxStaticHermes\.json is missing/);
  assert.equal(spawnSync(process.execPath, [cli]).status, 2);
});

test('deterministic: the same bundle, map and rules give byte-identical parts and key', () => {
  const {js, map} = fixture();
  const a = splitBundle(js, JSON.stringify(map), S1);
  const b = splitBundle(js, map, parseRules(fs.readFileSync(path.join(HERE, 's1.json'), 'utf8')));
  assert.equal(a.native, b.native);
  assert.equal(a.app, b.app);
  assert.equal(a.key, b.key);
  assert.equal(a.key, crypto.createHash('sha256').update(a.native.slice(0, a.native.lastIndexOf(`globalThis.${MARKER}`))).digest('hex'));
});

test('bundles it cannot split safely are refused (the build then keeps the whole bundle)', () => {
  const {js, map} = fixture();
  assert.throws(() => splitBundle(js, {version: 3, mappings: ''}, S1), SplitError);
  assert.throws(() => splitBundle(fixture({closing: []}).js, map, S1), /no closing __r/);
  assert.throws(() => splitBundle(js, map, [/never-matches/]), /matched no module/);
  assert.throws(() => splitBundle(js, map, [/./]), /nothing left for the app part/);
  const shifted = structuredClone(map);
  shifted.sections[3].offset.column = 4;
  assert.throws(() => splitBundle(js, shifted, S1), /does not start a new line/);
  const noRuntime = {version: 3, sections: map.sections.slice(2).map((s, line) => ({...s, offset: {line, column: 0}}))};
  assert.throws(() => splitBundle(js.split('\n').slice(2).join('\n'), noRuntime, S1), /no runtime sections/);
  assert.throws(() => parseRules('{"include": []}'), SplitError);
  assert.throws(() => parseRules({}), SplitError);
});

test('s1.json: exactly React, the renderer/reconciler and the scheduler, under npm and pnpm layouts', () => {
  const yes = [
    '/a/node_modules/react/index.js',
    '/a/node_modules/react/jsx-runtime.js',
    '/a/node_modules/.pnpm/react@19.3.0/node_modules/react/cjs/react.production.js',
    '/a/node_modules/react/cjs/react-jsx-runtime.production.js',
    '/a/node_modules/scheduler/cjs/scheduler.native.production.js',
    '/a/node_modules/react-native/Libraries/Renderer/shims/ReactFabric.js',
  ];
  const no = ['/a/node_modules/react-native/Libraries/Components/View/View.js', '/a/node_modules/react-dom/index.js', '/a/node_modules/react/cjs/react.development.js', '/a/src/react/index.js', '/a/node_modules/react-native-screens/index.js'];
  for (const p of yes) assert.ok(S1.some(r => r.test(p)), p);
  for (const p of no) assert.ok(!S1.some(r => r.test(p)), p);
});

// ---- unit.mjs ----------------------------------------------------------------------------------------------------

function sandbox(t, overrides = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-sh-test-'));
  t.after(() => fs.rmSync(root, {recursive: true, force: true}));
  const pods = path.join(root, 'Pods');
  const tools = path.join(pods, 'AstryxStaticHermes');
  fs.mkdirSync(path.join(tools, 'bin'), {recursive: true});
  fs.mkdirSync(path.join(tools, 'include'));
  fs.mkdirSync(path.join(tools, 'config'));
  fs.writeFileSync(path.join(tools, 'config.json'), JSON.stringify({enabled: true, shermes: 'bin/shermes', include: 'include', config: 'config', rules: 's1', sha256: 'fake', hermesVersion: '0.0.0'}));
  const env = {
    CONFIGURATION: 'Release',
    PLATFORM_NAME: 'iphonesimulator',
    ARCHS: 'arm64 x86_64',
    CONFIGURATION_BUILD_DIR: path.join(root, 'build'),
    UNLOCALIZED_RESOURCES_FOLDER_PATH: 'App.app',
    DERIVED_FILE_DIR: path.join(root, 'derived'),
    PODS_ROOT: pods,
    SDKROOT: '/sdk',
    IPHONEOS_DEPLOYMENT_TARGET: '15.1',
    ...overrides,
  };
  fs.mkdirSync(path.join(env.CONFIGURATION_BUILD_DIR, 'App.app'), {recursive: true});
  return {root, env, tools};
}

const script = (file, body) => {
  fs.writeFileSync(file, `#!/bin/sh\n${body}\n`);
  fs.chmodSync(file, 0o755);
};
// Hermes bytecode as far as the loader reads it: the magic, a version, a 20-byte source hash.
const fakeHbc = hash => Buffer.concat([Buffer.from([0xc6, 0x1f, 0xbc, 0x03, 0xc1, 0x03, 0x19, 0x1f]), Buffer.from([99, 0, 0, 0]), Buffer.from(hash, 'hex'), Buffer.alloc(16)]);

test('plan: on only for iOS Release builds that pod install set up and nothing switched off', t => {
  const {env} = sandbox(t);
  assert.equal(plan(env).on, true);
  assert.equal(plan(env).map, path.join(env.DERIVED_FILE_DIR, 'AstryxStaticHermes', 'main.js.map'));
  const off = overrides => plan({...env, ...overrides});
  assert.match(off({CONFIGURATION: 'Debug'}).reason, /Debug/);
  assert.match(off({PLATFORM_NAME: 'macosx'}).reason, /platform/);
  assert.match(off({ASTRYX_STATIC_HERMES: '0'}).reason, /ASTRYX_STATIC_HERMES=0/);
  assert.match(off({ASTRYX_STATIC_HERMES: 'false'}).reason, /ASTRYX_STATIC_HERMES=0/);
  assert.equal(off({ASTRYX_STATIC_HERMES: '1'}).on, true);
  assert.match(off({SKIP_BUNDLING: '1'}).reason, /SKIP_BUNDLING/);
  assert.match(off({SOURCEMAP_FILE: '/x/main.map'}).reason, /SOURCEMAP_FILE/);
  assert.match(off({DERIVED_FILE_DIR: '/a b/derived'}).reason, /whitespace/);
  assert.match(off({ARCHS: ''}).reason, /ARCHS/);
  assert.match(off({PODS_ROOT: '/nowhere'}).reason, /pod install/);
  assert.match(plan(env, () => ({enabled: false})).reason, /pod install/);
});

test('reset: last build\'s record and framework bytecode go, every architecture\'s link list is empty', t => {
  const {env} = sandbox(t);
  const app = path.join(env.CONFIGURATION_BUILD_DIR, 'App.app');
  fs.writeFileSync(path.join(app, RECORD), '{}');
  fs.writeFileSync(path.join(app, FRAMEWORK_BUNDLE), 'x');
  fs.mkdirSync(env.DERIVED_FILE_DIR, {recursive: true});
  fs.writeFileSync(linkList(env, 'arm64'), '/old/unit.o\n');
  reset(env);
  assert.ok(!fs.existsSync(path.join(app, RECORD)) && !fs.existsSync(path.join(app, FRAMEWORK_BUNDLE)));
  for (const arch of ['arm64', 'x86_64']) assert.equal(fs.readFileSync(linkList(env, arch), 'utf8'), '');
});

test('bytecodeSourceHash reads the header the app\'s loader reads; registrationC names the unit and the key', () => {
  const hash = 'ab'.repeat(20);
  assert.equal(bytecodeSourceHash(fakeHbc(hash)), hash);
  assert.throws(() => bytecodeSourceHash(Buffer.from('var x = 1;'.repeat(5))), /not Hermes bytecode/);
  const c = registrationC('k123');
  assert.match(c, /sh_export_astryx_main/);
  assert.match(c, /AstryxStaticHermesRegisterUnit\(sh_export_astryx_main, astryx_static_hermes_key\)/);
  assert.match(c, /"k123"/);
});

function fakeBuild(t, {hermescFails = false, env: overrides = {}} = {}) {
  const {root, env, tools} = sandbox(t, overrides);
  const {js, map} = fixture();
  fs.writeFileSync(path.join(env.CONFIGURATION_BUILD_DIR, 'main.jsbundle'), js);
  const mapPath = path.join(env.DERIVED_FILE_DIR, 'AstryxStaticHermes', 'main.js.map');
  fs.mkdirSync(path.dirname(mapPath), {recursive: true});
  fs.writeFileSync(mapPath, JSON.stringify(map));
  const whole = fakeHbc('11'.repeat(20));
  fs.writeFileSync(path.join(env.CONFIGURATION_BUILD_DIR, 'App.app', 'main.jsbundle'), whole);
  // shermes: `-o <out>` gets C; xcrun clang: `-o <out>` gets an object; hermesc: `-out <out> <src>` gets bytecode whose
  // source hash is the sha1 of its input (as hermesc's is).
  script(path.join(tools, 'bin', 'shermes'), 'while [ "$1" != "-o" ]; do shift; done; echo "int unit;" > "$2"');
  const bin = path.join(root, 'fakebin');
  fs.mkdirSync(bin);
  script(path.join(bin, 'xcrun'), 'while [ $# -gt 0 ]; do if [ "$1" = "-o" ]; then echo obj > "$2"; fi; shift; done');
  const hermesc = path.join(root, 'hermesc');
  if (hermescFails) script(hermesc, 'echo "hermesc: boom" >&2; exit 3');
  else {
    fs.writeFileSync(
      hermesc,
      `#!${process.execPath}\nconst fs = require('fs'), crypto = require('crypto');\nconst a = process.argv.slice(2), out = a[a.indexOf('-out') + 1], src = a[a.indexOf('-out') + 2];\n` +
        `fs.writeFileSync(out, Buffer.concat([Buffer.from([0xc6,0x1f,0xbc,0x03,0xc1,0x03,0x19,0x1f,99,0,0,0]), crypto.createHash('sha1').update(fs.readFileSync(src)).digest(), Buffer.alloc(16)]));\n`,
    );
    fs.chmodSync(hermesc, 0o755);
  }
  const prevPath = process.env.PATH;
  process.env.PATH = `${bin}${path.delimiter}${prevPath}`;
  t.after(() => (process.env.PATH = prevPath));
  return {env: {...env, HERMES_CLI_PATH: hermesc}, whole, app: path.join(env.CONFIGURATION_BUILD_DIR, 'App.app')};
}

const quiet = async (t, fn) => {
  const log = t.mock.method(console, 'log', () => {});
  const code = await fn();
  return {code, lines: log.mock.calls.map(c => c.arguments.join(' '))};
};

test('build: the app part replaces main.jsbundle, the framework bytecode and the record go in, the lists name the objects', async t => {
  const {env, app} = fakeBuild(t);
  const {code} = await quiet(t, () => main(['build'], env));
  assert.equal(code, 0);
  const record = JSON.parse(fs.readFileSync(path.join(app, RECORD), 'utf8'));
  assert.equal(record.framework, FRAMEWORK_BUNDLE);
  assert.equal(record.frameworkModules, 3);
  assert.equal(record.appModules, 2);
  assert.equal(record.appSourceHash, bytecodeSourceHash(fs.readFileSync(path.join(app, 'main.jsbundle'))));
  assert.ok(fs.existsSync(path.join(app, FRAMEWORK_BUNDLE)));
  for (const arch of ['arm64', 'x86_64']) {
    const objects = fs.readFileSync(linkList(env, arch), 'utf8').trim().split('\n');
    assert.equal(objects.length, 2);
    assert.ok(objects.every(o => fs.existsSync(o)));
  }
  assert.ok(!fs.existsSync(path.join(app, 'main.jsbundle.astryx-whole')));
});

test('build: any failure keeps the whole bundle, no record, empty lists; strict mode fails the build', async t => {
  const {env, whole, app} = fakeBuild(t, {hermescFails: true});
  const {code, lines} = await quiet(t, () => main(['build'], env));
  assert.equal(code, 0);
  assert.match(lines.join('\n'), /warning: Static Hermes: .*hermesc.*keeps the whole bundle as bytecode/);
  assert.deepEqual(fs.readFileSync(path.join(app, 'main.jsbundle')), whole);
  assert.ok(!fs.existsSync(path.join(app, RECORD)) && !fs.existsSync(path.join(app, FRAMEWORK_BUNDLE)));
  for (const arch of ['arm64', 'x86_64']) assert.equal(fs.readFileSync(linkList(env, arch), 'utf8'), '');
  const strict = await quiet(t, () => main(['build'], {...env, ASTRYX_STATIC_HERMES_STRICT: '1'}));
  assert.equal(strict.code, 1);
  assert.match(strict.lines.join('\n'), /^error: Static Hermes/m);
});

test('build: an unsplittable bundle (no source map sections) falls back the same way', async t => {
  const {env, whole, app} = fakeBuild(t);
  fs.writeFileSync(path.join(env.DERIVED_FILE_DIR, 'AstryxStaticHermes', 'main.js.map'), JSON.stringify({version: 3, mappings: ''}));
  const {code, lines} = await quiet(t, () => main(['build'], env));
  assert.equal(code, 0);
  assert.match(lines.join('\n'), /cannot split the bundle: source map/);
  assert.deepEqual(fs.readFileSync(path.join(app, 'main.jsbundle')), whole);
  assert.ok(!fs.existsSync(path.join(app, RECORD)));
});

test('xcode.sh: runs from copies that lost their executable bits (itself and React Native\'s script through bash, unit.mjs through node)', {skip: process.platform === 'win32' && 'POSIX shells'}, t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-xcode-sh-'));
  t.after(() => fs.rmSync(dir, {recursive: true, force: true}));
  const log = path.join(dir, 'log');
  const scripts = path.join(dir, 'static-hermes');
  fs.mkdirSync(scripts);
  fs.copyFileSync(path.join(HERE, 'xcode.sh'), path.join(scripts, 'xcode.sh'));
  // unit.mjs as a stand-in the node binary reads: "prepare" decides off, so nothing else runs.
  fs.writeFileSync(path.join(scripts, 'unit.mjs'), '');
  const node = path.join(dir, 'node');
  fs.writeFileSync(node, `#!/bin/sh\necho "node $(basename "$1") $2" >> "${log}"\necho "off test"\n`, {mode: 0o755});
  const reactNative = path.join(dir, 'rn');
  fs.mkdirSync(path.join(reactNative, 'scripts'), {recursive: true});
  fs.writeFileSync(path.join(reactNative, 'scripts/react-native-xcode.sh'), `echo "react-native-xcode $*" >> "${log}"\n`);
  for (const file of [path.join(scripts, 'xcode.sh'), path.join(scripts, 'unit.mjs'), path.join(reactNative, 'scripts/react-native-xcode.sh')]) fs.chmodSync(file, 0o644);
  const run = spawnSync('bash', [path.join(scripts, 'xcode.sh'), 'one'], {env: {PATH: process.env.PATH, NODE_BINARY: node, REACT_NATIVE_PATH: reactNative}, encoding: 'utf8'});
  assert.equal(run.status, 0, run.stderr);
  assert.match(run.stdout, /^Static Hermes: off test$/m);
  assert.equal(fs.readFileSync(log, 'utf8'), 'node unit.mjs prepare\nreact-native-xcode one\n');
});

test('build and prepare do nothing to an opted-out or Debug build beyond clearing stale outputs', async t => {
  const {env, whole, app} = fakeBuild(t, {env: {ASTRYX_STATIC_HERMES: '0'}});
  fs.writeFileSync(path.join(app, RECORD), '{}');
  const prepared = await quiet(t, () => main(['prepare'], env));
  assert.deepEqual(prepared.lines, ['off ASTRYX_STATIC_HERMES=0']);
  assert.ok(!fs.existsSync(path.join(app, RECORD)));
  assert.equal((await quiet(t, () => main(['build'], env))).code, 0);
  assert.deepEqual(fs.readFileSync(path.join(app, 'main.jsbundle')), whole);
  const debug = await quiet(t, () => main(['prepare'], {...env, ASTRYX_STATIC_HERMES: '', CONFIGURATION: 'Debug'}));
  assert.deepEqual(debug.lines, ['off Debug build']);
});

// ---- pod install (scripts/podfile/astryx_platform.rb): the default never starts a source build ----------------------

const PLATFORM = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const ruby = spawnSync('ruby', ['--version']).status === 0;

/**
 * An installed package's layout (what npm "files" ships: platform/scripts, no platform/vendor), a scratch app's Pods
 * folder and an empty per-user cache, then `body` (Ruby) with Pod, the engine version/tag and Open3 stubbed: every
 * build-shermes.sh call is recorded instead of run. Returns {log, calls, result, pods}.
 */
function podHelper(t, body, {env = {}, vendored = false, cacheEntry = false, shermesPackage = null} = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-sh-pod-'));
  t.after(() => fs.rmSync(root, {recursive: true, force: true}));
  const pkg = path.join(root, 'node_modules', '@astryxdesign', 'react-native', 'platform');
  fs.cpSync(path.join(PLATFORM, 'scripts', 'podfile'), path.join(pkg, 'scripts', 'podfile'), {recursive: true});
  fs.cpSync(path.join(PLATFORM, 'scripts', 'hermes'), path.join(pkg, 'scripts', 'hermes'), {recursive: true, filter: src => !src.includes('vendor')});
  if (vendored) {
    fs.mkdirSync(path.join(pkg, 'vendor', 'hermes-engine'), {recursive: true});
    fs.writeFileSync(path.join(pkg, 'vendor', 'hermes-engine', 'shermes-macos-260318099.0.4.tar.gz'), 'x');
    fs.writeFileSync(path.join(pkg, 'vendor', 'hermes-engine', 'shermes-macos-260318099.0.4.tar.gz.json'), '{}');
  }
  const cache = path.join(root, 'cache');
  fs.mkdirSync(cache);
  if (cacheEntry) {
    const entry = path.join(cache, '260318099.0.4-d412d3bd8512');
    fs.mkdirSync(path.join(entry, 'bin'), {recursive: true});
    fs.mkdirSync(path.join(entry, 'include'));
    fs.writeFileSync(path.join(entry, 'bin', 'shermes'), '#!/bin/sh\n', {mode: 0o755});
    fs.writeFileSync(path.join(entry, 'shermes.json'), JSON.stringify({hermesVersion: '260318099.0.4', hermesTag: 'hermes-v260318099.0.4', hermesCommit: 'd412d3bd851278712c20cca25d094e32641a0465', sha256: 'f'.repeat(64)}));
  }
  const pods = path.join(root, 'app', 'ios', 'Pods');
  fs.mkdirSync(pods, {recursive: true});
  if (shermesPackage) {
    // The shermes package installed in the app (npm "files": the tarball, its .json record, package.json), under its open
    // name or a registry's own name; `listed` writes the app's package.json naming it (a registry name is found only so).
    const {name = '@astryxdesign/shermes-macos', hermesVersion = '260318099.0.4', bytes = 'shermes tarball', sha256 = null, listed = false} = shermesPackage;
    const dir = path.join(root, 'app', 'node_modules', ...name.split('/'));
    fs.mkdirSync(dir, {recursive: true});
    const tarball = `shermes-macos-${hermesVersion}.tar.gz`;
    fs.writeFileSync(path.join(dir, tarball), bytes);
    fs.writeFileSync(path.join(dir, `${tarball}.json`), '{}');
    const sha = sha256 ?? crypto.createHash('sha256').update(bytes).digest('hex');
    fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({name, version: hermesVersion, astryxShermes: {platform: 'macos', hermesVersion, tarball, sha256: sha}}));
    fs.writeFileSync(path.join(root, 'app', 'package.json'), JSON.stringify({name: 'app', ...(listed ? {optionalDependencies: {[name]: hermesVersion}} : {})}));
  }
  const script = `
    require 'json'
    module Pod
      module UI; def self.puts(message); $log << message; end; end
      class Config
        def self.instance; new; end
        def project_pods_root; ${JSON.stringify(pods)}; end
        def installation_root; File.dirname(project_pods_root); end
      end
    end
    $log = []
    $calls = []
    require ${JSON.stringify(path.join(pkg, 'scripts', 'podfile', 'astryx_platform.rb'))}
    def astryx_hermes_version; '260318099.0.4'; end
    def astryx_hermes_tag; 'hermes-v260318099.0.4'; end
    require 'open3'
    module Open3
      def self.capture3(*args); $calls << args; ['', 'stubbed: not run', Struct.new(:success?).new(false)]; end
    end
    result = begin; (${body}); rescue => e; 'raised: ' + e.message; end
    print JSON.generate({log: $log, calls: $calls, result: result.inspect})
  `;
  const base = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('ASTRYX_STATIC_HERMES') && !key.startsWith('ASTRYX_SHERMES')));
  const out = spawnSync('ruby', ['-e', script], {env: {...base, ASTRYX_SHERMES_CACHE: cache, ...env}, encoding: 'utf8'});
  assert.equal(out.status, 0, out.stderr);
  return {...JSON.parse(out.stdout), pods, root};
}

test('pod install, installed-package layout (no vendor folder, empty cache): the default is off and starts no build', {skip: !ruby && 'no ruby'}, t => {
  const r = podHelper(t, 'astryx_static_hermes(true)');
  assert.deepEqual(r.calls, [], 'no build-shermes.sh call: no source fetch, no compiler build');
  assert.equal(r.log.length, 1);
  assert.match(r.log[0], /^\[astryx\] Static Hermes: off: no prebuilt shermes for Hermes 260318099\.0\.4 \(install @astryxdesign\/shermes-macos, or static_hermes: :build or ASTRYX_STATIC_HERMES=build builds it from source\); Release keeps plain bytecode$/);
  assert.equal(fs.existsSync(path.join(r.pods, 'AstryxStaticHermes')), false);
  // ASTRYX_STATIC_HERMES=1 asks for "on" too, not for a build.
  assert.deepEqual(podHelper(t, 'astryx_static_hermes(true)', {env: {ASTRYX_STATIC_HERMES: '1'}}).calls, []);
});

test('pod install: a source build only on explicit opt-in (static_hermes: :build or ASTRYX_STATIC_HERMES=build)', {skip: !ruby && 'no ruby'}, t => {
  for (const [body, env] of [['astryx_static_hermes(:build)', {}], ['astryx_static_hermes(true)', {ASTRYX_STATIC_HERMES: 'build'}]]) {
    const r = podHelper(t, body, {env});
    assert.equal(r.calls.length, 1);
    assert.deepEqual(r.calls[0].slice(-4), ['--tag', 'hermes-v260318099.0.4', '--version', '260318099.0.4']);
    assert.match(r.log.at(-1), /^\[astryx\] Static Hermes: off: shermes could not be built \(stubbed: not run\)/);
  }
  // The variable's "off" wins over :build.
  assert.deepEqual(podHelper(t, 'astryx_static_hermes(:build)', {env: {ASTRYX_STATIC_HERMES: '0'}}).calls, []);
});

test('pod install: a ready shermes turns it on with no build — cache entry, ASTRYX_SHERMES_DIR, or the vendored tarball (offline unpack)', {skip: !ruby && 'no ruby'}, t => {
  const cached = podHelper(t, 'astryx_static_hermes(true)', {cacheEntry: true});
  assert.deepEqual(cached.calls, []);
  assert.match(cached.log.at(-1), /^\[astryx\] Static Hermes: on for Release builds \(shermes 260318099\.0\.4 d412d3bd8512, rules s1, from the cache\)/);
  const config = JSON.parse(fs.readFileSync(path.join(cached.pods, 'AstryxStaticHermes', 'config.json'), 'utf8'));
  assert.equal(config.hermesTag, 'hermes-v260318099.0.4');
  assert.ok(fs.existsSync(path.join(cached.pods, 'AstryxStaticHermes', 'bin', 'shermes')));
  // A cache entry for another Hermes version does not count.
  const sources = podHelper(t, `[astryx_static_hermes_source(true, '260318099.0.5', 'hermes-v260318099.0.5')[:kind], astryx_static_hermes_source(true, '260318099.0.4', 'hermes-v260318099.0.4')[:kind]]`, {cacheEntry: true});
  assert.equal(sources.result, '[:off, :dir]');
  const vendored = podHelper(t, 'astryx_static_hermes(true)', {vendored: true});
  assert.equal(vendored.calls.length, 1);
  assert.equal(vendored.calls[0][2], '--from-package');
  const dir = podHelper(t, `astryx_static_hermes_source(true, '260318099.0.4', 'hermes-v260318099.0.4', env: {'ASTRYX_SHERMES_DIR' => '/opt/shermes'})`);
  assert.match(dir.result, /kind.*:dir.*path.*"\/opt\/shermes"/);
});

// The shermes package (packages/shermes-macos): resolved through Node from the app's ios/ folder, in the engine's order —
// the variable, the source checkout, the installed package — and before the per-user cache.
test('pod install: an installed shermes package turns it on with an offline unpack; order ASTRYX_SHERMES_DIR > vendored > package > cache', {skip: !ruby && 'no ruby'}, t => {
  const source = "astryx_static_hermes_source(true, '260318099.0.4', 'hermes-v260318099.0.4')";
  const pkg = podHelper(t, 'astryx_static_hermes(true)', {shermesPackage: {}});
  assert.equal(pkg.calls.length, 1, 'one build-shermes.sh call: the unpack');
  assert.equal(pkg.calls[0][2], '--from-package');
  assert.equal(fs.realpathSync(pkg.calls[0][3]), fs.realpathSync(path.join(pkg.root, 'app', 'node_modules', '@astryxdesign', 'shermes-macos', 'shermes-macos-260318099.0.4.tar.gz')));
  const found = podHelper(t, source, {shermesPackage: {}});
  assert.match(found.result, /:kind=>:package|kind: :package/);
  assert.match(found.result, /@astryxdesign\/shermes-macos@260318099\.0\.4/);
  // env > installed package
  assert.match(podHelper(t, `astryx_static_hermes_source(true, '260318099.0.4', 'hermes-v260318099.0.4', env: {'ASTRYX_SHERMES_DIR' => '/opt/shermes'})`, {shermesPackage: {}}).result, /:dir.*\/opt\/shermes.*ASTRYX_SHERMES_DIR/);
  // the source checkout's vendored tarball > installed package
  assert.match(podHelper(t, source, {shermesPackage: {}, vendored: true}).result, /the source checkout/);
  // installed package > cache
  assert.match(podHelper(t, source, {shermesPackage: {}, cacheEntry: true}).result, /:package/);
  assert.match(podHelper(t, source, {cacheEntry: true}).result, /:dir.*the cache/);
});

test('pod install: a registry-named shermes package counts only when the app lists it; another Hermes version or other bytes are not used', {skip: !ruby && 'no ruby'}, t => {
  const source = "astryx_static_hermes_source(true, '260318099.0.4', 'hermes-v260318099.0.4')";
  assert.match(podHelper(t, source, {shermesPackage: {name: '@acme/astryx-shermes-macos', listed: true}}).result, /:package.*@acme\/astryx-shermes-macos@260318099\.0\.4/);
  assert.match(podHelper(t, source, {shermesPackage: {name: '@acme/astryx-shermes-macos'}}).result, /:off/, 'not listed in the app: not looked for');
  assert.match(podHelper(t, source, {shermesPackage: {name: '@acme/other-tool', listed: true}}).result, /:off/);
  const mismatch = podHelper(t, source, {shermesPackage: {hermesVersion: '260318099.0.5'}});
  assert.match(mismatch.result, /:off.*carries Hermes 260318099\.0\.5, React Native uses 260318099\.0\.4/);
  assert.match(podHelper(t, source, {shermesPackage: {hermesVersion: '260318099.0.5'}, cacheEntry: true}).result, /the cache/, 'a mismatched package falls through to the cache');
  const tampered = podHelper(t, 'astryx_static_hermes(true)', {shermesPackage: {sha256: 'a'.repeat(64)}});
  assert.deepEqual(tampered.calls, [], 'nothing is unpacked');
  assert.match(tampered.log.at(-1), /off: .*does not match the sha256 @astryxdesign\/shermes-macos@260318099\.0\.4 records/);
  assert.equal(fs.existsSync(path.join(tampered.pods, 'AstryxStaticHermes')), false);
});

test('pod install: static_hermes accepts true, false and :build; ASTRYX_STATIC_HERMES 0/1/build', {skip: !ruby && 'no ruby'}, t => {
  const r = podHelper(t, `[astryx_static_hermes_mode(true, ''), astryx_static_hermes_mode(false, ''), astryx_static_hermes_mode(:build, ''), astryx_static_hermes_mode(true, 'off'), astryx_static_hermes_mode(false, 'build'), astryx_static_hermes_mode(:build, '1')]`);
  assert.equal(r.result, '[true, false, :build, false, :build, true]');
  assert.match(podHelper(t, `astryx_static_hermes_mode('yes', '')`).result, /static_hermes must be true, false or :build/);
  assert.match(podHelper(t, `astryx_static_hermes_mode(true, 'maybe')`).result, /ASTRYX_STATIC_HERMES=maybe: use 0, 1 or build/);
});
