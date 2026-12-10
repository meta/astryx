// Copyright (c) Meta Platforms, Inc. and affiliates.

// The command line's dispatcher (platform/cli/index.js): the verb list, --version, every verb's --help, and the error
// paths with their exit codes (2 usage, 3 environment, 1 a verb's failure). Run: node --test platform/cli/.
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {test} = require('node:test');

const cli = require('./index');
const {EXIT, UsageError, EnvironmentError, captureIo} = require('./io');
const {constantLiteral} = require('./literalData');

const fakeVerb = (name, run) => ({name, summary: `the ${name} verb`, usage: `Usage: ${name} [--flag]\n`, run});

test('the verb folder registers every verb module, in the documented order', () => {
  const verbs = cli.loadVerbs();
  assert.ok(verbs.has('shell'));
  for (const verb of verbs.values()) {
    assert.equal(typeof verb.summary, 'string');
    assert.match(verb.usage, new RegExp(`^Usage: ${verb.name}\\b`), `${verb.name}: usage starts with its own usage line`);
    assert.equal(typeof verb.run, 'function');
  }
  const names = [...verbs.keys()];
  const ordered = names.filter(name => cli.VERB_ORDER.includes(name));
  assert.deepEqual(ordered, cli.VERB_ORDER.filter(name => names.includes(name)), 'the list follows VERB_ORDER');
});

test('a verb module must export the contract and be named as its file; a run loads only the verb it names', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-cli-'));
  fs.writeFileSync(path.join(dir, 'good.js'), 'module.exports = {name: "good", summary: "s", usage: "Usage: good\\n", run: (argv, io) => { io.stdout.write(argv.join(" ")); return 0; }};');
  fs.writeFileSync(path.join(dir, 'good.test.cjs'), 'throw new Error("tests are not verbs")');
  assert.deepEqual([...cli.loadVerbs(dir).keys()], ['good']);
  fs.writeFileSync(path.join(dir, 'bad.js'), 'module.exports = {name: "bad", summary: "s"};');
  assert.throws(() => cli.loadVerbs(dir), /verbs\/bad\.js exports no usage/);
  // The broken module is not loaded by a run of another verb, nor by --version.
  let io = captureIo();
  assert.equal(await cli.main(['good', 'x'], io, {dir}), EXIT.OK);
  assert.equal(io.out, 'x');
  io = captureIo();
  assert.equal(await cli.main(['--version'], io, {dir}), EXIT.OK);
  io = captureIo();
  assert.equal(await cli.main(['bad'], io, {dir}).catch(error => error.message), `astryx-react-native: verbs/bad.js exports no usage`, 'running the broken verb itself reports it');
  assert.equal(cli.loadVerb('../index', dir), null, 'a verb name is a file name in the folder, never a path');
  assert.equal(cli.loadVerb('nope', dir), null);
  fs.unlinkSync(path.join(dir, 'bad.js'));
  fs.writeFileSync(path.join(dir, 'misnamed.js'), 'module.exports = {name: "other", summary: "s", usage: "u", run: () => 0};');
  assert.throws(() => cli.loadVerbs(dir), /named "other"; the verb is its file name/);
});

test('--help lists the verbs; no verb is a usage error on stderr; help <verb> is the verb\'s help', async () => {
  const io = captureIo();
  assert.equal(await cli.main(['--help'], io), EXIT.OK);
  assert.match(io.out, /^Usage: astryx-react-native <verb> \[flags\]/);
  assert.match(io.out, /\n  shell\s+write or check/);
  assert.match(io.out, /--version/);

  const none = captureIo();
  assert.equal(await cli.main([], none), EXIT.USAGE);
  assert.equal(none.out, '');
  assert.match(none.err, /^Usage: astryx-react-native <verb>/);

  const help = captureIo();
  assert.equal(await cli.main(['help', 'shell'], help), EXIT.OK);
  assert.match(help.out, /^Usage: shell \[--platform ios\|android\]/);
});

test('--version prints the package version, the constant the platform reports', async () => {
  const io = captureIo();
  assert.equal(await cli.main(['--version'], io), EXIT.OK);
  const version = require('../../package.json').version;
  assert.equal(io.out, `${version}\n`);
  // The constant read as a data literal (either quoting, wrapped or not).
  const constant = constantLiteral(fs.readFileSync(path.join(__dirname, '../src/packageVersion.ts'), 'utf8'), 'PLATFORM_PACKAGE_VERSION');
  assert.equal(version, constant);
});

