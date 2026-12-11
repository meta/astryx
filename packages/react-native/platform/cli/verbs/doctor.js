// Copyright (c) Meta Platforms, Inc. and affiliates.

// `astryx-react-native doctor [--app <dir>] [--platform ios|android] [--port <n>] [--json]`: what an app on the platform
// needs from this machine and this checkout, one line per item with the fix. Exit 0 when every item passes (an item
// marked skip or warn does not count), 1 when one fails, 2 on a usage error. The host app's reachability for Preview
// is not checked (network).
//
// Items: Node against the package's engines; npm or yarn; the peer dependencies installed in the app at their declared
// ranges; the app's astryx.shell manifest (the generator's own validation); the generated ios/ and android/ against the
// manifest (shell --check); the committed Podfile lock (shell/ios/Podfile.lock); Xcode and CocoaPods (macOS only);
// JDK 17 (JAVA_HOME or java on PATH) and the Android SDK (ANDROID_HOME or ANDROID_SDK_ROOT); the Metro port; the project files and toolchain `create`
// writes (the React Native CLI, metro.config.js, the Babel preset and the import rewrite named in babel.config.js, at the create verb's pinned
// versions when it ships); for an app with its own native projects, the platform's declarations applied to them (the
// apply verb's check when it ships); old Android meta-data names once the package has renamed them; the capabilities the
// app's source uses (a component whose native half lives in a capability the app leaves unlinked fails, with the line
// to add).
'use strict';

const fs = require('fs');
const path = require('path');

const {UsageError, defaultIo} = require('../io');
const semver = require('../semver');
const {PACKAGE_MANAGERS, appCommands, detectPackageManager} = require('../packageManager');
const manifest = require('../../shell/manifest');
const shell = require('../../shell/index');
const capabilityUse = require('../capabilityUse');

const PACKAGE = require('../../../package.json');
const babelConfig = require('../../../babel/config');
const DEFAULT_METRO_PORT = 8081;
/** `--scope`: `preview` checks only what Astryx Preview needs; the native build items become informational. */
const SCOPES = ['preview'];
/** The items only a native build needs (Preview runs the project's JavaScript in the host app). */
const NATIVE_BUILD_ITEMS = new Set(['ios-tools', 'jdk', 'android-sdk', 'shells', 'seed-lock', 'apply', 'meta-data-names', 'manifest', 'capability-use']);
const PREVIEW_NOTE = 'not needed for Astryx Preview (the host app runs your JavaScript; only a native build needs it)';
const JDK_RANGE = '>=17.0.0';

const USAGE = `Usage: doctor [--app <dir>] [--platform ios|android] [--scope preview] [--port <n>] [--json]

  doctor            check this machine and the app for what the platform needs; one line per item with its fix
  --app             the app folder (default: the nearest package.json above the working directory)
  --platform        the one platform you build: the other platform's toolchain items are skipped. Without it both
                    are checked, and a toolchain that is wholly absent is a warning, not a failure (a Mac set up for
                    iOS only); a toolchain partly there (a JDK but no SDK) fails
  --scope preview   only what Astryx Preview needs (the host app runs your JavaScript; no native build): the native
                    build items (Xcode and CocoaPods, the JDK and the Android SDK, the generated shells, the Podfile lock,
                    applied declarations) are informational ("info"), never a failure
  --port            the Metro port to test (default RCT_METRO_PORT from the environment, else ${DEFAULT_METRO_PORT})
  --json            print the items as JSON ({version, app, ok, checks: [{id, label, status, detail, fix}]})

  Items print as "ok", "FAIL" (exit 1, the fix follows), "warn" (optional; the fix follows), "info" (under --scope:
  outside what that scope needs; the fix follows) or "skip" (not on this OS, outside --platform, or not for this app).
`;

function parse(argv) {
  const options = {app: null, port: null, json: false, platform: null, scope: null};
  const args = [...argv];
  while (args.length) {
    const arg = args.shift();
    const value = () => {
      if (!args.length || args[0].startsWith('--')) throw new UsageError(`${arg} needs a value`);
      return args.shift();
    };
    if (arg === '--app') options.app = value();
    else if (arg === '--platform') {
      const platform = value();
      if (!shell.PLATFORMS.includes(platform)) throw new UsageError(`--platform ${platform}: ios or android`);
      options.platform = platform;
    } else if (arg === '--port') {
      const port = Number(value());
      if (!Number.isInteger(port) || port < 1 || port > 65535) throw new UsageError('--port needs a TCP port number');
      options.port = port;
    } else if (arg === '--scope') {
      const scope = value();
      if (!SCOPES.includes(scope)) throw new UsageError(`--scope ${scope}: ${SCOPES.join(' or ')}`);
      options.scope = scope;
    } else if (arg === '--json') options.json = true;
    else throw new UsageError(`unknown argument ${arg}`);
  }
  return options;
}

