// Copyright (c) Meta Platforms, Inc. and affiliates.

// The shipped-names check (scripts/check-shipped-names.mjs) with neutral sample names: where names come from, what
// it flags, what it lets through, and that the package as packed carries none of the configured names. Run:
// node --test scripts/check-shipped-names.test.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {test} from 'node:test';

import {checkShippedNames, findInternalNames, INTERNAL_NAMES, loadShippedNames, NAMES_ENV, NAMES_FIELD, namesSources, packedFiles, readNames} from './check-shipped-names.mjs';

const SAMPLE = readNames({names: [{text: 'acmeproxy'}, {text: 'widgetcorp.example'}, {text: 'zz-host', pattern: '(?<![\\w.-])zz-host(?![\\w-])'}]}, 'sample').map(name => name.pattern);

const tempDir = prefix => fs.mkdtempSync(path.join(os.tmpdir(), prefix));
const writeJson = (file, data) => {
  fs.mkdirSync(path.dirname(file), {recursive: true});
  fs.writeFileSync(file, JSON.stringify(data));
};

test('flags configured names, word-bounded and case-insensitive, in line order', () => {
  const text = ['export https_proxy=http://AcmeProxy:8080', 'see widgetcorp.example/docs and zz-host', 'clean'].join('\n');
  assert.deepEqual(findInternalNames('platform/x.js', text, SAMPLE), ['platform/x.js:1: "AcmeProxy"', 'platform/x.js:2: "widgetcorp.example"', 'platform/x.js:2: "zz-host"']);
});

test('a name of several words is found when a formatter breaks a line between them, at the line it starts on', () => {
  const names = readNames({names: [{text: 'Acme Proxy Tool'}]}, 'sample').map(name => name.pattern);
  const text = ['<Text>', '  Open the Acme', '  Proxy   Tool, then the acme proxy tool again', '</Text>', 'acme-proxy tool'].join('\n');
  assert.deepEqual(findInternalNames('src/a.tsx', text, names), ['src/a.tsx:2: "Acme\n  Proxy   Tool"', 'src/a.tsx:3: "acme proxy tool"']);
});

test('lets through words that only contain a name, and a pattern\u2019s own exclusions', () => {
  const text = ['acmeproxyish', 'a.zz-host.b', 'zz-hosted', 'widgetcorp-example'].join('\n');
  assert.deepEqual(findInternalNames('src/a.ts', text, SAMPLE), []);
});

test('scans the packed files of a package, skipping binaries and missing paths', () => {
  const root = tempDir('shipped-names-');
  fs.mkdirSync(path.join(root, 'lib'));
  fs.writeFileSync(path.join(root, 'lib/a.js'), 'const proxy = "acmeproxy";\n');
  fs.writeFileSync(path.join(root, 'lib/b.png'), 'acmeproxy in a binary is not text');
  fs.writeFileSync(path.join(root, 'lib/c.js'), 'clean\n');
  assert.deepEqual(checkShippedNames(root, ['lib/a.js', 'lib/b.png', 'lib/c.js', 'lib/missing.js'], SAMPLE), ['lib/a.js:1: "acmeproxy"']);
});

test('sources: a workspace package\u2019s field and the environment variable add names; none configured is empty', () => {
  const repo = tempDir('shipped-names-repo-');
  assert.deepEqual(loadShippedNames({repoRoot: repo, env: {}}).names, [], 'no packages folder, no variable: no names');
  writeJson(path.join(repo, 'packages/plain/package.json'), {name: 'plain'});
  writeJson(path.join(repo, 'packages/ext/package.json'), {name: '@sample/ext', [NAMES_FIELD]: './names.json'});
  writeJson(path.join(repo, 'packages/ext/names.json'), {names: [{text: 'acmeproxy'}]});
  const extra = path.join(repo, 'extra.json');
  writeJson(extra, {names: [{text: 'zz-host'}]});
  const loaded = loadShippedNames({repoRoot: repo, env: {[NAMES_ENV]: extra}});
  assert.deepEqual(loaded.sources.map(entry => entry.source), ['@sample/ext (workspace package)', NAMES_ENV]);
  assert.deepEqual(loaded.names.map(name => name.text), ['acmeproxy', 'zz-host']);
});

test('sources fail closed: a path that leaves the package, an absolute path, bad JSON, a wrong shape', () => {
  const repo = tempDir('shipped-names-bad-');
  writeJson(path.join(repo, 'packages/ext/package.json'), {name: 'ext', [NAMES_FIELD]: '../outside.json'});
  assert.throws(() => namesSources({repoRoot: repo, env: {}}), /leaves the package/);
  writeJson(path.join(repo, 'packages/ext/package.json'), {name: 'ext', [NAMES_FIELD]: '/etc/names.json'});
  assert.throws(() => namesSources({repoRoot: repo, env: {}}), /relative path/);
  writeJson(path.join(repo, 'packages/ext/package.json'), {name: 'ext', [NAMES_FIELD]: './names.json'});
  fs.writeFileSync(path.join(repo, 'packages/ext/names.json'), '{not json');
  assert.throws(() => loadShippedNames({repoRoot: repo, env: {}}), /not readable JSON/);
  writeJson(path.join(repo, 'packages/ext/names.json'), {names: [{why: 'no text'}]});
  assert.throws(() => loadShippedNames({repoRoot: repo, env: {}}), /non-empty "text"/);
  assert.throws(() => readNames([], 'x'), /"names" list/);
});

test('the package as npm packs it carries none of the configured names', () => {
  const files = packedFiles();
  assert.ok(files.includes('platform/cli/index.js'), 'the pack list is the real one');
  assert.deepEqual(checkShippedNames(undefined, files, INTERNAL_NAMES), []);
});
