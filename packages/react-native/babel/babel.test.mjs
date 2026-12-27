// Copyright (c) Meta Platforms, Inc. and affiliates.

// The import rewrite (babel/index.js) and the consumer's config line (babel/config.js). Babel comes from the app's
// node_modules (the package has none of its own); the plugin is loaded the way a consumer loads it, through the
// package's `./babel` export. `node --test babel/babel.test.mjs` (in `check:release-graph`).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {docAppFolder} from '../scripts/docApp.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const PACKAGE = path.resolve(here, '..');
// The repository's example app (the folder the root `.doc-app` file names): the plugin resolves the installed package from
// a file inside it. A checkout of the package alone has none, and this suite skips.
const DOC_APP = docAppFolder();
const APP = path.resolve(PACKAGE, '../..', DOC_APP ?? '.');
const appRequire = createRequire(path.join(DOC_APP ? APP : PACKAGE, 'package.json'));
const babel = appRequire('@babel/core');
const plugin = appRequire('@astryxdesign/react-native/babel');
const config = appRequire('@astryxdesign/react-native/babel/config');
const map = JSON.parse(fs.readFileSync(path.join(PACKAGE, 'babel/import-map.json'), 'utf8'));

function rewrite(source, options = {}, filename = path.join(APP, 'App.tsx')) {
  return babel.transformSync(source, {filename, babelrc: false, configFile: false, plugins: [[plugin, options]], parserOpts: {plugins: ['typescript', 'jsx']}, code: true}).code;
}
const lines = code => code.split('\n').filter(line => /^(import|export) /.test(line));
/** The rewrite's specifier from a file for a module of a package at `packageDir` (relative, posix). */
const relativeTo = (filename, packageDir, module) => {
  const rel = path.relative(path.dirname(filename), path.join(packageDir, module)).split(path.sep).join('/');
  return rel.startsWith('.') ? rel : `./${rel}`;
};
const pkg = fs.realpathSync(PACKAGE);
/**
 * The package as a file at the app root reaches it, whatever the install layout: the first of Node's own `node_modules`
 * lookup folders from there (the app's, then each folder above it) that holds the package, as the app sees it (a
 * workspace or `file:` symlink kept); with none (a workspace that resolves the package by its own name), the package the
 * plugin ships in.
 */
const INSTALLED = (() => {
  const from = path.join(APP, 'App.tsx');
  for (const dir of createRequire(from).resolve.paths('@astryxdesign/react-native') ?? []) {
    const above = path.relative(path.dirname(dir), APP);
    if (path.basename(dir) !== 'node_modules' || above.startsWith('..') || path.isAbsolute(above)) continue;
    const candidate = path.join(dir, '@astryxdesign', 'react-native');
    if (fs.existsSync(path.join(candidate, 'package.json'))) return candidate;
  }
  return pkg;
})();
/** The rewrite's specifier from `App.tsx` at the app root: into the installed package, relative to the file. */
const installed = module => relativeTo(path.join(APP, 'App.tsx'), INSTALLED, module);

