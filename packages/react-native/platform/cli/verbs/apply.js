// Copyright (c) Meta Platforms, Inc. and affiliates.

// `astryx-react-native apply [--check] [--platform ios|android] [--app <dir>]`: the config plugin's declarations applied to
// an app's OWN native projects — the JavaScript-only React Native app that has its AppDelegate and MainApplication already
// and will not take the generated shell (`shell`), and has no framework prebuild to run the plugin for it. It applies the same
// pure, idempotent functions the plugin and the shell generator use (platform/plugin/index.js `apply*`) to the files in
// place: ios/<Target>/Info.plist and PrivacyInfo.xcprivacy (as data, written back as plists), ios/Podfile (text),
// android/gradle.properties (entries) and android/app/src/main/AndroidManifest.xml (as data, written back by the
// generator's XML writer). Options come from package.json `astryx` — the plugin's options, with no `shell` block (an
// app with one generates its shell instead). `--check` compares what apply would write with what is there, as data
// where the file is data (so formatting is not a difference), and exits 1 naming the files that differ; `apply` writes
// them and says which. Running it again changes nothing. A verb of the package's command line (platform/cli/index.js):
// `run(argv, io)` reads the machine through `io` only; `planApply`/`writePlan` are the pure core `doctor` calls too.
'use strict';

const fs = require('fs');
const path = require('path');

const plugin = require('../../plugin');
const {parsePlist, plist, parseXml, xml, stableStringify} = require('../../shell/format');
const {parseProperties, serializeProperties} = require('../../shell/android');
const {findAppRoot, manifestWarnings} = require('../../shell/manifest');
const {UsageError, defaultIo} = require('../io');

const PLATFORMS = ['ios', 'android'];

/** The plugin's options from package.json `astryx` (everything but `shell`, which this command refuses, and the retired `stage` block, which it ignores). */
function readOptions(appRoot) {
  const file = path.join(appRoot, 'package.json');
  if (!fs.existsSync(file)) throw new Error(`${file} does not exist (an app folder has one)`);
  const json = JSON.parse(fs.readFileSync(file, 'utf8'));
  const astryx = json.astryx;
  if (typeof astryx !== 'object' || astryx === null || Array.isArray(astryx)) {
    throw new Error(`${file} has no "astryx" block; the least apply needs:\n${JSON.stringify({astryx: {capabilities: []}}, null, 2)}`);
  }
  if (astryx.shell !== undefined) throw new Error(`${file} has an astryx.shell block: this app generates its native shell — run \`shell\`, which applies the declarations itself`);
  const {stage: _retiredStage, ...options} = astryx;
  plugin.normalize(options, {projectRoot: appRoot});
  return options;
}

/** The iOS app targets' folders: each ios/<Name>/Info.plist that is not a test bundle's or the Pods'. */
function iosTargets(appRoot) {
  const ios = path.join(appRoot, 'ios');
  if (!fs.existsSync(ios)) return [];
  return fs
    .readdirSync(ios, {withFileTypes: true})
    .filter(entry => entry.isDirectory() && entry.name !== 'Pods' && entry.name !== 'build' && !/Tests?$/.test(entry.name) && fs.existsSync(path.join(ios, entry.name, 'Info.plist')))
    .map(entry => entry.name)
    .sort();
}

/**
 * What apply writes for an app, as `[{file (app-relative), current: string|null, next: string, same: boolean, note?}]`:
 * `same` compares as data where the file is data. Pure over the file system's current content.
 */
