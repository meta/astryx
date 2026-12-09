#!/usr/bin/env node
// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Keeps the recorded accessibility contract times fresh from `main`'s
 * release checks. The record (.github/a11y-contract-durations.json) balances
 * the release check's contract legs: a file with no recorded time counts as
 * the median file, so a missing entry never drops a test, but a missing or
 * low entry overfills a leg until the next refresh. After each release check,
 * this compares the record with the times that check's contract legs
 * measured. When fewer than MIN_RECORDED_SHARE of the contract spec files the
 * legs ran have a recorded time, or a recorded file ran far past its entry,
 * the workflow regenerates the record from those legs with each leg's
 * slowdown taken out (`regenerate`), and this script opens or refreshes the
 * one pull request on BRANCH that carries it. Nothing fails on the record.
 *
 * @input `check --log <run log> --reasons <file>` and `regenerate --log <run
 *   log>`: the contract legs' logs, each line led by its leg's name (the
 *   workflow's read step), and the record. `pr --run-url <url> --reasons
 *   <file>`: the regenerated record, the check's reasons, and `gh`.
 * @output `check` writes the reasons, prints them and adds the early warning
 *   to the step summary; with `--github-output` it also writes `refresh`.
 *   `regenerate` rewrites the record's new and far-off entries. `pr` opens
 *   the pull request, or edits the one that is open.
 * @position .github/scripts — run by a11y-record-refresh.yml
 */

import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {recordDurations, recordTestDurations} from './a11y-contract-shard.mjs';
import {openOrRefresh, percent} from './node-record-refresh.mjs';

/**
 * The least share of the contract spec files a release check ran that the
 * record must time: nineteen in twenty, as for the Node record.
 */
export const MIN_RECORDED_SHARE = 0.95;
/** How many of the heaviest unrecorded files a warning names. */
export const HEAVIEST_SHOWN = 10;
/**
 * A recorded file drifted when it ran RATIO times its entry and DRIFT_MARGIN_S
 * seconds past it, once its leg's slowdown is taken out.
 */
export const RATIO = 1.5;
export const DRIFT_MARGIN_S = 60;
/**
 * Seconds a regenerated test time must differ from its entry, as well as
 * RATIO times either way, before it replaces the entry.
 */
export const RETIME_MIN_S = 1;
/** The one branch, and so the one pull request, that carries a refresh. */
export const BRANCH = 'ci/a11y-contract-durations-refresh';
export const TITLE = 'ci: refresh the recorded accessibility contract times';
/** A contract leg's job name in a release check. */
export const LEG_NAME = /^Accessibility spec-test contracts \(\d+\/\d+\)$/;

const ROOT = path.resolve(import.meta.dirname, '../..');
const DURATIONS = path.join(ROOT, '.github/a11y-contract-durations.json');
const DELIMITER = ' \u203A ';

/**
 * Each contract leg's lines, by leg name, from a log whose lines start with
 * `<leg name>\t<step>\t`.
 * @param {string} log
 * @returns {Map<string, string>}
 */
export function legLogs(log) {
  /** @type {Map<string, string[]>} */
  const legs = new Map();
  for (const line of log.split('\n')) {
    const tab = line.indexOf('\t');
    if (tab < 0) continue;
    const name = line.slice(0, tab);
    if (!LEG_NAME.test(name)) continue;
    const rest = line.slice(tab + 1);
    const text = rest.slice(rest.indexOf('\t') + 1);
    if (!legs.has(name)) legs.set(name, []);
    legs.get(name)?.push(text);
  }
  return new Map([...legs].map(([name, lines]) => [name, lines.join('\n')]));
}

/**
 * A leg's slowdown: the median of measured ÷ recorded over the recorded files
 * it ran, never below 1, so a slow runner does not raise the record.
 * @param {Record<string, number>} measured seconds per file in one leg
 * @param {Record<string, number>} recorded
 */
export function legFactor(measured, recorded) {
  const ratios = Object.entries(measured)
    .filter(([file]) => recorded[file] > 0)
    .map(([file, seconds]) => seconds / recorded[file])
    .sort((a, b) => a - b);
  if (ratios.length === 0) return 1;
  const middle = Math.floor(ratios.length / 2);
  const median =
    ratios.length % 2
      ? ratios[middle]
      : (ratios[middle - 1] + ratios[middle]) / 2;
  return Math.max(1, median);
}

/**
 * Seconds per file and per test the legs measured, each leg divided by its
 * own slowdown. A file the split cut adds up across its legs.
 * @param {string} log
 * @param {Record<string, number>} recorded seconds per file
 */
export function measuredTimes(log, recorded) {
  /** @type {Record<string, number>} */
  const files = {};
  /** @type {Record<string, number>} */
  const tests = {};
  const factors = [];
  for (const text of legLogs(log).values()) {
    const perFile = recordDurations(text);
    const factor = legFactor(perFile, recorded);
    factors.push(factor);
    for (const [file, seconds] of Object.entries(perFile))
      files[file] = round((files[file] ?? 0) + seconds / factor);
    for (const [key, seconds] of Object.entries(recordTestDurations(text)))
      tests[key] = round(seconds / factor);
  }
  return {files, tests, factors};
}

/**
 * Why the record needs a refresh after a release check, if it does.
 * @param {{recorded: {seconds?: Record<string, number>}, log: string}} input
 */
export function refreshReasons({recorded, log}) {
  const seconds = recorded.seconds ?? {};
  const {files} = measuredTimes(log, seconds);
  const ran = Object.keys(files);
  const missing = ran.filter(file => typeof seconds[file] !== 'number');
  const total = ran.length;
  const share = total === 0 ? 1 : (total - missing.length) / total;
  const fresh = share >= MIN_RECORDED_SHARE;
  const unrecorded = missing
    .map(file => ({file, measured: files[file]}))
    .sort((a, b) => b.measured - a.measured || a.file.localeCompare(b.file))
    .slice(0, HEAVIEST_SHOWN);
  const drifted = ran
    .filter(
      file =>
        typeof seconds[file] === 'number' &&
        files[file] >= seconds[file] * RATIO &&
        files[file] - seconds[file] >= DRIFT_MARGIN_S,
    )
    .map(file => ({file, recorded: seconds[file], measured: files[file]}))
    .sort((a, b) => a.file.localeCompare(b.file));
  return {
    coverage: {total, recorded: total - missing.length, share, fresh},
    unrecorded: fresh ? [] : unrecorded,
    drifted,
    refresh: !fresh || drifted.length > 0,
  };
}

/**
 * The early warning for a record that times too few of the files a release
 * check ran, or nothing when it times enough.
 * @param {ReturnType<typeof refreshReasons>} reasons
 */
export function earlyWarning({coverage, unrecorded}) {
  if (coverage.fresh) return '';
  const missing = coverage.total - coverage.recorded;
  return [
    `Early warning: ${missing} of ${coverage.total} accessibility contract spec files (${percent(missing / coverage.total)}) have no recorded time, past the ${Math.round((1 - MIN_RECORDED_SHARE) * 100)}% line. The release shards count each as the median file until the record is refreshed; nothing fails on it.`,
    ...(unrecorded.length > 0
      ? [
          '',
          "The heaviest unrecorded files in the release check's contract legs:",
          ...unrecorded.map(
            ({file, measured}) => `- \`${file}\`: ${measured} s`,
          ),
        ]
      : []),
  ].join('\n');
}

