// Copyright (c) Meta Platforms, Inc. and affiliates.

// The Podfile properties mod (podfileProperties.js): Expo's precompiled modules off while the library builds React
// Native's core from source, never over the app's own value, and nothing with the prebuilt core; the plugin registers
// it through Expo's withPodfileProperties.
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const {applyPodfileProperties, PRECOMPILED_MODULES} = require('./podfileProperties');

/** Expo SDK 58's template Podfile.properties.json (what `expo prebuild` writes). */
const TEMPLATE = {'expo.jsEngine': 'hermes', EX_DEV_CLIENT_NETWORK_INSPECTOR: 'true'};
const SOURCE = {ios: {prebuiltCore: false}};

test('the core from source (ios.prebuiltCore: false): precompiled modules off, the rest unchanged', () => {
  assert.equal(PRECOMPILED_MODULES, 'EXPO_USE_PRECOMPILED_MODULES');
  const next = applyPodfileProperties(TEMPLATE, SOURCE);
  assert.deepEqual(next, {...TEMPLATE, EXPO_USE_PRECOMPILED_MODULES: 'false'});
  assert.deepEqual(TEMPLATE, {'expo.jsEngine': 'hermes', EX_DEV_CLIENT_NETWORK_INSPECTOR: 'true'}, 'the input is not changed');
  assert.deepEqual(applyPodfileProperties(next, SOURCE), next, 'a second prebuild changes nothing');
  assert.deepEqual(applyPodfileProperties(undefined, SOURCE), {EXPO_USE_PRECOMPILED_MODULES: 'false'});
});

test('the app\'s own value stands; the prebuilt core and an unset choice (Expo\'s defaults) write nothing', () => {
  for (const value of ['true', 'false']) assert.deepEqual(applyPodfileProperties({...TEMPLATE, EXPO_USE_PRECOMPILED_MODULES: value}, SOURCE), {...TEMPLATE, EXPO_USE_PRECOMPILED_MODULES: value});
  assert.deepEqual(applyPodfileProperties(TEMPLATE, {ios: {prebuiltCore: true}}), TEMPLATE);
  assert.deepEqual(applyPodfileProperties(TEMPLATE, {ios: {prebuiltCore: undefined}}), TEMPLATE);
  assert.deepEqual(applyPodfileProperties(TEMPLATE, {}), TEMPLATE);
});

test('the plugin registers the mod; options with ios.prebuiltCore reach it', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-podprops-'));
  try {
    const stub = path.join(root, 'node_modules', 'expo', 'config-plugins.js');
    fs.mkdirSync(path.dirname(stub), {recursive: true});
    fs.writeFileSync(path.join(root, 'node_modules', 'expo', 'package.json'), JSON.stringify({name: 'expo', version: '58.0.0'}));
    const kinds = ['withInfoPlist', 'withAndroidManifest', 'withGradleProperties', 'withDangerousMod', 'withAppDelegate', 'withPodfileProperties'];
    fs.writeFileSync(stub, `const mods = [];\nmodule.exports = {mods, ${kinds.map(kind => `${kind}: (config, mod) => (mods.push(['${kind}', mod]), config)`).join(', ')}, WarningAggregator: {}};\n`);
    fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify({name: 'app'}));
    const plugin = require('../app.plugin.js');
    const {mods} = require(stub);
    const run = options => {
      mods.length = 0;
      plugin({_internal: {projectRoot: root}, name: 'App', ios: {}, android: {}}, options);
      const mod = mods.find(([kind]) => kind === 'withPodfileProperties')?.[1];
      assert.equal(typeof mod, 'function', 'withPodfileProperties is registered');
      return mod({modResults: {...TEMPLATE}}).modResults;
    };
    assert.equal(run({capabilities: ['navigation'], ios: {prebuiltCore: false}})[PRECOMPILED_MODULES], 'false');
    assert.equal(run({capabilities: ['navigation']})[PRECOMPILED_MODULES], undefined, 'unset: Expo\'s defaults');
    assert.equal(run({capabilities: ['navigation'], ios: {prebuiltCore: true}})[PRECOMPILED_MODULES], undefined);
  } finally {
    fs.rmSync(root, {recursive: true, force: true});
  }
});
