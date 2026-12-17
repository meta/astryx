// Copyright (c) Meta Platforms, Inc. and affiliates.

// Hermetic export of an app with a generated shell (package.json `astryx.shell`) for a build machine that runs only
// `xcodebuild -project <name>.xcodeproj -scheme <name>` (iOS) or `./gradlew assembleRelease` against a Maven mirror
// (Android): no Node, CocoaPods, NDK, workspace or network. This module resolves the app's manifest, makes sure the
// platform folder is the generator's (written when absent, refused when it drifted), and runs the platform's script
// beside it: hermetic-ios.sh (the device build and the packaging), or a Gradle Release build and hermetic-android.sh. It is a helper for distribution tooling (an
// extension's export verb, a release script); it publishes nothing and talks to no service.
'use strict';

const fs = require('fs');
const path = require('path');
const {spawnSync} = require('child_process');

const shell = require('./index');
const {readManifest} = require('./manifest');

const IOS_SCRIPT = path.join(__dirname, 'hermetic-ios.sh');
const ANDROID_SCRIPT = path.join(__dirname, 'hermetic-android.sh');
const APPLICATION_ID = /^[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z][A-Za-z0-9_]*)+$/;
const NAME = /^[A-Za-z0-9_]+$/;
const BUNDLE_ID = /^[A-Za-z0-9.-]+$/;
const BUILD = /^[0-9]+(\.[0-9]+){0,2}$/;

class HermeticExportError extends Error {}

function fail(message) {
  throw new HermeticExportError(message);
}

/**
 * The environment of the build the export packages: the caller's, plus `options.env`, minus what could swap the shipped
 * JavaScript (ENTRY_FILE overrides the bundle's entry in React Native's bundling phase).
 */
function buildEnv(options) {
  const env = {...process.env, ...(options.env ?? {})};
  delete env.ENTRY_FILE;
  return env;
}

/**
 * The resolved inputs of an iOS export: the app root, the generated project's module name and the export's name,
 * bundle identifier and output folder. `bundleId` defaults to the manifest's `shell.ios.bundleIdentifier`.
 */
function resolveIos(options) {
  const {appRoot, name, out} = options;
  if (!appRoot) fail('appRoot is required');
  if (!name || !NAME.test(name)) fail(`name must be letters, digits and underscores: ${name ?? '(none)'}`);
  if (!out) fail('out is required');
  const manifest = readManifest(path.resolve(appRoot), {profiles: options.profiles ?? []});
  const bundleId = options.bundleId ?? manifest.shell.ios.bundleIdentifier;
  if (!bundleId || !BUNDLE_ID.test(bundleId)) fail(`invalid bundle identifier: ${bundleId ?? '(none)'}`);
  const build = String(options.build ?? 1);
  if (!BUILD.test(build)) fail(`invalid build number: ${build}`);
  if (options.jobs !== undefined && !/^[1-4]$/.test(String(options.jobs))) fail('jobs must be between 1 and 4');
  return {appRoot: manifest.appRoot, module: manifest.shell.name, name, bundleId, out: path.resolve(out), build, manifest};
}

/** hermetic-ios.sh's arguments for resolved inputs plus the pass-through options. */
function iosArgs(resolved, options = {}) {
  const args = ['--app', resolved.appRoot, '--module', resolved.module, '--name', resolved.name, '--bundle-id', resolved.bundleId, '--out', resolved.out, '--build', resolved.build];
  if (options.displayName) args.push('--display-name', options.displayName);
  if (options.dd) args.push('--dd', path.resolve(options.dd));
  if (options.work) args.push('--work', path.resolve(options.work));
  if (options.skipBuild) args.push('--skip-build');
  if (options.verify) args.push('--verify');
  if (options.jobs !== undefined) args.push('--jobs', String(options.jobs));
  return args;
}

/**
 * Makes `platform`/ and the pre-entry (`.astryx/`, the bundle root the export's JavaScript is built from) the
 * generator's: each written when it holds no generated file, left alone when it matches, refused when it drifted (a hand
 * edit to either would otherwise ship). A pre-entry missing files but with nothing edited or added is written again.
 * Returns the platform's state, 'written' or 'clean'.
 */
async function ensureShell(appRoot, platform, {profiles = []} = {}) {
  const run = {platforms: [platform], profiles};
  const probe = await shell.check(appRoot, run);
  const diff = probe.platforms[platform];
  if (!diff) fail(`the manifest generates no ${platform} project`);
  const entry = probe.entry;
  if (entry && (entry.changed.length || entry.extra.length)) {
    const lines = [...entry.changed.map(f => `${shell.ENTRY_DIR}/${f}: differs`), ...entry.extra.map(f => `${shell.ENTRY_DIR}/${f}: not generated`)];
    fail(`${shell.ENTRY_DIR}/ (the pre-entry) differs from what package.json generates; run \`astryx-react-native shell\` first:\n  ${lines.slice(0, 20).join('\n  ')}`);
  }
  if (entry && entry.missing.length) await shell.write(appRoot, {platforms: [shell.ENTRY_DIR], profiles});
  if (!fs.existsSync(path.join(appRoot, platform)) || diff.missing.length === diff.total) {
    await shell.write(appRoot, {...run, withEntry: false});
    return 'written';
  }
  if (diff.missing.length || diff.extra.length || diff.changed.length) {
    const lines = [...diff.missing.map(f => `${platform}/${f}: missing`), ...diff.changed.map(f => `${platform}/${f}: differs`), ...diff.extra.map(f => `${platform}/${f}: not generated`)];
    fail(`${platform}/ differs from what package.json generates; run \`astryx-react-native shell\` first:\n  ${lines.slice(0, 20).join('\n  ')}`);
  }
  return 'clean';
}

