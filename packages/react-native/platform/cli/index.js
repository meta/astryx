#!/usr/bin/env node
// Copyright (c) Meta Platforms, Inc. and affiliates.

// The package's command line, `astryx-react-native <verb> [flags]` (`npx @astryxdesign/react-native <verb> …`): one
// dispatcher, one module per verb under verbs/<verb>.js. A verb module exports `{name, summary, usage, run(argv, io)}`:
// `name` is its word on the command line (the file's name), `summary` one line for the verb list, `usage` its --help
// text, and `run` takes the arguments after the verb plus the io (io.js) and returns the exit code (or a promise of it).
// The dispatcher discovers verbs from the folder, so adding one is adding its file; VERB_ORDER only sorts the list.
// A run loads the one verb it names (a broken verb module never breaks --version or another verb); the list and
// --help load them all. Another package adds verbs with an `astryxCli` field in its package.json (extensions.js):
// they list after the built-ins under the package's name and never shadow one.
//
// Exit codes: 0 done, 1 the verb failed (its own check or an error), 2 usage (unknown verb or flag; the message names
// the verbs or the verb's usage), 3 the machine lacks what the verb needs (io.js EnvironmentError). A verb throws a
// bare message; the dispatcher prints it as `<verb>: <message>`. `--help` after a `--` belongs to the verb (it reaches
// `run`, for a tool the verb wraps); before it, the dispatcher answers with the verb's usage.
'use strict';

const fs = require('fs');
const path = require('path');

const {EXIT, UsageError, defaultIo} = require('./io');
const extensions = require('./extensions');

const BIN = 'astryx-react-native';
const VERBS_DIR = path.join(__dirname, 'verbs');
/** The order the verb list prints in (a developer's path through them); a verb not named here follows alphabetically. */
const VERB_ORDER = ['create', 'shell', 'run', 'apply', 'preview', 'doctor'];

/** The package's version: its package.json `version` (platform/src/packageVersion.ts holds the same constant for the app). */
function packageVersion() {
  return require('../../package.json').version;
}

const VERB_FILE = /^[a-z][a-z0-9-]*\.js$/;

/** The names of the verb modules in `dir` (not the tests), in VERB_ORDER then alphabetically. */
function verbNames(dir = VERBS_DIR) {
  const names = fs.readdirSync(dir).filter(file => VERB_FILE.test(file)).map(file => file.slice(0, -3));
  return names.sort((a, b) => {
    const [ia, ib] = [VERB_ORDER.indexOf(a), VERB_ORDER.indexOf(b)];
    if (ia !== -1 || ib !== -1) return (ia === -1 ? VERB_ORDER.length : ia) - (ib === -1 ? VERB_ORDER.length : ib) || a.localeCompare(b);
    return a.localeCompare(b);
  });
}

/** One verb module, checked against the contract; null when `dir` has no such verb. `owner` names the folder in a message. */
function loadVerb(name, dir = VERBS_DIR, owner = BIN) {
  if (!VERB_FILE.test(`${name}.js`) || !fs.existsSync(path.join(dir, `${name}.js`))) return null;
  const verb = require(path.join(dir, `${name}.js`));
  for (const key of ['name', 'summary', 'usage', 'run']) if (!(key in verb)) throw new Error(`${owner}: verbs/${name}.js exports no ${key}`);
  if (verb.name !== name) throw new Error(`${owner}: verbs/${name}.js is named ${JSON.stringify(verb.name)}; the verb is its file name`);
  return verb;
}

/** Every verb module in verbs/, in list order. */
function loadVerbs(dir = VERBS_DIR) {
  return new Map(verbNames(dir).map(name => [name, loadVerb(name, dir)]));
}

/**
 * The extension packages' verbs for a run started in `cwd`: `{verbs: Map<name, verb & {package}>, notes: string[]}`.
 * `builtIn` is the set of names that cannot be taken; a clash, a bad field or a broken module becomes a note the
 * dispatcher prints to stderr, and the rest still load.
 */
