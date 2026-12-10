// Copyright (c) Meta Platforms, Inc. and affiliates.

// `astryx-react-native run ios|android [flags] [-- <react-native flags>]`: builds the app and launches it on the iOS
// Simulator, an Android emulator or a connected device, with Metro — one command from a fresh checkout to the app on
// screen. A wrapper, in this order, each step one line and a clear hint when it stops: (1) `shell`: the app's
// generated ios/ or android/ from package.json's astryx.shell, written when absent and checked when present (an app
// with its own native project instead has its declarations checked by `apply --check`); (2) the `doctor` items the
// platform's build needs (Node, the package manager, the peers, the React Native CLI, Metro's and Babel's config;
// Xcode and CocoaPods — Ruby and Bundler when the app has a Gemfile — for iOS; JDK 17, the Android SDK and adb for
// Android), stopping at the first failure with its fix; (3) iOS: `bundle install` into the app's vendor/bundle (never
// the system gems) and `pod install` when the pods are missing or stale; (4) Metro, unless one already answers on the
// port or --no-metro; (5) the build through the React Native CLI (`react-native build-ios` / `run-android`;
// `build-android` under --no-launch), its output streamed as it comes; (6) iOS Simulator: the simulator booted
// (`xcrun simctl boot`), the built app installed and launched (`simctl install`, `simctl launch`) — the CLI's own
// `run-ios` launch opens the Simulator app through a URL that fails on some Xcode 27 setups, so the verb does the
// launch itself from the CLI's build; an iOS device goes through `run-ios --device` as before. `--dry-run` prints the
// plan and runs nothing. The verb reads and writes the machine through `io` (../io.js) only, so its tests run against fakes.
//
// Exit codes: 0 the app is running (with Metro: when Metro ends); 1 refused — a check failed, the hint says what to
// fix (the shell differs, a doctor item, no native project); 2 the wrapped tool failed (`bundle`, `pod`, the React
// Native CLI, the emulator; its last 20 lines are shown) or a wrong flag (the usage follows).
'use strict';

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const {UsageError, defaultIo} = require('../io');
const {appCommands} = require('../packageManager');
const {reactNativeBin, NOT_INSTALLED} = require('../reactNativeBin');
const {watchmanUsable, watchmanOffLine, watchmanOffConfigSource} = require('../watchman');
const {metroWorkerPlan, parseMaxWorkers, DEFAULT_MAX_WORKERS} = require('../metroWorkers');
const manifest = require('../../shell/manifest');

const PLATFORMS = ['ios', 'android'];
const IOS_CONFIGURATIONS = ['Debug', 'Release'];
const ANDROID_VARIANTS = ['debug', 'release'];
const DEFAULT_METRO_PORT = 8081;
/** The gems go here, under the app, never into the system Ruby (BUNDLE_PATH, relative to the Gemfile's folder). */
const BUNDLE_PATH = 'vendor/bundle';
/** How many lines of a failed tool's output the failure line repeats. */
const TAIL_LINES = 20;
/** Metro's /status answer, and how long to wait for it. */
const METRO_START_TIMEOUT_MS = 90000;
const METRO_POLL_MS = 500;
const METRO_STATUS_TIMEOUT_MS = 2000;
/** An emulator booting: how long to wait for sys.boot_completed. */
const EMULATOR_BOOT_TIMEOUT_MS = 180000;
const EMULATOR_POLL_MS = 2000;
/** A CoreSimulator or device identifier (`--simulator`/`--device` take a name or one of these). */
const UDID = /^(?:[0-9A-F]{8}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{12}|[0-9A-F]{8}-[0-9A-F]{16}|[0-9a-f]{40})$/i;
/** A simulator's boot, through `xcrun simctl bootstatus -b`: how long to wait. */
const SIMULATOR_BOOT_TIMEOUT_MS = 180000;
/** The plan's stand-ins for what only the run knows. */
const SIMULATOR_UDID_PLACEHOLDER = '<the simulator\'s UDID>';
const EMULATOR_SERIAL_PLACEHOLDER = '<the emulator\'s serial>';
/** The refusal and tool-failure codes (the dispatcher's usage code is 2 as well). */
const EXIT = Object.freeze({OK: 0, REFUSED: 1, TOOL_FAILED: 2});

const USAGE = `Usage: run ios|android [--app <dir>] [--simulator <name|udid> | --device <name|udid> | --emulator <avd>]
           [--configuration Debug|Release] [--variant debug|release] [--no-launch] [--metro | --no-metro]
           [--port <n>] [--max-workers <n>] [--dry-run] [-- <react-native flags>]

  run ios           write or check ios/ (shell), check the machine (doctor), install the gems into vendor/bundle and
                    the pods when they are missing or stale, start Metro, then build and launch on the iOS Simulator
  run android       the same for android/: shell, doctor (JDK 17, the SDK, adb), Metro, then build and launch on an
                    emulator or a connected device
  --app             the app folder (default: the nearest package.json above the working directory)
  --simulator       iOS: the Simulator to run on, by name ("iPhone 18 Pro") or UDID (default: the booted one, else the
                    first iPhone of the newest iOS runtime; \`xcrun simctl list devices available\` lists them). It is
                    booted when it is not, the app installed and launched on it
  --device          a connected device: iOS by name or UDID; Android by its adb serial (\`adb devices\`)
  --emulator        Android: the AVD to run on (\`emulator -list-avds\`), started when it is not running
  --configuration   iOS: Debug (default) or Release (the JavaScript is bundled into the app: no Metro unless --metro)
  --variant         Android: debug (default) or release (as above)
  --no-launch       build and install only (\`react-native build-ios\` / \`build-android\`): the app is not opened
  --metro/--no-metro  start Metro before the build (default: yes for a Debug/debug launch, no for Release/release or
                    --no-launch). A dev server already answering on the port is used as it is. Metro stays in the
                    foreground; Ctrl-C stops it
  --port            the Metro port (default RCT_METRO_PORT from the environment, else ${DEFAULT_METRO_PORT}); the iOS build
                    compiles it into React-Core (RCT_METRO_PORT), so a Debug app looks for Metro there
  --max-workers <n> Metro's transform workers (default: sized from free memory and the cgroup limit at ~1.5 GB each, at
                    most one per CPU the cgroup CPU quota allows, at most ${DEFAULT_MAX_WORKERS}; ASTRYX_MAX_WORKERS does the same)
  --dry-run         print the plan (every step with its command) and run nothing
  -- …              everything after it goes to the React Native CLI command as given

  Exit codes: 0 the app runs (with Metro, when Metro ends); 1 refused — a check failed and the hint says what to fix;
  2 the wrapped tool failed (its last ${TAIL_LINES} lines are shown) or a wrong flag.
`;

// ---- Arguments --------------------------------------------------------------------------------------------------------

