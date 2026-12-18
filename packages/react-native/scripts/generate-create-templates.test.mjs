// Copyright (c) Meta Platforms, Inc. and affiliates.

// The showcase-template generator's rules (scripts/generate-create-templates.mjs): extraction by name, the registry
// record dropped, `./platform` / `./internal` imports pointed at the root (or refused), denied comments dropped, and the
// written-file scan.
import assert from 'node:assert/strict';
import test from 'node:test';

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';
import {
  APP_SRC,
  bracedBodies,
  dropDeniedComments,
  dropRegistryEntry,
  extractDeclaration,
  generateTemplate,
  INPUTS,
  internalApi,
  internalUses,
  PACKAGE_ROOT,
  rewriteEntries,
  scanFile,
  SHARED_STAND_INS,
  SHOWCASE,
  SPECS,
  TEMPLATES_DIR,
} from './generate-create-templates.mjs';

const ts = createRequire(path.join(PACKAGE_ROOT, 'package.json'))('typescript');

test('extractDeclaration takes a one-line type, or a function to its closing brace, with the doc comment above it', () => {
  const text = "import x from 'y';\n\n/** A tone. */\nexport type Tone = 'a' | 'b';\n\n/** Colours. */\nexport function colours(t: Tone): string {\n  if (t) {\n    return 'a';\n  }\n  return 'b';\n}\n\nexport const other = 1;\n";
  assert.equal(extractDeclaration(text, 'Tone', 'f'), "/** A tone. */\nexport type Tone = 'a' | 'b';");
  assert.equal(extractDeclaration(text, 'colours', 'f'), "/** Colours. */\nexport function colours(t: Tone): string {\n  if (t) {\n    return 'a';\n  }\n  return 'b';\n}");
  assert.equal(extractDeclaration(text, 'other', 'f'), 'export const other = 1;', 'a one-line const is that line');
  assert.throws(() => extractDeclaration(text, 'missing', 'f'), /no top-level `export … missing`/);
});

test("the maps template takes only the host control's frame from showcase/hostControl.ts, none of the scroll-room helpers", {skip: !fs.existsSync(SHOWCASE) && 'no example app showcase in this checkout'}, () => {
  const text = generateTemplate('maps').get('src/showcase/hostControl.ts');
  for (const name of ['HostControlFrame', 'HostControl', 'HostControlContext', 'useHostControl']) assert.match(text, new RegExp(`^export (?:interface|const|function) ${name}\\b`, 'm'));
  for (const name of ['hostControlBottomClearance', 'useHostControlBottomClearance', 'usePlainScrollContentStyle', 'withHostClearance', 'withBottomInset', 'bottomPadding', 'HOST_CONTROL_END_BAND']) assert.doesNotMatch(text, new RegExp(`\\b${name}\\b`));
  // The templates whose screens pad for the control keep the whole module.
  for (const name of ['calendar', 'video']) assert.match(generateTemplate(name).get('src/showcase/hostControl.ts'), /export function withHostClearance\b/);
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

test('internalApi reads the @internal JSDoc tags of a library tree: tagged exports, the members of a tagged type, tagged members', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'internal-api-'));
  try {
    fs.mkdirSync(path.join(dir, 'src', 'a'), {recursive: true});
    fs.writeFileSync(
      path.join(dir, 'src', 'a', 'options.ts'),
      [
        '/** Public. */',
        'export type Options = {',
        '  title?: string;',
        '  /** @internal The router reads it. */',
        '  rowTitle?: boolean;',
        '};',
        '/**',
        ' * @internal The composed header\'s own.',
        ' */',
        'export type HeaderOwn = {bigTitle?: boolean; menu?: string} & {items?: string[]};',
        '/** @internal Test seam. */',
        'export function resetForTesting(): void {}',
        '/** Not tagged: @internals of the router are elsewhere. */',
        'export function publicOne(): void {}',
        '/** @internal */',
        'function notExported(): void {}',
        'export const VALUE = 1;',
        '',
      ].join('\n'),
    );
    fs.writeFileSync(path.join(dir, 'src', 'a', 'options.test.ts'), '/** @internal */\nexport const testOnly = 1;\n');
    const api = internalApi([{label: 'fixture', dir}]);
    assert.deepEqual([...api.names.keys()].sort(), ['HeaderOwn', 'resetForTesting']);
    assert.deepEqual([...api.members.keys()].sort(), ['bigTitle', 'items', 'menu', 'rowTitle']);
    assert.match(api.members.get('bigTitle'), /fixture src\/a\/options\.ts \(HeaderOwn\)/);
  } finally {
    fs.rmSync(dir, {recursive: true, force: true});
  }
});

