// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Timestamp/internal/format.ts
 * @input An instant (ms), a core Timestamp format, the locale (useStrings().locale) and the current time
 * @output The words Timestamp draws, formatted with `Intl` only (rn-library.md section 3.6)
 * @position Private to Timestamp. Absolute formats never read the current time; relative formats need
 *   `Intl.RelativeTimeFormat`; on an engine without it (Hermes) English locales use CLDR's English patterns and other
 *   locales fall back to `date_time`.
 */
import type {TimestampCoreProps} from '../Timestamp.contract';
import {
  englishRelative,
  intlSupport,
  isEnglishLocale as isEnglish,
  toAsciiDigits,
} from '../../i18n/intlSupport';
import {
  NUMERIC_DATE_PARTS,
  trustedDateParts,
} from '../../i18n/internal/dateParts';

export type TimestampFormat = NonNullable<TimestampCoreProps['format']>;
type Entry = NonNullable<TimestampCoreProps['tooltipEntries']>[number];
export type TooltipFormat = NonNullable<Entry['format']>;

/** core `value`: decimal Unix seconds, else an ISO 8601 string. NaN when neither parses. */
export function parseInstant(value: string): number {
  const trimmed = value.trim();
  if (/^-?\d+(?:\.\d+)?$/.test(trimmed)) {
    return Number(trimmed) * 1000;
  }
  return Date.parse(trimmed);
}

/** The en-US numeric formatter `partsIn` reads for a named zone, one per zone name. */
const zoneFormatters = new Map<string, Intl.DateTimeFormat>();

function zoneFormatter(timeZone: string): Intl.DateTimeFormat {
  let formatter = zoneFormatters.get(timeZone);
  if (formatter === undefined) {
    formatter = new Intl.DateTimeFormat('en-US', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
      timeZone,
    });
    zoneFormatters.set(timeZone, formatter);
  }
  return formatter;
}

const pad = (value: number, width = 2) => String(value).padStart(width, '0');

/**
 * Wall-clock parts of an instant in a zone. The device zone (`timeZone` undefined) reads the Date's local fields: they
 * follow the zone the device is in now, where a formatter built without a zone keeps the one it saw when it was
 * created. A named zone reads the fixed en-US numeric shape "MM/DD/YYYY, HH:MM:SS" from a formatter cached per zone:
 * formatToParts' values only when they pass the checks and, in that order, are the numbers `format()` writes (Hermes on
 * iOS mislabels part types in some patterns, and a swap of two numeric types would pass the other checks);
 * otherwise the numbers from `format()` itself, as on an engine without
 * formatToParts.
 */
function partsIn(ms: number, timeZone: string | undefined) {
  if (timeZone === undefined) {
    const local = new Date(ms);
    return {
      year: pad(local.getFullYear(), 4),
      month: pad(local.getMonth() + 1),
      day: pad(local.getDate()),
      hour: pad(local.getHours()),
      minute: pad(local.getMinutes()),
      second: pad(local.getSeconds()),
    };
  }
  const formatter = zoneFormatter(timeZone);
  const date = new Date(ms);
  const numbers = toAsciiDigits(formatter.format(date)).match(/\d+/g) ?? [];
  const [month = '', day = '', year = '', hour = '', minute = '', second = ''] =
    numbers;
  const parts = trustedDateParts(
    formatter,
    date,
    NUMERIC_DATE_PARTS,
    NUMERIC_DATE_PARTS,
  );
  if (
    parts &&
    [parts.month, parts.day, parts.year, parts.hour, parts.minute, parts.second]
      .map(toAsciiDigits)
      .join(' ') === numbers.join(' ')
  ) {
    return {
      year: parts.year,
      month: parts.month,
      day: parts.day,
      hour: parts.hour,
      minute: parts.minute,
      second: parts.second,
    };
  }
  return {year, month, day, hour, minute, second};
}

export function hasRelativeFormat(): boolean {
  return intlSupport.relativeTimeFormat();
}

const DAY_SECONDS = 24 * 3600;

const UNITS: ReadonlyArray<readonly [Intl.RelativeTimeFormatUnit, number]> = [
  ['week', 7 * 24 * 3600],
  ['day', 24 * 3600],
  ['hour', 3600],
  ['minute', 60],
  ['second', 1],
];

// English relative words without Intl.RelativeTimeFormat live in the shared Intl helper (i18n/intlSupport.ts).
export {englishRelative};

/**
 * Whole calendar months from the earlier local date to the later one, the
 * earlier day clamped to the later month's last day, as core counts them:
 * Jan 31 to Feb 28 is one month.
 */
