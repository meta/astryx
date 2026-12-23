// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file timeScale.ts
 * @input Raw x values, an explicit x domain, series x hints, an axis
 *   timezone ('local' or 'UTC') and a requested tick count
 * @output The instants a time axis places, its domain, its calendar tick step
 *   and tick instants, the coarser steps above a step, and the registered
 *   marker that identifies a time scale in every copy of the package
 * @position Package-internal; Chart's layout, ChartAxis and ChartGrid read it
 *
 * Calendar work runs in "wall time": the wall-clock fields of the axis
 * timezone, read as if they were UTC, so calendar boundaries are plain UTC
 * arithmetic. Each wall boundary then maps back to the instants that show it.
 * A wall time the timezone skips maps to the first instant after the gap, and
 * a wall time it repeats maps to each of its instants.
 */

import type {ChartScale} from './types';
import {chartsKey} from './sharedSlot';
import {continuousXValue} from './utils';

/** The largest distance from the epoch, in ms, that a JavaScript `Date` holds. */
export const DATE_RANGE_LIMIT = 8_640_000_000_000_000;

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const WEEK = 7 * DAY;
const MONTH = 30 * DAY;
const YEAR = 365 * DAY;
const SINGLE_INSTANT_PAD = 12 * HOUR;

/** The axis timezone of a time axis. */
export type TimeZoneID = 'local' | 'UTC';

export type TimeUnit =
  | 'millisecond'
  | 'second'
  | 'minute'
  | 'hour'
  | 'day'
  | 'week'
  | 'month'
  | 'year';

/** A calendar distance: a unit and a whole count of it. */
export interface TimeStep {
  readonly unit: TimeUnit;
  readonly count: number;
}

/** The generated ticks of a time axis and the step they fall on. */
export interface TimeTicks {
  readonly step: TimeStep | null;
  readonly instants: readonly number[];
}

/** Whether `ms` is an instant a `Date` can hold. */
export function isInDateRange(ms: number): boolean {
  return Number.isFinite(ms) && Math.abs(ms) <= DATE_RANGE_LIMIT;
}

/**
 * The epoch milliseconds a time axis places for a raw x, or NaN for none. It
 * converts as every continuous axis does and then keeps only the Date range.
 * A conversion that throws, such as for a `Symbol`, throws.
 */
export function timeInstant(raw: unknown): number {
  const value = continuousXValue(raw);
  return isInDateRange(value) ? value : NaN;
}

/**
 * A tick count as the axis and the grid use it: a negative or non-finite
 * count becomes 5, a fraction rounds down, and a count above 1,000 becomes
 * 1,000.
 */
export function sanitizeTickCount(count: number): number {
  return Number.isFinite(count) && count >= 0
    ? Math.min(Math.floor(count), 1000)
    : 5;
}

/**
 * The domain of a time axis. A finite explicit domain inside the Date range is
 * used as given. Otherwise the domain is the extent of the positioned
 * instants and the hints inside the Date range, a single instant widens by
 * 12 hours each way, and no instant gives no domain.
 */
export function resolveTimeDomain(
  explicit: readonly [number, number] | undefined,
  instants: Iterable<number>,
  hints: Iterable<number> = [],
): [number, number] | null {
  if (explicit && isInDateRange(explicit[0]) && isInDateRange(explicit[1])) {
    return [explicit[0], explicit[1]];
  }
  let lo = Infinity;
  let hi = -Infinity;
  const include = (value: number) => {
    if (isInDateRange(value)) {
      lo = Math.min(lo, value);
      hi = Math.max(hi, value);
    }
  };
  for (const value of instants) {
    include(value);
  }
  for (const value of hints) {
    include(value);
  }
  if (lo > hi) {
    return null;
  }
  if (lo === hi) {
    return [
      Math.max(-DATE_RANGE_LIMIT, lo - SINGLE_INSTANT_PAD),
      Math.min(DATE_RANGE_LIMIT, hi + SINGLE_INSTANT_PAD),
    ];
  }
  return [lo, hi];
}

// ─── Steps ────────────────────────────────────────────────────────────────

/**
 * 1, 2 or 5 times a power of ten near `span / count`. The thresholds sit at
 * the geometric means between those factors, as for numeric axis ticks.
 */
function niceStep(span: number, count: number): number {
  const raw = span / count;
  const power = 10 ** Math.floor(Math.log10(raw));
  const error = raw / power;
  const factor =
    error >= Math.sqrt(50)
      ? 10
      : error >= Math.sqrt(10)
        ? 5
        : error >= Math.SQRT2
          ? 2
          : 1;
  return factor * power;
}

const STEP_TABLE: ReadonlyArray<readonly [TimeUnit, number, number]> = [
  ['second', 1, SECOND],
  ['second', 5, 5 * SECOND],
  ['second', 15, 15 * SECOND],
  ['second', 30, 30 * SECOND],
  ['minute', 1, MINUTE],
  ['minute', 5, 5 * MINUTE],
  ['minute', 15, 15 * MINUTE],
  ['minute', 30, 30 * MINUTE],
  ['hour', 1, HOUR],
  ['hour', 3, 3 * HOUR],
  ['hour', 6, 6 * HOUR],
  ['hour', 12, 12 * HOUR],
  ['day', 1, DAY],
  ['day', 2, 2 * DAY],
  ['week', 1, WEEK],
  ['month', 1, MONTH],
  ['month', 3, 3 * MONTH],
  ['year', 1, YEAR],
];

