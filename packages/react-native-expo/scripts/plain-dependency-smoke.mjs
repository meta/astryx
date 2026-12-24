#!/usr/bin/env node
// Copyright (c) Meta Platforms, Inc. and affiliates.

// The plain-dependency smoke: a stock React Native app and a stock Expo app install @astryxdesign/react-native as an
// ordinary dependency — no shell (`astryx-react-native shell`), no config plugin (@astryxdesign/react-native-expo), no
// Podfile helper, no `astryx` block, no Babel plugin — and render a few components from the package root. It proves
// the package works as a plain dependency, with the app's own build settings and JavaScript engine.
//
//   node packages/react-native-expo/scripts/plain-dependency-smoke.mjs --flavour rn|expo --platform android|ios --tarball <tgz>
//        [--out <dir>] [--app <generated app>] [--only <step,step>] [--keep]
//        [--rn-version <v>] [--expo-sdk <major>] [--abi <android abi>] [--serial <adb serial>] [--adb <adb command>] [--apk <apk>]
//        [--udid <booted simulator>] [--wrap '<command prefix>']
//
// The apps are made at run time (only the shared screen, fixtures/plain-app/App.tsx, is committed):
//   rn     `@react-native-community/cli init` at the newest React Native inside the library's peer range
//          (packages/react-native/package.json), then `npm install <tarball>`
//   expo   `create-expo-app --template blank-typescript@sdk-<major>`, the lowest SDK the Expo package peers on
//          (packages/react-native-expo/package.json), then `npm install <tarball>` and `expo prebuild --clean`; app.json
//          lists no plugin
// Steps, in order (each writes logs/<step>.log; a step after a failed one is not run and says so):
//   create, install, prebuild (expo)  the app, the tarball and the fixture screen; `--app <dir>` reuses an app an
//                                     earlier run made (on another machine, say) and skips these three
//   guard        the plainness guard, before any build: no `astryx_` line in ios/Podfile, no `astryxCapabilities` in
//                android/gradle.properties, no Astryx plugin in app.json, no .astryx/ folder, no `astryx` block or Expo
//                package in package.json, no Astryx Babel plugin. A plain app that is not plain proves nothing
//   tsc          TypeScript over the app with the package's declarations
//   bundle       a release (dev=false) JavaScript bundle for the platform
//   android      assemble      `gradlew assembleRelease` for one ABI (--abi, default arm64-v8a); the APK carries the
//                              bundled JavaScript
//                engine        the JavaScript engine and bundle are React Native's: no "[astryx] Static Hermes: on" or
//                              tuned engine line in the Gradle log, React Native's Hermes library for the ABI in the
//                              APK, and the bundled JavaScript is Hermes bytecode (React Native's hermesc)
//                device steps  with --serial (an emulator or device you name; the app under test is the only thing
//                              installed, launched and uninstalled): app-install, launch, labels (a UiAutomator dump
//                              holds every label of the screen), screenshot (not one flat colour), logcat (no fatal
//                              exception, JavaScript exception or red box). `--apk` names an APK built elsewhere (default
//                              the one assemble copied to <out>/app-release.apk); `--adb` a command line for adb
//   ios          pods          `pod install` (through Bundler when the app's Gemfile and `bundle` are there)
//                build         xcodebuild Release for the iOS Simulator (no signing)
//                engine        the JavaScript engine follows React Native: no "[astryx] Static Hermes: on" or tuned
//                              engine line in the pod install and build logs, no Pods/AstryxStaticHermes folder, no
//                              AstryxStaticHermes.json in the .app
//                device steps  with --udid (a booted simulator you name; never created, booted or erased here):
//                              app-install, launch, labels (an `idb ui describe-all` read-back holds every label),
//                              screenshot (kept as evidence)
//                --wrap (or PLAIN_DEPENDENCY_SMOKE_WRAP) runs the whole iOS run under a command prefix, for a
//                machine that queues simulator work (the run re-executes itself as `<prefix> node <this script> …`).
// Writes <out>/summary.txt: the tarball and its sha256, the flavour, platform and versions, one
// `PASS|FAIL|SKIP <step> <detail> (<s>s)` line per step and `result: PASS|FAIL|INCOMPLETE` (INCOMPLETE: nothing
// failed but a step was skipped, for example the device steps without --serial/--udid; each SKIP says why). Exit 0 on
// PASS, 1 on FAIL, 3 on INCOMPLETE. <out> carries the .astryx-plain-dependency-smoke marker (a non-empty folder without
// it is refused); its work/ folder (the generated app and its build) is removed at the end unless --keep or --app.
// Known gap, not a failure: the launch steps the app shell installs are skipped (a plain app has no shell).
import {spawnSync} from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {ownedMkdir, ownedRemove} from '../../react-native/scripts/owned-dir.mjs';

