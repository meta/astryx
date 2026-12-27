// Copyright (c) Meta Platforms, Inc. and affiliates.

// scripts/same-code.mjs: a generated TypeScript file is current when it is the same code as the generator's output,
// whatever layout a formatter gave it; any change to a name, value, operator or comment still counts.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {fileURLToPath} from 'node:url';

import {formatSources} from './prettier.mjs';
import {codeForm, commentsOf, sameCode, sameGenerated} from './same-code.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const SAMPLE = `// Copyright line.
import React from 'react';
import {Text, View} from 'react-native';

/**
 * A row: a label and a count.
 */
export function Row({label, count}: {label: string; count: number}): React.JSX.Element {
  const url = 'https://example.com/a//b'; // not a comment start inside the string
  const pattern = /\\/\\/[a-z]+/g; // a regex with slashes
  const format = t('{count} items in {label}', {count, label: label.trim()});
  return (
    <View style={{flexDirection: 'row', gap: 4}}>
      <Text>{format}</Text>
      {/* the count */}
      <Text>{count > 1 ? \`\${count} items\` : 'one item'}</Text>
    </View>
  );
}
`;

test('the same code laid out by opposite Prettier settings is the same, and the layouts differ', () => {
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-same-code-'));
  try {
    const printWith = (settings, text) => {
      const folder = fs.mkdtempSync(path.join(scratch, 'settings-'));
      fs.writeFileSync(path.join(folder, '.prettierrc.json'), JSON.stringify(settings));
      return formatSources([{file: path.join(folder, 'Row.tsx'), text}])[0];
    };
    const narrow = printWith({printWidth: 40, singleQuote: false, bracketSpacing: true, trailingComma: 'none', arrowParens: 'always', bracketSameLine: false}, SAMPLE);
    const wide = printWith({printWidth: 120, singleQuote: true, bracketSpacing: false, trailingComma: 'all', arrowParens: 'avoid', bracketSameLine: true}, SAMPLE);
    assert.notEqual(narrow, wide, 'the two settings print the sample alike: the test would prove nothing');
    assert.ok(sameCode(narrow, wide));
    assert.ok(sameCode(narrow, SAMPLE));
    // A second pass over the narrow print keeps objects expanded that the first pass broke: still the same code.
    assert.ok(sameCode(printWith({printWidth: 120, singleQuote: true, bracketSpacing: false, trailingComma: 'all', arrowParens: 'avoid', bracketSameLine: true}, narrow), wide));
  } finally {
    fs.rmSync(scratch, {recursive: true, force: true});
  }
});

test('a real change still differs: a name, a string, a number, an operator, a comment, a removed comment', () => {
  const changes = [
    ['a renamed function', SAMPLE.replace('function Row', 'function Rows')],
    ['a changed string', SAMPLE.replace("'one item'", "'1 item'")],
    ['a changed number', SAMPLE.replace('gap: 4', 'gap: 5')],
    ['a changed operator', SAMPLE.replace('count > 1', 'count >= 1')],
    ['a reworded line comment', SAMPLE.replace('// a regex with slashes', '// a regex')],
    ['a reworded doc comment', SAMPLE.replace('a label and a count', 'a label and a total')],
    ['a removed JSX comment', SAMPLE.replace('      {/* the count */}\n', '')],
    ['a changed URL', SAMPLE.replace('a//b', 'a//c')],
  ];
  for (const [what, text] of changes) {
    assert.notEqual(text, SAMPLE, `${what}: the edit did not apply`);
    assert.equal(sameCode(text, SAMPLE), false, `${what} reads as the same code`);
  }
});

test('comments are read as comments, never from strings, template literals or regular expressions', () => {
  assert.deepEqual(commentsOf(SAMPLE), ['Copyright line.', 'A row: a label and a count.', 'not a comment start inside the string', 'a regex with slashes', 'the count']);
  assert.deepEqual(commentsOf('const a = `x // y ${b /* in */} z`; // after'), ['in', 'after']);
  assert.deepEqual(commentsOf('const r = x / 2; // half'), ['half']);
  // A doc comment's gutters and wrapping do not count.
  assert.deepEqual(commentsOf('/**\n * One\n * two.\n */'), commentsOf('/** One two. */'));
});

test('sameGenerated: bytes for other files, code for TypeScript, absent is never current', () => {
  assert.equal(sameGenerated('a.json', '{"a": 1}\n', '{"a":1}\n'), false);
  assert.equal(sameGenerated('a.json', '{"a": 1}\n', '{"a": 1}\n'), true);
  assert.equal(sameGenerated('a.ts', 'export const a = {b: 1};\n', 'export const a = {\n  b: 1,\n};\n'), true);
  assert.equal(sameGenerated('a.ts', 'export const a = {b: 1};\n', 'export const a = {b: 2};\n'), false);
  assert.equal(sameGenerated('a.ts', null, 'export {};\n'), false);
  assert.equal(sameGenerated('a.png', Buffer.from([1, 2]), Buffer.from([1, 2])), true);
  assert.equal(sameGenerated('a.ts', Buffer.from('x'), Buffer.from('y')), false);
});

test('every committed create template file is the same code as itself after Prettier with opposite settings', () => {
  const dir = path.join(ROOT, 'platform', 'shell', 'templates', 'create', 'starter');
  const files = fs.readdirSync(dir, {recursive: true}).filter(file => /\.tsx?$/.test(file)).map(file => path.join(dir, file));
  assert.ok(files.length > 0, 'the starter template has TypeScript files');
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-same-code-'));
  try {
    fs.writeFileSync(path.join(scratch, '.prettierrc.json'), JSON.stringify({printWidth: 40, singleQuote: false, bracketSpacing: true, trailingComma: 'none'}));
    const texts = files.map(file => fs.readFileSync(file, 'utf8'));
    const printed = formatSources(texts.map((text, index) => ({file: path.join(scratch, `${index}-${path.basename(files[index])}`), text})));
    printed.forEach((text, index) => assert.equal(codeForm(text), codeForm(texts[index]), path.relative(ROOT, files[index])));
  } finally {
    fs.rmSync(scratch, {recursive: true, force: true});
  }
});