test('every registered verb answers --help with its usage and exit 0, without running', async () => {
  for (const verb of cli.loadVerbs().values()) {
    for (const flag of ['--help', '-h']) {
      const io = captureIo({cwd: os.tmpdir(), env: {}});
      assert.equal(await cli.main([verb.name, flag], io), EXIT.OK, `${verb.name} ${flag}`);
      assert.equal(io.out, verb.usage);
      assert.equal(io.err, '');
    }
  }
});

test('an unknown verb names it and lists the verbs, exit 2', async () => {
  const io = captureIo();
  assert.equal(await cli.main(['frobnicate'], io), EXIT.USAGE);
  assert.match(io.err, /^astryx-react-native: unknown verb "frobnicate"\n\nUsage: astryx-react-native <verb>/);
  assert.match(io.err, /\n  shell\s/);
  assert.equal(io.out, '');
});

test('a verb\'s errors map to exit codes: UsageError 2 with its usage, EnvironmentError 3, anything else 1', async () => {
  const verbs = new Map([
    ['usage', fakeVerb('usage', () => { throw new UsageError('--flag needs a value'); })],
    ['env', fakeVerb('env', async () => { throw new EnvironmentError('Xcode is not installed'); })],
    ['boom', fakeVerb('boom', () => { throw new Error('the generator failed'); })],
    ['code', fakeVerb('code', async () => 1)],
    ['ok', fakeVerb('ok', (argv, io) => { io.stdout.write(`ran ${argv.join(' ')}\n`); })],
  ].map(([name, verb]) => [name, verb]));

  let io = captureIo();
  assert.equal(await cli.main(['usage', '--flag'], io, {verbs}), EXIT.USAGE);
  assert.equal(io.err, 'usage: --flag needs a value\n\nUsage: usage [--flag]\n');

  io = captureIo();
  assert.equal(await cli.main(['env'], io, {verbs}), EXIT.ENVIRONMENT);
  assert.equal(io.err, 'env: Xcode is not installed\n');

  io = captureIo();
  assert.equal(await cli.main(['boom'], io, {verbs}), EXIT.FAILURE);
  assert.equal(io.err, 'boom: the generator failed\n');

  io = captureIo();
  assert.equal(await cli.main(['code'], io, {verbs}), 1);

  io = captureIo();
  assert.equal(await cli.main(['ok', '--a', 'b'], io, {verbs}), EXIT.OK, 'a run returning nothing is 0');
  assert.equal(io.out, 'ran --a b\n');
  assert.equal(io.err, '');

  io = captureIo();
  assert.equal(await cli.main(['--help'], io, {verbs}), EXIT.OK);
  assert.deepEqual(io.out.match(/^  (\w+)\s{2,}the/gm).map(line => line.trim().split(/\s/)[0]), ['usage', 'env', 'boom', 'code', 'ok'], 'the list keeps the folder order (VERB_ORDER first)');
});

test('--help after a `--` belongs to the verb: it reaches run instead of printing the usage', async () => {
  const seen = [];
  const verbs = new Map([['tool', fakeVerb('tool', argv => { seen.push(argv); return 0; })]]);
  let io = captureIo();
  assert.equal(await cli.main(['tool', '--', '--help'], io, {verbs}), EXIT.OK);
  assert.deepEqual(seen, [['--', '--help']]);
  assert.equal(io.out, '');
  io = captureIo();
  assert.equal(await cli.main(['tool', 'run', '--', '-h', 'x'], io, {verbs}), EXIT.OK);
  assert.deepEqual(seen[1], ['run', '--', '-h', 'x']);
  io = captureIo();
  assert.equal(await cli.main(['tool', '--help', '--', 'x'], io, {verbs}), EXIT.OK, 'before the -- it is ours');
  assert.equal(io.out, 'Usage: tool [--flag]\n');
  assert.equal(seen.length, 2);
});

