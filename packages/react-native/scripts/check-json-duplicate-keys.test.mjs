// Copyright (c) Meta Platforms, Inc. and affiliates.

/** The duplicate-key check (scripts/check-json-duplicate-keys.mjs): the finding that broke every `pod install` on -next (a second top-level `engines` in package.json). */
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';

import {checkJsonDuplicateKeys, duplicateKeys, jsonFiles} from './check-json-duplicate-keys.mjs';

test('duplicateKeys: none in a clean document; a repeated key at the root, nested, and inside an array item are each a finding with its path and line; escaped quotes and strings holding braces do not confuse it; invalid JSON is one finding', () => {
  assert.deepEqual(duplicateKeys('{"a": 1, "b": {"c": [1, {"d": 2}]}, "e": "x\\"}{y"}'), []);
  assert.deepEqual(duplicateKeys('{\n  "name": "x",\n  "engines": {"node": ">=22"},\n  "sideEffects": [],\n  "engines": {"node": ">=22.13.0"}\n}'), [{path: '$', key: 'engines', line: 5}]);
  assert.deepEqual(duplicateKeys('{"a": {"b": 1, "c": 2, "b": 3}}'), [{path: '$.a', key: 'b', line: 1}]);
  assert.deepEqual(duplicateKeys('{"list": [{"k": 1}, {"k": 1, "k": 2}]}'), [{path: '$.list[1]', key: 'k', line: 1}]);
  assert.deepEqual(duplicateKeys('{"a": "}", "a": "{"}'), [{path: '$', key: 'a', line: 1}]);
  for (const text of ['{"a": 1,}', '{"a":}', 'hello', '', '{a: 1}', '{"a": 1']) {
    const invalid = duplicateKeys(text);
    assert.equal(invalid.length, 1, JSON.stringify(text));
    assert.ok(typeof invalid[0].error === 'string' && invalid[0].error.length > 0, JSON.stringify(text));
  }
});

test('the command: an unknown argument is usage + exit 2, never a vacuous PASS; --root and --quiet are the flags', () => {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const script = path.join(here, 'check-json-duplicate-keys.mjs');
  const typo = spawnSync(process.execPath, [script, '--files', 'x'], {encoding: 'utf8'});
  assert.equal(typo.status, 2);
  assert.match(typo.stderr, /unknown argument --files\nUsage:/);
  assert.equal(spawnSync(process.execPath, [script, '--quiet'], {encoding: 'utf8'}).status, 0);
});

test('the package: every covered JSON file parses with no duplicate key (the -next package.json carried two `engines`, and Ruby refused it)', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'json-keys-'));
  fs.writeFileSync(path.join(root, 'package.json'), '{\n  "name": "x",\n  "engines": {"node": ">=22"},\n  "engines": {"node": ">=22.13.0"}\n}\n');
  fs.mkdirSync(path.join(root, 'platform', 'declarations'), {recursive: true});
  fs.writeFileSync(path.join(root, 'platform', 'declarations', 'media.json'), '{"a": 1}\n');
  fs.writeFileSync(path.join(root, 'platform', 'declarations', 'web.fixture.json'), '{"a": 1, "a": 2}\n');
  assert.deepEqual(jsonFiles(root).map(file => path.relative(root, file)), ['package.json', 'platform/declarations/media.json']);
  assert.deepEqual(checkJsonDuplicateKeys(root), ['package.json:4: duplicate key "engines" in $ — JavaScript keeps the last value silently, Ruby\'s JSON.parse (the podspec reading package.json) refuses the file']);
  fs.rmSync(root, {recursive: true, force: true});
  // This package, as it is.
  assert.deepEqual(checkJsonDuplicateKeys(), []);
});
