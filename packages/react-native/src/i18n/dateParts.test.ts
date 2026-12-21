// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `trustedDateParts` (src/i18n/internal/dateParts.ts) against the parts Hermes on iOS returned on device (iOS Simulator, Release
 * build, hermes-engine 260318099.0.4): three patterns and a Hebrew one carry
 * mislabelled part types, and the checks refuse exactly those. Then the two
 * library callers: Timestamp's system formats and the calendar's AM/PM words read format() when the parts fail.
 */
import {describeWithHermesIntl} from '../../test/hermesIntl';
import {dayPeriods} from '../Calendar/internal/intl';
import {formatAbsolute} from '../Timestamp/internal/format';
import {
  NUMERIC_DATE_PARTS,
  trustedDateParts,
  type DatePartsFormatter,
} from './internal/dateParts';
import {EN_US_STRINGS} from './strings';

type Case = {
  id: string;
  text: string;
  parts: ReadonlyArray<readonly [Intl.DateTimeFormatPartTypes, string]>;
  wanted?: Intl.DateTimeFormatPartTypes[];
  numeric?: Intl.DateTimeFormatPartTypes[];
};

/** A formatter that answers as the device did for one pattern. */
function device({text, parts}: Case): DatePartsFormatter {
  return {
    format: () => text,
    formatToParts: () => parts.map(([type, value]) => ({type, value})),
  };
}

const DATE = 0;

// The probe's parts, verbatim (UTC, 2026-11-10 19:52).
const CORRECT: Case[] = [
  {
    id: '1 en-US numeric date',
    text: '11/10/2026',
    parts: [
      ['month', '11'],
      ['literal', '/'],
      ['day', '10'],
      ['literal', '/'],
      ['year', '2026'],
    ],
  },
  {
    id: '3 en-US time',
    text: '7:52 PM',
    parts: [
      ['hour', '7'],
      ['literal', ':'],
      ['minute', '52'],
      ['literal', ' '],
      ['dayPeriod', 'PM'],
    ],
  },
  {
    id: 'x1 ar-EG date and time',
    text: '١٠ نوفمبر، ٢٠٢٦، ٧:٥٢ م',
    parts: [
      ['day', '١٠'],
      ['literal', ' '],
      ['month', 'نوفمبر'],
      ['literal', '،'],
      ['literal', ' '],
      ['year', '٢٠٢٦'],
      ['literal', '،'],
      ['literal', ' '],
      ['hour', '٧'],
      ['literal', ':'],
      ['minute', '٥٢'],
      ['literal', ' '],
      ['dayPeriod', 'م'],
    ],
  },
];
const MISLABELLED: Case[] = [
  // {weekday: short, day: numeric, month: long, year: numeric}
  {
    id: '6 de-DE long date',
    wanted: ['weekday', 'day', 'month', 'year'],
    numeric: ['day', 'year'],
    text: 'Di., 10. November 2026',
    parts: [
      ['weekday', 'Di'],
      ['literal', '.'],
      ['literal', ','],
      ['literal', ' '],
      ['literal', '10'],
      ['literal', '.'],
      ['literal', ' '],
      ['literal', 'November'],
      ['literal', ' '],
      ['month', '2026'],
    ],
  },
  // {dateStyle: medium, timeStyle: short}
  {
    id: '7 en-US date and time',
    wanted: ['month', 'day', 'year', 'hour', 'minute', 'dayPeriod'],
    numeric: ['day', 'year', 'hour', 'minute'],
    text: 'Nov 10, 2026 at 7:52 PM',
    parts: [
      ['month', 'Nov'],
      ['literal', ' '],
      ['day', '10'],
      ['literal', ','],
      ['literal', ' '],
      ['year', '2026'],
      ['literal', ' '],
      ['literal', 'at'],
      ['literal', ' '],
      ['literal', '7'],
      ['literal', ':'],
      ['literal', '52'],
      ['literal', ' '],
      ['literal', 'PM'],
    ],
  },
  // {day: numeric, month: long, hour: 2-digit, minute: 2-digit}
  {
    id: '8 fr-FR day, month and time',
    wanted: ['day', 'month', 'hour', 'minute'],
    numeric: ['day', 'hour', 'minute'],
    text: '10 novembre à 19:52',
    parts: [
      ['day', '10'],
      ['literal', ' '],
      ['month', 'novembre'],
      ['literal', ' '],
      ['literal', 'à'],
      ['literal', ' '],
      ['literal', '19'],
      ['literal', ':'],
      ['hour', '52'],
    ],
  },
  // {weekday: short, day: numeric, month: long, year: numeric}
  {
    id: 'x2 he long date',
    wanted: ['weekday', 'day', 'month', 'year'],
    numeric: ['day', 'year'],
    text: 'יום ג׳, 10 בנובמבר 2026',
    parts: [
      ['weekday', 'יום'],
      ['literal', ' '],
      ['literal', 'ג'],
      ['literal', '׳'],
      ['literal', ','],
      ['literal', ' '],
      ['month', '10'],
      ['literal', ' '],
      ['year', 'בנובמבר'],
      ['literal', ' '],
      ['month', '2026'],
    ],
  },
];

