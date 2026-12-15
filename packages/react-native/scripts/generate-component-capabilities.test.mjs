// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component → capability map (scripts/generate-component-capabilities.mjs): the committed file is what the
// generator writes, the components whose native half lives in a capability are found from the sources and contracts,
// and the derivation's rules hold on a small package tree. Run: node --test scripts/generate-component-capabilities.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {test} from 'node:test';

import {OUTPUT, PACKAGE_ROOT, generate, nameEntries, parseModule, render} from './generate-component-capabilities.mjs';

const map = generate();

test('the committed map is what the generator writes', () => {
  assert.equal(fs.readFileSync(OUTPUT, 'utf8'), render(map));
});

test('the dragging components, swipe rows and native-presentation controls need controls', () => {
  const names = ['BottomSheet', 'Toast', 'Item', 'Slider', 'SegmentedControl', 'Switch', 'Button', 'TextInput', 'DateInput', 'TimeInput', 'DateTimeInput'];
  for (const name of names) {
    assert.deepEqual(map.names[name]?.capabilities, ['controls'], name);
    assert.equal(map.names[name].entry, '.');
  }
  // The chain ends at the module that reads the capability or imports one of its specs.
  assert.match(map.names.BottomSheet.via.controls.at(-1), /platform\/gestures\/native\.ts$/);
});

test('every capability-named entry needs its capability; the router names need navigation', () => {
  for (const name of ['camera', 'controls', 'media', 'microphone', 'pdf', 'photos', 'web']) assert.equal(map.entries[`./${name}`], name);
  assert.equal(map.entries['./preview'], undefined, 'the doc app host is not an app capability');
  // The package that exports ./unstable/navigation (the open package) exports the stack navigator from there.
  const exportsMap = JSON.parse(fs.readFileSync(path.join(PACKAGE_ROOT, 'package.json'), 'utf8')).exports;
  const stackEntry = './unstable/navigation' in exportsMap ? './unstable/navigation' : './navigation';
  assert.deepEqual(map.names.createStack, {...map.names.createStack, entry: stackEntry, capabilities: ['navigation']});
  assert.equal(map.names.createStack.renderModes, undefined, 'a stack needs its host in every render mode');
  assert.deepEqual(map.names.createTabs.renderModes, ['system']);
  assert.deepEqual(map.names.WebView.capabilities, ['web']);
});

test('a component that uses a capability only when linked records it under enhancedBy, never under capabilities', () => {
  assert.deepEqual(map.names.FileInput?.capabilities, []);
  assert.deepEqual(map.names.FileInput?.enhancedBy, ['photos']);
  assert.equal(map.names.FileInput.via.photos.at(-1), 'src/FileInput/FileInput.tsx');
  assert.deepEqual([...parseModule("const p = optionalCapability('photos');").enhances], ['photos']);
  assert.deepEqual([...parseModule("const p = optionalCapability('photos');").capabilities], []);
});

test('plain components and constants need nothing', () => {
  for (const name of ['Text', 'Avatar', 'Theme', 'List', 'AppHeader', 'VideoView', 'Pressable', 'AstryxProvider', 'DRAG_SNAP_FREE']) assert.equal(map.names[name], undefined, name);
  for (const capability of map.capabilities) assert.ok(map.native[capability].length > 0, `${capability} has native views or modules in the contracts`);
  assert.ok(map.native.controls.includes('AstryxDragSnap'));
});

test('parseModule: value imports, re-exports and capability reads; type-only imports do not count', () => {
  const parsed = parseModule(`
    import type {A} from './types';
    import {b, type C} from './b';
    export {d as e} from './d';
    export * from './star';
    // AstryxPlatform.capability('camera') in a comment
    const x = AstryxPlatform.capability('controls');
    const lazy = require('./lazy');
  `);
  assert.deepEqual(parsed.deps.sort(), ['./b', './d', './lazy', './star']);
  assert.deepEqual([...parsed.capabilities], ['controls']);
  assert.deepEqual(parsed.reexports, [{exported: 'e', imported: 'd', specifier: './d'}]);
  assert.deepEqual(parsed.stars, ['./star']);
  assert.equal(parsed.isLoader, false);
  assert.equal(parseModule('const p = {\n  capability(name) { return null; },\n};').isLoader, true);
});

