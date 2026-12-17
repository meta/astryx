// Copyright (c) Meta Platforms, Inc. and affiliates.

// The Expo config plugin (plugin/index.js): it finds the library (core.js) under whatever name the app installed it,
// runs Expo's mods with the library's pure functions, writes the library's app-lifecycle calls into Expo's AppDelegate,
// fills the Expo config from the `astryx.shell` block, and its types name the library's options. The pure
// functions themselves are the library's, tested there (packages/react-native/platform/plugin/plugin.test.cjs).
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

/** This package and the library beside it in the repository (core.js finds it the same way in node_modules). */
const ADAPTER = path.join(__dirname, '..');
const LIBRARY = path.join(ADAPTER, '..', 'react-native');
const {library, libraryNames, resetForTesting} = require('./core');
const host = library();
const ruby = require('child_process').spawnSync('ruby', ['--version']).status === 0;
const EXPO_PODFILE = `require File.join(File.dirname(\`node --print "require.resolve('expo/package.json')"\`), "scripts/autolinking")
require File.join(File.dirname(\`node --print "require.resolve('react-native/package.json')"\`), "scripts/react_native_pods")

require 'json'
podfile_properties = JSON.parse(File.read(File.join(__dir__, 'Podfile.properties.json'))) rescue {}

ENV['RCT_NEW_ARCH_ENABLED'] ||= '0' if podfile_properties['newArchEnabled'] == 'false'
ENV['EX_DEV_CLIENT_NETWORK_INSPECTOR'] ||= podfile_properties['EX_DEV_CLIENT_NETWORK_INSPECTOR']
ENV['RCT_USE_RN_DEP'] ||= '1' if podfile_properties['ios.buildReactNativeFromSource'] != 'true' && podfile_properties['newArchEnabled'] != 'false'
ENV['RCT_USE_PREBUILT_RNCORE'] ||= '1' if podfile_properties['ios.buildReactNativeFromSource'] != 'true' && podfile_properties['newArchEnabled'] != 'false'
platform :ios, podfile_properties['ios.deploymentTarget'] || '15.1'

prepare_react_native_project!

target 'App' do
  use_expo_modules!
  config_command = ['npx', 'expo-modules-autolinking', 'react-native-config', '--json', '--platform', 'ios']
  config = use_native_modules!(config_command)
  use_react_native!(:path => config[:reactNativePath])
end
`;

test('core.js finds the library and names it from the peer dependency; the peer is a range, or the exact release version where the repository pins internal peers', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ADAPTER, 'package.json'), 'utf8'));
  assert.deepEqual(libraryNames(), ['@astryxdesign/react-native']);
  assert.equal(fs.realpathSync(host.packageRoot), fs.realpathSync(LIBRARY));
  // This repository publishes a range; the open repository pins every internal peer to the release version (its
  // published-manifests check), so the exported copy carries an exact version there.
  assert.match(pkg.peerDependencies['@astryxdesign/react-native'], /^(>=\S+ <\S+|\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?)$/, 'the peer on the library is a range or an exact release version');
  assert.ok(pkg.peerDependencies.expo, 'expo is a peer');
  assert.deepEqual(Object.keys(pkg.dependencies ?? {}), [], 'no dependencies of its own');
});

test('no native code of its own: no Expo module, pod or Gradle project; the library carries no Expo plugin line', () => {
  for (const name of ['expo-module.config.json', 'react-native.config.js', 'ios', 'android']) assert.equal(fs.existsSync(path.join(ADAPTER, name)), false, `${name} is gone`);
  // The library: no Expo plugin line, no Expo autolinking entry, no Expo host files.
  for (const name of ['app.plugin.js', 'app.plugin.d.ts', 'expo-module.config.json', 'platform/expo', 'platform/android-expo']) assert.equal(fs.existsSync(path.join(LIBRARY, name)), false, `the library has no ${name}`);
  const libraryPkg = JSON.parse(fs.readFileSync(path.join(LIBRARY, 'package.json'), 'utf8'));
  assert.equal(libraryPkg.exports['./app.plugin.js'], undefined);
  assert.doesNotMatch(fs.readFileSync(path.join(LIBRARY, 'platform/android/build.gradle'), 'utf8'), /expo-modules-core/);
  // The neutral entries the plugin's AppDelegate calls name, as the library declares them.
  const header = fs.readFileSync(path.join(LIBRARY, 'platform/ios/app/AstryxAppLifecycle.h'), 'utf8');
  for (const call of ['applicationWillLaunch', 'launchModuleOrDefault:', 'launchModule(orDefault:)', 'rootViewController']) assert.ok(header.includes(call), `the header declares ${call}`);
  const podspec = fs.readFileSync(path.join(LIBRARY, 'AstryxPlatform.podspec'), 'utf8');
  assert.match(podspec, /platform\/ios\/app\/AstryxAppLifecycle\.h/, 'a public header of the core pod');
});

