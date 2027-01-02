// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {CalendarSystem, Locale} from '@astryxdesign/core/i18n';
import {afterEach, describe, expect, expectTypeOf, it, vi} from 'vitest';
import {
  compactNumber,
  currency,
  fullNumber,
  monthYear,
  percent,
  shortDate,
} from './formatters';
import type {ChartValueFormat} from './index';

function compactIntl(locale: Locale, value: number): string {
  return new Intl.NumberFormat(locale, {
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(value);
}

describe('chart formatters', () => {
  it('formats numbers with the requested locale and keeps caches locale-keyed', () => {
    const en = compactNumber(1_500_000, 'en-US');
    const de = compactNumber(1_500_000, 'de-DE');

    expect(en).toBe(
      new Intl.NumberFormat('en-US', {
        notation: 'compact',
        maximumFractionDigits: 1,
      }).format(1_500_000),
    );
    expect(de).toBe(
      new Intl.NumberFormat('de-DE', {
        notation: 'compact',
        maximumFractionDigits: 1,
      }).format(1_500_000),
    );
    expect(de).not.toBe(en);
    expect(compactNumber(1_500_000, 'en-US')).toBe(en);
  });

  it('formats currency and percentages with the requested locale', () => {
    expect(currency('€', 'de-DE')(1234.5)).toBe(
      `€${new Intl.NumberFormat('de-DE', {
        notation: 'compact',
        maximumFractionDigits: 1,
      }).format(1234.5)}`,
    );
    expect(percent(0.125, 'de-DE')).toBe(
      new Intl.NumberFormat('de-DE', {
        style: 'percent',
        maximumFractionDigits: 1,
      }).format(0.125),
    );
  });

  it('preserves the legacy symbol-only currency call', () => {
    expect(() => currency('€')(1234.5)).not.toThrow();
    expect(currency('€')(1234.5)).toMatch(/^€/);
  });

  it('formats dates with the requested locale', () => {
    const value = '2024-01-05';
    expect(shortDate(value, 'de-DE')).toBe(
      new Intl.DateTimeFormat('de-DE', {
        month: 'short',
        day: 'numeric',
      }).format(new Date(2024, 0, 5)),
    );
    expect(monthYear(value, 'de-DE')).toBe(
      new Intl.DateTimeFormat('de-DE', {
        month: 'short',
        year: 'numeric',
      }).format(new Date(2024, 0, 5)),
    );
    expect(shortDate(value, 'de-DE')).not.toBe(shortDate(value, 'en-US'));
  });

  it('keeps Gregorian dates for locales that default to another calendar', () => {
    const value = '2026-08-22';
    const date = new Date(2026, 7, 22);
    expect(shortDate(value, 'fa-IR')).toBe(
      new Intl.DateTimeFormat('fa-IR', {
        month: 'short',
        day: 'numeric',
        calendar: 'gregory',
      }).format(date),
    );
    expect(monthYear(value, 'th-TH')).toBe(
      new Intl.DateTimeFormat('th-TH', {
        month: 'short',
        year: 'numeric',
        calendar: 'gregory',
      }).format(date),
    );
  });

  it.each([
    {calendar: 'persian', locale: 'en', year: '1405'},
    {calendar: 'persian', locale: 'fa', year: '۱۴۰۵'},
    {calendar: 'hebrew', locale: 'en', year: '5787'},
    {calendar: 'hebrew', locale: 'he', year: '5787'},
    {calendar: 'buddhist', locale: 'en', year: '2569'},
    {calendar: 'buddhist', locale: 'th', year: '2569'},
  ] as const)(
    'formats dates in an explicit $calendar calendar under $locale',
    ({calendar, locale, year}) => {
      const value = '2026-10-30';
      const date = new Date(2026, 9, 30);
      expect(shortDate(value, locale, calendar)).toBe(
        new Intl.DateTimeFormat(locale, {
          month: 'short',
          day: 'numeric',
          calendar,
        }).format(date),
      );
      const label = monthYear(value, locale, calendar);
      expect(label).toBe(
        new Intl.DateTimeFormat(locale, {
          month: 'short',
          year: 'numeric',
          calendar,
        }).format(date),
      );
      expect(label).toContain(year);
      expect(label).not.toContain('2026');
    },
  );

  it('defaults to Gregorian and writes `iso8601` dates as Gregorian ones', () => {
    const value = '2026-10-30';
    expect(monthYear(value, 'en')).toBe('Oct 2026');
    expect(monthYear(value, 'en', 'iso8601')).toBe('Oct 2026');
    expect(shortDate(value, 'en', 'iso8601')).toBe(shortDate(value, 'en'));
  });

  it('passes through non-finite and unparseable values', () => {
    expect(compactNumber(Infinity, 'en-US')).toBe('Infinity');
    expect(percent('not-a-number', 'en-US')).toBe('not-a-number');
    expect(shortDate('not-a-date', 'en-US')).toBe('not-a-date');
    expect(monthYear('not-a-date', 'en-US')).toBe('not-a-date');
  });
});

describe('chart date formatters across process timezones', () => {
  const ORIGINAL_TZ = process.env.TZ;

  afterEach(() => {
    if (ORIGINAL_TZ === undefined) {
      delete process.env.TZ;
    } else {
      process.env.TZ = ORIGINAL_TZ;
    }
    vi.resetModules();
  });

  /**
   * A fresh load of the formatters with the process in `zone`, checked by an
   * offset. Each cached `Intl` formatter keeps the timezone of its load, so a
   * copy loaded in another zone hides a date that the parse moved.
   */
  async function formattersIn(
    zone: string,
    januaryOffsetMinutes: number,
  ): Promise<{monthYear: typeof monthYear; shortDate: typeof shortDate}> {
    process.env.TZ = zone;
    // Node resets its timezone cache when TZ changes. Check it took effect.
    expect(new Date('2024-01-15T12:00:00Z').getTimezoneOffset()).toBe(
      januaryOffsetMinutes,
    );
    vi.resetModules();
    return import('./formatters');
  }

  const zones = [
    ['America/Los_Angeles', 480],
    ['UTC', 0],
    ['Asia/Tokyo', -540],
    ['Pacific/Kiritimati', -840],
  ] as const;

  const monthNames = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];

  it.each(zones)(
    'reads a YYYY-MM string as the first of that month in %s',
    async (zone, offset) => {
      const {monthYear, shortDate} = await formattersIn(zone, offset);
      for (const [index, name] of monthNames.entries()) {
        const value = `2024-${String(index + 1).padStart(2, '0')}`;
        expect(monthYear(value, 'en-US')).toBe(`${name} 2024`);
        expect(shortDate(value, 'en-US')).toBe(`${name} 1`);
      }
    },
  );

  it.each(zones)(
    'reads a YYYY-MM-DD string as that calendar day in %s',
    async (zone, offset) => {
      const {monthYear, shortDate} = await formattersIn(zone, offset);
      expect(monthYear('2024-01-05', 'en-US')).toBe('Jan 2024');
      expect(shortDate('2024-01-05', 'en-US')).toBe('Jan 5');
    },
  );

  it.each(zones)(
    'keeps a number, a numeric string and a datetime on the same instant in %s',
    async (zone, offset) => {
      const {monthYear, shortDate} = await formattersIn(zone, offset);
      const instant = Date.UTC(2024, 2, 1);
      for (const format of [monthYear, shortDate]) {
        expect(format('2024', 'en-US')).toBe(format(2024, 'en-US'));
        expect(format(instant, 'en-US')).toBe(
          format(new Date(instant), 'en-US'),
        );
        expect(format('2024-03-01T00:00:00Z', 'en-US')).toBe(
          format(new Date(instant), 'en-US'),
        );
      }
    },
  );

  it.each(zones)(
    'passes a month or a day outside the calendar through in %s',
    async (zone, offset) => {
      const {monthYear, shortDate} = await formattersIn(zone, offset);
      for (const value of ['2024-00', '2024-13', '2024-02-30']) {
        expect(monthYear(value, 'en-US')).toBe(value);
        expect(shortDate(value, 'en-US')).toBe(value);
      }
    },
  );
});

describe('chart formatters as chart value formats', () => {
  const builtIns: ReadonlyArray<[string, ChartValueFormat]> = [
    ['compactNumber', compactNumber],
    ['percent', percent],
    ['shortDate', shortDate],
    ['monthYear', monthYear],
    ["currency('$')", currency('$')],
    ["currency('$', 'en-US')", currency('$', 'en-US')],
    ['fullNumber()', fullNumber()],
  ];

  it.each(builtIns)(
    '%s returns undefined for null and undefined',
    (_name, format) => {
      expect(format(null, 'en-US', 'gregory')).toBeUndefined();
      expect(format(undefined, 'en-US', 'gregory')).toBeUndefined();
    },
  );

  it('keeps the output for present values, zero included', () => {
    expect(compactNumber(0, 'en-US')).toBe(compactIntl('en-US', 0));
    expect(percent(0, 'en-US')).toBe(
      new Intl.NumberFormat('en-US', {style: 'percent'}).format(0),
    );
    expect(currency('$', 'en-US')(0)).toBe(
      `$${new Intl.NumberFormat('en-US').format(0)}`,
    );
    expect(monthYear('2024-01-05', 'en-US')).toBe(
      new Intl.DateTimeFormat('en-US', {
        month: 'short',
        year: 'numeric',
      }).format(new Date(2024, 0, 5)),
    );
  });

  it('types present inputs as string and empty inputs as undefined', () => {
    const value: unknown = 1;
    expectTypeOf(compactNumber(1, 'en')).toEqualTypeOf<string>();
    expectTypeOf(percent(0.5, 'en')).toEqualTypeOf<string>();
    expectTypeOf(shortDate('2024-01-05', 'en')).toEqualTypeOf<string>();
    expectTypeOf(
      monthYear(new Date(), 'en', 'persian'),
    ).toEqualTypeOf<string>();
    expectTypeOf(currency('$')(1)).toEqualTypeOf<string>();
    expectTypeOf(currency('$')(1, 'en')).toEqualTypeOf<string>();
    expectTypeOf(compactNumber(null, 'en')).toEqualTypeOf<undefined>();
    expectTypeOf(currency('$')(undefined)).toEqualTypeOf<undefined>();
    expectTypeOf(compactNumber(value, 'en')).toEqualTypeOf<
      string | undefined
    >();
    expectTypeOf(currency('$')(value, 'en')).toEqualTypeOf<
      string | undefined
    >();
  });

  it('accepts each built-in and a locale-free closure without a wrapper', () => {
    expectTypeOf<Parameters<ChartValueFormat>>().toEqualTypeOf<
      [value: unknown, locale: Locale, calendar: CalendarSystem]
    >();
    expectTypeOf<ReturnType<ChartValueFormat>>().toEqualTypeOf<
      string | null | undefined
    >();
    expectTypeOf(compactNumber).toExtend<ChartValueFormat>();
    expectTypeOf(percent).toExtend<ChartValueFormat>();
    expectTypeOf(shortDate).toExtend<ChartValueFormat>();
    expectTypeOf(monthYear).toExtend<ChartValueFormat>();
    expectTypeOf(currency('$')).toExtend<ChartValueFormat>();
    expectTypeOf(fullNumber()).toExtend<ChartValueFormat>();
    expectTypeOf((value: unknown) =>
      String(value),
    ).toExtend<ChartValueFormat>();
  });
});

describe('currency() locale precedence', () => {
  it('uses the factory locale when only the factory has one', () => {
    expect(currency('€', 'de-DE')(1234.5)).toBe(
      `€${compactIntl('de-DE', 1234.5)}`,
    );
  });

  it('uses the call-time locale when the factory has none', () => {
    expect(currency('€')(1234.5, 'de-DE')).toBe(
      `€${compactIntl('de-DE', 1234.5)}`,
    );
    expect(currency('€')(12.5, 'de-DE')).toBe(
      `€${new Intl.NumberFormat('de-DE').format(12.5)}`,
    );
  });

  it('keeps the factory locale when both are given', () => {
    expect(currency('€', 'en-US')(1234.5, 'de-DE')).toBe(
      `€${compactIntl('en-US', 1234.5)}`,
    );
    expect(currency('€', 'de-DE')(1234.5, 'en-US')).toBe(
      `€${compactIntl('de-DE', 1234.5)}`,
    );
  });

  it('keeps the one-argument output of a factory locale', () => {
    expect(currency('€', 'de-DE')(1234.5)).toBe(
      currency('€', 'de-DE')(1234.5, 'de-DE'),
    );
    expect(compactIntl('de-DE', 1234.5)).not.toBe(compactIntl('en-US', 1234.5));
  });
});

describe('negative values', () => {
  it('puts the sign before the currency symbol', () => {
    expect(currency('$', 'en-US')(-6200)).toBe(
      `-$${compactIntl('en-US', 6200)}`,
    );
    expect(currency('$')(-6200, 'en-US')).toBe(
      `-$${compactIntl('en-US', 6200)}`,
    );
    expect(currency('$', 'en-US')(-950)).toBe(
      `-$${new Intl.NumberFormat('en-US').format(950)}`,
    );
    expect(currency('€', 'de-DE')(-1234.5)).toBe(
      `-€${compactIntl('de-DE', 1234.5)}`,
    );
  });

  it('formats negative compact numbers with the locale', () => {
    expect(compactNumber(-6200, 'en-US')).toBe(compactIntl('en-US', -6200));
    expect(compactNumber(-1_500_000, 'de-DE')).toBe(
      compactIntl('de-DE', -1_500_000),
    );
  });
});

function fullIntl(
  locale: Locale,
  value: number,
  options?: Intl.NumberFormatOptions,
): string {
  return new Intl.NumberFormat(locale, options).format(value);
}

describe('fullNumber()', () => {
  it('writes the unscaled number with en-US grouping and at most three fraction digits', () => {
    const format = fullNumber();
    expect(format(1234567, 'en-US')).toBe('1,234,567');
    expect(format(1234.5, 'en-US')).toBe('1,234.5');
    expect(format(1234.5678, 'en-US')).toBe('1,234.568');
    expect(format(-1234.5, 'en-US')).toBe('-1,234.5');
    expect(format(0, 'en-US')).toBe('0');
  });

  it('uses the locale of each call', () => {
    const format = fullNumber();
    expect(format(1234567.5, 'de-DE')).toBe('1.234.567,5');
    expect(format(1234.5, 'fr-FR')).toBe('1\u202f234,5');
    expect(format(1234.5, 'fr-FR')).toBe(fullIntl('fr-FR', 1234.5));
    expect(format(1234567.5, 'en-US')).toBe('1,234,567.5');
  });

  it.each([
    [{minimumFractionDigits: 2}, 1234.5, '1,234.50'],
    [{minimumFractionDigits: 2}, 1234.5678, '1,234.568'],
    [{minimumFractionDigits: 4}, 1234.5, '1,234.5000'],
    [{maximumFractionDigits: 0}, 1234.5678, '1,235'],
    [{minimumFractionDigits: 1, maximumFractionDigits: 1}, 1234, '1,234.0'],
  ] as const)(
    'rounds the fraction with %o: %d reads %s',
    (options, value, text) => {
      expect(fullNumber(options)(value, 'en-US')).toBe(text);
      expect(fullNumber(options)(value, 'en-US')).toBe(
        fullIntl('en-US', value, options),
      );
    },
  );

  it.each([
    {minimumFractionDigits: 3, maximumFractionDigits: 1},
    {maximumFractionDigits: 101},
    {minimumFractionDigits: -1},
  ])('rejects %o at the factory call', options => {
    expect(() => fullNumber(options)).toThrow(RangeError);
  });

  it('takes no Intl option other than the fraction digits', () => {
    const options = {
      notation: 'compact',
      style: 'percent',
    } as unknown as Parameters<typeof fullNumber>[0];
    expect(fullNumber(options)(1_500_000, 'en-US')).toBe('1,500,000');
  });

  it('converts a present value with Number() and passes other values through', () => {
    const format = fullNumber();
    expect(format('1234.5', 'en-US')).toBe('1,234.5');
    expect(format(Number.NaN, 'en-US')).toBe('NaN');
    expect(format(Infinity, 'en-US')).toBe('Infinity');
    expect(format(-Infinity, 'en-US')).toBe('-Infinity');
    expect(format('n/a', 'en-US')).toBe('n/a');
  });

  it('rejects a call without a locale instead of using the host locale', () => {
    const format = fullNumber() as (value: unknown, locale?: string) => unknown;
    expect(() => format(1234.5)).toThrow(TypeError);
    expect(() => format(1234.5, undefined)).toThrow(TypeError);
    expect(format(null)).toBeUndefined();
    expect(format(undefined)).toBeUndefined();
  });

  it('lets an exception from the conversion propagate', () => {
    expect(() => fullNumber()(Symbol('value'), 'en-US')).toThrow(TypeError);
  });

  it('types the returned function with a required locale', () => {
    const value: unknown = 1;
    expectTypeOf(fullNumber()(1, 'en')).toEqualTypeOf<string>();
    expectTypeOf(fullNumber()(null, 'en')).toEqualTypeOf<undefined>();
    expectTypeOf(fullNumber()(value, 'en')).toEqualTypeOf<string | undefined>();
    // Never called: these lines only check types.
    const typeOnly = () => {
      // @ts-expect-error the returned function requires a locale
      fullNumber()(1);
      // @ts-expect-error only fraction-digit options are accepted
      fullNumber({notation: 'compact'});
      // @ts-expect-error the factory itself is not a value format
      const notAFormat: ChartValueFormat = fullNumber;
      return notAFormat;
    };
    expect(typeof typeOnly).toBe('function');
  });
});

// The ES2022 lib types lack `signDisplay: 'negative'` (ES2023).
const negativeSignOnly = {
  signDisplay: 'negative',
} as unknown as Intl.NumberFormatOptions;

function intlWithoutNegativeZero(
  locale: Locale,
  value: number,
  options?: Intl.NumberFormatOptions,
): string {
  return new Intl.NumberFormat(locale, {
    ...options,
    ...negativeSignOnly,
  }).format(value);
}

const compactOptions = {notation: 'compact', maximumFractionDigits: 1} as const;
const percentOptions = {style: 'percent', maximumFractionDigits: 1} as const;

describe('a value that reads as zero', () => {
  it.each([
    ['compactNumber', -0.04, '0', '-0.1'],
    ['percent', -0.00004, '0%', '-0.1%'],
    ['fullNumber()', -0.0004, '0', '-0.001'],
  ] as const)(
    '%s writes %d as %s and keeps the sign once a digit shows',
    (name, roundsToZero, zeroText, signedText) => {
      const format = {
        compactNumber: (v: number) => compactNumber(v, 'en-US'),
        percent: (v: number) => percent(v, 'en-US'),
        'fullNumber()': (v: number) => fullNumber()(v, 'en-US'),
      }[name];
      const nearestSigned = {
        compactNumber: -0.05,
        percent: -0.0005,
        'fullNumber()': -0.0005,
      }[name];
      expect(format(roundsToZero)).toBe(zeroText);
      expect(format(-0)).toBe(zeroText);
      expect(format(nearestSigned)).toBe(signedText);
      expect(format(0)).toBe(zeroText);
    },
  );

  it.each(['en-US', 'de-DE', 'ar-EG'] as const)(
    'matches Intl signDisplay negative in %s',
    locale => {
      for (const value of [-0, -0.0004, -0.04, -0.05, -1234.5, 0, 1234.5]) {
        expect(compactNumber(value, locale)).toBe(
          intlWithoutNegativeZero(locale, value, compactOptions),
        );
        expect(percent(value / 100, locale)).toBe(
          intlWithoutNegativeZero(locale, value / 100, percentOptions),
        );
        expect(fullNumber()(value, locale)).toBe(
          intlWithoutNegativeZero(locale, value),
        );
        expect(fullNumber({minimumFractionDigits: 2})(value, locale)).toBe(
          intlWithoutNegativeZero(locale, value, {minimumFractionDigits: 2}),
        );
      }
      expect(compactNumber(-0.04, locale)).not.toMatch(/[-\u2212]/);
      expect(fullNumber()(-0.0004, locale)).not.toMatch(/[-\u2212]/);
    },
  );

  it('keeps the minimum fraction digits of fullNumber()', () => {
    const format = fullNumber({minimumFractionDigits: 2});
    expect(format(-0.0004, 'en-US')).toBe('0.00');
    expect(format(-0.0005, 'en-US')).toBe('-0.001');
  });

  it('puts no sign before the currency symbol', () => {
    expect(currency('$', 'en-US')(-0.0001)).toBe('$0');
    expect(currency('$')(-0.0001, 'en-US')).toBe('$0');
    expect(currency('$', 'en-US')(-0)).toBe('$0');
    expect(currency('€', 'de-DE')(-0.0004)).toBe(
      `€${new Intl.NumberFormat('de-DE').format(0)}`,
    );
    expect(currency('$', 'ar-EG')(-0.0001)).toBe(
      `$${new Intl.NumberFormat('ar-EG').format(0)}`,
    );
    expect(currency('$', 'en-US')(-0.001)).toBe('-$0.001');
    expect(currency('$', 'en-US')(-0.0005)).toBe('-$0.001');
    expect(currency('$', 'en-US')(0)).toBe('$0');
    expect(currency('$', 'en-US')(-6200)).toBe(
      `-$${compactIntl('en-US', 6200)}`,
    );
  });
});

describe('currency() with compact: false', () => {
  it('writes the full amount after the symbol with en-US grouping', () => {
    const format = currency('$', {compact: false});
    expect(format(1234567, 'en-US')).toBe('$1,234,567');
    expect(format(1234.5, 'en-US')).toBe('$1,234.5');
    expect(format(-1234.5, 'en-US')).toBe('-$1,234.5');
    expect(format(999.9996, 'en-US')).toBe('$1,000');
    expect(format(12.5, 'en-US')).toBe('$12.5');
    expect(format(-0.0001, 'en-US')).toBe('$0');
    expect(format(0, 'en-US')).toBe('$0');
  });

  it.each(['de-DE', 'fr-FR'] as const)(
    'writes the amount as fullNumber() writes it in %s',
    locale => {
      const format = currency('€', {compact: false});
      for (const value of [1234567, 1234.5678, 0.5]) {
        expect(format(value, locale)).toBe(`€${fullIntl(locale, value)}`);
        expect(format(-value, locale)).toBe(`-€${fullIntl(locale, value)}`);
      }
    },
  );

  it.each([
    [{minimumFractionDigits: 2}, 1234.5, '$1,234.50'],
    [{minimumFractionDigits: 2}, 1234.5678, '$1,234.568'],
    [{maximumFractionDigits: 0}, 1234.5678, '$1,235'],
    [
      {minimumFractionDigits: 2, maximumFractionDigits: 2},
      1234567,
      '$1,234,567.00',
    ],
  ] as const)(
    'rounds the amount with %o: %d reads %s',
    (options, value, text) => {
      const format = currency('$', {compact: false, ...options});
      expect(format(value, 'en-US')).toBe(text);
      expect(format(value, 'en-US')).toBe(
        `$${fullIntl('en-US', value, options)}`,
      );
    },
  );

  it.each([
    {minimumFractionDigits: 3, maximumFractionDigits: 1},
    {maximumFractionDigits: 101},
    {minimumFractionDigits: -1},
  ])('rejects %o at the factory call', options => {
    expect(() => currency('$', {compact: false, ...options})).toThrow(
      RangeError,
    );
  });

  it('keeps the compact default without the option', () => {
    const compact = `$${compactIntl('en-US', 1234567)}`;
    expect(compact).toBe('$1.2M');
    expect(currency('$')(1234567, 'en-US')).toBe(compact);
    expect(currency('$', {})(1234567, 'en-US')).toBe(compact);
    expect(currency('$', {compact: true})(1234567, 'en-US')).toBe(compact);
    expect(currency('$', 'en-US')(1234567)).toBe(compact);
    expect(currency('$', {compact: true})(12.5, 'en-US')).toBe('$12.5');
  });

  it('defers empty values and passes other values through', () => {
    const format = currency('$', {compact: false});
    expect(format(null, 'en-US')).toBeUndefined();
    expect(format(undefined, 'en-US')).toBeUndefined();
    expect(format(Number.NaN, 'en-US')).toBe('NaN');
    expect(format('n/a', 'en-US')).toBe('n/a');
    expect(format('1234567', 'en-US')).toBe('$1,234,567');
  });

  it('types the options', () => {
    expectTypeOf(currency('$', {compact: false})).toExtend<ChartValueFormat>();
    expectTypeOf(
      currency('$', {compact: false})(1, 'en'),
    ).toEqualTypeOf<string>();
    const wide = true as boolean;
    expectTypeOf(currency('$', {compact: wide})).toExtend<ChartValueFormat>();
    // Never called: these lines only check types.
    const typeOnly = () => {
      // @ts-expect-error fraction digits apply only to the full amount
      currency('$', {minimumFractionDigits: 2});
      // @ts-expect-error fraction digits apply only to the full amount
      currency('$', {compact: true, maximumFractionDigits: 0});
      // @ts-expect-error fraction digits apply only to the full amount
      currency('$', {compact: wide, minimumFractionDigits: 2});
      const prebuilt = {compact: true as const, minimumFractionDigits: 2};
      // @ts-expect-error fraction digits apply only to the full amount
      currency('$', prebuilt);
      // @ts-expect-error only the fraction-digit options are accepted
      currency('$', {compact: false, notation: 'compact'});
    };
    expect(typeof typeOnly).toBe('function');
  });
});

describe('a blank string or a boolean in the number built-ins', () => {
  const numberBuiltIns: ReadonlyArray<[string, ChartValueFormat]> = [
    ['compactNumber', compactNumber],
    ['percent', percent],
    ["currency('$')", currency('$')],
    ['fullNumber()', fullNumber()],
  ];
  const missing = ['', ' ', '\t', '\u00a0', true, false] as const;

  it.each(numberBuiltIns)(
    '%s returns undefined for each one',
    (_name, format) => {
      for (const value of missing) {
        expect(format(value, 'en-US', 'gregory')).toBeUndefined();
      }
    },
  );

  it('keeps formatting zero, numeric text, boxed values and arrays', () => {
    expect(compactNumber(0, 'en-US')).toBe('0');
    expect(compactNumber('0', 'en-US')).toBe('0');
    expect(compactNumber('1234', 'en-US')).toBe('1.2K');
    expect(percent('0.5', 'en-US')).toBe('50%');
    expect(currency('$')('12', 'en-US')).toBe('$12');
    expect(fullNumber()(new Boolean(true), 'en-US')).toBe('1');
    expect(fullNumber()([5], 'en-US')).toBe('5');
    expect(compactNumber('n/a', 'en-US')).toBe('n/a');
  });

  it('converts a BigInt with Number(), so digits past the safe range round', () => {
    expect(fullNumber()(12345678901234567890n, 'en-US')).toBe(
      '12,345,678,901,234,567,000',
    );
    expect(fullNumber()(1234n, 'en-US')).toBe('1,234');
  });

  it('leaves the date built-ins unchanged', () => {
    expect(shortDate('', 'en-US')).toBe('');
    expect(monthYear('', 'en-US')).toBe('');
    expect(shortDate(true, 'en-US')).toBe('true');
    expect(monthYear(false, 'en-US')).toBe('false');
  });

  it('types a boolean as undefined and text as string or undefined', () => {
    const text: string = '';
    expectTypeOf(compactNumber(true, 'en')).toEqualTypeOf<undefined>();
    expectTypeOf(percent(false, 'en')).toEqualTypeOf<undefined>();
    expectTypeOf(currency('$')(true)).toEqualTypeOf<undefined>();
    expectTypeOf(fullNumber()(false, 'en')).toEqualTypeOf<undefined>();
    expectTypeOf(compactNumber(text, 'en')).toEqualTypeOf<string | undefined>();
    expectTypeOf(fullNumber()(text, 'en')).toEqualTypeOf<string | undefined>();
    expectTypeOf(compactNumber(1n, 'en')).toEqualTypeOf<string>();
    expectTypeOf(compactNumber(new Date(), 'en')).toEqualTypeOf<string>();
    expectTypeOf(shortDate(text, 'en')).toEqualTypeOf<string>();
  });
});