// The repository root (packages/react-native-expo/scripts → three folders up): both packages sit under packages/.
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
export const MARKER = '.astryx-plain-dependency-smoke';
export const FLAVOURS = ['rn', 'expo'];
export const PLATFORMS = ['android', 'ios'];
/** The labels fixtures/plain-app/App.tsx renders; every one must be on screen. */
export const PLAIN_LABELS = ['Plain text', 'Plain button', 'Plain field', 'Plain row 1', 'Plain row 2', 'Plain row 3', 'Plain switch'];
const APP_NAMES = {rn: 'PlainRn', expo: 'PlainExpo'};
const EXPO_APP_ID = 'com.example.plainexpo';
const IMPORT_NAME = '@astryxdesign/react-native';
const EXPO_PACKAGE = '@astryxdesign/react-native-expo';
const SETUP_STEPS = ['create', 'install', 'prebuild'];

/** The steps a run makes, in order. */
export function stepsFor(flavour, platform) {
  const setup = flavour === 'expo' ? SETUP_STEPS : SETUP_STEPS.filter(step => step !== 'prebuild');
  const build = platform === 'android' ? ['assemble', 'engine'] : ['pods', 'build', 'engine'];
  const device = platform === 'android' ? ['app-install', 'launch', 'labels', 'screenshot', 'logcat'] : ['app-install', 'launch', 'labels', 'screenshot'];
  return [...setup, 'guard', 'tsc', 'bundle', ...build, ...device];
}

export function parseArgs(argv) {
  const args = {flavour: null, platform: null, tarball: null, out: null, app: null, only: null, keep: false, rnVersion: null, expoSdk: null, abi: 'arm64-v8a', serial: null, adb: 'adb', apk: null, udid: null, wrap: process.env.PLAIN_DEPENDENCY_SMOKE_WRAP || null};
  const flags = {'--flavour': 'flavour', '--platform': 'platform', '--tarball': 'tarball', '--out': 'out', '--app': 'app', '--only': 'only', '--rn-version': 'rnVersion', '--expo-sdk': 'expoSdk', '--abi': 'abi', '--serial': 'serial', '--adb': 'adb', '--apk': 'apk', '--udid': 'udid', '--wrap': 'wrap'};
  const rest = [...argv];
  while (rest.length) {
    const arg = rest.shift();
    const [name, inline] = arg.startsWith('--') && arg.includes('=') ? [arg.slice(0, arg.indexOf('=')), arg.slice(arg.indexOf('=') + 1)] : [arg, undefined];
    if (flags[name]) {
      const value = inline ?? (rest.length && !rest[0].startsWith('--') ? rest.shift() : undefined);
      if (value === undefined || value === '') throw new Error(`${name} needs a value`);
      args[flags[name]] = value;
    } else if (name === '--keep') args.keep = true;
    else throw new Error(`unknown argument ${arg}`);
  }
  if (!FLAVOURS.includes(args.flavour)) throw new Error(`--flavour ${args.flavour ?? '(none)'}: ${FLAVOURS.join(' or ')}`);
  if (!PLATFORMS.includes(args.platform)) throw new Error(`--platform ${args.platform ?? '(none)'}: ${PLATFORMS.join(' or ')}`);
  if (!args.tarball && !args.app) throw new Error('--tarball <tgz> is needed (or --app <dir> to reuse a generated app)');
  if (args.expoSdk !== null && !/^\d+$/.test(args.expoSdk)) throw new Error(`--expo-sdk ${args.expoSdk}: an SDK major, such as 58`);
  if ((args.serial || args.apk) && args.platform !== 'android') throw new Error('--serial and --apk are for --platform android');
  if (args.udid && args.platform !== 'ios') throw new Error('--udid is for --platform ios');
  const all = stepsFor(args.flavour, args.platform);
  if (args.only !== null) {
    const only = args.only.split(',').map(step => step.trim()).filter(Boolean);
    const unknown = only.filter(step => !all.includes(step));
    if (unknown.length) throw new Error(`--only ${unknown.join(',')}: steps of this run are ${all.join(', ')}`);
    args.only = only;
  }
  args.out ??= path.join(ROOT, 'dist', 'plain-dependency-smoke', `${args.flavour}-${args.platform}`);
  return args;
}

function readText(file) {
  try {
    return fs.readFileSync(file, 'utf8');
  } catch {
    return null;
  }
}

/**
 * The plainness guard: what in a generated app would make it not plain (the shell's, the plugin's or the Podfile
 * helper's marks). Returns one line per problem; empty when the app is plain.
 */