test('a small package: reads, spec imports, the loader stop and the component boundary', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-capmap-'));
  const write = (file, text) => {
    fs.mkdirSync(path.dirname(path.join(root, file)), {recursive: true});
    fs.writeFileSync(path.join(root, file), text);
  };
  write('package.json', JSON.stringify({version: '0.0.0', exports: {'.': './src/index.ts', './navigation': './src/navigation/index.ts', './controls': './platform/src/controls/index.ts', './camera': './platform/src/camera/index.ts'}}));
  write('platform/declarations/index.json', JSON.stringify({core: 'core', capabilities: ['camera', 'controls', 'navigation', 'preview']}));
  write('contracts.json', JSON.stringify({contracts: {
    'view:AstryxDragSnap': {name: 'AstryxDragSnap', capability: 'controls', spec: 'platform/src/specs/controls/AstryxDragSnapNativeComponent.ts'},
    'view:AstryxStackHost': {name: 'AstryxStackHost', capability: 'navigation', spec: 'platform/src/specs/navigation/AstryxStackHostNativeComponent.ts'},
    'view:AstryxCameraView': {name: 'AstryxCameraView', capability: 'camera', spec: 'platform/src/specs/camera/AstryxCameraViewNativeComponent.ts'},
    'view:AstryxGlassView': {name: 'AstryxGlassView', capability: 'core', spec: 'platform/src/specs/AstryxGlassViewNativeComponent.ts'},
  }}));
  for (const spec of ['controls/AstryxDragSnap', 'navigation/AstryxStackHost', 'camera/AstryxCameraView', 'AstryxGlassView']) write(`platform/src/specs/${spec}NativeComponent.ts`, 'export default null;\n');
  write('platform/src/controls/index.ts', "export const controls = 1;\n");
  write('platform/src/camera/index.ts', "export const camera = 1;\n");
  write('platform/src/camera/names.ts', "export const CAMERA_NAMES = ['x'];\n");
  write('platform/src/platform.ts', "import '../src/controls';\nimport './camera';\nexport const AstryxPlatform = {\n  capability(name) { return null; },\n};\n");
  write('src/platform/drag.ts', "import {AstryxPlatform} from '../../platform/src/platform';\nexport const drag = () => AstryxPlatform.capability('controls');\n");
  write('src/Sheet/Sheet.tsx', "import {drag} from '../platform/drag';\nexport function Sheet() { return drag(); }\n");
  write('src/Sheet/index.ts', "export * from './Sheet';\n");
  write('src/Card/Card.tsx', "import {Sheet} from '../Sheet/Sheet';\nimport {AstryxPlatform} from '../../platform/src/platform';\nimport {CAMERA_NAMES} from '../../platform/src/camera/names';\nimport Glass from '../../platform/src/specs/AstryxGlassViewNativeComponent';\nimport type {X} from '../../platform/src/specs/camera/AstryxCameraViewNativeComponent';\nexport function Card() { return [Sheet, AstryxPlatform, CAMERA_NAMES, Glass]; }\n");
  write('src/Card/index.ts', "export {Card} from './Card';\n");
  write('src/index.ts', "export * from './Sheet';\nexport {Card} from './Card';\nexport const SHEET_SLOP = 1;\n");
  write('src/navigation/stack.ts', "import Host from '../../platform/src/specs/navigation/AstryxStackHostNativeComponent';\nexport function createStack() { return Host; }\n");
  write('src/navigation/tabs.ts', "import Host from '../../platform/src/specs/navigation/AstryxStackHostNativeComponent';\nexport function createTabs({render}) { return render === 'system' ? Host : null; }\n");
  write('src/navigation/index.ts', "export {createStack} from './stack';\nexport {createTabs} from './tabs';\n");
  const small = generate(root);
  assert.deepEqual(small.capabilities, ['camera', 'controls', 'navigation']);
  assert.deepEqual(small.entries, {'./camera': 'camera', './controls': 'controls'});
  assert.deepEqual(Object.keys(small.names), ['createStack', 'createTabs', 'Sheet']);
  assert.deepEqual(small.names.Sheet.via.controls, ['src/Sheet/Sheet.tsx', 'src/platform/drag.ts']);
  // Card renders Sheet (another component: checked when the app imports it), imports the loader (stopped), a
  // capability's plain names, a core spec and a type from a camera spec: it needs nothing.
  assert.equal(small.names.Card, undefined);
  assert.deepEqual(small.names.createStack.capabilities, ['navigation']);
  assert.deepEqual(small.names.createTabs.renderModes, ['system']);
  fs.rmSync(root, {recursive: true, force: true});
});

test("the mapped entries: the root, ./navigation and each ./unstable/* entry the package exports (the open package's ./unstable/navigation)", () => {
  assert.deepEqual(nameEntries({'.': './src/index.ts', './navigation': './src/navigation/index.ts', './theme': './src/theme/index.ts'}), ['.', './navigation']);
  assert.deepEqual(nameEntries({'.': './src/index.ts', './unstable/navigation': './lab/navigation/index.ts', './unstable/*': './lab/*.ts'}), ['.', './navigation', './unstable/navigation']);
});