/**
 * The record with the legs' times. A test the record lacks takes its time; a
 * recorded test takes it only when it is RATIO times off its entry, either
 * way, and at least RETIME_MIN_S seconds away. Each file the legs ran is then
 * the sum of its tests' times, and at least its measured time; every other
 * entry keeps its value.
 * @param {{seconds?: Record<string, number>, tests?: Record<string, number>}} record
 * @param {string} log
 */
export function regenerate(record, log) {
  const before = record.tests ?? {};
  const {files, tests, factors} = measuredTimes(log, record.seconds ?? {});
  const merged = {...before};
  for (const [key, time] of Object.entries(tests)) {
    const old = before[key];
    const farOff =
      typeof old === 'number' &&
      Math.abs(time - old) >= RETIME_MIN_S &&
      (time >= old * RATIO || time * RATIO <= old);
    if (typeof old !== 'number' || farOff) merged[key] = time;
  }
  /** @type {Record<string, number>} */
  const sums = {};
  for (const [key, time] of Object.entries(merged)) {
    const file = key.split(DELIMITER)[0];
    sums[file] = (sums[file] ?? 0) + time;
  }
  const seconds = {...(record.seconds ?? {})};
  for (const file of Object.keys(files))
    seconds[file] = round(Math.max(files[file], sums[file] ?? 0));
  return {
    record: {...record, seconds: sorted(seconds), tests: sorted(merged)},
    factors,
  };
}

/**
 * The body of the refresh pull request.
 * @param {{reasons: ReturnType<typeof refreshReasons>, runUrl: string}} options
 */
