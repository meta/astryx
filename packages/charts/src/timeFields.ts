// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file timeFields.ts
 * @input A set of date fields and a granularity; for x text, the chart's
 *   instants, the axis timezone and the provider locale and calendar
 * @output The `Intl.DateTimeFormat` options of time text, and the default x
 *   text of a time chart's tooltip heading, table row headers and summary
 * @position Package-internal; shared by the time-axis tick text and Chart
 *
 * The x text shows the year and every finer field down to the finest one any
 * of the chart's instants uses in the axis timezone, so every x reads the same
 * fields. It reads the civil wall clock with the time scale's own date
 * arithmetic and keeps the tick module off pages without an axis.
 */

import type {CalendarSystem, Locale} from '@astryxdesign/core/i18n';
import {dateTimeFormatFor} from '@astryxdesign/core/internal/calendar-system';
import {localTimeZoneName, type DateTimeFields} from './formatters';
import {
  civilFromDays,
  timeInstant,
  wallTime,
  type TimeZoneID,
} from './timeScale';
import type {ChartValueFormat} from './types';

export interface FieldSet {
  year: boolean;
  month: boolean;
  day: boolean;
  time: boolean;
  era: boolean;
  offset: boolean;
}

export function fieldsFor(
  fields: FieldSet,
  granularity: number,
  timeZone: string,
  calendar: CalendarSystem,
): DateTimeFields {
  // ISO 8601 dates use the locale's Gregorian date pattern, as Core does.
  // Week numbering does not affect labels.
  const options: DateTimeFields = {
    calendar: calendar === 'iso8601' ? 'gregory' : calendar,
    timeZone,
  };
  if (fields.year) {
    options.year = 'numeric';
  }
  if (fields.month) {
    options.month = 'short';
  }
  if (fields.day) {
    options.day = 'numeric';
  }
  if (fields.era) {
    options.era = 'short';
  }
  if (fields.time) {
    options.hour = 'numeric';
    options.minute = '2-digit';
    if (granularity >= 4) {
      options.second = '2-digit';
    }
    if (granularity === 5) {
      options.fractionalSecondDigits = 3;
    }
  }
  if (fields.offset) {
    options.timeZoneName = 'shortOffset';
  }
  return options;
}

const DAY_MS = 86_400_000;

/**
 * The finest field that a wall-clock time uses: 0 year, 1 month, 2 day,
 * 3 minute, 4 second, 5 millisecond.
 */
function granularityOf(wall: number): number {
  const time = ((wall % DAY_MS) + DAY_MS) % DAY_MS;
  if (time % 1000 !== 0) {
    return 5;
  }
  if (time % 60_000 !== 0) {
    return 4;
  }
  if (time !== 0) {
    return 3;
  }
  const {month, day} = civilFromDays(Math.floor(wall / DAY_MS));
  if (day !== 1) {
    return 2;
  }
  return month !== 1 ? 1 : 0;
}

/**
 * The default x text of a time chart: each instant as a date in `zone`, with
 * the year and every finer field down to the finest one any of `instants`
 * uses. Any other present value reads `String(value)`; an empty value defers
 * to the chart's default text.
 */
export function timeValueFormat(
  instants: readonly number[],
  zone: TimeZoneID,
  locale: Locale,
): ChartValueFormat {
  let granularity = 0;
  let beforeYearOne = false;
  const firstAtWall = new Map<number, number>();
  const repeatedWalls = new Set<number>();
  for (const instant of instants) {
    const wall = wallTime(instant, zone);
    granularity = Math.max(granularity, granularityOf(wall));
    beforeYearOne ||= civilFromDays(Math.floor(wall / DAY_MS)).year < 1;
    const first = firstAtWall.get(wall);
    if (first === undefined) {
      firstAtWall.set(wall, instant);
    } else if (first !== instant) {
      repeatedWalls.add(wall);
    }
  }
  // The local zone is named, so a cached formatter never outlives a change
  // of the runtime's timezone.
  const timeZone = zone === 'UTC' ? 'UTC' : localTimeZoneName(locale);
  return (value, valueLocale, calendar: CalendarSystem) => {
    if (value == null) {
      return undefined;
    }
    const instant = timeInstant(value);
    if (!Number.isFinite(instant)) {
      return String(value);
    }
    const gregorian = calendar === 'gregory';
    const fields: FieldSet = {
      year: true,
      month: !gregorian || granularity >= 1,
      day: !gregorian || granularity >= 2,
      time: granularity >= 3,
      era: gregorian && beforeYearOne,
      offset: repeatedWalls.has(wallTime(instant, zone)),
    };
    return dateTimeFormatFor(
      valueLocale,
      fieldsFor(fields, granularity, timeZone, calendar),
    ).format(instant);
  };
}