const UNIT_DURATION: Record<TimeUnit, number> = {
  millisecond: 1,
  second: SECOND,
  minute: MINUTE,
  hour: HOUR,
  day: DAY,
  week: WEEK,
  month: MONTH,
  year: YEAR,
};

/** The nominal length of a step in ms, used only to order and pick steps. */
export function stepDuration(step: TimeStep): number {
  return UNIT_DURATION[step.unit] * step.count;
}

/**
 * The step whose boundaries put about `count` ticks between `lo` and `hi`.
 * Between two table steps it takes the one nearer the target by ratio.
 */
export function chooseTimeStep(
  lo: number,
  hi: number,
  count: number,
): TimeStep | null {
  if (!(count > 0) || !(hi > lo)) {
    return null;
  }
  const target = (hi - lo) / count;
  let i = 0;
  while (i < STEP_TABLE.length && STEP_TABLE[i][2] <= target) {
    i++;
  }
  if (i === STEP_TABLE.length) {
    const years = Math.floor(niceStep((hi - lo) / YEAR, count));
    return {unit: 'year', count: Math.max(1, years)};
  }
  if (i === 0) {
    const ms = Math.max(1, Math.floor(niceStep(hi - lo, count)));
    return ms >= SECOND
      ? {unit: 'second', count: 1}
      : {unit: 'millisecond', count: ms};
  }
  const [unit, n] =
    target / STEP_TABLE[i - 1][2] < STEP_TABLE[i][2] / target
      ? STEP_TABLE[i - 1]
      : STEP_TABLE[i];
  return {unit, count: n};
}

/**
 * The steps coarser than `step`, finest first: the rest of the calendar list,
 * then 1, 2 or 5 times a power of ten years up to the span.
 */
export function coarserSteps(step: TimeStep, spanMs: number): TimeStep[] {
  const steps: TimeStep[] = [];
  const own = stepDuration(step);
  if (step.unit === 'millisecond') {
    for (const ms of [1, 2, 5, 10, 20, 50, 100, 200, 500]) {
      if (ms > step.count) {
        steps.push({unit: 'millisecond', count: ms});
      }
    }
  }
  for (const [unit, count, duration] of STEP_TABLE) {
    if (duration > own) {
      steps.push({unit, count});
    }
  }
  const startYears = step.unit === 'year' ? step.count : 1;
  for (let power = 1; power <= DATE_RANGE_LIMIT / YEAR; power *= 10) {
    for (const factor of [1, 2, 5]) {
      const years = factor * power;
      if (years > startYears && years * YEAR <= Math.max(spanMs, YEAR)) {
        steps.push({unit: 'year', count: years});
      }
    }
  }
  return steps;
}

// ─── Wall time ────────────────────────────────────────────────────────────

/** The wall-clock fields of `instant` in `zone`, as UTC milliseconds. */
export function wallTime(instant: number, zone: TimeZoneID): number {
  if (zone === 'UTC') {
    return instant;
  }
  const date = new Date(instant);
  const wall = new Date(0);
  wall.setUTCFullYear(date.getFullYear(), date.getMonth(), date.getDate());
  wall.setUTCHours(
    date.getHours(),
    date.getMinutes(),
    date.getSeconds(),
    date.getMilliseconds(),
  );
  return wall.getTime();
}

/** The instants whose wall time in `zone` is `wall`; skipped walls move forward. */
function instantsAtWall(wall: number, zone: TimeZoneID): number[] {
  if (zone === 'UTC') {
    return [wall];
  }
  const offsets = new Set<number>();
  for (const probe of [wall - DAY, wall, wall + DAY]) {
    if (isInDateRange(probe)) {
      offsets.add(wallTime(probe, zone) - probe);
    }
  }
  const found: number[] = [];
  for (const offset of offsets) {
    const instant = wall - offset;
    if (isInDateRange(instant) && wallTime(instant, zone) === wall) {
      found.push(instant);
    }
  }
  if (found.length > 0 || offsets.size < 2) {
    return found;
  }
  // The wall time falls in a gap: the first instant after it is the moment
  // the clock jumps past it.
  const sorted = [...offsets].sort((a, b) => a - b);
  let before = wall - sorted[sorted.length - 1];
  let after = wall - sorted[0];
  if (!(wallTime(before, zone) < wall && wallTime(after, zone) > wall)) {
    return [];
  }
  while (after - before > 1) {
    const middle = Math.floor((before + after) / 2);
    if (wallTime(middle, zone) > wall) {
      after = middle;
    } else {
      before = middle;
    }
  }
  return [after];
}