export function plainnessProblems(app) {
  const problems = [];
  const podfile = readText(path.join(app, 'ios', 'Podfile'));
  if (podfile !== null) {
    const lines = podfile.split('\n').filter(line => !/^\s*#/.test(line) && line.includes('astryx_'));
    if (lines.length) problems.push(`ios/Podfile calls the Astryx Podfile helper: ${lines[0].trim()}`);
  }
  const gradle = readText(path.join(app, 'android', 'gradle.properties'));
  if (gradle !== null && /^\s*astryxCapabilities\s*=/m.test(gradle)) problems.push('android/gradle.properties sets astryxCapabilities');
  const appJson = readText(path.join(app, 'app.json'));
  if (appJson !== null) {
    let parsed = null;
    try {
      parsed = JSON.parse(appJson);
    } catch {
      problems.push('app.json is not JSON');
    }
    const plugins = parsed?.expo?.plugins ?? parsed?.plugins ?? [];
    const named = (Array.isArray(plugins) ? plugins : []).map(entry => (Array.isArray(entry) ? entry[0] : entry)).filter(name => typeof name === 'string' && name.startsWith('@astryxdesign/'));
    if (named.length) problems.push(`app.json lists the Astryx plugin: ${named.join(', ')}`);
  }
  if (fs.existsSync(path.join(app, '.astryx'))) problems.push('a .astryx/ folder exists (the shell or pre-entry ran)');
  const pkgText = readText(path.join(app, 'package.json'));
  if (pkgText === null) problems.push('no package.json');
  else {
    let pkg = null;
    try {
      pkg = JSON.parse(pkgText);
    } catch {
      problems.push('package.json is not JSON');
    }
    if (pkg && Object.hasOwn(pkg, 'astryx')) problems.push('package.json has an astryx block');
    const deps = {...pkg?.dependencies, ...pkg?.devDependencies};
    if (pkg && Object.hasOwn(deps, EXPO_PACKAGE)) problems.push(`package.json depends on ${EXPO_PACKAGE}`);
    if (pkg && !Object.hasOwn(deps, IMPORT_NAME)) problems.push(`package.json does not depend on ${IMPORT_NAME}`);
  }
  for (const name of ['babel.config.js', 'babel.config.cjs', '.babelrc', '.babelrc.js']) {
    const text = readText(path.join(app, name));
    if (text !== null && text.includes(`${IMPORT_NAME}/babel`)) problems.push(`${name} uses the Astryx Babel plugin`);
  }
  return problems;
}

/** The labels of `expected` that a dump's text does not hold (UiAutomator XML, or idb's JSON). */
export function missingLabels(dumpText, expected = PLAIN_LABELS) {
  const values = [];
  const trimmed = dumpText.trim();
  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    const walk = node => {
      if (Array.isArray(node)) node.forEach(walk);
      else if (node && typeof node === 'object') {
        for (const key of ['AXLabel', 'AXValue', 'title', 'label']) if (typeof node[key] === 'string') values.push(node[key]);
        Object.values(node).forEach(walk);
      }
    };
    try {
      walk(JSON.parse(trimmed));
    } catch {
      values.push(dumpText);
    }
  } else {
    const decode = text => text.replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
    for (const match of dumpText.matchAll(/\b(?:text|content-desc|hint)="([^"]*)"/g)) values.push(decode(match[1]));
  }
  return expected.filter(label => !values.some(value => value === label || value.startsWith(`${label},`) || value.startsWith(`${label} `) || value.endsWith(`, ${label}`)));
}

/** Fatal lines in a logcat: a fatal exception, a JavaScript exception, a red box. */
export function logcatProblems(text) {
  const rules = [/FATAL EXCEPTION/, /com\.facebook\.react\.common\.JavascriptException/, /\bE ReactNativeJS\b/, /E\/ReactNativeJS/, /RedBox/];
  return text.split('\n').filter(line => rules.some(rule => rule.test(line))).slice(0, 20);
}

/**
 * Whether a raw `screencap` (no -p: a 12- or 16-byte header of width, height, format[, colour space], then RGBA) is
 * one flat colour. Returns {width, height, colours} with the distinct colours among sampled pixels.
 */
export function rawScreenColours(buffer) {
  if (buffer.length < 16) return {width: 0, height: 0, colours: 0};
  const width = buffer.readUInt32LE(0);
  const height = buffer.readUInt32LE(4);
  const header = buffer.length - width * height * 4;
  if (width === 0 || height === 0 || (header !== 12 && header !== 16)) return {width, height, colours: 0};
  const seen = new Set();
  const step = Math.max(1, Math.floor((width * height) / 20000));
  for (let pixel = 0; pixel < width * height && seen.size < 64; pixel += step) seen.add(buffer.readUInt32LE(header + pixel * 4));
  return {width, height, colours: seen.size};
}

/** Hermes bytecode's magic number, the first 8 bytes of a bundle React Native's hermesc compiled (little-endian). */
export const HERMES_BYTECODE_MAGIC = Buffer.from([0xc6, 0x1f, 0xbc, 0x03, 0xc1, 0x03, 0x19, 0x1f]);

