// Copyright (c) Meta Platforms, Inc. and affiliates.

// `shell --entry-only` (platform/cli/verbs/shell.js): writes the app's pre-entry .astryx/ and nothing else — the same
// files the config plugin's prebuild step writes — for a checkout no build or prebuild has run in. A snapshot of the
// whole app folder before and after shows the only change; a second run changes nothing; profiles come from --profile,
// else ASTRYX_SHELL_PROFILE; npm/yarn's flat node_modules and pnpm's isolated one resolve alike. Fixtures are temporary
// folders. Run: node --test platform/cli/verbs/shell-entry-only.test.cjs
'use strict';

const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {test} = require('node:test');

const verb = require('./shell');
const {captureIo} = require('../io');
const {selectedProfiles, PROFILE_ENV} = require('../../shell/manifest');
const {staticFont} = require('../../shell/fonts.fixtures.cjs');

const DATA_VERSION = require('../../../package.json').dependencies['@formatjs/intl-pluralrules'];

const SHELL = {
  name: 'EntryOnlyApp',
  displayName: 'Entry Only',
  entry: 'index.app',
  fonts: ['assets/fonts/*.ttf'],
  localizations: ['en', 'fr'],
  ios: {bundleIdentifier: 'org.example.entryonly'},
  android: {applicationId: 'org.example.entryonly'},
  profiles: {testing: {entry: 'index.testing'}, dev: {displayName: 'Entry Only Dev'}},
};

/** The plural-rules data package as an installer puts it in `dir`/node_modules. */
function installData(dir, names = ['en', 'fr']) {
  const root = path.join(dir, 'node_modules/@formatjs/intl-pluralrules');
  fs.mkdirSync(path.join(root, 'locale-data'), {recursive: true});
  fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify({name: '@formatjs/intl-pluralrules', version: DATA_VERSION}));
  for (const name of names) fs.writeFileSync(path.join(root, `locale-data/${name}.js`), '// data\n');
}

/**
 * A fresh checkout of an app whose native projects a framework generates: package.json with astryx.shell, its entry files, a font, a lockfile, and (as a
 * checkout that once ran a build might) leftover native folders whose bytes must stay as they are. `layout`: 'flat'
 * (npm and yarn: the data package in the app's node_modules; the library is this checkout's own) or 'pnpm' (the library
 * linked from its store folder, its dependency beside it in the store and nowhere in the app's node_modules).
 */
function app({astryx = {capabilities: [], shell: SHELL}, layout = 'flat', lockfile = 'package-lock.json'} = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-entry-only-'));
  fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify({name: 'entry-only-app', private: true, main: 'src/index.js', ...(astryx ? {astryx} : {})}, null, 2));
  fs.writeFileSync(path.join(root, lockfile), '{}\n');
  fs.mkdirSync(path.join(root, 'src'));
  fs.writeFileSync(path.join(root, 'src/index.js'), "import '../.astryx/entry';\n");
  fs.writeFileSync(path.join(root, 'index.app.js'), 'export {};\n');
  fs.writeFileSync(path.join(root, 'index.testing.js'), 'export {};\n');
  fs.mkdirSync(path.join(root, 'assets/fonts'), {recursive: true});
  fs.writeFileSync(path.join(root, 'assets/fonts/Figtree-Regular.ttf'), staticFont({family: 'Figtree', subfamily: 'Regular', postScriptName: 'Figtree-Regular', weightClass: 400}));
  fs.mkdirSync(path.join(root, 'ios/Pods'), {recursive: true});
  fs.writeFileSync(path.join(root, 'ios/Pods/Manifest.lock'), 'leftover\n');
  fs.mkdirSync(path.join(root, 'android/.gradle'), {recursive: true});
  fs.writeFileSync(path.join(root, 'android/.gradle/cache'), 'leftover\n');
  if (layout === 'flat') installData(root);
  else {
    const store = path.join(root, 'node_modules/.pnpm/@astryxdesign+react-native@0.1.0/node_modules');
    const library = path.join(store, '@astryxdesign/react-native');
    fs.mkdirSync(path.join(library, 'src/shell/plural-data'), {recursive: true});
    fs.writeFileSync(path.join(library, 'package.json'), JSON.stringify({name: '@astryxdesign/react-native', version: '0.1.0', dependencies: {'@formatjs/intl-pluralrules': DATA_VERSION}}));
    for (const name of ['en', 'fr']) fs.writeFileSync(path.join(library, `src/shell/plural-data/${name}.ts`), `import '@formatjs/intl-pluralrules/locale-data/${name}.js';\n`);
    installData(path.join(store, '..'));
    fs.mkdirSync(path.join(root, 'node_modules/@astryxdesign'), {recursive: true});
    fs.symlinkSync(library, path.join(root, 'node_modules/@astryxdesign/react-native'), 'dir');
  }
  return root;
}