/** The options from the arguments after `run`; a wrong flag is a UsageError (exit 2 with the usage). */
function parse(argv) {
  const options = {platform: null, app: null, simulator: null, device: null, emulator: null, configuration: null, variant: null, launch: true, metro: null, port: null, maxWorkers: null, dryRun: false, extra: []};
  const args = [...argv];
  const dash = args.indexOf('--');
  if (dash !== -1) {
    options.extra = args.splice(dash).slice(1);
  }
  while (args.length) {
    const arg = args.shift();
    const value = () => {
      if (!args.length || args[0].startsWith('--')) throw new UsageError(`${arg} needs a value`);
      return args.shift();
    };
    if (arg === '--app') options.app = value();
    else if (arg === '--simulator') options.simulator = value();
    else if (arg === '--device') options.device = value();
    else if (arg === '--emulator') options.emulator = value();
    else if (arg === '--configuration') {
      const configuration = value();
      if (!IOS_CONFIGURATIONS.includes(configuration)) throw new UsageError(`--configuration ${configuration}: ${IOS_CONFIGURATIONS.join(' or ')}`);
      options.configuration = configuration;
    } else if (arg === '--variant') {
      const variant = value();
      if (!ANDROID_VARIANTS.includes(variant)) throw new UsageError(`--variant ${variant}: ${ANDROID_VARIANTS.join(' or ')}`);
      options.variant = variant;
    } else if (arg === '--no-launch') options.launch = false;
    else if (arg === '--metro') options.metro = true;
    else if (arg === '--no-metro') options.metro = false;
    else if (arg === '--port') {
      const port = Number(value());
      if (!Number.isInteger(port) || port < 1 || port > 65535) throw new UsageError('--port needs a TCP port number');
      options.port = port;
    } else if (arg === '--max-workers') options.maxWorkers = parseMaxWorkers(value());
    else if (arg === '--dry-run') options.dryRun = true;
    else if (arg.startsWith('-')) throw new UsageError(`unknown argument ${arg}`);
    else if (options.platform === null) {
      if (!PLATFORMS.includes(arg)) throw new UsageError(`run ${arg}: ${PLATFORMS.join(' or ')}`);
      options.platform = arg;
    } else throw new UsageError(`one platform only (${options.platform}, ${arg})`);
  }
  if (options.platform === null) throw new UsageError(`a platform is needed: run ${PLATFORMS.join(' or ')}`);
  const ios = options.platform === 'ios';
  if (ios && options.variant) throw new UsageError('--variant is Android\'s; for iOS use --configuration Debug|Release');
  if (!ios && options.configuration) throw new UsageError('--configuration is iOS\'s; for Android use --variant debug|release');
  if (ios && options.emulator) throw new UsageError('--emulator is Android\'s; for iOS use --simulator <name|udid>');
  if (!ios && options.simulator) throw new UsageError('--simulator is iOS\'s; for Android use --emulator <avd>');
  const targets = [options.simulator, options.device, options.emulator].filter(Boolean);
  if (targets.length > 1) throw new UsageError('one target only: --simulator, --device or --emulator');
  if (ios) options.configuration = options.configuration ?? 'Debug';
  else options.variant = options.variant ?? 'debug';
  // Metro: a development build that launches loads its JavaScript from the dev server; a release build carries it, and
  // a build alone (--no-launch) runs nothing that would ask for it.
  const development = ios ? options.configuration === 'Debug' : options.variant === 'debug';
  if (options.metro === null) options.metro = development && options.launch;
  return options;
}

// ---- The app ------------------------------------------------------------------------------------------------------------

/** The app folder (`--app`, else the nearest package.json above the working directory) or a refusal. */
function findApp(io, options) {
  if (options.app) {
    const dir = path.resolve(io.cwd(), options.app);
    if (!fs.existsSync(path.join(dir, 'package.json'))) throw refusal(`${dir} has no package.json; --app names the app folder`);
    return dir;
  }
  try {
    return manifest.findAppRoot(io.cwd());
  } catch {
    throw refusal(`no package.json at or above ${io.cwd()}: run from the app folder or pass --app <dir>`);
  }
}

function readAppJson(appRoot) {
  try {
    return JSON.parse(fs.readFileSync(path.join(appRoot, 'package.json'), 'utf8'));
  } catch (error) {
    throw refusal(`${path.join(appRoot, 'package.json')} does not parse (${error.message})`);
  }
}

/**
 * How the app gets its native project for `platform`: `shell` (package.json carries astryx.shell: ios/ and android/
 * are generated), `own` (the folder is the app's own, with an `astryx` block for `apply`), or a refusal when there is
 * neither a manifest nor a native project to build.
 */
function nativeSource(appRoot, appJson, platform) {
  const astryx = appJson.astryx && typeof appJson.astryx === 'object' && !Array.isArray(appJson.astryx) ? appJson.astryx : null;
  if (astryx?.shell !== undefined) return 'shell';
  const folder = path.join(appRoot, platform);
  if (fs.existsSync(folder) && astryx) return 'own';
  if (fs.existsSync(folder)) {
    throw refusal(`${platform}/ is there but package.json has no "astryx" block: add one — astryx.shell (what \`astryx-react-native create\` writes; then \`astryx-react-native shell\` generates ${platform}/), or at least {"astryx": {"capabilities": []}} for a project you keep yourself, which \`astryx-react-native apply\` declares into`);
  }
  throw refusal(`no ${platform}/ folder and no astryx.shell block in package.json: add astryx.shell (what \`astryx-react-native create\` writes) and run \`astryx-react-native shell\`, or keep your own ${platform}/ project with an "astryx" block for \`astryx-react-native apply\``);
}

// ---- The plan -----------------------------------------------------------------------------------------------------------

/** The Metro port: `--port`, else RCT_METRO_PORT, else 8081. */
function metroPort(io, options) {
  if (options.port) return options.port;
  const fromEnv = Number(io.env.RCT_METRO_PORT);
  return Number.isInteger(fromEnv) && fromEnv > 0 ? fromEnv : DEFAULT_METRO_PORT;
}

/** The `doctor` items the platform's build needs, in print order (the platform tools are the verb's own checks). */
function doctorItems(platform) {
  const common = ['node', 'package-manager', 'peers', 'rn-cli', 'metro-config', 'babel-preset'];
  return platform === 'ios' ? common : [...common, 'jdk', 'android-sdk'];
}

/**
 * The React Native CLI command and its arguments for the build step. iOS on a simulator is `build-ios` for that
 * simulator (the verb installs and launches); an iOS device is `run-ios --device` (the CLI installs through devicectl);
 * Android is `run-android` (or `build-android` under --no-launch). `target` is what the run resolved: the simulator's
 * UDID or the emulator's serial; the plan shows a stand-in.
 */