/** Wall-time boundaries of `step` from `lo` to `hi`, both included. */
function wallBoundaries(step: TimeStep, lo: number, hi: number): number[] {
  const out: number[] = [];
  const {unit, count} = step;
  if (unit === 'year' || unit === 'month') {
    const start = new Date(lo);
    let year = start.getUTCFullYear();
    let month = unit === 'year' ? 0 : start.getUTCMonth();
    if (unit === 'year') {
      year = Math.floor(year / count) * count;
    } else {
      month = Math.floor(month / count) * count;
    }
    for (;;) {
      const boundary = new Date(0);
      boundary.setUTCFullYear(year, month, 1);
      boundary.setUTCHours(0, 0, 0, 0);
      const value = boundary.getTime();
      if (Number.isNaN(value) && year < 0) {
        // Before the Date range: step on toward it.
      } else if (!(value <= hi)) {
        break;
      }
      if (value >= lo && value <= hi) {
        out.push(value);
      }
      if (unit === 'year') {
        year += count;
      } else {
        month += count;
      }
    }
    return out;
  }
  if (unit === 'day' || unit === 'week') {
    for (let day = Math.floor(lo / DAY) * DAY; day <= hi; day += DAY) {
      if (day < lo) {
        continue;
      }
      const date = new Date(day);
      if (
        unit === 'week'
          ? date.getUTCDay() === 1
          : (date.getUTCDate() - 1) % count === 0
      ) {
        out.push(day);
      }
    }
    return out;
  }
  const size = UNIT_DURATION[unit] * count;
  for (let value = Math.ceil(lo / size) * size; value <= hi; value += size) {
    out.push(value);
  }
  return out;
}

/** Whether `instant` sits on a boundary of `step` in `zone`. */
export function isOnStepBoundary(
  instant: number,
  step: TimeStep,
  zone: TimeZoneID,
): boolean {
  const wall = wallTime(instant, zone);
  return wallBoundaries(step, wall, wall).length === 1;
}

/** The instants of `step`'s boundaries in `zone` from `lo` to `hi`. */
export function stepInstants(
  step: TimeStep,
  lo: number,
  hi: number,
  zone: TimeZoneID,
): number[] {
  const loWall = wallTime(lo, zone);
  const hiWall = wallTime(hi, zone);
  const loOffset = loWall - lo;
  const hiOffset = hiWall - hi;
  // Repeats and gaps near the ends can put a boundary instant inside the
  // domain whose wall time lies just outside the end walls.
  const margin =
    Math.abs(hiOffset - loOffset) + Math.min(DAY, stepDuration(step));
  const wallLo = Math.max(
    -DATE_RANGE_LIMIT,
    lo + Math.min(loOffset, hiOffset) - margin,
  );
  const wallHi = Math.min(
    DATE_RANGE_LIMIT,
    hi + Math.max(loOffset, hiOffset) + margin,
  );
  const seen = new Set<number>();
  for (const wall of wallBoundaries(step, wallLo, wallHi)) {
    for (const instant of instantsAtWall(wall, zone)) {
      if (instant >= lo && instant <= hi) {
        seen.add(instant);
      }
    }
  }
  return [...seen].sort((a, b) => a - b);
}

/**
 * The tick instants of a time axis over `domain`, in the order of the domain:
 * a descending domain lists later instants first. An equal domain has one
 * tick when its instant is a whole millisecond and the count is positive.
 */
export function generateTimeTicks(
  domain: readonly [number, number] | null,
  zone: TimeZoneID,
  tickCount: number,
): TimeTicks {
  const count = sanitizeTickCount(tickCount);
  if (domain == null || count === 0) {
    return {step: null, instants: []};
  }
  const [d0, d1] = domain;
  if (d0 === d1) {
    return Number.isInteger(d0) && isInDateRange(d0)
      ? {step: {unit: 'millisecond', count: 1}, instants: [d0]}
      : {step: null, instants: []};
  }
  const lo = Math.min(d0, d1);
  const hi = Math.max(d0, d1);
  const step = chooseTimeStep(lo, hi, count);
  if (step == null) {
    return {step: null, instants: []};
  }
  const instants = stepInstants(step, lo, hi, zone);
  return {step, instants: d1 < d0 ? instants.reverse() : instants};
}

// ─── Scale identity ───────────────────────────────────────────────────────

// A registered key, so a separately evaluated copy of the package reads it.
const TIME_SCALE = /* @__PURE__ */ chartsKey('time-scale', 1);

/** What a time scale carries beside its linear millisecond mapping. */
export interface TimeScaleInfo {
  readonly zone: TimeZoneID;
  readonly domain: readonly [number, number] | null;
}

/** Marks `scale` as the time axis of a chart and returns it. */
export function markTimeScale<T extends ChartScale>(
  scale: T,
  info: TimeScaleInfo,
): T {
  Object.defineProperty(scale, TIME_SCALE, {value: info, enumerable: false});
  return scale;
}

/** The time-axis facts of `scale`, or undefined for any other scale. */
export function timeScaleInfo(scale: ChartScale): TimeScaleInfo | undefined {
  return Object.hasOwn(scale, TIME_SCALE)
    ? (scale as unknown as Record<symbol, TimeScaleInfo>)[TIME_SCALE]
    : undefined;
}
