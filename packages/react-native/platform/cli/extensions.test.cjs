// Copyright (c) Meta Platforms, Inc. and affiliates.

// Extension packages (platform/cli/extensions.js + the dispatcher): an app's declared dependency with an `astryxCli`
// field adds verbs after the built-ins; a built-in is never shadowed; a bad field, a clash or a broken module is a
// note on stderr and the rest still loads. Run: node --test platform/cli/extensions.test.cjs.
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {test} = require('node:test');

const cli = require('./index');
const extensions = require('./extensions');
const {captureIo, EXIT} = require('./io');

/** An app folder declaring `packages` as dependencies, each installed under node_modules with the given package.json and verb files. */
function app(packages, {field = 'dependencies', nested = false} = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-ext-'));
  const appDir = nested ? path.join(root, 'workspace', 'app') : root;
  fs.mkdirSync(appDir, {recursive: true});
  fs.writeFileSync(path.join(appDir, 'package.json'), JSON.stringify({name: 'app', private: true, [field]: Object.fromEntries(Object.keys(packages).map(name => [name, '*']))}));
  for (const [name, spec] of Object.entries(packages)) {
    // A hoisted install lands at the workspace root when `nested`; the app resolves it by walking up.
    const dir = path.join(nested ? root : appDir, 'node_modules', ...name.split('/'));
    fs.mkdirSync(path.join(dir, 'cli'), {recursive: true});
    fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({name, version: '1.0.0', ...(spec.field === undefined ? {astryxCli: {apiVersion: 1, verbs: './cli'}} : spec.field === null ? {} : {astryxCli: spec.field})}));
    for (const [verb, source] of Object.entries(spec.verbs ?? {})) fs.writeFileSync(path.join(dir, 'cli', `${verb}.js`), source);
  }
  return appDir;
}

const verbSource = (name, body = 'io.stdout.write(`${argv.join(" ")}`); return 0;') => `module.exports = {name: ${JSON.stringify(name)}, summary: 'the ${name} verb', usage: 'Usage: ${name} [args]\\n', run(argv, io) { ${body} }};`;

test('an extension package is found among the app\'s declared dependencies, by field, walking up to a hoisted install', () => {
  for (const field of extensions.DEPENDENCY_FIELDS) {
    const dir = app({'@acme/astryx-ext': {verbs: {hello: verbSource('hello')}}}, {field});
    const found = extensions.findExtensions(dir);
    assert.equal(found.length, 1, field);
    assert.equal(found[0].name, '@acme/astryx-ext');
    assert.deepEqual(found[0].problems, []);
    assert.deepEqual(extensions.extensionVerbNames(found[0]), ['hello']);
  }
  const hoisted = app({'@acme/astryx-ext': {verbs: {hello: verbSource('hello')}}}, {nested: true});
  assert.equal(extensions.findExtensions(hoisted).length, 1, 'node_modules above the app');
  assert.equal(extensions.findExtensions(path.join(hoisted, 'src', 'deep')).length, 1, 'from a folder inside the app');
  assert.deepEqual(extensions.findExtensions(os.tmpdir()), [], 'no package.json above: no extensions');
});

test('a dependency without the field, an undeclared package, and a transitive one are not extensions', () => {
  const dir = app({plain: {field: null}});
  // An installed package the app does not declare, and a dependency of a dependency, both with the field.
  for (const name of ['undeclared', 'plain/node_modules/transitive']) {
    fs.mkdirSync(path.join(dir, 'node_modules', name, 'cli'), {recursive: true});
    fs.writeFileSync(path.join(dir, 'node_modules', name, 'package.json'), JSON.stringify({name: path.basename(name), astryxCli: {apiVersion: 1, verbs: './cli'}}));
  }
  assert.deepEqual(extensions.findExtensions(dir), []);
});

