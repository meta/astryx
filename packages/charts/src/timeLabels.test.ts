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

  it('keeps the era at the lower end of the Date range in local time', () => {
    useProcessTimeZone('America/Los_Angeles', 480);
    expect(
      texts(
        [-8_640_000_000_000_000],
        {unit: 'millisecond', count: 1},
        'local',
        'en-US',
        'gregory',
      ),
    ).toEqual(['Apr 19, 271822 BC, 4:07:02.000 PM']);
  });

  it('shows no offset for distinct wall times at the upper end of the Date range', () => {
    useProcessTimeZone('Asia/Kathmandu', -345);
    const limit = 8_640_000_000_000_000;
    expect(
      texts(
        [limit - 2, limit - 1, limit],
        {unit: 'millisecond', count: 1},
        'local',
        'en-US',
        'gregory',
      ),
    ).toEqual([
      'Sep 13, 275760, 5:44:59.998 AM',
      '5:44:59.999 AM',
      '5:45:00.000 AM',
    ]);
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

  it('writes ISO 8601 calendar dates in full with Gregorian month names', () => {
    expect(
      texts(
        [0, 1, 2, 3].map(month => Date.UTC(2024, month, 1)),
        MONTH,
        'UTC',
        'en-US',
        'iso8601',
      ),
    ).toEqual(['Jan 1, 2024', 'Feb 1, 2024', 'Mar 1, 2024', 'Apr 1, 2024']);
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

  it('words thinned labels from the ticks that remain', () => {
    // Daily ticks from 21 December 2024 to 17 January 2025 thin to Mondays.
    // "Jan 6" gains its year only because 1 January is no longer shown.
    const days = Array.from({length: 28}, (_, i) => Date.UTC(2024, 11, 21 + i));
    const labels = planTimeLabels(
      evenInput(days, DAY, 540, {insetStart: 50, insetEnd: 40}),
    );
    expect(labels.map(label => label.text)).toEqual([
      'Dec 21, 2024',
      'Dec 30',
      'Jan 6, 2025',
      'Jan 13',
      'Jan 17',
    ]);
  });

  it('thins to a year step longer than the window when it fits the cap', () => {
    // 2003 to 2007: 2-year boundaries add two interior labels, too many for
    // a cap of 3; the 5-year boundary 2005 adds one.
    const years = [2003, 2004, 2005, 2006, 2007].map(year => Date.UTC(year, 0));
    const labels = planTimeLabels(
      evenInput(years, YEAR, 640, {insetStart: 40, insetEnd: 40, maxTicks: 3}),
    );
    expect(labels.map(label => label.text)).toEqual(['2003', '2005', '2007']);
  });

  it('fails an interval whose interior label crosses the svg edge', () => {
    // January cannot fit at the left edge. April is far from August but
    // crosses the left edge, so quarters fail and August stays alone.
    const labels = planTimeLabels(
      evenInput(months(12, 8), MONTH, 700, {
        insetStart: 0,
        insetEnd: 40,
        formatTick: value =>
          (value as Date).getUTCMonth() === 3 ? 'W'.repeat(54) : 'A',
      }),
    );
    expect(labels.map(label => label.index)).toEqual([7]);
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

  it('adds no second ellipsis when the cut text ends in one', () => {
    const labels = planTimeLabels(
      evenInput(months(12, 1), MONTH, 600, {
        truncate: 4,
        formatTick: () => 'ABC\u2026 DEF',
      }),
    );
    expect(labels.map(label => label.text)).toEqual(['ABC\u2026']);
  });

  it('collapses a run of ellipses at the cut, and keeps them in uncut text', () => {
    const cut = planTimeLabels(
      evenInput(months(12, 1), MONTH, 600, {
        truncate: 5,
        formatTick: () => 'ABC\u2026\u2026 DEF',
      }),
    );
    expect(cut.map(label => label.text)).toEqual(['ABC\u2026']);
    const uncut = planTimeLabels(
      evenInput(months(12, 1), MONTH, 600, {
        formatTick: () => 'ABC\u2026\u2026 DEF',
      }),
    );
    expect(uncut.map(label => label.text)).toEqual(['ABC\u2026\u2026 DEF']);
  });

  it('cuts generated text without a bare ellipsis, an ellipsis run or a lost character', () => {
    // Seeded strings with leading and repeated ellipses, bidi and format
    // controls, zero-width characters, combining marks and line breaks.
    const pieces = [
      'A',
      'b',
      'W',
      '1',
      ' ',
      '\u2026',
      '\u2026',
      '\u061C',
      '\u200F',
      '\u200E',
      '\u200B',
      '\u2066',
      '\u2069',
      '\uFEFF',
      '\u0301',
      '\u0634',
      '\u0661',
      '-',
      '.',
      '\n',
    ];
    let seed = 20261224;
    const random = () =>
      (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
    const drawsGlyph = (text: string) =>
      text.replace(/[\s\p{Cc}\p{Cf}\p{Mn}\p{Me}\u2026]/gu, '') !== '';
    let fallbacks = 0;
    for (let i = 0; i < 2000; i++) {
      let text =
        random() < 0.3 ? '\u2026'.repeat(1 + Math.floor(random() * 3)) : '';
      const size = 1 + Math.floor(random() * 14);
      for (let k = 0; k < size; k++) {
        text += pieces[Math.floor(random() * pieces.length)];
      }
      const truncate =
        random() < 0.4 ? 1 + Math.floor(random() * 8) : undefined;
      const [label] = planTimeLabels(
        evenInput([Date.UTC(2024, 0, 1)], DAY, 6 + random() * 90, {
          insetStart: 0,
          insetEnd: 0,
          truncate,
          formatTick: () => text,
        }),
      );
      if (!label) {
        continue;
      }
      const drawn = text.replace(/\n/g, ' ');
      const context = JSON.stringify({text, truncate, out: label.text});
      expect(label.fullText, context).toBe(text);
      if (!label.shortened) {
        expect(label.text, context).toBe(drawn);
        continue;
      }
      const kept = label.text.slice(0, -1);
      expect(label.text.endsWith('\u2026'), context).toBe(true);
      expect(kept.endsWith('\u2026'), context).toBe(false);
      expect(drawn.startsWith(kept), context).toBe(true);
      if (truncate === undefined) {
        fallbacks++;
        expect(drawsGlyph(kept), context).toBe(true);
      }
    }
    expect(fallbacks).toBeGreaterThan(100);
  });

  it('keeps the original wording as the full text of a cut label', () => {
    const labels = planTimeLabels(
      evenInput(months(12, 1), MONTH, 600, {
        truncate: 4,
        formatTick: () => 'AB\nCD',
      }),
    );
    expect(labels[0]).toMatchObject({
      text: 'AB C\u2026',
      fullText: 'AB\nCD',
      shortened: true,
    });
  });

  it('treats text that is only line breaks as blank', () => {
    const labels = planTimeLabels(
      evenInput(months(12, 2), MONTH, 600, {
        formatTick: value =>
          (value as Date).getUTCMonth() === 0 ? '\u0085' : 'Visible',
      }),
    );
    expect(labels.map(label => label.index)).toEqual([1]);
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

  it('shows no label when the kept characters are only spaces', () => {
    expect(
      planTimeLabels(
        evenInput([Date.UTC(2024, 0, 1)], DAY, 24, {
          insetStart: 0,
          insetEnd: 0,
          formatTick: () => '      Important',
        }),
      ),
    ).toEqual([]);
  });

  it('shows no label when the kept characters are only an ellipsis', () => {
    expect(
      planTimeLabels(
        evenInput([Date.UTC(2024, 0, 1)], DAY, 34, {
          insetStart: 0,
          insetEnd: 0,
          formatTick: () => '\u2026Monthly sales',
        }),
      ),
    ).toEqual([]);
  });

  it('shows no label when the kept characters are only a bidi mark or a zero-width space', () => {
    // -12345 as ar-EG number formatting writes it: U+061C, then the minus
    // sign and Arabic-Indic digits.
    const arabic = '\u061C-\u0661\u0662\u066C\u0663\u0664\u0665';
    for (const text of [arabic, '\u200FSales', '\u200BSales']) {
      expect(
        planTimeLabels(
          evenInput([Date.UTC(2024, 0, 1)], DAY, 29.5, {
            insetStart: 0,
            insetEnd: 0,
            formatTick: () => text,
          }),
        ),
      ).toEqual([]);
    }
  });

  it('keeps a bidi mark in a shortened label that has visible text', () => {
    const labels = planTimeLabels(
      // The tick sits mid-plot with 2 px edge gaps: 46 px of room. The mark
      // (12 px), A and B (9.36 px each) and the ellipsis (13.2 px) take
      // 43.92 px; the space after B (3 px) would pass 46 px.
      evenInput([Date.UTC(2024, 0, 1)], DAY, 50, {
        insetStart: 0,
        insetEnd: 0,
        formatTick: () => '\u200FAB Monthly sales',
      }),
    );
    expect(labels.map(label => label.text)).toEqual(['\u200FAB\u2026']);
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

describe('planTimeLabels with an end that cannot fit', () => {
  const DAY_MS = 86_400_000;
  const WEEK: TimeStep = {unit: 'week', count: 1};
  const QUARTER: TimeStep = {unit: 'month', count: 3};
  const texts = (input: TimeLabelInput) =>
    planTimeLabels(input).map(label => label.text);

  /** Ticks placed by elapsed time over [start, end], inset `edge` px. */
  function byTime(
    instants: number[],
    step: TimeStep,
    start: number,
    end: number,
    length: number,
    overrides: Partial<TimeLabelInput> = {},
    edge = 0,
  ): TimeLabelInput {
    return {
      ...evenInput(instants, step, length, overrides),
      offsets: instants.map(
        t => edge + ((t - start) / (end - start)) * (length - 2 * edge),
      ),
    };
  }

  // Two years of months on 3-month ticks in a 1,248 px chart whose left
  // inset is 28.59 px: "Jan 2023" needs 28.5 px of half-width beside the
  // edge, which leaves only 26.59 px.
  const quarters = [2023, 2024].flatMap(year =>
    [0, 3, 6, 9].map(month => Date.UTC(year, month, 1)),
  );
  const monthly = (svg: number, inset: number, overrides = {}) =>
    byTime(
      quarters,
      QUARTER,
      Date.UTC(2023, 0, 1),
      Date.UTC(2024, 11, 1),
      svg - inset - 24,
      {insetStart: inset, insetEnd: 24, ...overrides},
    );
  const SEVEN = ['Apr 2023', 'Jul', 'Oct', 'Jan 2024', 'Apr', 'Jul', 'Oct'];

  it('drops only the first end and keeps the other generated labels', () => {
    expect(texts(monthly(1248, 28.59375))).toEqual(SEVEN);
  });

  it('keeps three weekday labels on a 390 px phone', () => {
    // Bars inset the first Monday 7 px from the plot's left edge.
    const length = 358 - 28.59375 - 24;
    const days = [1, 8, 15, 22].map(day => Date.UTC(2024, 0, day));
    expect(
      texts(
        byTime(
          days,
          WEEK,
          Date.UTC(2024, 0, 1),
          Date.UTC(2024, 0, 26),
          length,
          {insetStart: 28.59375, insetEnd: 24},
          length * (6.9940362595419865 / 305.40625),
        ),
      ),
    ).toEqual(['Jan 8, 2024', 'Jan 15', 'Jan 22']);
  });

  it('measures a dropped end in the wording it has with every label printed', () => {
    // Weekly ticks 55 px apart, the first worded "x". Printed with the
    // others, the last tick reads "Jan 22" and clears "Jan 15" by 12.88 px;
    // alone it reads "Jan 22, 2024", which crosses the right edge.
    const days = [1, 8, 15, 22].map(day => Date.UTC(2024, 0, day));
    expect(
      texts(
        evenInput(days, WEEK, 165, {
          insetStart: 20,
          insetEnd: 20,
          formatTick: value =>
            (value as Date).getUTCDate() === 1 ? 'x' : null,
        }),
      ),
    ).toEqual(['x', 'Jan 8', 'Jan 15']);
  });

  it('counts only printed labels against the cap', () => {
    expect(texts(monthly(1248, 28.59375, {maxTicks: 7}))).toEqual(SEVEN);
  });

  it('thins at calendar boundaries when the kept labels pass the cap', () => {
    expect(texts(monthly(1248, 28.59375, {maxTicks: 5}))).toEqual([
      'Jan 2024',
      'Oct',
    ]);
  });

  it('thins to years when the end fits again but the cap holds fewer labels', () => {
    expect(texts(monthly(1248 - 28.59375 + 31, 31, {maxTicks: 7}))).toEqual([
      'Jan 2023',
      'Jan 2024',
      'Oct',
    ]);
  });

  it('drops the end that cannot fit on a reversed axis', () => {
    const input = monthly(1248, 28.59375);
    const reversed = {
      ...input,
      offsets: input.offsets.map(offset => input.length - offset),
    };
    expect(texts(reversed)).toEqual([
      'Oct',
      'Jul',
      'Apr',
      'Jan 2024',
      'Oct',
      'Jul',
      'Apr 2023',
    ]);
  });

  it('drops both ends when neither fits', () => {
    const input = monthly(1000, 16, {insetEnd: 16});
    const last = input.offsets[input.offsets.length - 1];
    const length = 1000 - 32;
    expect(
      texts({
        ...input,
        length,
        offsets: input.offsets.map(offset => (offset / last) * length),
      }),
    ).toEqual(['Apr 2023', 'Jul', 'Oct', 'Jan 2024', 'Apr', 'Jul']);
  });

  it('never loses a label as room grows, except where the cap is full', () => {
    // Seeded 32-bit generator (mulberry32) over Monday weeks and month
    // starts, growing the left inset and then the plot.
    let state = 0x5eed1224;
    const random = () => {
      state = (state + 0x6d2b79f5) | 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    let checked = 0;
    for (let scenario = 0; scenario < 120; scenario++) {
      const weekly = random() < 0.5;
      const count = 3 + Math.floor(random() * 10);
      const startYear = 2019 + Math.floor(random() * 6);
      const startMonth = Math.floor(random() * 12);
      // 2024-01-01 is a Monday; weeks step from a Monday in that year.
      const monday =
        Date.UTC(2024, 0, 1) + Math.floor(random() * 40) * 7 * DAY_MS;
      const instants = Array.from({length: count}, (_, i) =>
        weekly
          ? monday + i * 7 * DAY_MS
          : Date.UTC(startYear, startMonth + i, 1),
      );
      const step: TimeStep = weekly ? WEEK : MONTH;
      const cap =
        random() < 0.3 ? 2 + Math.floor(random() * (count - 1)) : undefined;
      const start = instants[0];
      const end = instants[count - 1];
      const length0 = 80 + random() * 700;
      const inset0 = random() * 30;
      const plan = (length: number, inset: number) =>
        planTimeLabels(
          byTime(instants, step, start, end, length, {
            insetStart: inset,
            insetEnd: 24,
            maxTicks: cap,
          }),
        ).length;
      const sweep = (sizes: [number, number][]) => {
        let previous = -1;
        for (const [length, inset] of sizes) {
          const current = plan(length, inset);
          if (previous >= 0 && current < previous) {
            expect(
              {scenario, length, inset, cap, previous, current},
              'a label is lost only where the cap is full',
            ).toMatchObject({previous: cap});
          }
          previous = current;
          checked++;
        }
      };
      sweep(Array.from({length: 40}, (_, i) => [length0, inset0 + i]));
      sweep(Array.from({length: 40}, (_, i) => [length0 + i * 12, inset0]));
    }
    expect(checked).toBe(120 * 80);
  });
});