function planApply(appRoot, options, platforms = PLATFORMS) {
  const context = {projectRoot: appRoot};
  const plans = [];
  const read = file => (fs.existsSync(path.join(appRoot, file)) ? fs.readFileSync(path.join(appRoot, file), 'utf8') : null);
  const asData = (file, parse, next) => {
    const current = read(file);
    const same = current !== null && stableStringify(parse(current)) === stableStringify(parse(next));
    return {file, current, next, same};
  };
  if (platforms.includes('ios')) {
    const targets = iosTargets(appRoot);
    if (!targets.length && fs.existsSync(path.join(appRoot, 'ios'))) throw new Error('ios/ has no <Target>/Info.plist: apply edits an existing Xcode project');
    for (const target of targets) {
      const infoFile = `ios/${target}/Info.plist`;
      const info = parsePlist(read(infoFile), infoFile);
      plans.push(asData(infoFile, text => parsePlist(text, infoFile), plist(plugin.applyInfoPlist(info, options, context))));
      const privacyFile = `ios/${target}/PrivacyInfo.xcprivacy`;
      const privacyText = read(privacyFile);
      const privacy = privacyText === null ? {} : parsePlist(privacyText, privacyFile);
      const privacyPlan = asData(privacyFile, text => parsePlist(text, privacyFile), plist(plugin.applyPrivacyManifest(privacy, options, context)));
      if (privacyText === null) privacyPlan.note = `${privacyFile} is new: add it to the ${target} target's Copy Bundle Resources`;
      plans.push(privacyPlan);
    }
    const podfile = read('ios/Podfile');
    if (podfile !== null) {
      const next = plugin.applyPodfile(handIntegrationRemoved(podfile), options, context);
      plans.push({file: 'ios/Podfile', current: podfile, next, same: next === podfile});
    } else if (targets.length) plans.push({file: 'ios/Podfile', current: null, next: null, same: true, note: 'ios/Podfile is absent: nothing to link the capabilities after use_native_modules!'});
  }
  if (platforms.includes('android')) {
    const propertiesFile = 'android/gradle.properties';
    const properties = read(propertiesFile);
    if (properties !== null) {
      const entries = parseProperties(properties);
      while (entries.length && entries[entries.length - 1].type === 'empty') entries.pop(); // the file's trailing newline is not a blank line
      const next = serializeProperties(plugin.applyGradleProperties(entries, options, context));
      plans.push(asData(propertiesFile, text => parseProperties(text).filter(entry => entry.type === 'property'), next));
    }
    const manifestFile = 'android/app/src/main/AndroidManifest.xml';
    const manifest = read(manifestFile);
    if (manifest !== null) {
      // The writer's XML declaration only where the app's file had one (Android Studio's template has none): a smaller diff.
      let next = xml(plugin.applyAndroidManifest(parseXml(manifest, manifestFile), options, context));
      if (!/^\s*<\?xml/.test(manifest)) next = next.replace(/^<\?xml[^>]*\?>\n/, '');
      plans.push(asData(manifestFile, text => parseXml(text, manifestFile), next));
    }
    if (properties === null && manifest === null && fs.existsSync(path.join(appRoot, 'android'))) throw new Error('android/ has neither gradle.properties nor app/src/main/AndroidManifest.xml: apply edits an existing Gradle project');
  }
  if (!plans.length) throw new Error(`${appRoot} has no ios/ or android/ project to apply to`);
  return plans;
}

/**
 * A Podfile integrated by hand (the README's manual steps, before `apply`): the helper's require — `require_relative`
 * or `require` of `…/podfile/astryx_platform` — and the `astryx_capabilities(…)` call, written without the plugin's
 * marker comment. The plugin replaces only lines carrying its marker, so these would be duplicated; they are removed
 * here and the plugin writes its own (marked) lines in their place. A line with the marker is the plugin's and stays.
 */
