// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file timeScale.test.ts
 * @input The time-axis helpers in timeScale.ts
 * @output Tests for time domains, tick steps and tick instants in local time
 *   and UTC. Expected instants are written as ISO 8601 strings with an
 *   explicit offset, so no expectation comes from the code under test.
 * @position Colocated test for timeScale.ts
 */

import {afterEach, describe, expect, it} from 'vitest';
import {scaleLinear} from 'd3-scale';
import {
  DATE_RANGE_LIMIT,
  chooseTimeStep,
  coarserSteps,
  generateTimeTicks,
  isOnStepBoundary,
  markTimeScale,
  resolveTimeDomain,
  sanitizeTickCount,
  timeInstant,
  timeScaleInfo,
  type TimeZoneID,
} from './timeScale';

const ORIGINAL_TZ = process.env.TZ;

/** Runs the rest of a test with the process in `zone`, checked by an offset. */
function useProcessTimeZone(zone: string, januaryOffsetMinutes: number) {
  process.env.TZ = zone;
  // Node resets its timezone cache when TZ changes. Check it took effect.
  expect(new Date('2024-01-15T12:00:00Z').getTimezoneOffset()).toBe(
    januaryOffsetMinutes,
  );
}

afterEach(() => {
  if (ORIGINAL_TZ === undefined) {
    delete process.env.TZ;
  } else {
    process.env.TZ = ORIGINAL_TZ;
  }
});

const ms = (iso: string) => Date.parse(iso);
const isoList = (instants: readonly number[]) =>
  instants.map(instant => new Date(instant).toISOString());
const ticks = (
  from: string,
  to: string,
  count: number,
  zone: TimeZoneID = 'UTC',
) => generateTimeTicks([ms(from), ms(to)], zone, count);

describe('sanitizeTickCount', () => {
  it.each([
    [-1, 5],
    [Number.NaN, 5],
    [Number.POSITIVE_INFINITY, 5],
    [2.7, 2],
    [0, 0],
    [5, 5],
    [5000, 1000],
  ])('turns %s into %s', (count, expected) => {
    expect(sanitizeTickCount(count)).toBe(expected);
  });
});

describe('timeInstant', () => {
  it('places a Date at its instant and a number at that many ms', () => {
    expect(timeInstant(new Date('2024-03-01T00:00:00Z'))).toBe(
      1_709_251_200_000,
    );
    expect(timeInstant(86_400_000)).toBe(86_400_000);
  });

  it('places values that are not dates as a linear axis does', () => {
    expect(timeInstant('2024')).toBe(2024);
    expect(timeInstant(Object(7))).toBe(7);
    expect(timeInstant([4])).toBe(4);
    expect(timeInstant([])).toBe(0);
  });

  it('parses no date string and places no invalid or missing x', () => {
    expect(timeInstant('2024-01-01')).toBeNaN();
    expect(timeInstant('2024-01-01T00:00:00Z')).toBeNaN();
    expect(timeInstant(new Date(Number.NaN))).toBeNaN();
    expect(timeInstant(null)).toBeNaN();
    expect(timeInstant(undefined)).toBeNaN();
  });

  it('keeps only the Date range', () => {
    expect(timeInstant(8.64e15)).toBe(8.64e15);
    expect(timeInstant(-8.64e15)).toBe(-8.64e15);
    expect(timeInstant(1e16)).toBeNaN();
    expect(timeInstant(-1e16)).toBeNaN();
  });

  it('lets a conversion that throws throw', () => {
    expect(() => timeInstant(Symbol('x'))).toThrow(TypeError);
  });
});

