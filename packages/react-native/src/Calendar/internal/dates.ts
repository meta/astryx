// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Calendar/internal/dates.ts
 * @input ISO calendar dates (`YYYY-MM-DD`), ISO 8601 intervals (`start/end`), week-start days, min/max bounds
 * @output Pure Gregorian date math: parsing, arithmetic, month grids, ISO week numbers, bounds and range-span rules
 * @position The date engine of B15 (Calendar, DateInput, DateRangeInput, DateTimeInput). It uses the JS engine's
 *   `Date` in UTC only, so no time zone or daylight-saving shift can move a calendar day; there is no date library.
 *   "Today" is read from the device's local calendar date (`Date#getFullYear/getMonth/getDate`).
 */

/** A calendar date as `{year, month (1–12), day}`. */
export interface DateParts {
  readonly year: number;
  readonly month: number;
  readonly day: number;
}

export type WeekStart = 0 | 1 | 2 | 3 | 4 | 5 | 6;

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;

function pad(value: number, width = 2): string {
  return String(Math.trunc(Math.abs(value))).padStart(width, '0');
}

/** `2026-03-21` → parts, or null for a malformed or impossible date (`2026-02-30`). */
export function parseISODate(
  text: string | undefined | null,
): DateParts | null {
  if (!text) {
    return null;
  }
  const match = ISO_DATE.exec(text.trim());
  if (!match) {
    return null;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return isValidDate(year, month, day) ? {year, month, day} : null;
}

export function isValidDate(year: number, month: number, day: number): boolean {
  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    !Number.isInteger(day)
  ) {
    return false;
  }
  if (year < 1 || year > 9999 || month < 1 || month > 12 || day < 1) {
    return false;
  }
  return day <= daysInMonth(year, month);
}

export function toISODate(parts: DateParts): string {
  return `${pad(parts.year, 4)}-${pad(parts.month)}-${pad(parts.day)}`;
}

/** A UTC midnight Date for the parts (formatting passes `timeZone: 'UTC'`, so the day never shifts). */
export function toUTCDate(parts: DateParts): Date {
  const date = new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
  // Date.UTC maps years 0–99 to 1900–1999; set the full year explicitly.
  date.setUTCFullYear(parts.year);
  return date;
}

function fromUTCDate(date: Date): DateParts {
  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
  };
}

