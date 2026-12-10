// Copyright (c) Meta Platforms, Inc. and affiliates.

// check-slice-in-loop.mjs against its fixtures (scripts/fixtures/slice-in-loop): the findings are exactly the lines marked
// `expect: slice-in-loop`, and the CodeBlock lexer's quadratic shape (a `code.slice(i)` per token) is one of them.
// The fixtures are scanner input kept as `<name>.ts.txt`, so a formatter never moves a finding off its marker line; the
// tests read them under their `.ts` name.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {fileURLToPath} from 'node:url';
import {SLICE_IN_LOOP_RULE, checkSliceInLoop, sliceInLoopFindings} from './check-slice-in-loop.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const FIXTURES = path.join(here, 'fixtures/slice-in-loop');

function expectedLines(text) {
  return text.split('\n').flatMap((line, index) => (/\/\/ expect: slice-in-loop\s*$/.test(line) ? [index + 1] : []));
}

const NAMES = ['flagged.ts', 'clean.ts', 'unescaped.ts'];
const fixture = name => fs.readFileSync(path.join(FIXTURES, `${name}.txt`), 'utf8');

for (const name of NAMES) {
  test(`fixture ${name}: findings are exactly the marked lines`, () => {
    const text = fixture(name);
    const found = sliceInLoopFindings(text, name).map(finding => Number(finding.split(':')[0]));
    assert.deepEqual(found, expectedLines(text));
  });
}

test('the fixtures cover both outcomes', () => {
  assert.deepEqual(fs.readdirSync(FIXTURES).sort(), NAMES.map(name => `${name}.txt`).sort());
  assert.ok(expectedLines(fixture('flagged.ts')).length >= 10);
  assert.equal(expectedLines(fixture('clean.ts')).length, 0);
});

test('a finding names the rule and the fix', () => {
  const [finding] = sliceInLoopFindings('export function f(s: string) {\n  for (let i = 0; i < s.length; i++) s.slice(i);\n}\n');
  assert.equal(finding, `2: ${SLICE_IN_LOOP_RULE}`);
  assert.match(SLICE_IN_LOOP_RULE, /sticky regex/);
  assert.match(SLICE_IN_LOOP_RULE, /slice-ok/);
});

test('TSX files parse as TSX', () => {
  const text = 'export const A = ({s}: {s: string}) => {\n  const out = [];\n  for (let i = 0; i < s.length; i++) out.push(<T key={i}>{s.substring(i)}</T>);\n  return out;\n};\n';
  assert.deepEqual(sliceInLoopFindings(text, 'a.tsx').map(finding => finding.split(':')[0]), ['3']);
});

test('checkSliceInLoop walks roots, skipping tests and native folders', () => {
  // The fixtures as source files of a tree, plus copies the walk must skip: tests, __tests__, native folders, installed
  // packages, hidden folders and files that are not source.
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'slice-in-loop-'));
  try {
    const put = (relative, text) => {
      fs.mkdirSync(path.dirname(path.join(root, relative)), {recursive: true});
      fs.writeFileSync(path.join(root, relative), text);
    };
    for (const name of NAMES) put(`src/${name}`, fixture(name));
    for (const skipped of ['flagged.test.ts', '__tests__/flagged.ts', 'ios/flagged.ts', 'android/flagged.ts', 'node_modules/flagged.ts', '.cache/flagged.ts', 'flagged.ts.txt']) {
      put(`src/${skipped}`, fixture('flagged.ts'));
    }
    const expected = NAMES.flatMap(name => expectedLines(fixture(name)).map(line => `src/${name}:${line}: ${SLICE_IN_LOOP_RULE}`));
    assert.ok(expected.length > 0);
    assert.deepEqual(checkSliceInLoop(root, ['src']), expected);
  } finally {
    fs.rmSync(root, {recursive: true, force: true});
  }
});

test('an escape above a statement covers the copy however the statement wraps, and never reaches into a loop body', () => {
  const oneLine = ['export function f(s: string, w: number[]) {', '  let total = 0;', '  for (let i = 0; i < s.length; i++) {', '    // slice-ok: a few widths, not a string', '    total += (w[0] ?? 0) + s.length + w.slice(i).reduce((a, b) => a + b, 0);', '  }', '  return total;', '}', ''].join('\n');
  // The same function as a formatter lays it out: the copy three lines under its escape.
  const wrapped = ['export function f(s: string, w: number[]) {', '  let total = 0;', '  for (let i = 0; i < s.length; i++) {', '    // slice-ok: a few widths, not a string', '    total +=', '      (w[0] ?? 0) +', '      s.length +', '      w.slice(i).reduce((a, b) => a + b, 0);', '  }', '  return total;', '}', ''].join('\n');
  assert.deepEqual(sliceInLoopFindings(oneLine), []);
  assert.deepEqual(sliceInLoopFindings(wrapped), []);
  // Without the escape both are found.
  assert.deepEqual(sliceInLoopFindings(oneLine.replace(/ *\/\/ slice-ok:[^\n]*\n/, '')).length, 1);
  assert.deepEqual(sliceInLoopFindings(wrapped.replace(/ *\/\/ slice-ok:[^\n]*\n/, '')).length, 1);
  // An escape above a loop covers its head only: a copy in its body is still found.
  const loop = ['export function g(s: string) {', '  // slice-ok: the head only', '  for (let i = 0; i < s.length; i++) {', '    const rest = 1;', '    use(s.slice(i), rest);', '  }', '}', ''].join('\n');
  assert.deepEqual(sliceInLoopFindings(loop).map(finding => finding.split(':')[0]), ['5']);
});