test('a library with another seam revision is refused with the fix; any version the range allows is accepted', () => {
  const os = require('node:os');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-expo-version-'));
  try {
    const lib = path.join(root, 'node_modules', '@astryxdesign', 'react-native');
    fs.mkdirSync(path.join(lib, 'platform', 'plugin'), {recursive: true});
    fs.writeFileSync(path.join(lib, 'package.json'), JSON.stringify({name: '@astryxdesign/react-native', version: '0.1.3', exports: {'./internal/config-plugin': {default: './platform/plugin/internal.js'}, './package.json': './package.json'}}));
    fs.writeFileSync(path.join(lib, 'platform', 'plugin', 'internal.js'), "module.exports = {SURFACE: 3, name: '@astryxdesign/react-native', version: '0.1.3'};\n");
    const adapter = path.join(root, 'node_modules', '@astryxdesign', 'react-native-expo');
    // The package's own files only: a workspace install's node_modules (pnpm links the library there) would resolve the
    // repository's library instead of the fixture's.
    fs.cpSync(ADAPTER, adapter, {recursive: true, filter: file => path.basename(file) !== 'node_modules'});
    fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify({name: 'app', dependencies: {'@astryxdesign/react-native': '0.1.3'}}));
    const core = require(path.join(adapter, 'plugin', 'core.js'));
    assert.equal(core.library(root).version, '0.1.3', 'another library version with the same seam revision is used');
    fs.writeFileSync(path.join(lib, 'platform', 'plugin', 'internal.js'), "module.exports = {SURFACE: 2, name: '@astryxdesign/react-native', version: '0.1.3'};\n");
    core.resetForTesting();
    for (const key of Object.keys(require.cache)) if (key.endsWith(path.join('platform', 'plugin', 'internal.js')) && key.includes('astryx-expo-version-')) delete require.cache[key];
    assert.throws(() => core.library(root), /reads seam revision 3 of @astryxdesign\/react-native, but .* has 2: install a @astryxdesign\/react-native version this package supports \((>=|\d)/);
    // An old library (before the split: the Expo plugin itself, no surface) is named as such.
    fs.rmSync(path.join(lib, 'platform', 'plugin', 'internal.js'));
    fs.writeFileSync(path.join(lib, 'platform', 'plugin', 'index.js'), 'module.exports = () => {};\n');
    core.resetForTesting();
    assert.throws(() => core.library(root), /has no Expo adapter seam \(\.\/internal\/config-plugin; it predates @astryxdesign\/react-native-expo\)/);
  } finally {
    fs.rmSync(root, {recursive: true, force: true});
    resetForTesting();
  }
});