function handIntegrationRemoved(podfile) {
  return podfile
    .split('\n')
    .filter(line => line.includes(plugin.PODFILE_MARK) || !(/^\s*require(?:_relative)?\b.*astryx_platform/.test(line) || /^\s*astryx_capabilities\s*\(/.test(line)))
    .join('\n');
}

/** Writes the plan's differing files; returns `{written: string[], unchanged: string[], notes: string[]}`. */
function writePlan(appRoot, plans) {
  const written = [];
  const unchanged = [];
  const notes = [];
  for (const plan of plans) {
    if (plan.note) notes.push(plan.note);
    if (plan.same || plan.next === null) unchanged.push(plan.file);
    else {
      fs.mkdirSync(path.dirname(path.join(appRoot, plan.file)), {recursive: true});
      fs.writeFileSync(path.join(appRoot, plan.file), plan.next);
      written.push(plan.file);
    }
  }
  return {written, unchanged, notes};
}

const USAGE = `Usage: apply [--check] [--platform ios|android] [--app <dir>]
  Applies the config plugin's declarations (package.json "astryx": capabilities, permissions, web, android) to the app's own
  native projects in place: ios/<Target>/Info.plist and PrivacyInfo.xcprivacy, ios/Podfile, android/gradle.properties and
  android/app/src/main/AndroidManifest.xml. For an app that keeps its own shell; an app with astryx.shell runs \`shell\`.
  --check           report the files apply would change (exit 1) instead of writing them
  --platform        one platform only (default: both that exist)
  --app             the app folder (default: the nearest package.json above the working directory)
`;

/** The verb's flags; a wrong one is a UsageError (exit 2 with the usage, by the dispatcher). */
function parse(argv, cwd) {
  const options = {check: false, platforms: null, app: null, help: false};
  const args = [...argv];
  if (args[0] === 'apply') args.shift(); // the older entry point `node platform/shell/cli.js apply …`
  while (args.length) {
    const arg = args.shift();
    if (arg === '--check') options.check = true;
    else if (arg === '--platform') {
      const platform = args.shift();
      if (!PLATFORMS.includes(platform)) throw new UsageError(`--platform ${platform}: ios or android`);
      options.platforms = [platform];
    } else if (arg === '--app') {
      if (!args.length || args[0].startsWith('--')) throw new UsageError('--app needs a value');
      options.app = path.resolve(cwd, args.shift());
    } else if (arg === '--help' || arg === '-h') options.help = true;
    else throw new UsageError(`unknown argument ${arg}`);
  }
  return options;
}

/** The package.json `astryx` block's non-error warnings (a retired `stage` block); none when the file cannot be read. */
function retiredWarnings(appRoot) {
  try {
    return manifestWarnings(JSON.parse(fs.readFileSync(path.join(appRoot, 'package.json'), 'utf8')).astryx);
  } catch {
    return [];
  }
}

/**
 * `apply --check` for a program (`doctor`): `{clean, differing: [{file, state: 'missing'|'differs'}], notes}` for the app,
 * or a thrown error with the reason apply cannot run there (no astryx block, a shell app, no native project).
 */
function checkApply(appRoot, platforms = PLATFORMS) {
  const plans = planApply(appRoot, readOptions(appRoot), platforms);
  const differing = plans.filter(plan => !plan.same && plan.next !== null).map(plan => ({file: plan.file, state: plan.current === null ? 'missing' : 'differs'}));
  return {clean: !differing.length, differing, notes: plans.filter(plan => plan.note).map(plan => plan.note)};
}

/** The verb: exit 0 done or clean, 1 `--check` found differences, 2 usage or a manifest/project error (thrown bare; the dispatcher maps it). */
async function run(argv, io = defaultIo()) {
  const options = parse(argv, io.cwd());
  if (options.help) {
    io.stdout.write(USAGE);
    return 0;
  }
  const appRoot = options.app ?? findAppRoot(io.cwd());
  const platforms = options.platforms ?? PLATFORMS;
  if (options.check) {
    const {clean, differing, notes} = checkApply(appRoot, platforms);
    for (const {file, state} of differing) io.stdout.write(`${file}: ${state}\n`);
    for (const note of notes) io.stdout.write(`note: ${note}\n`);
    io.stdout.write(clean ? 'apply: the native projects carry the declarations\n' : `apply: ${differing.length} file(s) would change; run \`apply\`\n`);
    return clean ? 0 : 1;
  }
  for (const warning of retiredWarnings(appRoot)) io.stderr.write(`apply: ${warning}\n`);
  const {written, unchanged, notes} = writePlan(appRoot, planApply(appRoot, readOptions(appRoot), platforms));
  io.stdout.write(`apply: ${written.length} written, ${unchanged.length} unchanged${written.length ? ` — ${written.join(', ')}` : ''}\n`);
  for (const note of notes) io.stdout.write(`note: ${note}\n`);
  return 0;
}

/** The older entry point's whole run (`node platform/shell/cli.js apply …`): errors become exit 2 with the message, as `shell`'s. */
async function main(argv, io = defaultIo()) {
  try {
    return await run(argv, io);
  } catch (error) {
    io.stderr.write(`apply: ${error.message}\n${error instanceof UsageError ? `\n${USAGE}` : ''}`);
    return 2;
  }
}

module.exports = {
  name: 'apply',
  summary: 'apply the config plugin\'s declarations to an app\'s own ios/ and android/ projects (an app without astryx.shell)',
  usage: USAGE,
  run,
  main,
  parse,
  checkApply,
  planApply,
  writePlan,
  readOptions,
  iosTargets,
  USAGE,
};
