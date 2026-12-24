// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Door conformance (spec AST-081 FR1), shared by the three test files,
 * one per folder: every command example, run through the bin and through the
 * host entry, gives the same exit status, output, and file changes.
 *
 * Each run is a child process with its own copy of the folder, its own home
 * folder, and its own per-user cache. The package registry is unreachable,
 * notices are off, and fetch answers only the pinned blog feed
 * (door-network.mjs), so no run reaches the network and a blog example reads
 * the same feed through both doors. Output is compared once each
 * run's own folders read as placeholders. Neither door is given a command
 * name, so FR5's command names are the same through both, and no line FR5 or
 * FR6 lets differ prints.
 *
 * @input the command docs' examples
 * @output `describeDoorConformance(folder)`, one folder's tests
 * @position packages/cli/test-utils; each host/door-conformance.*.test.mjs calls
 *   it once
 */

import {spawn} from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {afterAll, beforeAll, describe, expect, it} from 'vitest';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CLI_ROOT = path.resolve(HERE, '..');
const CORE_ROOT = path.resolve(CLI_ROOT, '../core');
const BIN = path.join(CLI_ROOT, 'clients', 'cli', 'bin', 'astryx.mjs');
const HOST_URL = pathToFileURL(path.join(CLI_ROOT, 'host', 'index.mjs')).href;
const NETWORK_URL = pathToFileURL(path.join(HERE, 'door-network.mjs')).href;
const COMMANDS = path.join(CLI_ROOT, 'clients', 'cli', 'commands');
const VERSION = JSON.parse(
  fs.readFileSync(path.join(CLI_ROOT, 'package.json'), 'utf8'),
).version;
const [MAJOR, MINOR] = VERSION.split('.').map(Number);
const PREVIOUS_MINOR = `${MAJOR}.${Math.max(MINOR - 1, 0)}.0`;
/** How long one run may take before it counts as hung. */
const RUN_TIMEOUT_MS = 90_000;

/**
 * Split an example's command line the way a shell would, quotes included.
 * @param {string} line
 * @returns {string[]}
 */
function splitArgs(line) {
  const out = [];
  let current = '';
  let quote = null;
  let started = false;
  for (const ch of line) {
    if (quote) {
      if (ch === quote) quote = null;
      else current += ch;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
      started = true;
    } else if (/\s/.test(ch)) {
      if (current || started) out.push(current);
      current = '';
      started = false;
    } else {
      current += ch;
    }
  }
  if (current || started) out.push(current);
  return out;
}

/** @returns {Promise<Array<{cli: string, argv: string[]}>>} every distinct command example */
async function commandExamples() {
  /** @type {Map<string, string[]>} */
  const byLine = new Map();
  for (const name of fs.readdirSync(COMMANDS).sort()) {
    if (!name.endsWith('.doc.mjs')) continue;
    const {doc} = await import(pathToFileURL(path.join(COMMANDS, name)).href);
    if (doc?.type !== 'command') continue;
    for (const example of doc.examples ?? []) {
      const words = splitArgs(example.cli);
      byLine.set(example.cli, words[0] === 'astryx' ? words.slice(1) : words);
    }
  }
  return [...byLine].map(([cli, argv]) => ({cli, argv}));
}

/**
 * @param {string} file
 * @param {unknown} value
 */
function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), {recursive: true});
  fs.writeFileSync(file, JSON.stringify(value, null, 2) + '\n');
}

/** The folders every example runs in, each set up fresh for each run. */
const FOLDERS = {
  'an empty folder': () => {},
  /** @param {string} dir */
  'a project on the current minor': dir => {
    writeJson(path.join(dir, 'package.json'), {
      name: 'app',
      private: true,
      dependencies: {'@astryxdesign/core': VERSION},
    });
    const scope = path.join(dir, 'node_modules', '@astryxdesign');
    fs.mkdirSync(scope, {recursive: true});
    fs.symlinkSync(CORE_ROOT, path.join(scope, 'core'), 'dir');
  },
  /** @param {string} dir */
  'a project on the previous minor': dir => {
    writeJson(path.join(dir, 'package.json'), {
      name: 'app',
      private: true,
      dependencies: {'@astryxdesign/core': PREVIOUS_MINOR},
    });
    writeJson(
      path.join(dir, 'node_modules', '@astryxdesign', 'core', 'package.json'),
      {name: '@astryxdesign/core', version: PREVIOUS_MINOR},
    );
  },
};