const ensureIosShell = (appRoot, options) => ensureShell(appRoot, 'ios', options);

/**
 * Runs the iOS export. Options: appRoot, name, out (required); bundleId, displayName, build, profiles, dd, work,
 * skipBuild, verify, jobs, env (extra environment, e.g. DEVELOPER_DIR), stdio (default 'inherit'), spawn (for tests).
 * Resolves to {status, resolved, args, shell}; status is the script's exit code (0 exported).
 */
async function exportIos(options) {
  if (process.platform !== 'darwin' && !options.spawn) fail('the iOS export needs macOS with Xcode');
  const resolved = resolveIos(options);
  const shellState = options.skipBuild ? 'skipped' : await ensureIosShell(resolved.appRoot, {profiles: options.profiles ?? []});
  const args = iosArgs(resolved, options);
  const spawn = options.spawn ?? spawnSync;
  const result = spawn('bash', [IOS_SCRIPT, ...args], {cwd: resolved.appRoot, stdio: options.stdio ?? 'inherit', env: buildEnv(options)});
  if (result.error) fail(`could not run ${path.basename(IOS_SCRIPT)}: ${result.error.message}`);
  return {status: result.status ?? 1, resolved, args, shell: shellState};
}

/** The resolved inputs of an Android export; `applicationId` defaults to the manifest's `shell.android.applicationId`. */
function resolveAndroid(options) {
  const {appRoot, name, out} = options;
  if (!appRoot) fail('appRoot is required');
  if (!name || !NAME.test(name)) fail(`name must be letters, digits and underscores: ${name ?? '(none)'}`);
  if (!out) fail('out is required');
  const manifest = readManifest(path.resolve(appRoot), {profiles: options.profiles ?? []});
  const applicationId = options.applicationId ?? manifest.shell.android.applicationId;
  if (!applicationId || !APPLICATION_ID.test(applicationId)) fail(`invalid application id: ${applicationId ?? '(none)'}`);
  const versionCode = String(options.versionCode ?? options.build ?? 1);
  if (!/^[1-9][0-9]{0,9}$/.test(versionCode)) fail(`invalid version code: ${versionCode}`);
  if (options.workers !== undefined && !/^[1-4]$/.test(String(options.workers))) fail('workers must be between 1 and 4');
  return {appRoot: manifest.appRoot, module: manifest.shell.name, name, applicationId, out: path.resolve(out), versionCode, manifest};
}

/** The Gradle Release build the Android export packages: arm64-v8a, the export's application id and version code. */
function androidGradleArgs(resolved, options = {}) {
  return [`-PastryxApplicationId=${resolved.applicationId}`, `-PastryxVersionCode=${resolved.versionCode}`, '-PreactNativeArchitectures=arm64-v8a', ...(options.workers ? [`--max-workers=${options.workers}`] : []), ':app:assembleRelease'];
}

/** hermetic-android.sh's arguments (its --app-dir mode: the app built above). */
function androidArgs(resolved, options = {}) {
  const args = ['--app-dir', resolved.appRoot, '--name', resolved.name, '--application-id', resolved.applicationId, '--out', resolved.out, '--version-code', resolved.versionCode];
  if (options.displayName) args.push('--display-name', options.displayName);
  if (options.work) args.push('--work', path.resolve(options.work));
  if (options.verify) args.push('--verify');
  if (options.workers !== undefined) args.push('--workers', String(options.workers));
  return args;
}

/**
 * Runs the Android export: shell check, `sh gradlew … :app:assembleRelease` in android/ (unless skipBuild), then
 * hermetic-android.sh. Needs JAVA_HOME (JDK 17) and ANDROID_HOME. Options as exportIos, plus applicationId,
 * versionCode, workers. Resolves to {status, resolved, args, shell}.
 */
async function exportAndroid(options) {
  if (!fs.existsSync(ANDROID_SCRIPT)) fail('this version of the platform package has no hermetic Android export (platform/shell/hermetic-android.sh)');
  const resolved = resolveAndroid(options);
  const spawn = options.spawn ?? spawnSync;
  const env = buildEnv(options);
  const stdio = options.stdio ?? 'inherit';
  let shellState = 'skipped';
  if (!options.skipBuild) {
    shellState = await ensureShell(resolved.appRoot, 'android', {profiles: options.profiles ?? []});
    // Through sh, as the package's other local Gradle calls run it. ensureShell has already refused a wrapper that is not 0755.
    const gradle = spawn('sh', [path.join(resolved.appRoot, 'android', 'gradlew'), ...androidGradleArgs(resolved, options)], {cwd: path.join(resolved.appRoot, 'android'), stdio, env});
    if (gradle.error) fail(`could not run gradlew: ${gradle.error.message}`);
    if (gradle.status !== 0) return {status: gradle.status ?? 1, resolved, args: [], shell: shellState, failed: 'gradle'};
  }
  const args = androidArgs(resolved, options);
  const result = spawn('bash', [ANDROID_SCRIPT, ...args], {cwd: resolved.appRoot, stdio, env});
  if (result.error) fail(`could not run ${path.basename(ANDROID_SCRIPT)}: ${result.error.message}`);
  return {status: result.status ?? 1, resolved, args, shell: shellState};
}

module.exports = {buildEnv, exportIos, exportAndroid, resolveIos, resolveAndroid, iosArgs, androidArgs, androidGradleArgs, ensureShell, ensureIosShell, HermeticExportError, IOS_SCRIPT, ANDROID_SCRIPT};