/** What an APK's entry names and bundle say against React Native's own engine (`names`: the APK's entry names). */
export function apkEngineProblems(names, abi, bundleHead) {
  const problems = [];
  if (!names.includes(`lib/${abi}/libhermes.so`) && !names.includes(`lib/${abi}/libhermesvm.so`)) problems.push(`no React Native Hermes library (lib/${abi}/libhermes.so or libhermesvm.so) in the APK`);
  const astryx = names.filter(name => /AstryxStaticHermes|astryx[^/]*hermes/i.test(name));
  if (astryx.length) problems.push(`Astryx engine files in the APK: ${astryx.slice(0, 3).join(', ')}`);
  if (!bundleHead || !bundleHead.subarray(0, 8).equals(HERMES_BYTECODE_MAGIC)) problems.push('assets/index.android.bundle is not Hermes bytecode');
  return problems;
}

/** The engine lines a plain app's build logs must not hold. */
export function engineProblems(text) {
  const rules = [/\[astryx\] Static Hermes: on\b/, /\[astryx\] Hermes: Release builds use the tuned/];
  return text.split('\n').filter(line => rules.some(rule => rule.test(line))).slice(0, 5);
}

/** The newest version of `name` inside `range` from the configured registry (npm view). */
function newestInRange(name, range, log) {
  const result = spawnSync('npm', ['view', `${name}@${range}`, 'version', '--json'], {encoding: 'utf8', timeout: 120_000});
  fs.appendFileSync(log, `$ npm view ${name}@${range} version --json\n${result.stdout}${result.stderr}\n`);
  if (result.status !== 0) throw new Error(`npm view ${name}@${range} failed`);
  const parsed = JSON.parse(result.stdout);
  return Array.isArray(parsed) ? parsed[parsed.length - 1] : parsed;
}

/** The React Native range the library peers on, and the lowest Expo SDK major its Expo package peers on. */
export function peerTargets(root = ROOT) {
  const library = JSON.parse(fs.readFileSync(path.join(root, 'packages', 'react-native', 'package.json'), 'utf8'));
  const expo = JSON.parse(fs.readFileSync(path.join(root, 'packages', 'react-native-expo', 'package.json'), 'utf8'));
  const sdk = /(\d+)/.exec(expo.peerDependencies?.expo ?? '')?.[1] ?? null;
  return {reactNative: library.peerDependencies?.['react-native'] ?? null, expoSdk: sdk};
}

/** The summary text for results `[{step, status, detail, seconds}]`. */
export function summaryText(meta, results) {
  const failed = results.some(result => result.status === 'FAIL');
  const skipped = results.some(result => result.status === 'SKIP');
  return [
    `tarball: ${meta.tarball ? `${path.basename(meta.tarball)} sha256 ${meta.sha256}` : '(the app at --app)'}`,
    `flavour: ${meta.flavour}  platform: ${meta.platform}`,
    ...(meta.versions ? [`versions: ${meta.versions}`] : []),
    `node: ${meta.node}`,
    ...results.map(({step, status, detail, seconds}) => `${status.padEnd(4)} ${step} ${detail}${seconds === undefined ? '' : ` (${seconds}s)`}`),
    `result: ${failed ? 'FAIL' : skipped ? 'INCOMPLETE' : 'PASS'}`,
    '',
  ].join('\n');
}

function sha256(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

/** The words of a --wrap command prefix (split on spaces; empty when unset). */
export function wrapWords(wrap) {
  return (wrap ?? '').split(/\s+/).filter(Boolean);
}

function findApp(dir, suffix) {
  if (!fs.existsSync(dir)) return null;
  for (const entry of fs.readdirSync(dir)) if (entry.endsWith(suffix)) return path.join(dir, entry);
  return null;
}

function filesNamed(dir, name, found = []) {
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    const full = path.join(dir, entry.name);
    if (entry.name === name) found.push(full);
    if (entry.isDirectory() && !entry.isSymbolicLink()) filesNamed(full, name, found);
  }
  return found;
}

