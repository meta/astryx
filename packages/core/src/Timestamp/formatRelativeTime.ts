// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file formatRelativeTime.ts
 * @input A Date, reference Date, provider locale, and long or narrow style
 * @output A locale-correct relative time string
 * @position Pure locale-aware formatting boundary for Timestamp's relative modes
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/core/src/Timestamp/Timestamp.tsx
 * - /packages/core/src/Timestamp/Timestamp.test.tsx
 * - /packages/core/src/Timestamp/Timestamp.doc.mjs
 */

import type {Locale} from '../i18n/types';

const MINUTE = 60;
const HOUR = 3600;
const DAY = 86400;
const MONTH = 30 * DAY;
const YEAR = 365 * DAY;

/**
 * Tolerance for treating a future timestamp as the present. Values this close
 * are usually clock skew rather than a genuinely scheduled future instant.
 */
const FUTURE_SKEW_TOLERANCE = 30;

type RelativeTimeStyle = 'long' | 'narrow';
type RelativeTimeUnit = 'second' | 'minute' | 'hour' | 'day' | 'month' | 'year';

const formatters = new Map<string, Intl.RelativeTimeFormat>();

function getFormatter(
  locale: Locale,
  style: RelativeTimeStyle,
  numeric: Intl.RelativeTimeFormatNumeric,
): Intl.RelativeTimeFormat {
  const key = JSON.stringify([locale, style, numeric]);
  let formatter = formatters.get(key);
  if (formatter == null) {
    formatter = new Intl.RelativeTimeFormat(locale, {numeric, style});
    formatters.set(key, formatter);
  }
  return formatter;
}

/**
 * Whole calendar days from `date` to `now` in the viewer's zone. Rounding
 * absorbs the hour a daylight saving transition adds to or removes from a day.
 */
function localCalendarDaysBetween(date: Date, now: Date): number {
  const startOfDay = (d: Date) =>
    new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  return Math.round((startOfDay(now) - startOfDay(date)) / (DAY * 1000));
}

/**
 * Chooses Astryx's existing time tier, then delegates locale-specific wording,
 * plural rules, and word order to the platform's CLDR-backed formatter.
 */
export function formatRelativeTime(
  date: Date,
  now: Date,
  locale: Locale,
  style: RelativeTimeStyle,
): string {
  const diffSeconds = Math.round((now.getTime() - date.getTime()) / 1000);
  const absDiff = Math.abs(diffSeconds);

  // Treat values at (or a hair before/after) the present as "now". The wider
  // future tolerance absorbs realistic clock skew.
  if (absDiff < 10 || (diffSeconds < 0 && absDiff <= FUTURE_SKEW_TOLERANCE)) {
    return getFormatter(locale, style, 'auto').format(0, 'second');
  }

  let count: number;
  let unit: RelativeTimeUnit;
  if (absDiff < MINUTE) {
    count = absDiff;
    unit = 'second';
  } else if (absDiff < HOUR) {
    count = Math.floor(absDiff / MINUTE);
    unit = 'minute';
  } else if (absDiff < DAY) {
    count = Math.floor(absDiff / HOUR);
    unit = 'hour';
  } else if (absDiff < MONTH) {
    count = Math.floor(absDiff / DAY);
    unit = 'day';
  } else if (absDiff < YEAR) {
    count = Math.floor(absDiff / MONTH);
    unit = 'month';
  } else {
    count = Math.floor(absDiff / YEAR);
    unit = 'year';
  }

  // Intl uses positive values for the future and negative values for the past.
  let value = diffSeconds < 0 ? count : -count;
  // In the long form, past days count local calendar days rather than 24-hour
  // blocks, so "yesterday" names the previous calendar day and two instants on
  // the same day always read the same. On a 25-hour day an instant from
  // earlier the same day can be over 24 hours old; it stays in hours. The
  // count never reaches the month tier's boundary.
  if (style === 'long' && unit === 'day' && value < 0) {
    const calendarDays = localCalendarDaysBetween(date, now);
    if (calendarDays < 1) {
      unit = 'hour';
      value = -Math.floor(absDiff / HOUR);
    } else {
      value = -Math.min(calendarDays, MONTH / DAY - 1);
    }
  }
  // Preserve the long form's existing "yesterday" idiom. The compact form is
  // deliberately numeric, so English remains "1d ago" rather than "yesterday".
  const numeric =
    style === 'long' && unit === 'day' && value === -1 ? 'auto' : 'always';
  return getFormatter(locale, style, numeric).format(value, unit);
}