export function daysInMonth(year: number, month: number): number {
  if (month === 2) {
    return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0 ? 29 : 28;
  }
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

/** 0 = Sunday … 6 = Saturday. */
export function dayOfWeek(iso: string): number {
  const parts = parseISODate(iso);
  return parts ? toUTCDate(parts).getUTCDay() : 0;
}

export function addDays(iso: string, days: number): string {
  const parts = parseISODate(iso);
  if (!parts) {
    return iso;
  }
  return toISODate(
    fromUTCDate(new Date(toUTCDate(parts).getTime() + days * MS_PER_DAY)),
  );
}

/** Moves by whole months, keeping the day where the target month has it and clamping to its last day otherwise. */
export function addMonths(iso: string, months: number): string {
  const parts = parseISODate(iso);
  if (!parts) {
    return iso;
  }
  const index = parts.year * 12 + (parts.month - 1) + months;
  const year = Math.floor(index / 12);
  const month = (index % 12) + 1;
  return toISODate({
    year,
    month,
    day: Math.min(parts.day, daysInMonth(year, month)),
  });
}

export function startOfMonth(iso: string): string {
  const parts = parseISODate(iso);
  return parts ? toISODate({...parts, day: 1}) : iso;
}

/** ISO strings of the same length compare in calendar order. */
export function compareISO(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Days from `a` to `b` (b − a). */
export function daysBetween(a: string, b: string): number {
  const pa = parseISODate(a);
  const pb = parseISODate(b);
  if (!pa || !pb) {
    return 0;
  }
  return Math.round(
    (toUTCDate(pb).getTime() - toUTCDate(pa).getTime()) / MS_PER_DAY,
  );
}

export function isSameMonth(a: string, b: string): boolean {
  return a.slice(0, 7) === b.slice(0, 7);
}

/** The device's local calendar date. */
export function todayISO(now: Date = new Date()): string {
  return toISODate({
    year: now.getFullYear(),
    month: now.getMonth() + 1,
    day: now.getDate(),
  });
}

export function clampISO(
  iso: string,
  min: string | undefined,
  max: string | undefined,
): string {
  if (min && compareISO(iso, min) < 0) {
    return min;
  }
  if (max && compareISO(iso, max) > 0) {
    return max;
  }
  return iso;
}

/** ISO 8601 week number (weeks start Monday; week 1 holds the year's first Thursday). */
export function isoWeekNumber(iso: string): number {
  const parts = parseISODate(iso);
  if (!parts) {
    return 0;
  }
  const date = toUTCDate(parts);
  const isoWeekday = date.getUTCDay() || 7; // Monday 1 … Sunday 7
  // The Thursday of this week decides the ISO year; count weeks from that year's 1 January.
  const thursday = new Date(date.getTime() + (4 - isoWeekday) * MS_PER_DAY);
  const yearStart = toUTCDate({
    year: thursday.getUTCFullYear(),
    month: 1,
    day: 1,
  });
  return Math.ceil(
    ((thursday.getTime() - yearStart.getTime()) / MS_PER_DAY + 1) / 7,
  );
}

export interface GridDay {
  readonly iso: string;
  readonly day: number;
  /** Belongs to the month the grid shows. */
  readonly isInMonth: boolean;
}

export interface GridWeek {
  /** ISO week number of the row (the week its Thursday falls in). */
  readonly weekNumber: number;
  readonly days: ReadonlyArray<GridDay>;
}

/**
 * The weeks drawn for the month of `monthISO`: rows start on `weekStartsOn`; 6 rows unless `variableRows`, then only the
 * rows that hold a day of the month. Days of adjacent months stay in the grid (their cells draw blank when hidden).
 */
export function monthGrid(
  monthISO: string,
  weekStartsOn: WeekStart,
  variableRows: boolean,
): GridWeek[] {
  const first = startOfMonth(monthISO);
  const parts = parseISODate(first);
  if (!parts) {
    return [];
  }
  const lead = (dayOfWeek(first) - weekStartsOn + 7) % 7;
  const total = daysInMonth(parts.year, parts.month);
  const rows = variableRows ? Math.ceil((lead + total) / 7) : 6;
  const start = addDays(first, -lead);
  const weeks: GridWeek[] = [];
  for (let row = 0; row < rows; row += 1) {
    const days: GridDay[] = [];
    let thursday = start;
    for (let column = 0; column < 7; column += 1) {
      const iso = addDays(start, row * 7 + column);
      const p = parseISODate(iso);
      days.push({iso, day: p?.day ?? 0, isInMonth: isSameMonth(iso, first)});
      if (dayOfWeek(iso) === 4) {
        thursday = iso;
      }
    }
    weeks.push({weekNumber: isoWeekNumber(thursday), days});
  }
  return weeks;
}

/** The weekday numbers (0 = Sunday) in column order. */
export function weekdayOrder(weekStartsOn: WeekStart): number[] {
  return Array.from({length: 7}, (_, index) => (weekStartsOn + index) % 7);
}

// --- Ranges ---------------------------------------------------------------------------------------------------

export interface ISORange {
  readonly start: string;
  readonly end: string;
}

/** `start/end` (ISO 8601 interval of two calendar dates) → range; a single date → a one-day range; else null. */
export function parseInterval(
  text: string | undefined | null,
): ISORange | null {
  if (!text) {
    return null;
  }
  const [a, b, extra] = text.split('/');
  if (extra !== undefined) {
    return null;
  }
  const start = parseISODate(a);
  const end = b === undefined ? start : parseISODate(b);
  if (!start || !end) {
    return null;
  }
  const s = toISODate(start);
  const e = toISODate(end);
  return compareISO(s, e) <= 0 ? {start: s, end: e} : {start: e, end: s};
}

export function formatInterval(range: ISORange): string {
  return `${range.start}/${range.end}`;
}

/** Days a range spans with both endpoints counted (a one-day range is 1). */
export function rangeSpan(start: string, end: string): number {
  return Math.abs(daysBetween(start, end)) + 1;
}

export interface DayRules {
  readonly min?: string | undefined;
  readonly max?: string | undefined;
}

export function isOutOfBounds(iso: string, rules: DayRules): boolean {
  return (
    (rules.min !== undefined && compareISO(iso, rules.min) < 0) ||
    (rules.max !== undefined && compareISO(iso, rules.max) > 0)
  );
}

/**
 * Range mode with a start picked: a day closer than `minRangeSpan` (other than the start itself) or farther than
 * `maxRangeSpan` cannot end the range (core: "days beyond this distance are disabled"; both endpoints counted).
 */
export function violatesSpan(
  anchor: string,
  iso: string,
  minRangeSpan: number | undefined,
  maxRangeSpan: number | undefined,
): boolean {
  if (iso === anchor) {
    return false;
  }
  const span = rangeSpan(anchor, iso);
  if (minRangeSpan !== undefined && span < minRangeSpan) {
    return true;
  }
  if (maxRangeSpan !== undefined && span > maxRangeSpan) {
    return true;
  }
  return false;
}