// ---- Probes -----------------------------------------------------------------------------------------------------------

/** Runs a tool for its version line; `{found, output}` where output is the trimmed first line of stdout or stderr. */
function probe(io, command, args = ['--version'], {env} = {}) {
  let result;
  try {
    result = io.spawnSync(command, args, {encoding: 'utf8', env: env ?? io.env, stdio: ['ignore', 'pipe', 'pipe']});
  } catch (error) {
    return {found: false, output: error.message};
  }
  if (!result || result.error || result.status !== 0) return {found: false, output: (result?.error?.message ?? String(result?.stderr ?? '')).trim()};
  const output = `${result.stdout ?? ''}\n${result.stderr ?? ''}`.split('\n').map(line => line.trim()).find(Boolean) ?? '';
  return {found: true, output};
}

const item = (id, label, status, detail, fix = null) => ({id, label, status, detail, ...(fix ? {fix} : {})});
const ok = (id, label, detail) => item(id, label, 'ok', detail);
const fail = (id, label, detail, fix) => item(id, label, 'fail', detail, fix);
const warn = (id, label, detail, fix) => item(id, label, 'warn', detail, fix);
const skip = (id, label, detail) => item(id, label, 'skip', detail);
const info = (id, label, detail, fix = null) => item(id, label, 'info', detail, fix);

/** The app's package.json, parsed, or null (an item then reports the missing app). */
function findApp(io, options) {
  const from = options.app ? path.resolve(io.cwd(), options.app) : io.cwd();
  if (options.app) return fs.existsSync(path.join(from, 'package.json')) ? from : null;
  try {
    return manifest.findAppRoot(from);
  } catch {
    return null;
  }
}

/** The app's package.json, parsed, or null. */
function readAppJson(appRoot) {
  if (!appRoot) return null;
  try {
    return JSON.parse(fs.readFileSync(path.join(appRoot, 'package.json'), 'utf8'));
  } catch {
    return null;
  }
}