test('internalUses flags an @internal import, namespace read, JSX prop or option key in a template file and passes the public API', () => {
  const api = {names: new Map([['resetForTesting', 'lib']]), members: new Map([['bigTitle', 'lib (HeaderOwn)']])};
  const bad = [
    "import {resetForTesting, Button} from '@astryxdesign/react-native';",
    "export {resetForTesting as reset} from '@astryxdesign/react-native/navigation';",
    'type Mine = {bigTitle?: boolean};',
    'const options = {bigTitle: true, title: "x"};',
    'const read = options.bigTitle;',
    "const indexed = options['bigTitle'];",
    'const {bigTitle} = options;',
    'const bigTitle2 = {bigTitle};',
    '',
  ].join('\n');
  const problems = internalUses('src/a.ts', bad, api);
  assert.equal(problems.length, 8, problems.join('\n'));
  assert.match(problems[0], /^src\/a\.ts:1: '@astryxdesign\/react-native' export resetForTesting is @internal \(lib\)/);
  assert.match(problems[2], /^src\/a\.ts:3: option bigTitle is @internal \(lib \(HeaderOwn\)\)/);
  // Through a namespace import of the package (a read, a string index, a destructured key, a type), and as a JSX prop.
  const badTsx = [
    "import * as rootEntry from '@astryxdesign/react-native';",
    "import * as nav from '@astryxdesign/react-native/navigation';",
    'rootEntry.resetForTesting();',
    "const reset = nav['resetForTesting'];",
    'const screen = <Screen bigTitle title="x" />;',
    'const fine = rootEntry.Button;',
    'const {resetForTesting: reset2, Button} = rootEntry;',
    'type Reset = typeof rootEntry.resetForTesting;',
    'type Own = nav.resetForTesting;',
    '',
  ].join('\n');
  const tsxProblems = internalUses('src/c.tsx', badTsx, api);
  assert.equal(tsxProblems.length, 6, tsxProblems.join('\n'));
  assert.match(tsxProblems[0], /^src\/c\.tsx:3: '@astryxdesign\/react-native' export resetForTesting is @internal \(lib\)/);
  assert.match(tsxProblems[1], /^src\/c\.tsx:4: '@astryxdesign\/react-native\/navigation' export resetForTesting is @internal \(lib\)/);
  assert.match(tsxProblems[2], /^src\/c\.tsx:5: option bigTitle is @internal \(lib \(HeaderOwn\)\)/);
  assert.match(tsxProblems[3], /^src\/c\.tsx:7: '@astryxdesign\/react-native' export resetForTesting is @internal \(lib\)/);
  assert.match(tsxProblems[4], /^src\/c\.tsx:8: '@astryxdesign\/react-native' export resetForTesting is @internal \(lib\)/);
  assert.match(tsxProblems[5], /^src\/c\.tsx:9: '@astryxdesign\/react-native\/navigation' export resetForTesting is @internal \(lib\)/);
  // The remaining namespace forms: destructuring in an assignment, a parameter default and an outer pattern's default;
  // a namespace in parentheses or behind `as`, `satisfies` or `!`; an indexed access type on `typeof entry`.
  const namespaceForms = [
    "import * as rootEntry from '@astryxdesign/react-native';",
    'let reset3; ({resetForTesting: reset3} = rootEntry);',
    'const f = ({resetForTesting} = rootEntry) => resetForTesting;',
    'const {resetForTesting: reset4} = rootEntry as typeof rootEntry;',
    'const {resetForTesting: reset5} = (rootEntry satisfies object);',
    'const reset6 = rootEntry!.resetForTesting;',
    "const reset7 = (rootEntry as typeof rootEntry)['resetForTesting'];",
    "type Reset2 = (typeof rootEntry)['resetForTesting'];",
    "const g = ({inner: {x} = {x: 1}} = {inner: undefined}, {['resetForTesting']: reset8} = rootEntry) => reset8;",
    "const fine2 = ({Button} = rootEntry, {['Button']: b} = rootEntry);",
    '',
  ].join('\n');
  const namespaceProblems = internalUses('src/e.ts', namespaceForms, api);
  assert.deepEqual(namespaceProblems.map(problem => Number(problem.match(/^src\/e\.ts:(\d+):/)[1])), [2, 3, 4, 5, 6, 7, 8, 9], namespaceProblems.join('\n'));
  assert.ok(namespaceProblems.every(problem => /'@astryxdesign\/react-native' export resetForTesting is @internal/.test(problem)), namespaceProblems.join('\n'));
  // The remaining member forms: a computed key, a getter, a setter, a method, a class property, constructor parameter
  // properties, a class getter, setter and method, a type's method, an element access with a template literal, a computed destructured key and an indexed
  // access type. A plain constructor parameter declares no member.
  const memberForms = [
    "const a = {['bigTitle']: true};",
    'const b = {get bigTitle() { return true; }};',
    'const c = {set bigTitle(value: boolean) {}};',
    'const d = {bigTitle() { return true; }};',
    'class E { bigTitle = true; }',
    'class E2 { constructor(private bigTitle: boolean) {} }',
    'class E3 { constructor(public readonly bigTitle: boolean) {} }',
    'class E4 { get bigTitle() { return true; } }',
    'class E5 { set bigTitle(value: boolean) {} }',
    'class E6 { bigTitle() { return true; } }',
    'interface I { bigTitle(): void }',
    'const f2 = options[`bigTitle`];',
    "const {['bigTitle']: g2} = options;",
    "type H = Options['bigTitle'];",
    "const fine3 = {[`title`]: 1, get title() { return 'x'; }};",
    'class Fine4 { constructor(bigTitle: boolean) {} }',
    '',
  ].join('\n');
  const memberProblems = internalUses('src/f.ts', memberForms, api);
  assert.deepEqual(memberProblems.map(problem => Number(problem.match(/^src\/f\.ts:(\d+):/)[1])), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14], memberProblems.join('\n'));
  assert.ok(memberProblems.every(problem => /option bigTitle is @internal \(lib \(HeaderOwn\)\)/.test(problem)), memberProblems.join('\n'));
  // A namespace of a local module is not the package's.
  assert.deepEqual(internalUses('src/d.ts', "import * as local from './local';\nlocal.resetForTesting();\n", api), []);
  const good = "import {Button} from '@astryxdesign/react-native';\nimport {resetForTesting} from './local';\nconst title = 'bigTitle';\nconst options = {title: 'x'};\n";
  assert.deepEqual(internalUses('src/b.tsx', good, api), []);
  assert.deepEqual(internalUses('README.md', bad, api), [], 'only TypeScript is read');
});

