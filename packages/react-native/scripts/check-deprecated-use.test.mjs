// Copyright (c) Meta Platforms, Inc. and affiliates.

// check:deprecated-use (scripts/check-deprecated-use.mjs): a current component that draws a deprecated one is caught
// (by file and through a barrel), a type-only import and an alias over an alias pass, a stale exception fails, and the
// checkout passes. `node --test scripts/check-deprecated-use.test.mjs`.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {test} from 'node:test';
import ts from 'typescript';
import {deprecatedComponents, findings} from './check-deprecated-use.mjs';
import {ownedMkdtemp, ownedRemove} from './owned-dir.mjs';
import {docAppPaths} from './docApp.mjs';

const MARKER = '.astryx-check-deprecated-use-test';

function tree(files) {
  const root = ownedMkdtemp('astryx-deprecated-use-', MARKER, 'check-deprecated-use.test.mjs');
  for (const [file, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, file)), {recursive: true});
    fs.writeFileSync(path.join(root, file), text);
  }
  return root;
}

const OLD = [
  "import {NewView} from '../New/internal/view';",
  'export type OldProps = {label: string};',
  '/** @deprecated Use New. Removed in 0.8.0. */',
  'export const Old = NewView;',
  '',
].join('\n');
const FILES = {
  'src/index.ts': "export {Old} from './Old';\nexport {New} from './New';\n",
  'src/Old/index.ts': "export * from './Old';\n",
  'src/Old/Old.tsx': OLD,
  'src/Older/Older.tsx': "import {Old} from '../Old/Old';\n/** @deprecated Use New. Removed in 0.8.0. */\nexport const Older = Old;\n",
  'src/New/internal/view.tsx': 'export function NewView(): null {\n  return null;\n}\n',
  'src/New/New.tsx': "import {NewView} from './internal/view';\nexport function New(): null {\n  return NewView();\n}\n",
};


/** The names the examples registry (src/examples/index.ts) registers: the getters of its `examples` and `libraryAdditions` objects, read from the parsed source. */
function registryNames(text) {
  const source = ts.createSourceFile('index.ts', text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const out = [];
  for (const statement of source.statements) {
    if (!ts.isVariableStatement(statement)) continue;
    for (const declaration of statement.declarationList.declarations) {
      if (!ts.isIdentifier(declaration.name) || !['examples', 'libraryAdditions'].includes(declaration.name.text)) continue;
      let value = declaration.initializer;
      while (value && (ts.isParenthesizedExpression(value) || ts.isAsExpression(value) || ts.isSatisfiesExpression(value))) value = value.expression;
      if (value && ts.isObjectLiteralExpression(value)) for (const property of value.properties) if (ts.isGetAccessorDeclaration(property) && ts.isIdentifier(property.name)) out.push(property.name.text);
    }
  }
  // The reader found the registry (a reader that finds nothing would make the check above vacuous).
  assert.ok(out.length > 100, `the examples registry lists ${out.length} names`);
  return out;
}

test('a deprecated component is found by its own doc tag, `export const` or `export function`', () => {
  const root = tree({...FILES, 'src/Gone/Gone.tsx': '/**\n * @deprecated Use New. Removed in 0.8.0.\n */\nexport function Gone(): null {\n  return null;\n}\n'});
  try {
    assert.deepEqual([...deprecatedComponents(root).values()].map(item => item.name).sort(), ['Gone', 'Old', 'Older']);
  } finally {
    ownedRemove(root, MARKER);
  }
});

test('the implementation behind an alias, an alias over an alias and type-only imports pass', () => {
  const root = tree({...FILES, 'src/New/internal/types.ts': "import type {OldProps} from '../../Old/Old';\nexport type P = OldProps;\n"});
  try {
    assert.deepEqual(findings(root, new Map()), []);
  } finally {
    ownedRemove(root, MARKER);
  }
});

test('a current component importing a deprecated one, by file or through a barrel, is caught', () => {
  const root = tree({
    ...FILES,
    'src/New/New.tsx': "import {Old} from '../Old/Old';\nexport function New(): unknown {\n  return Old;\n}\n",
    'src/Other/Other.tsx': "import {Old, New} from '../index';\nexport const Other = [Old, New];\n",
    'src/Third/Third.tsx': "import {type OldProps} from '../Old';\nexport type T = OldProps;\n",
  });
  try {
    assert.deepEqual(findings(root, new Map()).map(item => `${item.file}:${item.line}`), ['src/New/New.tsx:1', 'src/Other/Other.tsx:1']);
  } finally {
    ownedRemove(root, MARKER);
  }
});

test('an allowed use passes; an allowed entry with no use left fails', () => {
  const root = tree({...FILES, 'src/testing/fixture.tsx': "import {Old} from '../Old/Old';\nexport const F = Old;\n"});
  try {
    const allowed = new Map([['src/testing/fixture.tsx', {name: 'Old', reason: 'test'}], ['src/gone.tsx', {name: 'Old', reason: 'test'}]]);
    assert.deepEqual(findings(root, allowed).map(item => item.file), ['src/gone.tsx']);
  } finally {
    ownedRemove(root, MARKER);
  }
});

test('the checkout passes, with every reviewed exception still in use', () => {
  assert.ok(deprecatedComponents().size > 0);
  assert.deepEqual(findings(), []);
});

test('the catalog, coverage and the doc site carry no deprecated component', () => {
  const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
  const names = new Set([...deprecatedComponents().values()].map(item => item.name));
  const coverage = JSON.parse(fs.readFileSync(path.join(root, 'src/coverage.json'), 'utf8'));
  const registry = fs.readFileSync(path.join(root, 'src/examples/index.ts'), 'utf8');
  // The doc site's index is the doc app's; a checkout of the package alone checks the catalog and coverage only.
  const docsIndexFile = docAppPaths('src/data/docs-index.generated.json')[0];
  const docsIndex = docsIndexFile ? JSON.parse(fs.readFileSync(path.join(root, '../..', docsIndexFile), 'utf8')) : {statuses: {}};
  const listed = [
    ...Object.keys(coverage.additions ?? {}).filter(name => names.has(name)).map(name => `coverage additions: ${name}`),
    ...registryNames(registry).filter(name => names.has(name)).map(name => `examples registry: ${name}`),
    ...Object.keys(docsIndex.statuses ?? {}).filter(name => names.has(name)).map(name => `doc site: ${name}`),
  ];
  assert.deepEqual(listed, []);
});