test('the options\' types (index.d.ts) are the library\'s options: every schema key and the declarations\' unions', () => {
  const schema = require(path.join(LIBRARY, 'platform/plugin/options.schema.json'));
  // The TypeScript view (index.d.ts) names every option key of the schema, and its unions are the declarations folder's.
  const types = fs.readFileSync(path.join(__dirname, 'index.d.ts'), 'utf8');
  const keys = [...Object.keys(schema.properties), ...Object.keys(schema.properties.web.properties), ...Object.keys(schema.properties.android.properties), ...Object.keys(schema.definitions?.projectCallbackHost?.properties ?? {})];
  for (const key of keys) assert.match(types, new RegExp(`\\b${key}\\??:`), `index.d.ts types ${key}`);
  // A union's string members, read from the parsed declarations (any quotes, any layout); a type that is missing or
  // has another kind of member fails here rather than comparing as empty.
  const ts = require(path.join(LIBRARY, 'node_modules', 'typescript'));
  const declarations = ts.createSourceFile('index.d.ts', types, ts.ScriptTarget.Latest, true);
  const aliases = new Map();
  const visit = node => {
    if (ts.isTypeAliasDeclaration(node)) aliases.set(node.name.text, node.type);
    ts.forEachChild(node, visit);
  };
  visit(declarations);
  const union = name => {
    const type = aliases.get(name);
    assert.ok(type, `index.d.ts declares type ${name}`);
    const members = ts.isUnionTypeNode(type) ? type.types : [type];
    return members
      .map(member => {
        assert.ok(ts.isLiteralTypeNode(member) && ts.isStringLiteral(member.literal), `type ${name}: ${member.getText(declarations)} is a string literal`);
        return member.literal.text;
      })
      .sort();
  };
  assert.deepEqual(union('Capability'), host.plugin.CAPABILITIES);
  const declarationsDir = path.join(LIBRARY, 'platform', 'declarations');
  const permissionOptions = [...new Set(fs.readdirSync(declarationsDir).filter(name => name.endsWith('.json') && !['schema.json', 'index.json'].includes(name)).flatMap(name => (JSON.parse(fs.readFileSync(path.join(declarationsDir, name), 'utf8')).ios?.usageStrings ?? []).map(usage => usage.option)))].sort();
  assert.deepEqual(union('PermissionOption'), permissionOptions);
});