export async function runSmoke(args) {
  const out = path.resolve(args.out);
  ownedMkdir(out, MARKER, 'packages/react-native-expo/scripts/plain-dependency-smoke.mjs');
  const logs = path.join(out, 'logs');
  fs.mkdirSync(logs, {recursive: true});
  const tarball = args.tarball ? path.resolve(args.tarball) : null;
  if (tarball && !fs.existsSync(tarball)) throw new Error(`no tarball at ${tarball}`);
  const work = path.join(out, 'work');
  const reuse = args.app !== null;
  const name = APP_NAMES[args.flavour];
  const app = reuse ? path.resolve(args.app) : path.join(work, name);
  if (!reuse) {
    ownedRemove(work, MARKER);
    ownedMkdir(work, MARKER, 'packages/react-native-expo/scripts/plain-dependency-smoke.mjs');
  }
  const env = {...process.env, CI: '1', npm_config_update_notifier: 'false', npm_config_fund: 'false', npm_config_audit: 'false', EXPO_NO_TELEMETRY: '1'};
  const adb = args.adb.split(' ').filter(Boolean);
  const results = [];
  const versions = [];
  const state = {};
  let broken = null;

  const run = (step, command, commandArgs, options = {}) => {
    const log = path.join(logs, `${step}.log`);
    const fd = fs.openSync(log, 'a');
    fs.writeSync(fd, `$ (cd ${options.cwd ?? app}) ${[command, ...commandArgs].join(' ')}\n`);
    const result = spawnSync(command, commandArgs, {cwd: options.cwd ?? app, env: options.env ?? env, stdio: ['ignore', options.capture ? 'pipe' : fd, fd], timeout: options.timeout ?? 2_400_000, maxBuffer: 1 << 30});
    fs.writeSync(fd, `\n[exit ${result.status ?? result.signal ?? result.error?.code}]\n`);
    fs.closeSync(fd);
    if (options.check !== false && result.status !== 0) throw new Error(`${path.basename(command)} ${commandArgs.slice(0, 3).join(' ')} exited ${result.status ?? result.signal ?? result.error?.code} (logs/${step}.log)`);
    return result;
  };
  const adbRun = (step, adbArgs, options = {}) => run(step, adb[0], [...adb.slice(1), '-s', args.serial, ...adbArgs], {cwd: out, ...options});

  // The Android engine step: the Gradle log, the APK's entries and the bundle's first bytes (unzip reads the APK).
  const androidEngine = () => {
    const apk = path.join(out, 'app-release.apk');
    if (!fs.existsSync(apk)) throw new Error('no APK to inspect (assemble did not run)');
    const listing = spawnSync('unzip', ['-Z1', apk], {encoding: 'utf8', maxBuffer: 64 * 1024 * 1024});
    if (listing.status !== 0) throw new Error(`unzip -Z1 failed: ${listing.stderr.trim()}`);
    const bundle = spawnSync('unzip', ['-p', apk, 'assets/index.android.bundle'], {maxBuffer: 512 * 1024 * 1024});
    const problems = [...engineProblems(readText(path.join(logs, 'assemble.log')) ?? ''), ...apkEngineProblems(listing.stdout.split('\n').filter(Boolean), args.abi, bundle.status === 0 ? bundle.stdout : null)];
    fs.writeFileSync(path.join(logs, 'engine.log'), problems.length ? problems.join('\n') + '\n' : `stock engine: no Static Hermes or tuned-engine line, React Native's Hermes library for ${args.abi}, Hermes bytecode bundle\n`);
    if (problems.length) throw new Error(problems.join('; '));
    return `React Native's own engine: no Static Hermes or tuned-engine line, React Native's Hermes library for ${args.abi}, the bundle is Hermes bytecode`;
  };

  const steps = {
    create() {
      const log = path.join(logs, 'create.log');
      const targets = peerTargets();
      // npx fetches the creators into this run's own cache, so runs side by side never share a half-written npx folder.
      const createEnv = {...env, npm_config_cache: path.join(work, '.npm-cache')};
      if (args.flavour === 'rn') {
        const version = args.rnVersion ?? newestInRange('react-native', targets.reactNative, log);
        versions.push(`react-native ${version}`);
        run('create', 'npx', ['-y', '@react-native-community/cli@latest', 'init', name, '--version', version, '--skip-install', '--skip-git-init', '--install-pods', 'false'], {cwd: work, env: createEnv});
        return `React Native ${version} template (peer range ${targets.reactNative})`;
      }
      const sdk = args.expoSdk ?? targets.expoSdk;
      // Not every SDK keeps an sdk-<major> tag on the template: take the newest template of that major.
      const template = newestInRange('expo-template-blank-typescript', `^${sdk}.0.0`, log);
      versions.push(`expo sdk-${sdk} (expo-template-blank-typescript ${template})`);
      run('create', 'npx', ['-y', 'create-expo-app@latest', name, '--template', `blank-typescript@${template}`, '--no-install'], {cwd: work, env: createEnv});
      return `create-expo-app blank-typescript@${template} (SDK ${sdk})`;
    },
    install() {
      if (!tarball) throw new Error('--tarball is needed to install');
      fs.copyFileSync(path.join(ROOT, 'packages', 'react-native-expo', 'scripts', 'fixtures', 'plain-app', 'App.tsx'), path.join(app, 'App.tsx'));
      if (args.flavour === 'expo') {
        const appJson = JSON.parse(fs.readFileSync(path.join(app, 'app.json'), 'utf8'));
        appJson.expo.ios = {...appJson.expo.ios, bundleIdentifier: EXPO_APP_ID};
        appJson.expo.android = {...appJson.expo.android, package: EXPO_APP_ID};
        fs.writeFileSync(path.join(app, 'app.json'), `${JSON.stringify(appJson, null, 2)}\n`);
      }
      run('install', 'npm', ['install', '--no-audit', '--no-fund', tarball]);
      const installed = JSON.parse(fs.readFileSync(path.join(app, 'node_modules', IMPORT_NAME, 'package.json'), 'utf8'));
      const rn = JSON.parse(fs.readFileSync(path.join(app, 'node_modules', 'react-native', 'package.json'), 'utf8'));
      versions.push(`${IMPORT_NAME} ${installed.version}`, `installed react-native ${rn.version}`);
      return `${IMPORT_NAME} ${installed.version} with react-native ${rn.version}; the fixture screen as App.tsx`;
    },
    prebuild() {
      run('prebuild', 'npx', ['expo', 'prebuild', '--clean', '--no-install', '--platform', args.platform]);
      return `expo prebuild --clean --platform ${args.platform}`;
    },
    guard() {
      const problems = plainnessProblems(app);
      fs.writeFileSync(path.join(logs, 'guard.log'), problems.length ? problems.join('\n') + '\n' : 'plain: no Astryx shell, plugin, Podfile helper, capability line, .astryx/ or astryx block\n');
      if (problems.length) throw new Error(`not a plain app: ${problems.join('; ')}`);
      return 'no Podfile helper, astryxCapabilities, Astryx plugin, .astryx/, astryx block or Babel plugin';
    },
    tsc() {
      run('tsc', 'npx', ['tsc', '--noEmit', '-p', '.']);
      return 'tsc --noEmit over the app';
    },
    bundle() {
      const dir = path.join(out, 'bundle');
      fs.rmSync(dir, {recursive: true, force: true});
      fs.mkdirSync(dir, {recursive: true});
      if (args.flavour === 'rn') {
        const file = path.join(dir, `index.${args.platform}.bundle`);
        run('bundle', 'npx', ['react-native', 'bundle', '--entry-file', 'index.js', '--platform', args.platform, '--dev', 'false', '--bundle-output', file, '--assets-dest', dir]);
        return `react-native bundle --dev false: ${fs.statSync(file).size} bytes`;
      }
      run('bundle', 'npx', ['expo', 'export', '--platform', args.platform, '--output-dir', dir]);
      return `expo export --platform ${args.platform}`;
    },
    assemble() {
      run('assemble', './gradlew', ['assembleRelease', `-PreactNativeArchitectures=${args.abi}`, '--no-daemon', '--console=plain'], {cwd: path.join(app, 'android'), timeout: 3_600_000});
      const apk = path.join(app, 'android', 'app', 'build', 'outputs', 'apk', 'release', 'app-release.apk');
      if (!fs.existsSync(apk)) throw new Error(`no APK at ${path.relative(out, apk)}`);
      // A ZIP's central directory names its entries uncompressed.
      if (!fs.readFileSync(apk).includes('assets/index.android.bundle')) throw new Error('the APK carries no assets/index.android.bundle');
      fs.copyFileSync(apk, path.join(out, 'app-release.apk'));
      const gradle = readText(path.join(app, 'android', 'app', 'build.gradle')) ?? '';
      state.packageName = /applicationId\s*[=(]?\s*['"]([^'"]+)['"]/.exec(gradle)?.[1] ?? null;
      return `app-release.apk ${fs.statSync(apk).size} bytes for ${args.abi}, JavaScript bundled; application id ${state.packageName}`;
    },
    pods() {
      const ios = path.join(app, 'ios');
      // CocoaPods on PATH first (no gem install on the machine); else the app's Gemfile through Bundler.
      const has = tool => spawnSync('sh', ['-c', `command -v ${tool}`], {encoding: 'utf8'}).status === 0;
      if (has('pod')) {
        run('pods', 'pod', ['install'], {cwd: ios, timeout: 3_600_000});
        return 'pod install';
      }
      if (!fs.existsSync(path.join(app, 'Gemfile')) || !has('bundle')) throw new Error('no CocoaPods: neither pod nor bundle (with the app\'s Gemfile) is on PATH');
      run('pods', 'bundle', ['exec', 'pod', 'install'], {cwd: ios, timeout: 3_600_000});
      return 'bundle exec pod install';
    },
    build() {
      const ios = path.join(app, 'ios');
      const workspace = findApp(ios, '.xcworkspace');
      if (!workspace) throw new Error('no .xcworkspace in ios/ (pods did not run?)');
      const scheme = path.basename(workspace, '.xcworkspace');
      const derived = path.join(out, 'DerivedData');
      run('build', 'xcodebuild', ['-workspace', workspace, '-scheme', scheme, '-configuration', 'Release', '-sdk', 'iphonesimulator', '-destination', 'generic/platform=iOS Simulator', '-derivedDataPath', derived, 'CODE_SIGNING_ALLOWED=NO', 'build'], {cwd: ios, timeout: 5_400_000});
      state.appBundle = findApp(path.join(derived, 'Build', 'Products', 'Release-iphonesimulator'), '.app');
      if (!state.appBundle) throw new Error('no .app under DerivedData/Build/Products/Release-iphonesimulator');
      const plist = spawnSync('/usr/libexec/PlistBuddy', ['-c', 'Print :CFBundleIdentifier', path.join(state.appBundle, 'Info.plist')], {encoding: 'utf8'});
      state.bundleId = plist.stdout.trim();
      return `Release simulator build: ${path.basename(state.appBundle)} (${state.bundleId})`;
    },
    engine() {
      if (args.platform === 'android') return androidEngine();
      const text = ['pods.log', 'build.log'].map(file => readText(path.join(logs, file)) ?? '').join('\n');
      const problems = engineProblems(text);
      if (fs.existsSync(path.join(app, 'ios', 'Pods', 'AstryxStaticHermes'))) problems.push('ios/Pods/AstryxStaticHermes exists');
      const appBundle = state.appBundle ?? findApp(path.join(out, 'DerivedData', 'Build', 'Products', 'Release-iphonesimulator'), '.app');
      if (!appBundle) throw new Error('no .app to inspect (build did not run)');
      problems.push(...filesNamed(appBundle, 'AstryxStaticHermes.json').map(file => `${path.relative(appBundle, file)} is in the app`));
      fs.writeFileSync(path.join(logs, 'engine.log'), problems.length ? problems.join('\n') + '\n' : 'stock engine: no Static Hermes or tuned-engine line, no AstryxStaticHermes folder or config\n');
      if (problems.length) throw new Error(problems.join('; '));
      return 'React Native\'s own engine: no Static Hermes or tuned-engine line, no AstryxStaticHermes.json';
    },
    'app-install'() {
      if (args.platform === 'android') {
        if (!state.packageName) {
          const gradle = readText(path.join(app, 'android', 'app', 'build.gradle')) ?? '';
          state.packageName = /applicationId\s*[=(]?\s*['"]([^'"]+)['"]/.exec(gradle)?.[1] ?? null;
        }
        const apk = args.apk ? path.resolve(args.apk) : path.join(out, 'app-release.apk');
        if (!fs.existsSync(apk)) throw new Error(`no APK at ${apk} (run assemble, or name one with --apk)`);
        adbRun('app-install', ['uninstall', state.packageName], {check: false});
        adbRun('app-install', ['install', '-r', apk]);
        return `${state.packageName} installed on ${args.serial}`;
      }
      if (!state.appBundle) state.appBundle = findApp(path.join(out, 'DerivedData', 'Build', 'Products', 'Release-iphonesimulator'), '.app');
      if (!state.bundleId && state.appBundle) state.bundleId = spawnSync('/usr/libexec/PlistBuddy', ['-c', 'Print :CFBundleIdentifier', path.join(state.appBundle, 'Info.plist')], {encoding: 'utf8'}).stdout.trim();
      const booted = run('app-install', 'xcrun', ['simctl', 'list', 'devices', 'booted'], {cwd: out, capture: true});
      if (!String(booted.stdout).toUpperCase().includes(args.udid.toUpperCase())) throw new Error(`simulator ${args.udid} is not booted (this script never boots one)`);
      run('app-install', 'xcrun', ['simctl', 'uninstall', args.udid, state.bundleId], {cwd: out, check: false});
      run('app-install', 'xcrun', ['simctl', 'install', args.udid, state.appBundle], {cwd: out});
      return `${state.bundleId} installed on ${args.udid}`;
    },
    launch() {
      if (args.platform === 'android') {
        adbRun('launch', ['logcat', '-c'], {check: false});
        // No system-key events: on an emulator with no hardware keys, monkey aborts at start without it.
        adbRun('launch', ['shell', 'monkey', '--pct-syskeys', '0', '-p', state.packageName, '-c', 'android.intent.category.LAUNCHER', '1']);
        spawnSync('sleep', ['8']);
        const pid = adbRun('launch', ['shell', 'pidof', state.packageName], {check: false, capture: true});
        if (pid.status !== 0 || !String(pid.stdout).trim()) throw new Error(`${state.packageName} is not running 8 s after launch`);
        return `${state.packageName} running (pid ${String(pid.stdout).trim()})`;
      }
      run('launch', 'xcrun', ['simctl', 'launch', args.udid, state.bundleId], {cwd: out});
      spawnSync('sleep', ['8']);
      return `${state.bundleId} launched`;
    },
    labels() {
      let missing = PLAIN_LABELS;
      for (let attempt = 1; attempt <= 10 && missing.length; attempt++) {
        let text = '';
        if (args.platform === 'android') {
          adbRun('labels', ['shell', 'uiautomator', 'dump', '/sdcard/plain-smoke-ui.xml'], {check: false});
          text = String(adbRun('labels', ['exec-out', 'cat', '/sdcard/plain-smoke-ui.xml'], {check: false, capture: true}).stdout ?? '');
          fs.writeFileSync(path.join(out, 'ui.xml'), text);
        } else {
          text = String(run('labels', 'idb', ['ui', 'describe-all', '--udid', args.udid, '--json'], {cwd: out, check: false, capture: true}).stdout ?? '');
          fs.writeFileSync(path.join(out, 'ui.json'), text);
        }
        missing = missingLabels(text);
        if (missing.length) spawnSync('sleep', ['3']);
      }
      if (missing.length) throw new Error(`not on screen: ${missing.join(', ')} (${args.platform === 'android' ? 'ui.xml' : 'ui.json'})`);
      return `all ${PLAIN_LABELS.length} labels on screen: ${PLAIN_LABELS.join(', ')}`;
    },
    screenshot() {
      if (args.platform === 'android') {
        const png = adbRun('screenshot', ['exec-out', 'screencap', '-p'], {capture: true});
        fs.writeFileSync(path.join(out, 'screen.png'), png.stdout);
        const raw = adbRun('screenshot', ['exec-out', 'screencap'], {capture: true});
        const {width, height, colours} = rawScreenColours(raw.stdout);
        if (colours < 3) throw new Error(`the screen is blank (${colours} colour(s) in ${width}x${height}; screen.png)`);
        return `screen.png ${width}x${height}, ${colours >= 64 ? '64+' : colours} colours sampled`;
      }
      run('screenshot', 'xcrun', ['simctl', 'io', args.udid, 'screenshot', path.join(out, 'screen.png')], {cwd: out});
      return `screen.png ${fs.statSync(path.join(out, 'screen.png')).size} bytes`;
    },
    logcat() {
      const text = String(adbRun('logcat', ['logcat', '-d', '-v', 'brief'], {capture: true}).stdout ?? '');
      fs.writeFileSync(path.join(out, 'logcat.txt'), text);
      const problems = logcatProblems(text);
      if (problems.length) throw new Error(`logcat: ${problems[0].trim()} (logcat.txt)`);
      return `no fatal exception, JavaScript exception or red box in ${text.split('\n').length} lines`;
    },
  };

  const wanted = stepsFor(args.flavour, args.platform).filter(step => (args.only ? args.only.includes(step) : !(reuse && SETUP_STEPS.includes(step))));
  const deviceSteps = new Set(['app-install', 'launch', 'labels', 'screenshot', 'logcat']);
  for (const step of wanted) {
    if (broken) {
      results.push({step, status: 'FAIL', detail: `not run: ${broken} failed`});
      continue;
    }
    if (deviceSteps.has(step) && !(args.serial || args.udid)) {
      results.push({step, status: 'SKIP', detail: `not run: no ${args.platform === 'android' ? '--serial' : '--udid'} named a device`});
      continue;
    }
    const started = Date.now();
    try {
      const detail = steps[step]();
      results.push({step, status: 'PASS', detail, seconds: Math.round((Date.now() - started) / 100) / 10});
    } catch (error) {
      results.push({step, status: 'FAIL', detail: error.message, seconds: Math.round((Date.now() - started) / 100) / 10});
      broken = step;
    }
  }
  if (args.serial && state.packageName) adbRun('cleanup', ['uninstall', state.packageName], {check: false});
  if (args.udid && state.bundleId) run('cleanup', 'xcrun', ['simctl', 'uninstall', args.udid, state.bundleId], {cwd: out, check: false});
  const summary = summaryText({tarball, sha256: tarball ? sha256(tarball) : null, flavour: args.flavour, platform: args.platform, versions: versions.join(', '), node: process.version}, results);
  fs.writeFileSync(path.join(out, 'summary.txt'), summary);
  process.stdout.write(summary);
  if (!reuse && !args.keep) ownedRemove(work, MARKER);
  return results.some(result => result.status === 'FAIL') ? 1 : results.some(result => result.status === 'SKIP') ? 3 : 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  let args;
  try {
    args = parseArgs(process.argv.slice(2));
  } catch (error) {
    process.stderr.write(`plain-dependency-smoke: ${error.message}\n`);
    process.exit(2);
  }
  // The iOS run under the machine's own queue command, once (the re-executed run sees PLAIN_DEPENDENCY_SMOKE_WRAPPED).
  const wrap = args.platform === 'ios' && !process.env.PLAIN_DEPENDENCY_SMOKE_WRAPPED ? wrapWords(args.wrap) : [];
  if (wrap.length) {
    process.stdout.write(`plain-dependency-smoke: running under ${wrap.join(' ')}\n`);
    const result = spawnSync(wrap[0], [...wrap.slice(1), process.execPath, fileURLToPath(import.meta.url), ...process.argv.slice(2)], {stdio: 'inherit', env: {...process.env, PLAIN_DEPENDENCY_SMOKE_WRAPPED: '1'}});
    process.exit(result.status ?? 1);
  }
  runSmoke(args).then(code => process.exit(code), error => {
    process.stderr.write(`plain-dependency-smoke: ${error.stack ?? error.message}\n`);
    process.exit(1);
  });
}
