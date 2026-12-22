#!/usr/bin/env node
// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The Jest step of `npm run verify`, in shards (one process per shard, each with its own heap).
 *
 * One `jest --runInBand` over every suite (app, library and navigation projects: about 370 files) grows a single heap
 * for the whole run, and Node 24's V8 has crashed in it: a segfault inside the mark-compact collector
 * (ClearStaleLeftTrimmedPointerVisitor while iterating frame roots) or a heap out-of-memory abort, at different suites
 * each time. Sharded runs never did. This script lists the test files once (`jest --listTests`), splits them into
 * N groups (sorted paths dealt round-robin, so the heavy folders spread), and runs each group with
 * `jest --runInBand --runTestsByPath <files>`. A group whose process crashes (killed by a signal, exit 134 or 139) is
 * retried once as two halves of its own file list; a half that crashes again fails the step. Test failures, and a
 * process that exits normally without writing its result file (a configuration or startup error), fail the step
 * without a retry. The per-group results are summed into one total.
 *
 *   node scripts/test-sharded.mjs [--shards N] [--parallel P] [-- <test path patterns> <--jest-flag=value>…]
 *
 * Defaults: 4 shards, run one after another (one Jest process at a time, so `npm run verify` stays one heavy job on
 * a shared machine); `ASTRYX_JEST_SHARDS` and `ASTRYX_JEST_PARALLEL` override them. Each process gets
 * `--max-old-space-size=16384` unless NODE_OPTIONS already sets a heap size.
 *
 * Shard contents (scripts/test-sharding.mjs): with `ASTRYX_JEST_TIMINGS` naming a previous run's Jest `--json` results
 * (the folder a run kept under ASTRYX_JEST_RESULTS_DIR, or one file) the files are packed longest first by those
 * per-suite durations, so shards that run side by side finish together; without it (or when none of the recorded
 * suites is in this run) the sorted paths are dealt round-robin as usual. The log line names which.
 */
import {spawn, spawnSync} from 'node:child_process';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {deal, describeLoads, pack, readTimings} from './test-sharding.mjs';
import {docAppFolder} from './docApp.mjs';

export {deal};

const HERE = path.dirname(fileURLToPath(import.meta.url));
// The Jest run of the repository's example app, which runs the library's tests and its own.
const APP = path.resolve(HERE, '../../..', docAppFolder() ?? '.');
const JEST = path.join(APP, 'node_modules/.bin/jest');

// This script's own options come before `--`; everything after it is for Jest.
const separator = process.argv.indexOf('--');
const ownArgs = separator >= 0 ? process.argv.slice(0, separator) : process.argv;

function option(name, fallback) {
  const index = ownArgs.indexOf(name);
  const value = index >= 0 ? ownArgs[index + 1] : undefined;
  const number = Number.parseInt(value ?? fallback ?? '', 10);
  return Number.isFinite(number) && number > 0 ? number : Number.parseInt(fallback, 10);
}
const shardCount = option('--shards', process.env.ASTRYX_JEST_SHARDS ?? '4');
const parallel = option('--parallel', process.env.ASTRYX_JEST_PARALLEL ?? '1');
const passthrough = separator >= 0 ? process.argv.slice(separator + 1) : [];
// After `--`: test path patterns narrow the file list; flags (`--name=value` form) go to every Jest process.
const patterns = passthrough.filter(arg => !arg.startsWith('-'));
const flags = passthrough.filter(arg => arg.startsWith('-'));

const nodeOptions = /--max-old-space-size/.test(process.env.NODE_OPTIONS ?? '') ? process.env.NODE_OPTIONS : `${process.env.NODE_OPTIONS ?? ''} --max-old-space-size=16384`.trim();
const env = {...process.env, NODE_OPTIONS: nodeOptions};
// ASTRYX_JEST_RESULTS_DIR (the Linux runner sets it): keep each shard's Jest JSON there, so the runner can list the
// skipped tests and a later run can pack its shards by these durations (ASTRYX_JEST_TIMINGS); otherwise a temp folder,
// removed at the end.
const keptDir = process.env.ASTRYX_JEST_RESULTS_DIR;
const outDir = keptDir ? (fs.mkdirSync(keptDir, {recursive: true}), keptDir) : fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-jest-shards-'));

