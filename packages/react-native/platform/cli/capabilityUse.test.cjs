// Copyright (c) Meta Platforms, Inc. and affiliates.

// The doctor's "Capabilities in use" item (platform/cli/capabilityUse.js): import parsing, where an app lists its
// capabilities, render="system" tabs, aliases, and the fail / ok / skip answers with the generated map.
// Run: node --test platform/cli/capabilityUse.test.cjs
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {test} = require('node:test');

const use = require('./capabilityUse');

const MAP = use.loadMap();
const NAMES = ['@astryxdesign/react-native'];

function app(files, pkg = {astryx: {capabilities: [], shell: {name: 'Probe'}}}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-capuse-'));
  fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify({name: 'probe', dependencies: {'@astryxdesign/react-native': '0.0.1'}, ...pkg}));
  for (const [file, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, file)), {recursive: true});
    fs.writeFileSync(path.join(root, file), text);
  }
  return root;
}

const readJson = root => JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));

test('the package ships the generated map', () => {
  assert.equal(MAP.format, 'astryx-component-capabilities/1');
  assert.deepEqual(MAP.names.WebView.capabilities, ['web']);
  // The native controls and the navigation hosts are part of core: no name needs them, no app lists them.
  for (const cap of ['controls', 'navigation']) {
    assert.ok(!MAP.capabilities.includes(cap), cap);
    assert.ok(!Object.values(MAP.names).some(record => record.capabilities.includes(cap)), cap);
  }
  assert.equal(MAP.names.BottomSheet, undefined);
});

test('importsOf: named, aliased, type-only, namespace, subpath, require and re-export', () => {
  const found = use.importsOf(
    `import {BottomSheet, Text as T, type ButtonProps} from '@astryxdesign/react-native';
import type {SliderProps} from '@astryxdesign/react-native';
import * as Astryx from '@astryxdesign/react-native';
import {PanZoomView} from '@astryxdesign/react-native/controls';
// import {Toast} from '@astryxdesign/react-native';
const {createStack} = require('@astryxdesign/react-native/navigation');
export {InlineSheet} from '@astryxdesign/react-native';
import '@astryxdesign/react-native/camera';
`,
    NAMES,
  );
  const key = entry => `${entry.entry}:${entry.name}:${entry.line}`;
  assert.deepEqual(found.map(key).sort(), ['.:BottomSheet:1', '.:InlineSheet:7', '.:Text:1', '.:null:3', './camera:null:8', './controls:PanZoomView:4', './navigation:createStack:6'].sort());
});

test('a web view without web fails with the line to add; with web it passes', () => {
  const root = app({'App.tsx': "import {WebView, Text} from '@astryxdesign/react-native';\nexport default WebView;\n", 'src/Map.tsx': "import {WebContent} from '@astryxdesign/react-native';\n"});
  const failed = use.checkCapabilityUse(root, readJson(root), {map: MAP});
  assert.equal(failed.status, 'fail');
  assert.match(failed.detail, /WebView \(App\.tsx:1\), WebContent \(src\/Map\.tsx:1\) need the "web" capability, which package\.json astryx\.capabilities leaves out/);
  assert.match(failed.fix, /^add "web" to package\.json astryx\.capabilities/);
  const linked = app({'App.tsx': "import {WebView} from '@astryxdesign/react-native';\n"}, {astryx: {capabilities: ['web']}});
  const passed = use.checkCapabilityUse(linked, readJson(linked), {map: MAP});
  assert.equal(passed.status, 'ok');
  assert.match(passed.detail, /\(web\)/);
});

test('sheets, native controls and the navigators need nothing listed: their native half is part of core', () => {
  const root = app({'App.tsx': "import {BottomSheet, Toast, Slider} from '@astryxdesign/react-native';\nimport {createStack, createTabs} from '@astryxdesign/react-native/navigation';\nimport {PanZoomView} from '@astryxdesign/react-native/controls';\nexport const t = <Tabs.Navigator render=\"system\" />;\n"});
  const result = use.checkCapabilityUse(root, readJson(root), {map: MAP});
  assert.equal(result.status, 'ok');
  assert.match(result.detail, /uses no capability beyond core/);
});


