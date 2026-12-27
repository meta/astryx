// Copyright (c) Meta Platforms, Inc. and affiliates.

// `astryx-react-native shell [--platform ios|android] [--profile <name>[,<name>]] [--check | --ensure | --save-lock |
// --entry-only] [--app <dir>]`: writes (or checks) an app's ios/ and android/ folders from astryx.shell in its package.json
// (docs/architecture/app-shell.md; platform/shell/index.js). `--entry-only` writes the pre-entry .astryx/ alone (the
// files the config plugin writes at prebuild), for a checkout no build or prebuild has run in. Exit codes: 0 done or clean, 1 a check found differences,
// 2 a usage or manifest error. `main` is the verb's whole run (platform/shell/cli.js re-exports it for the older entry
// point `node platform/shell/cli.js …`, with or without the leading word `shell`).
'use strict';

const fs = require('fs');
const path = require('path');

const shell = require('../../shell/index');
const {defaultIo} = require('../io');
const {selectedProfiles} = require('../../shell/manifest');

const USAGE = `Usage: shell [--platform ios|android] [--profile <name>[,<name>]] [--check [--auto-upgrade] | --ensure | --save-lock | --entry-only] [--app <dir>]

  shell             write ios/ and android/ (and the pre-entry .astryx/entry.js) from package.json (astryx.shell);
                    generated folders are not committed
  shell --check     generate to memory and compare with ios/ and android/: exit 1 with the differing paths
  shell --ensure    a platform folder with nothing of the generator's in it is written; one with generated files is
                    checked as --check does (exit 1 on drift). For a verify step or a runner that then builds: after
                    it, ios/Podfile and android/gradlew exist, and a hand edit still fails. A .astryx/ an earlier
                    package version wrote (its marker's digests all match) is regenerated after an upgrade, one line
  --auto-upgrade    with --check: the same regeneration of a .astryx/ an earlier version wrote; a hand edit still fails
  shell --entry-only
                    write only the pre-entry .astryx/ (the files a build or the config plugin's prebuild writes), so
                    tsc, Jest and the bundler resolve it in a checkout nothing has built yet; touches no native folder
                    (ios/, android/, Pods, Gradle). A second run changes nothing. Profiles: --profile, else the names
                    in ASTRYX_SHELL_PROFILE (comma-separated), else the base block
  shell --save-lock copy ios/Podfile.lock to shell/ios/Podfile.lock (the committed lock the generator copies in)
  --if-present      with --check: a platform folder with nothing of the generator's in it — absent, or only build output
                    such as Pods/, a workspace or build/ left from before — is skipped, not reported missing (a checkout
                    no build has written yet; the repository guard covers tracked files)
  --platform        one platform only (default both)
  --profile         apply the manifest's profiles, in order (--profile dev,testing or repeated)
  --app             the app folder (default: the nearest package.json above the working directory)
`;

function parse(argv) {
  const options = {platforms: null, profiles: [], mode: 'write', app: null, ifPresent: false};
  const args = [...argv];
  const modes = new Set();
  if (args[0] === 'shell') args.shift(); // the older entry point `node platform/shell/cli.js shell …`
  while (args.length) {
    const arg = args.shift();
    const value = () => {
      if (!args.length || args[0].startsWith('--')) throw new Error(`${arg} needs a value`);
      return args.shift();
    };
    if (arg === '--platform') {
      const platform = value();
      if (!shell.PLATFORMS.includes(platform)) throw new Error(`--platform ${platform}: ios or android`);
      options.platforms = [platform];
    } else if (arg === '--profile') options.profiles.push(...value().split(',').map(name => name.trim()).filter(Boolean));
    else if (arg === '--check') modes.add(options.mode = 'check');
    else if (arg === '--save-lock') modes.add(options.mode = 'save-lock');
    else if (arg === '--entry-only') modes.add(options.mode = 'entry-only');
    else if (arg === '--if-present') options.ifPresent = true;
    else if (arg === '--ensure') modes.add(options.mode = 'ensure');
    else if (arg === '--auto-upgrade') options.autoUpgrade = true;
    else if (arg === '--app') options.app = path.resolve(value());
    else if (arg === '--help' || arg === '-h') options.mode = 'help';
    else throw new Error(`unknown argument ${arg}`);
  }
  if (modes.has('entry-only') && modes.size > 1) throw new Error(`--entry-only cannot be combined with ${[...modes].filter(mode => mode !== 'entry-only').map(mode => `--${mode}`).join(', ')}`);
  if (options.mode === 'entry-only' && (options.platforms || options.ifPresent || options.autoUpgrade)) throw new Error('--entry-only writes .astryx/ alone: --platform, --if-present and --auto-upgrade do not apply');
  return options;
}