describe('resolveTimeDomain', () => {
  const day1 = ms('2024-01-01T00:00:00Z');
  const day2 = ms('2024-01-02T00:00:00Z');
  const day23 = ms('2024-01-23T00:00:00Z');

  it('uses a finite explicit domain inside the Date range as given', () => {
    expect(resolveTimeDomain([day1, day2], [day23])).toEqual([day1, day2]);
    expect(resolveTimeDomain([day2, day1], [])).toEqual([day2, day1]);
    expect(resolveTimeDomain([day1, day1], [day23])).toEqual([day1, day1]);
  });

  it('ignores an explicit domain with an end that is not finite or out of range', () => {
    expect(resolveTimeDomain([Number.NaN, day2], [day1, day23])).toEqual([
      day1,
      day23,
    ]);
    expect(resolveTimeDomain([day1, 1e16], [day1, day23])).toEqual([
      day1,
      day23,
    ]);
  });

  it('fits the data without rounding and joins hints inside the Date range', () => {
    const a = ms('2024-01-03T05:17:00Z');
    const b = ms('2024-02-11T21:02:00Z');
    expect(resolveTimeDomain(undefined, [b, a])).toEqual([a, b]);
    expect(resolveTimeDomain(undefined, [a, b], [day1, 1e16])).toEqual([
      day1,
      b,
    ]);
  });

  it('widens a single instant by 12 hours each way, clamped to the Date range', () => {
    expect(resolveTimeDomain(undefined, [day2, day2])).toEqual([
      ms('2024-01-01T12:00:00Z'),
      ms('2024-01-02T12:00:00Z'),
    ]);
    expect(resolveTimeDomain(undefined, [DATE_RANGE_LIMIT])).toEqual([
      DATE_RANGE_LIMIT - 43_200_000,
      DATE_RANGE_LIMIT,
    ]);
  });

  it('has no domain without an instant', () => {
    expect(resolveTimeDomain(undefined, [])).toBeNull();
    expect(resolveTimeDomain(undefined, [Number.NaN, 1e16])).toBeNull();
  });
});

