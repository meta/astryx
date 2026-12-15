// Copyright (c) Meta Platforms, Inc. and affiliates.

// `create`: the derived names, the option parsing, each template rendered into a temporary folder (every placeholder
// replaced, package.json parses, the files are the template's), the generated manifest read by the shell generator and
// `shell --check` clean after `shell` wrote the folders, the versions against the package's peers, a non-empty folder
// refused, the verb under the dispatcher. `node --test platform/cli/verbs/create.test.cjs`. The shell check needs an
// installed React Native toolchain for the app's metro.config.js: the package's node_modules (its development
// dependencies), or ASTRYX_INSTALLED_NODE_MODULES.
'use strict';

const assert = require('node:assert/strict');
const {spawnSync} = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {test} = require('node:test');

const create = require('./create');
const cli = require('../index');
const {EXIT, UsageError, captureIo} = require('../io');
const shell = require('../../shell/index');
const {readManifest} = require('../../shell/manifest');
// A TypeScript text as the contracts' normalised tokens: what a check reads so that formatting does not count.
const {normalizeSpecSource: code} = require('../../contracts/normalize.mjs');
const {moduleSpecifiers} = require('../../../scripts/module-specifiers.mjs');

const PACKAGE_ROOT = path.resolve(__dirname, '../../..');
const PKG = require(path.join(PACKAGE_ROOT, 'package.json'));
const INSTALLED = process.env.ASTRYX_INSTALLED_NODE_MODULES ?? path.join(PACKAGE_ROOT, 'node_modules');

function tmp() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-create-'));
}

/** `>=a.b.c`, `<a.b.c`, `~a.b.c`, exact: enough for the package's peer ranges. */
function satisfies(version, range) {
  const parse = v => v.split('.').map(Number);
  const cmp = (a, b) => {
    for (let i = 0; i < 3; i += 1) if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) - (b[i] ?? 0);
    return 0;
  };
  const v = parse(version);
  return range.split('||').some(alternative =>
    alternative.trim().split(/\s+/).every(part => {
      const m = /^(>=|<=|>|<|~|\^)?(\d+(?:\.\d+){0,2})$/.exec(part);
      if (!m) throw new Error(`range part ${part} not understood`);
      const bound = parse(m[2]);
      const c = cmp(v, bound);
      switch (m[1]) {
        case '>=': return c >= 0;
        case '<=': return c <= 0;
        case '>': return c > 0;
        case '<': return c < 0;
        case '~': return c >= 0 && v[0] === bound[0] && v[1] === bound[1];
        case '^': return c >= 0 && v[0] === bound[0];
        default: return c === 0;
      }
    }),
  );
}

test('derive: the project name, display name and ids from the folder name', () => {
  assert.deepEqual(create.derive('my-app'), {name: 'my-app', shellName: 'MyApp', displayName: 'My App', appId: 'com.example.myapp'});
  assert.deepEqual(create.derive('MyApp'), {name: 'myapp', shellName: 'MyApp', displayName: 'My App', appId: 'com.example.myapp'});
  assert.deepEqual(create.derive('notes_v2'), {name: 'notes_v2', shellName: 'NotesV2', displayName: 'Notes V2', appId: 'com.example.notesv2'});
  assert.equal(create.derive('my-app', 'Field Notes').displayName, 'Field Notes');
  assert.throws(() => create.derive('2fast'), /folder name/);
  assert.throws(() => create.derive('my app'), /folder name/);
  assert.throws(() => create.derive('my-app', "Ada's App"), /plain words/);
});

