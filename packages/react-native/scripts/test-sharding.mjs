// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * How scripts/test-sharded.mjs splits the test files into shards (pure functions, so they can be tested apart from the
 * runs).
 *
 * - `deal`: sorted paths dealt round-robin (the heavy folders spread, no timing needed).
 * - `pack`: longest first. Every file with a known duration, longest first, goes to the shard with the least total so
 *   far; the files with no timing follow in path order, each weighted at the median known duration (an unknown suite
 *   is more likely ordinary than huge). Ties go to the lower shard; an empty shard counts as the lightest, so every
 *   shard gets a file (zero durations are real: a skipped suite records 0 ms). With no known duration at all it is `deal`.
 * - `readTimings`: per-suite durations from Jest `--json` result files (a folder of them, such as the shard results a
 *   previous run kept under ASTRYX_JEST_RESULTS_DIR, or one file): `perfStats.runtime`, else end minus start.
 *
 * Suites are keyed by their repository-relative path (`suiteKey`), so timings recorded on another machine or in another
 * checkout still apply.
 */
import fs from 'node:fs';
import path from 'node:path';

/** The path from the repository's top-level folder on (`packages/…`, `apps/…`, `scripts/…`), whatever the checkout's root. */
export function suiteKey(file) {
  return file.replace(/\\/g, '/').replace(/^.*?\/(packages|apps|scripts|tools|experiments|samples)\//, '$1/');
}

/** Sorted files dealt round-robin into `count` non-empty groups. */
export function deal(files, count) {
  const groups = Array.from({length: Math.min(count, files.length)}, () => []);
  files.forEach((file, index) => groups[index % groups.length].push(file));
  return groups;
}

/**
 * Longest-first packing into `count` groups from `timings` (Map<suiteKey, milliseconds>). Returns the groups and the
 * predicted load of each in milliseconds; `known` is how many files had a timing.
 */
export function pack(files, count, timings) {
  const weightOf = file => timings.get(suiteKey(file));
  const known = files.filter(file => weightOf(file) !== undefined);
  if (known.length === 0) return {groups: deal(files, count), loads: [], known: 0};
  const sortedKnown = [...known.map(file => weightOf(file))].sort((a, b) => a - b);
  const median = sortedKnown[Math.floor(sortedKnown.length / 2)];
  const unknown = files.filter(file => weightOf(file) === undefined).sort();
  const ordered = [...known.sort((a, b) => weightOf(b) - weightOf(a) || (a < b ? -1 : 1)), ...unknown];
  const groups = Array.from({length: Math.min(count, files.length)}, () => []);
  const loads = groups.map(() => 0);
  for (const file of ordered) {
    // The lightest group; an empty one first, so every group gets a file even when several durations are 0 ms (a
    // skipped suite records 0) and a shard never runs Jest with no paths (which would be every test).
    let lightest = groups.findIndex(group => group.length === 0);
    if (lightest < 0) {
      lightest = 0;
      for (let index = 1; index < loads.length; index += 1) if (loads[index] < loads[lightest]) lightest = index;
    }
    groups[lightest].push(file);
    loads[lightest] += weightOf(file) ?? median;
  }
  return {groups, loads, known: known.length};
}

/** Per-suite durations (Map<suiteKey, ms>) from Jest `--json` files under `location` (a folder or one file); empty when none can be read. */
export function readTimings(location) {
  const timings = new Map();
  if (!location) return timings;
  let files = [];
  try {
    const stat = fs.statSync(location);
    files = stat.isDirectory() ? fs.readdirSync(location).filter(name => name.endsWith('.json')).sort().map(name => path.join(location, name)) : [location];
  } catch {
    return timings;
  }
  for (const file of files) {
    let result;
    try {
      result = JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch {
      continue;
    }
    for (const suite of result?.testResults ?? []) {
      if (typeof suite?.name !== 'string') continue;
      const runtime = suite.perfStats?.runtime ?? (typeof suite.endTime === 'number' && typeof suite.startTime === 'number' ? suite.endTime - suite.startTime : undefined);
      if (typeof runtime === 'number' && Number.isFinite(runtime) && runtime >= 0) timings.set(suiteKey(suite.name), runtime);
    }
  }
  return timings;
}

/** `563 s / 564 s` for a log line. */
export function describeLoads(loads) {
  return loads.map(load => `${Math.round(load / 1000)} s`).join(' / ');
}