test('a malformed field is reported with the package named and loads nothing', () => {
  const cases = [
    [{apiVersion: 2, verbs: './cli'}, /apiVersion" is 2; this .* needs 1/],
    [{apiVersion: 1}, /"astryxCli.verbs" must be a relative folder/],
    [{apiVersion: 1, verbs: '../outside'}, /must be a relative folder inside the package/],
    [{apiVersion: 1, verbs: '/abs'}, /must be a relative folder inside the package/],
    [{apiVersion: 1, verbs: './missing'}, /is not a folder in the installed package/],
    ['./cli', /must be an object/],
  ];
  for (const [field, message] of cases) {
    const dir = app({ext: {field, verbs: {x: verbSource('x')}}});
    const [found] = extensions.findExtensions(dir);
    assert.equal(found.verbsDir, null);
    assert.match(found.problems.join('; '), message, JSON.stringify(field));
    assert.deepEqual(extensions.extensionVerbNames(found), []);
  }
});

test('extension verbs run through the dispatcher, list under their package after the built-ins, and never shadow a built-in', async () => {
  const dir = app({
    '@acme/astryx-ext': {verbs: {hello: verbSource('hello'), shell: verbSource('shell', 'return 0;')}},
    zeta: {verbs: {zed: verbSource('zed', 'throw new (require(process.env.ASTRYX_IO_PATH).EnvironmentError)("no zed tool");')}},
  });
  process.env.ASTRYX_IO_PATH = path.join(__dirname, 'io.js');
  let io = captureIo({cwd: dir});
  assert.equal(await cli.main(['hello', 'a', 'b'], io), EXIT.OK);
  assert.equal(io.out, 'a b');
  assert.equal(io.err, 'astryx-react-native: @acme/astryx-ext: verb "shell" is a built-in verb; it is not loaded\n');

  io = captureIo({cwd: dir});
  assert.equal(await cli.main(['--help'], io), EXIT.OK);
  const lines = io.out.split('\n');
  const builtIns = lines.indexOf(lines.find(line => /^ {2}shell\s/.test(line)));
  const header = lines.indexOf('  from @acme/astryx-ext:');
  assert.ok(builtIns !== -1 && header > builtIns, 'extensions list after the built-ins');
  assert.match(lines[header + 1], /^ {2}hello\s+the hello verb$/);
  assert.match(io.out, /\n {2}from zeta:\n {2}zed\s+the zed verb\n/);
  assert.ok(!/shell\s+the shell verb/.test(io.out), 'the refused shell is not listed');

  io = captureIo({cwd: dir});
  assert.equal(await cli.main(['hello', '--help'], io), EXIT.OK);
  assert.equal(io.out, 'Usage: hello [args]\n');

  io = captureIo({cwd: dir});
  assert.equal(await cli.main(['zed'], io), EXIT.ENVIRONMENT, 'an extension verb\'s errors map like a built-in\'s');
  assert.match(io.err, /zed: no zed tool\n$/);

  io = captureIo({cwd: dir});
  assert.equal(await cli.main(['shell', '--help'], io), EXIT.OK);
  assert.match(io.out, /^Usage: shell \[--platform/, 'the built-in shell answers, not the extension\'s');

  io = captureIo({cwd: dir});
  assert.equal(await cli.main(['hello'], io, {extensions: false}), EXIT.USAGE, 'extensions can be turned off for a run');
  delete process.env.ASTRYX_IO_PATH;
});

test('two extensions with the same verb: the first by package name wins and the other is reported; a broken module is a note', async () => {
  const dir = app({
    beta: {verbs: {dup: verbSource('dup', 'io.stdout.write("beta"); return 0;')}},
    alpha: {verbs: {dup: verbSource('dup', 'io.stdout.write("alpha"); return 0;'), broken: 'module.exports = {name: "broken"};'}},
  });
  const io = captureIo({cwd: dir});
  assert.equal(await cli.main(['dup'], io), EXIT.OK);
  assert.equal(io.out, 'alpha');
  assert.equal(io.err, 'astryx-react-native: alpha: verbs/broken.js exports no summary; it is not loaded\nastryx-react-native: beta: verb "dup" is already provided by alpha; it is not loaded\n');
});

test('an app with no extensions prints no note, and a run outside any app still works', async () => {
  const dir = app({});
  let io = captureIo({cwd: dir});
  assert.equal(await cli.main(['--help'], io), EXIT.OK);
  assert.equal(io.err, '');
  assert.ok(!/^ {2}from /m.test(io.out), 'no extension header');
  io = captureIo({cwd: os.tmpdir()});
  assert.equal(await cli.main(['--version'], io), EXIT.OK);
});
