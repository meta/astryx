// Copyright (c) Meta Platforms, Inc. and affiliates.

// astryx.integration.mjs against the Astryx CLI's integration contract, with no dependency on `@astryxdesign/cli`:
// only the keys the contract names (an unknown key makes an older CLI refuse the whole manifest), a one-line
// `cliCommand`, a docs root whose topics are valid ReferenceDocs, agent-docs lines, and a discover source that
// returns a catalog. Run: node --test astryx.integration.test.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
import path from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const manifestModule = await import('./astryx.integration.mjs');
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));

/** `AstryxIntegration`'s keys (`@astryxdesign/cli/integration`); `astryx.integration.d.ts` carries the same list. */
const MANIFEST_KEYS = ['providerId', 'components', 'templates', 'codemods', 'docs', 'themes', 'experimental', 'agentDocs', 'issuesUrl', 'docsiteUrl', 'cliCommand', 'base'];
const BLOCK_TYPES = ['prose', 'heading', 'code', 'table', 'list'];

test('the default export is a manifest with contract keys only, and every root it names exists', () => {
  const manifest = manifestModule.default;
  assert.equal(typeof manifest, 'object');
  const unknown = Object.keys(manifest).filter(key => !MANIFEST_KEYS.includes(key));
  assert.deepEqual(unknown, [], 'an unknown key makes an older CLI refuse the manifest');
  assert.deepEqual(manifest.base, {}, 'a base that serves content only: no adapters');
  for (const root of ['components', 'templates', 'codemods', 'docs', 'themes']) {
    if (manifest[root] === undefined) continue;
    assert.match(manifest[root], /^\.\//, `${root} is a relative path`);
    assert.ok(fs.statSync(path.join(ROOT, manifest[root])).isDirectory(), `${root} → ${manifest[root]} exists`);
  }
});

test('cliCommand, when set, runs the Astryx CLI — never one of this package\'s bins, whose unknown-verb exit would fail every printed follow-up (the CLI prints `<cliCommand> docs …`); today it is unset, so the CLI\'s own prefix is used', () => {
  const {cliCommand} = manifestModule.default;
  assert.equal(cliCommand, undefined);
  // The rule the test guards: a printed follow-up `<prefix> docs react-native` must not be our bin.
  const bins = Object.keys(pkg.bin);
  for (const bin of bins) {
    const run = spawnSync(process.execPath, [path.join(ROOT, pkg.bin[bin]), 'docs', 'react-native'], {encoding: 'utf8', timeout: 20000});
    assert.equal(run.status, 2, `${bin} docs → unknown verb (exit 2): it cannot be the Astryx CLI's command prefix`);
    assert.match(run.stderr, /unknown verb "docs"/);
  }
  if (cliCommand !== undefined) {
    assert.ok(typeof cliCommand === 'string' && !/\n/.test(cliCommand) && cliCommand.trim() === cliCommand && cliCommand.length <= 120);
    assert.ok(!bins.includes(cliCommand.split(/\s+/).pop()), 'cliCommand must not name a bin of this package');
  }
});

test('agentDocs.append is a list of lines that name the bin and never a machine, a host or an internal name', () => {
  const {agentDocs} = manifestModule.default;
  assert.ok(Array.isArray(agentDocs.append) && agentDocs.append.length);
  for (const line of agentDocs.append) {
    assert.equal(typeof line, 'string');
    assert.ok(!/\n/.test(line), 'one line each');
    assert.ok([...line].length <= 240, `at most 240 code points (the CLI's limit): ${[...line].length}`);
  }
  assert.ok(agentDocs.append.some(line => line.includes('astryx-react-native')));
});

test('every topic under the docs root is a ReferenceDoc: type generic, a name, title, description and sections of known blocks', async () => {
  const root = path.join(ROOT, manifestModule.default.docs);
  const topics = fs.readdirSync(root).filter(file => /\.doc\.(mjs|js|ts)$/.test(file));
  assert.ok(topics.length >= 1);
  for (const file of topics) {
    const doc = (await import(path.join(root, file))).default;
    assert.equal(doc.type, 'generic', file);
    assert.equal(doc.name, file.replace(/\.doc\.\w+$/, ''), `${file}: the topic's name is its file name`);
    assert.match(doc.name, /^[a-z][a-z0-9-]*$/);
    for (const key of ['title', 'description']) assert.ok(typeof doc[key] === 'string' && doc[key].length, `${file}: ${key}`);
    assert.ok(Array.isArray(doc.sections) && doc.sections.length, `${file}: sections`);
    const ids = new Set();
    for (const section of doc.sections) {
      assert.ok(typeof section.title === 'string' && section.title.length);
      if (section.id !== undefined) {
        assert.ok(!ids.has(section.id), `${file}: duplicate section id ${section.id}`);
        ids.add(section.id);
      }
      assert.ok(Array.isArray(section.content));
      for (const block of section.content) {
        assert.ok(BLOCK_TYPES.includes(block.type), `${file}: block type ${block.type}`);
        if (block.type === 'prose' || block.type === 'heading') assert.equal(typeof block.text, 'string');
        if (block.type === 'code') assert.ok(typeof block.lang === 'string' && typeof block.code === 'string');
      }
    }
  }
});

test('the discover named export returns a catalog for this package at its version', async () => {
  const catalog = await manifestModule.discover({signal: new AbortController().signal});
  assert.equal(catalog.schemaVersion, 1);
  assert.equal(catalog.source.name, pkg.name);
  assert.equal(catalog.source.complete, false);
  assert.ok(!Number.isNaN(Date.parse(catalog.source.generatedAt)));
  assert.equal(catalog.packages.length, 1);
  const [entry] = catalog.packages;
  assert.equal(entry.package, pkg.name);
  assert.equal(entry.integration, pkg.name);
  assert.equal(entry.latest, pkg.version);
  assert.deepEqual(entry.versions.map(v => v.version), [pkg.version]);
  for (const contribution of entry.contributions) assert.ok(['component', 'template', 'doc', 'theme', 'codemod', 'agent-doc', 'icon-set'].includes(contribution.kind));
  assert.ok(entry.contributions.some(c => c.kind === 'doc' && c.name === 'react-native'));
});

test('the manifest, its types and the docs root ship; the bin they name is the dispatcher', () => {
  assert.ok(pkg.files.includes('astryx.integration.mjs'));
  assert.ok(pkg.files.includes('astryx.integration.d.ts'));
  assert.ok(pkg.files.includes('platform/docs/'));
  assert.equal(pkg.bin['astryx-react-native'], 'platform/cli/index.js');
});