function loadExtensionVerbs(cwd, builtIn) {
  const verbs = new Map();
  const notes = [];
  for (const extension of extensions.findExtensions(cwd)) {
    for (const problem of extension.problems) notes.push(`${extension.name}: ${problem}; its verbs are not loaded`);
    for (const name of extensions.extensionVerbNames(extension)) {
      if (builtIn.has(name)) {
        notes.push(`${extension.name}: verb "${name}" is a built-in verb; it is not loaded`);
        continue;
      }
      if (verbs.has(name)) {
        notes.push(`${extension.name}: verb "${name}" is already provided by ${verbs.get(name).package}; it is not loaded`);
        continue;
      }
      try {
        verbs.set(name, Object.assign(Object.create(loadVerb(name, extension.verbsDir, extension.name)), {package: extension.name}));
      } catch (error) {
        notes.push(`${error.message}; it is not loaded`);
      }
    }
  }
  return {verbs, notes};
}

function usage(verbs, extensionVerbs = new Map()) {
  const width = Math.max(...[...verbs.keys(), ...extensionVerbs.keys()].map(name => name.length), 7);
  const lines = [...verbs.values()].map(verb => `  ${verb.name.padEnd(width)}  ${verb.summary}`);
  const byPackage = new Map();
  for (const verb of extensionVerbs.values()) byPackage.set(verb.package, [...(byPackage.get(verb.package) ?? []), verb]);
  for (const [name, list] of byPackage) {
    lines.push('', `  from ${name}:`);
    for (const verb of list) lines.push(`  ${verb.name.padEnd(width)}  ${verb.summary}`);
  }
  return `Usage: ${BIN} <verb> [flags]\n\n${lines.join('\n')}\n\n  ${BIN} <verb> --help   the verb's flags\n  ${BIN} --version       the package version\n`;
}

/**
 * Runs the command line (the arguments after the program) against `io`; resolves to the exit code and never throws:
 * an error a verb lets through is printed to io.stderr as `<verb>: <message>` and becomes its exit code.
 */
async function main(argv, io = defaultIo(), {verbs = null, dir = VERBS_DIR, extensions: withExtensions = true} = {}) {
  const all = () => verbs ?? loadVerbs(dir);
  const builtInNames = () => new Set(verbs ? verbs.keys() : verbNames(dir));
  let loaded = null;
  const fromExtensions = () => {
    if (!withExtensions) return {verbs: new Map(), notes: []};
    if (!loaded) {
      loaded = loadExtensionVerbs(io.cwd(), builtInNames());
      for (const note of loaded.notes) io.stderr.write(`${BIN}: ${note}\n`);
    }
    return loaded;
  };
  const one = name => (verbs ? verbs.get(name) ?? null : loadVerb(name, dir)) ?? fromExtensions().verbs.get(name) ?? null;
  const [word, ...rest] = argv;
  if (word === undefined || word === '--help' || word === '-h' || word === 'help') {
    if (word === 'help' && rest.length) return main([rest[0], '--help'], io, {verbs, dir, extensions: withExtensions});
    (word === undefined ? io.stderr : io.stdout).write(usage(all(), fromExtensions().verbs));
    return word === undefined ? EXIT.USAGE : EXIT.OK;
  }
  if (word === '--version' || word === '-v') {
    io.stdout.write(`${packageVersion()}\n`);
    return EXIT.OK;
  }
  const verb = one(word);
  if (!verb) {
    io.stderr.write(`${BIN}: unknown verb ${JSON.stringify(word)}\n\n${usage(all(), fromExtensions().verbs)}`);
    return EXIT.USAGE;
  }
  // `--help` before a `--` is ours; after it, the verb's (a wrapped tool's own help).
  const own = rest.includes('--') ? rest.slice(0, rest.indexOf('--')) : rest;
  if (own.includes('--help') || own.includes('-h')) {
    io.stdout.write(verb.usage);
    return EXIT.OK;
  }
  try {
    const code = await verb.run(rest, io);
    return Number.isInteger(code) ? code : EXIT.OK;
  } catch (error) {
    const code = Number.isInteger(error?.exitCode) ? error.exitCode : EXIT.FAILURE;
    io.stderr.write(`${verb.name}: ${error?.message ?? error}\n`);
    if (error instanceof UsageError || code === EXIT.USAGE) io.stderr.write(`\n${verb.usage}`);
    return code;
  }
}

if (require.main === module) {
  main(process.argv.slice(2)).then(
    code => process.exit(code),
    error => {
      process.stderr.write(`${BIN}: ${error?.stack ?? error}\n`);
      process.exit(EXIT.FAILURE);
    },
  );
}

module.exports = {main, loadVerbs, loadVerb, loadExtensionVerbs, verbNames, usage, packageVersion, BIN, VERB_ORDER, EXIT};
