// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file formatters.ts
 * @input Values, a provider locale, and for dates an optional calendar
 * @output Built-in locale-aware tick, value, and list format utilities, and
 *   the cached date-time formatters of time-axis tick text
 * @position Utility; consumed by Chart and ChartAxis
 *
 * Each value formatter is a `ChartValueFormat`. A `null` or `undefined` value
 * returns `undefined` to ask for the chart's default text, and so does a
 * boolean or a blank string for the number formatters. Non-finite numbers
 * (NaN/±Infinity) and unparseable values pass through as-is rather than
 * producing garbage like "InfinityB". A number that reads as zero has no
 * minus sign. Converting a value to a number can
 * throw, for example for a symbol. That error propagates. `fullNumber()`
 * throws for options that `Intl` rejects, and its format throws for a value
 * that it does not defer as missing when the locale is missing. Numeric/date
 * formatting is delegated to cached `Intl` formatters so output is locale-aware
 * and rounding is correct across the full magnitude range (K/M/B/T and beyond).
 */

import type {CalendarSystem, Locale} from '@astryxdesign/core/i18n';
import {plainDateFormat, plainDateFromDate} from '@astryxdesign/core/utils';
import {isMissingValue} from './utils';

/** Lazily cache one formatter per locale, including the legacy host default. */
function byLocale<T>(
  create: (locale: Locale | undefined) => T,
): (locale: Locale | undefined) => T {
  const cache = new Map<Locale | undefined, T>();
  return locale => {
    let value = cache.get(locale);
    if (value === undefined) {
      value = create(locale);
      cache.set(locale, value);
    }
    return value;
  };
}

const getCompactFormat = byLocale(
  locale =>
    new Intl.NumberFormat(locale, {
      notation: 'compact',
      maximumFractionDigits: 1,
    }),
);

const getStandardFormat = byLocale(locale => new Intl.NumberFormat(locale));

const getPercentFormat = byLocale(
  locale =>
    new Intl.NumberFormat(locale, {
      style: 'percent',
      maximumFractionDigits: 1,
    }),
);

const getShortDateFormat = byLocale(
  locale =>
    new Intl.DateTimeFormat(locale, {
      month: 'short',
      day: 'numeric',
      calendar: 'gregory',
    }),
);

const getMonthYearFormat = byLocale(
  locale =>
    new Intl.DateTimeFormat(locale, {
      month: 'short',
      year: 'numeric',
      calendar: 'gregory',
    }),
);

const getListFormat = byLocale(
  locale => new Intl.ListFormat(locale, {style: 'long', type: 'conjunction'}),
);

/** The fields of a time-axis tick, as `Intl.DateTimeFormat` takes them. */
export type DateTimeFields = Pick<
  Intl.DateTimeFormatOptions,
  | 'calendar'
  | 'timeZone'
  | 'year'
  | 'month'
  | 'day'
  | 'era'
  | 'hour'
  | 'minute'
  | 'second'
  | 'fractionalSecondDigits'
  | 'timeZoneName'
>;

const dateTimeFormats = new Map<string, Intl.DateTimeFormat>();
const MAX_DATE_TIME_FORMATS = 64;

/** A cached formatter for `fields` in `locale`. */
export function dateTimeFieldsFormat(
  locale: Locale,
  fields: DateTimeFields,
): Intl.DateTimeFormat {
  const key = `${locale}|${JSON.stringify(fields)}`;
  let format = dateTimeFormats.get(key);
  if (!format) {
    format = new Intl.DateTimeFormat(locale, fields);
    if (dateTimeFormats.size >= MAX_DATE_TIME_FORMATS) {
      dateTimeFormats.clear();
    }
    dateTimeFormats.set(key, format);
  }
  return format;
}

/** The IANA name of the runtime's local timezone. */
export function localTimeZoneName(locale: Locale): string {
  return new Intl.DateTimeFormat(locale).resolvedOptions().timeZone;
}

type PresentValue = NonNullable<unknown>;

/** A value that a number built-in always formats as text. */
type NumberValue = number | bigint | object;