/** Every test file Jest would run, sorted (`extra`: more flags, such as one project). */
function listTests(extra = []) {
  // Path patterns first: an array option (`--selectProjects`, a caller's `--testPathIgnorePatterns`) reads the values
  // after it as its own, so patterns after one would be taken as project names or ignore patterns (the filter dropped:
  // a targeted run then expected every suite of the project).
  const result = spawnSync(JEST, ['--listTests', '--json', ...patterns, ...flags, ...extra], {cwd: APP, env, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024});
  if (result.status !== 0) {
    process.stderr.write(result.stderr ?? '');
    throw new Error(`jest --listTests failed (exit ${result.status})`);
  }
  return JSON.parse(result.stdout).sort();
}

/**
 * The suites Jest should report: one per (project, file). `--listTests` lists each path once, but a file two projects
 * match runs in both (the `router-release` project runs src/navigation's suites again without StrictMode), so the count
 * is summed over the app's projects. With a `--selectProjects` flag of the caller's own, one suite per file.
 */
function expectedSuites(files) {
  if (flags.some(flag => flag.startsWith('--selectProjects'))) return files.length;
  const config = createRequire(import.meta.url)(path.join(APP, 'jest.config.js'));
  const names = (config.projects ?? []).map(project => project?.displayName).filter(name => typeof name === 'string');
  if (names.length === 0) return files.length;
  return names.reduce((total, name) => total + listTests([`--selectProjects=${name}`]).length, 0);
}

/**
 * Runs one group in its own Jest process; resolves {kind, result, detail}: 'ok', 'failed' (tests failed),
 * 'crashed' (killed by a signal or exit 134/139: retried as halves) or 'error' (an ordinary exit with no result file,
 * such as a configuration or startup error: reported, never retried).
 */
function runGroup(label, files) {
  const outputFile = path.join(outDir, `${label.replace(/[^a-z0-9.-]+/gi, '_')}.json`);
  const args = ['--runInBand', '--json', `--outputFile=${outputFile}`, ...flags, '--runTestsByPath', ...files];
  return new Promise(resolve => {
    const captured = [];
    const child = spawn(JEST, args, {cwd: APP, env, stdio: parallel > 1 ? ['ignore', 'pipe', 'pipe'] : 'inherit'});
    if (parallel > 1) {
      child.stdout.on('data', chunk => captured.push(chunk));
      child.stderr.on('data', chunk => captured.push(chunk));
    }
    child.on('close', (code, signal) => {
      if (parallel > 1) process.stderr.write(Buffer.concat(captured));
      let result = null;
      try {
        result = JSON.parse(fs.readFileSync(outputFile, 'utf8'));
      } catch {
        result = null;
      }
      const crashed = signal !== null || code === 134 || code === 139;
      const detail = signal !== null ? `signal ${signal}` : `exit ${code}`;
      if (crashed) resolve({kind: 'crashed', result, detail});
      else if (result === null) resolve({kind: 'error', result, detail: `${detail} without a result file (a configuration or startup error?)`});
      else resolve({kind: result.success && result.numFailedTests === 0 && result.numRuntimeErrorTestSuites === 0 ? 'ok' : 'failed', result, detail});
    });
  });
}

const KEYS = ['numTotalTestSuites', 'numPassedTestSuites', 'numFailedTestSuites', 'numPendingTestSuites', 'numRuntimeErrorTestSuites', 'numTotalTests', 'numPassedTests', 'numFailedTests', 'numPendingTests', 'numTodoTests'];