describe('trustedDateParts', () => {
  it('reads correct parts, digits in any script', () => {
    expect(
      trustedDateParts(
        device(CORRECT[0]!),
        DATE,
        ['year', 'month', 'day'],
        ['year', 'month', 'day'],
      ),
    ).toEqual({year: '2026', month: '11', day: '10'});
    expect(
      trustedDateParts(
        device(CORRECT[1]!),
        DATE,
        ['hour', 'minute', 'dayPeriod'],
        ['hour', 'minute'],
      ),
    ).toEqual({hour: '7', minute: '52', dayPeriod: 'PM'});
    expect(
      trustedDateParts(
        device(CORRECT[2]!),
        DATE,
        ['year', 'day', 'hour', 'minute', 'dayPeriod'],
        ['year', 'day', 'hour', 'minute'],
      ),
    ).toEqual({
      year: '٢٠٢٦',
      day: '١٠',
      hour: '٧',
      minute: '٥٢',
      dayPeriod: 'م',
    });
    // Persian (U+06F0…) and Devanagari (U+0966…) digits count as digits.
    const persian: Case = {
      id: 'fa',
      text: '۱۴۰۵/۸/۱۹',
      parts: [
        ['year', '۱۴۰۵'],
        ['literal', '/'],
        ['month', '۸'],
        ['literal', '/'],
        ['day', '۱۹'],
      ],
    };
    expect(
      trustedDateParts(
        device(persian),
        DATE,
        ['year', 'month', 'day'],
        ['year', 'month', 'day'],
      ),
    ).toEqual({year: '۱۴۰۵', month: '۸', day: '۱۹'});
    const devanagari: Case = {
      id: 'hi-u-nu-deva',
      text: '१०/११/२०२६',
      parts: [
        ['day', '१०'],
        ['literal', '/'],
        ['month', '११'],
        ['literal', '/'],
        ['year', '२०२६'],
      ],
    };
    expect(
      trustedDateParts(
        device(devanagari),
        DATE,
        ['year', 'month', 'day'],
        ['year', 'month', 'day'],
      ),
    ).toEqual({year: '२०२६', month: '११', day: '१०'});
  });

  // A caller asks for the fields its own pattern has (from the probe's options), not the types the engine happened to
  // report: asking only for what is present would accept case 6's year typed `month` ('2026' is digits).
  it.each(MISLABELLED)(
    "refuses the device's mislabelled parts for the pattern's fields: $id",
    item => {
      expect(
        trustedDateParts(device(item), DATE, item.wanted!, item.numeric!),
      ).toBeNull();
    },
  );

  it('refuses a dayPeriod that is not a word, a type given twice, and parts that do not spell format()', () => {
    expect(
      trustedDateParts(
        device({
          id: 'p',
          text: '7 52',
          parts: [
            ['hour', '7'],
            ['literal', ' '],
            ['dayPeriod', '52'],
          ],
        }),
        DATE,
        ['dayPeriod'],
      ),
    ).toBeNull();
    expect(
      trustedDateParts(
        device({
          id: 'blank',
          text: '7 PM',
          parts: [
            ['hour', '7'],
            ['dayPeriod', ' '],
            ['literal', 'PM'],
          ],
        }),
        DATE,
        ['dayPeriod'],
      ),
    ).toBeNull();
    expect(
      trustedDateParts(
        device({
          id: 'colon',
          text: '7:PM',
          parts: [
            ['hour', '7'],
            ['dayPeriod', ':'],
            ['literal', 'PM'],
          ],
        }),
        DATE,
        ['dayPeriod'],
      ),
    ).toBeNull();
    // Punctuation of other scripts is not a word either: the Arabic comma (in ar-EG output), the Hebrew geresh, a middle dot.
    for (const mark of ['\u060C', '\u05F3', '\u00B7']) {
      expect(
        trustedDateParts(
          device({
            id: mark,
            text: `7${mark}`,
            parts: [
              ['hour', '7'],
              ['dayPeriod', mark],
            ],
          }),
          DATE,
          ['dayPeriod'],
        ),
      ).toBeNull();
    }
    expect(
      trustedDateParts(
        device({
          id: 'ar',
          text: '7 م',
          parts: [
            ['hour', '7'],
            ['literal', ' '],
            ['dayPeriod', 'م'],
          ],
        }),
        DATE,
        ['dayPeriod'],
      ),
    ).toEqual({dayPeriod: 'م'});
    expect(
      trustedDateParts(
        device({
          id: 'twice',
          text: '10 2026',
          parts: [
            ['month', '10'],
            ['literal', ' '],
            ['month', '2026'],
          ],
        }),
        DATE,
        ['month'],
        ['month'],
      ),
    ).toBeNull();
    expect(
      trustedDateParts(
        device({
          id: 'drift',
          text: '11/10/2026',
          parts: [
            ['month', '11'],
            ['literal', '-'],
            ['day', '10'],
            ['literal', '-'],
            ['year', '2026'],
          ],
        }),
        DATE,
        ['year'],
        ['year'],
      ),
    ).toBeNull();
    expect(
      trustedDateParts({format: () => '11/10/2026'}, DATE, ['year'], ['year']),
    ).toBeNull();
  });

  it("the engine's own parts pass for the pattern Timestamp uses (en-US numeric, h23)", () => {
    const formatter = new Intl.DateTimeFormat('en-US', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
      timeZone: 'UTC',
    });
    expect(
      trustedDateParts(
        formatter,
        Date.UTC(2026, 10, 10, 19, 52, 7),
        NUMERIC_DATE_PARTS,
        NUMERIC_DATE_PARTS,
      ),
    ).toEqual({
      year: '2026',
      month: '11',
      day: '10',
      hour: '19',
      minute: '52',
      second: '07',
    });
  });
});