function reactNativeArgs(options, port, target = null) {
  const ios = options.platform === 'ios';
  const out = [];
  const launches = options.launch && (!ios || Boolean(options.device)); // run-ios / run-android: the CLI launches
  if (ios) {
    out.push(launches ? 'run-ios' : 'build-ios', '--mode', options.configuration);
    if (launches) out.push(...(UDID.test(options.device) ? ['--udid', options.device] : ['--device', options.device]));
    else if (options.launch) out.push('--destination', `id=${target ?? SIMULATOR_UDID_PLACEHOLDER}`);
    else {
      if (options.simulator) out.push('--destination', UDID.test(options.simulator) ? `id=${options.simulator}` : `platform=iOS Simulator,name=${options.simulator}`);
      if (options.device) out.push('--device', options.device);
    }
  } else {
    out.push(launches ? 'run-android' : 'build-android', '--mode', options.variant);
    if (launches && options.device) out.push('--deviceId', options.device);
    if (launches && options.emulator) out.push('--deviceId', target ?? EMULATOR_SERIAL_PLACEHOLDER);
  }
  // Metro is this verb's (started before the build, or already answering): the CLI never opens its own terminal for it.
  if (launches) out.push('--no-packager', '--port', String(port));
  out.push(...options.extra);
  return out;
}

/**
 * The steps, in order, each `{id, title, command?, cwd?, when?}`: what `--dry-run` prints and what the run executes.
 * `command` is the argv as the step would run it (the plan's wording; a step with none is the verb's own check).
 */
function plan(io, appRoot, appJson, options) {
  const platform = options.platform;
  const source = nativeSource(appRoot, appJson, platform);
  const port = metroPort(io, options);
  const steps = [];
  if (source === 'shell') steps.push({id: 'shell', title: `shell: ${platform}/ written from package.json (astryx.shell) when absent, checked against it when present`, command: ['astryx-react-native', 'shell', '--ensure', '--platform', platform]});
  else steps.push({id: 'apply', title: `apply: ${platform}/ is the app's own project; the platform's declarations in it are checked`, command: ['astryx-react-native', 'apply', '--check', '--platform', platform]});
  const tools = platform === 'ios'
    ? ['Xcode', hasGemfile(appRoot) ? 'Ruby and Bundler (the app\'s Gemfile)' : 'CocoaPods']
    : ['JDK 17', 'the Android SDK', 'adb'];
  steps.push({id: 'doctor', title: `doctor: Node, npm, pnpm or yarn, the peer dependencies, the React Native CLI, metro.config.js, the Babel preset; ${tools.join(', ')}`});
  if (platform === 'ios') {
    if (hasGemfile(appRoot)) {
      steps.push({id: 'bundle', title: `bundle install into ${BUNDLE_PATH}/ (the app's gems, not the system's)`, command: ['bundle', 'install'], cwd: '.', when: '`bundle check` says a gem is missing'});
      steps.push({id: 'pods', title: 'pod install through the bundle', command: ['bundle', 'exec', 'pod', 'install'], cwd: 'ios', when: POD_INSTALL_RULE});
    } else {
      steps.push({id: 'pods', title: 'pod install (no Gemfile in the app: the CocoaPods on PATH)', command: ['pod', 'install'], cwd: 'ios', when: POD_INSTALL_RULE});
    }
  }
  if (platform === 'android' && options.emulator && options.launch) steps.push({id: 'emulator', title: `emulator: the AVD ${options.emulator}, started when it is not running, waited for until it has booted`, command: ['emulator', '-avd', options.emulator], when: 'no running emulator is that AVD'});
  const onSimulator = platform === 'ios' && options.launch && !options.device;
  if (onSimulator) steps.push({id: 'simulator', title: `simulator: ${options.simulator ? (UDID.test(options.simulator) ? options.simulator : `"${options.simulator}"`) : 'the booted simulator, else the first iPhone of the newest runtime'}, booted when it is shut down`, command: ['xcrun', 'simctl', 'boot', UDID.test(options.simulator ?? '') ? options.simulator : SIMULATOR_UDID_PLACEHOLDER], when: 'it is not booted'});
  if (options.metro) steps.push({id: 'metro', title: `metro: the dev server on port ${port}`, command: ['react-native', 'start', '--port', String(port)], cwd: '.', when: `nothing answers on port ${port} yet`});
  const rn = reactNativeArgs(options, port);
  const launches = options.launch && !onSimulator;
  steps.push({id: 'build', title: `${launches ? 'build and launch' : 'build'}: ${platform === 'ios' ? options.configuration : options.variant} through the React Native CLI`, command: ['react-native', ...rn], cwd: '.'});
  if (onSimulator) steps.push({id: 'launch', title: 'install and launch the built app on the simulator', command: ['xcrun', 'simctl', 'install', SIMULATOR_UDID_PLACEHOLDER, '<the built .app>', '&&', 'xcrun', 'simctl', 'launch', SIMULATOR_UDID_PLACEHOLDER, '<its bundle identifier>']});
  return {source, port, steps, onSimulator};
}

const POD_INSTALL_RULE = 'ios/Pods is missing, ios/Podfile.lock is missing or records another Podfile (PODFILE CHECKSUM), or ios/Pods/Manifest.lock differs from ios/Podfile.lock';