describe('generateTimeTicks in UTC', () => {
  it('puts 1 ms ticks on a tiny span and never steps below 1 ms', () => {
    expect(generateTimeTicks([0, 3], 'UTC', 100).instants).toEqual([
      0, 1, 2, 3,
    ]);
  });

  it('puts 2 ms ticks on whole multiples within the second', () => {
    expect(generateTimeTicks([1001, 1010], 'UTC', 5).instants).toEqual([
      1002, 1004, 1006, 1008, 1010,
    ]);
  });

  it('puts 15-second ticks at :00, :15, :30 and :45', () => {
    const result = ticks('2024-05-01T10:00:00Z', '2024-05-01T10:01:00Z', 5);
    expect(result.step).toEqual({unit: 'second', count: 15});
    expect(isoList(result.instants)).toEqual([
      '2024-05-01T10:00:00.000Z',
      '2024-05-01T10:00:15.000Z',
      '2024-05-01T10:00:30.000Z',
      '2024-05-01T10:00:45.000Z',
      '2024-05-01T10:01:00.000Z',
    ]);
  });

  it('puts 15-minute ticks on the quarter hours', () => {
    const result = ticks('2024-05-01T10:07:00Z', '2024-05-01T11:07:00Z', 4);
    expect(result.step).toEqual({unit: 'minute', count: 15});
    expect(isoList(result.instants)).toEqual([
      '2024-05-01T10:15:00.000Z',
      '2024-05-01T10:30:00.000Z',
      '2024-05-01T10:45:00.000Z',
      '2024-05-01T11:00:00.000Z',
    ]);
  });

  it('puts 6-hour ticks at 00:00, 06:00, 12:00 and 18:00', () => {
    const result = ticks('2024-05-01T00:00:00Z', '2024-05-02T00:00:00Z', 4);
    expect(result.step).toEqual({unit: 'hour', count: 6});
    expect(isoList(result.instants)).toEqual([
      '2024-05-01T00:00:00.000Z',
      '2024-05-01T06:00:00.000Z',
      '2024-05-01T12:00:00.000Z',
      '2024-05-01T18:00:00.000Z',
      '2024-05-02T00:00:00.000Z',
    ]);
  });

  it('includes 29 February on a leap-year day axis', () => {
    const result = ticks('2024-02-27T00:00:00Z', '2024-03-02T00:00:00Z', 4);
    expect(result.step).toEqual({unit: 'day', count: 1});
    expect(isoList(result.instants)).toEqual([
      '2024-02-27T00:00:00.000Z',
      '2024-02-28T00:00:00.000Z',
      '2024-02-29T00:00:00.000Z',
      '2024-03-01T00:00:00.000Z',
      '2024-03-02T00:00:00.000Z',
    ]);
  });

  it('restarts a 2-day step on the first of the month', () => {
    const result = ticks('2024-01-26T00:00:00Z', '2024-02-06T00:00:00Z', 6);
    expect(result.step).toEqual({unit: 'day', count: 2});
    expect(isoList(result.instants)).toEqual([
      '2024-01-27T00:00:00.000Z',
      '2024-01-29T00:00:00.000Z',
      '2024-01-31T00:00:00.000Z',
      '2024-02-01T00:00:00.000Z',
      '2024-02-03T00:00:00.000Z',
      '2024-02-05T00:00:00.000Z',
    ]);
  });

  it('puts week ticks on Mondays at 00:00', () => {
    // 3 January 2024 is a Wednesday; 8 January is a Monday.
    const result = ticks('2024-01-03T00:00:00Z', '2024-02-28T00:00:00Z', 8);
    expect(result.step).toEqual({unit: 'week', count: 1});
    expect(isoList(result.instants)).toEqual([
      '2024-01-08T00:00:00.000Z',
      '2024-01-15T00:00:00.000Z',
      '2024-01-22T00:00:00.000Z',
      '2024-01-29T00:00:00.000Z',
      '2024-02-05T00:00:00.000Z',
      '2024-02-12T00:00:00.000Z',
      '2024-02-19T00:00:00.000Z',
      '2024-02-26T00:00:00.000Z',
    ]);
  });

  it('puts month ticks on the first day of each month', () => {
    const result = ticks('2024-01-15T00:00:00Z', '2024-06-15T00:00:00Z', 5);
    expect(result.step).toEqual({unit: 'month', count: 1});
    expect(isoList(result.instants)).toEqual([
      '2024-02-01T00:00:00.000Z',
      '2024-03-01T00:00:00.000Z',
      '2024-04-01T00:00:00.000Z',
      '2024-05-01T00:00:00.000Z',
      '2024-06-01T00:00:00.000Z',
    ]);
  });

  it('puts 3-month ticks on 1 January, April, July and October', () => {
    const result = ticks('2023-02-01T00:00:00Z', '2025-01-01T00:00:00Z', 8);
    expect(result.step).toEqual({unit: 'month', count: 3});
    expect(isoList(result.instants)).toEqual([
      '2023-04-01T00:00:00.000Z',
      '2023-07-01T00:00:00.000Z',
      '2023-10-01T00:00:00.000Z',
      '2024-01-01T00:00:00.000Z',
      '2024-04-01T00:00:00.000Z',
      '2024-07-01T00:00:00.000Z',
      '2024-10-01T00:00:00.000Z',
      '2025-01-01T00:00:00.000Z',
    ]);
  });

  it('puts multi-year ticks on 1 January of years divisible by the step', () => {
    const result = ticks('1973-06-01T00:00:00Z', '2024-06-01T00:00:00Z', 5);
    expect(result.step).toEqual({unit: 'year', count: 10});
    expect(isoList(result.instants)).toEqual([
      '1980-01-01T00:00:00.000Z',
      '1990-01-01T00:00:00.000Z',
      '2000-01-01T00:00:00.000Z',
      '2010-01-01T00:00:00.000Z',
      '2020-01-01T00:00:00.000Z',
    ]);
  });

  it('steps long spans by 1, 2 or 5 times a power of ten years', () => {
    const result = ticks('1900-01-01T00:00:00Z', '2100-01-01T00:00:00Z', 4);
    expect(result.step).toEqual({unit: 'year', count: 50});
    expect(isoList(result.instants)).toEqual([
      '1900-01-01T00:00:00.000Z',
      '1950-01-01T00:00:00.000Z',
      '2000-01-01T00:00:00.000Z',
      '2050-01-01T00:00:00.000Z',
      '2100-01-01T00:00:00.000Z',
    ]);
  });

  it('includes both ends when they lie on boundaries', () => {
    const result = ticks('2024-01-01T00:00:00Z', '2024-01-05T00:00:00Z', 4);
    expect(result.instants[0]).toBe(ms('2024-01-01T00:00:00Z'));
    expect(result.instants.at(-1)).toBe(ms('2024-01-05T00:00:00Z'));
  });

  it('lists a descending domain from later to earlier instants', () => {
    const ascending = ticks('2024-01-01T00:00:00Z', '2024-01-05T00:00:00Z', 4);
    const descending = ticks('2024-01-05T00:00:00Z', '2024-01-01T00:00:00Z', 4);
    expect(descending.instants).toEqual([...ascending.instants].reverse());
  });

  it('sanitizes the tick count', () => {
    const domain: [number, number] = [
      ms('2024-01-01T00:00:00Z'),
      ms('2024-12-31T00:00:00Z'),
    ];
    const five = generateTimeTicks(domain, 'UTC', 5).instants;
    expect(generateTimeTicks(domain, 'UTC', -1).instants).toEqual(five);
    expect(generateTimeTicks(domain, 'UTC', Number.NaN).instants).toEqual(five);
    expect(generateTimeTicks(domain, 'UTC', 2.7).instants).toEqual(
      generateTimeTicks(domain, 'UTC', 2).instants,
    );
    expect(generateTimeTicks(domain, 'UTC', 0).instants).toEqual([]);
    expect(generateTimeTicks(domain, 'UTC', 5000).instants).toEqual(
      generateTimeTicks(domain, 'UTC', 1000).instants,
    );
  });

  it('gives the same instants for the same inputs', () => {
    const a = ticks('2021-03-04T05:06:07Z', '2021-09-10T11:12:13Z', 7);
    const b = ticks('2021-03-04T05:06:07Z', '2021-09-10T11:12:13Z', 7);
    expect(a).toEqual(b);
  });

  it('keeps an equal domain exact', () => {
    const t = ms('2024-01-01T12:34:56.789Z');
    expect(generateTimeTicks([t, t], 'UTC', 5)).toEqual({
      step: {unit: 'millisecond', count: 1},
      instants: [t],
    });
    expect(generateTimeTicks([1.1, 1.1], 'UTC', 5).instants).toEqual([]);
    expect(generateTimeTicks([t, t], 'UTC', 0).instants).toEqual([]);
  });

  it('draws no ticks without a domain', () => {
    expect(generateTimeTicks(null, 'UTC', 5)).toEqual({
      step: null,
      instants: [],
    });
  });

  it('keeps ticks inside the Date range at its end', () => {
    const result = generateTimeTicks(
      [DATE_RANGE_LIMIT - 86_400_000 * 3, DATE_RANGE_LIMIT],
      'UTC',
      3,
    );
    expect(result.instants.length).toBeGreaterThan(0);
    for (const instant of result.instants) {
      expect(Math.abs(instant)).toBeLessThanOrEqual(DATE_RANGE_LIMIT);
      expect(new Date(instant).getUTCHours()).toBe(0);
    }
  });
});