function calendarMonths(a: number, b: number): number {
  const from = new Date(Math.min(a, b));
  const to = new Date(Math.max(a, b));
  let months =
    (to.getFullYear() - from.getFullYear()) * 12 +
    (to.getMonth() - from.getMonth());
  const lastDay = new Date(
    from.getFullYear(),
    from.getMonth() + months + 1,
    0,
  ).getDate();
  if (months > 0 && Math.min(from.getDate(), lastDay) > to.getDate()) {
    months -= 1;
  }
  return months;
}

function relative(
  ms: number,
  now: number,
  locale: string,
  style: 'long' | 'narrow',
): string {
  const seconds = (ms - now) / 1000;
  // Months and years are calendar months, as in core; shorter spans step
  // through weeks, days, hours, minutes and seconds.
  const months = Math.abs(seconds) >= DAY_SECONDS ? calendarMonths(ms, now) : 0;
  const sign = seconds < 0 ? -1 : 1;
  const [unit, size] =
    months >= 12
      ? (['year', 0] as const)
      : months >= 1
        ? (['month', 0] as const)
        : (UNITS.find(([, span]) => Math.abs(seconds) >= span) ?? [
            'second',
            1,
          ]);
  const value =
    unit === 'year'
      ? sign * Math.floor(months / 12)
      : unit === 'month'
        ? sign * months
        : Math.trunc(seconds / size);
  if (!hasRelativeFormat()) {
    return englishRelative(value, unit, style);
  }
  return new Intl.RelativeTimeFormat(locale, {style, numeric: 'always'}).format(
    value,
    unit,
  );
}

/** Absolute formats (and `full`, the tooltip's default row) in a zone; `timeZoneName` appended when asked. */
export function formatAbsolute(
  ms: number,
  format:
    Exclude<TimestampFormat, 'relative' | 'relative_short' | 'auto'> | 'full',
  locale: string,
  options: {timeZone?: string; showZone?: boolean} = {},
): string {
  const zone =
    options.timeZone !== undefined ? {timeZone: options.timeZone} : null;
  const zoneName = options.showZone ? {timeZoneName: 'short' as const} : null;
  switch (format) {
    case 'date':
      return new Intl.DateTimeFormat(locale, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        ...zone,
      }).format(ms);
    case 'date_long':
      return new Intl.DateTimeFormat(locale, {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
        ...zone,
      }).format(ms);
    case 'date_weekday':
      return new Intl.DateTimeFormat(locale, {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        ...zone,
      }).format(ms);
    case 'date_time':
      return new Intl.DateTimeFormat(locale, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        ...zone,
        ...zoneName,
      }).format(ms);
    case 'time':
      return new Intl.DateTimeFormat(locale, {
        hour: 'numeric',
        minute: '2-digit',
        ...zone,
        ...zoneName,
      }).format(ms);
    case 'full':
      return new Intl.DateTimeFormat(locale, {
        dateStyle: 'full',
        timeStyle: 'long',
        ...zone,
      }).format(ms);
    case 'unix_seconds':
      return String(Math.floor(ms / 1000));
    default: {
      // system_*: ISO-style and machine-readable; never a zone name.
      const p = partsIn(ms, options.timeZone);
      const date = `${p.year}-${p.month}-${p.day}`;
      const time = `${p.hour}:${p.minute}:${p.second}`;
      return format === 'system_date'
        ? date
        : format === 'system_time'
          ? time
          : `${date} ${time}`;
    }
  }
}

/** Whether the format reads the current time (and so draws relative words) at this instant. */
export function isRelativeAt(
  format: TimestampFormat,
  ms: number,
  now: number,
  autoThreshold: number,
): boolean {
  if (format === 'relative' || format === 'relative_short') {
    return true;
  }
  return format === 'auto' && Math.abs(now - ms) / 1000 < autoThreshold;
}

export function formatTimestamp(
  ms: number,
  format: TimestampFormat,
  locale: string,
  options: {now: number; autoThreshold: number; showZone: boolean},
): string {
  if (isRelativeAt(format, ms, options.now, options.autoThreshold)) {
    if (!hasRelativeFormat() && !isEnglish(locale)) {
      return formatAbsolute(ms, 'date_time', locale, {
        showZone: options.showZone,
      });
    }
    return relative(
      ms,
      options.now,
      locale,
      format === 'relative_short' ? 'narrow' : 'long',
    );
  }
  const absolute =
    format === 'relative' || format === 'relative_short' || format === 'auto'
      ? 'date_time'
      : format;
  return formatAbsolute(ms, absolute, locale, {
    showZone:
      options.showZone && (absolute === 'date_time' || absolute === 'time'),
  });
}

/** How long until relative words can change: a second under a minute, else a minute. */
export function liveInterval(ms: number, now: number): number {
  return Math.abs(now - ms) < 60_000 ? 1000 : 60_000;
}
