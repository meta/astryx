// Copyright (c) Meta Platforms, Inc. and affiliates.

// The contracts' normaliser (platform/contracts/normalize.mjs) is format-insensitive: every real spec and protocol
// source hashes the same before and after Prettier rewrites it, with the repository's settings and with very different
// ones; a real contract change (a prop name, a type, a registry name) still changes the hashes; and each canonical rule
// holds on its own.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {fileURLToPath} from 'node:url';

import {exportedTypeDeclarations, hashesOf, normalizeSpecSource} from '../platform/contracts/normalize.mjs';
import {PROTOCOLS_FILE, specFiles} from './generate-contracts.mjs';
import {formatSources} from './prettier.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Every source contracts.json hashes: the codegen specs and the protocol sources. */
function hashedSources() {
  const protocols = JSON.parse(fs.readFileSync(path.join(ROOT, PROTOCOLS_FILE), 'utf8')).protocols;
  const files = [...specFiles(ROOT), ...protocols.map(row => path.join(ROOT, row.source))];
  return files.map(file => ({file, text: fs.readFileSync(file, 'utf8')}));
}

const relative = file => path.relative(ROOT, file);

function assertSameHashes(sources, formatted, settings) {
  sources.forEach(({file, text}, index) => {
    assert.deepEqual(hashesOf(formatted[index]), hashesOf(text), `${relative(file)}: the hashes moved when Prettier (${settings}) formatted it`);
  });
}

test('every spec and protocol source hashes the same after Prettier with the repository settings', () => {
  const sources = hashedSources();
  assert.ok(sources.length > 50, `expected the package's specs, found ${sources.length} sources`);
  assertSameHashes(sources, formatSources(sources), 'the repository settings');
});

test('every spec and protocol source hashes the same after Prettier with opposite settings (narrow lines, double quotes, spaced braces, no trailing commas, parenthesised arrow parameters)', () => {
  const sources = hashedSources();
  // Two fixed, opposite settings in scratch folders of their own, so the proof holds whatever settings the tree itself
  // is formatted with: the sources may already be in either style.
  const wide = {printWidth: 120, singleQuote: true, bracketSpacing: false, trailingComma: 'all', arrowParens: 'avoid', bracketSameLine: true};
  const narrow = {printWidth: 40, singleQuote: false, bracketSpacing: true, trailingComma: 'none', arrowParens: 'always', bracketSameLine: false};
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-normalize-'));
  try {
    const formatWith = (settings, texts) => {
      const folder = fs.mkdtempSync(path.join(scratch, 'settings-'));
      fs.writeFileSync(path.join(folder, '.prettierrc.json'), JSON.stringify(settings));
      return formatSources(sources.map(({file}, index) => ({file: path.join(folder, `${index}-${path.basename(file)}`), text: texts[index]})));
    };
    const texts = sources.map(({text}) => text);
    const narrowed = formatWith(narrow, texts);
    const widened = formatWith(wide, texts);
    assert.ok(narrowed.some((text, index) => text !== widened[index]), 'the two settings print the sources alike: the check would prove nothing');
    assertSameHashes(sources, narrowed, JSON.stringify(narrow));
    assertSameHashes(sources, widened, JSON.stringify(wide));
    // And across: the narrow print formatted wide, and the wide print formatted narrow, land on the same hashes too.
    assertSameHashes(sources, formatWith(wide, narrowed), 'narrow, then wide');
    assertSameHashes(sources, formatWith(narrow, widened), 'wide, then narrow');
    // And back with the settings the tree's own files take.
    assertSameHashes(sources, formatSources(narrowed.map((text, index) => ({file: sources[index].file, text}))), 'narrow, then the repository settings');
  } finally {
    fs.rmSync(scratch, {recursive: true, force: true});
  }
});