describe('generateTimeTicks in the local timezone', () => {
  it('ticks each instant of the repeated hour when daylight saving time ends', () => {
    useProcessTimeZone('America/Los_Angeles', 480);
    const result = generateTimeTicks(
      [ms('2024-11-03T00:00:00-07:00'), ms('2024-11-03T04:00:00-08:00')],
      'local',
      6,
    );
    expect(result.step).toEqual({unit: 'hour', count: 1});
    expect(isoList(result.instants)).toEqual([
      '2024-11-03T07:00:00.000Z', // 00:00 PDT
      '2024-11-03T08:00:00.000Z', // 01:00 PDT
      '2024-11-03T09:00:00.000Z', // 01:00 PST
      '2024-11-03T10:00:00.000Z', // 02:00 PST
      '2024-11-03T11:00:00.000Z', // 03:00 PST
      '2024-11-03T12:00:00.000Z', // 04:00 PST
    ]);
  });

  it('moves a skipped boundary to the first instant after the gap, once', () => {
    useProcessTimeZone('America/Los_Angeles', 480);
    const result = generateTimeTicks(
      [ms('2024-03-10T01:00:00-08:00'), ms('2024-03-10T04:00:00-07:00')],
      'local',
      4,
    );
    expect(result.step).toEqual({unit: 'minute', count: 30});
    // 02:00 and 02:30 do not exist; both move to 03:00 PDT, listed once.
    expect(isoList(result.instants)).toEqual([
      '2024-03-10T09:00:00.000Z', // 01:00 PST
      '2024-03-10T09:30:00.000Z', // 01:30 PST
      '2024-03-10T10:00:00.000Z', // 03:00 PDT
      '2024-03-10T10:30:00.000Z', // 03:30 PDT
      '2024-03-10T11:00:00.000Z', // 04:00 PDT
    ]);
  });

  it('moves a skipped hour boundary to the end of a 30-minute gap', () => {
    // Lord Howe Island moves its clocks from 02:00 to 02:30.
    useProcessTimeZone('Australia/Lord_Howe', -660);
    const result = generateTimeTicks(
      [ms('2024-10-06T00:00:00+10:30'), ms('2024-10-06T04:00:00+11:00')],
      'local',
      4,
    );
    expect(result.step).toEqual({unit: 'hour', count: 1});
    expect(isoList(result.instants)).toEqual([
      '2024-10-05T13:30:00.000Z', // 00:00 +10:30
      '2024-10-05T14:30:00.000Z', // 01:00 +10:30
      '2024-10-05T15:30:00.000Z', // 02:30 +11:00, where 02:00 moves
      '2024-10-05T16:00:00.000Z', // 03:00 +11:00
      '2024-10-05T17:00:00.000Z', // 04:00 +11:00
    ]);
  });

  it('puts UTC ticks on UTC boundaries whatever the process timezone', () => {
    useProcessTimeZone('America/Los_Angeles', 480);
    const result = generateTimeTicks(
      [ms('2024-11-03T00:00:00-07:00'), ms('2024-11-03T04:00:00-08:00')],
      'UTC',
      6,
    );
    expect(isoList(result.instants)).toEqual([
      '2024-11-03T07:00:00.000Z',
      '2024-11-03T08:00:00.000Z',
      '2024-11-03T09:00:00.000Z',
      '2024-11-03T10:00:00.000Z',
      '2024-11-03T11:00:00.000Z',
      '2024-11-03T12:00:00.000Z',
    ]);
  });

  it('puts day and month ticks on local midnight at +05:30', () => {
    useProcessTimeZone('Asia/Kolkata', -330);
    const days = generateTimeTicks(
      [ms('2024-01-01T00:00:00+05:30'), ms('2024-01-04T00:00:00+05:30')],
      'local',
      3,
    );
    expect(isoList(days.instants)).toEqual([
      '2023-12-31T18:30:00.000Z',
      '2024-01-01T18:30:00.000Z',
      '2024-01-02T18:30:00.000Z',
      '2024-01-03T18:30:00.000Z',
    ]);
    const months = generateTimeTicks(
      [ms('2024-01-15T00:00:00+05:30'), ms('2024-04-15T00:00:00+05:30')],
      'local',
      3,
    );
    expect(isoList(months.instants)).toEqual([
      '2024-01-31T18:30:00.000Z',
      '2024-02-29T18:30:00.000Z',
      '2024-03-31T18:30:00.000Z',
    ]);
  });

  it('puts day ticks on UTC midnight at +05:30 when the axis is in UTC', () => {
    useProcessTimeZone('Asia/Kolkata', -330);
    const days = generateTimeTicks(
      [ms('2024-01-01T00:00:00Z'), ms('2024-01-04T00:00:00Z')],
      'UTC',
      3,
    );
    expect(isoList(days.instants)).toEqual([
      '2024-01-01T00:00:00.000Z',
      '2024-01-02T00:00:00.000Z',
      '2024-01-03T00:00:00.000Z',
      '2024-01-04T00:00:00.000Z',
    ]);
  });

  it('puts hour ticks on the local hour at a 45-minute offset', () => {
    useProcessTimeZone('Asia/Kathmandu', -345);
    const result = generateTimeTicks(
      [ms('2024-01-01T00:00:00+05:45'), ms('2024-01-01T03:00:00+05:45')],
      'local',
      3,
    );
    expect(isoList(result.instants)).toEqual([
      '2023-12-31T18:15:00.000Z',
      '2023-12-31T19:15:00.000Z',
      '2023-12-31T20:15:00.000Z',
      '2023-12-31T21:15:00.000Z',
    ]);
  });

  it('puts year ticks on 1 January local midnight', () => {
    useProcessTimeZone('America/Los_Angeles', 480);
    const result = generateTimeTicks(
      [ms('2020-06-01T00:00:00-07:00'), ms('2024-06-01T00:00:00-07:00')],
      'local',
      4,
    );
    expect(result.step).toEqual({unit: 'year', count: 1});
    expect(isoList(result.instants)).toEqual([
      '2021-01-01T08:00:00.000Z',
      '2022-01-01T08:00:00.000Z',
      '2023-01-01T08:00:00.000Z',
      '2024-01-01T08:00:00.000Z',
    ]);
  });
});