test('the map names every value the root barrel exports, as a package-relative module path that exists', () => {
  assert.equal(map.format, 'astryx-import-map/1');
  const names = Object.keys(map.modules);
  assert.ok(names.length > 500, `${names.length} names`);
  for (const name of ['Button', 'AstryxAppRoot', 'neutralTheme', 'Text', 'useAstryx', 'AstryxPerformance', 'SafeAreaProvider', 'AstryxPlatform']) assert.ok(map.modules[name], name);
  assert.ok(map.measured.oneButton.rootBytes > map.measured.oneButton.rewrittenBytes, 'the map carries the measured one-button cost for doctor');
  for (const [name, module] of Object.entries(map.modules)) {
    const [file] = module.split('#');
    assert.match(file, /^(src|platform\/src)\//, `${name}: ${module}`);
    assert.doesNotMatch(file, /(^|\/)(testing|test|__tests__|__mocks__|__fixtures__)\/|\.(test|spec)$/, `${name}: ${module} is test-only`);
    const base = path.join(PACKAGE, file);
    const exists = ['.ts', '.tsx', '.ios.ts', '.ios.tsx', '.android.ts', '.android.tsx', '/index.ts', '/index.tsx', '.json'].some(suffix => fs.existsSync(base + suffix));
    assert.ok(exists, `${name}: ${module} does not resolve to a module`);
  }
});

test('named imports from the root are rewritten to the declaring modules, grouped per module, as paths into the installed package relative to the file', () => {
  const code = rewrite(`import {AstryxAppRoot, Button, BUTTON_CONTRACT, neutralTheme} from '@astryxdesign/react-native';\nconsole.log(AstryxAppRoot, Button, BUTTON_CONTRACT, neutralTheme);`);
  assert.deepEqual(lines(code), [
    `import { AstryxAppRoot } from "${installed('src/platform/AppRoot')}";`,
    `import { Button } from "${installed('src/Button/Button')}";`,
    `import { BUTTON_CONTRACT } from "${installed('src/Button/Button.contract')}";`,
    `import { neutralTheme } from "${installed('src/theme/generated/neutralTheme')}";`,
  ]);
});

test('aliases, type specifiers, type imports, namespace imports, other subpaths and other packages are left as they are', () => {
  const code = rewrite([
    "import {Button as B, type ButtonProps} from '@astryxdesign/react-native';",
    "import type {Theme} from '@astryxdesign/react-native';",
    "import * as Astryx from '@astryxdesign/react-native';",
    "import {createStack} from '@astryxdesign/react-native/navigation';",
    "import {View} from 'react-native';",
    'console.log(B, Astryx, createStack, View);',
    'const p: ButtonProps = {label: "x"}; const t: Theme = null as never; console.log(p, t);',
  ].join('\n'));
  assert.deepEqual(lines(code), [
    `import { Button as B } from "${installed('src/Button/Button')}";`,
    'import { type ButtonProps } from "@astryxdesign/react-native";',
    "import type { Theme } from '@astryxdesign/react-native';",
    "import * as Astryx from '@astryxdesign/react-native';",
    "import { createStack } from '@astryxdesign/react-native/navigation';",
    "import { View } from 'react-native';",
  ]);
});

test('a name the map does not know stays on the root import (strict: the build fails naming it)', () => {
  const source = "import {Button, NotAnExport} from '@astryxdesign/react-native';\nconsole.log(Button, NotAnExport);";
  assert.deepEqual(lines(rewrite(source)), [`import { Button } from "${installed('src/Button/Button')}";`, 'import { NotAnExport } from "@astryxdesign/react-native";']);
  assert.throws(() => rewrite(source, {strict: true}), /"NotAnExport" is not in the import map/);
});

test('strict: a mixed import with a type specifier does not throw (the type stays on the root); export * from the root is left alone', () => {
  const code = rewrite("import {type ButtonProps, Button} from '@astryxdesign/react-native';\nconst p: ButtonProps = {label: 'x'};\nconsole.log(Button, p);", {strict: true});
  assert.deepEqual(lines(code), [`import { Button } from "${installed('src/Button/Button')}";`, 'import { type ButtonProps } from "@astryxdesign/react-native";']);
  const all = rewrite("export * from '@astryxdesign/react-native';", {strict: true});
  assert.deepEqual(lines(all), ["export * from '@astryxdesign/react-native';"]);
});

test('a name the root exports under another name imports the declaring name, aliased to the consumer\'s', () => {
  const code = rewrite("import {SystemMenuView, ContextMenuItem as Item} from '@astryxdesign/react-native';\nconsole.log(SystemMenuView, Item);");
  assert.deepEqual(lines(code), [
    `import { NativeSystemMenu as SystemMenuView } from "${installed('platform/src/menu/NativeSystemMenu')}";`,
    `import { DropdownMenuItem as Item } from "${installed('src/DropdownMenu/DropdownMenuItem')}";`,
  ]);
  const exported = rewrite("export {SystemMenuView} from '@astryxdesign/react-native';");
  assert.deepEqual(lines(exported), [`export { NativeSystemMenu as SystemMenuView } from "${installed('platform/src/menu/NativeSystemMenu')}";`]);
});

test('re-exports from the root are rewritten the same way; a rewritten file is left alone on a second pass', () => {
  const once = rewrite("export {Text, Button as PrimaryButton} from '@astryxdesign/react-native';");
  assert.deepEqual(lines(once), [`export { Text } from "${installed('src/Text/Text')}";`, `export { Button as PrimaryButton } from "${installed('src/Button/Button')}";`]);
  assert.equal(rewrite(once), once);
});

test('options: another root name, a map object, a package directory of the caller\'s own', () => {
  const code = rewrite("import {Button} from 'my-astryx';\nconsole.log(Button);", {root: 'my-astryx', map: {format: 'astryx-import-map/1', modules: {Button: 'dist/Button'}}, packageDir: '/opt/astryx'});
  assert.deepEqual(lines(code), [`import { Button } from "${relativeTo(path.join(APP, 'App.tsx'), '/opt/astryx', 'dist/Button')}";`]);
  assert.throws(() => rewrite('', {map: {format: 'other'}}), /astryx-import-map\/1/);
  assert.throws(() => rewrite('', {target: 'dist'}), /target must be/);
});

test('a packed install (exports resolve to lib/) is rewritten to lib/<module>, the files the root and the subpaths load — never a second copy from src/', () => {
  const packed = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-babel-packed-'));
  try {
    fs.writeFileSync(path.join(packed, 'package.json'), JSON.stringify({name: '@astryxdesign/react-native', exports: {'.': {types: './lib/src/index.d.ts', '@astryxdesign/source': './src/index.ts', default: './lib/src/index.js'}, './navigation': {default: './lib/src/navigation/index.js'}}}));
    const source = "import {Button, SafeAreaProvider} from '@astryxdesign/react-native';\nconsole.log(Button, SafeAreaProvider);";
    // A consumer app with the packed package installed: the walk from the file finds it, the specifier stays in the project.
    const consumer = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-babel-consumer-'));
    const consumerPkg = path.join(consumer, 'node_modules/@astryxdesign/react-native');
    fs.mkdirSync(consumerPkg, {recursive: true});
    const packedManifest = {name: '@astryxdesign/react-native', exports: {'.': {types: './lib/src/index.d.ts', '@astryxdesign/source': './src/index.ts', default: './lib/src/index.js'}, './navigation': {default: './lib/src/navigation/index.js'}}};
    fs.writeFileSync(path.join(consumerPkg, 'package.json'), JSON.stringify(packedManifest));
    assert.deepEqual(lines(rewrite(source, {}, path.join(consumer, 'src/App.tsx'))), [
      'import { Button } from "../node_modules/@astryxdesign/react-native/lib/src/Button/Button";',
      'import { SafeAreaProvider } from "../node_modules/@astryxdesign/react-native/lib/platform/src/safeArea/SafeAreaProvider";',
    ]);
    fs.rmSync(consumer, {recursive: true, force: true});
    // packageDir named: the same, relative to the file.
    fs.writeFileSync(path.join(packed, 'package.json'), JSON.stringify(packedManifest));
    const from = path.join(APP, 'App.tsx');
    assert.deepEqual(lines(rewrite(source, {packageDir: packed})), [
      `import { Button } from "${relativeTo(from, packed, 'lib/src/Button/Button')}";`,
      `import { SafeAreaProvider } from "${relativeTo(from, packed, 'lib/platform/src/safeArea/SafeAreaProvider')}";`,
    ]);
    // The repository's layout (source-only exports) and an explicit target.
    fs.writeFileSync(path.join(packed, 'package.json'), JSON.stringify({name: '@astryxdesign/react-native', exports: {'.': {types: './src/index.ts', 'react-native': './src/index.ts', default: './src/index.ts'}}}));
    assert.deepEqual(lines(rewrite(source, {packageDir: packed})), [`import { Button } from "${relativeTo(from, packed, 'src/Button/Button')}";`, `import { SafeAreaProvider } from "${relativeTo(from, packed, 'platform/src/safeArea/SafeAreaProvider')}";`]);
    assert.deepEqual(lines(rewrite(source, {packageDir: packed, target: 'lib'})), [`import { Button } from "${relativeTo(from, packed, 'lib/src/Button/Button')}";`, `import { SafeAreaProvider } from "${relativeTo(from, packed, 'lib/platform/src/safeArea/SafeAreaProvider')}";`]);
    // No manifest at all: the sources.
    fs.unlinkSync(path.join(packed, 'package.json'));
    assert.deepEqual(lines(rewrite("import {Button} from '@astryxdesign/react-native';\nconsole.log(Button);", {packageDir: packed})), [`import { Button } from "${relativeTo(from, packed, 'src/Button/Button')}";`]);
  } finally {
    fs.rmSync(packed, {recursive: true, force: true});
  }
});

test('a file with no node_modules/@astryxdesign/react-native above it targets the package the plugin ships in; a file deeper in the project climbs to it; the output never carries the project\'s absolute location', () => {
  const nowhere = rewrite("import {Button} from '@astryxdesign/react-native';\nconsole.log(Button);", {}, '/nowhere/App.tsx');
  assert.deepEqual(lines(nowhere), [`import { Button } from "${relativeTo('/nowhere/App.tsx', pkg, 'src/Button/Button')}";`]);
  const deepFile = path.join(APP, 'src/screens/Home.tsx');
  const deep = rewrite("import {Button} from '@astryxdesign/react-native';\nconsole.log(Button);", {}, deepFile);
  assert.deepEqual(lines(deep), [`import { Button } from "${relativeTo(deepFile, INSTALLED, 'src/Button/Button')}";`]);
  assert.ok(!deep.includes(APP), 'no absolute path in the output');
  // Babel without a filename: nothing to be relative to, so the absolute path of the plugin\'s own package.
  const bare = babel.transformSync("import {Button} from '@astryxdesign/react-native';\nconsole.log(Button);", {babelrc: false, configFile: false, plugins: [[plugin, {}]], parserOpts: {plugins: ['typescript', 'jsx']}, code: true}).code;
  assert.deepEqual(lines(bare), [`import { Button } from "${path.join(pkg, 'src/Button/Button')}";`]);
});

test("the consumer's config line: detected, added to an existing plugins list or after the opening brace, left alone when present", () => {
  const template = "module.exports = {\n  presets: ['module:@react-native/babel-preset'],\n};\n";
  assert.equal(config.hasImportRewrite(template), false);
  const added = config.withImportRewrite(template);
  assert.equal(added, "module.exports = {\n  plugins: ['@astryxdesign/react-native/babel'],\n  presets: ['module:@react-native/babel-preset'],\n};\n");
  assert.equal(config.hasImportRewrite(added), true);
  assert.equal(config.withImportRewrite(added), added);
  assert.equal(config.withImportRewrite("module.exports = {presets: ['p'], plugins: ['other']};"), "module.exports = {presets: ['p'], plugins: ['@astryxdesign/react-native/babel', 'other']};");
  assert.equal(config.withImportRewrite("module.exports = {plugins: []};"), "module.exports = {plugins: ['@astryxdesign/react-native/babel']};");
  assert.equal(config.withImportRewrite('module.exports = api => ({presets: []});'), null);
  const cost = config.importRewriteCost();
  assert.ok(cost && cost.withoutBytes > cost.withBytes, 'the shipped map carries both measurements');
  assert.deepEqual(config.importRewriteCost('/nowhere/import-map.json', '/nowhere/bundle-budgets.json'), null);
  assert.deepEqual(config.importRewriteCost('/nowhere/import-map.json'), cost, 'the repository budgets file is the fallback');
  assert.match(config.importRewriteNotice(cost), /does not load @astryxdesign\/react-native\/babel.*instead of/);
});