export function prBody({reasons, runUrl}) {
  const {coverage} = reasons;
  const why = [
    ...(coverage.fresh
      ? []
      : [
          `- The record timed ${coverage.recorded} of the ${coverage.total} contract spec files the release check ran (${percent(coverage.share)}), below the ${percent(MIN_RECORDED_SHARE)} bar.`,
          '',
          earlyWarning(reasons),
          '',
        ]),
    ...reasons.drifted.map(
      ({file, recorded, measured}) =>
        `- \`${file}\` ran ${measured} s against its recorded ${recorded} s.`,
    ),
  ].join('\n');
  return `## Maintainer impact

The release check's contract legs balance by the recorded test times. A missing or low entry overfills a leg until the record is refreshed. In the release check:

${why}

## Intended invariant

The contract legs split by recorded time; which tests run never depends on the record.

## Change

Regenerates \`.github/a11y-contract-durations.json\` from the contract legs of the release check (${runUrl}) that succeeded. Each leg's times are divided by that leg's slowdown (the median measured ÷ recorded time over its recorded files, never below 1). A test the record lacks takes its time; a recorded test takes it only when it is ${RATIO} times off its entry, either way, and at least ${RETIME_MIN_S} s away. Each file the legs ran is the sum of its tests. Durations only.

## Evidence

- Failure before the change: the entries above.
- Success after the change: new and far-off entries take the release check's time; every other entry keeps its own.
- Product/runtime behavior verified unchanged: only the record changes.
- CI impact (for a change to workflows, actions or CI scripts): none; the contract legs balance better.

## Scope

Components: none

- [x] No intended public API, product behavior, visual direction, or policy change.
- [x] Product changes discovered during the work were removed or split.
- [x] Public text and artifacts contain no internal Meta context.

## Testing

Opened by the accessibility contract record refresh after a release check. A later refresh updates this pull request instead of opening another.
`;
}

/** @param {number} value */
function round(value) {
  return Math.round(value * 10) / 10;
}

/** @param {Record<string, number>} values */
function sorted(values) {
  return Object.fromEntries(
    Object.entries(values).sort(([a], [b]) => a.localeCompare(b)),
  );
}

/** @param {string[]} args */
function main(args) {
  const [command] = args;
  const option = (/** @type {string} */ name) =>
    args.includes(name) ? args[args.indexOf(name) + 1] : undefined;
  const logFile = option('--log');
  const reasonsFile = option('--reasons');
  if ((command === 'check' || command === 'regenerate') && logFile) {
    const log = fs.readFileSync(logFile, 'utf8');
    if (legLogs(log).size === 0) {
      console.error(
        '::error title=No contract leg logs::The run log has no contract leg lines, so no record is written.',
      );
      return 1;
    }
    const recorded = JSON.parse(fs.readFileSync(DURATIONS, 'utf8'));
    if (command === 'regenerate') {
      const {record, factors} = regenerate(recorded, log);
      fs.writeFileSync(DURATIONS, `${JSON.stringify(record, null, 2)}\n`);
      console.log(
        `Recorded the contract legs' times; leg slowdowns ${factors.map(factor => factor.toFixed(2)).join(', ')}.`,
      );
      return 0;
    }
    if (!reasonsFile) return usage();
    const reasons = refreshReasons({recorded, log});
    fs.writeFileSync(reasonsFile, `${JSON.stringify(reasons, null, 2)}\n`);
    const {coverage, drifted} = reasons;
    console.log(
      `${coverage.recorded} of ${coverage.total} contract spec files have a recorded time (${percent(coverage.share)}; the bar is ${percent(MIN_RECORDED_SHARE)}).`,
    );
    console.log(
      drifted.length
        ? `Recorded files far past their entry in this run:\n${drifted.map(({file, recorded: before, measured}) => `  ${file}: ${measured} s, recorded ${before} s`).join('\n')}`
        : 'No recorded file ran far past its entry in this run.',
    );
    const warning = earlyWarning(reasons);
    if (warning) {
      console.log(
        `::warning title=Accessibility contract record::${warning.split('\n')[0]}`,
      );
      if (process.env.GITHUB_STEP_SUMMARY)
        fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${warning}\n`);
    }
    if (args.includes('--github-output') && process.env.GITHUB_OUTPUT)
      fs.appendFileSync(
        process.env.GITHUB_OUTPUT,
        `refresh=${reasons.refresh}\n`,
      );
    return 0;
  }
  const runUrl = option('--run-url');
  if (command === 'pr' && runUrl && reasonsFile) {
    const gh = (/** @type {string[]} */ ghArgs) =>
      execFileSync('gh', ghArgs, {encoding: 'utf8'});
    const {action, url} = openOrRefresh(gh, {
      title: TITLE,
      body: prBody({
        reasons: JSON.parse(fs.readFileSync(reasonsFile, 'utf8')),
        runUrl,
      }),
      branch: BRANCH,
    });
    console.log(`${action === 'created' ? 'Opened' : 'Refreshed'} ${url}`);
    return 0;
  }
  return usage();
}

function usage() {
  console.error(
    'usage: a11y-record-refresh.mjs check --log <run log> --reasons <file> [--github-output] | regenerate --log <run log> | pr --run-url <url> --reasons <file>',
  );
  return 2;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  process.exitCode = main(process.argv.slice(2));
}