describe('generateTimeTicks near a clock change at fine steps', () => {
  // The old walk enumerated every wall time of the gap: about 10.8 million
  // candidates for a one-second window at 1 ms steps.
  const COST_LIMIT_MS = 250;

  it('ticks every millisecond of a one-second window across a gap, quickly', () => {
    useProcessTimeZone('America/Los_Angeles', 480);
    const lo = ms('2024-03-10T09:59:59.500Z');
    const hi = ms('2024-03-10T10:00:00.500Z');
    const started = performance.now();
    const result = generateTimeTicks([lo, hi], 'local', 1000);
    const elapsed = performance.now() - started;
    expect(result.step).toEqual({unit: 'millisecond', count: 1});
    expect(result.instants).toEqual(
      Array.from({length: 1001}, (_, i) => lo + i),
    );
    expect(elapsed).toBeLessThan(COST_LIMIT_MS);
  });

  it('ticks a one-minute window across a repeat at 50 ms, quickly', () => {
    useProcessTimeZone('America/Los_Angeles', 480);
    const lo = ms('2024-11-03T08:59:30Z');
    const hi = ms('2024-11-03T09:00:30Z');
    const started = performance.now();
    const result = generateTimeTicks([lo, hi], 'local', 1000);
    const elapsed = performance.now() - started;
    expect(result.step).toEqual({unit: 'millisecond', count: 50});
    expect(result.instants).toEqual(
      Array.from({length: 1201}, (_, i) => lo + i * 50),
    );
    expect(elapsed).toBeLessThan(COST_LIMIT_MS);
  });
});

