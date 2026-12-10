// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file calendarPicking.ts
 * @input PlainDate and calendar-system utilities, bounds, a disabled-day test
 * @output pickRangeDay (what a range pick does), rangePickMessage (what it
 *   announces), cancelsRangeStart (the Escape rule), resolveKeyTarget (the day
 *   a key moves focus to), firstEnabledDayOfMonth, and formatDateLabel
 * @position Calendar helpers shared by Calendar and the DateRangeInput sheet,
 *   so both pick, announce, cancel, and move by the same rules
 *
 * SYNC: When modified, update Calendar.tsx, DateRangeSheetFrame.tsx and
 * calendarPicking.test.ts.
 */

import type {KeyboardEvent} from 'react';
import type {DateRange, ISODateString} from '../utils/dateTypes';
import {registerEnglishFallback} from '../i18n/useComponentTranslator';
import type {TranslatorFn} from '../i18n/useTranslator';
import english from '../i18n/generated-english/Calendar/calendarPicking.generated';
import {
  type PlainDate,
  plainDateAddDays,
  plainDateDiffDays,
  plainDateFromISO,
  plainDateIsAfter,
  plainDateIsBefore,
  plainDateIsEqual,
  plainDateToISO,
  DATE_FORMAT_WITH_WEEKDAY,
} from '../utils/plainDate';
import {
  type CalendarMonth,
  type CalendarSystem,
  calendarMonthOf,
  calendarShiftMonths,
  calendarShiftYears,
  formatCalendarDate,
} from '../utils/calendarSystem';

registerEnglishFallback(english);

/** How a key moves the focused day: by days, or by calendar months or years. */
export type NavigationUnit = 'days' | 'months' | 'years';

/** What one pick in range mode does. */
export type RangePick =
  | {readonly kind: 'start'; readonly start: ISODateString}
  | {readonly kind: 'cleared'}
  | {readonly kind: 'complete'; readonly range: DateRange};

/**
 * The result of picking `date` while `start` is the in-progress start, or
 * `null` when no start is marked.
 *
 * The first pick marks a start. The second ends the range, in date order. A
 * second pick on the start itself ends a one-day range when the minimum span
 * allows one. A longer minimum leaves the start as the only enabled day near
 * it, so that pick clears the start instead, and the start can move.
 */
export function pickRangeDay(
  start: ISODateString | null,
  date: PlainDate,
  minRangeSpan: number | undefined,
): RangePick {
  const iso = plainDateToISO(date);
  if (start === null) {
    return {kind: 'start', start: iso};
  }
  const startDate = plainDateFromISO(start);
  if (plainDateIsEqual(date, startDate) && (minRangeSpan ?? 1) > 1) {
    return {kind: 'cleared'};
  }
  return plainDateIsBefore(date, startDate)
    ? {kind: 'complete', range: {start: iso, end: start}}
    : {kind: 'complete', range: {start, end: iso}};
}

/** The first day of `month` that `isDisabled` accepts, or `null`. */
export function firstEnabledDayOfMonth(
  month: CalendarMonth,
  isDisabled: (date: PlainDate) => boolean,
): PlainDate | null {
  for (let offset = 0; offset < month.length; offset += 1) {
    const date = plainDateAddDays(month.start, offset);
    if (!isDisabled(date)) {
      return date;
    }
  }
  return null;
}

export interface KeyTargetOptions {
  /** The focused day. */
  readonly from: PlainDate;
  /** -1 toward earlier days, 1 toward later days. */
  readonly delta: number;
  /** Days per step for a day move: 1 for a day, 7 for a week. */
  readonly offset?: number;
  readonly unit?: NavigationUnit;
  readonly calendar: CalendarSystem;
  readonly min: PlainDate | null;
  readonly max: PlainDate | null;
  readonly isDateDisabled: (date: PlainDate) => boolean;
}

/**
 * The day a key moves focus to, or `null` when the key changes nothing.
 *
 * A page or a year step keeps the day of the calendar month, clamped to the
 * target month. On a disabled day it takes that month's first enabled day. A
 * day step skips disabled days in its direction, at most a year away. A
 * target past `min` or `max` changes nothing, so a bound blocks only the
 * move past it, never the month change itself.
 */
export function resolveKeyTarget({
  from,
  delta,
  offset,
  unit = 'days',
  calendar,
  min,
  max,
  isDateDisabled,
}: KeyTargetOptions): PlainDate | null {
  const inRange = (date: PlainDate) =>
    !(min != null && plainDateIsBefore(date, min)) &&
    !(max != null && plainDateIsAfter(date, max));
  if (unit === 'months' || unit === 'years') {
    const candidate =
      unit === 'years'
        ? calendarShiftYears(calendar, from, delta)
        : calendarShiftMonths(calendar, from, delta);
    if (!inRange(candidate)) {
      return null;
    }
    if (!isDateDisabled(candidate)) {
      return candidate;
    }
    return firstEnabledDayOfMonth(
      calendarMonthOf(calendar, candidate),
      isDateDisabled,
    );
  }
  const step = delta * (offset ?? 7);
  let candidate = plainDateAddDays(from, step);
  while (Math.abs(plainDateDiffDays(from, candidate)) <= 366) {
    if (!inRange(candidate)) {
      return null;
    }
    if (!isDateDisabled(candidate)) {
      return candidate;
    }
    candidate = plainDateAddDays(candidate, step);
  }
  return null;
}

/** A day's full label, such as "Friday, Aban 8, 1405 AP", in the calendar. */
export function formatDateLabel(
  date: PlainDate,
  calendar: CalendarSystem,
  locale: string,
): string {
  return formatCalendarDate(calendar, date, DATE_FORMAT_WITH_WEEKDAY, locale);
}

/**
 * What a range pick says through the polite live region. Nothing else about
 * a pick is perceivable non-visually (WCAG 1.3.1): the grid does not move, so
 * the month-change announcement stays silent. A completed range is spoken in
 * date order, as it is emitted.
 */
export function rangePickMessage(
  pick: RangePick,
  date: PlainDate,
  t: TranslatorFn,
  calendar: CalendarSystem,
  locale: string,
): string {
  if (pick.kind === 'start') {
    return t('@astryx.calendar.rangeStartAnnounce', {
      date: formatDateLabel(date, calendar, locale),
    });
  }
  if (pick.kind === 'cleared') {
    return t('@astryx.calendar.rangeClearedAnnounce', {
      date: formatDateLabel(date, calendar, locale),
    });
  }
  return t('@astryx.calendar.rangeCompleteAnnounce', {
    start: formatDateLabel(
      plainDateFromISO(pick.range.start),
      calendar,
      locale,
    ),
    end: formatDateLabel(plainDateFromISO(pick.range.end), calendar, locale),
  });
}

/**
 * Whether a key press cancels the marked start: Escape while a start is
 * marked. It consumes the key, so the surface around the grid stays open.
 */
export function cancelsRangeStart(
  event: KeyboardEvent,
  start: ISODateString | null,
): boolean {
  if (start === null || event.key !== 'Escape') {
    return false;
  }
  event.preventDefault();
  event.stopPropagation();
  return true;
}