test('a real contract change still changes the hashes: a prop name, a type, a registry name', () => {
  const sources = hashedSources();
  // A view spec's first NativeProps member (`  name?: Type;`), renamed and then retyped.
  const MEMBER = /(export\s+interface\s+NativeProps\b[^{]*\{[\s\S]*?\n\s+)(\w+)(\??:\s*)([^;\n]+);/;
  const view = sources.find(({file, text}) => /NativeComponent\.ts$/.test(file) && MEMBER.test(text));
  assert.ok(view, 'a view spec with a NativeProps member');
  const before = hashesOf(view.text);
  const [whole, head, member, colon, type] = MEMBER.exec(view.text);
  const renamed = view.text.replace(whole, `${head}${member}Renamed${colon}${type};`);
  const retyped = view.text.replace(whole, `${head}${member}${colon}${type.trim() === 'string' ? 'boolean' : 'string'};`);
  // The registry name in either quoting (`codegenNativeComponent<NativeProps>('Name')`, wrapped or not).
  const name = /codegenNativeComponent\s*<[^>]*>\s*\(\s*(['"])([^'"]+)\1/.exec(view.text);
  assert.ok(name, `${relative(view.file)}: a codegenNativeComponent call with a registry name`);
  const registered = view.text.replace(name[0], name[0].replace(`${name[1]}${name[2]}${name[1]}`, `${name[1]}${name[2]}Other${name[1]}`));
  for (const [what, text] of [['a renamed prop', renamed], ['a retyped prop', retyped]]) {
    const after = hashesOf(text);
    assert.notEqual(after.specHash, before.specHash, `${relative(view.file)}: ${what} left specHash unchanged`);
    assert.notEqual(after.typesHash, before.typesHash, `${relative(view.file)}: ${what} left typesHash unchanged`);
  }
  assert.notEqual(hashesOf(registered).specHash, before.specHash, `${relative(view.file)}: a new registry name left specHash unchanged`);
});

test('the canonical rules, one at a time', () => {
  const same = (a, b) => assert.equal(normalizeSpecSource(a), normalizeSpecSource(b), `${a}  vs  ${b}`);
  const differ = (a, b) => assert.notEqual(normalizeSpecSource(a), normalizeSpecSource(b), `${a}  vs  ${b}`);
  // Comments and whitespace.
  same('const a = 1; // one', '/** A. */ const   a=1;');
  same('let x = a +\n  b;', 'let x=a+b;');
  differ('let ab = 1;', 'let a b = 1;');
  // Quoting: one canonical form per value.
  same(`f('x', "y", 'it\\'s', "say \\"hi\\"")`, `f("x", 'y', "it's", 'say "hi"')`);
  differ(`f('x')`, `f('y')`);
  same(`type T = {'plain': string; 'other'?: number}`, 'type T = {plain: string; other?: number}');
  differ(`type T = {'aria-label': string}`, 'type T = {ariaLabel: string}');
  // Bracket spacing and spaces next to punctuation.
  same('import { a, b } from "m";', "import {a, b} from 'm';");
  same('f( a, b )', 'f(a,b)');
  // Separators: `;` and `,` in type literals, trailing ones dropped.
  same('interface P { a: string, b: number, }', 'interface P {\n  a: string;\n  b: number;\n}');
  same('f(a, b,)', 'f(a, b)');
  same('type L = Array<string,>;', 'type L = Array<string>;');
  differ('const a = [x,,];', 'const a = [x,];');
  // Leading `|` and `&` of a wrapped union or intersection.
  same('type U =\n  | "a"\n  | "b";', "type U = 'a' | 'b';");
  same('type I = Readonly<\n  & A\n  & B\n>;', 'type I = Readonly<A & B>;');
  same('function f(x: | A | B): x is | A | B {}', 'function f(x: A | B): x is A | B {}');
  differ('type U = A | B;', 'type U = A & B;');
  // Arrow functions: one bare parameter, a parenthesised body or returned value.
  same('xs.map((x) => x * 2)', 'xs.map(x => x * 2)');
  differ('xs.map((x: number) => x)', 'xs.map(x => x)');
  same('const f = x => (x ? a : b);', 'const f = x => x ? a : b;');
  same('function f() { return (\n    a && b\n  ); }', 'function f() { return a && b; }');
  differ('const f = () => ({a});', 'const f = () => {a};');
  differ('const f = () => (a + b) * c;', 'const f = () => a + b * c;');
  // Numbers by value, template text and regular expressions verbatim.
  same('const n = 1.50;', 'const n = 1.5;');
  same('const t = `a ${ b } c`;', 'const t = `a ${b} c`;');
  differ('const t = `a  b`;', 'const t = `a b`;');
  same("const r = /'[\"]/g;", "const r =   /'[\"]/g ;");
});

test('exportedTypeDeclarations: each exported type and interface, normalised, unaffected by wrapping', () => {
  const wrapped = "export type Mode =\n  | 'a'\n  | 'b';\nexport interface Spec extends TurboModule {\n  get(\n    key: string,\n  ): Promise<string>;\n}\nconst internal = 1;\n";
  const flat = 'export type Mode = "a" | "b"; export interface Spec extends TurboModule { get(key: string): Promise<string> } const internal = 2;';
  assert.deepEqual(exportedTypeDeclarations(wrapped), exportedTypeDeclarations(flat));
  assert.equal(exportedTypeDeclarations(wrapped).length, 2);
  assert.deepEqual(exportedTypeDeclarations('export type F<T = string> = (x: T) => void; export type G = 1;').length, 2);
});