/** A value that a number built-in always defers to the chart's default text. */
type MissingNumber = null | undefined | boolean;

/**
 * Format a number so that a value that rounds to zero has no minus sign.
 *
 * A negative value that rounds to zero gives the same text as `-0`.
 * `signDisplay: 'negative'` gives this result too, but engines without it
 * throw a `RangeError` for the option.
 */
function formatWithoutNegativeZero(
  format: Intl.NumberFormat,
  n: number,
): string {
  const text = format.format(n);
  if ((n < 0 || Object.is(n, -0)) && text === format.format(-0)) {
    return format.format(0);
  }
  return text;
}

/** Format labels as a conjunction list using the provider locale. */
export function formatList(values: readonly string[], locale: Locale): string {
  return getListFormat(locale).format(values);
}

/**
 * Compact number formatter (e.g. 1200 → "1.2K", 1500000 → "1.5M", 1e12 → "1T").
 *
 * Non-numeric values (e.g. category labels) and non-finite numbers pass through
 * unchanged, so it is safe to use as a general-purpose tick formatter. A `null`,
 * `undefined`, boolean or blank-string value returns `undefined`. A negative value that rounds to
 * zero reads "0", without a minus sign.
 */
export function compactNumber(value: NumberValue, locale: Locale): string;
export function compactNumber(value: MissingNumber, locale: Locale): undefined;
export function compactNumber(
  value: unknown,
  locale: Locale,
): string | undefined;
export function compactNumber(
  value: unknown,
  locale: Locale,
): string | undefined {
  if (isMissingValue(value)) {
    return undefined;
  }
  const n = Number(value);
  if (!Number.isFinite(n)) {
    return String(value);
  }
  return formatWithoutNegativeZero(getCompactFormat(locale), n);
}

type FullNumberOptions = Pick<
  Intl.NumberFormatOptions,
  'minimumFractionDigits' | 'maximumFractionDigits'
>;

function fullNumberFormats(
  options: FullNumberOptions,
): (locale: Locale | undefined) => Intl.NumberFormat {
  const {minimumFractionDigits, maximumFractionDigits} = options;
  const getFormat = byLocale(
    locale =>
      new Intl.NumberFormat(locale, {
        minimumFractionDigits,
        maximumFractionDigits,
      }),
  );
  // Fraction-digit validation does not depend on the locale, so building one
  // formatter now rejects bad options at the factory call.
  getFormat('en');
  return getFormat;
}

/**
 * Full number formatter factory. Returns a value format function that shows
 * the unscaled number with the locale's digit grouping, never in compact form
 * (e.g. 1234567 → "1,234,567", 1234.5 → "1,234.5" in en-US).
 *
 * The fraction is rounded as `Intl.NumberFormat` rounds it: by default to at
 * most three digits (1234.5678 → "1,234.568"). Set `minimumFractionDigits` or
 * `maximumFractionDigits` to change that. Options that `Intl.NumberFormat`
 * rejects throw a `RangeError` here, not when a value is formatted. The
 * returned function needs the locale, which a chart passes. For a value
 * other than those it defers as missing, the returned function throws a
 * `TypeError` if the locale is missing. A `null`, `undefined`, boolean or blank-string value returns
 * `undefined`. Any other value
 * is converted with `Number()`, and a value whose conversion is not finite
 * passes through as text. A negative value that rounds to zero has no
 * minus sign (-0.0004 → "0").
 *
 * @example
 * ```
 * line('visits', {formatValue: fullNumber()})  // 1,234,567
 * bar('revenue', {formatValue: fullNumber({minimumFractionDigits: 2})})  // 1,234.50
 * ```
 */
