// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Which Node and UI test files one `--shard <i>/<n>` leg runs.
 * @input The test specifications Vitest collected; `--shard`; recorded
 *   seconds per Node test file (scripts/vitest-node-durations.json, or the
 *   record `VITEST_DURATIONS_FILE` names, such as the minimum-Node legs') and
 *   per UI test file (scripts/vitest-ui-durations.json, or the record
 *   `VITEST_UI_DURATIONS_FILE` names); the seconds the first
 *   UI leg spends on other work (`VITEST_UI_FIRST_LEG_RESERVE_SECONDS`).
 * @output The specifications this leg runs. With `record <log>…`, a fresh
 *   durations file (the same record) from Node leg logs; with `record --ui
 *   <log>…`, the UI record from UI leg logs.
 * @position `sequence.sequencer` in vitest.config.mts, so every `--shard` run,
 *   the Main workflow's legs and pull requests' alike, splits the `node` project
 *   this way. Vitest's own split deals files out by a hash of their path, by
 *   count, so slow files can pile into one leg while other legs idle: on
 *   `main` one leg drew the slowest and the fifth-slowest file, 830 s of test
 *   time against about 320 s for two other legs. This assigns every file to
 *   exactly one leg, slowest first, each to the leg with the least recorded
 *   time so far, so the slowest files each take a leg of their own and the
 *   slowest single file sets the floor (spec:AST-030 FR22). The files that
 *   draw pages in a real Chrome share the last leg, with only light files
 *   beside them, so their pictures never run beside the packing and
 *   conformance suites; a real-Chrome file with a `// node-leg: own` line
 *   takes a leg of its own, with the same light files beside it
 *   (`nodeLegsApart`). Within a leg it
 *   starts the slowest recorded file first, so that file never waits behind
 *   others, except that a file with a leg of its own starts last, when the
 *   leg's light files are nearly done. Each file costs what the Node leg planner
 *   (scripts/vitest-node-legs.mjs) books for it, so the legs it planned are
 *   the legs that run; a file with no recorded time counts as the ninetieth
 *   percentile (scripts/lib/duration-split.mjs). The numbers only steer
 *   balance; which files run never depends on them. The `ui` project splits
 *   the same way by its own record (`partitionUiByDuration`) and starts each
 *   leg's slowest file first; the first leg's other work is booked to it
 *   before any file. Other projects keep Vitest's split and order.
 */

import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {BaseSequencer} from 'vitest/node';
import {
  costOf,
  mergeRecord as mergeSeconds,
  percentileOf,
  slowestFirst,
  splitByDuration,
  SWIZZLE_PROOF,
} from './lib/duration-split.mjs';
import {
  DURATIONS,
  nodeFileCost,
  nodeLegsApart,
  readDurations as readRecord,
  takesOwnNodeLeg,
} from './vitest-node-legs.mjs';

export {DURATIONS};

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/**
 * The record this run reads and writes: `VITEST_DURATIONS_FILE` (relative to
 * the repository) when set, so a workflow on another Node version packs by
 * that version's times; else DURATIONS.
 */
export function durationsFile() {
  const other = process.env.VITEST_DURATIONS_FILE;
  return other ? path.resolve(ROOT, other) : DURATIONS;
}

/** Recorded seconds per file in the record this run reads, or none. */
export function readDurations(file = durationsFile()) {
  return readRecord(file);
}

const PROJECT = 'node';
const UI_PROJECT = 'ui';

export const UI_DURATIONS = path.join(ROOT, 'scripts/vitest-ui-durations.json');

// Seconds of transform, setup, import and environment per UI test file, as
// the legs report them: about 590 s for each leg's 322 files in a full run.
// The recorded times leave this out.
export const UI_PER_FILE_SECONDS = 1.8;

// A UI test file with no recorded time counts as the time nine recorded files
// in ten stay within, as a new Node file does.
export const UI_UNRECORDED_PERCENTILE = 0.9;

// Names the recorded seconds that the first UI leg spends on work outside its
// tests (ci.yml test-ui: the checks and the isolated benchmark). The split
// books them to that leg first, so its tests end when the other legs' do.
export const UI_FIRST_LEG_RESERVE_ENV = 'VITEST_UI_FIRST_LEG_RESERVE_SECONDS';

/**
 * The UI record this run reads and writes: `VITEST_UI_DURATIONS_FILE`
 * (relative to the repository) when set, else UI_DURATIONS.
 */
export function uiDurationsFile() {
  const other = process.env.VITEST_UI_DURATIONS_FILE;
  return other ? path.resolve(ROOT, other) : UI_DURATIONS;
}

/** Recorded seconds per UI test file, or none. */
export function readUiDurations(file = uiDurationsFile()) {
  return readRecord(file);
}

/**
 * Seconds per UI test file for a split: its recorded time (the
 * `UI_UNRECORDED_PERCENTILE` of the recorded files when it has none), plus its
 * transform, setup, import and environment.
 * @param {string[]} files
 * @param {Record<string, number>} seconds
 * @returns {(file: string) => number}
 */
export function uiFileCost(files, seconds) {
  const recorded = costOf(files, seconds, {
    estimate: values => percentileOf(values, UI_UNRECORDED_PERCENTILE),
  });
  return file => recorded(file) + UI_PER_FILE_SECONDS;
}

/**
 * Splits UI test files into `count` legs by recorded seconds, slowest first,
 * each to the leg with the least booked so far. The first leg starts with
 * `firstLegReserve` seconds booked.
 * @param {string[]} files repository-relative paths
 * @param {number} count legs
 * @param {Record<string, number>} seconds recorded seconds per file
 * @param {{firstLegReserve?: number}} [options]
 * @returns {string[][]} each leg's files, sorted; together exactly `files`
 */
export function partitionUiByDuration(
  files,
  count,
  seconds,
  {firstLegReserve = 0} = {},
) {
  return splitByDuration(files, count, uiFileCost(files, seconds), [
    firstLegReserve,
  ]);
}

/** The first UI leg's reserve from the environment: 0 when unset or invalid. */
export function uiFirstLegReserve(env = process.env) {
  const value = Number(env[UI_FIRST_LEG_RESERVE_ENV]);
  return Number.isFinite(value) && value > 0 ? value : 0;
}

/**
 * Splits files into `count` legs by recorded seconds.
 * @param {string[]} files repository-relative paths
 * @param {number} count legs
 * @param {Record<string, number>} seconds recorded seconds per file
 * @returns {string[][]} each leg's files, sorted; together exactly `files`
 */
export function partitionByDuration(
  files,
  count,
  seconds,
  {idle = new Set()} = {},
) {
  // A file that runs no test in this run (the swizzle-proof slices when the
  // change reaches no component) costs only its import. The real-Chrome
  // files share a leg, as the leg planner books them.
  const cost = nodeFileCost(files, seconds, {idle});
  return splitByDuration(files, count, cost, [], nodeLegsApart(cost));
}

/**
 * A Node leg's job name, as `gh run view --log` starts each of its lines: a
 * pull request's `test-node (2/5)` or a Main run's `test-node (2)`.
 */
const NODE_LEG_JOB = /^test-node \(\d+(?:\/\d+)?\)$/;
/** A UI leg's job name: a pull request's `test-ui (2/5)` or Main's `test-ui (2)`. */
const UI_LEG_JOB = /^test-ui \(\d+(?:\/\d+)?\)$/;
/** A swizzle-proof leg's job name, such as `swizzle-proof (3/8)`. */
const SWIZZLE_PROOF_JOB = /^swizzle-proof \(\d+(?:\/\d+)?\)$/;

/**
 * A log's text without colour codes. They arrive as escape bytes, or, in
 * `gh run view --log` output, spelled out as `^[[…m`.
 */
export const plainLog = text => text.replace(/(?:\x1b|\^\[)\[[0-9;]*m/g, '');

/**
 * Each Node leg's lines in a whole run's log, by the job name each line
 * starts with (`test-node (2)`, `test-node (2/5)`).
 * @param {string} text
 * @returns {Map<string, string>}
 */
export function nodeLegLogs(text) {
  return legLogs(text, NODE_LEG_JOB);
}

/**
 * Each UI leg's lines in a whole run's log, by the job name each line starts
 * with (`test-ui (2)`, `test-ui (2/5)`).
 * @param {string} text
 * @returns {Map<string, string>}
 */
export function uiLegLogs(text) {
  return legLogs(text, UI_LEG_JOB);
}

/**
 * @param {string} text
 * @param {RegExp} legJob
 * @returns {Map<string, string>}
 */
function legLogs(text, legJob) {
  /** @type {Map<string, string[]>} */
  const legs = new Map();
  for (const line of text.split('\n')) {
    const job = line.split('\t')[0];
    if (!legJob.test(job)) continue;
    // Append in place: copying the leg's lines for each line is quadratic on
    // a whole run's log.
    const lines = legs.get(job);
    if (lines) lines.push(line);
    else legs.set(job, [line]);
  }
  return new Map([...legs].map(([job, lines]) => [job, lines.join('\n')]));
}

// Vitest prints this banner as each run starts.
const RUN_BANNER = /\sRUN\s+v\d+\.\d+/;

/**
 * How many test files a Vitest run counted, from its last `Test Files … (N)`
 * summary, or null when it printed none (a run that stopped early). With
 * `project`, the run is the last one in the log that names a file of that
 * project, as its RUN banner starts it: a leg that runs another project after
 * its own (the first UI leg's isolated benchmark) prints that run's summary
 * last. A log with no file of the project reads its last summary.
 * @param {string} text
 * @param {{project?: string}} [options]
 */
export function countedTestFiles(text, {project} = {}) {
  let run = plainLog(text);
  if (project != null) {
    const fileLine = new RegExp(
      String.raw`[✓❯×↓]\s+\|?${project}\|?\s+\S+\.(?:test|spec)\.`,
    );
    const runs = [[]];
    for (const line of run.split('\n')) {
      if (RUN_BANNER.test(line) && runs.at(-1).length > 0) runs.push([]);
      runs.at(-1).push(line);
    }
    const own = runs.filter(lines => lines.some(line => fileLine.test(line)));
    if (own.length > 0) run = own.at(-1).join('\n');
  }
  const summary = run.match(/Test Files\s+[^\n]*\(\d+\)/g)?.pop();
  return summary ? Number(/\((\d+)\)\s*$/.exec(summary)[1]) : null;
}

/**
 * Seconds per Node test file from Vitest's default reporter lines. A whole
 * run's log (`gh run view --log`) names each line's job in its first
 * tab-separated column: only the Node legs' lines count, since other jobs (the
 * build job runs its own `--project node` tests, which the Node legs skip)
 * would book time no leg spends. The swizzle-proof legs' lines count for the
 * slice files, which run there. A single leg's own log has no job column.
 * Every file a Node leg's reporter names gets an entry. With `project: 'ui'`,
 * the same for the UI legs' `ui` files.
 */
export function recordDurations(text, {project = PROJECT} = {}) {
  const ui = project === UI_PROJECT;
  const legJob = ui ? UI_LEG_JOB : NODE_LEG_JOB;
  const fileLine = new RegExp(
    String.raw`[✓❯×]\s+\|?${project}\|?\s+(\S+\.(?:test|spec)\.[cm]?[jt]sx?)\s+\(\d+ tests?[^)]*\)\s+(\d+(?:\.\d+)?)(ms|s)\s*$`,
  );
  const idleLine = new RegExp(
    String.raw`↓\s+\|?${project}\|?\s+(\S+\.(?:test|spec)\.[cm]?[jt]sx?)\s+\((\d+) tests?((?: \| \d+ (?:skipped|todo))+)\)`,
  );
  const seconds = {};
  for (const line of plainLog(text).split('\n')) {
    const columns = line.split('\t');
    if (columns.length >= 3 && !legJob.test(columns[0])) {
      if (ui || !SWIZZLE_PROOF_JOB.test(columns[0])) continue;
      const file = /\s(\S+\.test\.mjs)\s/.exec(line)?.[1] ?? '';
      if (!SWIZZLE_PROOF.test(file)) continue;
    }
    const match = fileLine.exec(line);
    if (match) {
      const value = Number(match[2]) / (match[3] === 'ms' ? 1000 : 1);
      seconds[match[1]] = Math.round(value * 10) / 10;
      continue;
    }
    // A file none of whose tests run in the leg (each skipped or todo) costs
    // the leg nothing: it is recorded at 0, so a time another job gave it
    // never stays booked.
    const idle = idleLine.exec(line);
    if (
      idle &&
      [...idle[3].matchAll(/(\d+) (?:skipped|todo)/g)].reduce(
        (sum, count) => sum + Number(count[1]),
        0,
      ) === Number(idle[2])
    )
      seconds[idle[1]] = 0;
  }
  return seconds;
}

/**
 * The swizzle-proof slices among `files` that prove nothing in this run: every
 * slice reads the same scope first (packages/cli/test/swizzle-proof/scope.mjs
 * runScope), and in the scope `none` it runs no target. Their recorded time is
 * the time they take when a change reaches them, so without this the legs that
 * hold them would finish early while the other legs carry the rest.
 * @param {string[]} files
 * @returns {Promise<Set<string>>}
 */
export async function idleSwizzleSlices(files) {
  const slices = files.filter(file => SWIZZLE_PROOF.test(file));
  if (slices.length === 0) return new Set();
  const {runScope} = await import(
    pathToFileURL(path.join(ROOT, 'packages/cli/test/swizzle-proof/scope.mjs'))
      .href
  );
  const {scope} = runScope({all: process.env.SWIZZLE_PROOF_ALL === '1'});
  return new Set(scope.mode === 'none' ? slices : []);
}

/**
 * The record after a run (duration-split.mjs `mergeRecord`), dropping a file
 * that no longer exists in the repository unless `exists` says otherwise.
 * @param {Record<string, number>} current
 * @param {Record<string, number>} recorded
 * @param {(file: string) => boolean} [exists]
 * @returns {Record<string, number>}
 */
export function mergeRecord(
  current,
  recorded,
  exists = file => fs.existsSync(path.join(ROOT, file)),
) {
  return mergeSeconds(current, recorded, exists);
}

export default class DurationShardSequencer extends BaseSequencer {
  relative(spec) {
    return path
      .relative(this.ctx.config.root, spec.moduleId)
      .split(path.sep)
      .join('/');
  }

  async shard(specs) {
    const {index, count} = this.ctx.config.shard;
    const relative = spec => this.relative(spec);
    const node = specs.filter(spec => spec.project.name === PROJECT);
    const ui = specs.filter(spec => spec.project.name === UI_PROJECT);
    const others = specs.filter(
      spec => spec.project.name !== PROJECT && spec.project.name !== UI_PROJECT,
    );
    const files = node.map(relative);
    const mine = new Set(
      partitionByDuration(files, count, readDurations(), {
        idle: await idleSwizzleSlices(files),
      })[index - 1],
    );
    const mineUi = new Set(
      partitionUiByDuration(ui.map(relative), count, readUiDurations(), {
        firstLegReserve: uiFirstLegReserve(),
      })[index - 1],
    );
    return [
      ...node.filter(spec => mine.has(relative(spec))),
      ...ui.filter(spec => mineUi.has(relative(spec))),
      ...(others.length > 0 ? await super.shard(others) : []),
    ];
  }

  // Vitest orders files by its results cache, which a fresh CI checkout does
  // not have, so it falls back to file size. Node and UI files start slowest
  // recorded first instead, each project in the places Vitest gave its files;
  // the rest keep Vitest's order.
  async sort(specs) {
    const sorted = await super.sort(specs);
    const result = [...sorted];
    this.orderInPlace(sorted, result, PROJECT, files => {
      // A file with a leg of its own starts last: by then the leg's light
      // files are nearly done, so its browser run has the runner to itself.
      const order = slowestFirst(files, nodeFileCost(files, readDurations()));
      return order.sort(
        (a, b) => Number(takesOwnNodeLeg(a)) - Number(takesOwnNodeLeg(b)),
      );
    });
    this.orderInPlace(sorted, result, UI_PROJECT, files =>
      slowestFirst(files, uiFileCost(files, readUiDurations())),
    );
    return result;
  }

  /**
   * Puts one project's specs of `sorted` into `result` in the order `order`
   * gives their files, in the places Vitest gave that project's specs. A
   * project with more than one spec per file keeps Vitest's order.
   */
  orderInPlace(sorted, result, project, order) {
    const slots = [];
    const own = [];
    sorted.forEach((spec, position) => {
      if (spec.project.name !== project) return;
      slots.push(position);
      own.push(spec);
    });
    const byPath = new Map(own.map(spec => [this.relative(spec), spec]));
    if (byPath.size !== own.length) return;
    order([...byPath.keys()]).forEach((file, i) => {
      result[slots[i]] = byPath.get(file);
    });
  }
}

if (
  process.argv[1] &&
  fs.existsSync(process.argv[1]) &&
  fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const [command, ...rest] = process.argv.slice(2);
  const ui = rest[0] === '--ui';
  const logs = ui ? rest.slice(1) : rest;
  if (command !== 'record' || logs.length === 0) {
    console.error(
      'usage: node scripts/vitest-shard-sequencer.mjs record [--ui] <leg log>…',
    );
    process.exit(2);
  }
  const project = ui ? UI_PROJECT : PROJECT;
  const kind = ui ? 'UI' : 'Node';
  const seconds = {};
  for (const log of logs)
    Object.assign(
      seconds,
      recordDurations(fs.readFileSync(log, 'utf8'), {project}),
    );
  if (Object.keys(seconds).length === 0) {
    console.error(`No ${kind} test file times found in those logs.`);
    process.exit(1);
  }
  const record = ui ? uiDurationsFile() : durationsFile();
  const current = fs.existsSync(record)
    ? JSON.parse(fs.readFileSync(record, 'utf8'))
    : {};
  fs.writeFileSync(
    record,
    `${JSON.stringify(
      {
        ...current,
        source: `recorded ${kind} leg logs`,
        seconds: mergeRecord(current.seconds ?? {}, seconds),
      },
      null,
      2,
    )}\n`,
  );
  console.error(
    `Recorded ${Object.keys(seconds).length} ${kind} test files in ${path.relative(ROOT, record)}.`,
  );
}