describe('the library falls back to format() when the parts fail', () => {
  const original = Intl.DateTimeFormat.prototype.formatToParts;
  afterEach(() => {
    Object.defineProperty(Intl.DateTimeFormat.prototype, 'formatToParts', {
      value: original,
      configurable: true,
      writable: true,
    });
  });
  /** Every formatter's parts relabelled by `relabel` (a type → the type the engine reports instead). */
  function relabel(
    map: Partial<
      Record<Intl.DateTimeFormatPartTypes, Intl.DateTimeFormatPartTypes>
    >,
  ) {
    Object.defineProperty(Intl.DateTimeFormat.prototype, 'formatToParts', {
      configurable: true,
      writable: true,
      value(this: Intl.DateTimeFormat, date?: Date | number) {
        return original.call(this, date).map(part => ({
          type: map[part.type] ?? part.type,
          value: part.value,
        }));
      },
    });
  }
  const ms = Date.UTC(2026, 10, 10, 19, 52, 7);
  const formats = ['system_date', 'system_time', 'system_date_time'] as const;
  const expected = ['2026-11-10', '19:52:07', '2026-11-10 19:52:07'];

  it('Timestamp: a month/day and an hour/minute swap pass every per-part check, and the numbers format() writes catch them', () => {
    expect(
      formats.map(format =>
        formatAbsolute(ms, format, 'en-US', {timeZone: 'UTC'}),
      ),
    ).toEqual(expected);
    relabel({month: 'day', day: 'month', hour: 'minute', minute: 'hour'});
    // Trusted as labelled, these would read 2026-10-11 and 52:19:07.
    expect(
      formats.map(format =>
        formatAbsolute(ms, format, 'en-US', {timeZone: 'UTC'}),
      ),
    ).toEqual(expected);
  });

  it("Timestamp in the device zone reads the instant's local fields (no formatter: one built without a zone keeps the zone it was created in)", () => {
    for (const instant of [
      ms,
      Date.UTC(2026, 0, 2, 0, 0, 0),
      Date.UTC(2026, 6, 4, 12, 30, 59),
    ]) {
      const local = new Date(instant);
      const two = (value: number) => String(value).padStart(2, '0');
      const date = `${String(local.getFullYear()).padStart(4, '0')}-${two(local.getMonth() + 1)}-${two(local.getDate())}`;
      const time = `${two(local.getHours())}:${two(local.getMinutes())}:${two(local.getSeconds())}`;
      expect(
        formats.map(format => formatAbsolute(instant, format, 'en-US')),
      ).toEqual([date, time, `${date} ${time}`]);
    }
    // Mislabelled parts cannot reach the device-zone path.
    relabel({month: 'day', day: 'month'});
    const local = new Date(ms);
    expect(formatAbsolute(ms, 'system_date', 'en-US').slice(5)).toBe(
      `${String(local.getMonth() + 1).padStart(2, '0')}-${String(local.getDate()).padStart(2, '0')}`,
    );
  });

  it("Timestamp: the device's kind of mislabel (a year typed month, digits typed literal) reads format()", () => {
    relabel({year: 'month', month: 'literal', day: 'literal', hour: 'literal'});
    expect(
      formats.map(format =>
        formatAbsolute(ms, format, 'en-US', {timeZone: 'UTC'}),
      ),
    ).toEqual(expected);
  });

  it('the calendar\'s AM/PM words: a day period typed on the space before it reads format() (trusted, it would be " ")', () => {
    expect(dayPeriods(EN_US_STRINGS)).toEqual(['AM', 'PM']);
    Object.defineProperty(Intl.DateTimeFormat.prototype, 'formatToParts', {
      configurable: true,
      writable: true,
      value(this: Intl.DateTimeFormat, date?: Date | number) {
        return original
          .call(this, date)
          .map(part =>
            part.type === 'dayPeriod'
              ? {type: 'literal' as const, value: part.value}
              : part.type === 'literal' && part.value.trim() === ''
                ? {type: 'dayPeriod' as const, value: part.value}
                : part,
          );
      },
    });
    expect(dayPeriods(EN_US_STRINGS)).toEqual(['AM', 'PM']);
  });
});

describeWithHermesIntl('trustedDateParts on the Hermes-shaped engine', () => {
  it('reads parts where DateTimeFormat#formatToParts exists (Hermes keeps it), and null for a formatter without it', () => {
    expect(
      trustedDateParts(device(CORRECT[0]!), DATE, ['year'], ['year']),
    ).toEqual({year: '2026'});
    expect(
      trustedDateParts({format: () => '2026'}, DATE, ['year'], ['year']),
    ).toBeNull();
  });
});