test('shell under the frame: a usage error is the verb\'s own exit 2 with its usage, and the older entry point is the same code', async () => {
  const io = captureIo({cwd: os.tmpdir()});
  assert.equal(await cli.main(['shell', '--bogus'], io), EXIT.USAGE);
  assert.match(io.err, /^shell: unknown argument --bogus\n\nUsage: shell/);
  const legacy = require('../shell/cli');
  const verb = require('./verbs/shell');
  assert.equal(legacy.main, verb.main);
  assert.equal(legacy.parse, verb.parse);
  assert.equal(legacy.USAGE, verb.USAGE);
  // The verb's run keeps the older entry point's contract: an error the generator throws (a manifest error) is exit 2.
  const thrown = captureIo({cwd: os.tmpdir()});
  assert.equal(await cli.main(['shell', '--app', os.tmpdir()], thrown), EXIT.USAGE);
  assert.match(thrown.err, /^@astryxdesign\/react-native shell: /);
});

test('io: every member a verb may read exists on the real io and on the fake, and the fake is inert', async () => {
  const {defaultIo} = require('./io');
  const MEMBERS = ['stdout', 'stderr', 'cwd', 'env', 'platform', 'arch', 'nodeVersion', 'homedir', 'networkInterfaces', 'spawnSync', 'spawn', 'fetch', 'portFree', 'now', 'sleep', 'onSignal'];
  const real = defaultIo();
  const fake = captureIo({cwd: '/x', homedir: '/h', env: {A: '1'}, platform: 'linux', arch: 'arm64', nodeVersion: 'v22.13.0'});
  for (const member of MEMBERS) {
    assert.ok(member in real, `defaultIo.${member}`);
    assert.ok(member in fake, `captureIo.${member}`);
  }
  assert.equal(typeof real.cwd, 'function');
  assert.equal(fake.cwd(), '/x');
  assert.equal(fake.homedir(), '/h');
  assert.deepEqual([fake.platform, fake.arch, fake.nodeVersion, fake.env.A], ['linux', 'arm64', 'v22.13.0', '1']);
  assert.equal(fake.now(), 0);
  await fake.sleep(1000); // returns at once
  assert.deepEqual(fake.networkInterfaces(), {});
  assert.equal(await fake.portFree(8081), true);
  assert.equal(fake.spawnSync('xcodebuild', ['-version']).status, 1);
  assert.throws(() => fake.spawn('metro'), /no tools/);
  await assert.rejects(fake.fetch('http://localhost'), /no network/);
  const seen = [];
  const off = fake.onSignal(signal => seen.push(signal));
  fake.signal('SIGINT');
  off();
  fake.signal('SIGTERM');
  assert.deepEqual(seen, ['SIGINT']);
  const stop = real.onSignal(() => {});
  stop(); // registers and unregisters without leaving a listener behind
});

test('the package bin is the dispatcher, and it answers --version and an unknown verb as a process', () => {
  const pkg = require('../../package.json');
  assert.equal(pkg.bin['astryx-react-native'], 'platform/cli/index.js');
  assert.ok(pkg.files.includes('platform/cli/'), 'the cli ships');
  // An extension package imports the io contract (and may embed the dispatcher) through the package's exports.
  assert.equal(pkg.exports['./cli/io'], './platform/cli/io.js');
  assert.equal(pkg.exports['./cli'], './platform/cli/index.js');
  for (const target of [pkg.exports['./cli/io'], pkg.exports['./cli']]) assert.ok(fs.existsSync(path.join(__dirname, '../..', target)));
  const {spawnSync} = require('node:child_process');
  const entry = path.join(__dirname, 'index.js');
  const version = spawnSync(process.execPath, [entry, '--version'], {encoding: 'utf8'});
  assert.equal(version.status, 0);
  assert.equal(version.stdout, `${pkg.version}\n`);
  const unknown = spawnSync(process.execPath, [entry, 'nope'], {encoding: 'utf8'});
  assert.equal(unknown.status, EXIT.USAGE);
  assert.match(unknown.stderr, /unknown verb "nope"/);
  const shellHelp = spawnSync(process.execPath, [path.join(__dirname, '../shell/cli.js'), '--help'], {encoding: 'utf8'});
  assert.equal(shellHelp.status, 0);
  assert.match(shellHelp.stdout, /^Usage: shell/);
});