test('a name that needs a capability only under render="system" (the map\'s renderModes) needs it only there', () => {
  // A fixture map: no navigator needs a capability now (the navigation hosts are part of core), but the map format keeps
  // the rule for a later one.
  const map = {...MAP, capabilities: [...MAP.capabilities, 'pager'], native: {...MAP.native, pager: ['AstryxPagerHost']}, names: {...MAP.names, createTabs: {entry: './navigation', capabilities: ['pager'], via: {}, renderModes: ['system']}, createStack: {entry: './navigation', capabilities: ['pager'], via: {}}}};
  const drawn = app({'App.tsx': "import {createTabs} from '@astryxdesign/react-native/navigation';\nconst Tabs = createTabs();\n"});
  assert.equal(use.checkCapabilityUse(drawn, readJson(drawn), {map}).status, 'ok');
  const system = app({'App.tsx': "import {createTabs} from '@astryxdesign/react-native/navigation';\nconst Tabs = createTabs();\nexport const t = <Tabs.Navigator render=\"system\" />;\n"});
  assert.match(use.checkCapabilityUse(system, readJson(system), {map}).fix, /add "pager"/);
  const stack = app({'App.tsx': "import {createStack} from '@astryxdesign/react-native/navigation';\n"});
  assert.match(use.checkCapabilityUse(stack, readJson(stack), {map}).detail, /createStack \(App\.tsx:1\) needs the "pager" capability/);
});

test('several missing capabilities, a capability-named entry, an alias install, tests and native folders skipped', () => {
  const root = app(
    {
      'App.tsx': "import {CameraView} from 'astryx/camera';\nimport {WebView} from 'astryx';\n",
      'App.test.tsx': "import {WebContent} from 'astryx';\n",
      'ios/Gen.js': "import {WebContent} from 'astryx';\n",
      'node_modules/x/index.js': "import {WebContent} from 'astryx';\n",
    },
    {dependencies: {astryx: 'npm:@astryxdesign/react-native@next'}, astryx: {capabilities: []}},
  );
  const result = use.checkCapabilityUse(root, readJson(root), {map: MAP});
  assert.equal(result.status, 'fail');
  assert.match(result.fix, /^add "camera" and "web" to package\.json astryx\.capabilities/);
  assert.doesNotMatch(result.detail, /WebContent/);
});

test('native project, build, dist, coverage, vendor and shell folders are skipped at the app root only; nested ones are app source', () => {
  const sheet = "import {WebView} from '@astryxdesign/react-native';\n";
  const root = app({
    'App.tsx': "import {Text} from '@astryxdesign/react-native';\n",
    'build/out.js': sheet,
    'dist/index.js': sheet,
    'coverage/lcov-report/x.js': sheet,
    'vendor/lib.js': sheet,
    'shell/entry.js': sheet,
    'ios/Gen.js': sheet,
    'android/app/Gen.js': sheet,
    'Pods/Gen.js': sheet,
    'src/screens/__tests__/Sheet.tsx': sheet,
    'src/node_modules/x/index.js': sheet,
  });
  const files = use.sourceFiles(root).map(file => path.relative(root, file).split(path.sep).join('/'));
  assert.deepEqual(files, ['App.tsx']);
  assert.equal(use.checkCapabilityUse(root, readJson(root), {map: MAP}).status, 'ok');

  const nested = app({
    'App.tsx': "import {Text} from '@astryxdesign/react-native';\n",
    'src/build/Sheet.tsx': sheet,
    'src/features/shell/Panel.tsx': "import {WebContent} from '@astryxdesign/react-native';\n",
    'src/vendor/dist/Picker.tsx': "import {WebView} from '@astryxdesign/react-native';\n",
    'src/components/ios/Picker.tsx': sheet,
    'src/android/Menu.tsx': sheet,
  });
  const nestedFiles = use.sourceFiles(nested).map(file => path.relative(nested, file).split(path.sep).join('/'));
  assert.deepEqual(nestedFiles, ['App.tsx', 'src/android/Menu.tsx', 'src/build/Sheet.tsx', 'src/components/ios/Picker.tsx', 'src/features/shell/Panel.tsx', 'src/vendor/dist/Picker.tsx']);
  const failed = use.checkCapabilityUse(nested, readJson(nested), {map: MAP});
  assert.equal(failed.status, 'fail');
  // Platform-named folders below the root are app source (the first file that uses each name is shown).
  assert.match(failed.detail, /WebView \(src\/android\/Menu\.tsx:1\)/);
  assert.deepEqual([...use.neededCapabilities(nested, MAP, NAMES).get('web')].map(entry => entry.file).sort(), ['src/android/Menu.tsx', 'src/build/Sheet.tsx', 'src/components/ios/Picker.tsx', 'src/features/shell/Panel.tsx', 'src/vendor/dist/Picker.tsx']);
  assert.match(failed.detail, /WebContent \(src\/features\/shell\/Panel\.tsx:1\)/);
  assert.match(failed.fix, /^add "web" to package\.json astryx\.capabilities/);
});

