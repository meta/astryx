// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The react-native surface gate (scripts/check-rn-exports.mjs): the pinned react-native's runtime exports read from
 * its index.js (getters, defineProperty additions, DEV-only removal traps), the value imports of a file, and the
 * findings over a tree — on a fake surface, and the proof against a real case (`InteractionManager`, which React
 * Native 0.88 hides behind a DEV-only throwing getter the Jest mock does not have) with the real installed react-native.
 */
import assert from 'node:assert/strict';
import {execFileSync, spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';

import * as gate from './check-rn-exports.mjs';

const PACKAGE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REPO_ROOT = path.resolve(PACKAGE_ROOT, '..', '..');
const SCRIPT = path.join(PACKAGE_ROOT, 'scripts/check-rn-exports.mjs');

function write(root, files) {
  for (const [relative, text] of Object.entries(files)) {
    const file = path.join(root, relative);
    fs.mkdirSync(path.dirname(file), {recursive: true});
    fs.writeFileSync(file, text);
  }
}

const FAKE_INDEX = `/**
 * @flow strict
 */
import typeof * as ReactNativePublicAPI from './index.js.flow';
const invariant = require('invariant');

module.exports = {
  // #region Components
  get ActivityIndicator() {
    return require('./Libraries/Components/ActivityIndicator/ActivityIndicator').default;
  },
  get View() {
    return require('./Libraries/Components/View/View');
  },
  get Platform() {
    return require('./Libraries/Utilities/Platform').default;
  },
  get StyleSheet() {
    return require('./Libraries/StyleSheet/StyleSheet').default;
  },
} as ReactNativePublicAPI;

Object.defineProperty(module.exports, 'Touchable', {
  configurable: true,
  get() {
    return require('./Libraries/Components/Touchable/Touchable').default;
  },
});

if (__DEV__) {
  Object.defineProperty(module.exports, 'InteractionManager', {
    configurable: true,
    get() {
      invariant(
        false,
        'InteractionManager has been removed from react-native core. ' +
          'Please refactor long tasks into smaller ones, and use ' +
          "'requestIdleCallback' instead.",
      );
    },
  });
}
`;

const FAKE_FLOW = `export type {ViewStyle, TextStyle} from './Libraries/StyleSheet/StyleSheetTypes';
export type LayoutChangeEvent = {nativeEvent: {}};
export {default as View} from './Libraries/Components/View/View';
`;

function fakeReactNative() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'rn-surface-'));
  write(root, {'node_modules/react-native/index.js': FAKE_INDEX, 'node_modules/react-native/index.js.flow': FAKE_FLOW, 'node_modules/react-native/package.json': JSON.stringify({name: 'react-native', version: '0.88.0-fake'})});
  return root;
}

test('the surface: getters of module.exports (through the Flow cast), defineProperty additions, DEV-only removal traps with their message, the type-only names from index.js.flow, the version', () => {
  const root = fakeReactNative();
  const surface = gate.reactNativeSurface(path.join(root, 'node_modules/react-native/index.js'), {allowSmall: true});
  assert.throws(() => gate.reactNativeSurface(path.join(root, 'node_modules/react-native/index.js')), /read only 5 exports; the index.js shape changed/);
  assert.deepEqual([...surface.exported].sort(), ['ActivityIndicator', 'Platform', 'StyleSheet', 'Touchable', 'View']);
  assert.deepEqual([...surface.removed.entries()], [['InteractionManager', 'InteractionManager has been removed from react-native core. ']]);
  assert.deepEqual([...surface.types].sort(), ['LayoutChangeEvent', 'TextStyle', 'ViewStyle']);
  assert.equal(surface.version, '0.88.0-fake');
  fs.rmSync(root, {recursive: true, force: true});
});

test('value imports of a file: named value specifiers and require destructuring; type-only imports and specifiers, other modules, and aliases resolve to the imported name', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'rn-imports-'));
  write(root, {
    'a.tsx': "import React from 'react';\nimport {View, Platform as P, type ViewStyle} from 'react-native';\nimport type {TextStyle} from 'react-native';\nimport {Thing} from 'react-native-thing';\nconst {StyleSheet, Dimensions: D} = require('react-native');\nexport const x = [View, P, StyleSheet, D, Thing];\n",
    'b.ts': "import * as RN from 'react-native';\nimport ReactNative from 'react-native';\nconst All = require('react-native');\nexport const y = [RN, ReactNative, All];\n",
  });
  assert.deepEqual(gate.reactNativeValueImports(path.join(root, 'a.tsx')), [
    {name: 'View', line: 2},
    {name: 'Platform', line: 2},
    {name: 'StyleSheet', line: 5},
    {name: 'Dimensions', line: 5},
  ]);
  // Namespace and default imports are opaque (which names are read is invisible): reported as such.
  assert.deepEqual(gate.reactNativeValueImports(path.join(root, 'b.ts')), [
    {name: "* (import * as RN from 'react-native')", line: 1, opaque: true},
    {name: "default (import ReactNative from 'react-native')", line: 2, opaque: true},
    {name: "* (const All = require('react-native'))", line: 3, opaque: true},
  ]);
  const opaque = gate.findings([path.join(root, 'b.ts')], {exported: new Set(['View']), removed: new Map(), types: new Set(), version: 'x'}, root);
  assert.equal(opaque.length, 3);
  assert.match(opaque[0], /^b\.ts:1: \* \(import \* as RN from 'react-native'\) — a namespace or default import hides which names are read; import the names/);
  fs.rmSync(root, {recursive: true, force: true});
});