test('parseCreate: the verb, the name, every option, and what is refused', () => {
  const options = create.parseCreate(['create', 'my-app', '--template', 'artifacts-lite', '--package-manager', 'yarn', '--display-name', 'Field Notes', '--package', '0.1.0', '--no-shell', '--dir', '/tmp'], os.tmpdir());
  assert.equal(options.name, 'my-app');
  assert.equal(options.template, 'artifacts-lite');
  assert.equal(options.packageManager, 'yarn');
  assert.equal(options.displayName, 'Field Notes');
  assert.equal(options.packageSpec, '0.1.0');
  assert.equal(options.install, true);
  assert.equal(options.shell, false);
  assert.equal(options.dir, path.resolve('/tmp'));
  assert.equal(create.parseCreate(['my-app'], os.tmpdir()).template, create.DEFAULT_TEMPLATE);
  assert.equal(create.parseCreate(['my-app', '--no-install'], os.tmpdir()).shell, false, '--no-install implies --no-shell');
  assert.throws(() => create.parseCreate(['my-app', '--template', 'nope'], os.tmpdir()), UsageError);
  assert.throws(() => create.parseCreate(['my-app', '--template', 'nope'], os.tmpdir()), /starter, artifacts-lite, assistant, calendar, camera, chat, gallery, maps, music, notes-feed, photo-feed, social-feed, tabs, text-feed or video/);
  // npm, pnpm and yarn, in Astryx's order (meta/astryx's README); npm stays the default.
  assert.deepEqual(create.PACKAGE_MANAGERS, ['npm', 'pnpm', 'yarn']);
  assert.equal(create.parseCreate(['my-app'], os.tmpdir()).packageManager, 'npm');
  assert.equal(create.parseCreate(['my-app', '--package-manager', 'pnpm'], os.tmpdir()).packageManager, 'pnpm');
  assert.throws(() => create.parseCreate(['my-app', '--package-manager', 'bun'], os.tmpdir()), /--package-manager bun: npm, pnpm or yarn/);
  assert.match(create.USAGE, /\[--package-manager npm\|pnpm\|yarn\]/);
  assert.match(create.USAGE, /minimumReleaseAge/, 'the help names pnpm 11\'s release-age hold');
  assert.match(create.USAGE, /minimumReleaseAgeExclude for\s+this package's scopes only/, 'create exempts only its own scopes');
  assert.doesNotMatch(create.USAGE, /minimumReleaseAge: 0/, 'never advises lifting the age gate for everything');
  assert.throws(() => create.parseCreate(['a', 'b'], os.tmpdir()), /one name only/);
  assert.throws(() => create.parseCreate(['a', '--bogus'], os.tmpdir()), /unknown argument/);
  assert.throws(() => create.parseCreate(['a', '--dir'], os.tmpdir()), /--dir needs a value/);
  assert.equal(create.parseCreate(['a', '--dir', 'apps'], '/work').dir, path.resolve('/work/apps'), '--dir resolves against the io cwd');
});

/** The templates generated from the example app's showcase apps (scripts/generate-create-templates.mjs): their App.tsx renders the showcase. */
const SHOWCASE_TEMPLATES = create.SHOWCASE_TEMPLATES;

test('the templates: starter first, then artifacts-lite, the showcase templates and tabs, each over common', () => {
  assert.deepEqual(create.TEMPLATES, ['starter', 'artifacts-lite', 'assistant', 'calendar', 'camera', 'chat', 'gallery', 'maps', 'music', 'notes-feed', 'photo-feed', 'social-feed', 'tabs', 'text-feed', 'video']);
  assert.deepEqual(SHOWCASE_TEMPLATES, ['assistant', 'calendar', 'camera', 'chat', 'gallery', 'maps', 'music', 'notes-feed', 'photo-feed', 'social-feed', 'text-feed', 'video']);
  for (const template of SHOWCASE_TEMPLATES) assert.ok(create.USAGE.includes(template), `the usage names ${template}`);
  for (const template of create.TEMPLATES) {
    const files = create.templateFiles(template);
    for (const name of ['package.json', '.gitignore', 'index.js', 'App.tsx', 'tsconfig.json', 'babel.config.js', 'metro.config.js', 'jest.config.js', '__tests__/App.test.tsx', 'README.md']) assert.ok(files.has(name), `${template} has ${name}`);
    assert.ok(!files.has('_package.json') && !files.has('_gitignore') && !files.has('_watchmanconfig') && !files.has('tests/App.test.tsx.txt'), 'stored names are written under their real ones');
    // Watchman needs a root marker to watch the app: without .watchmanconfig Metro logs a Watchman root_files error on
    // machines with a Watchman root policy (Meta Macs) and falls back to the slower node crawler. Empty = defaults.
    assert.equal(fs.readFileSync(files.get('.watchmanconfig'), 'utf8'), '{}\n', `${template} writes an empty .watchmanconfig`);
  }
});

for (const template of create.TEMPLATES) {
  test(`${template}: every placeholder replaced, package.json parses, the files are the template's`, () => {
    const vars = create.values({name: 'field-notes', packageManager: 'npm', packageSpec: '0.1.0', parent: tmp()});
    const files = create.generateApp(template, vars);
    const expected = [...create.templateFiles(template).keys()].sort();
    assert.deepEqual([...files.keys()].sort(), expected);
    for (const [relative, content] of files) {
      if (Buffer.isBuffer(content)) continue;
      assert.deepEqual(create.placeholdersIn(content, relative), [], `${relative} has no placeholder left`);
    }
    // The default app icon: one opaque 1024 PNG the shell generator derives both platforms' icon sets from (astryx.shell.icon).
    assert.ok(Buffer.isBuffer(files.get('assets/icon.png')), 'the icon is binary');
    assert.equal(files.get('assets/icon.png').subarray(0, 8).toString('hex'), '89504e470d0a1a0a', 'a PNG');
    assert.ok(![...files.keys()].some(name => name.startsWith('shell/')), 'no pre-rendered icon sets beside the key (the generator refuses both)');
    const pkg = JSON.parse(files.get('package.json'));
    assert.equal(pkg.name, 'field-notes');
    assert.equal(pkg.main, 'index.js');
    assert.equal(pkg.dependencies['@astryxdesign/react-native'], '0.1.0');
    assert.equal(pkg.dependencies.react, create.VERSIONS.react);
    assert.equal(pkg.dependencies['react-native'], create.VERSIONS.reactNative);
    assert.deepEqual(pkg.devDependencies, create.VERSIONS.devDependencies);
    for (const script of ['ios', 'android', 'start', 'shell', 'test', 'check']) assert.ok(pkg.scripts[script], `script ${script}`);
    assert.equal(pkg.scripts.test, 'jest');
    for (const dep of ['jest', '@react-native/jest-preset', 'react-test-renderer', '@types/jest', '@types/react-test-renderer']) assert.ok(pkg.devDependencies[dep], `devDependency ${dep}`);
    assert.equal(pkg.devDependencies['react-test-renderer'], pkg.dependencies.react, 'react-test-renderer moves with react');
    // Jest: React Native 0.88's preset (the `react-native` preset is gone), the package transformed, its test setup installed.
    assert.match(files.get('jest.config.js'), /preset: '@react-native\/jest-preset'/);
    assert.ok(files.get('jest.config.js').includes("transformIgnorePatterns: ['node_modules/(?!(?:\\\\.pnpm/)?(@astryxdesign|"), 'the pattern reaches the package under npm and pnpm');
    assert.match(files.get('jest.config.js'), /setupFiles: \['@astryxdesign\/react-native\/testing\/jest-setup'\]/);
    // TypeScript files are read as the contracts' normalised tokens (quoting, spacing and wrapping do not count; strings
    // are double-quoted values, spaces stand only between words), so the checks hold however the template is formatted.
    assert.ok(code(files.get('__tests__/App.test.tsx')).includes('from"../App"'), 'the test imports ../App');
    assert.match(files.get('__tests__/App.test.tsx'), /<AstryxAppRoot>/);
    assert.ok(JSON.parse(files.get('tsconfig.json')).compilerOptions.types.includes('jest'));
    assert.equal(pkg.astryx.shell.name, 'FieldNotes');
    assert.equal(pkg.astryx.shell.displayName, 'Field Notes');
    assert.equal(pkg.astryx.shell.entry, 'index');
    assert.deepEqual(pkg.astryx.shell.localizations, ['en']);
    assert.equal(pkg.astryx.shell.icon, 'assets/icon.png');
    assert.ok(pkg.astryx.capabilities.includes('navigation'), 'the router needs the navigation capability');
    assert.match(files.get('index.js'), /registerComponent\('FieldNotes'/);
    assert.match(files.get('index.js'), /AstryxAppRoot/);
    if (SHOWCASE_TEMPLATES.includes(template)) {
      // A showcase template: App.tsx puts the router's root around the showcase app, whose own stack is under src/.
      assert.match(files.get('App.tsx'), /<NavigationRoot>/);
      assert.ok([...files.keys()].some(name => name.startsWith('src/showcase/apps/')), `${template}: the showcase app under src/showcase/apps`);
    } else {
    assert.match(files.get('App.tsx'), /createStack|createTabs/);
    if (template === 'tabs') assert.ok(!files.get('App.tsx').includes('createStack'), 'tabs has no stack: it runs on Android today');
    assert.match(files.get('App.tsx'), /ScreenScroll/);
    assert.match(files.get('App.tsx'), /<Button\b/);
    // Every screen's content carries the gutter from the theme's spacing token (ScreenScroll pads the chrome's insets only):
    // no bare <ScreenScroll>, no literal padding.
    const app = code(files.get('App.tsx'));
    assert.ok(app.includes('import{createStyles}from"@astryxdesign/react-native/styles"'), `${template}: createStyles from the styles entry`);
    assert.ok(app.includes('paddingHorizontal:a.tokens.space.s4'), `${template}: the gutter is the theme's s4 space`);
    assert.equal((app.match(/<ScreenScroll\b/g) ?? []).length, (app.match(/<ScreenScroll contentContainerStyle=\{s\.content\}>/g) ?? []).length, `${template}: every ScreenScroll has the content gutter`);
    assert.ok(!/padding\w*:\d/.test(app), `${template}: no literal padding`);
    // Clean render: a stack takes the theme's native-bar options only with render="system" (the drawn default warns on
    // them); drawn tabs take no screen options (nav.tabs is the system bar's).
    assert.equal((app.match(/<Stack\.Navigator\b/g) ?? []).length, (app.match(/<Stack\.Navigator render="system"screenOptions=\{nav\.stack\}>/g) ?? []).length, `${template}: every stack is the system bar with nav.stack`);
    assert.equal((app.match(/<Tabs\.Navigator\b/g) ?? []).length, (app.match(/<Tabs\.Navigator>/g) ?? []).length, `${template}: drawn tabs take no screen options`);
    assert.ok(!app.includes('nav.tabs'), `${template}: no nav.tabs on a drawn tab bar`);
    }
    for (const line of ['ios/', 'android/', '.astryx/', 'node_modules/']) assert.ok(files.get('.gitignore').split('\n').includes(line), `.gitignore has ${line}`);
    assert.ok(!files.get('metro.config.js').includes('disableHierarchicalLookup'), 'an outsider needs no monorepo resolver settings');
    assert.match(files.get('README.md'), /npm run ios/);
    assert.match(files.get('README.md'), /npx astryx-react-native shell/);
  });
}

test('every template ships what `npm run ios` needs to install the pods itself: a Gemfile at the app root (the React Native CLI installs pods only with one) with the CocoaPods pin, the project config saying so, and the README line that says it', () => {
  for (const template of create.TEMPLATES) {
    const files = create.generateApp(template, create.values({name: 'x', packageSpec: '0.1.0', parent: tmp()}));
    const gemfile = files.get('Gemfile');
    assert.ok(typeof gemfile === 'string', `${template}: Gemfile`);
    assert.match(gemfile, /^gem 'cocoapods', '1\.17\.0'$/m);
    assert.match(gemfile, /^source 'https:\/\/rubygems\.org'$/m);
    const config = files.get('react-native.config.js');
    assert.ok(typeof config === 'string', `${template}: react-native.config.js`);
    assert.match(config, /automaticPodsInstallation: true/);
    assert.match(files.get('README.md'), /npm run ios\s+# the React Native CLI alone: build and run on the iOS Simulator \(installs the pods the first time, through the Gemfile/);
    assert.ok(!files.get('.gitignore').split('\n').includes('Gemfile.lock'), 'the lock is committed, as React Native\'s template does');
    // Bundler keeps the gems inside the app (vendor/bundle, ignored), never in the machine's global gem dir.
    assert.match(files.get('.bundle/config'), /^BUNDLE_PATH: "vendor\/bundle"$/m);
    assert.ok(files.get('.gitignore').split('\n').includes('vendor/bundle/'), 'vendor/bundle is ignored');
    // The lock pins every gem (the same CocoaPods in every new app) and names the Ruby it was resolved with.
    const lock = files.get('Gemfile.lock');
    assert.ok(typeof lock === 'string', `${template}: Gemfile.lock`);
    assert.match(lock, /^    cocoapods \(1\.17\.0\)$/m, 'the lock pins the Gemfile\'s CocoaPods');
    assert.match(lock, /^DEPENDENCIES\n(?:.*\n)*?  cocoapods \(= 1\.17\.0\)$/m);
    assert.match(lock, /^PLATFORMS\n  ruby$/m, 'the ruby platform (BUNDLE_FORCE_RUBY_PLATFORM): one lock for every machine');
    // No .ruby-version (rbenv/asdf refuse a Ruby that is not installed): the floor lives in the Gemfile and the README.
    assert.equal(files.has('.ruby-version'), false);
    assert.match(files.get('Gemfile'), /^ruby '>= 3\.1\.0'$/m);
    assert.match(files.get('README.md'), /Ruby 3\.1 or newer \(Homebrew `brew install ruby` or rbenv\)/);
    assert.match(files.get('README.md'), /an older Bundler than the lock's `BUNDLED WITH` installs that Bundler version first, which needs the network once/);
    assert.match(files.get('README.md'), /astryx-react-native run ios\s+# build and launch on the iOS Simulator/);
  }
});

const BUNDLER = spawnSync('bundle', ['--version'], {encoding: 'utf8'}).status === 0;

test('a created app: `bundle install` is bound by the shipped Gemfile.lock — Bundler in frozen mode accepts the lock against the Gemfile (only the gems are missing), and refuses once the Gemfile drifts', {skip: !BUNDLER && 'bundler is not on PATH'}, () => {
  const parent = tmp();
  const files = create.generateApp('starter', create.values({name: 'locked', packageSpec: '0.1.0', parent}));
  const dir = path.join(parent, 'locked');
  for (const name of ['Gemfile', 'Gemfile.lock', '.bundle/config']) {
    fs.mkdirSync(path.dirname(path.join(dir, name)), {recursive: true});
    fs.writeFileSync(path.join(dir, name), files.get(name));
  }
  const check = () => {
    const run = spawnSync('bundle', ['check'], {cwd: dir, encoding: 'utf8', env: {...process.env, BUNDLE_FROZEN: 'true'}});
    return `${run.stdout}${run.stderr}`;
  };
  const fresh = check();
  assert.match(fresh, /Install missing gems with `bundle install`|dependencies are satisfied/, 'the lock matches the Gemfile: Bundler would install exactly it');
  assert.doesNotMatch(fresh, /updated Gemfile\.lock|gemfile changed/i);
  fs.writeFileSync(path.join(dir, 'Gemfile'), files.get('Gemfile').replace("gem 'cocoapods', '1.17.0'", "gem 'cocoapods', '1.16.2'"));
  assert.match(check(), /gemfile changed, but the lockfile can't be updated|updated Gemfile\.lock/i, 'a drifted Gemfile is refused in frozen mode: refresh the lock (scripts/refresh-template-gemfile-lock.mjs)');
});

test('yarn: the README names yarn commands, and .yarnrc.yml keeps a node_modules folder (Yarn 2+ would install Plug\'n\'Play)', () => {
  const files = create.generateApp('starter', create.values({name: 'x', packageManager: 'yarn', packageSpec: '0.1.0', parent: tmp()}));
  assert.match(files.get('README.md'), /yarn ios/);
  assert.match(files.get('README.md'), /^yarn install$/m);
  assert.ok(!files.get('README.md').includes('npm '), 'no npm in a yarn app');
  assert.match(files.get('.yarnrc.yml'), /^nodeLinker: node-modules$/m);
});

test('pnpm: the README names pnpm commands; pnpm-workspace.yaml exempts only this package\'s scopes from minimumReleaseAge; no .npmrc without a registry to keep', () => {
  const own = {name: '@astryxdesign/react-native', version: '0.1.0', registry: null};
  const files = create.generateApp('starter', create.values({name: 'x', packageManager: 'pnpm', packageSpec: '0.1.0', parent: tmp(), env: {}, own}));
  const readme = files.get('README.md');
  assert.match(readme, /^pnpm install$/m);
  assert.match(readme, /^pnpm exec astryx-react-native run ios /m);
  assert.match(readme, /^pnpm run ios /m);
  assert.doesNotMatch(readme, /(^|[^p])npm (install|run|ci)|\bnpx /m, 'no npm or npx in a pnpm app');
  assert.match(files.get('.gitignore'), /`pnpm exec astryx-react-native shell`/);
  const workspace = files.get('pnpm-workspace.yaml');
  assert.match(workspace, /^minimumReleaseAgeExclude:\n  - '@astryxdesign\/\*'\n$/m);
  assert.doesNotMatch(workspace, /^minimumReleaseAge:/m, 'the age gate stays on for every other package');
  for (const name of ['.yarnrc.yml', '.npmrc']) assert.ok(!files.has(name), `${name} is not written`);
  assert.deepEqual(create.commands('pnpm'), {pm: 'pnpm', pmInstall: 'pnpm install', pmRun: 'pnpm run', pmExec: 'pnpm exec'});
  assert.deepEqual(create.commands('npm'), {pm: 'npm', pmInstall: 'npm install', pmRun: 'npm run', pmExec: 'npx'});
});

test('pnpm: a pack published under another scope adds that scope to the exclude list, and the registry npm ran create with lands in .npmrc', () => {
  const own = {name: '@acme/astryx-react-native', version: '0.1.0-beta.1', registry: 'https://npm.acme.example/'};
  const env = {npm_config_registry: 'https://mirror.acme.example/npm'};
  const files = create.generateApp('starter', create.values({name: 'x', packageManager: 'pnpm', packageSpec: 'npm:@acme/astryx-react-native@0.1.0-beta.1', parent: tmp(), env, own}));
  assert.match(files.get('pnpm-workspace.yaml'), /^minimumReleaseAgeExclude:\n  - '@astryxdesign\/\*'\n  - '@acme\/\*'\n$/m);
  const npmrc = files.get('.npmrc');
  assert.match(npmrc, /^registry=https:\/\/mirror\.acme\.example\/npm\/$/m);
  assert.match(npmrc, /^@acme:registry=https:\/\/npm\.acme\.example\/$/m, 'the scope route stays');
  // npm keeps reading its own config: the registry line is pnpm's only.
  const npmFiles = create.generateApp('starter', create.values({name: 'x', packageManager: 'npm', packageSpec: 'npm:@acme/astryx-react-native@0.1.0-beta.1', parent: tmp(), env, own}));
  assert.doesNotMatch(npmFiles.get('.npmrc'), /^registry=/m);
  assert.ok(!npmFiles.has('pnpm-workspace.yaml'));
});

test('inheritedRegistry: only a non-public http(s) registry; mergeRegistry keeps a registry line already there', () => {
  assert.equal(create.inheritedRegistry({}), null);
  assert.equal(create.inheritedRegistry({npm_config_registry: 'https://registry.npmjs.org'}), null);
  assert.equal(create.inheritedRegistry({npm_config_registry: 'HTTPS://REGISTRY.NPMJS.ORG/'}), null);
  assert.equal(create.inheritedRegistry({npm_config_registry: 'not a url'}), null);
  assert.equal(create.inheritedRegistry({npm_config_registry: ' https://r.example/a '}), 'https://r.example/a/');
  assert.equal(create.mergeRegistry('registry=https://x.example/\n', 'https://y.example/'), 'registry=https://x.example/\n');
  assert.match(create.mergeRegistry('@s:registry=https://s.example/\n', 'https://y.example/'), /^# .*\nregistry=https:\/\/y\.example\/\n@s:registry=https:\/\/s\.example\/\n$/);
  assert.deepEqual(create.releaseAgeExcludes({name: '@astryxdesign/react-native'}), ['@astryxdesign/*']);
  assert.deepEqual(create.releaseAgeExcludes({name: 'unscoped'}), ['@astryxdesign/*']);
});

test('create --package-manager pnpm: writes pnpm-workspace.yaml before `pnpm install` runs, in the app folder', async () => {
  const parent = tmp();
  const seen = [];
  const io = captureIo({cwd: parent, env: {npm_config_registry: 'https://mirror.example/'}, spawnSync: (command, args, options) => {
    seen.push({command, args, workspace: fs.readFileSync(path.join(options.cwd, 'pnpm-workspace.yaml'), 'utf8'), npmrc: fs.readFileSync(path.join(options.cwd, '.npmrc'), 'utf8')});
    return {status: 0};
  }});
  assert.equal(await cli.main(['create', 'pn', '--package', '0.0.0', '--no-shell', '--package-manager', 'pnpm'], io), EXIT.OK);
  assert.equal(seen.length, 1);
  assert.deepEqual([seen[0].command, seen[0].args], ['pnpm', ['install']]);
  assert.match(seen[0].workspace, /minimumReleaseAgeExclude:/);
  assert.match(seen[0].npmrc, /^registry=https:\/\/mirror\.example\/$/m);
});

test('the versions satisfy the package\'s peer ranges', () => {
  assert.ok(satisfies(create.VERSIONS.react, PKG.peerDependencies.react), `react ${create.VERSIONS.react} in ${PKG.peerDependencies.react}`);
  assert.ok(satisfies(create.VERSIONS.reactNative, PKG.peerDependencies['react-native']), `react-native ${create.VERSIONS.reactNative} in ${PKG.peerDependencies['react-native']}`);
  assert.ok(!satisfies('0.89.0', PKG.peerDependencies['react-native']), 'the range check tells a version outside');
  assert.equal(create.VERSIONS.devDependencies['@react-native/metro-config'], create.VERSIONS.reactNative, 'the React Native toolchain follows react-native');
  assert.equal(create.VERSIONS.devDependencies['@react-native/babel-preset'], create.VERSIONS.reactNative);
  assert.equal(create.VERSIONS.devDependencies['@react-native/typescript-config'], create.VERSIONS.reactNative);
});

const isPrerelease = PKG.version.includes('-');

test('defaultPackageSpec: a release tarball beside the new folder, else this version — for a release; a prerelease with no tarball refuses (it may not be on the registry)', () => {
  const parent = tmp();
  if (isPrerelease) assert.throws(() => create.defaultPackageSpec(parent, {env: {}}), /is a prerelease, which may not be on the registry an app installs from, and no release tarball .* pass --package \.\/<file>\.tgz/);
  else assert.equal(create.defaultPackageSpec(parent, {env: {}}), PKG.version);
  fs.writeFileSync(path.join(parent, 'astryxdesign-react-native-0.0.1.tgz'), '');
  assert.equal(create.defaultPackageSpec(parent, {env: {}}), 'file:../astryxdesign-react-native-0.0.1.tgz');
  fs.writeFileSync(path.join(parent, 'astryxdesign-react-native-0.0.1-beta.10.tgz'), '');
  fs.writeFileSync(path.join(parent, 'astryxdesign-react-native-0.0.1-beta.2.tgz'), '');
  assert.equal(create.defaultPackageSpec(parent, {env: {}}), 'file:../astryxdesign-react-native-0.0.1.tgz', 'a release is newer than its pre-releases');
  fs.unlinkSync(path.join(parent, 'astryxdesign-react-native-0.0.1.tgz'));
  assert.equal(create.defaultPackageSpec(parent, {env: {}}), 'file:../astryxdesign-react-native-0.0.1-beta.10.tgz', 'beta.10 is newer than beta.2 (not by name)');
  fs.writeFileSync(path.join(parent, `astryxdesign-react-native-${PKG.version}.tgz`), '');
  assert.equal(create.defaultPackageSpec(parent, {env: {}}), `file:../astryxdesign-react-native-${PKG.version}.tgz`, 'this version\'s tarball wins');
  fs.writeFileSync(path.join(parent, 'astryxdesign-react-native-notaversion.tgz'), '');
  assert.equal(create.defaultPackageSpec(parent, {env: {}}), `file:../astryxdesign-react-native-${PKG.version}.tgz`, 'a file that is not a version is ignored');
});

test('npx --package <tarball>: the tarball the verb ran from is the dependency whatever its name (renamed, relative, absolute, file:), written relative to the new app; a registry spec or a missing file is not; without any tarball a prerelease refuses before writing', async () => {
  const cwd = tmp();
  const parent = path.join(cwd, 'apps');
  fs.mkdirSync(parent, {recursive: true});
  fs.writeFileSync(path.join(cwd, 'rc9.tgz'), '');
  fs.mkdirSync(path.join(cwd, 'dist'));
  fs.writeFileSync(path.join(cwd, 'dist', 'astryx-rc9.tgz'), '');
  // The npx spec, as npm puts it in the environment.
  assert.equal(create.npxPackageTarball({npm_config_package: './rc9.tgz'}, cwd), path.join(cwd, 'rc9.tgz'));
  assert.equal(create.npxPackageTarball({npm_config_package: 'rc9.tgz'}, cwd), path.join(cwd, 'rc9.tgz'));
  assert.equal(create.npxPackageTarball({npm_config_package: 'file:./dist/astryx-rc9.tgz'}, cwd), path.join(cwd, 'dist', 'astryx-rc9.tgz'));
  assert.equal(create.npxPackageTarball({npm_config_package: path.join(cwd, 'dist', 'astryx-rc9.tgz')}, cwd), path.join(cwd, 'dist', 'astryx-rc9.tgz'));
  assert.equal(create.npxPackageTarball({npm_config_package: '@astryxdesign/react-native@0.1.0'}, cwd), null, 'a registry spec');
  assert.equal(create.npxPackageTarball({npm_config_package: './missing.tgz'}, cwd), null, 'a file that is not there');
  assert.equal(create.npxPackageTarball({}, cwd), null);
  // A registry spec: npx fetched this exact version from the registry, so the app depends on it by version (the `next`
  // tag path of a release candidate); paths, URLs and other packages are not that.
  for (const spec of ['@astryxdesign/react-native@next', '@astryxdesign/react-native@0.1.0-beta.9', '@astryxdesign/react-native', 'npm:@astryxdesign/react-native@next']) assert.equal(create.npxRegistrySpec({npm_config_package: spec}), true, spec);
  for (const spec of ['./rc9.tgz', 'rc9.tgz', '/abs/x.tgz', 'file:../x.tgz', 'https://example.invalid/x.tgz', 'git+ssh://example.invalid/x.git', 'some-other-package@1']) assert.equal(create.npxRegistrySpec({npm_config_package: spec}), false, spec);
  assert.equal(create.npxRegistrySpec({}), false);
  assert.equal(create.defaultPackageSpec(parent, {env: {npm_config_package: '@astryxdesign/react-native@next'}, cwd, appDir: path.join(parent, 'my-app')}), PKG.version, 'a registry fetch depends on the exact version');
  assert.equal(create.defaultPackageSpec(parent, {env: {npm_config_package: '@astryxdesign/react-native@next'}, cwd, appDir: path.join(parent, 'my-app')}), PKG.version);
  // The default spec: the npx tarball first, relative to the new app (two levels down from cwd here).
  assert.equal(create.defaultPackageSpec(parent, {env: {npm_config_package: './rc9.tgz'}, cwd, appDir: path.join(parent, 'my-app')}), 'file:../../rc9.tgz');
  assert.equal(create.values({name: 'my-app', parent, cwd, env: {npm_config_package: './rc9.tgz'}}).packageSpec, 'file:../../rc9.tgz');
  // Through the verb, with the npx environment: package.json depends on the renamed tarball by a path the app resolves.
  const io = captureIo({cwd, env: {npm_config_package: './rc9.tgz', npm_command: 'exec'}});
  const result = await create.create(create.parseCreate(['my-app', '--no-install', '--dir', parent], cwd), io);
  const pkg = JSON.parse(fs.readFileSync(path.join(result.dir, 'package.json'), 'utf8'));
  assert.equal(pkg.dependencies['@astryxdesign/react-native'], 'file:../../rc9.tgz');
  assert.ok(fs.existsSync(path.resolve(result.dir, 'file:../../rc9.tgz'.slice('file:'.length))));
  // The default file name beside the new folder still wins when npx gives no tarball.
  fs.writeFileSync(path.join(parent, `astryxdesign-react-native-${PKG.version}.tgz`), '');
  assert.equal(create.values({name: 'other', parent, cwd, env: {}}).packageSpec, `file:../astryxdesign-react-native-${PKG.version}.tgz`);
  fs.unlinkSync(path.join(parent, `astryxdesign-react-native-${PKG.version}.tgz`));
  // No tarball anywhere: a prerelease never falls back to the registry version — the verb stops before writing anything.
  if (isPrerelease) {
    const bare = captureIo({cwd, env: {}});
    await assert.rejects(create.create(create.parseCreate(['nothing', '--no-install', '--dir', parent], cwd), bare), /is a prerelease, which may not be on the registry an app installs from/);
    assert.ok(!fs.existsSync(path.join(parent, 'nothing')), 'nothing written');
    // The same prerelease fetched by npx from the registry (`@next`): depends on the exact version.
    const fromNext = await create.create(create.parseCreate(['from-next', '--no-install', '--dir', parent], cwd), captureIo({cwd, env: {npm_config_package: '@astryxdesign/react-native@next'}}));
    assert.equal(JSON.parse(fs.readFileSync(path.join(fromNext.dir, 'package.json'), 'utf8')).dependencies['@astryxdesign/react-native'], PKG.version);
    assert.ok(!fs.existsSync(path.join(parent, 'nothing')), 'nothing written');
    // --package names a version explicitly: the person's call, written as given.
    const explicit = await create.create(create.parseCreate(['explicit', '--no-install', '--package', PKG.version, '--dir', parent], cwd), captureIo({cwd, env: {}}));
    assert.equal(JSON.parse(fs.readFileSync(path.join(explicit.dir, 'package.json'), 'utf8')).dependencies['@astryxdesign/react-native'], PKG.version);
  }
});

test('a package published under another name (a registry-renamed pack): the written dependency is the npm alias to its own name — version, or the dist-tag npx fetched by; under the public name, the version; an explicit --package keeps working', () => {
  const cwd = tmp();
  const parent = path.join(cwd, 'apps');
  fs.mkdirSync(parent, {recursive: true});
  const meta = {name: '@example-registry/astryx-react-native', version: '0.0.0-beta.9', registry: 'https://registry.example.com'};
  const pub = {name: '@astryxdesign/react-native', version: '0.0.0-beta.9'};
  // The registry fetch under the company registry's name → the alias at the exact version; under the tag → the alias following the tag.
  assert.equal(create.npxRegistrySpec({npm_config_package: '@example-registry/astryx-react-native@next'}, meta.name), true);
  assert.equal(create.npxDistTag({npm_config_package: '@example-registry/astryx-react-native@next'}, meta.name), 'next');
  assert.equal(create.npxDistTag({npm_config_package: '@example-registry/astryx-react-native@0.0.0-beta.9'}, meta.name), null, 'a version is not a tag');
  assert.equal(create.npxDistTag({npm_config_package: '@example-registry/astryx-react-native'}, meta.name), null);
  assert.equal(create.registryDependencySpec(meta, {npm_config_package: '@example-registry/astryx-react-native@0.0.0-beta.9'}), 'npm:@example-registry/astryx-react-native@0.0.0-beta.9');
  assert.equal(create.registryDependencySpec(meta, {npm_config_package: '@example-registry/astryx-react-native@next'}), 'npm:@example-registry/astryx-react-native@next');
  assert.equal(create.registryDependencySpec(meta, {}), 'npm:@example-registry/astryx-react-native@0.0.0-beta.9');
  assert.equal(create.registryDependencySpec(pub, {npm_config_package: '@astryxdesign/react-native@next'}), '0.0.0-beta.9', 'under the public name a tag would be a moving target: the version');
  assert.equal(create.defaultPackageSpec(parent, {env: {npm_config_package: '@example-registry/astryx-react-native@next'}, cwd, appDir: path.join(parent, 'a'), own: meta}), 'npm:@example-registry/astryx-react-native@next');
  assert.equal(create.defaultPackageSpec(parent, {env: {npm_config_package: '@example-registry/astryx-react-native@0.0.0-beta.9'}, cwd, appDir: path.join(parent, 'a'), own: meta}), 'npm:@example-registry/astryx-react-native@0.0.0-beta.9');
  assert.equal(create.defaultPackageSpec(parent, {env: {npm_config_package: '@astryxdesign/react-native@next'}, cwd, appDir: path.join(parent, 'a'), own: pub}), '0.0.0-beta.9');
  // A release under the other name with nothing from npx (a local install of the renamed pack): the alias to its version.
  assert.equal(create.defaultPackageSpec(parent, {env: {}, cwd, appDir: path.join(parent, 'a'), own: {name: meta.name, version: '0.1.0'}}), 'npm:@example-registry/astryx-react-native@0.1.0');
  // A tarball beside the folder or from npx still wins, whatever the name.
  fs.writeFileSync(path.join(cwd, 'x.tgz'), '');
  assert.equal(create.defaultPackageSpec(parent, {env: {npm_config_package: './x.tgz'}, cwd, appDir: path.join(parent, 'a'), own: meta}), 'file:../../x.tgz');
  // Through values(): the written dependency; an explicit --package 'npm:…' is written as given.
  assert.equal(create.values({name: 'a', parent, cwd, env: {npm_config_package: '@example-registry/astryx-react-native@next'}, own: meta}).packageSpec, 'npm:@example-registry/astryx-react-native@next');
  assert.equal(create.values({name: 'a', parent, cwd, packageSpec: 'npm:@example-registry/astryx-react-native@0.0.0-beta.9', own: meta}).packageSpec, 'npm:@example-registry/astryx-react-native@0.0.0-beta.9');
  // This package as installed here is the public one: ownPackage reads it.
  assert.equal(create.ownPackage().name, PKG.name);
  assert.equal(create.ownPackage().version, PKG.version);
  // The alias dependency brings the app's .npmrc routing the scope to the pack's registry; a tarball or the public name does not.
  const aliased = create.generateApp('starter', create.values({name: 'a', parent, cwd, env: {npm_config_package: '@example-registry/astryx-react-native@next'}, own: meta}));
  assert.equal(aliased.get('.npmrc'), '# @example-registry packages come from the registry that publishes this one (the dependency on it is an alias there).\n@example-registry:registry=https://registry.example.com\n');
  assert.equal(JSON.parse(aliased.get('package.json')).dependencies['@astryxdesign/react-native'], 'npm:@example-registry/astryx-react-native@next');
  assert.equal(create.generateApp('starter', create.values({name: 'a', parent, cwd, env: {}, own: pub, packageSpec: '0.1.0'})).has('.npmrc'), false, 'the public name routes nowhere');
  assert.equal(create.generateApp('starter', create.values({name: 'a', parent, cwd, env: {npm_config_package: './x.tgz'}, own: meta})).has('.npmrc'), false, 'a tarball routes nowhere');
  assert.equal(create.npmrcLine('npm:@other/pkg@1.0.0', meta), null, 'another scope is the person\'s own registry setup');
  assert.equal(create.npmrcLine('npm:@example-registry/astryx-react-native@next', {...meta, registry: null}), null, 'no registry in the pack\'s publishConfig: nothing to route');
  assert.deepEqual(create.npmrcLine('npm:@example-registry/astryx-react-native@next', meta), {scope: '@example-registry', registry: 'https://registry.example.com'});
  // The registry comes from this package's own publishConfig (the pack says where it lives), read by ownPackage.
  assert.equal(create.ownPackage().registry, PKG.publishConfig?.registry ?? null);
  // Merging: an existing .npmrc keeps its lines; the scope already routed to the host (a trailing slash apart) is left alone; routed elsewhere, replaced.
  const line = {scope: '@example-registry', registry: 'https://registry.example.com'};
  assert.equal(create.mergeNpmrc('legacy-peer-deps=true\n@example-registry:registry=https://registry.example.com/\n', line), 'legacy-peer-deps=true\n@example-registry:registry=https://registry.example.com/\n');
  assert.equal(create.mergeNpmrc('legacy-peer-deps=true\n@example-registry:registry=https://other.example/\n', line), 'legacy-peer-deps=true\n# @example-registry packages come from the registry that publishes this one (the dependency on it is an alias there).\n@example-registry:registry=https://registry.example.com\n');
  // The refusal names the package the person installed.
  assert.throws(() => create.defaultPackageSpec(parent, {env: {}, cwd, appDir: path.join(parent, 'a'), own: meta}), /@example-registry\/astryx-react-native 0\.0\.0-beta\.9 is a prerelease.*--package 'npm:@example-registry\/astryx-react-native@0\.0\.0-beta\.9' if it is published/);
});

test('resolvePackageSpec / --package: a tarball path is read from the working directory and written relative to the new app; a version is written as given', async () => {
  const cwd = tmp();
  const parent = path.join(cwd, 'apps');
  const appDir = path.join(parent, 'notes');
  // ./x.tgz typed beside the apps folder → the app two levels down reaches it with ../../.
  assert.equal(create.resolvePackageSpec('./astryx.tgz', cwd, appDir), 'file:../../astryx.tgz');
  assert.equal(create.resolvePackageSpec('astryx.tgz', cwd, appDir), 'file:../../astryx.tgz', 'a bare tarball name is a path');
  assert.equal(create.resolvePackageSpec('file:./astryx.tgz', cwd, appDir), 'file:../../astryx.tgz');
  assert.equal(create.resolvePackageSpec(path.join(cwd, 'dist', 'astryx.tgz'), cwd, appDir), 'file:../../dist/astryx.tgz', 'an absolute path becomes relative too');
  assert.equal(create.resolvePackageSpec('../up/astryx.tgz', cwd, appDir), 'file:../../../up/astryx.tgz');
  for (const spec of ['0.1.0', '^0.1.0', 'next', 'npm:@scope/pkg@1.0.0', 'https://example.invalid/pkg.tgz']) assert.equal(create.resolvePackageSpec(spec, cwd, appDir), spec, `${spec} is not a local path`);
  assert.equal(create.values({name: 'notes', packageSpec: './astryx.tgz', parent, cwd}).packageSpec, 'file:../../astryx.tgz');
  assert.equal(create.values({name: 'notes', packageSpec: '0.1.0', parent, cwd}).packageSpec, '0.1.0');
  // Through the verb: the written package.json depends on the tarball by a path the app can resolve.
  fs.mkdirSync(parent, {recursive: true});
  fs.writeFileSync(path.join(cwd, 'astryx.tgz'), '');
  const io = captureIo({cwd});
  const result = await create.create(create.parseCreate(['notes', '--no-install', '--package', './astryx.tgz', '--dir', parent], cwd), io);
  const pkg = JSON.parse(fs.readFileSync(path.join(result.dir, 'package.json'), 'utf8'));
  assert.equal(pkg.dependencies['@astryxdesign/react-native'], 'file:../../astryx.tgz');
  assert.ok(fs.existsSync(path.resolve(result.dir, pkg.dependencies['@astryxdesign/react-native'].slice('file:'.length))), 'the written path reaches the tarball from the app');
  assert.match(io.out, /@astryxdesign\/react-native file:\.\.\/\.\.\/astryx\.tgz/);
});

/** A parent folder with this version's release tarball beside the new app (what a person running `create` has; a prerelease has no registry version to fall back to). */
function parentWithTarball() {
  const parent = tmp();
  fs.writeFileSync(path.join(parent, `astryxdesign-react-native-${PKG.version}.tgz`), '');
  return parent;
}

test('create --no-install writes the app, the shell asset folders, and refuses a non-empty folder', async () => {
  const parent = parentWithTarball();
  const io = captureIo({cwd: parent});
  const result = await create.create(create.parseCreate(['field-notes', '--no-install', '--dir', parent], os.tmpdir()), io);
  assert.equal(result.dir, path.join(parent, 'field-notes'));
  assert.equal(result.installed, false);
  assert.ok(fs.existsSync(path.join(result.dir, 'package.json')));
  assert.ok(fs.existsSync(path.join(result.dir, '.gitignore')));
  assert.equal(fs.readFileSync(path.join(result.dir, '.watchmanconfig'), 'utf8'), '{}\n', 'the Watchman root marker is written to the app');
  assert.ok(fs.statSync(path.join(result.dir, 'assets/icon.png')).size > 0);
  assert.match(io.out, /^create: field-notes\/ written \(16 files, template starter, FieldNotes \/ Field Notes; @astryxdesign\/react-native /);
  assert.match(io.out, /next: npm install && npx astryx-react-native shell/);
  assert.equal(io.err, '');
  await assert.rejects(create.create(create.parseCreate(['field-notes', '--no-install', '--dir', parent], os.tmpdir()), captureIo({cwd: parent})), /exists and is not empty/);
  // An empty folder is fine.
  fs.mkdirSync(path.join(parent, 'empty'));
  assert.ok((await create.create(create.parseCreate(['empty', '--no-install', '--dir', parent], os.tmpdir()), captureIo({cwd: parent}))).files.length);
  // The manifest the shell generator reads.
  const manifest = readManifest(result.dir);
  assert.equal(manifest.shell.name, 'FieldNotes');
  assert.equal(manifest.shell.launchModule, 'FieldNotes');
  assert.deepEqual(manifest.plugin.capabilities, ['controls', 'navigation']);
});

for (const template of create.TEMPLATES) {
  test(`${template}: shell writes ios/ and android/ for the created app and --check is clean`, async () => {
    for (const dependency of ['@react-native/metro-config']) {
      if (!fs.existsSync(path.join(INSTALLED, dependency, 'package.json'))) {
        assert.fail(`${INSTALLED} has no ${dependency}: install the package's development dependencies or set ASTRYX_INSTALLED_NODE_MODULES to a node_modules that has it`);
      }
    }
    const parent = parentWithTarball();
    const {dir} = await create.create(create.parseCreate(['field-notes', '--template', template, '--no-install', '--dir', parent], os.tmpdir()), captureIo({cwd: parent}));
    // What `npm install` would put there, as far as the generator reads it: the app's Metro config loads, the pod path resolves.
    fs.mkdirSync(path.join(dir, 'node_modules/@react-native'), {recursive: true});
    fs.symlinkSync(path.join(INSTALLED, '@react-native/metro-config'), path.join(dir, 'node_modules/@react-native/metro-config'), 'dir');
    fs.mkdirSync(path.join(dir, 'node_modules/@astryxdesign'), {recursive: true});
    fs.symlinkSync(PACKAGE_ROOT, path.join(dir, 'node_modules/@astryxdesign/react-native'), 'dir');
    // The library's dependencies npm places beside it: the plural-rules data the shell's pre-entry imports.
    fs.symlinkSync(path.join(INSTALLED, '@formatjs'), path.join(dir, 'node_modules/@formatjs'), 'dir');
    const written = await shell.write(dir);
    assert.ok(written.platforms.ios.written > 0);
    assert.ok(written.platforms.android.written > 0);
    // The icon sets derived from assets/icon.png are the app's: no warning.
    assert.deepEqual(written.warnings, []);
    assert.ok(fs.existsSync(path.join(dir, 'ios/FieldNotes/Images.xcassets/AppIcon.appiconset/Contents.json')));
    assert.ok(fs.readdirSync(path.join(dir, 'ios/FieldNotes/Images.xcassets/AppIcon.appiconset')).some(name => name.endsWith('.png')), 'an iOS icon image derived');
    assert.ok(fs.existsSync(path.join(dir, 'android/app/src/main/res/mipmap-xxxhdpi/ic_launcher_round.png')));
    const checked = await shell.check(dir);
    assert.equal(checked.isClean, true, JSON.stringify(checked.platforms));
    assert.ok(fs.existsSync(path.join(dir, 'ios/Podfile')));
    assert.ok(fs.existsSync(path.join(dir, 'android/gradlew')));
    assert.match(fs.readFileSync(path.join(dir, 'ios/Podfile'), 'utf8'), /pod 'AstryxPlatform', :path => '\.\.\/node_modules\/@astryxdesign\/react-native'/);
  });
}

test('the verb under the dispatcher: --help, usage errors (exit 2 with the usage), a failure (exit 1), the install through io.spawnSync', async () => {
  const help = captureIo();
  assert.equal(await cli.main(['create', '--help'], help), EXIT.OK);
  assert.equal(help.out, create.usage);
  assert.match(help.out, /^Usage: create <name>/);

  const badTemplate = captureIo();
  assert.equal(await cli.main(['create', 'x', '--template', 'nope'], badTemplate), EXIT.USAGE);
  assert.match(badTemplate.err, /^create: --template nope: starter, artifacts-lite, assistant, calendar, camera, chat, gallery, maps, music, notes-feed, photo-feed, social-feed, tabs, text-feed or video\n\nUsage: create <name>/);

  const noName = captureIo();
  assert.equal(await cli.main(['create'], noName), EXIT.USAGE);
  assert.match(noName.err, /^create: a name is needed/);

  const parent = tmp();
  fs.mkdirSync(path.join(parent, 'taken'));
  fs.writeFileSync(path.join(parent, 'taken', 'a.txt'), 'x');
  const taken = captureIo({cwd: parent});
  assert.equal(await cli.main(['create', 'taken', '--no-install'], taken), EXIT.FAILURE);
  assert.match(taken.err, /^create: .*taken exists and is not empty/);

  // The install and the shell run through io.spawnSync: the test's fake records the calls and writes the installed cli.
  const calls = [];
  const spawning = captureIo({
    cwd: parent,
    spawnSync: (command, args, options) => {
      calls.push({command, args, cwd: options.cwd});
      return {status: 0};
    },
  });
  assert.equal(await cli.main(['create', 'notes', '--package', '0.0.0', '--no-shell'], spawning), EXIT.OK);
  assert.equal(calls.length, 1, 'the install is the one tool run; shell runs in this process');
  assert.deepEqual([calls[0].command, calls[0].args, calls[0].cwd], ['npm', ['install'], path.join(parent, 'notes')]);
  assert.match(spawning.out, /create: npm install in notes\//);
  assert.match(spawning.out, /create: next: npx astryx-react-native shell/);

  // pnpm: the install is `pnpm install`, and the next step is pnpm's.
  const pnpmCalls = [];
  const pnpmIo = captureIo({cwd: parent, spawnSync: (command, args, options) => (pnpmCalls.push({command, args, cwd: options.cwd}), {status: 0})});
  assert.equal(await cli.main(['create', 'notes3', '--package', '0.0.0', '--no-shell', '--package-manager', 'pnpm'], pnpmIo), EXIT.OK);
  assert.deepEqual([pnpmCalls[0].command, pnpmCalls[0].args, pnpmCalls[0].cwd], ['pnpm', ['install'], path.join(parent, 'notes3')]);
  assert.match(pnpmIo.out, /create: pnpm install in notes3\//);
  assert.match(pnpmIo.out, /create: next: pnpm exec astryx-react-native shell/);

  const failing = captureIo({cwd: parent, spawnSync: () => ({status: 7})});
  assert.equal(await cli.main(['create', 'notes2', '--package', '0.0.0', '--package-manager', 'yarn'], failing), EXIT.FAILURE);
  assert.match(failing.err, /^create: yarn install exited with 7/);

  const list = captureIo();
  assert.equal(await cli.main(['--help'], list), EXIT.OK);
  assert.match(list.out, /\n  create\s+a new app in \.\/<name>/);
});

for (const template of SHOWCASE_TEMPLATES) {
  test(`${template}: the showcase template imports only the package's public entries, react and react-native, and its own files`, () => {
    const files = create.generateApp(template, create.values({name: 'field-notes', packageSpec: '0.1.0', parent: tmp()}));
    const sources = [...files.keys()].filter(name => /\.(?:ts|tsx|js)$/.test(name));
    const PUBLIC = ['', '/navigation', '/unstable/navigation', '/storage', '/camera', '/media', '/web', '/microphone', '/pdf', '/photos', '/controls', '/theme', '/styles', '/i18n', '/markdown', '/testing', '/testing/jest-setup'];
    for (const name of sources) {
      const text = files.get(name);
      // A TypeScript file's module specifiers are read by the package's specifier tokenizer (either quoting, any wrapping:
      // the template's TypeScript is formatted); a JavaScript file (never formatted) by its ES `from` clauses.
      const specifiers = /\.tsx?$/.test(name) ? moduleSpecifiers(text).map(entry => entry.value) : [...text.matchAll(/from '([^']+)'/g)].map(match => match[1]);
      for (const spec of specifiers) {
        if (spec.startsWith('.')) {
          const base = path.posix.normalize(path.posix.join(path.posix.dirname(name), spec));
          assert.ok(['', '.ts', '.tsx', '.js', '/index.ts', '/index.tsx'].some(ext => files.has(`${base}${ext}`)), `${name}: '${spec}' is a file of the app`);
        } else if (spec.startsWith('@astryxdesign/react-native')) {
          assert.ok(PUBLIC.includes(spec.slice('@astryxdesign/react-native'.length)), `${name}: '${spec}' is a public entry`);
        } else {
          assert.ok(['react', 'react-native', 'react-test-renderer'].includes(spec), `${name}: '${spec}' is a dependency of the app`);
        }
      }
      assert.deepEqual(create.placeholdersIn(text, name), [], `${name}: no placeholder left`);
    }
  });
}

// The engine package's source folder beside the library; a checkout that carries the library alone has none.
const HERMES_ENGINE_MANIFEST = path.resolve(PACKAGE_ROOT, '../hermes-engine-ios/package.json');

test('the tuned iOS Hermes engine pin is packages/hermes-engine-ios and React Native\'s Hermes', {skip: !fs.existsSync(HERMES_ENGINE_MANIFEST) && 'the engine package (packages/hermes-engine-ios) is not in this checkout'}, () => {
  const pin = create.VERSIONS.hermesEngineIos;
  const engine = require(HERMES_ENGINE_MANIFEST);
  assert.equal(pin, engine.version, 'versions.json hermesEngineIos is the engine package version');
  assert.ok(pin.startsWith(`${engine.astryxHermes.hermesVersion}-`));
  const rnHermes = (() => {
    try {
      const rn = require.resolve('react-native/package.json', {paths: [INSTALLED]});
      return /^HERMES_VERSION_NAME=(.+)$/m.exec(fs.readFileSync(path.join(path.dirname(rn), 'sdks', 'hermes-engine', 'version.properties'), 'utf8'))[1].trim();
    } catch {
      return null;
    }
  })();
  if (rnHermes) assert.equal(engine.astryxHermes.hermesVersion, rnHermes, 'the engine package carries the Hermes the template\'s React Native uses');
});

test('the tuned iOS Hermes engine: an optional dependency in the same form as the package (registry alias scope, tarball beside it), none otherwise', () => {
  const pin = create.VERSIONS.hermesEngineIos;
  // A registry alias: the engine's alias in the same scope (that scope is already routed by the app's .npmrc).
  const own = {name: '@acme/astryx-react-native', version: '0.1.0-beta.1', registry: 'https://npm.acme.example/'};
  const aliased = create.generateApp('starter', create.values({name: 'x', packageSpec: 'npm:@acme/astryx-react-native@0.1.0-beta.1', parent: tmp(), env: {}, own}));
  const aliasedPkg = JSON.parse(aliased.get('package.json'));
  assert.deepEqual(aliasedPkg.optionalDependencies, {[create.HERMES_ENGINE_PACKAGE]: `npm:@acme/astryx-hermes-engine-ios@${pin}`});
  assert.equal(aliasedPkg.dependencies[create.HERMES_ENGINE_PACKAGE], undefined, 'optional, never a hard dependency');
  // A release tarball: the engine tarball beside it when there is one, relative to the app; none when there is not.
  const parent = tmp();
  fs.writeFileSync(path.join(parent, 'astryxdesign-react-native-0.1.0.tgz'), '');
  assert.equal(create.values({name: 'a', packageSpec: './astryxdesign-react-native-0.1.0.tgz', parent, cwd: parent}).hermesEngineSpec, null);
  fs.writeFileSync(path.join(parent, `astryxdesign-hermes-engine-ios-${pin}.tgz`), '');
  const vars = create.values({name: 'a', packageSpec: './astryxdesign-react-native-0.1.0.tgz', parent, cwd: parent});
  assert.equal(vars.hermesEngineSpec, `file:../astryxdesign-hermes-engine-ios-${pin}.tgz`);
  assert.equal(JSON.parse(create.generateApp('starter', vars).get('package.json')).optionalDependencies[create.HERMES_ENGINE_PACKAGE], vars.hermesEngineSpec);
  // A plain version (the public name: no registry carries the engine yet) and a folder: nothing written.
  const plain = JSON.parse(create.generateApp('starter', create.values({name: 'x', packageSpec: '0.1.0', parent: tmp()})).get('package.json'));
  assert.equal(plain.optionalDependencies, undefined);
  assert.equal(create.hermesEngineSpec('file:../packages/react-native', tmp()), null);
  assert.equal(create.hermesEngineSpec('npm:@acme/other@1.0.0', tmp()), null);
  assert.equal(create.hermesEngineSpec('npm:@acme/astryx-react-native@1.0.0', tmp(), {}), null, 'no pin, no dependency');
});

test('the template compiles the app\'s own sources with the React Compiler (exact pin), never node_modules or tests', () => {
  assert.equal(create.VERSIONS.devDependencies['babel-plugin-react-compiler'], '1.0.0');
  const files = create.generateApp('starter', create.values({name: 'x', packageSpec: '0.1.0', parent: tmp()}));
  const pkg = JSON.parse(files.get('package.json'));
  assert.equal(pkg.devDependencies['babel-plugin-react-compiler'], '1.0.0');
  const dir = tmp();
  fs.writeFileSync(path.join(dir, 'babel.config.js'), files.get('babel.config.js'));
  const config = require(path.join(dir, 'babel.config.js'));
  const [name, options] = config.plugins.find(entry => Array.isArray(entry) && entry[0] === 'babel-plugin-react-compiler');
  assert.equal(name, 'babel-plugin-react-compiler');
  assert.equal(options.target, '19');
  assert.equal(options.panicThreshold, 'none');
  const realDir = fs.realpathSync(dir);
  assert.equal(options.sources(path.join(realDir, 'App.tsx')), true);
  assert.equal(options.sources(path.join(realDir, 'src', 'screens', 'Home.tsx')), true);
  // A file reached through a symlinked folder (macOS /var → /private/var) still counts as the app's.
  fs.writeFileSync(path.join(dir, 'App.tsx'), '');
  const linked = path.join(tmp(), 'linked');
  fs.symlinkSync(realDir, linked);
  assert.equal(options.sources(path.join(linked, 'App.tsx')), true);
  assert.equal(options.sources(path.join(realDir, 'node_modules', '@astryxdesign', 'react-native', 'src', 'index.ts')), false);
  assert.equal(options.sources(path.join(realDir, '__tests__', 'App.test.tsx')), false);
  assert.equal(options.sources(path.join(realDir, 'src', 'a.test.tsx')), false);
  assert.equal(options.sources(path.join(os.tmpdir(), 'elsewhere', 'App.tsx')), false);
  assert.ok(config.plugins.includes('@astryxdesign/react-native/babel'), 'the import rewrite stays');
});

// Every template ships in this package (the showcase ones beside the core ones, as the web Astryx CLI ships its create
// templates): create reads them from here, with no other package and no network.
test('the showcase index is the generated list and names no other package; every template, core and showcase, is in this package', () => {
  const index = JSON.parse(fs.readFileSync(create.SHOWCASE_INDEX, 'utf8'));
  assert.equal('package' in index, false);
  assert.deepEqual(index.templates, SHOWCASE_TEMPLATES);
  for (const name of ['starter', 'tabs', 'artifacts-lite', 'common', ...SHOWCASE_TEMPLATES]) assert.ok(fs.existsSync(path.join(create.TEMPLATES_DIR, name)), `${name} ships in the package`);
  assert.ok(fs.existsSync(path.join(create.TEMPLATES_DIR, 'versions.json')));
});

test('resolveTemplate: core and showcase templates from this package; a listed template missing from the package is a clear error, an unknown one is refused', () => {
  for (const name of ['starter', 'chat']) {
    const found = create.resolveTemplate(name);
    assert.equal(found.source, 'package');
    assert.equal(found.dir, path.join(create.TEMPLATES_DIR, name));
    assert.equal(found.cleanup, null);
  }
  const localDir = path.join(tmp(), 'create');
  fs.mkdirSync(localDir);
  assert.throws(() => create.resolveTemplate('chat', {localDir}), error => {
    assert.match(error.message, /template "chat" is missing from this package/);
    assert.match(error.message, /every template ships in @astryxdesign\/react-native itself/);
    assert.doesNotMatch(error.message, /react-native-templates/);
    return true;
  });
  assert.throws(() => create.resolveTemplate('nope'), /no template "nope"/);
});

test('create --template chat writes the app from this package with no network, and package.json pins no templates package (any manager)', async () => {
  const parent = tmp();
  const io = captureIo({cwd: parent, spawnSync: () => { throw new Error('create --no-install runs no tool'); }});
  const result = await create.create({name: 'field-notes', template: 'chat', packageManager: 'yarn', displayName: null, packageSpec: `./astryxdesign-react-native-${PKG.version}.tgz`, install: false, shell: false, dir: parent}, io);
  assert.ok(result.files.includes('App.tsx'));
  assert.ok(result.files.some(file => file.startsWith('src/showcase/')));
  const json = JSON.parse(fs.readFileSync(path.join(parent, 'field-notes', 'package.json'), 'utf8'));
  assert.equal(json.resolutions, undefined);
  assert.doesNotMatch(JSON.stringify(json), /react-native-templates/);
});

test('loading the verb reads no template: a pack without any template folder still loads it and answers the dispatcher\'s --help; the usage is read on first use', () => {
  // Every read under templates/ throws in this child, as in a pack that has none: loading the module and the verb list
  // must not touch them; asking for the usage does (and names the index it read).
  const guard = `const fs = require('fs'); const m = /[\\\\/]shell[\\\\/]templates[\\\\/]/;
for (const k of ['readdirSync', 'readFileSync', 'existsSync', 'statSync']) { const o = fs[k]; fs[k] = function (p, ...a) { if (m.test(String(p))) throw new Error('read ' + p); return o.call(this, p, ...a); }; }
const Module = require('module'); const load = Module._load; Module._load = function (r, ...a) { if (m.test(r)) throw new Error('require ' + r); return load.call(this, r, ...a); };`;
  const run = body => spawnSync(process.execPath, ['-e', `${guard}\n${body}`], {cwd: __dirname, encoding: 'utf8'});
  const loaded = run(`const c = require('./create.js'); const cli = require('../index.js'); process.stdout.write(c.name + ' ' + c.summary.length + ' ' + typeof cli.loadVerbs);`);
  assert.equal(loaded.status, 0, loaded.stderr);
  assert.match(loaded.stdout, /^create \d+ function$/);
  const usage = run(`require('./create.js').USAGE`);
  assert.notEqual(usage.status, 0, 'the usage reads the template list on first use');
  assert.match(usage.stderr, /templates/);
});

test('render: a placeholder is replaced; in a script file `={{word}}` (a JSX object shorthand, as Prettier writes `style={{width}}`) is code; a misspelt placeholder fails', () => {
  const vars = {name: 'field-notes', displayName: 'Field Notes'};
  assert.equal(create.render("<Image source={{uri}} style={{ width }} />\nconst title = '{{displayName}}';\n", vars, 't/src/A.tsx'), "<Image source={{uri}} style={{ width }} />\nconst title = 'Field Notes';\n");
  assert.equal(create.render('<View style={\n  {height}\n}>{{displayName}}</View>', vars, 't/src/B.tsx'), '<View style={\n  {height}\n}>Field Notes</View>');
  assert.equal(create.render('const style = {{name}};\n', vars, 't/src/c.ts'), 'const style = {{name}};\n', 'after `=` it is code, whatever the word');
  // Outside a script file `=` does not make it code: an env line or a plist keeps its placeholder.
  assert.equal(create.render('APP={{name}}\n', vars, 't/.env'), 'APP=field-notes\n');
  assert.throws(() => create.render('APP={{nmae}}\n', vars, 't/.env'), /t\/\.env asks for \{\{nmae\}\}, which the generator does not provide/);
  assert.throws(() => create.render("const title = '{{dispalyName}}';\n", vars, 't/src/A.tsx'), /asks for \{\{dispalyName\}\}/);
  assert.throws(() => create.render('<Text>{{uri}}</Text>', vars, 't/src/A.tsx'), /asks for \{\{uri\}\}/, 'not after `=`: read as a placeholder');
  assert.deepEqual(create.placeholdersIn('a {{name}} b={{uri}} c', 't/x.tsx'), [{key: 'name', index: 2, length: 8}]);
  assert.deepEqual(create.placeholdersIn('b={{uri}}', 't/README.md').map(entry => entry.key), ['uri']);
});

test('render: a placeholder is read whatever the spacing inside its braces, as a formatter with bracket spacing writes it in JSX text; code and misspellings stay as they were', () => {
  const vars = {name: 'field-notes', displayName: 'Field Notes'};
  assert.equal(create.render('<Text>Welcome to {{ displayName }}.</Text>', vars, 't/App.tsx'), '<Text>Welcome to Field Notes.</Text>');
  assert.equal(create.render('<Text>\n  {{\tdisplayName  }} settings\n</Text>', vars, 't/App.tsx'), '<Text>\n  Field Notes settings\n</Text>');
  assert.equal(create.render('# {{ displayName }}\n', vars, 't/README.md'), '# Field Notes\n');
  // After `=` in a script file it is code with or without spaces (`source={{ uri }}`).
  assert.equal(create.render('<Image source={{ uri }} style={{ name }} />', vars, 't/src/A.tsx'), '<Image source={{ uri }} style={{ name }} />');
  // A misspelt one still fails, spaced or not.
  assert.throws(() => create.render('<Text>{{ dispalyName }}</Text>', vars, 't/App.tsx'), /asks for \{\{dispalyName\}\}/);
  assert.throws(() => create.render('APP={{ nmae }}\n', vars, 't/.env'), /asks for \{\{nmae\}\}/);
  // The tight and the spaced form are one placeholder each, at the braces.
  assert.deepEqual(create.placeholdersIn('a {{ name }} b', 't/x.tsx'), [{key: 'name', index: 2, length: 10}]);
  // A multi-line brace pair is not a placeholder (no formatter writes one that way).
  assert.deepEqual(create.placeholdersIn('{{\n  name\n}}', 't/x.tsx'), []);
});
