#!/usr/bin/env node
// Copyright (c) Meta Platforms, Inc. and affiliates.

// Checks a performance marks dump against the package's budgets (perf-budgets.json).
//
//   node scripts/check-perf-budgets.mjs --dump <marks.json> [--dump <more.json>] [--budgets <perf-budgets.json>]
//                                       [--platform ios|android] [--json] [--suggest]
//
// A dump is what `AstryxPerformance.dump()` returns (format `astryx-performance-marks/1`): `entries` of standard
// PerformanceEntry fields (`name`, `entryType`, `startTime`, `duration`, `detail`), milliseconds. Only `measure`
// entries named `astryx.<area>.<metric>` count; marks and other names are ignored. Several dumps of one platform are
// pooled (the same scenario run more than once); dumps of different platforms are checked apart.
//
// Per metric and platform the budget may bound the nearest-rank p50 and p95 of the durations (`p50Ms`, `p95Ms`) and
// how many measures a run may hold (`maxCount`). A metric with fewer than `minSamples` measures is "no data": it
// passes unless the platform row says `required: true`. Measures with no budget row are listed as unbudgeted. A
// platform whose dumps hold no `astryx.*` measure at all fails outright (the recorder did not run, or nothing was
// exported), whatever the rows say. `clocks` (optional, per platform) names the clock a platform's budgets were sized
// on (`performance.now`, or a host's own clock name): a dump on another clock fails as not comparable.
//
// Exit 1 on any metric over budget or required-but-missing, 2 on a malformed input; `--json` prints the report as
// JSON; `--suggest` prints budget rows the dumps would pass (percentiles × 1.25, rounded up to 10 ms), for calibration.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const DEFAULT_BUDGETS = path.resolve(here, '../perf-budgets.json');
export const DUMP_FORMAT = 'astryx-performance-marks/1';
export const BUDGETS_FORMAT = 'astryx-perf-budgets/1';
const METRIC_NAME = /^astryx\.[a-z]+\.[a-z0-9-]+$/;

export function parseArgs(argv) {
  const options = {dumps: [], budgets: DEFAULT_BUDGETS, platform: undefined, json: false, suggest: false};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const value = () => {
      const next = argv[i + 1];
      if (next === undefined) throw new Error(`${arg} needs a value`);
      i += 1;
      return next;
    };
    if (arg === '--dump') options.dumps.push(value());
    else if (arg === '--budgets') options.budgets = value();
    else if (arg === '--platform') options.platform = value();
    else if (arg === '--json') options.json = true;
    else if (arg === '--suggest') options.suggest = true;
    else if (arg === '--help' || arg === '-h') options.help = true;
    else throw new Error(`Unknown argument ${arg}`);
  }
  return options;
}

export function readJson(file) {
  let text;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch (error) {
    throw new Error(`Cannot read ${file}: ${error.message}`);
  }
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error(`${file} is not JSON: ${error.message}`);
  }
}

export function validateBudgets(budgets, file = 'perf-budgets.json') {
  if (!budgets || typeof budgets !== 'object' || budgets.format !== BUDGETS_FORMAT) throw new Error(`${file}: expected "format": "${BUDGETS_FORMAT}"`);
  if (!budgets.metrics || typeof budgets.metrics !== 'object') throw new Error(`${file}: "metrics" must be an object`);
  const minSamples = budgets.minSamples ?? 1;
  if (!Number.isInteger(minSamples) || minSamples < 1) throw new Error(`${file}: "minSamples" must be a positive integer`);
  if (budgets.clocks !== undefined) {
    if (!budgets.clocks || typeof budgets.clocks !== 'object') throw new Error(`${file}: "clocks" must map platforms to clock names`);
    for (const [platform, clock] of Object.entries(budgets.clocks)) if (typeof clock !== 'string' || clock === '') throw new Error(`${file}: "clocks" / ${platform} must be a clock name`);
  }
  for (const [name, platforms] of Object.entries(budgets.metrics)) {
    if (!METRIC_NAME.test(name)) throw new Error(`${file}: "${name}" is not an astryx.<area>.<metric> name`);
    if (!platforms || typeof platforms !== 'object') throw new Error(`${file}: "${name}" must map platforms to budgets`);
    for (const [platform, row] of Object.entries(platforms)) {
      if (!row || typeof row !== 'object') throw new Error(`${file}: "${name}" / ${platform} must be an object`);
      for (const key of Object.keys(row)) {
        if (!['p50Ms', 'p95Ms', 'maxCount', 'required'].includes(key)) throw new Error(`${file}: "${name}" / ${platform}: unknown key "${key}"`);
      }
      for (const key of ['p50Ms', 'p95Ms', 'maxCount']) {
        if (row[key] !== undefined && !(typeof row[key] === 'number' && Number.isFinite(row[key]) && row[key] >= 0)) throw new Error(`${file}: "${name}" / ${platform}: "${key}" must be a non-negative number`);
      }
      if (row.required !== undefined && typeof row.required !== 'boolean') throw new Error(`${file}: "${name}" / ${platform}: "required" must be a boolean`);
      if (row.p50Ms === undefined && row.p95Ms === undefined && row.maxCount === undefined) throw new Error(`${file}: "${name}" / ${platform}: a budget needs p50Ms, p95Ms or maxCount`);
    }
  }
  return {...budgets, minSamples};
}