test('an app config: the plugin capabilities in app.json', () => {
  const root = app(
    {'App.tsx': "import {WebView} from '@astryxdesign/react-native';\n", 'app.json': JSON.stringify({app: {plugins: [['@astryxdesign/react-native', {capabilities: ['camera']}]]}})},
    {},
  );
  const result = use.checkCapabilityUse(root, readJson(root), {map: MAP});
  assert.equal(result.status, 'fail');
  assert.match(result.fix, /add "web" to the @astryxdesign\/react-native plugin's capabilities in app\.json/);
});

test('an app config: a host adapter package\'s plugin capabilities in app.json (top level too)', () => {
  const root = app(
    {'App.tsx': "import {WebView} from '@astryxdesign/react-native';\n", 'app.json': JSON.stringify({plugins: [['@astryxdesign/react-native-host', {capabilities: ['camera']}]]})},
    {},
  );
  const result = use.checkCapabilityUse(root, readJson(root), {map: MAP});
  assert.equal(result.status, 'fail');
  assert.match(result.fix, /add "web" to the @astryxdesign\/react-native-host plugin's capabilities in app\.json/);
});

test('package.json astryx.capabilities is read first in every app, one with an app config included', () => {
  const root = app(
    {'App.tsx': "import {WebView} from '@astryxdesign/react-native';\n", 'app.json': JSON.stringify({app: {plugins: [['@astryxdesign/react-native-host', {capabilities: ['camera']}]]}})},
    {astryx: {capabilities: ['camera', 'web']}},
  );
  const linked = use.linkedCapabilities(root, readJson(root));
  assert.equal(linked.where, 'package.json');
  assert.deepEqual(linked.capabilities, ['camera', 'web']);
  assert.equal(use.checkCapabilityUse(root, readJson(root), {map: MAP}).status, 'ok');
});

test('an app whose config is code: the skip line names the file it did not read', () => {
  const root = app({'App.tsx': "import {Toast} from '@astryxdesign/react-native';\n", 'app.config.ts': 'export default {};\n'}, {});
  const result = use.checkCapabilityUse(root, readJson(root), {map: MAP});
  assert.equal(result.status, 'skip');
  assert.match(result.detail, /app\.config\.ts is code, which this check does not run/);
  assert.deepEqual(use.dynamicConfigs(root), ['app.config.ts']);
});

test('no capabilities list, no map, no app', () => {
  const root = app({'App.tsx': "import {Toast} from '@astryxdesign/react-native';\n"}, {});
  assert.equal(use.checkCapabilityUse(root, readJson(root), {map: MAP}).status, 'skip');
  assert.equal(use.checkCapabilityUse(root, readJson(root), {map: null}), null);
  assert.equal(use.checkCapabilityUse(null, null, {map: MAP}).status, 'skip');
});