/** Run folders not yet removed: a run removes its own once it has read it. */
/** @type {Set<string>} */
const bases = new Set();

/**
 * Every file under `root`, skipping node_modules, by path relative to `base`.
 * @param {string} root
 * @param {string} base
 * @param {Map<string, string>} into
 */
function readTree(root, base, into = new Map()) {
  if (!fs.existsSync(root)) return into;
  for (const entry of fs.readdirSync(root, {withFileTypes: true})) {
    const file = path.join(root, entry.name);
    if (entry.isDirectory() && entry.name !== 'node_modules') {
      readTree(file, base, into);
    } else if (entry.isFile()) {
      into.set(path.relative(base, file), fs.readFileSync(file, 'utf8'));
    }
  }
  return into;
}

/**
 * Run one example through one door in a fresh copy of a folder.
 * @param {'bin' | 'host entry'} door
 * @param {string[]} argv
 * @param {(dir: string) => void} setUp
 * @returns {Promise<{status: number | null, signal: string | null, timedOut: boolean, stdout: string, stderr: string, changes: Record<string, string | null>}>}
 */
async function runThrough(door, argv, setUp) {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-door-'));
  bases.add(base);
  const dir = path.join(base, 'app');
  const home = path.join(base, 'home');
  fs.mkdirSync(dir);
  fs.mkdirSync(home);
  setUp(dir);
  const read = () => readTree(home, base, readTree(dir, base));
  const before = read();
  const args =
    door === 'bin'
      ? ['--import', NETWORK_URL, BIN, ...argv]
      : [
          '--import',
          NETWORK_URL,
          '--input-type=module',
          '-e',
          `import {runHostedCli} from ${JSON.stringify(HOST_URL)};\n` +
            `const result = await runHostedCli({argv: ${JSON.stringify(argv)}, cwd: process.cwd()});\n` +
            'process.exitCode = result.status;\n',
        ];
  const env = {...process.env};
  for (const key of Object.keys(env)) {
    if (key.startsWith('VITEST') || key === 'NODE_OPTIONS') delete env[key];
  }
  Object.assign(env, {
    HOME: home,
    USERPROFILE: home,
    XDG_CACHE_HOME: path.join(base, 'cache'),
    XDG_CONFIG_HOME: path.join(home, '.config'),
    XDG_DATA_HOME: path.join(home, '.local', 'share'),
    // Other tools' own state, such as the device id the gh tool writes when
    // swizzle asks it whether it is signed in, and npm's cache and logs,
    // stays outside the folders the runs compare.
    XDG_STATE_HOME: path.join(base, 'state'),
    npm_config_cache: path.join(base, 'npm-cache'),
    CI: '1',
    NO_UPDATE_NOTIFIER: '1',
    NO_COLOR: '1',
    npm_config_registry: 'http://127.0.0.1:9/',
    npm_config_fetch_retries: '0',
    npm_config_fetch_timeout: '2000',
  });
  const child = spawn(process.execPath, args, {
    cwd: dir,
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let stdout = '';
  let stderr = '';
  // Decode each stream as UTF-8 across chunk boundaries. Appending raw
  // chunks decodes each one alone, so a multi-byte character split between
  // two chunks turns into replacement characters at a place that depends on
  // the pipe, not on the output.
  child.stdout.setEncoding('utf8');
  child.stderr.setEncoding('utf8');
  child.stdout.on('data', chunk => (stdout += chunk));
  child.stderr.on('data', chunk => (stderr += chunk));
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    child.kill('SIGKILL');
  }, RUN_TIMEOUT_MS);
  /** @type {[number | null, string | null]} */
  const [status, signal] = await new Promise(resolve =>
    child.on('close', (code, sig) => resolve([code, sig])),
  );
  clearTimeout(timer);
  // Each run's own folders read as placeholders.
  const real = fs.realpathSync(base);
  /** @param {string} text */
  const placeholders = text =>
    text.split(real).join('<run>').split(base).join('<run>');
  const after = read();
  // The run's folder is read; it goes now, while the runs are spread over
  // the setup's own budget, rather than all of them at once after the file.
  fs.rmSync(base, {recursive: true, force: true});
  bases.delete(base);
  /** @type {Record<string, string | null>} */
  const changes = {};
  for (const [file, text] of after) {
    if (before.get(file) !== text) changes[file] = placeholders(text);
  }
  for (const file of before.keys()) {
    if (!after.has(file)) changes[file] = null;
  }
  return {
    status,
    signal,
    timedOut,
    stdout: placeholders(stdout),
    stderr: placeholders(stderr),
    changes,
  };
}