test("the library's @internal API is read from its sources: the composed header's options are @internal", () => {
  const api = internalApi();
  assert.ok(api.names.has('StackHeaderInternalOptions'), [...api.names.keys()].join(', '));
  for (const option of ['headerLargeTitleEnabled', 'headerLargeTitleInRow', 'headerTitleMenu', 'headerLeftItems', 'headerRightItems']) assert.ok(api.members.has(option), option);
});

/** The names a module exports (declarations and export lists). */
function exportedNames(file) {
  const source = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
  const names = [];
  for (const statement of source.statements) {
    if (ts.isExportDeclaration(statement) && statement.exportClause && ts.isNamedExports(statement.exportClause)) names.push(...statement.exportClause.elements.map(element => element.name.text));
    else if (statement.modifiers?.some(modifier => modifier.kind === ts.SyntaxKind.ExportKeyword)) {
      if (ts.isVariableStatement(statement)) names.push(...statement.declarationList.declarations.map(declaration => declaration.name.getText(source)));
      else if (statement.name) names.push(statement.name.text);
    }
  }
  return names.sort();
}

/** App nav exports a template's nav leaves out: the type naming the one router-only key the app still passes (src/nav). */
const APP_ONLY_NAV_EXPORTS = ['PushedMenuOptions'];

