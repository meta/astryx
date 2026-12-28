// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file timeScale.ts
 * @input Raw x values, an explicit x domain, series x hints, an axis
 *   timezone ('local' or 'UTC') and a requested tick count
 * @output The instants a time axis places, its domain, its calendar tick step
 *   and tick instants, the coarser steps above a step, and the registered
 *   marker that identifies a time scale in every copy of the package
 * @position Package-internal calendar engine for Chart's time axis
 */

import type {ChartScale} from './types';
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

const STEP_TABLE: ReadonlyArray<readonly [TimeUnit, number]> = [
  ['second', 1],
  ['second', 5],
  ['second', 15],
  ['second', 30],
  ['minute', 1],
  ['minute', 5],
  ['minute', 15],
  ['minute', 30],
  ['hour', 1],
  ['hour', 3],
  ['hour', 6],
  ['hour', 12],
  ['day', 1],
  ['day', 2],
  ['week', 1],
  ['month', 1],
  ['month', 3],
  ['year', 1],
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
  const durations = STEP_TABLE.map(
    ([unit, count]) => UNIT_DURATION[unit] * count,
  );
  let i = 0;
  while (i < durations.length && durations[i] <= target) {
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
    target / durations[i - 1] < durations[i] / target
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
  for (const [unit, count] of STEP_TABLE) {
    if (UNIT_DURATION[unit] * count > own) {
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
//
// Calendar work runs in "wall time": the axis timezone's wall-clock fields,
// counted in ms as if they were UTC. Plain integer arithmetic keeps a wall
// time near the Date range's ends finite.

/** Days from the Unix epoch to a proleptic Gregorian date; `month` is 1 to 12. */
function daysFromCivil(year: number, month: number, day: number): number {
  const y = month <= 2 ? year - 1 : year;
  const era = Math.floor(y / 400);
  const yearOfEra = y - era * 400;
  const dayOfYear = Math.floor((153 * ((month + 9) % 12) + 2) / 5) + day - 1;
  const dayOfEra =
    yearOfEra * 365 +
    Math.floor(yearOfEra / 4) -
    Math.floor(yearOfEra / 100) +
    dayOfYear;
  return era * 146_097 + dayOfEra - 719_468;
}

/** The proleptic Gregorian date of a day count from the Unix epoch. */
export function civilFromDays(days: number): {
  year: number;
  month: number;
  day: number;
} {
  const z = days + 719_468;
  const era = Math.floor(z / 146_097);
  const dayOfEra = z - era * 146_097;
  const yearOfEra = Math.floor(
    (dayOfEra -
      Math.floor(dayOfEra / 1460) +
      Math.floor(dayOfEra / 36_524) -
      Math.floor(dayOfEra / 146_096)) /
      365,
  );
  const dayOfYear =
    dayOfEra -
    (365 * yearOfEra + Math.floor(yearOfEra / 4) - Math.floor(yearOfEra / 100));
  const shifted = Math.floor((5 * dayOfYear + 2) / 153);
  const day = dayOfYear - Math.floor((153 * shifted + 2) / 5) + 1;
  const month = shifted < 10 ? shifted + 3 : shifted - 9;
  return {year: yearOfEra + era * 400 + (month <= 2 ? 1 : 0), month, day};
}

/** The wall-clock fields of `instant` in `zone`, as ms. */
export function wallTime(instant: number, zone: TimeZoneID): number {
  if (zone === 'UTC') {
    return instant;
  }
  const date = new Date(instant);
  return (
    daysFromCivil(date.getFullYear(), date.getMonth() + 1, date.getDate()) *
      DAY +
    date.getHours() * HOUR +
    date.getMinutes() * MINUTE +
    date.getSeconds() * SECOND +
    date.getMilliseconds()
  );
}

/** How far `zone`'s wall clock is ahead of UTC at `instant`, in ms. */
function offsetAt(instant: number, zone: TimeZoneID): number {
  const whole = Math.floor(instant);
  return wallTime(whole, zone) - whole;
}

/** The first boundary of `step` at or after the wall time `wall`. */
function nextBoundary(step: TimeStep, wall: number): number {
  if (!Number.isFinite(wall)) {
    return NaN;
  }
  const {unit, count} = step;
  if (unit === 'year') {
    let {year} = civilFromDays(Math.floor(wall / DAY));
    if (daysFromCivil(year, 1, 1) * DAY < wall) {
      year++;
    }
    return daysFromCivil(Math.ceil(year / count) * count, 1, 1) * DAY;
  }
  if (unit === 'month') {
    const {year, month} = civilFromDays(Math.floor(wall / DAY));
    // Months counted from January of year 0, so steps start in January.
    let index = year * 12 + month - 1;
    if (daysFromCivil(year, month, 1) * DAY < wall) {
      index++;
    }
    index = Math.ceil(index / count) * count;
    const boundaryYear = Math.floor(index / 12);
    return daysFromCivil(boundaryYear, index - boundaryYear * 12 + 1, 1) * DAY;
  }
  if (unit === 'day' || unit === 'week') {
    let days = Math.ceil(wall / DAY);
    for (;;) {
      if (unit === 'week') {
        // The epoch's first day is a Thursday; Monday is weekday 1.
        const weekday = (((days + 4) % 7) + 7) % 7;
        return (days + ((8 - weekday) % 7)) * DAY;
      }
      if ((civilFromDays(days).day - 1) % count === 0) {
        return days * DAY;
      }
      days++;
    }
  }
  const size = UNIT_DURATION[unit] * count;
  return Math.ceil(wall / size) * size;
}

/**
 * The first instant after `from`, up to `to`, whose offset differs from
 * `offset`, found by bisection on whole milliseconds.
 */
function transitionAfter(
  from: number,
  to: number,
  offset: number,
  zone: TimeZoneID,
): number {
  let before = Math.floor(from);
  let after = Math.ceil(to);
  while (after - before > 1) {
    const middle = Math.floor((before + after) / 2);
    if (offsetAt(middle, zone) === offset) {
      before = middle;
    } else {
      after = middle;
    }
  }
  return after;
}

/**
 * Whether `instant` sits on a boundary of `step` in `zone`: its wall time is
 * a boundary, or it ends a gap in the wall clock that skips a boundary.
 */
export function isOnStepBoundary(
  instant: number,
  step: TimeStep,
  zone: TimeZoneID,
): boolean {
  const wall = wallTime(instant, zone);
  if (nextBoundary(step, wall) === wall) {
    return true;
  }
  if (zone === 'UTC' || !Number.isInteger(instant)) {
    return false;
  }
  const before = offsetAt(instant - 1, zone);
  const after = wall - instant;
  return after > before && nextBoundary(step, instant + before) < wall;
}

/**
 * The instants of `step`'s boundaries in `zone` from `lo` to `hi`, in
 * ascending order. The walk visits each boundary once and bisects only at
 * offset changes, so its work follows the number of ticks, not the length
 * of a gap or a repeat in the wall clock. A boundary that a gap skips moves
 * to the first instant after the gap; a repeated boundary appears at each
 * of its instants.
 */
export function stepInstants(
  step: TimeStep,
  lo: number,
  hi: number,
  zone: TimeZoneID,
): number[] {
  const out: number[] = [];
  const push = (instant: number) => {
    if (instant !== out[out.length - 1]) {
      out.push(instant);
    }
  };
  let from = lo;
  let offset = offsetAt(lo, zone);
  let wall = nextBoundary(step, lo + offset);
  for (;;) {
    const candidate = wall - offset;
    if (!Number.isFinite(candidate)) {
      return out;
    }
    const limit = Math.min(candidate, hi);
    if (zone !== 'UTC' && offsetAt(limit, zone) !== offset) {
      const transition = transitionAfter(from, limit, offset, zone);
      if (transition > hi) {
        return out;
      }
      const next = offsetAt(transition, zone);
      if (next > offset && wall < transition + next) {
        push(transition);
      }
      from = transition;
      offset = next;
      wall = nextBoundary(step, transition + offset);
      continue;
    }
    if (candidate > hi) {
      return out;
    }
    push(candidate);
    from = candidate;
    wall = nextBoundary(step, wall + 1);
  }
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

// A registered key in sharedSlot.ts's format, so a separately evaluated copy
// of the package reads it. It is written out because `bar()` and `line()`
// import this module and must not load the shared-slot code.
const TIME_SCALE = Symbol.for('@astryxdesign/charts/time-scale/v1');

/** What a time scale carries beside its linear millisecond mapping. */
export interface TimeScaleInfo {
  readonly zone: TimeZoneID;
  readonly domain: readonly [number, number] | null;
  /** The width of one time-bar group, in CSS pixels; absent or 0 draws no bar. */
  readonly barGroupWidth?: number;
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
