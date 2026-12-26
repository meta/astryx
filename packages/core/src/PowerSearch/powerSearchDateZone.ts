// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file powerSearchDateZone.ts
 * @input A `date_absolute` or range part's `unixSeconds`, the operator's
 *   `isDateOnly`, and the PowerSearch `timezoneID`
 * @output The one zone every reading of such a value uses, and the
 *   conversions between an instant and the calendar day or wall-clock time
 *   shown in that zone
 * @position Shared by the token text, the accessible label, the value editors,
 *   and `applyFilters`, so a value reads as the same day everywhere
 */

import type {ISODateString} from '../utils/dateTypes';
import type {ISODateTimeString} from '../DateTimeInput/DateTimeInput';
import {
  getWallClock,
  plainDateAddDays,
  plainDateFromDate,
  plainDateFromInstant,
  plainDateFromISO,
  plainDateToDate,
  plainDateToInstant,
  plainDateToISO,
} from '../utils/plainDate';

/**
 * The zone a date value is read and written in. A calendar day is stored as
 * midnight in `timezoneID`. With no `timezoneID` the day is the UTC day, so
 * a value written before a zone was given keeps its day. A value with a time
 * of day shows in `timezoneID`, else in the viewer's zone. `undefined` names
 * the viewer's zone, because `Intl` and `Date` default to it.
 */
export function resolveDateZone(
  timezoneID: string | undefined,
  isDateOnly: boolean,
): string | undefined {
  // An empty string is no zone, as the formatter always read it.
  if (timezoneID) {
    return timezoneID;
  }
  return isDateOnly ? 'UTC' : undefined;
}

const pad = (n: number, width = 2) => String(n).padStart(width, '0');

export function unixSecondsToISODate(
  unixSeconds: number,
  zone: string | undefined,
): ISODateString {
  const instant = unixSeconds * 1000;

  return plainDateToISO(
    zone == null
      ? plainDateFromDate(new Date(instant))
      : plainDateFromInstant(instant, zone),
  );
}

export function isoDateToUnixSeconds(
  date: ISODateString,
  zone: string | undefined,
): number {
  const plain = plainDateFromISO(date);
  const instant =
    zone == null
      ? plainDateToDate(plain).getTime()
      : plainDateToInstant(plain, zone);
  return Math.floor(instant / 1000);
}

/** A span of Unix seconds that holds `start` and stops before `end`. */
export interface UnixSecondsSpan {
  readonly start: number;
  readonly end: number;
}

// `Date` ends at ±8.64e12 seconds. The margin leaves room to read the days
// around a value.
const DAY_LIMIT_SECONDS = 8.64e12 - 7 * 86400;

/**
 * The calendar day an instant falls on in a zone. The day ends where the next
 * one starts, so a daylight-saving day spans its own 23 or 25 hours. A value
 * past the range of `Date`, or NaN, names no day and spans only itself.
 */
export function unixSecondsToDaySpan(
  unixSeconds: number,
  zone: string | undefined,
): UnixSecondsSpan {
  if (!(Math.abs(unixSeconds) < DAY_LIMIT_SECONDS)) {
    return {start: unixSeconds, end: unixSeconds};
  }
  const day = unixSecondsToISODate(unixSeconds, zone);
  const nextDay = plainDateToISO(plainDateAddDays(plainDateFromISO(day), 1));
  return {
    start: isoDateToUnixSeconds(day, zone),
    end: isoDateToUnixSeconds(nextDay, zone),
  };
}

export function unixSecondsToISODateTime(
  unixSeconds: number,
  zone: string | undefined,
): ISODateTimeString {
  const w = getWallClock(new Date(unixSeconds * 1000), zone);
  return `${pad(w.year, 4)}-${pad(w.month)}-${pad(w.day)}T${pad(w.hour)}:${pad(w.minute)}` as ISODateTimeString;
}

export function isoDateTimeToUnixSeconds(
  value: ISODateTimeString,
  zone: string | undefined,
): number {
  const [datePart, timePart = '00:00'] = value.split('T');
  const [hour = 0, minute = 0] = timePart.split(':').map(Number);
  const plain = plainDateFromISO(datePart as ISODateString);
  let instant: number;
  if (zone == null) {
    const d = plainDateToDate(plain);
    d.setHours(hour, minute, 0, 0);
    instant = d.getTime();
  } else {
    instant = plainDateToInstant(plain, zone, hour, minute);
  }
  return Math.floor(instant / 1000);
}
