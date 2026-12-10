// Copyright (c) Meta Platforms, Inc. and affiliates.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import {formattedFiles, protectExpectErrors} from './format.mjs';
import {formatSource} from './prettier.mjs';

test('each @ts-expect-error line gets one prettier-ignore line above it, at its indent; a second pass changes nothing', () => {
  const text = "const a = 1;\n  // @ts-expect-error a number is not a string\n  const b: string = 1;\n// prettier-ignore\n// @ts-expect-error kept\nconst c: string = 2;\n";
  const out = protectExpectErrors(text);
  assert.equal(out, "const a = 1;\n  // prettier-ignore\n  // @ts-expect-error a number is not a string\n  const b: string = 1;\n// prettier-ignore\n// @ts-expect-error kept\nconst c: string = 2;\n");
  assert.equal(protectExpectErrors(out), out);
});

test('a protected statement keeps its line under Prettier, so the directive still covers the error', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-format-'));
  try {
    const file = path.join(dir, 'fixture.typecheck.ts');
    const long = "// @ts-expect-error the second argument is not a number\ncall('a fairly long first argument that wraps', 'a second one that is not a number', 3);\n";
    const formatted = formatSource(file, protectExpectErrors(long));
    const lines = formatted.split('\n');
    const at = lines.findIndex(line => line.startsWith('// @ts-expect-error'));
    assert.equal(lines[at - 1], '// prettier-ignore');
    assert.match(lines[at + 1] ?? '', /'a second one that is not a number'/);
  } finally {
    fs.rmSync(dir, {recursive: true, force: true});
  }
});

test('the files formatted: TypeScript and Markdown, not the CHANGELOG, the vendored copies, build output or installed packages', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-format-'));
  try {
    for (const rel of ['src/a.ts', 'src/b.tsx', 'README.md', 'CHANGELOG.md', 'upstream/c.ts', 'lib/d.ts', 'node_modules/e/f.ts', 'g.js', 'h.json']) {
      fs.mkdirSync(path.dirname(path.join(dir, rel)), {recursive: true});
      fs.writeFileSync(path.join(dir, rel), '');
    }
    assert.deepEqual(formattedFiles(dir).map(file => path.relative(dir, file)), ['README.md', 'src/a.ts', 'src/b.tsx']);
  } finally {
    fs.rmSync(dir, {recursive: true, force: true});
  }
});