// The prebuild check for a registry install (Expo Router proof, FAIL 2): the plugin finds the library it adapts (the
// copy beside it, by name, or from the app), never from one fixed name. Each case is an app whose node_modules holds a copy of this package (the files the
// plugin, the Podfile helper and autolinking read) under ONE name — a registry's own (`<scope>/astryx-react-native`),
// the open name, an npm alias, pnpm's symlinked layout, or outside node_modules — with an Expo SDK 58 Podfile and a stub
// of expo/config-plugins. The plugin's own mods run (the iOS Podfile mod, the Gradle properties mod), and the generated
// Podfile's helper require is evaluated where `pod install` evaluates it (Ruby with the Podfile's __dir__, Node from ios/;
// a JavaScript reading of the line where there is no Ruby): it must reach that copy's astryx_platform.rb. The Gradle side:
// `astryxCapabilities` written, and the copy's react-native.config.js (autolinking) points at a Gradle module, CMake list
// and descriptors that exist under the installed folder, with the podspec at its root.
test('prebuild check: the Podfile and Gradle lines the plugin writes reach the package under whatever name it is installed (registry name only, open name only, npm alias, pnpm, outside node_modules)', () => {
  const fs = require('node:fs');
  const os = require('node:os');
  const path = require('node:path');
  const {spawnSync} = require('node:child_process');
  const pkg = LIBRARY;
  const source = JSON.parse(fs.readFileSync(path.join(pkg, 'package.json'), 'utf8'));
  const OPEN = require(path.join(LIBRARY, 'platform/src/platform-packages.json')).core;
  const REGISTRY = '@registry-scope/astryx-react-native';
  const expoSource = JSON.parse(fs.readFileSync(path.join(ADAPTER, 'package.json'), 'utf8'));
  // This package beside the library copy, named after it (`<name>-expo`), its peer renamed as the registry pack does.
  const copyAdapter = (dest, libraryName) => {
    fs.mkdirSync(dest, {recursive: true});
    for (const rel of ['app.plugin.js']) fs.copyFileSync(path.join(ADAPTER, rel), path.join(dest, rel));
    fs.cpSync(path.join(ADAPTER, 'plugin'), path.join(dest, 'plugin'), {recursive: true, filter: file => !path.basename(file).includes('.test.')});
    fs.writeFileSync(path.join(dest, 'package.json'), JSON.stringify({...expoSource, name: `${libraryName}-expo`, peerDependencies: {[libraryName]: expoSource.peerDependencies['@astryxdesign/react-native'], expo: expoSource.peerDependencies.expo}}, null, 2));
  };
  const copyPackage = (dest, name) => {
    const copy = (rel, filter = () => true) => {
      const from = path.join(pkg, rel);
      if (fs.statSync(from).isDirectory()) fs.cpSync(from, path.join(dest, rel), {recursive: true, filter: file => filter(path.basename(file))});
      else fs.mkdirSync(path.dirname(path.join(dest, rel)), {recursive: true}), fs.copyFileSync(from, path.join(dest, rel));
    };
    for (const rel of ['react-native.config.js', 'AstryxPlatform.podspec', 'platform/declarations', 'platform/shell', 'platform/src/specs', 'platform/src/platform-packages.json', 'platform/src/capabilityLinkNames.json', 'platform/scripts/podfile', 'platform/android/build.gradle', 'platform/android/src/main/jni/CMakeLists.txt']) copy(rel);
    copy('platform/plugin', base => !base.includes('.test.'));
    fs.writeFileSync(path.join(dest, 'package.json'), JSON.stringify({...source, name}, null, 2));
    // The adapter beside it: <scope>/<name>-expo next to <scope>/<name> (or <dir>-expo next to <dir>).
    const adapter = path.join(path.dirname(dest), `${path.basename(dest)}-expo`);
    copyAdapter(adapter, name);
    return adapter;
  };
  const makeApp = (root, dependencies) => {
    const app = path.join(root, 'app');
    fs.mkdirSync(path.join(app, 'ios'), {recursive: true});
    fs.mkdirSync(path.join(app, 'android'), {recursive: true});
    fs.writeFileSync(path.join(app, 'package.json'), JSON.stringify({name: 'expo-app', private: true, dependencies: {expo: '58.0.0', 'react-native': '0.88.0', ...dependencies}}));
    fs.writeFileSync(path.join(app, 'ios', 'Podfile'), EXPO_PODFILE);
    // expo/config-plugins, stubbed: records the mods so the test runs them as Expo's prebuild would.
    const stub = path.join(app, 'node_modules', '@expo', 'config-plugins');
    fs.mkdirSync(stub, {recursive: true});
    fs.writeFileSync(path.join(stub, 'package.json'), JSON.stringify({name: '@expo/config-plugins', main: 'index.js'}));
    fs.writeFileSync(path.join(stub, 'index.js'), "const mods = [];\nconst record = kind => (config, mod) => (mods.push([kind, Array.isArray(mod) ? mod[1] : mod, Array.isArray(mod) ? mod[0] : null]), config);\nmodule.exports = {mods, withInfoPlist: record('plist'), withAndroidManifest: record('manifest'), withGradleProperties: record('gradle'), withDangerousMod: record('dangerous'), withAppDelegate: record('appdelegate'), WarningAggregator: {}};\n");
    return app;
  };
  const prebuild = (app, libraryDir) => {
    const plugin = require(path.join(path.dirname(libraryDir), `${path.basename(libraryDir)}-expo`, 'app.plugin.js'));
    plugin({_internal: {projectRoot: app}, ios: {bundleIdentifier: 'com.example.app'}, android: {package: 'com.example.app'}}, {capabilities: ['controls']});
    const {mods} = require(path.join(app, 'node_modules', '@expo', 'config-plugins'));
    const ios = mods.find(([kind, , platform]) => kind === 'dangerous' && platform === 'ios');
    return Promise.resolve(ios[1]({modRequest: {platformProjectRoot: path.join(app, 'ios'), projectRoot: app}})).then(() => {
      const gradle = mods.find(([kind]) => kind === 'gradle')[1]({modResults: [{type: 'property', key: 'hermesEnabled', value: 'true'}]}).modResults;
      return {podfile: fs.readFileSync(path.join(app, 'ios', 'Podfile'), 'utf8'), gradle};
    });
  };
  // Where `pod install` lands for the helper require: Ruby evaluates the line with the Podfile's __dir__ and Node runs
  // from ios/; without a Ruby, the line's two shapes are read in JavaScript the same way.
  const resolveRequire = (app, line) => {
    const ios = path.join(app, 'ios');
    if (ruby) {
      const script = `def require(target); print target; end; eval(ARGV[0], binding, File.join(Dir.pwd, 'Podfile'))`;
      const out = spawnSync('ruby', ['-e', script, line], {cwd: ios, encoding: 'utf8'});
      assert.equal(out.status, 0, out.stderr);
      return `${out.stdout}.rb`;
    }
    const byName = /require\.resolve\('([^']+)\/package\.json'\)/.exec(line);
    const tail = path.join('platform', 'scripts', 'podfile', 'astryx_platform.rb');
    if (byName) {
      const out = spawnSync(process.execPath, ['--print', `require.resolve('${byName[1]}/package.json')`], {cwd: ios, encoding: 'utf8'});
      assert.equal(out.status, 0, out.stderr);
      return path.join(path.dirname(out.stdout.trim()), tail);
    }
    const relative = /require File\.join\(__dir__, '([^']+)'/.exec(line);
    assert.ok(relative, line);
    return path.join(ios, relative[1], tail);
  };
  const check = async ({label, layout, dependencies, expectLine}) => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-prebuild-'));
    try {
      const app = makeApp(root, dependencies);
      const installed = layout(root, app);
      const {podfile, gradle} = await prebuild(app, installed);
      const line = podfile.split('\n').find(text => text.includes('astryx_platform') && text.startsWith('require'));
      assert.ok(line, `${label}: the Podfile has the helper require`);
      if (expectLine) assert.equal(line, expectLine, label);
      assert.match(podfile, /astryx_capabilities\(%w\[controls\]\) # /, label);
      const helper = resolveRequire(app, line);
      assert.ok(fs.existsSync(helper), `${label}: ${line} reaches ${helper}`);
      assert.equal(fs.realpathSync(helper), fs.realpathSync(path.join(installed, 'platform', 'scripts', 'podfile', 'astryx_platform.rb')), label);
      // A second prebuild leaves the Podfile as it is.
      assert.equal((await prebuild(app, installed)).podfile, podfile, `${label}: idempotent`);
      // Gradle: the capability property, and the autolinking paths under the installed folder.
      assert.deepEqual(gradle.find(entry => entry.key === 'astryxCapabilities'), {type: 'property', key: 'astryxCapabilities', value: 'controls'}, label);
      const android = require(path.join(installed, 'react-native.config.js')).dependency.platforms.android;
      assert.ok(fs.existsSync(path.join(installed, android.sourceDir, 'build.gradle')), `${label}: Gradle module`);
      assert.ok(fs.existsSync(path.join(installed, android.sourceDir, android.cmakeListsPath)), `${label}: CMake list`);
      assert.ok(android.componentDescriptors.length > 0, `${label}: descriptors`);
      assert.ok(fs.existsSync(path.join(installed, 'AstryxPlatform.podspec')), `${label}: podspec at the package root`);
    } finally {
      fs.rmSync(root, {recursive: true, force: true});
    }
  };
  const atName = (name, packageName = name) => (root, app) => {
    const dir = path.join(app, 'node_modules', ...name.split('/'));
    copyPackage(dir, packageName);
    return dir;
  };
  const openLine = `require File.join(File.dirname(\`node --print "require.resolve('${OPEN}/package.json')"\`), 'platform', 'scripts', 'podfile', 'astryx_platform') # @astryxdesign/react-native capabilities`;
  return (async () => {
    await check({label: 'registry name only', layout: atName(REGISTRY), dependencies: {[REGISTRY]: source.version}, expectLine: openLine.replace(OPEN, REGISTRY)});
    await check({label: 'open name only', layout: atName(OPEN), dependencies: {[OPEN]: source.version}, expectLine: openLine});
    await check({label: 'npm alias', layout: atName(OPEN, REGISTRY), dependencies: {[OPEN]: `npm:${REGISTRY}@${source.version}`}, expectLine: openLine});
    await check({
      label: 'pnpm layout (registry name, symlinked)',
      layout: (root, app) => {
        const store = path.join(app, 'node_modules', '.pnpm', `${REGISTRY.replace('/', '+')}@${source.version}`, 'node_modules', ...REGISTRY.split('/'));
        copyPackage(store, REGISTRY);
        const link = path.join(app, 'node_modules', ...REGISTRY.split('/'));
        fs.mkdirSync(path.dirname(link), {recursive: true});
        fs.symlinkSync(store, link, 'dir');
        return store;
      },
      dependencies: {[REGISTRY]: source.version},
      expectLine: openLine.replace(OPEN, REGISTRY),
    });
    await check({label: 'outside node_modules', layout: root => {
      const dir = path.join(root, 'vendor', 'astryx');
      copyPackage(dir, REGISTRY);
      return dir;
    }, dependencies: {}});
  })();
});

