// Copyright (c) Meta Platforms, Inc. and affiliates.

// The showcase-template generator's rules (scripts/generate-create-templates.mjs): extraction by name, the registry
// record dropped, `./platform` / `./internal` imports pointed at the root (or refused), denied comments dropped, and the
// written-file scan.
import assert from 'node:assert/strict';
import test from 'node:test';

import fs from 'node:fs';
import {bracedBodies, dropDeniedComments, dropRegistryEntry, extractDeclaration, generateTemplate, rewriteEntries, scanFile, SHOWCASE, SPECS} from './generate-create-templates.mjs';

test('extractDeclaration takes a one-line type, or a function to its closing brace, with the doc comment above it', () => {
  const text = "import x from 'y';\n\n/** A tone. */\nexport type Tone = 'a' | 'b';\n\n/** Colours. */\nexport function colours(t: Tone): string {\n  if (t) {\n    return 'a';\n  }\n  return 'b';\n}\n\nexport const other = 1;\n";
  assert.equal(extractDeclaration(text, 'Tone', 'f'), "/** A tone. */\nexport type Tone = 'a' | 'b';");
  assert.equal(extractDeclaration(text, 'colours', 'f'), "/** Colours. */\nexport function colours(t: Tone): string {\n  if (t) {\n    return 'a';\n  }\n  return 'b';\n}");
  assert.throws(() => extractDeclaration(text, 'missing', 'f'), /no top-level `export … missing`/);
});

test('dropRegistryEntry removes the ShowcaseApp import and the entry record, and refuses a file without them', () => {
  const text = "import React from 'react';\nimport type {ShowcaseApp} from '../../registry';\n\nexport function App() {}\n\nexport const entry: ShowcaseApp = {\n  id: 'x',\n  gaps: [\n    'a',\n  ],\n};\n";
  assert.equal(dropRegistryEntry(text, 'f'), "import React from 'react';\n\nexport function App() {}\n");
  assert.throws(() => dropRegistryEntry("export const a = 1;\n", 'f'), /no `import type \{ShowcaseApp\}/);
  const local = "import type {ShowcaseApp} from '../../registry';\nfunction MapsApp() {}\n\nexport const entry: ShowcaseApp = {\n  id: 'maps',\n  Component: MapsApp,\n};\n";
  assert.equal(dropRegistryEntry(local, 'f'), 'export function MapsApp() {}\n', 'a module-local Component is exported');
});

test('rewriteEntries: ./internal and ./platform imports go to the root when it exports every name, and fail otherwise', () => {
  const root = new Set(['SurroundingText', 'MIN_TOUCH_TARGET', 'GestureDirection', 'useMotion']);
  const text = "import {SurroundingText} from '@astryxdesign/react-native/internal';\nimport {MIN_TOUCH_TARGET, useMotion} from '@astryxdesign/react-native/platform';\nimport type {GestureDirection} from '@astryxdesign/react-native/platform';\n";
  assert.equal(
    rewriteEntries(text, 'f', root),
    "import {SurroundingText} from '@astryxdesign/react-native';\nimport {MIN_TOUCH_TARGET, useMotion} from '@astryxdesign/react-native';\nimport type {GestureDirection} from '@astryxdesign/react-native';\n",
  );
  assert.throws(() => rewriteEntries("import {useDragOwnerX} from '@astryxdesign/react-native/platform';\n", 'f', root), /useDragOwnerX from '@astryxdesign\/react-native\/platform' is not a root export/);
  assert.throws(() => rewriteEntries("import {x} from '@astryxdesign/react-native/host';\n", 'f', root), /'@astryxdesign\/react-native\/host' is not a public entry/);
  assert.equal(rewriteEntries("import {createStack} from '@astryxdesign/react-native/navigation';\n", 'f', root), "import {createStack} from '@astryxdesign/react-native/navigation';\n");
});

test('dropDeniedComments drops only the comments that name the source tree or its process, never code or strings', () => {
  // An app build number, joined from parts so that this file carries none.
  const build = ['build', '13'].join(' ');
  const text = `/** Kept. */\nexport const a = 1;\n/**\n * Listed in docs/showcase/gaps/x.md.\n */\nexport const b = 'docs/showcase'; // fixed in ${build}\nconst c = 2; // kept\n`;
  assert.equal(dropDeniedComments(text, 'x.ts'), "/** Kept. */\nexport const a = 1;\nexport const b = 'docs/showcase';\nconst c = 2; // kept\n");
  const jsx = `export const A = () => (\n  <View>\n    {/* fixed in ${build} */}\n    {/* kept */}\n    <Text>x</Text>\n  </View>\n);\n`;
  assert.equal(dropDeniedComments(jsx, 'x.tsx'), "export const A = () => (\n  <View>\n    {/* kept */}\n    <Text>x</Text>\n  </View>\n);\n");
});

test('bracedBodies wraps single-statement if, else and loop bodies in braces and keeps else-if and blocks', () => {
  const text = 'function f(a: number[]) {\n  if (a.length) return 1;\n  else if (a[0]) return 2;\n  else return 3;\n  for (const x of a) if (x) g(x);\n  while (a.pop()) g(0);\n  do g(1); while (false);\n  if (a) {\n    g(2);\n  }\n}\n';
  assert.equal(
    bracedBodies(text, 'x.ts'),
    'function f(a: number[]) {\n  if (a.length) {return 1;}\n  else if (a[0]) {return 2;}\n  else {return 3;}\n  for (const x of a) {if (x) {g(x);}}\n  while (a.pop()) {g(0);}\n  do {g(1);} while (false);\n  if (a) {\n    g(2);\n  }\n}\n',
  );
  const jsx = 'export const A = ({on}: {on: boolean}) => {\n  if (!on) return null;\n  return <View />;\n};\n';
  assert.equal(bracedBodies(jsx, 'x.tsx'), 'export const A = ({on}: {on: boolean}) => {\n  if (!on) {return null;}\n  return <View />;\n};\n');
});

test('scanFile refuses imports outside the app and the public entries, denied names and placeholders', () => {
  const written = new Set(['src/a.ts', 'src/b/index.ts']);
  assert.deepEqual(scanFile('src/a.ts', "import {b} from './b';\nimport React from 'react';\n", written), []);
  const problems = scanFile('src/a.ts', "import {c} from '../c';\nimport x from 'lodash';\nimport {y} from '@astryxdesign/react-native/internal';\n// see docs/showcase\nconst s = '{{name}}';\n", written);
  assert.equal(problems.length, 5, problems.join('\n'));
});

test('every spec generates (its sources exist, its imports are public, nothing denied is left)', {skip: !fs.existsSync(SHOWCASE) && 'no example app showcase in this checkout'}, () => {
  for (const name of Object.keys(SPECS)) {
    const files = generateTemplate(name);
    assert.ok(files.has('App.tsx') && files.has('README.md'), `${name}: App.tsx and README.md`);
    assert.ok([...files.keys()].some(file => file.startsWith(`src/showcase/apps/${SPECS[name].app}/`)), `${name}: the showcase app`);
  }
});