/** Every file and folder under `root` (symlinks not followed) → sha256 of its bytes and its mtime; folders and links marked. */
function snapshot(root) {
  const out = new Map();
  const walk = (dir, prefix) => {
    for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
      const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
      const full = path.join(dir, entry.name);
      if (entry.isSymbolicLink()) out.set(relative, `link ${fs.readlinkSync(full)}`);
      else if (entry.isDirectory()) {
        out.set(`${relative}/`, 'dir');
        walk(full, relative);
      } else out.set(relative, `${crypto.createHash('sha256').update(fs.readFileSync(full)).digest('hex')} ${fs.statSync(full).mtimeMs}`);
    }
  };
  walk(root, '');
  return out;
}

function changes(before, after) {
  const added = [...after.keys()].filter(key => !before.has(key)).sort();
  const removed = [...before.keys()].filter(key => !after.has(key)).sort();
  const changed = [...after.keys()].filter(key => before.has(key) && before.get(key) !== after.get(key)).sort();
  return {added, removed, changed};
}

async function run(root, args = [], env = {}) {
  const io = captureIo({cwd: root, env});
  const code = await verb.run(['--entry-only', ...args], io);
  return {code, out: io.out, err: io.err};
}

test('writes exactly the pre-entry files under .astryx/ and nothing else in the app (whole-tree snapshot before and after)', async () => {
  const root = app();
  const before = snapshot(root);
  const result = await run(root);
  assert.equal(result.code, 0, result.err);
  assert.match(result.out, /^shell: \.astryx\/ — 4 written, 0 unchanged, 0 removed; entry only, no native folder touched\n$/);
  assert.deepEqual(changes(before, snapshot(root)), {added: ['.astryx/', '.astryx/.generated.json', '.astryx/entry.js', '.astryx/fonts.js', '.astryx/fonts.json'], removed: [], changed: []});
  const entry = fs.readFileSync(path.join(root, '.astryx/entry.js'), 'utf8');
  assert.match(entry, /^import '@astryxdesign\/react-native\/shell\/plural-data\/en';$/m);
  assert.match(entry, /^import '@astryxdesign\/react-native\/shell\/plural-data\/fr';$/m);
  assert.match(entry, /^import '\.\/fonts\.js';$/m);
  assert.match(entry, /^import '\.\.\/index\.app';$/m);
});

test('idempotent: a second run writes nothing (bytes and mtimes unchanged)', async () => {
  const root = app();
  assert.equal((await run(root)).code, 0);
  const once = snapshot(root);
  const again = await run(root);
  assert.equal(again.code, 0, again.err);
  assert.match(again.out, /— 0 written, 4 unchanged, 0 removed;/);
  assert.deepEqual(changes(once, snapshot(root)), {added: [], removed: [], changed: []});
});

test('the same files a host adapter\'s prebuild step writes (base block: its writeShellEntry is this generator call)', async () => {
  const cli = app();
  const plugin = app();
  assert.equal((await run(cli)).code, 0);
  const shellIndex = require('../../shell/index');
  await shellIndex.write(plugin, {platforms: [shellIndex.ENTRY_DIR], withEntry: true});
  const files = dir => Object.fromEntries(fs.readdirSync(dir).sort().map(name => [name, fs.readFileSync(path.join(dir, name), 'utf8')]));
  assert.deepEqual(files(path.join(cli, '.astryx')), files(path.join(plugin, '.astryx')));
});

