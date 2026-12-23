// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file timeLabels.test.ts
 * @input The default time tick text and the time label fit in timeLabels.ts
 * @output Tests for the default date text of time ticks, against
 *   hand-written expected strings, and for the label selection at calendar
 *   boundaries
 * @position Colocated test for timeLabels.ts
 */

import {afterEach, describe, expect, it, vi} from 'vitest';
import {DEFAULT_LABEL_METRICS} from './categoryLabelFit';
import {
  defaultTimeTickTexts,
  planTimeLabels,
  timeLabelCap,
  type TimeLabelInput,
} from './timeLabels';
import type {TimeStep} from './timeScale';

const ORIGINAL_TZ = process.env.TZ;

function useProcessTimeZone(zone: string, januaryOffsetMinutes: number) {
  process.env.TZ = zone;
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
/** The instant of 1 January of a proleptic Gregorian `year`, in UTC. */
const yearStart = (year: number) => {
  const date = new Date(0);
  date.setUTCFullYear(year, 0, 1);
  date.setUTCHours(0, 0, 0, 0);
  return date.getTime();
};
// Some ICU versions put a narrow no-break space before the day period; the
// expectations use a plain space.
const texts = (...args: Parameters<typeof defaultTimeTickTexts>) =>
  defaultTimeTickTexts(...args).map(text => text.replace(/\u202f/g, ' '));

const YEAR: TimeStep = {unit: 'year', count: 1};
const MONTH: TimeStep = {unit: 'month', count: 1};
const DAY: TimeStep = {unit: 'day', count: 1};
const HOUR: TimeStep = {unit: 'hour', count: 1};

describe('defaultTimeTickTexts: hand-written en-US text', () => {
  it('reads year steps as years', () => {
    expect(
      texts(
        [yearStart(2020), yearStart(2021), yearStart(2022)],
        YEAR,
        'UTC',
        'en-US',
        'gregory',
      ),
    ).toEqual(['2020', '2021', '2022']);
  });

  it('adds the year to the first month and where the year changes', () => {
    expect(
      texts(
        [
          ms('2023-11-01T00:00:00Z'),
          ms('2023-12-01T00:00:00Z'),
          ms('2024-01-01T00:00:00Z'),
          ms('2024-02-01T00:00:00Z'),
        ],
        MONTH,
        'UTC',
        'en-US',
        'gregory',
      ),
    ).toEqual(['Nov 2023', 'Dec', 'Jan 2024', 'Feb']);
  });

  it('reads day steps as a month and a day across a month end', () => {
    expect(
      texts(
        [
          ms('2024-01-30T00:00:00Z'),
          ms('2024-01-31T00:00:00Z'),
          ms('2024-02-01T00:00:00Z'),
        ],
        DAY,
        'UTC',
        'en-US',
        'gregory',
      ),
    ).toEqual(['Jan 30, 2024', 'Jan 31', 'Feb 1']);
  });

  it('reads hour steps as times, with the date first and where it changes', () => {
    expect(
      texts(
        [
          ms('2024-01-01T22:00:00Z'),
          ms('2024-01-01T23:00:00Z'),
          ms('2024-01-02T00:00:00Z'),
          ms('2024-01-02T01:05:00Z'),
        ],
        HOUR,
        'UTC',
        'en-US',
        'gregory',
      ),
    ).toEqual([
      `Jan 1, 2024, 10:00 PM`,
      `11:00 PM`,
      `Jan 2, 12:00 AM`,
      `1:05 AM`,
    ]);
  });

  it('adds the year at a year boundary of an hour axis', () => {
    expect(
      texts(
        [ms('2023-12-31T23:00:00Z'), ms('2024-01-01T00:00:00Z')],
        HOUR,
        'UTC',
        'en-US',
        'gregory',
      ),
    ).toEqual([`Dec 31, 2023, 11:00 PM`, `Jan 1, 2024, 12:00 AM`]);
  });

  it('reads context in ascending time on a descending axis', () => {
    expect(
      texts(
        [
          ms('2024-02-01T00:00:00Z'),
          ms('2024-01-31T00:00:00Z'),
          ms('2024-01-30T00:00:00Z'),
        ],
        DAY,
        'UTC',
        'en-US',
        'gregory',
      ),
    ).toEqual(['Feb 1', 'Jan 31', 'Jan 30, 2024']);
  });

  it('shows the era on every year field when a tick falls before year 1', () => {
    // Proleptic Gregorian year -1 is 2 BC.
    expect(
      texts([yearStart(-1), yearStart(2)], YEAR, 'UTC', 'en-US', 'gregory'),
    ).toEqual(['2 BC', '2 AD']);
  });

  it('shows the offset at each instant of a repeated wall time in local time', () => {
    useProcessTimeZone('America/Los_Angeles', 480);
    expect(
      texts(
        [
          ms('2024-11-03T07:00:00Z'),
          ms('2024-11-03T08:00:00Z'),
          ms('2024-11-03T09:00:00Z'),
          ms('2024-11-03T10:00:00Z'),
        ],
        HOUR,
        'local',
        'en-US',
        'gregory',
      ),
    ).toEqual([
      `Nov 3, 2024, 12:00 AM`,
      `1:00 AM GMT-7`,
      `1:00 AM GMT-8`,
      `2:00 AM`,
    ]);
  });

  it('shows no offset around an hour skipped when daylight saving time starts', () => {
    useProcessTimeZone('America/Los_Angeles', 480);
    expect(
      texts(
        [ms('2024-03-10T09:00:00Z'), ms('2024-03-10T10:00:00Z')],
        HOUR,
        'local',
        'en-US',
        'gregory',
      ),
    ).toEqual(['Mar 10, 2024, 1:00 AM', '3:00 AM']);
  });

  it('shows no offset for the same wall time on two days', () => {
    expect(
      texts(
        [ms('2024-01-01T06:00:00Z'), ms('2024-01-02T06:00:00Z')],
        {unit: 'hour', count: 12},
        'UTC',
        'en-US',
        'gregory',
      ),
    ).toEqual([`Jan 1, 2024, 6:00 AM`, `Jan 2, 6:00 AM`]);
  });

  it('reads a UTC axis in UTC whatever the process timezone', () => {
    useProcessTimeZone('America/Los_Angeles', 480);
    expect(
      texts(
        [ms('2024-11-03T08:00:00Z'), ms('2024-11-03T09:00:00Z')],
        HOUR,
        'UTC',
        'en-US',
        'gregory',
      ),
    ).toEqual([`Nov 3, 2024, 8:00 AM`, `9:00 AM`]);
  });
});

describe('defaultTimeTickTexts: other locales, calendars and steps', () => {
  it('keeps the en-GB and fr hour cycles', () => {
    const t = ms('2024-01-01T00:05:00Z');
    expect(texts([t, t + 3_600_000], HOUR, 'UTC', 'en-GB', 'gregory')).toEqual([
      '1 Jan 2024, 0:05',
      '1:05',
    ]);
    expect(texts([t, t + 3_600_000], HOUR, 'UTC', 'fr', 'gregory')).toEqual([
      '1 janv. 2024, 0:05',
      '1:05',
    ]);
  });

  it('reads second and millisecond steps with their fields', () => {
    const t = ms('2024-01-01T10:00:15.250Z');
    expect(
      texts(
        [t, t + 15_000],
        {unit: 'second', count: 15},
        'UTC',
        'en-US',
        'gregory',
      )[1],
    ).toBe('10:00:30 AM');
    expect(
      texts(
        [t, t + 5],
        {unit: 'millisecond', count: 5},
        'UTC',
        'en-US',
        'gregory',
      )[1],
    ).toBe('10:00:15.255 AM');
  });

  it('reads every tick in full under the persian calendar, without context', () => {
    expect(
      texts(
        [ms('2024-03-19T00:00:00Z'), ms('2024-03-20T00:00:00Z')],
        DAY,
        'UTC',
        'en-US',
        'persian',
      ),
    ).toEqual(['Esfand 29, 1402 AP', 'Farvardin 1, 1403 AP']);
    expect(
      texts(
        [ms('2024-03-20T10:00:00Z'), ms('2024-03-20T11:00:00Z')],
        HOUR,
        'UTC',
        'en-US',
        'persian',
      ),
    ).toEqual([
      'Farvardin 1, 1403 AP, 10:00 AM',
      'Farvardin 1, 1403 AP, 11:00 AM',
    ]);
  });

  it('reads day ticks in the local date at +05:30 and +05:45', () => {
    useProcessTimeZone('Asia/Kolkata', -330);
    const kolkata = ms('2024-01-31T18:30:00Z'); // 1 February 00:00 +05:30
    expect(texts([kolkata], DAY, 'local', 'en-US', 'gregory')).toEqual([
      'Feb 1, 2024',
    ]);
    useProcessTimeZone('Asia/Kathmandu', -345);
    const kathmandu = ms('2024-01-01T18:15:00Z'); // 2 January 00:00 +05:45
    expect(texts([kathmandu], HOUR, 'local', 'en-US', 'gregory')).toEqual([
      `Jan 2, 2024, 12:00 AM`,
    ]);
  });
});

describe('timeLabelCap', () => {
  it.each([
    [undefined, 5],
    [0, 5],
    [Number.NaN, 5],
    [Number.POSITIVE_INFINITY, 5],
    [-1, 0],
    [3, 3],
    [9, 5],
    // The legacy thinning keeps ticks 0, 2 and 4 of 5 at a cap of 2.5.
    [2.5, 3],
  ])('lets maxTicks %s print %s of 5 labels', (maxTicks, expected) => {
    expect(timeLabelCap(5, maxTicks)).toBe(expected);
  });
});

/** Plan inputs for ticks laid out evenly across `length` pixels. */
function evenInput(
  instants: number[],
  step: TimeStep,
  length: number,
  overrides: Partial<TimeLabelInput> = {},
): TimeLabelInput {
  const n = instants.length;
  return {
    instants,
    step,
    zone: 'UTC',
    locale: 'en-US',
    calendar: 'gregory',
    offsets: instants.map((_, i) =>
      n === 1 ? length / 2 : (i / (n - 1)) * length,
    ),
    length,
    insetStart: 48,
    insetEnd: 24,
    room: 32,
    metrics: DEFAULT_LABEL_METRICS,
    ...overrides,
  };
}

const daysOfJanuary = Array.from({length: 31}, (_, i) =>
  Date.UTC(2024, 0, i + 1),
);
const months = (from: number, count: number) =>
  Array.from({length: count}, (_, i) => Date.UTC(2023, from + i, 1));

describe('planTimeLabels', () => {
  it('keeps every label that fits', () => {
    const labels = planTimeLabels(evenInput(months(10, 5), MONTH, 600));
    expect(labels.map(label => label.text)).toEqual([
      'Nov 2023',
      'Dec',
      'Jan 2024',
      'Feb',
      'Mar',
    ]);
  });

  it('thins a crowded day axis to Mondays and keeps both ends', () => {
    // 20 px per day. Two-day labels still collide; Mondays (1, 8, 15, 22
    // and 29 January 2024) fit, and the 29th gives way to the last end.
    const labels = planTimeLabels(evenInput(daysOfJanuary, DAY, 600));
    expect(labels.map(label => label.text)).toEqual([
      'Jan 1, 2024',
      'Jan 8',
      'Jan 15',
      'Jan 22',
      'Jan 31',
    ]);
  });

  it('adds context the thinned labels need', () => {
    // Monthly ticks from November 2023 to March 2024; only quarters fit
    // between the ends, and January gains its year.
    const labels = planTimeLabels(evenInput(months(10, 5), MONTH, 150));
    expect(labels.map(label => label.text)).toEqual([
      'Nov 2023',
      'Jan 2024',
      'Mar',
    ]);
  });

  it('keeps the first end when the two ends fit alone but not together', () => {
    // Each fits alone, the second with its year; together they collide.
    const labels = planTimeLabels(
      evenInput(months(12, 2), MONTH, 40, {insetEnd: 48}),
    );
    expect(labels.map(label => label.text)).toEqual(['Jan 2024']);
  });

  it('keeps both ends when no coarser interval fits', () => {
    const labels = planTimeLabels(evenInput(months(12, 3), MONTH, 80));
    expect(labels.map(label => label.text)).toEqual(['Jan 2024', 'Mar']);
  });

  it('treats a positive whole maxTicks as a ceiling at calendar boundaries', () => {
    const labels = planTimeLabels(
      evenInput(months(12, 5), MONTH, 600, {maxTicks: 3}),
    );
    expect(labels.map(label => label.text)).toEqual(['Jan 2024', 'Apr', 'May']);
  });

  it('prints no labels for a negative maxTicks and all for zero', () => {
    expect(
      planTimeLabels(evenInput(months(12, 5), MONTH, 600, {maxTicks: -1})),
    ).toEqual([]);
    expect(
      planTimeLabels(evenInput(months(12, 5), MONTH, 600, {maxTicks: 0})),
    ).toHaveLength(5);
  });

  it('prefers the first fitting label at a cap of one', () => {
    expect(
      planTimeLabels(evenInput(months(12, 5), MONTH, 600, {maxTicks: 1})).map(
        label => label.text,
      ),
    ).toEqual(['Jan 2024']);
    // The first end does not fit; the next label in display order does,
    // ahead of the last end.
    const labels = planTimeLabels(
      evenInput(months(12, 5), MONTH, 600, {
        maxTicks: 1,
        insetStart: 0,
        formatTick: value =>
          (value as Date).getUTCMonth() === 0 ? 'A long January label' : null,
      }),
    );
    expect(labels.map(label => label.text)).toEqual(['Feb 2024']);
  });

  it('calls formatTick once per tick with a Date, and reads null as the default', () => {
    const formatTick = vi.fn((value: unknown) =>
      (value as Date).getUTCMonth() === 1 ? 'February!' : null,
    );
    const instants = months(12, 3);
    const labels = planTimeLabels(
      evenInput(instants, MONTH, 600, {formatTick}),
    );
    expect(formatTick).toHaveBeenCalledTimes(3);
    for (const [i, call] of formatTick.mock.calls.entries()) {
      expect(call[0]).toBeInstanceOf(Date);
      expect((call[0] as Date).getTime()).toBe(instants[i]);
    }
    expect(labels.map(label => label.text)).toEqual([
      'Jan 2024',
      'February!',
      'Mar',
    ]);
  });

  it('calls formatTick once per tick even when it thins', () => {
    const formatTick = vi.fn(() => null);
    planTimeLabels(evenInput(daysOfJanuary, DAY, 600, {formatTick}));
    expect(formatTick).toHaveBeenCalledTimes(31);
  });

  it('takes the first and last nonblank ticks as the ends', () => {
    const instants = months(12, 4);
    const labels = planTimeLabels(
      evenInput(instants, MONTH, 600, {
        formatTick: value => ((value as Date).getUTCMonth() === 0 ? ' ' : null),
      }),
    );
    expect(labels.map(label => label.index)).toEqual([1, 2, 3]);
  });

  it('truncates once after the final wording and keeps the full text', () => {
    const labels = planTimeLabels(
      evenInput(months(12, 2), MONTH, 600, {truncate: 3}),
    );
    expect(labels[0]).toMatchObject({
      text: 'Jan\u2026',
      fullText: 'Jan 2024',
      shortened: true,
    });
    expect(labels[1]).toMatchObject({text: 'Feb', shortened: false});
  });

  it('draws hard line breaks as spaces', () => {
    const labels = planTimeLabels(
      evenInput(months(12, 1), MONTH, 600, {formatTick: () => 'Q1\n2024'}),
    );
    expect(labels[0].text).toBe('Q1 2024');
  });

  it('keeps a lone fitting interior tick when neither end fits', () => {
    const labels = planTimeLabels(
      evenInput(months(12, 3), MONTH, 200, {
        insetStart: 0,
        insetEnd: 0,
        formatTick: value =>
          (value as Date).getUTCMonth() === 1 ? 'Feb' : 'A very long label',
      }),
    );
    expect(labels.map(label => label.text)).toEqual(['Feb']);
  });

  it('shortens the tick with the most room when no label fits whole', () => {
    // Three ticks 20 px apart; the middle one has the most room.
    const labels = planTimeLabels(
      evenInput(daysOfJanuary.slice(0, 3), DAY, 40, {
        insetStart: 0,
        insetEnd: 0,
      }),
    );
    expect(labels).toHaveLength(1);
    expect(labels[0].shortened).toBe(true);
    expect(labels[0].text.endsWith('\u2026')).toBe(true);
    expect(labels[0].text.split('\u2026')).toHaveLength(2);
    expect(labels[0].index).toBe(1);
    expect(labels[0].fullText).toBe('Jan 2, 2024');
    expect(labels[0].width).toBeLessThanOrEqual(36);
  });

  it('shows no label when one character and the ellipsis do not fit', () => {
    expect(
      planTimeLabels(
        evenInput([Date.UTC(2024, 0, 1)], DAY, 8, {insetStart: 0, insetEnd: 0}),
      ),
    ).toEqual([]);
  });

  it('shows no label when one line does not fit outside the edge', () => {
    expect(
      planTimeLabels(evenInput(months(12, 3), MONTH, 600, {room: 10})),
    ).toEqual([]);
  });

  it('keeps labels inside the svg and clear of each other by the estimate', () => {
    for (const length of [120, 240, 360, 480, 720, 1200]) {
      const input = evenInput(daysOfJanuary, DAY, length);
      const labels = planTimeLabels(input);
      let previousRight = -Infinity;
      for (const label of labels) {
        const left = input.offsets[label.index] - label.width / 2;
        const right = input.offsets[label.index] + label.width / 2;
        expect(left).toBeGreaterThanOrEqual(-input.insetStart);
        expect(right).toBeLessThanOrEqual(length + input.insetEnd);
        expect(left).toBeGreaterThan(previousRight);
        previousRight = right;
      }
    }
  });
});