// A bare plugin line (no options) reads the options from package.json `astryx` — the keys beside `shell`, as the shell
// generator does — and with an `astryx.shell` block the plugin fills the Expo config the app left unset and registers the
// takeover's mods; options given in app.json are used as given.
test('bare plugin line: options from package.json astryx; the shell block fills unset Expo config and registers its mods', () => {
  const fs = require('node:fs');
  const os = require('node:os');
  const path = require('node:path');
  const {packageOptions} = require(path.join(LIBRARY, 'platform/plugin/index.js'));
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-bare-plugin-'));
  try {
    const shell = {name: 'Fixture', displayName: 'Fixture App', ios: {bundleIdentifier: 'org.example.fixture', entitlements: {'com.apple.developer.associated-domains': ['applinks:example.org']}}, android: {applicationId: 'org.example.fixture'}};
    const astryx = {capabilities: ['controls'], shell};
    fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify({name: 'fixture', astryx}));
    assert.deepEqual(packageOptions(root), {capabilities: ['controls']});
    assert.equal(packageOptions(path.join(root, 'nope')), null);
    const stub = path.join(root, 'node_modules', '@expo', 'config-plugins');
    fs.mkdirSync(stub, {recursive: true});
    fs.writeFileSync(path.join(stub, 'package.json'), JSON.stringify({name: '@expo/config-plugins', main: 'index.js'}));
    const kinds = ['withInfoPlist', 'withAndroidManifest', 'withGradleProperties', 'withDangerousMod', 'withXcodeProject', 'withAppBuildGradle', 'withEntitlementsPlist', 'withStringsXml', 'withAppDelegate', 'withPodfileProperties'];
    fs.writeFileSync(path.join(stub, 'index.js'), `const mods = [];\nconst record = kind => (config, mod) => (mods.push([kind, Array.isArray(mod) ? mod[1] : mod, Array.isArray(mod) ? mod[0] : null]), config);\nmodule.exports = {mods, ${kinds.map(kind => `${kind}: record('${kind}')`).join(', ')}, WarningAggregator: {}};\n`);
    const plugin = require('./index');
    const {mods} = require(path.join(stub, 'index.js'));
    const config = plugin({_internal: {projectRoot: root}, name: 'Fixture', ios: {}, android: {package: 'com.example.host'}}, undefined);
    assert.equal(config.ios.bundleIdentifier, 'org.example.fixture', 'unset: filled from the block');
    assert.equal(config.android.package, 'com.example.host', 'set by the app: kept');
    assert.ok(config.ios.privacyManifests.NSPrivacyAccessedAPITypes.length > 0, 'the capabilities\' required reasons reach Expo\'s privacy manifest');
    const gradle = mods.find(([kind]) => kind === 'withGradleProperties')[1]({modResults: []}).modResults;
    assert.deepEqual(gradle.find(entry => entry.key === 'astryxCapabilities'), {type: 'property', key: 'astryxCapabilities', value: 'controls'}, 'capabilities from package.json');
    for (const kind of ['withXcodeProject', 'withAppBuildGradle', 'withEntitlementsPlist', 'withStringsXml']) assert.ok(mods.some(([name]) => name === kind), kind);
    assert.deepEqual(mods.filter(([kind]) => kind === 'withDangerousMod').map(([, , platform]) => platform).sort(), ['android', 'ios', 'ios']);
    const strings = mods.find(([kind]) => kind === 'withStringsXml')[1]({modResults: {resources: {string: [{$: {name: 'app_name'}, _: 'Fixture'}]}}}).modResults;
    assert.equal(strings.resources.string[0]._, 'Fixture App');
    // Options given in app.json: used as given.
    mods.length = 0;
    plugin({_internal: {projectRoot: root}, ios: {}, android: {}}, {capabilities: ['camera']});
    const given = mods.find(([kind]) => kind === 'withGradleProperties')[1]({modResults: []}).modResults;
    assert.equal(given.find(entry => entry.key === 'astryxCapabilities').value, 'camera');
  } finally {
    fs.rmSync(root, {recursive: true, force: true});
  }
});