export function validateDump(dump, file = 'dump') {
  if (!dump || typeof dump !== 'object' || dump.format !== DUMP_FORMAT) throw new Error(`${file}: expected "format": "${DUMP_FORMAT}"`);
  if (typeof dump.platform !== 'string' || dump.platform === '') throw new Error(`${file}: "platform" must be a string`);
  if (!Array.isArray(dump.entries)) throw new Error(`${file}: "entries" must be an array`);
  dump.entries.forEach((entry, index) => {
    if (!entry || typeof entry !== 'object' || typeof entry.name !== 'string' || typeof entry.entryType !== 'string') throw new Error(`${file}: entries[${index}] needs "name" and "entryType"`);
    if (typeof entry.startTime !== 'number' || typeof entry.duration !== 'number' || !Number.isFinite(entry.duration)) throw new Error(`${file}: entries[${index}] ("${entry.name}") needs numeric "startTime" and "duration"`);
  });
  return dump;
}

/** Nearest-rank percentile of sorted ascending `values` (p in 0..100). */
export function percentile(values, p) {
  if (values.length === 0) return undefined;
  const rank = Math.min(values.length, Math.max(1, Math.ceil((p / 100) * values.length)));
  return values[rank - 1];
}

/** Durations of the `astryx.*` measures of a dump, by name. */
export function samplesOf(dump) {
  const byName = new Map();
  for (const entry of dump.entries) {
    if (entry.entryType !== 'measure' || !METRIC_NAME.test(entry.name)) continue;
    let list = byName.get(entry.name);
    if (!list) byName.set(entry.name, (list = []));
    list.push(entry.duration);
  }
  for (const list of byName.values()) list.sort((a, b) => a - b);
  return byName;
}

const round = value => Math.round(value * 10) / 10;

/**
 * Checks pooled samples of one platform against the budgets. Returns rows (one per budgeted metric, then one per
 * unbudgeted metric) and whether every budget held.
 */
export function check(budgets, platform, samples, clocks = []) {
  const rows = [];
  let ok = true;
  let reason = null;
  const expectedClock = budgets.clocks?.[platform];
  const foreign = expectedClock === undefined ? [] : [...new Set(clocks.filter(clock => clock !== expectedClock))];
  if (foreign.length) {
    ok = false;
    reason = `clock: dump on ${foreign.join(', ')}, budgets sized on ${expectedClock} (not comparable)`;
  } else if (samples.size === 0) {
    ok = false;
    reason = 'no measures: did the recorder run and the dump include its entries?';
  }
  for (const [name, platforms] of Object.entries(budgets.metrics)) {
    const budget = platforms[platform];
    const values = samples.get(name) ?? [];
    if (!budget) {
      if (values.length) rows.push({name, status: 'unbudgeted', samples: values.length, p50Ms: round(percentile(values, 50)), p95Ms: round(percentile(values, 95)), budget: null, failures: []});
      continue;
    }
    const failures = [];
    // The count bound holds whatever the sample size: zero long tasks is the point.
    if (budget.maxCount !== undefined && values.length > budget.maxCount) failures.push(`${values.length} measures > ${budget.maxCount}`);
    const hasPercentiles = budget.p50Ms !== undefined || budget.p95Ms !== undefined;
    if (hasPercentiles && values.length < budgets.minSamples) {
      if (budget.required) failures.push(`required: ${values.length} of ${budgets.minSamples} samples`);
      const status = budget.required ? 'missing' : failures.length ? 'over' : 'no-data';
      if (failures.length) ok = false;
      rows.push({name, status, samples: values.length, p50Ms: values.length ? round(percentile(values, 50)) : null, p95Ms: values.length ? round(percentile(values, 95)) : null, budget, failures});
      continue;
    }
    const p50 = percentile(values, 50);
    const p95 = percentile(values, 95);
    if (values.length >= budgets.minSamples) {
      if (budget.p50Ms !== undefined && p50 > budget.p50Ms) failures.push(`p50 ${round(p50)} ms > ${budget.p50Ms} ms`);
      if (budget.p95Ms !== undefined && p95 > budget.p95Ms) failures.push(`p95 ${round(p95)} ms > ${budget.p95Ms} ms`);
    }
    if (failures.length) ok = false;
    rows.push({name, status: failures.length ? 'over' : 'ok', samples: values.length, p50Ms: p50 === undefined ? null : round(p50), p95Ms: p95 === undefined ? null : round(p95), budget, failures});
  }
  for (const [name, values] of samples) {
    if (budgets.metrics[name]) continue;
    rows.push({name, status: 'unbudgeted', samples: values.length, p50Ms: round(percentile(values, 50)), p95Ms: round(percentile(values, 95)), budget: null, failures: []});
  }
  return {platform, ok, rows, reason};
}