export function fullNumber(options: FullNumberOptions = {}): {
  (value: NumberValue, locale: Locale): string;
  (value: MissingNumber, locale: Locale): undefined;
  (value: unknown, locale: Locale): string | undefined;
} {
  const getFormat = fullNumberFormats(options);
  function format(value: NumberValue, locale: Locale): string;
  function format(value: MissingNumber, locale: Locale): undefined;
  function format(value: unknown, locale: Locale): string | undefined;
  function format(value: unknown, locale: Locale): string | undefined {
    if (isMissingValue(value)) {
      return undefined;
    }
    // Intl falls back to the host locale for `undefined`, so a call without
    // a locale fails here instead.
    if (locale === undefined) {
      throw new TypeError('A fullNumber() format needs a locale.');
    }
    const n = Number(value);
    if (!Number.isFinite(n)) {
      return String(value);
    }
    return formatWithoutNegativeZero(getFormat(locale), n);
  }
  return format;
}

type CurrencyOptions =
  | {
      compact?: true;
      minimumFractionDigits?: never;
      maximumFractionDigits?: never;
    }
  | ({compact: false} & FullNumberOptions);

/**
 * Currency formatter factory. Returns a value format function.
 *
 * The symbol prefixes the magnitude and the sign leads the symbol, so negatives
 * read as "-$1.5K" rather than "$-1.5K". A negative value that rounds to
 * zero has no sign ("$0"). By default, an amount whose absolute value is at
 * least 1,000 before rounding uses compact notation. With `{compact: false}`,
 * every amount is written in full, as `fullNumber()` writes it. Only then
 * do `minimumFractionDigits` and `maximumFractionDigits` apply, and they round
 * the amount as they round `fullNumber()`. Options that
 * `Intl.NumberFormat` rejects throw a `RangeError` here.
 * The returned function takes an optional call-time locale, such as the one a
 * chart supplies. A locale given to the factory wins over it. A `null`,
 * `undefined`, boolean or blank-string value returns `undefined`.
 *
 * @example
 * ```
 * <ChartAxis formatTick={currency('$', locale)} />  // $1.5K
 * <ChartAxis formatTick={currency('€', locale)} />  // €1.5K
 * bar('revenue', {formatValue: currency('$', {compact: false})})  // $1,234,567
 * ```
 */
export function currency(
  symbol = '$',
  localeOrOptions?: Locale | CurrencyOptions,
): {
  (value: NumberValue, callLocale?: Locale): string;
  (value: MissingNumber, callLocale?: Locale): undefined;
  (value: unknown, callLocale?: Locale): string | undefined;
} {
  const locale =
    typeof localeOrOptions === 'string' ? localeOrOptions : undefined;
  const options = typeof localeOrOptions === 'object' ? localeOrOptions : null;
  const getFullFormat =
    options?.compact === false ? fullNumberFormats(options) : undefined;
  function format(value: NumberValue, callLocale?: Locale): string;
  function format(value: MissingNumber, callLocale?: Locale): undefined;
  function format(value: unknown, callLocale?: Locale): string | undefined;
  function format(value: unknown, callLocale?: Locale): string | undefined {
    if (isMissingValue(value)) {
      return undefined;
    }
    const n = Number(value);
    if (!Number.isFinite(n)) {
      return String(value);
    }
    const resolvedLocale = locale ?? callLocale;
    const abs = Math.abs(n);
    const bodyFormat = getFullFormat
      ? getFullFormat(resolvedLocale)
      : abs >= 1000
        ? getCompactFormat(resolvedLocale)
        : getStandardFormat(resolvedLocale);
    const body = bodyFormat.format(abs);
    const sign = n < 0 && body !== bodyFormat.format(0) ? '-' : '';
    return `${sign}${symbol}${body}`;
  }
  return format;
}

/**
 * Percent formatter (e.g. 0.45 → "45%", 1.2 → "120%", 0.005 → "0.5%").
 *
 * The input is a ratio; it is multiplied by 100 and localized. Whole percents
 * render without a decimal, and up to one fractional digit is shown otherwise.
 * A negative ratio that rounds to zero reads "0%", without a minus sign. A
 * `null`, `undefined`, boolean or blank-string value returns `undefined`.
 */