test('without an astryx.shell block: exit 2 with the generator\'s message, nothing written', async () => {
  for (const astryx of [null, {capabilities: []}]) {
    const root = app({astryx});
    const before = snapshot(root);
    const result = await run(root);
    assert.equal(result.code, 2);
    assert.match(result.err, /has no astryx\.shell block/);
    assert.deepEqual(changes(before, snapshot(root)), {added: [], removed: [], changed: []});
  }
});

test('profiles: --profile, else ASTRYX_SHELL_PROFILE (comma-separated), else the base block; an unknown name fails cleanly', async () => {
  assert.equal(PROFILE_ENV, 'ASTRYX_SHELL_PROFILE');
  assert.deepEqual(selectedProfiles([], {env: {}}), []);
  assert.deepEqual(selectedProfiles([], {env: {ASTRYX_SHELL_PROFILE: ' dev, testing ,'}}), ['dev', 'testing']);
  assert.deepEqual(selectedProfiles(['testing'], {env: {ASTRYX_SHELL_PROFILE: 'dev'}}), ['testing']);

  const entryOf = root => fs.readFileSync(path.join(root, '.astryx/entry.js'), 'utf8');
  const byFlag = app();
  const flag = await run(byFlag, ['--profile', 'testing']);
  assert.equal(flag.code, 0, flag.err);
  assert.match(flag.out, /\(profiles testing\)/);
  assert.match(entryOf(byFlag), /^import '\.\.\/index\.testing';$/m);

  const byEnv = app();
  const env = await run(byEnv, [], {ASTRYX_SHELL_PROFILE: 'testing'});
  assert.equal(env.code, 0, env.err);
  assert.equal(entryOf(byEnv), entryOf(byFlag));

  // The flag wins over the environment.
  const both = app();
  assert.equal((await run(both, ['--profile', 'dev'], {ASTRYX_SHELL_PROFILE: 'testing'})).code, 0);
  assert.match(entryOf(both), /^import '\.\.\/index\.app';$/m);

  // Switching back to the base block rewrites the entry in place; still nothing outside .astryx/.
  const before = snapshot(byEnv);
  assert.equal((await run(byEnv)).code, 0);
  const diff = changes(before, snapshot(byEnv));
  assert.deepEqual([...diff.added, ...diff.removed], []);
  assert.ok(diff.changed.every(file => file.startsWith('.astryx/')), diff.changed.join(', '));
  assert.match(entryOf(byEnv), /^import '\.\.\/index\.app';$/m);

  const unknown = app();
  const bad = await run(unknown, [], {ASTRYX_SHELL_PROFILE: 'nope'});
  assert.equal(bad.code, 2);
  assert.match(bad.err, /nope/);
  assert.ok(!fs.existsSync(path.join(unknown, '.astryx')));
});

test('npm, yarn and pnpm layouts write the same pre-entry (pnpm: the library from its store folder, the data beside it)', async () => {
  const contents = [];
  for (const [layout, lockfile] of [['flat', 'package-lock.json'], ['flat', 'yarn.lock'], ['pnpm', 'pnpm-lock.yaml']]) {
    const root = app({layout, lockfile});
    if (layout === 'pnpm') assert.ok(!fs.existsSync(path.join(root, 'node_modules/@formatjs')), 'pnpm gives the app only what it declares');
    const before = snapshot(root);
    const result = await run(root);
    assert.equal(result.code, 0, `${layout}/${lockfile}: ${result.err}`);
    assert.deepEqual(changes(before, snapshot(root)).added.filter(file => !file.startsWith('.astryx')), []);
    contents.push(fs.readFileSync(path.join(root, '.astryx/entry.js'), 'utf8'));
  }
  assert.equal(new Set(contents).size, 1);
});

test('--entry-only is its own mode: combined with another mode or a platform flag it is a usage error (exit 2)', async () => {
  for (const extra of [['--check'], ['--ensure'], ['--save-lock'], ['--platform', 'ios'], ['--if-present']]) {
    const root = app();
    const result = await run(root, extra);
    assert.equal(result.code, 2, extra.join(' '));
    assert.match(result.err, /--entry-only/);
    assert.ok(!fs.existsSync(path.join(root, '.astryx')));
  }
  const help = captureIo();
  assert.equal(await verb.run(['--help'], help), 0);
  assert.match(help.out, /shell --entry-only\n/);
  assert.match(help.out, /ASTRYX_SHELL_PROFILE/);
});