async function main() {
  const files = listTests();
  const expected = expectedSuites(files);
  const timings = readTimings(process.env.ASTRYX_JEST_TIMINGS);
  const packed = pack(files, shardCount, timings);
  const groups = packed.groups;
  const how = packed.known > 0 ? `packed longest first from ${packed.known} of ${files.length} recorded durations (predicted ${describeLoads(packed.loads)})` : `dealt round-robin (${process.env.ASTRYX_JEST_TIMINGS ? 'no usable timings' : 'no timings'})`;
  console.log(`jest: ${files.length} test files in ${groups.length} shards, ${parallel === 1 ? 'one after another' : `${parallel} at a time`}, ${how}`);
  const totals = Object.fromEntries(KEYS.map(key => [key, 0]));
  const failedFiles = [];
  const notes = [];
  let crashedFinal = false;
  let errored = false;

  const add = result => {
    for (const key of KEYS) totals[key] += result[key] ?? 0;
    for (const file of result.testResults ?? []) if (file.status === 'failed') failedFiles.push(path.relative(APP, file.name));
  };

  const runShard = async (group, index) => {
    const label = `shard ${index + 1}/${groups.length}`;
    console.log(`\n── ${label}: ${group.length} files`);
    const first = await runGroup(label, group);
    if (first.kind === 'error') {
      notes.push(`${label}: Jest error, ${first.detail}`);
      errored = true;
      return;
    }
    if (first.kind !== 'crashed') {
      add(first.result);
      return;
    }
    const half = Math.ceil(group.length / 2);
    const halves = [group.slice(0, half), group.slice(half)].filter(part => part.length > 0);
    notes.push(`${label} crashed (${first.detail}); retried as ${halves.length} halves`);
    console.log(`\n── ${label} crashed (${first.detail}); retrying as ${halves.length} halves of ${group.length} files`);
    for (const [part, partFiles] of halves.entries()) {
      const partLabel = `${label} half ${part + 1}/${halves.length}`;
      const retry = await runGroup(partLabel, partFiles);
      if (retry.kind === 'crashed') {
        notes.push(`${partLabel} crashed again (${retry.detail})`);
        crashedFinal = true;
      } else if (retry.kind === 'error') {
        notes.push(`${partLabel}: Jest error, ${retry.detail}`);
        errored = true;
      } else {
        add(retry.result);
      }
    }
  };

  const queue = groups.map((group, index) => () => runShard(group, index));
  await Promise.all(Array.from({length: Math.min(parallel, queue.length)}, async () => {
    while (queue.length > 0) await queue.shift()();
  }));

  const suites = [totals.numFailedTestSuites && `${totals.numFailedTestSuites} failed`, totals.numPendingTestSuites && `${totals.numPendingTestSuites} skipped`, `${totals.numPassedTestSuites} passed`].filter(Boolean).join(', ');
  const tests = [totals.numFailedTests && `${totals.numFailedTests} failed`, totals.numPendingTests && `${totals.numPendingTests} skipped`, totals.numTodoTests && `${totals.numTodoTests} todo`, `${totals.numPassedTests} passed`].filter(Boolean).join(', ');
  console.log(`\njest, all shards (${groups.length}):`);
  for (const note of notes) console.log(`  ${note}`);
  for (const file of failedFiles) console.log(`  FAIL ${file}`);
  console.log(`Test Suites: ${suites}, ${totals.numTotalTestSuites} total`);
  console.log(`Tests:       ${tests}, ${totals.numTotalTests} total`);
  if (!keptDir) fs.rmSync(outDir, {recursive: true, force: true});
  const ok = !crashedFinal && !errored && totals.numFailedTests === 0 && totals.numFailedTestSuites === 0 && totals.numRuntimeErrorTestSuites === 0 && totals.numTotalTestSuites === expected;
  if (!crashedFinal && !errored && totals.numTotalTestSuites !== expected) console.log(`jest: ${totals.numTotalTestSuites} suites reported where ${expected} were expected (${files.length} files over the projects)`);
  process.exit(ok ? 0 : 1);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => {
    console.error(error);
    process.exit(1);
  });
}