/** A command as a shell line, for the plan and the step lines. */
function shellLine(argv) {
  return argv.map(arg => (/^[\w./:=@,+-]+$/.test(arg) || arg === '&&' || /^[\w=]*<[^<>"]+>$/.test(arg) ? arg : `"${arg.replace(/"/g, '\\"')}"`)).join(' ');
}

function formatPlan(appRoot, options, planned, cwd) {
  const where = path.relative(cwd, appRoot) || '.';
  const lines = [`run ${options.platform} (${options.platform === 'ios' ? options.configuration : options.variant}${options.launch ? '' : ', build only'}) in ${where}/: the plan`];
  planned.steps.forEach((step, index) => {
    lines.push(`  ${index + 1}. ${step.title}`);
    if (step.command) lines.push(`     ${shellLine(step.command)}${step.cwd && step.cwd !== '.' ? `  (in ${step.cwd}/)` : ''}${step.when ? `  — when ${step.when}` : ''}`);
  });
  lines.push('run: dry run; nothing was run');
  return `${lines.join('\n')}\n`;
}

// ---- Checks -------------------------------------------------------------------------------------------------------------

/** A refusal: exit 1 with the hint in the message (the run prints it as `run: <message>`). */
function refusal(message) {
  return Object.assign(new Error(message), {exitCode: EXIT.REFUSED, refusal: true});
}

function hasGemfile(appRoot) {
  return fs.existsSync(path.join(appRoot, 'Gemfile'));
}

/** Runs a tool for its version line: `{found, output}` (output: the first non-empty line of stdout or stderr). */
function probe(io, command, args = ['--version'], {cwd, env} = {}) {
  let result;
  try {
    result = io.spawnSync(command, args, {encoding: 'utf8', cwd, env: env ?? io.env, stdio: ['ignore', 'pipe', 'pipe']});
  } catch (error) {
    return {found: false, output: error.message};
  }
  if (!result || result.error || result.status !== 0) return {found: false, output: (result?.error?.message ?? String(result?.stderr ?? '')).trim()};
  const output = `${result.stdout ?? ''}\n${result.stderr ?? ''}`.split('\n').map(line => line.trim()).find(Boolean) ?? '';
  return {found: true, output};
}

/** The adb executable: ANDROID_HOME's platform-tools when it is there, else `adb` on PATH. */
function adbPath(io) {
  const home = io.env.ANDROID_HOME ?? io.env.ANDROID_SDK_ROOT;
  const inSdk = home ? path.join(home, 'platform-tools', 'adb') : null;
  return inSdk && fs.existsSync(inSdk) ? inSdk : 'adb';
}

/** The emulator executable: ANDROID_HOME's emulator/ when it is there, else `emulator` on PATH. */
function emulatorPath(io) {
  const home = io.env.ANDROID_HOME ?? io.env.ANDROID_SDK_ROOT;
  const inSdk = home ? path.join(home, 'emulator', 'emulator') : null;
  return inSdk && fs.existsSync(inSdk) ? inSdk : 'emulator';
}

/**
 * The platform's own tool items, doctor-shaped (`{id, label, status, detail, fix?}`): iOS — Xcode, then CocoaPods on
 * PATH or, with a Gemfile, Ruby and Bundler (the pods come from the bundle; a system `pod` is not needed); Android —
 * adb (the JDK and the SDK are doctor's items).
 */
function platformToolItems(io, appRoot, platform) {
  const items = [];
  const item = (id, label, status, detail, fix) => ({id, label, status, detail, ...(fix ? {fix} : {})});
  if (platform === 'ios') {
    if (io.platform !== 'darwin') {
      items.push(item('xcode', 'iOS: Xcode', 'fail', `not on this OS (${io.platform})`, 'an iOS build needs macOS with Xcode; build for Android here, or run the iOS build on a Mac'));
      return items;
    }
    const xcode = probe(io, 'xcodebuild', ['-version']);
    items.push(xcode.found ? item('xcode', 'iOS: Xcode', 'ok', xcode.output) : item('xcode', 'iOS: Xcode', 'fail', 'xcodebuild did not answer', 'install Xcode from the App Store and run `sudo xcode-select -s /Applications/Xcode.app`'));
    if (hasGemfile(appRoot)) {
      const ruby = probe(io, 'ruby', ['--version']);
      items.push(ruby.found ? item('ruby', 'iOS: Ruby', 'ok', ruby.output) : item('ruby', 'iOS: Ruby', 'fail', 'ruby did not answer', 'install Ruby 3.1 or newer (Homebrew `ruby`, or a version manager) and open a new terminal'));
      const bundler = probe(io, 'bundle', ['--version']);
      items.push(bundler.found ? item('bundler', 'iOS: Bundler', 'ok', bundler.output) : item('bundler', 'iOS: Bundler', 'fail', 'bundle did not answer', 'install Bundler for that Ruby (`gem install bundler`, into your own Ruby — not the system one) and open a new terminal'));
    } else {
      const pods = probe(io, 'pod', ['--version']);
      items.push(pods.found ? item('cocoapods', 'iOS: CocoaPods', 'ok', pods.output) : item('cocoapods', 'iOS: CocoaPods', 'fail', 'pod did not answer and the app has no Gemfile', 'add a Gemfile with `gem \'cocoapods\'` to the app (what `astryx-react-native create` writes; the gems then install under the app) or install CocoaPods'));
    }
    return items;
  }
  const adb = probe(io, adbPath(io), ['version']);
  items.push(adb.found ? item('adb', 'Android: adb', 'ok', adb.output) : item('adb', 'Android: adb', 'fail', 'adb did not answer', 'install the SDK platform-tools (Android Studio\'s SDK Manager) and export ANDROID_HOME=<sdk folder>'));
  return items;
}

const MARK = {ok: 'ok  ', fail: 'FAIL', warn: 'warn', skip: 'skip', info: 'info'};

function formatItem(check) {
  return `${MARK[check.status] ?? check.status}  ${check.label}: ${check.detail}${check.fix ? `\n      → ${check.fix}` : ''}`;
}

// ---- Tools ----------------------------------------------------------------------------------------------------------------

/** The environment a Ruby tool runs in: the gems under the app (BUNDLE_PATH, unless the person set their own) and the app's Gemfile. */
function bundleEnv(io, appRoot) {
  return {...io.env, BUNDLE_GEMFILE: io.env.BUNDLE_GEMFILE ?? path.join(appRoot, 'Gemfile'), BUNDLE_PATH: io.env.BUNDLE_PATH ?? BUNDLE_PATH};
}

/**
 * Whether `pod install` is due: ios/Pods is missing, ios/Podfile.lock is missing or was resolved from another Podfile
 * (its `PODFILE CHECKSUM` is the SHA-1 of the Podfile CocoaPods read; file times mean nothing after a clone), or
 * ios/Pods/Manifest.lock (what the last install wrote) differs from ios/Podfile.lock. Returns the reason, or null.
 */
function podInstallReason(iosDir) {
  const pods = path.join(iosDir, 'Pods');
  const podfile = path.join(iosDir, 'Podfile');
  const lock = path.join(iosDir, 'Podfile.lock');
  const installed = path.join(pods, 'Manifest.lock');
  if (!fs.existsSync(pods)) return 'ios/Pods is missing';
  if (!fs.existsSync(lock)) return 'ios/Podfile.lock is missing';
  if (fs.existsSync(podfile)) {
    const recorded = /^PODFILE CHECKSUM: *([0-9a-f]{40})/m.exec(fs.readFileSync(lock, 'utf8'))?.[1] ?? null;
    if (!recorded) return 'ios/Podfile.lock records no PODFILE CHECKSUM';
    if (recorded !== podfileChecksum(podfile)) return 'ios/Podfile changed since ios/Podfile.lock was resolved (PODFILE CHECKSUM)';
  }
  if (!fs.existsSync(installed)) return 'ios/Pods/Manifest.lock is missing (the last install did not finish)';
  if (fs.readFileSync(installed, 'utf8') !== fs.readFileSync(lock, 'utf8')) return 'ios/Pods/Manifest.lock differs from ios/Podfile.lock';
  return null;
}

/** CocoaPods' Podfile checksum: the SHA-1 of the file's bytes. */
function podfileChecksum(podfile) {
  return crypto.createHash('sha1').update(fs.readFileSync(podfile)).digest('hex');
}

/**
 * Runs a tool to its end, streaming its output through io as it comes and keeping its last lines:
 * `{status, signal, error, tail}`. `error` is set when it could not start (ENOENT).
 */
function runStreamed(io, command, args, {cwd, env} = {}) {
  return new Promise(resolve => {
    let child;
    try {
      child = io.spawn(command, args, {cwd, env: env ?? io.env, stdio: ['ignore', 'pipe', 'pipe']});
    } catch (error) {
      resolve({status: null, signal: null, error, tail: []});
      return;
    }
    const tail = [];
    let partial = '';
    const keep = chunk => {
      const lines = (partial + chunk).split('\n');
      partial = lines.pop();
      for (const line of lines) if (line.trim()) tail.push(line.replace(/\r$/, ''));
      while (tail.length > TAIL_LINES) tail.shift();
    };
    child.stdout?.on('data', chunk => {
      io.stdout.write(chunk);
      keep(String(chunk));
    });
    child.stderr?.on('data', chunk => {
      io.stderr.write(chunk);
      keep(String(chunk));
    });
    let done = false;
    const finish = result => {
      if (done) return;
      done = true;
      if (partial.trim()) {
        tail.push(partial.replace(/\r$/, ''));
        while (tail.length > TAIL_LINES) tail.shift();
      }
      resolve(result);
    };
    child.on('error', error => finish({status: null, signal: null, error, tail}));
    child.on('exit', (status, signal) => finish({status, signal, error: null, tail}));
  });
}

/** The tool-failure line: what ran, how it ended, its last lines. */
function toolFailure(label, command, result) {
  const how = result.error ? `could not run (${result.error.message})` : result.signal ? `ended by ${result.signal}` : `exited with ${result.status}`;
  const tail = result.tail.length ? `\n  last ${result.tail.length} line${result.tail.length === 1 ? '' : 's'}:\n${result.tail.map(line => `    ${line}`).join('\n')}` : '';
  return `${label}: \`${shellLine(command)}\` ${how}${tail}`;
}

/** Whether a dev server answers on the port ('running'), something else does ('other'), or nothing ('down'). */
async function probeMetro(io, port) {
  try {
    const response = await io.fetch(`http://127.0.0.1:${port}/status`, {signal: AbortSignal.timeout(METRO_STATUS_TIMEOUT_MS), redirect: 'error'});
    const text = await response.text();
    return text.includes('packager-status:running') ? 'running' : 'other';
  } catch {
    return 'down';
  }
}

/** Starts Metro in the app and resolves `{child, exited}` when its /status answers; a refusal when it exits or the wait ends first. */
/** The Metro config `run` writes beside the app when Watchman is off (removed when its Metro ends). */
const METRO_CONFIG_FILE = '.astryx-run-metro.config.cjs';

async function startMetro(io, appRoot, port, bin, {write = () => {}, maxWorkers = null} = {}) {
  // The shared Watchman rule (../watchman.js): probe first; off → Metro crawls and
  // watches with Node through a written config, and one line says so. Never a dev server that waits on Watchman forever.
  const watchman = watchmanUsable(io);
  const configFile = watchman.ok ? null : path.join(appRoot, METRO_CONFIG_FILE);
  if (configFile) {
    write(`run: metro: ${watchmanOffLine(watchman.why)}\n`);
    fs.writeFileSync(configFile, watchmanOffConfigSource({verb: 'run', pid: io.pid ?? process.pid}));
  }
  const removeConfig = () => {
    if (configFile) fs.rmSync(configFile, {force: true});
  };
  // Metro's default is about a worker per core: sized from memory instead (../metroWorkers.js), one line about it.
  const workers = metroWorkerPlan(io, {metros: 1, option: maxWorkers});
  write(`run: metro: ${workers.line.replace(/^Metro:\s+/, '')}\n`);
  const args = [...bin.args, 'start', '--port', String(port), ...(configFile ? ['--config', configFile] : []), '--max-workers', String(workers.workers)];
  let child;
  try {
    child = io.spawn(bin.command, args, {cwd: appRoot, env: io.env, stdio: ['ignore', 'pipe', 'pipe']});
  } catch (error) {
    removeConfig();
    throw Object.assign(new Error(toolFailure('metro', [bin.command, ...args], {status: null, signal: null, error, tail: []})), {exitCode: EXIT.TOOL_FAILED});
  }
  const tail = [];
  let exit = null;
  const keep = chunk => {
    for (const line of String(chunk).split('\n')) if (line.trim()) tail.push(line);
    while (tail.length > TAIL_LINES) tail.shift();
  };
  child.stdout?.on('data', chunk => {
    io.stdout.write(chunk);
    keep(chunk);
  });
  child.stderr?.on('data', chunk => {
    io.stderr.write(chunk);
    keep(chunk);
  });
  const exited = new Promise(resolve => {
    child.on('exit', (status, signal) => {
      exit = {status, signal};
      removeConfig();
      resolve(exit);
    });
    child.on('error', error => {
      exit = {status: null, signal: null, error};
      removeConfig();
      resolve(exit);
    });
  });
  // The start deadline is the stall watchdog: a Metro that never answers /status is stopped with its output, never waited on.
  const deadline = io.now() + METRO_START_TIMEOUT_MS;
  for (;;) {
    if (exit) throw Object.assign(new Error(toolFailure('metro', [bin.command, ...args], {...exit, tail})), {exitCode: EXIT.TOOL_FAILED});
    if ((await probeMetro(io, port)) === 'running') return {child, exited};
    if (io.now() > deadline) {
      child.kill();
      removeConfig();
      throw Object.assign(new Error(`metro: the dev server did not answer on port ${port} within ${METRO_START_TIMEOUT_MS / 1000} s${tail.length ? `\n${tail.map(line => `    ${line}`).join('\n')}` : ''}`), {exitCode: EXIT.TOOL_FAILED});
    }
    await io.sleep(METRO_POLL_MS);
  }
}

// ---- iOS Simulator ---------------------------------------------------------------------------------------------------------

/** The iOS simulators this Mac has (`xcrun simctl list devices available -j`): `{udid, name, state, runtime}`, newest runtime first. */
function listSimulators(io) {
  const result = probeAll(io, 'xcrun', ['simctl', 'list', 'devices', 'available', '-j']);
  if (!result.found) throw refusal(`simulator: \`xcrun simctl list devices\` did not answer (${result.output.split('\n')[0] || 'no output'}): is Xcode selected (\`xcode-select -p\`)?`);
  let parsed;
  try {
    parsed = JSON.parse(result.output).devices ?? {};
  } catch (error) {
    throw refusal(`simulator: \`xcrun simctl list devices -j\` did not answer JSON (${error.message})`);
  }
  const runtimeVersion = id => (/iOS-(\d+)-(\d+)/.exec(id) ?? [0, 0, 0]).slice(1).map(Number);
  return Object.entries(parsed)
    .filter(([runtime]) => /SimRuntime\.iOS-/.test(runtime))
    .sort(([a], [b]) => runtimeVersion(b)[0] - runtimeVersion(a)[0] || runtimeVersion(b)[1] - runtimeVersion(a)[1])
    .flatMap(([runtime, devices]) => devices.filter(device => device.isAvailable !== false).map(device => ({udid: device.udid, name: device.name, state: device.state, runtime: runtime.replace(/^.*SimRuntime\./, '').replace(/-/g, ' ').replace(/^iOS (\d+) (\d+)$/, 'iOS $1.$2')})));
}

/**
 * The simulator to run on: `--simulator` by UDID or name (a booted one of that name first, else the newest runtime's),
 * or without it the booted simulator, else the first iPhone simctl lists in the newest iOS runtime. A refusal names what is there.
 */
function pickSimulator(io, wanted) {
  const simulators = listSimulators(io);
  const show = list => list.slice(0, 8).map(simulator => `${simulator.name} (${simulator.runtime}${simulator.state === 'Booted' ? ', booted' : ''})`).join(', ');
  if (!simulators.length) throw refusal('simulator: no iOS simulator is available: add one in Xcode (Settings > Components, or Devices and Simulators)');
  if (wanted && UDID.test(wanted)) {
    const found = simulators.find(simulator => simulator.udid.toLowerCase() === wanted.toLowerCase());
    if (!found) throw refusal(`simulator: no simulator has the UDID ${wanted}; this Mac has ${show(simulators)}`);
    return found;
  }
  if (wanted) {
    const named = simulators.filter(simulator => simulator.name.toLowerCase() === wanted.toLowerCase());
    if (!named.length) throw refusal(`simulator: no simulator is named "${wanted}"; this Mac has ${show(simulators)} — \`xcrun simctl list devices available\` has the whole list`);
    return named.find(simulator => simulator.state === 'Booted') ?? named[0];
  }
  return simulators.find(simulator => simulator.state === 'Booted') ?? simulators.find(simulator => /^iPhone/.test(simulator.name)) ?? simulators[0];
}

/** Boots the simulator when it is not, waits for the boot, and opens its window as a courtesy (never a failure). */
function bootSimulator(io, simulator, write) {
  if (simulator.state !== 'Booted') {
    write(`run: simulator: booting ${simulator.name} (${simulator.udid})\n`);
    const boot = probeAll(io, 'xcrun', ['simctl', 'boot', simulator.udid]);
    if (!boot.found && !/current state: Booted/.test(boot.output)) throw Object.assign(new Error(`simulator: \`xcrun simctl boot ${simulator.udid}\` failed: ${boot.output.split('\n').find(Boolean) ?? 'no output'}`), {exitCode: EXIT.TOOL_FAILED});
    const status = probeAll(io, 'xcrun', ['simctl', 'bootstatus', simulator.udid, '-b'], {timeout: SIMULATOR_BOOT_TIMEOUT_MS});
    if (!status.found) throw Object.assign(new Error(`simulator: ${simulator.name} did not finish booting (\`xcrun simctl bootstatus ${simulator.udid} -b\`: ${status.output.split('\n').find(Boolean) ?? 'no output'})`), {exitCode: EXIT.TOOL_FAILED});
  }
  // The window: Simulator.app where Xcode has it; Xcode 27's Device Hub through its URL. The app runs headless either way.
  const developerDir = probe(io, 'xcode-select', ['-p']);
  const simulatorApp = developerDir.found ? path.join(developerDir.output, 'Applications', 'Simulator.app') : null;
  const opened = simulatorApp && fs.existsSync(simulatorApp)
    ? probeAll(io, 'open', ['-a', simulatorApp, '--args', '-CurrentDeviceUDID', simulator.udid])
    : probeAll(io, 'open', [`devices://device/open?id=${simulator.udid}`]);
  if (!opened.found) write(`run: simulator: the window did not open (${opened.output.split('\n').find(Boolean) ?? 'open failed'}); the simulator runs, open it from Xcode's Devices window or Simulator\n`);
}

/**
 * The Xcode workspace (else project) in the platform folder, the scheme to build and the derived-data folder, as the
 * React Native CLI reads them from the passthrough (`--scheme`, `--buildFolder`, both relative to the platform
 * folder as the CLI resolves them): `{file, flag, scheme, buildFolder}`.
 */
function xcodeProject(folder, extra) {
  const entries = fs.existsSync(folder) ? fs.readdirSync(folder) : [];
  const workspace = entries.find(name => name.endsWith('.xcworkspace'));
  const project = entries.find(name => name.endsWith('.xcodeproj'));
  const file = workspace ?? project;
  if (!file) throw refusal(`no .xcworkspace or .xcodeproj in ${folder}: run \`astryx-react-native shell\` (a generated shell) or check the project`);
  const value = flag => {
    const at = extra.indexOf(flag);
    return at !== -1 && extra[at + 1] && !extra[at + 1].startsWith('-') ? extra[at + 1] : null;
  };
  const scheme = value('--scheme') ?? file.replace(/\.(xcworkspace|xcodeproj)$/, '');
  return {file, flag: workspace ? '-workspace' : '-project', scheme, buildFolder: value('--buildFolder')};
}

/**
 * Where the build put the app, and its bundle identifier, from xcodebuild's settings of the app target (the one named
 * as the scheme, else the first with a .app wrapper): `{appPath, bundleId}`.
 */
function builtApp(io, folder, project, configuration, sdk = 'iphonesimulator') {
  const args = [project.flag, project.file, ...(project.buildFolder ? ['-derivedDataPath', project.buildFolder] : []), '-scheme', project.scheme, '-sdk', sdk, '-configuration', configuration, '-showBuildSettings', '-json'];
  const result = probeAll(io, 'xcodebuild', args, {cwd: folder});
  if (!result.found) throw Object.assign(new Error(`launch: \`xcodebuild ${shellLine(args)}\` failed in ${folder}: ${result.output.split('\n').find(Boolean) ?? 'no output'}`), {exitCode: EXIT.TOOL_FAILED});
  let settings;
  try {
    settings = JSON.parse(result.output);
  } catch (error) {
    throw Object.assign(new Error(`launch: xcodebuild's build settings did not parse (${error.message})`), {exitCode: EXIT.TOOL_FAILED});
  }
  const apps = settings.filter(entry => entry.buildSettings?.WRAPPER_EXTENSION === 'app');
  const chosen = apps.find(entry => entry.target.toLowerCase() === project.scheme.toLowerCase()) ?? apps[0];
  if (!chosen) throw Object.assign(new Error(`launch: no app target in scheme ${project.scheme} (xcodebuild lists ${settings.map(entry => entry.target).join(', ') || 'none'})`), {exitCode: EXIT.TOOL_FAILED});
  const {TARGET_BUILD_DIR, EXECUTABLE_FOLDER_PATH, PRODUCT_BUNDLE_IDENTIFIER} = chosen.buildSettings;
  if (!TARGET_BUILD_DIR || !EXECUTABLE_FOLDER_PATH || !PRODUCT_BUNDLE_IDENTIFIER) throw Object.assign(new Error(`launch: the build settings of ${chosen.target} lack TARGET_BUILD_DIR, EXECUTABLE_FOLDER_PATH or PRODUCT_BUNDLE_IDENTIFIER`), {exitCode: EXIT.TOOL_FAILED});
  return {appPath: path.join(TARGET_BUILD_DIR, EXECUTABLE_FOLDER_PATH), bundleId: PRODUCT_BUNDLE_IDENTIFIER, target: chosen.target};
}

/** Installs the built app on the simulator and launches it. */
async function installAndLaunch(io, simulator, app) {
  if (!fs.existsSync(app.appPath)) throw Object.assign(new Error(`launch: the build left no app at ${app.appPath}`), {exitCode: EXIT.TOOL_FAILED});
  const install = await runStreamed(io, 'xcrun', ['simctl', 'install', simulator.udid, app.appPath]);
  if (install.error || install.status !== 0) throw Object.assign(new Error(toolFailure('launch', ['xcrun', 'simctl', 'install', simulator.udid, app.appPath], install)), {exitCode: EXIT.TOOL_FAILED});
  const launch = await runStreamed(io, 'xcrun', ['simctl', 'launch', simulator.udid, app.bundleId]);
  if (launch.error || launch.status !== 0) throw Object.assign(new Error(toolFailure('launch', ['xcrun', 'simctl', 'launch', simulator.udid, app.bundleId], launch)), {exitCode: EXIT.TOOL_FAILED});
}

// ---- Android emulator -------------------------------------------------------------------------------------------------

/** The serials `adb devices` lists as `device` (booted enough to talk to). */
function adbSerials(io, adb) {
  const result = probeAll(io, adb, ['devices']);
  if (!result.found) return [];
  return result.output.split('\n').slice(1).map(line => line.trim().split(/\s+/)).filter(parts => parts.length >= 2 && parts[1] === 'device').map(parts => parts[0]);
}

/** Like probe, with the whole stdout (and the whole stderr as the failure output). */
function probeAll(io, command, args, {cwd, timeout} = {}) {
  let result;
  try {
    result = io.spawnSync(command, args, {encoding: 'utf8', env: io.env, stdio: ['ignore', 'pipe', 'pipe'], ...(cwd ? {cwd} : {}), ...(timeout ? {timeout} : {})});
  } catch (error) {
    return {found: false, output: error.message};
  }
  if (!result || result.error || result.status !== 0) return {found: false, output: String(result?.stderr ?? result?.error?.message ?? '').trim()};
  return {found: true, output: String(result.stdout ?? '')};
}

/** The AVD name a running emulator serial answers (`adb -s <serial> emu avd name`), or null. */
function avdName(io, adb, serial) {
  const result = probeAll(io, adb, ['-s', serial, 'emu', 'avd', 'name']);
  if (!result.found) return null;
  return result.output.split('\n').map(line => line.trim()).find(line => line && line !== 'OK') ?? null;
}

/** The serial of a running emulator that is the AVD, with its boot state, or null. */
function runningEmulator(io, adb, avd) {
  for (const serial of adbSerials(io, adb).filter(serial => serial.startsWith('emulator-'))) {
    if (avdName(io, adb, serial) !== avd) continue;
    const booted = probeAll(io, adb, ['-s', serial, 'shell', 'getprop', 'sys.boot_completed']);
    return {serial, booted: booted.found && booted.output.trim() === '1'};
  }
  return null;
}

/** The emulator's serial once the AVD runs and has booted: found running, else started (detached) and waited for. */
async function ensureEmulator(io, avd, write) {
  const adb = adbPath(io);
  const known = probeAll(io, emulatorPath(io), ['-list-avds']);
  if (known.found && !known.output.split('\n').map(line => line.trim()).includes(avd)) {
    throw refusal(`emulator: no AVD named ${avd} (${known.output.trim().split('\n').filter(Boolean).join(', ') || 'none is defined'}): create one in Android Studio's Device Manager, or pass one of these`);
  }
  let found = runningEmulator(io, adb, avd);
  if (!found) {
    const command = emulatorPath(io);
    write(`run: emulator: starting the AVD ${avd} (${shellLine([command, '-avd', avd])})\n`);
    let child;
    try {
      child = io.spawn(command, ['-avd', avd], {env: io.env, detached: true, stdio: 'ignore'});
      child.unref?.();
      child.on?.('error', () => {});
    } catch (error) {
      throw Object.assign(new Error(`emulator: \`${shellLine([command, '-avd', avd])}\` could not run (${error.message}); install the SDK's emulator package and export ANDROID_HOME`), {exitCode: EXIT.TOOL_FAILED});
    }
  } else if (!found.booted) write(`run: emulator: the AVD ${avd} is starting (${found.serial}); waiting for it to boot\n`);
  const deadline = io.now() + EMULATOR_BOOT_TIMEOUT_MS;
  for (;;) {
    found = runningEmulator(io, adb, avd);
    if (found?.booted) return found.serial;
    if (io.now() > deadline) throw Object.assign(new Error(`emulator: the AVD ${avd} did not boot within ${EMULATOR_BOOT_TIMEOUT_MS / 1000} s (\`adb devices\` and the emulator window say why)`), {exitCode: EXIT.TOOL_FAILED});
    await io.sleep(EMULATOR_POLL_MS);
  }
}

// ---- The run ------------------------------------------------------------------------------------------------------------

/**
 * The verb's whole run against `io`; resolves to the exit code. `deps` replaces the other verbs it calls (`shell`,
 * `apply`, `doctor.diagnose`) — tests pass fakes; the real ones are loaded when the step runs, so a broken module of
 * another verb never breaks `--dry-run`.
 */
async function main(argv, io = defaultIo(), deps = {}) {
  const write = text => io.stdout.write(text);
  const options = parse(argv);
  try {
    const appRoot = findApp(io, options);
    const appJson = readAppJson(appRoot);
    const planned = plan(io, appRoot, appJson, options);
    if (options.dryRun) {
      write(formatPlan(appRoot, options, planned, io.cwd()));
      return EXIT.OK;
    }
    const total = planned.steps.length;
    let index = 0;
    const step = (id, text) => {
      index = planned.steps.findIndex(entry => entry.id === id) + 1;
      write(`run: ${index}/${total} ${text}\n`);
    };
    const platform = options.platform;
    const folder = path.join(appRoot, platform);

    // 1. The native project: the shell generated (written when absent, checked when present), or the app's own checked.
    if (planned.source === 'shell') {
      const shellMain = deps.shellMain ?? require('./shell').main;
      const code = await shellMain(['--ensure', '--platform', platform, '--app', appRoot], io);
      if (code !== 0) throw refusal(`shell: ${platform}/ differs from package.json (astryx.shell) — the lines above say where: run \`astryx-react-native shell --platform ${platform}\` to regenerate it, or undo the hand edit`);
      step('shell', `shell: ${platform}/ matches package.json (astryx.shell)`);
    } else {
      const applyMain = deps.applyMain ?? require('./apply').main;
      const code = await applyMain(['--check', '--platform', platform, '--app', appRoot], io);
      if (code !== 0) throw refusal(`apply: ${platform}/ lacks the platform's declarations — the lines above say which: run \`astryx-react-native apply --platform ${platform}\` to write them`);
      step('apply', `apply: ${platform}/ carries the platform's declarations`);
    }

    // 2. The machine: doctor's items for the build, then the platform's tools.
    const diagnose = deps.diagnose ?? require('./doctor').diagnose;
    const report = await diagnose(io, {app: appRoot, platform});
    const wanted = doctorItems(platform);
    const items = [...wanted.map(id => report.checks.find(check => check.id === id)).filter(Boolean), ...platformToolItems(io, appRoot, platform)];
    const failed = items.filter(check => check.status === 'fail');
    if (failed.length) {
      for (const check of failed) write(`${formatItem(check)}\n`);
      throw refusal(`doctor: ${failed.length} item${failed.length === 1 ? '' : 's'} to fix before a ${platform} build (above); \`astryx-react-native doctor --platform ${platform}\` has every item`);
    }
    step('doctor', `doctor: ${items.map(check => check.label.replace(/^(?:iOS|Android): /, '')).join(', ')}`);

    // 3. iOS: the gems under the app, then the pods when they are missing or stale.
    if (platform === 'ios') {
      const useBundle = hasGemfile(appRoot);
      if (useBundle) {
        const env = bundleEnv(io, appRoot);
        const check = probe(io, 'bundle', ['check'], {cwd: appRoot, env});
        if (check.found) step('bundle', `bundle: the Gemfile's gems are installed under ${env.BUNDLE_PATH}/`);
        else {
          write(`run: bundle install into ${env.BUNDLE_PATH}/ (${check.output.split('\n')[0] || 'a gem is missing'})\n`);
          const result = await runStreamed(io, 'bundle', ['install'], {cwd: appRoot, env});
          if (result.error || result.status !== 0) return fail(io, toolFailure('bundle', ['bundle', 'install'], result));
          step('bundle', `bundle: the Gemfile's gems are installed under ${env.BUNDLE_PATH}/`);
        }
      }
      const reason = podInstallReason(folder);
      if (reason) {
        const command = useBundle ? ['bundle', 'exec', 'pod', 'install'] : ['pod', 'install'];
        write(`run: pod install in ios/ (${reason})\n`);
        const result = await runStreamed(io, command[0], command.slice(1), {cwd: folder, env: {...(useBundle ? bundleEnv(io, appRoot) : io.env), RCT_METRO_PORT: String(planned.port)}});
        if (result.error || result.status !== 0) return fail(io, toolFailure('pods', command, result));
        step('pods', 'pods: installed');
      } else step('pods', 'pods: ios/Pods is current (ios/Pods/Manifest.lock equals ios/Podfile.lock)');
    }

    // 4. The target: the Android emulator when one is asked for; the iOS simulator, booted.
    let target = null;
    let simulator = null;
    if (platform === 'android' && options.emulator && options.launch) {
      target = await ensureEmulator(io, options.emulator, write);
      step('emulator', `emulator: the AVD ${options.emulator} is ${target}`);
    }
    if (planned.onSimulator) {
      simulator = pickSimulator(io, options.simulator);
      bootSimulator(io, simulator, write);
      target = simulator.udid;
      step('simulator', `simulator: ${simulator.name} (${simulator.runtime}, ${simulator.udid}) is booted`);
    }

    // 5. Metro: a dev server already on the port is used; otherwise this verb's, kept running after the build.
    const bin = reactNativeBin(appRoot, io);
    if (!bin) throw refusal(`react-native is not installed in the app (${NOT_INSTALLED}): run ${appCommands(appRoot, {env: io.env}).install} in it first`);
    let metro = null;
    if (options.metro) {
      const state = await probeMetro(io, planned.port);
      if (state === 'running') step('metro', `metro: a dev server already answers on port ${planned.port}; using it`);
      else if (state === 'other') throw refusal(`metro: something that is not a dev server listens on port ${planned.port}: stop it, or pass --port <n> for another`);
      else {
        write(`run: metro: starting the dev server on port ${planned.port}\n`);
        metro = await startMetro(io, appRoot, planned.port, bin, {write, maxWorkers: options.maxWorkers});
        step('metro', `metro: the dev server answers on port ${planned.port}`);
      }
    }

    // 6. The build (and, for a device or Android, the launch) through the React Native CLI, its output streamed.
    const rnArgs = reactNativeArgs(options, planned.port, target);
    step('build', shellLine(['react-native', ...rnArgs]));
    // The dev-server port is compiled into React-Core (RCT_METRO_PORT at xcodebuild time; 8081 when unset), so the
    // build gets the port Metro listens on — `run-ios` exports the same, `build-ios` has no --port of its own.
    const result = await runStreamed(io, bin.command, [...bin.args, ...rnArgs], {cwd: appRoot, env: {...io.env, RCT_METRO_PORT: String(planned.port)}});
    if (result.error || result.status !== 0) {
      metro?.child.kill('SIGINT');
      return fail(io, toolFailure('build', ['react-native', ...rnArgs], result));
    }
    // 7. iOS Simulator: the built app installed and launched.
    if (simulator) {
      try {
        const project = xcodeProject(folder, options.extra);
        const app = builtApp(io, folder, project, options.configuration);
        write(`run: launch: ${app.bundleId} (${path.relative(appRoot, app.appPath) || app.appPath})\n`);
        await installAndLaunch(io, simulator, app);
      } catch (error) {
        metro?.child.kill('SIGINT');
        throw error;
      }
      step('launch', `launch: ${simulator.name} runs the app`);
    }
    if (!metro) {
      write(`run: done${options.launch ? `: the app is on the ${platform === 'ios' ? (options.device ? 'device' : 'Simulator') : (options.device ? 'device' : 'emulator')}` : ''}\n`);
      return EXIT.OK;
    }
    write(`run: done: the app is running; Metro stays on port ${planned.port} (Ctrl-C stops it)\n`);
    const off = io.onSignal(() => metro.child.kill('SIGINT'));
    const exit = await metro.exited;
    off();
    // Metro ended: by Ctrl-C (a signal, no status) or on its own (its status); an exit code of its own is a tool failure.
    return exit.error || (exit.status !== null && exit.status !== 0) ? EXIT.TOOL_FAILED : EXIT.OK;
  } catch (error) {
    if (error instanceof UsageError) throw error;
    if (!Number.isInteger(error?.exitCode)) throw error;
    io.stderr.write(`run: ${error.message}\n`);
    return error.exitCode;
  }
}

/** The tool-failure exit: the message on stderr, exit 2. */
function fail(io, message) {
  io.stderr.write(`run: ${message}\n`);
  return EXIT.TOOL_FAILED;
}

/** The verb under the dispatcher (which answers --help and prints a UsageError with the usage). */
function run(argv, io) {
  return main(argv, io);
}

module.exports = {
  name: 'run',
  summary: 'build the app and launch it on the iOS Simulator, an Android emulator or a device, with Metro (shell, doctor and the pods first)',
  usage: USAGE,
  run,
  main,
  parse,
  plan,
  formatPlan,
  nativeSource,
  reactNativeArgs,
  doctorItems,
  platformToolItems,
  podInstallReason,
  listSimulators,
  pickSimulator,
  xcodeProject,
  builtApp,
  bundleEnv,
  metroPort,
  runStreamed,
  shellLine,
  USAGE,
  EXIT,
  BUNDLE_PATH,
  TAIL_LINES,
  POD_INSTALL_RULE, METRO_CONFIG_FILE};