test("the templates' nav uses only public options and exports what the app's nav does (minus the router-only key's type)", {skip: !fs.existsSync(SHOWCASE) && 'no example app showcase in this checkout'}, () => {
  const api = internalApi();
  for (const relative of SHARED_STAND_INS) {
    const own = path.join(INPUTS, '_shared', relative);
    const app = path.join(APP_SRC, relative);
    assert.deepEqual(internalUses(relative, fs.readFileSync(own, 'utf8'), api), [], `scripts/create-templates/_shared/${relative}`);
    assert.deepEqual(exportedNames(own), exportedNames(app).filter(name => !APP_ONLY_NAV_EXPORTS.includes(name)), `scripts/create-templates/_shared/${relative} and the app's src/${relative} export different names`);
  }
  // Planted: the app's own nav names one composed header option (PushedMenuOptions' bar items), and the check names it.
  const planted = internalUses('src/nav/index.ts', fs.readFileSync(path.join(APP_SRC, 'nav', 'index.ts'), 'utf8'), api);
  assert.ok(planted.some(problem => /option headerRightItems is @internal/.test(problem)), planted.join('\n'));
  // Planted in generation: a spec whose app reaches an @internal option fails to generate, naming it.
  assert.throws(() => generateTemplate('camera', SPECS.camera, {internal: {names: new Map(), members: new Map([['headerShown', 'planted']])}}), /option headerShown is @internal \(planted\)/);
});

test('no committed create template uses an @internal API of the library', () => {
  const api = internalApi();
  const files = [];
  const walk = dir => {
    for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(file);
      else if (/\.tsx?$/.test(entry.name)) files.push(file);
    }
  };
  walk(TEMPLATES_DIR);
  assert.ok(files.length > 100, `${files.length} template files`);
  const problems = files.flatMap(file => internalUses(path.relative(TEMPLATES_DIR, file).split(path.sep).join('/'), fs.readFileSync(file, 'utf8'), api));
  assert.deepEqual(problems, []);
});

/** The opening tag of each `<Name.Navigator …>` in `text` (to its closing `>`, an arrow's `=>` skipped). */
function navigatorTags(text, name) {
  const tags = [];
  for (const match of text.matchAll(new RegExp(`<${name}\\.Navigator\\b`, 'g'))) {
    let end = match.index + match[0].length;
    while (end < text.length && !(text[end] === '>' && text[end - 1] !== '=')) end += 1;
    tags.push(text.slice(match.index, end + 1));
  }
  return tags;
}

test("every stack of the showcase templates takes the template nav's stack options (large titles on its first screen, inline when pushed)", () => {
  const stacks = [];
  for (const name of Object.keys(SPECS)) {
    const dir = path.join(TEMPLATES_DIR, name, 'src');
    const visit = folder => {
      for (const entry of fs.readdirSync(folder, {withFileTypes: true})) {
        const file = path.join(folder, entry.name);
        if (entry.isDirectory()) visit(file);
        else if (/\.tsx$/.test(entry.name)) {
          const text = fs.readFileSync(file, 'utf8');
          for (const [, stack] of text.matchAll(/const (\w+) = createStack\b/g)) {
            for (const tag of navigatorTags(text, stack)) stacks.push({where: `${name}/${path.relative(dir, file).split(path.sep).join('/')} <${stack}.Navigator>`, tag});
          }
        }
      }
    };
    visit(dir);
    // The template's nav is the shared one (a large title on a stack's first screen, inline when pushed).
    assert.equal(fs.readFileSync(path.join(dir, 'nav', 'index.ts'), 'utf8').includes('function stackOptionSet('), true, `${name}/src/nav/index.ts`);
  }
  assert.ok(stacks.length >= Object.keys(SPECS).length, `${stacks.length} stack navigators`);
  const off = stacks.filter(({tag}) => !/\bscreenOptions=\{nav\.stack(?:\.with\(|\})/.test(tag)).map(({where}) => where);
  assert.deepEqual(off, [], 'stack navigators whose screenOptions are not the template nav\'s `nav.stack` (or `nav.stack.with(…)`)');
});