describe('generateTimeTicks at the ends of the Date range in local time', () => {
  it('keeps local midnights east of UTC at the upper end', () => {
    useProcessTimeZone('Asia/Kolkata', -330);
    const result = generateTimeTicks(
      [DATE_RANGE_LIMIT - 3 * 86_400_000, DATE_RANGE_LIMIT],
      'local',
      3,
    );
    expect(isoList(result.instants)).toEqual([
      '+275760-09-10T18:30:00.000Z',
      '+275760-09-11T18:30:00.000Z',
      '+275760-09-12T18:30:00.000Z',
    ]);
  });

  it('keeps local midnights west of UTC at the lower end', () => {
    useProcessTimeZone('America/Los_Angeles', 480);
    // Local midnight as the engine reads it, through Date's own setters.
    const localMidnight = (day: number) => {
      const date = new Date(0);
      date.setFullYear(-271821, 3, day);
      date.setHours(0, 0, 0, 0);
      return date.getTime();
    };
    const result = generateTimeTicks(
      [-DATE_RANGE_LIMIT, -DATE_RANGE_LIMIT + 3 * 86_400_000],
      'local',
      3,
    );
    expect(result.instants).toEqual([
      localMidnight(20),
      localMidnight(21),
      localMidnight(22),
    ]);
  });
});