/** Budget rows the samples would pass: percentiles × 1.25, rounded up to 10 ms. */
export function suggest(samples, minSamples) {
  const rows = {};
  const up = value => Math.ceil((value * 1.25) / 10) * 10;
  for (const [name, values] of samples) {
    if (values.length < minSamples) continue;
    rows[name] = {p50Ms: up(percentile(values, 50)), p95Ms: up(percentile(values, 95))};
  }
  return rows;
}

function pad(text, width) {
  const value = String(text);
  return value.length >= width ? value : value + ' '.repeat(width - value.length);
}

export function formatReport(reports) {
  const lines = [];
  for (const report of reports) {
    lines.push(`platform ${report.platform}: ${report.ok ? 'PASS' : 'FAIL'}${report.reason ? ` (${report.reason})` : ''}`);
    const width = Math.max(8, ...report.rows.map(row => row.name.length));
    lines.push(`  ${pad('metric', width)}  ${pad('status', 10)}  ${pad('n', 4)}  ${pad('p50', 8)}  ${pad('p95', 8)}  budget`);
    for (const row of report.rows) {
      const budget = row.budget ? Object.entries(row.budget).map(([key, value]) => `${key}=${value}`).join(' ') : '-';
      const detail = row.failures.length ? `  (${row.failures.join('; ')})` : '';
      lines.push(`  ${pad(row.name, width)}  ${pad(row.status, 10)}  ${pad(row.samples, 4)}  ${pad(row.p50Ms ?? '-', 8)}  ${pad(row.p95Ms ?? '-', 8)}  ${budget}${detail}`);
    }
  }
  return lines.join('\n');
}

export function run(argv) {
  const options = parseArgs(argv);
  if (options.help || options.dumps.length === 0) {
    return {code: options.help ? 0 : 2, output: 'usage: check-perf-budgets.mjs --dump <marks.json> [--dump <more.json>] [--budgets <perf-budgets.json>] [--platform <name>] [--json] [--suggest]'};
  }
  const budgets = validateBudgets(readJson(options.budgets), options.budgets);
  const byPlatform = new Map();
  const clocksOf = new Map();
  for (const file of options.dumps) {
    const dump = validateDump(readJson(file), file);
    const platform = options.platform ?? dump.platform;
    let pooled = byPlatform.get(platform);
    if (!pooled) byPlatform.set(platform, (pooled = new Map()));
    clocksOf.set(platform, [...(clocksOf.get(platform) ?? []), typeof dump.clock === 'string' ? dump.clock : 'performance.now']);
    for (const [name, values] of samplesOf(dump)) {
      const list = pooled.get(name) ?? [];
      list.push(...values);
      pooled.set(name, list.sort((a, b) => a - b));
    }
  }
  const reports = [...byPlatform].map(([platform, samples]) => check(budgets, platform, samples, clocksOf.get(platform)));
  const ok = reports.every(report => report.ok);
  if (options.suggest) {
    const suggestions = Object.fromEntries([...byPlatform].map(([platform, samples]) => [platform, suggest(samples, budgets.minSamples)]));
    return {code: ok ? 0 : 1, output: JSON.stringify({reports, suggest: suggestions}, null, 2)};
  }
  return {code: ok ? 0 : 1, output: options.json ? JSON.stringify({ok, reports}, null, 2) : formatReport(reports)};
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const {code, output} = run(process.argv.slice(2));
    console.log(output);
    process.exit(code);
  } catch (error) {
    console.error(`check-perf-budgets: ${error.message}`);
    process.exit(2);
  }
}