/**
 * How many example runs one door-conformance file starts at a time: at most
 * 4, the count CI's 4-core runners run, and no more than the box's cores. A
 * box with more load than cores is shared with other work: from one run per
 * core of load the count falls to 2 at 1.5 runs per core and stays there. The
 * Vitest run's own workers make the load about one run per core, so a busy CI
 * leg still runs 4. Never fewer than 2: one at a time, the 460 runs take 240 s
 * on a quiet box, too close to the hook's bound on a loaded one.
 * @param {{cores?: number, load?: number}} [box] the box's cores and its
 *   1-minute load average
 * @returns {number}
 */
export function doorRunsAtOnce({
  cores = os.availableParallelism(),
  load = os.loadavg()[0],
} = {}) {
  const perCore = load / Math.max(1, cores);
  return Math.max(2, Math.min(4, cores, Math.round(4 * (2 - perCore))));
}

/**
 * How a run ended, for a failure message: a run with no exit status was
 * killed, by this file's hung-run timer or by something else.
 * @param {{status: number | null, signal?: string | null, timedOut?: boolean} | undefined} run
 * @returns {string}
 */
export function howRunEnded(run) {
  if (!run) return 'did not run';
  if (run.status !== null) return `exited with status ${run.status}`;
  if (run.timedOut)
    return `was killed by the ${RUN_TIMEOUT_MS / 1000} s hung-run timer (${run.signal ?? 'SIGKILL'})`;
  return `was killed by ${run.signal ?? 'an unknown signal'}, not by the hung-run timer`;
}

/**
 * Run `tasks` with at most `limit` at a time.
 * @template T
 * @param {Array<() => Promise<T>>} tasks
 * @param {number} limit
 * @returns {Promise<T[]>}
 */
async function inBatches(tasks, limit) {
  const results = new Array(tasks.length);
  let next = 0;
  const worker = async () => {
    while (next < tasks.length) {
      const index = next++;
      results[index] = await tasks[index]();
    }
  };
  await Promise.all(Array.from({length: limit}, worker));
  return results;
}

const examples = await commandExamples();

/**
 * The tests for one folder: each example runs through both doors in a fresh
 * copy of it, and the two runs must match. Each test file runs one folder, so
 * the Node legs can spread the three.
 * @param {keyof typeof FOLDERS} folder
 */
export function describeDoorConformance(folder) {
  const setUp = FOLDERS[folder];
  // Only a run that failed before removing its folder leaves one here.
  afterAll(() => {
    for (const base of bases) fs.rmSync(base, {recursive: true, force: true});
  });

  describe(`in ${folder}`, () => {
    /** @type {Map<string, {bin: Awaited<ReturnType<typeof runThrough>>, host: Awaited<ReturnType<typeof runThrough>>}>} */
    const runs = new Map();

    beforeAll(async () => {
      const limit = doorRunsAtOnce();
      const results = await inBatches(
        examples.flatMap(({argv}) => [
          () => runThrough('bin', argv, setUp),
          () => runThrough('host entry', argv, setUp),
        ]),
        limit,
      );
      examples.forEach(({cli}, index) => {
        runs.set(cli, {bin: results[2 * index], host: results[2 * index + 1]});
      });
      // Each folder runs every example twice (bin and host entry), `limit` at a
      // time: 4 on CI's 4-core runners, fewer on a box busy with other work
      // (doorRunsAtOnce). The three folders together took 467 s
      // on a slow CI leg, so one folder takes about a third of that. 10 minutes
      // leaves a wide margin, and a hung hook that starts early in its leg
      // fails by this hook's name. Later in a leg, the shard watchdog names
      // the file instead.
    }, 10 * 60_000);

    it('runs every example', () => {
      expect(examples.length).toBeGreaterThan(100);
    });

    it.each(examples.map(({cli}) => [cli]))('%s', cli => {
      const {bin, host} = runs.get(cli) ?? {};
      expect(
        bin?.status,
        `${cli} finished through the bin (it ${howRunEnded(bin)})`,
      ).not.toBeNull();
      expect(host).toEqual(bin);
    });
  });
}