describe('chooseTimeStep', () => {
  it('picks the nearer table step by ratio', () => {
    // 12 s per tick: 15 s is 1.25 times away, 5 s is 2.4 times away.
    expect(chooseTimeStep(0, 60_000, 5)).toEqual({unit: 'second', count: 15});
    // 50 min per tick: 1 h is 1.2 times away, 30 min is 1.67 times away.
    expect(chooseTimeStep(0, 5 * 3_600_000, 6)).toEqual({
      unit: 'hour',
      count: 1,
    });
  });

  it('has no step without a positive count or span', () => {
    expect(chooseTimeStep(0, 10, 0)).toBeNull();
    expect(chooseTimeStep(10, 10, 5)).toBeNull();
  });
});

describe('isOnStepBoundary and coarserSteps', () => {
  it('reads boundaries on the wall clock of the axis timezone', () => {
    useProcessTimeZone('America/Los_Angeles', 480);
    const localMonday = ms('2024-01-08T00:00:00-08:00');
    expect(
      isOnStepBoundary(localMonday, {unit: 'week', count: 1}, 'local'),
    ).toBe(true);
    expect(isOnStepBoundary(localMonday, {unit: 'week', count: 1}, 'UTC')).toBe(
      false,
    );
    expect(
      isOnStepBoundary(
        ms('2024-04-01T00:00:00Z'),
        {unit: 'month', count: 3},
        'UTC',
      ),
    ).toBe(true);
    expect(
      isOnStepBoundary(
        ms('2024-05-01T00:00:00Z'),
        {unit: 'month', count: 3},
        'UTC',
      ),
    ).toBe(false);
  });

  it('counts a boundary that a gap moves forward as on the boundary', () => {
    useProcessTimeZone('Australia/Lord_Howe', -660);
    const hour = {unit: 'hour', count: 1} as const;
    // 02:00 does not exist on 6 October 2024; ticks put it at 02:30 +11:00.
    const moved = ms('2024-10-06T02:30:00+11:00');
    expect(isOnStepBoundary(moved, hour, 'local')).toBe(true);
    expect(isOnStepBoundary(moved + 60_000, hour, 'local')).toBe(false);
    expect(isOnStepBoundary(moved, hour, 'UTC')).toBe(false);
  });

  it('lists the coarser calendar steps, finest first', () => {
    expect(coarserSteps({unit: 'day', count: 1}, 3 * 365 * 86_400_000)).toEqual(
      [
        {unit: 'day', count: 2},
        {unit: 'week', count: 1},
        {unit: 'month', count: 1},
        {unit: 'month', count: 3},
        {unit: 'year', count: 1},
        {unit: 'year', count: 2},
      ],
    );
  });
});

describe('time scale identity', () => {
  it('marks a time scale under a registered key that another package copy reads', () => {
    const scale = markTimeScale(scaleLinear(), {
      zone: 'UTC',
      domain: [0, 1],
    });
    expect(timeScaleInfo(scale)).toEqual({zone: 'UTC', domain: [0, 1]});
    const key = Symbol.for('@astryxdesign/charts/time-scale/v1');
    expect((scale as unknown as Record<symbol, unknown>)[key]).toEqual({
      zone: 'UTC',
      domain: [0, 1],
    });
    expect(Object.getOwnPropertyDescriptor(scale, key)?.enumerable).toBe(false);
  });

  it('reads no time facts on an ordinary scale or a copy', () => {
    const scale = markTimeScale(scaleLinear(), {zone: 'local', domain: null});
    expect(timeScaleInfo(scaleLinear())).toBeUndefined();
    expect(timeScaleInfo(scale.copy())).toBeUndefined();
  });
});