export function percent(value: NumberValue, locale: Locale): string;
export function percent(value: MissingNumber, locale: Locale): undefined;
export function percent(value: unknown, locale: Locale): string | undefined;
export function percent(value: unknown, locale: Locale): string | undefined {
  if (isMissingValue(value)) {
    return undefined;
  }
  const n = Number(value);
  if (!Number.isFinite(n)) {
    return String(value);
  }
  return formatWithoutNegativeZero(getPercentFormat(locale), n);
}

/**
 * Coerce a value into a Date.
 *
 * Accepts a `Date`, epoch milliseconds (number or numeric string), or a date
 * string (ISO 8601, RFC 2822, …). Returns an invalid Date for anything else so
 * callers can pass the original value through unchanged.
 *
 * Date-only ISO strings (`YYYY-MM-DD`) are constructed at local midnight rather
 * than the spec's UTC midnight, so the calendar day survives local formatting
 * in negative-offset timezones (`"2024-01-05"` stays "Jan 5", not "Jan 4").
 */
function toDate(value: unknown): Date {
  if (value instanceof Date) {
    return value;
  }
  if (typeof value === 'number') {
    return new Date(value);
  }
  if (typeof value === 'string') {
    const s = value.trim();
    if (s === '') {
      return new Date(NaN);
    }
    const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
    if (dateOnly) {
      const year = Number(dateOnly[1]);
      const month = Number(dateOnly[2]);
      const day = Number(dateOnly[3]);
      const local = new Date(year, month - 1, day);
      // Reject out-of-range parts (e.g. "2024-02-31") that the Date constructor
      // would otherwise silently roll into a different day; treat them as
      // invalid so the raw value passes through unchanged.
      if (
        local.getFullYear() !== year ||
        local.getMonth() !== month - 1 ||
        local.getDate() !== day
      ) {
        return new Date(NaN);
      }
      return local;
    }
    const asNumber = Number(s);
    return new Date(Number.isFinite(asNumber) ? asNumber : s);
  }
  return new Date(NaN);
}

/**
 * Date formatter — short date (e.g. "Jan 5", "Mar 12"), in `calendar`. The
 * calendar defaults to Gregorian; pass the application's calendar to match
 * the date components. A `null` or `undefined` value returns `undefined`.
 */
export function shortDate(
  value: PresentValue,
  locale: Locale,
  calendar?: CalendarSystem,
): string;
export function shortDate(
  value: null | undefined,
  locale: Locale,
  calendar?: CalendarSystem,
): undefined;
export function shortDate(
  value: unknown,
  locale: Locale,
  calendar?: CalendarSystem,
): string | undefined;
export function shortDate(
  value: unknown,
  locale: Locale,
  calendar: CalendarSystem = 'gregory',
): string | undefined {
  if (value == null) {
    return undefined;
  }
  const d = toDate(value);
  if (Number.isNaN(d.getTime())) {
    return String(value);
  }
  return calendar === 'gregory'
    ? getShortDateFormat(locale).format(d)
    : plainDateFormat(
        plainDateFromDate(d),
        {month: 'short', day: 'numeric', calendar},
        locale,
      );
}

/**
 * Date formatter — month/year (e.g. "Jan 2024", "Mar 2025"), in `calendar`.
 * The calendar defaults to Gregorian; pass the application's calendar to
 * match the date components. A `null` or `undefined` value returns
 * `undefined`.
 */
export function monthYear(
  value: PresentValue,
  locale: Locale,
  calendar?: CalendarSystem,
): string;
export function monthYear(
  value: null | undefined,
  locale: Locale,
  calendar?: CalendarSystem,
): undefined;
export function monthYear(
  value: unknown,
  locale: Locale,
  calendar?: CalendarSystem,
): string | undefined;
export function monthYear(
  value: unknown,
  locale: Locale,
  calendar: CalendarSystem = 'gregory',
): string | undefined {
  if (value == null) {
    return undefined;
  }
  const d = toDate(value);
  if (Number.isNaN(d.getTime())) {
    return String(value);
  }
  return calendar === 'gregory'
    ? getMonthYearFormat(locale).format(d)
    : plainDateFormat(
        plainDateFromDate(d),
        {month: 'short', year: 'numeric', calendar},
        locale,
      );
}