// ASTRYX_SHELL_PROFILE at `expo prebuild`: the plugin reads the block with the named profiles applied (the generator's
// rule) and its Info.plist and manifest mods carry the testing profile's launch-argument selection; an unknown profile
// fails the prebuild; unset, nothing of it is written.
test('ASTRYX_SHELL_PROFILE: the plugin applies the block\'s profile at prebuild; unknown fails; unset writes nothing of it', () => {
  const fs = require('node:fs');
  const os = require('node:os');
  const path = require('node:path');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-plugin-profile-'));
  const saved = process.env.ASTRYX_SHELL_PROFILE;
  try {
    const shell = {name: 'Fixture', entry: 'index.app', ios: {bundleIdentifier: 'org.example.fixture'}, android: {applicationId: 'org.example.fixture'}, profiles: {testing: {entry: 'index.testing', launchModules: ['FixtureMock'], launchArgumentAliases: ['FixtureModule']}}};
    fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify({name: 'fixture', astryx: {capabilities: ['controls'], shell}}));
    const stub = path.join(root, 'node_modules', '@expo', 'config-plugins');
    fs.mkdirSync(stub, {recursive: true});
    fs.writeFileSync(path.join(stub, 'package.json'), JSON.stringify({name: '@expo/config-plugins', main: 'index.js'}));
    const kinds = ['withInfoPlist', 'withAndroidManifest', 'withGradleProperties', 'withDangerousMod', 'withXcodeProject', 'withAppBuildGradle', 'withEntitlementsPlist', 'withStringsXml', 'withAppDelegate', 'withPodfileProperties'];
    fs.writeFileSync(path.join(stub, 'index.js'), `const mods = [];\nconst record = kind => (config, mod) => (mods.push([kind, Array.isArray(mod) ? mod[1] : mod, Array.isArray(mod) ? mod[0] : null]), config);\nmodule.exports = {mods, ${kinds.map(kind => `${kind}: record('${kind}')`).join(', ')}, WarningAggregator: {}};\n`);
    const plugin = require('./index');
    const {mods} = require(path.join(stub, 'index.js'));
    const run = () => {
      mods.length = 0;
      plugin({_internal: {projectRoot: root}, name: 'Fixture', ios: {}, android: {}}, undefined);
      const plist = mods.find(([kind]) => kind === 'withInfoPlist')[1]({modResults: {}}).modResults;
      const manifest = mods.find(([kind]) => kind === 'withAndroidManifest')[1]({modResults: {manifest: {application: [{$: {}, activity: [{$: {'android:name': '.MainActivity'}}]}]}}}).modResults;
      const meta = Object.fromEntries((manifest.manifest.application[0]['meta-data'] ?? []).map(node => [node.$['android:name'], node.$['android:value']]));
      return {plist, meta};
    };
    process.env.ASTRYX_SHELL_PROFILE = 'testing';
    const testing = run();
    assert.deepEqual(testing.plist.AstryxLaunchModules, ['FixtureMock']);
    assert.deepEqual(testing.plist.AstryxLaunchModuleArguments, ['AstryxLaunchModule', 'FixtureModule']);
    assert.equal(testing.meta['org.astryx.platform.launchModules'], 'FixtureMock');
    assert.equal(testing.meta['org.astryx.platform.launchModuleExtras'], 'AstryxLaunchModule,FixtureModule');
    process.env.ASTRYX_SHELL_PROFILE = 'nope';
    assert.throws(() => plugin({_internal: {projectRoot: root}, ios: {}, android: {}}, undefined), /no profile "nope" \(the profiles are testing\)/);
    delete process.env.ASTRYX_SHELL_PROFILE;
    const base = run();
    assert.equal(base.plist.AstryxLaunchModules, undefined);
    assert.equal(base.plist.AstryxLaunchModuleArguments, undefined);
    assert.equal(base.meta['org.astryx.platform.launchModules'], undefined);
    assert.equal(base.meta['org.astryx.platform.launchModuleExtras'], undefined);
  } finally {
    if (saved === undefined) delete process.env.ASTRYX_SHELL_PROFILE;
    else process.env.ASTRYX_SHELL_PROFILE = saved;
    fs.rmSync(root, {recursive: true, force: true});
  }
});