test('findings over a tree against a fake surface: a removed name names the removal, an unknown name the version; types imported as values and exported names pass; tests, lib/, native folders are not checked; the CLI fails with the list and passes clean', () => {
  const rn = fakeReactNative();
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'rn-gate-repo-'));
  const pkg = path.join(repo, 'packages', 'react-native');
  write(repo, {
    'packages/react-native/package.json': JSON.stringify({name: '@fixture/lib', version: '0.1.0'}),
    'packages/react-native/src/internal/settledFocus.ts': "import {InteractionManager} from 'react-native';\nexport const after = (fn: () => void) => InteractionManager.runAfterInteractions(fn);\n",
    'packages/react-native/src/Button/Button.tsx': "import {View, StyleSheet, ViewStyle} from 'react-native';\nexport const s: ViewStyle = StyleSheet.create({}); export const B = View;\n",
    'packages/react-native/src/Button/Button.test.tsx': "import {InteractionManager} from 'react-native';\nexport const t = InteractionManager;\n",
    'packages/react-native/platform/src/x.ts': "import {Dimensionz} from 'react-native';\nexport const d = Dimensionz;\n",
    'packages/react-native/lib/built.js': "import {InteractionManager} from 'react-native';\n",
    'packages/react-native/platform/ios/Thing.mm': 'import {InteractionManager} from "react-native";',
    'apps/demo/src/App.tsx': "import {Platform, type TextStyle} from 'react-native';\nexport const p = Platform;\n",
    'apps/demo/src/__tests__/App.test.tsx': "import {Nope} from 'react-native';\nexport const n = Nope;\n",
  });
  const surface = gate.reactNativeSurface(path.join(rn, 'node_modules/react-native/index.js'), {allowSmall: true});
  const roots = gate.checkedRoots(repo, pkg);
  assert.deepEqual(roots.map(root => path.relative(repo, root)), ['packages/react-native/src', 'packages/react-native/platform/src', 'apps/demo/src']);
  const files = roots.flatMap(root => gate.checkedFiles(root)).map(file => path.relative(repo, file)).sort();
  assert.deepEqual(files, ['apps/demo/src/App.tsx', 'packages/react-native/platform/src/x.ts', 'packages/react-native/src/Button/Button.tsx', 'packages/react-native/src/internal/settledFocus.ts']);
  const found = gate.findings(roots.flatMap(root => gate.checkedFiles(root)), surface, repo);
  assert.deepEqual(found, [
    "packages/react-native/platform/src/x.ts:1: Dimensionz — react-native 0.88.0-fake does not export it (a typo, a private module, or a name a newer or older version has)",
    "packages/react-native/src/internal/settledFocus.ts:1: InteractionManager — react-native 0.88.0-fake removed it (InteractionManager has been removed from react-native core. ); a release build has no such export and Jest's mock hides that",
  ]);
  // The CLI, pointed at the fake index: fails with the list; clean after the fix.
  const run = () => spawnSync(process.execPath, [SCRIPT, '--root', pkg, '--rn', path.join(rn, 'node_modules/react-native/index.js')], {encoding: 'utf8'});
  const red = run();
  assert.equal(red.status, 1);
  assert.ok(red.stderr.includes('check:rn-exports: 2 imports of a name react-native 0.88.0-fake does not export:'), 'check:rn-exports: 2 imports of a name react-native 0.88.0-fake does not export:');
  assert.ok(red.stderr.includes('settledFocus.ts:1: InteractionManager'), 'settledFocus.ts:1: InteractionManager');
  write(repo, {
    'packages/react-native/src/internal/settledFocus.ts': "export const after = (fn: () => void) => requestIdleCallback(fn);\n",
    'packages/react-native/platform/src/x.ts': "import {Platform} from 'react-native';\nexport const d = Platform;\n",
  });
  const green = run();
  assert.equal(green.status, 0);
  assert.ok(green.stdout.includes('check:rn-exports: PASS (4 files; react-native 0.88.0-fake exports 5 names, 1 removed)'), 'check:rn-exports: PASS (4 files; react-native 0.88.0-fake exports 5 names, 1 removed)');
  fs.rmSync(rn, {recursive: true, force: true});
  fs.rmSync(repo, {recursive: true, force: true});
});

const hasCommit = spawnSync('git', ['-C', REPO_ROOT, 'cat-file', '-e', 'd068e31bb^{commit}']).status === 0;
const hasReactNative = fs.existsSync(path.join(REPO_ROOT, 'packages/react-native/node_modules/react-native/index.js'));
test('proof against d068e31b with the installed react-native: its settledFocus.ts imports InteractionManager, which the pinned index.js only defines under __DEV__ as a throwing getter — a finding; the tree today has none', {skip: !(hasCommit && hasReactNative) && 'needs the repository history and the installed react-native'}, () => {
  const surface = gate.reactNativeSurface(gate.installedReactNativeIndex());
  assert.ok(surface.exported.size > 50);
  assert.equal(surface.exported.has('InteractionManager'), false);
  assert.match(surface.removed.get('InteractionManager'), /removed from react-native core/);
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'rn-proof-'));
  const file = path.join(root, 'settledFocus.ts');
  fs.writeFileSync(file, execFileSync('git', ['-C', REPO_ROOT, 'show', 'd068e31bb:packages/react-native/src/internal/settledFocus.ts'], {encoding: 'utf8'}));
  const found = gate.findings([file], surface, root);
  assert.equal(found.length, 1);
  assert.match(found[0], /^settledFocus\.ts:\d+: InteractionManager — react-native 0\.88\.\d+ removed it \(InteractionManager has been removed from react-native core/);
  fs.rmSync(root, {recursive: true, force: true});
  // The repository as it is: clean (the gate is part of check:source).
  const today = gate.findings(gate.checkedRoots(REPO_ROOT).flatMap(dir => gate.checkedFiles(dir)), surface, REPO_ROOT);
  assert.deepEqual(today, []);
});