async function main(argv, io = defaultIo()) {
  let options;
  try {
    options = parse(argv);
  } catch (error) {
    io.stderr.write(`shell: ${error.message}\n\n${USAGE}`);
    return 2;
  }
  if (options.mode === 'help') {
    io.stdout.write(USAGE);
    return 0;
  }
  const appRoot = options.app ?? shell.findAppRoot(io.cwd());
  if (options.mode === 'save-lock') {
    const {saved} = shell.saveLock(appRoot);
    io.stdout.write(`shell: saved ${saved}\n`);
    return 0;
  }
  if (options.mode === 'entry-only') {
    // The pre-entry alone, through the generator's own write of .astryx/ (the config plugin's prebuild writes it the
    // same way): identical files are left untouched, so a second run changes nothing; no platform folder is read or written.
    const profiles = selectedProfiles(options.profiles, {env: io.env ?? process.env});
    const result = await shell.write(appRoot, {profiles, platforms: [shell.ENTRY_DIR], withEntry: true});
    for (const warning of result.warnings) io.stderr.write(`shell: ${warning}\n`);
    const applied = result.manifest.shell.applied.length ? ` (profiles ${result.manifest.shell.applied.join(', ')})` : '';
    io.stdout.write(`shell: ${shell.ENTRY_DIR}/ — ${result.entry.written} written, ${result.entry.unchanged} unchanged, ${result.entry.removed} removed${applied}; entry only, no native folder touched\n`);
    return 0;
  }
  const run = {profiles: options.profiles, ...(options.platforms ? {platforms: options.platforms} : {})};
  if (options.mode === 'ensure') {
    // The platforms with nothing generated yet are written; the rest are checked. The pre-entry likewise: written when
    // absent, checked when present (never overwritten by --ensure).
    const probe = await shell.check(appRoot, run);
    const absent = Object.entries(probe.platforms).filter(([platform, diff]) => !fs.existsSync(path.join(appRoot, platform)) || diff.missing.length === diff.total).map(([platform]) => platform);
    const entryAbsent = Boolean(probe.entry) && probe.entry.missing.length === probe.entry.total;
    if (absent.length || entryAbsent) {
      const written = await shell.write(appRoot, {...run, platforms: absent.length ? absent : [shell.ENTRY_DIR], withEntry: entryAbsent});
      for (const [platform, counts] of Object.entries(written.platforms)) io.stdout.write(`shell: ${platform}/ written (${counts.written} files): it held no generated file\n`);
      if (written.entry) io.stdout.write(`shell: ${shell.ENTRY_DIR}/ written: the pre-entry\n`);
    }
    const present = Object.keys(probe.platforms).filter(platform => !absent.includes(platform));
    if (!present.length && (entryAbsent || !probe.entry)) return 0;
    options = {...options, mode: 'check', platforms: present, ifPresent: false, ensured: true};
    run.platforms = present.length ? present : [shell.ENTRY_DIR];
  }
  if (options.mode === 'check') {
    let result = await shell.check(appRoot, run);
    // --ensure, and --check --auto-upgrade: a .astryx/ that differs only because an earlier package version wrote it
    // (its marker's digests all match) is regenerated, said in one line; a hand edit is still reported below.
    if (result.entry && (result.entry.missing.length || result.entry.changed.length || result.entry.extra.length) && (options.autoUpgrade || options.ensured)) {
      const generated = await shell.generate(appRoot, {...run, platforms: [shell.ENTRY_DIR]});
      const upgraded = shell.upgradeEntry(appRoot, generated.entry, result.entry);
      if (upgraded) {
        if (upgraded.line) io.stdout.write(`${upgraded.line}\n`);
        result = await shell.check(appRoot, run);
      }
    }
    for (const warning of result.warnings) io.stderr.write(`shell: ${warning}\n`);
    if (options.ifPresent) {
      for (const [platform, diff] of Object.entries(result.platforms)) {
        // Present means generated files are there: a folder holding only what a build or pod install left (Pods/, a
        // workspace, build/) from before the generator is not drift, it is a folder no shell run has written yet.
        if (fs.existsSync(path.join(appRoot, platform)) && diff.missing.length < diff.total) continue;
        io.stdout.write(`shell: ${platform}/ ${fs.existsSync(path.join(appRoot, platform)) ? 'holds no generated file (build output only)' : 'is not present'}; nothing to compare\n`);
        delete result.platforms[platform];
      }
      // The pre-entry with them: a checkout no shell run has written has none either. With a platform folder present it
      // is compared (a shell run writes both), so a deleted .astryx/ is reported missing.
      if (result.entry && !fs.existsSync(path.join(appRoot, shell.ENTRY_DIR)) && !Object.keys(result.platforms).length) {
        io.stdout.write(`shell: ${shell.ENTRY_DIR}/ is not present; nothing to compare\n`);
        delete result.entry;
      }
      result.isClean = Object.values(result.platforms).every(diff => !diff.missing.length && !diff.extra.length && !diff.changed.length && !diff.lock.length) && (!result.entry || (!result.entry.missing.length && !result.entry.extra.length && !result.entry.changed.length));
    }
    let lockDiffers = false;
    for (const [platform, diff] of Object.entries(result.platforms)) {
      for (const file of diff.missing) io.stdout.write(`${platform}/${file}: missing\n`);
      for (const file of diff.changed) io.stdout.write(`${platform}/${file}: differs\n`);
      for (const file of diff.extra) io.stdout.write(`${platform}/${file}: not generated (hand-written?)\n`);
      for (const file of diff.lock) {
        lockDiffers = true;
        io.stdout.write(`${platform}/${file}: differs from the committed shell/ios/${file} (pod install changed it): \`shell --save-lock\` to keep it, or restore it from the committed copy and run pod install again\n`);
      }
    }
    if (result.entry) {
      for (const file of result.entry.missing) io.stdout.write(`${shell.ENTRY_DIR}/${file}: missing\n`);
      for (const file of result.entry.changed) io.stdout.write(`${shell.ENTRY_DIR}/${file}: differs\n`);
      for (const file of result.entry.extra) io.stdout.write(`${shell.ENTRY_DIR}/${file}: not generated (the folder is the generator's)\n`);
    }
    const profiles = result.manifest.shell.applied.length ? ` (profiles ${result.manifest.shell.applied.join(', ')})` : '';
    const compared = Object.keys(result.platforms);
    const entryDrift = Boolean(result.entry && (result.entry.missing.length || result.entry.extra.length || result.entry.changed.length));
    const drift = entryDrift || Object.values(result.platforms).some(diff => diff.missing.length || diff.extra.length || diff.changed.length);
    if (result.isClean) io.stdout.write(`shell: ${compared.length ? `${compared.join(' and ')} match package.json` : 'the manifest generates'}${profiles}\n`);
    else {
      // The pre-entry's reason (edited by hand, an extra file, no generator marker), so the summary says why it was not regenerated.
      const why = entryDrift ? (() => {
        const upgrade = shell.entryUpgradeable(appRoot);
        return upgrade.upgradable ? '' : upgrade.why === 'no marker' ? ` (${shell.ENTRY_DIR}/ carries no generator marker)` : ` (${shell.ENTRY_DIR}/ ${upgrade.why.startsWith('edited') ? 'edited by hand' : upgrade.why})`;
      })() : '';
      io.stdout.write(`shell: differences${profiles}${why}${drift ? `; run \`shell${result.manifest.shell.applied.map(name => ` --profile ${name}`).join('')}\` to regenerate` : ''}${lockDiffers ? '; the lock as above' : ''}\n`);
    }
    return result.isClean ? 0 : 1;
  }
  const result = await shell.write(appRoot, run);
  for (const warning of result.warnings) io.stderr.write(`shell: ${warning}\n`);
  for (const [platform, counts] of Object.entries(result.platforms)) {
    io.stdout.write(`shell: ${platform}/ — ${counts.written} written, ${counts.unchanged} unchanged, ${counts.removed} removed${result.manifest.shell.applied.length ? ` (profiles ${result.manifest.shell.applied.join(', ')})` : ''}\n`);
    for (const file of counts.kept) io.stdout.write(`shell: ${platform}/${file} kept as pod install left it (differs from the committed copy; \`shell --save-lock\` keeps it for good)\n`);
  }
  if (result.entry) io.stdout.write(`shell: ${shell.ENTRY_DIR}/ — ${result.entry.written} written, ${result.entry.unchanged} unchanged, ${result.entry.removed} removed\n`);
  return 0;
}

/** The verb under the dispatcher: as the older entry point, an error the generator throws (a manifest error) is exit 2. */
async function run(argv, io) {
  try {
    return await main(argv, io);
  } catch (error) {
    io.stderr.write(`${error.message}\n`);
    return 2;
  }
}

module.exports = {
  name: 'shell',
  summary: 'write or check the app\'s generated ios/ and android/ folders from package.json (astryx.shell)',
  usage: USAGE,
  run,
  main,
  parse,
  USAGE,
};