/** The installed version of a package as the app resolves it: node_modules at the app, then each folder above. */
function installedVersion(appRoot, name) {
  let dir = appRoot;
  for (;;) {
    const file = path.join(dir, 'node_modules', name, 'package.json');
    if (fs.existsSync(file)) {
      try {
        return JSON.parse(fs.readFileSync(file, 'utf8')).version ?? null;
      } catch {
        return null;
      }
    }
    const parent = path.dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
}

function checkNode(io) {
  const range = PACKAGE.engines?.node ?? '*';
  const version = String(io.nodeVersion).replace(/^v/, '');
  return semver.satisfies(version, range)
    ? ok('node', 'Node', `${version} (${range})`)
    : fail('node', 'Node', `${version} is outside ${range}`, `install Node ${range} (nodejs.org, or your version manager) and run again`);
}

/** The package managers on PATH (npm, pnpm, yarn) and the one the app uses (../packageManager.js: its lockfile, its packageManager field). */
function checkPackageManager(io, appRoot = null) {
  const label = 'npm, pnpm or yarn';
  const probes = Object.fromEntries(PACKAGE_MANAGERS.map(name => [name, probe(io, name)]));
  const found = PACKAGE_MANAGERS.filter(name => probes[name].found).map(name => `${name} ${probes[name].output}`);
  if (!found.length) return fail('package-manager', label, 'none is on PATH', 'install Node with npm (nodejs.org), or pnpm or yarn, and open a new terminal');
  if (!appRoot) return ok('package-manager', label, found.join(', '));
  const app = detectPackageManager(appRoot, {env: io.env});
  const decided = app.source === 'default' ? ' (no lockfile yet: the default)' : app.source.endsWith(' packageManager') ? ' (package.json packageManager)' : ` (${path.basename(app.source)})`;
  const uses = `the app uses ${app.name}${decided}`;
  if (app.source !== 'default' && !probes[app.name].found) return warn('package-manager', label, `${found.join(', ')}; ${uses}, which is not on PATH`, `install ${app.name} (corepack enable, or its own installer) and open a new terminal`);
  return ok('package-manager', label, `${found.join(', ')}; ${uses}`);
}

function checkPeers(appRoot, {env = process.env} = {}) {
  const peers = PACKAGE.peerDependencies ?? {};
  const optional = new Set(Object.entries(PACKAGE.peerDependenciesMeta ?? {}).filter(([, meta]) => meta?.optional).map(([name]) => name));
  if (!appRoot) return fail('peers', 'Peer dependencies', 'no app to check', 'run from the app folder or pass --app <dir>');
  const missing = [];
  const wrong = [];
  const fine = [];
  for (const [name, range] of Object.entries(peers)) {
    const version = installedVersion(appRoot, name);
    if (version === null) {
      if (!optional.has(name)) missing.push(`${name}@"${range}"`);
      continue;
    }
    if (semver.satisfies(version, range)) fine.push(`${name} ${version}`);
    else wrong.push({name, version, range});
  }
  if (!missing.length && !wrong.length) return ok('peers', 'Peer dependencies', `${fine.join(', ')}${fine.length < Object.keys(peers).length ? ` (optional ones not installed: ${Object.keys(peers).filter(name => !fine.some(entry => entry.startsWith(`${name} `))).join(', ')})` : ''}`);
  const detail = [...missing.map(entry => `${entry.split('@"')[0]} is not installed`), ...wrong.map(({name, version, range}) => `${name} ${version} is outside ${range}`)].join('; ');
  const install = [...missing, ...wrong.map(({name, range}) => `${name}@"${range}"`)].join(' ');
  return fail('peers', 'Peer dependencies', detail, `${appCommands(appRoot, {env}).add} ${install} in the app`);
}

// ---- The project files and toolchain `create` writes -----------------------------------------------------------------

/** The create verb's pinned versions when that verb ships (`VERSIONS`, name → version or range); null otherwise. */
function createVersions() {
  const file = path.join(__dirname, 'create.js');
  if (!fs.existsSync(file)) return null;
  const create = require(file);
  return create.VERSIONS && typeof create.VERSIONS === 'object' ? create.VERSIONS : null;
}

/** A devDependency the template pins: installed in the app, and at the pinned version when the create verb says one. */
function checkToolPackage(appRoot, id, label, name, {versions = createVersions(), fix, env = process.env}) {
  if (!appRoot) return fail(id, label, 'no app to check', 'run from the app folder or pass --app <dir>');
  const installed = installedVersion(appRoot, name);
  const pinned = typeof versions?.[name] === 'string' ? versions[name] : null;
  const spec = pinned ? `${name}@${JSON.stringify(pinned)}` : name;
  const pm = appCommands(appRoot, {env});
  if (installed === null) return fail(id, label, `${name} is not installed`, `${pm.addDev} ${spec} in the app${fix ? `; ${fix}` : ''}`);
  if (pinned && semver.validRange(pinned) && !semver.satisfies(installed, pinned)) return fail(id, label, `${name} ${installed} is not the template's ${pinned}`, `${pm.addDev} ${spec} in the app`);
  return ok(id, label, `${name} ${installed}`);
}

function checkReactNativeCli(appRoot, versions) {
  return checkToolPackage(appRoot, 'rn-cli', 'React Native CLI', '@react-native-community/cli', {versions});
}

function checkMetroConfig(appRoot) {
  const label = 'metro.config.js';
  if (!appRoot) return fail('metro-config', label, 'no app to check', 'run from the app folder or pass --app <dir>');
  const file = path.join(appRoot, 'metro.config.js');
  if (!fs.existsSync(file)) return fail('metro-config', label, 'absent at the app root', 'add metro.config.js (`const {getDefaultConfig} = require("@react-native/metro-config"); module.exports = getDefaultConfig(__dirname);`) — `astryx-react-native create` writes it');
  return ok('metro-config', label, 'present');
}

function checkBabelPreset(appRoot, versions) {
  const label = 'Babel preset';
  const preset = checkToolPackage(appRoot, 'babel-preset', label, '@react-native/babel-preset', {versions});
  if (preset.status !== 'ok') return preset;
  const file = path.join(appRoot, 'babel.config.js');
  if (!fs.existsSync(file)) return fail('babel-preset', label, `${preset.detail}; babel.config.js is absent at the app root`, 'add babel.config.js with `presets: ["module:@react-native/babel-preset"]`');
  const text = fs.readFileSync(file, 'utf8');
  if (!/module:@react-native\/babel-preset|@react-native\/babel-preset/.test(text)) return fail('babel-preset', label, `${preset.detail}; babel.config.js does not name it`, 'set `presets: ["module:@react-native/babel-preset"]` in babel.config.js');
  return ok('babel-preset', label, `${preset.detail}, named in babel.config.js`);
}

/**
 * The package's Babel import rewrite (`@astryxdesign/react-native/babel`): without it every import from the package
 * root bundles the whole catalog. A warning, not a failure — the app runs either way, bigger.
 */
function checkImportRewrite(appRoot) {
  const label = 'Import rewrite';
  if (!appRoot) return fail('import-rewrite', label, 'no app to check', 'run from the app folder or pass --app <dir>');
  const file = path.join(appRoot, 'babel.config.js');
  if (!fs.existsSync(file)) return skip('import-rewrite', label, 'no babel.config.js (see the Babel preset item)');
  const text = fs.readFileSync(file, 'utf8');
  if (babelConfig.hasImportRewrite(text)) return ok('import-rewrite', label, `${babelConfig.IMPORT_REWRITE_PLUGIN} in babel.config.js`);
  const cost = babelConfig.importRewriteCost();
  const mb = bytes => `${(bytes / 1048576).toFixed(1)} MB`;
  const numbers = cost ? ` (a one-button app bundles ${mb(cost.withoutBytes)} of JavaScript instead of ${mb(cost.withBytes)})` : '';
  return warn('import-rewrite', label, `babel.config.js does not load ${babelConfig.IMPORT_REWRITE_PLUGIN}: every import from the package root bundles the whole catalog${numbers}`, `add plugins: ['${babelConfig.IMPORT_REWRITE_PLUGIN}'] to babel.config.js`);
}

// ---- Renamed Android meta-data names --------------------------------------------------------------------------------

const OLD_META_DATA_PREFIXES = ['org.astryx.exploration.platform', 'org.astryx.exploration.auth'];

/**
 * The platform's current meta-data prefix, from the names the shell generator declares. While those still start with
 * the old prefix the rename has not shipped and the item does not apply (null).
 */
function currentMetaDataPrefix(declared = manifest.DECLARED_META_DATA) {
  const first = declared?.[0];
  if (typeof first !== 'string' || OLD_META_DATA_PREFIXES.some(prefix => first.startsWith(prefix))) return null;
  return first.replace(/\.[^.]+$/, '');
}

/**
 * Old `org.astryx.exploration.*` meta-data names in the app's own `astryx` block, or in a hand-kept
 * android/app/src/main/AndroidManifest.xml (an app without astryx.shell): read for one minor, then gone.
 */
function checkMetaDataNames(appRoot, {prefix = currentMetaDataPrefix(), app = null} = {}) {
  const label = 'Android meta-data names';
  if (!prefix) return null; // the rename has not shipped in this package: nothing to say
  if (!appRoot) return null;
  const json = app ?? (() => {
    try {
      return JSON.parse(fs.readFileSync(path.join(appRoot, 'package.json'), 'utf8'));
    } catch {
      return null;
    }
  })();
  const found = [];
  const text = json?.astryx ? JSON.stringify(json.astryx) : '';
  for (const old of OLD_META_DATA_PREFIXES) if (text.includes(old)) found.push(`package.json astryx block: ${old}.*`);
  if (!json?.astryx?.shell) {
    const file = path.join(appRoot, 'android', 'app', 'src', 'main', 'AndroidManifest.xml');
    if (fs.existsSync(file)) {
      const xml = fs.readFileSync(file, 'utf8');
      for (const old of OLD_META_DATA_PREFIXES) if (xml.includes(old)) found.push(`android/app/src/main/AndroidManifest.xml: ${old}.*`);
    }
  }
  if (!found.length) return ok('meta-data-names', label, `none of the old org.astryx.exploration.* names (current: ${prefix}.*)`);
  return warn('meta-data-names', label, found.join('; '), `rename to ${prefix}.* before 0.8.0 (the old names are read for one minor with a warning in logcat)`);
}

// ---- An app with its own native projects (apply) -----------------------------------------------------------------------

/** The apply verb's module when it ships; null otherwise. */
function applyModule() {
  const file = path.join(__dirname, 'apply.js');
  if (!fs.existsSync(file)) return null;
  const apply = require(file);
  return typeof apply.checkApply === 'function' ? apply : null;
}

/**
 * For an app that keeps its own ios/ and android/ (no astryx.shell): the platform's declarations are applied to them
 * (`apply --check`). Skipped for a generated-shell app and when neither folder exists; absent until the apply verb ships.
 */
async function checkApplied(appRoot, hasShellBlock, apply = applyModule()) {
  const label = 'Declarations applied to ios/ and android/';
  if (!apply) return null;
  if (!appRoot) return fail('apply', label, 'no app to check', 'run from the app folder or pass --app <dir>');
  if (hasShellBlock) return skip('apply', label, 'this app generates its native shell (astryx.shell)');
  const platforms = shell.PLATFORMS.filter(platform => fs.existsSync(path.join(appRoot, platform)));
  if (!platforms.length) return skip('apply', label, 'no ios/ or android/ folder');
  let result;
  try {
    result = await apply.checkApply(appRoot, platforms);
  } catch (error) {
    return fail('apply', label, error.message, 'run `astryx-react-native apply --check` for the detail');
  }
  if (result.clean) return ok('apply', label, `${platforms.join(' and ')} carry the declarations${result.notes?.length ? ` (${result.notes.join('; ')})` : ''}`);
  const differing = result.differing.map(entry => `${entry.file} ${entry.state}`);
  return fail('apply', label, `${differing.length} file${differing.length === 1 ? '' : 's'} (${differing.slice(0, 3).join(', ')}${differing.length > 3 ? ', …' : ''})`, 'run `astryx-react-native apply` to write them');
}

/**
 * The capabilities the app's source uses against the ones it links: every import of the package is matched against
 * the generated component → capability map (component-capabilities.json); a component whose native half lives in an
 * unlinked capability fails with the exact line to add.
 */
function checkCapabilityUse(appRoot, {map} = {}) {
  const label = 'Capabilities in use';
  const result = capabilityUse.checkCapabilityUse(appRoot, readAppJson(appRoot), map === undefined ? {} : {map});
  if (!result) return null;
  return item('capability-use', label, result.status, result.detail, result.fix ?? null);
}

function checkManifest(io, appRoot) {
  if (!appRoot) return {item: fail('manifest', 'astryx.shell manifest', 'no package.json at or above the working directory', 'run from the app folder or pass --app <dir>'), manifest: null};
  try {
    const read = manifest.readManifest(appRoot);
    return {item: ok('manifest', 'astryx.shell manifest', `${read.shell.name} (${path.relative(io.cwd(), path.join(appRoot, 'package.json')) || 'package.json'})`), manifest: read};
  } catch (error) {
    return {item: fail('manifest', 'astryx.shell manifest', error.message.replace(/^.*? shell: /, ''), 'fix astryx.shell in the app\'s package.json (platform/shell/manifest.d.ts describes every key)'), manifest: null};
  }
}

async function checkGeneratedShells(appRoot, valid) {
  const label = 'Generated ios/ and android/';
  if (!appRoot || !valid) return fail('shells', label, 'not checked: the manifest did not read', 'fix the manifest first');
  const absent = shell.PLATFORMS.filter(platform => !fs.existsSync(path.join(appRoot, platform)));
  if (absent.length === shell.PLATFORMS.length) return fail('shells', label, 'not generated yet', 'run `astryx-react-native shell`');
  let result;
  try {
    result = await shell.check(appRoot, {platforms: shell.PLATFORMS.filter(platform => !absent.includes(platform))});
  } catch (error) {
    return fail('shells', label, error.message.replace(/^.*? shell: /, ''), `install the app's dependencies (${appCommands(appRoot).install}), then run \`astryx-react-native shell --check\``);
  }
  const drift = Object.entries(result.platforms).flatMap(([platform, diff]) => [...diff.missing, ...diff.changed, ...diff.extra].map(file => `${platform}/${file}`));
  const lock = Object.entries(result.platforms).flatMap(([platform, diff]) => diff.lock.map(file => `${platform}/${file}`));
  if (!drift.length && !lock.length) return ok('shells', label, `match package.json${absent.length ? ` (${absent.join(', ')}/ not generated: run \`astryx-react-native shell --platform ${absent[0]}\` for it)` : ''}`);
  const detail = [drift.length ? `${drift.length} file${drift.length === 1 ? '' : 's'} differ (${drift.slice(0, 3).join(', ')}${drift.length > 3 ? ', …' : ''})` : null, lock.length ? `${lock.join(', ')} differs from the committed lock` : null].filter(Boolean).join('; ');
  return fail('shells', label, detail, drift.length ? 'run `astryx-react-native shell` to regenerate (then `shell --save-lock` if the lock changed on purpose)' : 'run `astryx-react-native shell --save-lock` to keep the lock, or restore the committed one and run pod install again');
}

function checkSeedLock(appRoot) {
  const label = 'Committed Podfile lock';
  if (!appRoot) return fail('seed-lock', label, 'no app to check', 'run from the app folder or pass --app <dir>');
  const lock = path.join(appRoot, shell.ASSETS_DIR, 'ios', 'Podfile.lock');
  if (fs.existsSync(lock)) return ok('seed-lock', label, `${shell.ASSETS_DIR}/ios/Podfile.lock`);
  // A new app has no lock to commit until its first pod install: a pointer, not a failure. Once ios/Podfile.lock
  // exists and the committed copy does not, a fresh clone would resolve pods anew — that fails.
  const generated = fs.existsSync(path.join(appRoot, 'ios', 'Podfile.lock'));
  const detail = `${shell.ASSETS_DIR}/ios/Podfile.lock is absent${generated ? ': a fresh clone resolves pods anew' : ' (no pod install yet)'}`;
  const fix = generated ? 'run `astryx-react-native shell --save-lock` to commit ios/Podfile.lock' : 'run pod install in ios/, then `astryx-react-native shell --save-lock`';
  return generated ? fail('seed-lock', label, detail, fix) : warn('seed-lock', label, detail, fix);
}

/** Outside `--platform`, a platform's toolchain item is skipped. */
function scoped(item, platform, scope) {
  if (scope && scope !== platform) return skip(item.id, item.label, `outside --platform ${scope}`);
  return item;
}

function checkIos(io, scope) {
  const label = 'iOS: Xcode and CocoaPods';
  if (io.platform !== 'darwin') return skip('ios-tools', label, 'not on this OS');
  if (scope && scope !== 'ios') return skip('ios-tools', label, `outside --platform ${scope}`);
  const xcode = probe(io, 'xcodebuild', ['-version']);
  const pods = probe(io, 'pod', ['--version']);
  if (xcode.found && pods.found) return ok('ios-tools', label, `${xcode.output}, CocoaPods ${pods.output}`);
  const missing = [!xcode.found ? 'Xcode (xcodebuild)' : null, !pods.found ? 'CocoaPods (pod)' : null].filter(Boolean);
  const fixes = [!xcode.found ? 'install Xcode from the App Store and run `sudo xcode-select -s /Applications/Xcode.app`' : null, !pods.found ? 'install CocoaPods (`sudo gem install cocoapods`, or Homebrew)' : null].filter(Boolean);
  // With no scope, a Mac with no iOS tooling at all is set up for Android only: a warning, not a failure.
  if (!xcode.found && !pods.found && !scope) return warn('ios-tools', label, 'not set up for iOS (neither found)', `${fixes.join('; ')} — or pass --platform android to scope this check`);
  return fail('ios-tools', label, `${missing.join(' and ')} not found`, fixes.join('; '));
}

function checkJdk(io) {
  const label = 'Android: JDK 17';
  let home = io.env.JAVA_HOME;
  let source = home ? `JAVA_HOME=${home}` : 'java on PATH';
  if (!home && io.platform === 'darwin') {
    // The macOS JDK selector, as the Android build scripts use it when JAVA_HOME is unset.
    const selector = probe(io, '/usr/libexec/java_home', []);
    if (selector.found && selector.output) {
      home = selector.output;
      source = `/usr/libexec/java_home → ${home}`;
    }
  }
  const java = home ? path.join(home, 'bin', 'java') : 'java';
  if (home && !fs.existsSync(java)) return fail('jdk', label, `${source} has no bin/java`, 'point JAVA_HOME at a JDK 17 install (or unset it to use java on PATH)');
  const result = probe(io, java, ['-version']);
  if (!result.found) return fail('jdk', label, home ? `${java} did not run` : 'java is not on PATH and JAVA_HOME is unset', 'install JDK 17 (Temurin, Zulu or Homebrew `openjdk@17`) and set JAVA_HOME to it');
  const match = /version "(\d+)(?:\.(\d+))?(?:\.(\d+))?/.exec(result.output) ?? /(\d+)(?:\.(\d+))?(?:\.(\d+))?/.exec(result.output);
  const version = match ? `${match[1]}.${match[2] ?? 0}.${match[3] ?? 0}` : null;
  if (!version) return fail('jdk', label, `could not read a version from "${result.output}"`, 'install JDK 17 and set JAVA_HOME to it');
  if (!semver.satisfies(version, JDK_RANGE)) return fail('jdk', label, `${version} (${source}) is below 17`, 'install JDK 17 and set JAVA_HOME to it');
  return ok('jdk', label, `${version} (${source})`);
}

function checkAndroidSdk(io) {
  const label = 'Android: SDK';
  const home = io.env.ANDROID_HOME ?? io.env.ANDROID_SDK_ROOT;
  if (!home) return fail('android-sdk', label, 'ANDROID_HOME (or ANDROID_SDK_ROOT) is unset', 'install the Android SDK (Android Studio, or the command-line tools) and export ANDROID_HOME=<sdk folder>');
  if (!fs.existsSync(home)) return fail('android-sdk', label, `${home} does not exist`, 'export ANDROID_HOME to the SDK folder Android Studio installed (its SDK Manager shows the path)');
  const parts = ['platform-tools', 'platforms', 'build-tools'].filter(part => fs.existsSync(path.join(home, part)));
  if (parts.length < 2) return fail('android-sdk', label, `${home} holds ${parts.length ? parts.join(', ') : 'no SDK folders'}`, 'open Android Studio\'s SDK Manager and install a platform and the build tools');
  return ok('android-sdk', label, `${home} (${parts.join(', ')})`);
}

/**
 * Android Preview gives every project its own WebView profile (androidx.webkit `ProfileStore`: the project's cookies and
 * storage stay apart from the app's), so the host refuses to start a project when the device's Android System WebView
 * lacks `MULTI_PROFILE` support — the stock API 30 emulator image's WebView 83 does, API 33 and later images are known
 * good. With adb and exactly one device or emulator connected, this reads the WebView provider's version
 * (`dumpsys webviewupdate`) and fails on a version known not to support it; without adb or a device it says what the
 * host checks (an info line), never a failure — the device is optional for `doctor`. The host's own check is the truth:
 * a version here is a proxy, so an unknown version passes with the requirement stated.
 */
const WEBVIEW_KNOWN_BAD_MAX = 83;
/** The newest WebView Preview was measured to start on (the API 36 image, 11-12): at or above it the item is ok. */
const WEBVIEW_KNOWN_GOOD_MIN = 133;
const WEBVIEW_REQUIREMENT = 'Preview refuses to start when the WebView lacks multi-profile support (each project gets its own cookies and storage)';
function checkAndroidWebView(io) {
  const label = 'Android: System WebView (Preview)';
  const home = io.env.ANDROID_HOME ?? io.env.ANDROID_SDK_ROOT;
  const adb = home && fs.existsSync(path.join(home, 'platform-tools', 'adb')) ? path.join(home, 'platform-tools', 'adb') : 'adb';
  const run = args => {
    const result = io.spawnSync(adb, args, {encoding: 'utf8', timeout: 8000, stdio: ['ignore', 'pipe', 'pipe']});
    return result.error || result.status !== 0 ? null : String(result.stdout || '');
  };
  const devices = run(['devices']);
  const connectFix = 'connect one device or emulator (adb devices) and run doctor again; the stock API 30 emulator image\u2019s WebView 83 lacks multi-profile support, API 33 and later images have it';
  if (devices === null) return info('android-webview', label, `adb is not available. ${WEBVIEW_REQUIREMENT}`, connectFix);
  const serials = devices.split('\n').slice(1).map(line => line.trim()).filter(line => /\tdevice$/.test(line)).map(line => line.split('\t')[0]);
  if (serials.length === 0) return info('android-webview', label, `no device or emulator connected. ${WEBVIEW_REQUIREMENT}`, connectFix);
  if (serials.length > 1) return info('android-webview', label, `${serials.length} devices connected`, 'run doctor with one device connected to read its WebView');
  // `dumpsys webviewupdate` names the current provider and its version; the package dump is the fallback.
  const update = run(['-s', serials[0], 'shell', 'dumpsys', 'webviewupdate']);
  // "Current WebView package (name, version): (com.google.android.webview, 139.0.7258.158)"
  let found = update && /Current WebView package[^:\n]*:\s*\(?([\w.]+),\s*(\d+)(\.[\d.]+)?\)?/i.exec(update);
  let provider = found ? found[1] : null;
  let version = found ? {major: Number(found[2]), text: `${found[2]}${found[3] ?? ''}`} : null;
  if (!version) {
    for (const name of ['com.google.android.webview', 'com.android.webview', 'com.android.chrome']) {
      const dump = run(['-s', serials[0], 'shell', 'dumpsys', 'package', name]);
      const match = dump && /versionName=(\d+)(\.[\d.]+)?/.exec(dump);
      if (match) {
        version = {major: Number(match[1]), text: `${match[1]}${match[2] ?? ''}`};
        provider = name;
        break;
      }
    }
  }
  if (!version) return info('android-webview', label, `${serials[0]}: no WebView provider reported. ${WEBVIEW_REQUIREMENT}`, 'check the device\u2019s Android System WebView (Settings > Apps) is installed and enabled');
  if (version.major <= WEBVIEW_KNOWN_BAD_MAX) return fail('android-webview', label, `${serials[0]}: ${provider} ${version.text} lacks multi-profile support, so Preview refuses to start${version.major === WEBVIEW_KNOWN_BAD_MAX ? ' (the stock API 30 image ships this one)' : ''}`, 'update Android System WebView from Play, or use a recent emulator image (API 33 or later; tested: Preview starts on WebView 133)');
  // Tested: Preview starts on 133 (API 36); 69 and 83 lack the feature. Between them nothing is measured, so the item
  // says "unverified" rather than ok — the host's own feature check decides on the device.
  if (version.major >= WEBVIEW_KNOWN_GOOD_MIN) return ok('android-webview', label, `${serials[0]}: ${provider} ${version.text} (Preview tested to start on WebView ${WEBVIEW_KNOWN_GOOD_MIN})`);
  return info('android-webview', label, `${serials[0]}: ${provider} ${version.text} — unverified for Preview (tested: starts on ${WEBVIEW_KNOWN_GOOD_MIN}; ${WEBVIEW_KNOWN_BAD_MAX} and older lack the feature). ${WEBVIEW_REQUIREMENT}`, 'if the host app refuses to start a project with a WebView message, update Android System WebView from Play (or use a recent emulator image, API 33 or later)');
}

/** The two Android items under the scope rule: skipped outside --platform android; both absent with no scope → warnings. */
function androidToolchain(io, scope) {
  const items = [checkJdk(io), checkAndroidSdk(io)].map(item => scoped(item, 'android', scope));
  if (scope) return items;
  const [jdk, sdk] = items;
  const nothing = jdk.status === 'fail' && sdk.status === 'fail' && /not on PATH and JAVA_HOME is unset/.test(jdk.detail) && /is unset/.test(sdk.detail);
  if (!nothing) return items;
  return items.map(item => warn(item.id, item.label, `not set up for Android (${item.detail})`, `${item.fix} — or pass --platform ios to scope this check`));
}

async function checkMetroPort(io, port) {
  const label = `Metro port ${port}`;
  const free = await io.portFree(port);
  return free ? ok('metro-port', label, 'free') : fail('metro-port', label, 'something is listening on it (a Metro already running, or another server)', `stop it, or run Metro on another port (RCT_METRO_PORT=<n>, \`--port <n>\`) and pass the same port to the app`);
}

// ---- The run ----------------------------------------------------------------------------------------------------------

/** Every item, in print order. */
async function diagnose(io, options = {}) {
  const appRoot = findApp(io, options);
  const port = options.port ?? (Number.isInteger(Number(io.env.RCT_METRO_PORT)) && Number(io.env.RCT_METRO_PORT) > 0 ? Number(io.env.RCT_METRO_PORT) : DEFAULT_METRO_PORT);
  const read = checkManifest(io, appRoot);
  const hasShellBlock = readAppJson(appRoot)?.astryx?.shell !== undefined;
  const versions = options.versions === undefined ? createVersions() : options.versions;
  const checks = [
    checkNode(io),
    checkPackageManager(io, appRoot),
    checkPeers(appRoot, {env: io.env}),
    checkReactNativeCli(appRoot, versions),
    checkMetroConfig(appRoot),
    checkBabelPreset(appRoot, versions),
    checkImportRewrite(appRoot),
    read.item,
    checkCapabilityUse(appRoot, options.capabilityMap === undefined ? {} : {map: options.capabilityMap}),
    await checkGeneratedShells(appRoot, read.manifest !== null),
    await checkApplied(appRoot, hasShellBlock, options.apply === undefined ? applyModule() : options.apply),
    checkSeedLock(appRoot),
    checkMetaDataNames(appRoot, options.metaDataPrefix === undefined ? {} : {prefix: options.metaDataPrefix}),
    checkIos(io, options.platform ?? null),
    ...androidToolchain(io, options.platform ?? null),
    scoped(checkAndroidWebView(io), 'android', options.platform ?? null),
    await checkMetroPort(io, port),
  ].filter(Boolean); // an item that does not apply in this build of the package is left out
  if (options.scope === 'preview') {
    for (let i = 0; i < checks.length; i++) {
      const check = checks[i];
      if (NATIVE_BUILD_ITEMS.has(check.id) && (check.status === 'fail' || check.status === 'warn')) checks[i] = {...item(check.id, check.label, 'info', `${check.detail} — ${PREVIEW_NOTE}`), ...(check.fix ? {fix: check.fix} : {})};
    }
  }
  return {version: PACKAGE.version, app: appRoot, ok: checks.every(check => check.status !== 'fail'), checks};
}

const MARK = {ok: 'ok  ', fail: 'FAIL', warn: 'warn', skip: 'skip', info: 'info'};

function format(report) {
  const lines = report.checks.map(check => `${MARK[check.status]}  ${check.label}: ${check.detail}${check.fix ? `\n      → ${check.fix}` : ''}`);
  const failed = report.checks.filter(check => check.status === 'fail').length;
  lines.push(failed ? `doctor: ${failed} item${failed === 1 ? '' : 's'} to fix` : 'doctor: ready');
  return `${lines.join('\n')}\n`;
}

async function run(argv, io = defaultIo()) {
  const options = parse(argv);
  const report = await diagnose(io, options);
  io.stdout.write(options.json ? `${JSON.stringify(report, null, 2)}\n` : format(report));
  return report.ok ? 0 : 1;
}

module.exports = {
  name: 'doctor',
  summary: 'check this machine and the app for what the platform needs, with a fix per item',
  usage: USAGE,
  run,
  parse,
  diagnose,
  format,
  checkApplied,
  checkMetaDataNames,
  currentMetaDataPrefix,
  DEFAULT_METRO_PORT,
  SCOPES,
  NATIVE_BUILD_ITEMS,
  checkAndroidWebView,
  checkCapabilityUse,
};
