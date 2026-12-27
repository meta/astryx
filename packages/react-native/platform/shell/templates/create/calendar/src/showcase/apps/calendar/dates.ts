// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The Calendar app's date math and formatting. Dates are local wall-clock ISO strings (`YYYY-MM-DD`) and times are
 * minutes after midnight; arithmetic goes through `Date.UTC`, so a daylight-saving change never shifts a day.
 *
 * Words and numerals come from the engine's `Intl.DateTimeFormat#format` for the library's locale, in UTC on those
 * wall-clock values. Hermes-safe on purpose: only `format` is called (Hermes on iOS has no `formatToParts`, which
 * crashed a date input on a device), every formatter is built and used inside try/catch, and each form has a plain
 * fallback. `Intl.Locale#weekInfo` is read only where it exists.
 */

export type ISODate = string;

const two = (value: number) => String(value).padStart(2, '0');

export function toISO(year: number, month: number, day: number): ISODate {
  const date = new Date(Date.UTC(year, month - 1, day));
  return `${date.getUTCFullYear()}-${two(date.getUTCMonth() + 1)}-${two(date.getUTCDate())}`;
}

export function parts(iso: ISODate): {
  year: number;
  month: number;
  day: number;
} {
  const [year = '1970', month = '1', day = '1'] = iso.split('-');
  return {year: Number(year), month: Number(month), day: Number(day)};
}

function utc(iso: ISODate, minutes = 0): Date {
  const {year, month, day} = parts(iso);
  return new Date(
    Date.UTC(year, month - 1, day, Math.floor(minutes / 60), minutes % 60),
  );
}

/** Today on this device's clock. */
export function todayISO(now: Date = new Date()): ISODate {
  return toISO(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

/** Minutes after midnight on this device's clock. */
export function nowMinutes(now: Date = new Date()): number {
  return now.getHours() * 60 + now.getMinutes();
}

export function addDays(iso: ISODate, days: number): ISODate {
  const {year, month, day} = parts(iso);
  return toISO(year, month, day + days);
}

export function addMonths(iso: ISODate, months: number): ISODate {
  const {year, month, day} = parts(iso);
  const target = new Date(Date.UTC(year, month - 1 + months, 1));
  const last = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0),
  ).getUTCDate();
  return toISO(
    target.getUTCFullYear(),
    target.getUTCMonth() + 1,
    Math.min(day, last),
  );
}

/** Whole days from `a` to `b` (b − a). */
export function daysBetween(a: ISODate, b: ISODate): number {
  return Math.round((utc(b).getTime() - utc(a).getTime()) / 86_400_000);
}

export const startOfMonth = (iso: ISODate): ISODate => `${iso.slice(0, 7)}-01`;
export const sameMonth = (a: ISODate, b: ISODate): boolean =>
  a.slice(0, 7) === b.slice(0, 7);
/** 0 = Sunday … 6 = Saturday. */
export const weekday = (iso: ISODate): number => utc(iso).getUTCDay();

/** The first day of the week holding `iso`, for a week that starts on `weekStart` (0 = Sunday). */
export function startOfWeek(iso: ISODate, weekStart: number): ISODate {
  return addDays(iso, -((weekday(iso) - weekStart + 7) % 7));
}

export function weekOf(iso: ISODate, weekStart: number): ISODate[] {
  const first = startOfWeek(iso, weekStart);
  return Array.from({length: 7}, (_, index) => addDays(first, index));
}

/** The locale's first day of the week (0 = Sunday) from `Intl.Locale#weekInfo` where the engine has it; else Sunday. */
export function localeWeekStart(locale: string): number {
  try {
    const LocaleCtor = (
      Intl as unknown as {
        Locale?: new (tag: string) => {
          weekInfo?: {firstDay?: number};
          getWeekInfo?: () => {firstDay?: number};
        };
      }
    ).Locale;
    if (typeof LocaleCtor !== 'function') {
      return 0;
    }
    const value = new LocaleCtor(locale);
    const firstDay = value.getWeekInfo?.().firstDay ?? value.weekInfo?.firstDay;
    return typeof firstDay === 'number' ? firstDay % 7 : 0;
  } catch {
    return 0;
  }
}

// --- Formatting (Intl `format` only) -----------------------------------------------------------------------------

const cache = new Map<string, Intl.DateTimeFormat | null>();

function formatter(
  locale: string,
  options: Intl.DateTimeFormatOptions,
): Intl.DateTimeFormat | null {
  const key = `${locale}|${JSON.stringify(options)}`;
  if (cache.has(key)) {
    return cache.get(key) ?? null;
  }
  let made: Intl.DateTimeFormat | null = null;
  for (const candidate of [locale, 'en-US']) {
    try {
      made = new Intl.DateTimeFormat(candidate, {timeZone: 'UTC', ...options});
      break;
    } catch {
      made = null;
    }
  }
  cache.set(key, made);
  return made;
}

function format(
  locale: string,
  options: Intl.DateTimeFormatOptions,
  date: Date,
  fallback: string,
): string {
  try {
    return formatter(locale, options)?.format(date) ?? fallback;
  } catch {
    return fallback;
  }
}

const MONTHS = [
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
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** "November 2026". */
export function monthTitle(iso: ISODate, locale: string): string {
  const {year, month} = parts(iso);
  return format(
    locale,
    {month: 'long', year: 'numeric'},
    utc(iso),
    `${MONTHS[month - 1]} ${year}`,
  );
}

/** "Friday, November 6, 2026" (a day's full name, spoken and in the detail page). */
export function longDate(iso: ISODate, locale: string): string {
  const {year, month, day} = parts(iso);
  return format(
    locale,
    {weekday: 'long', month: 'long', day: 'numeric', year: 'numeric'},
    utc(iso),
    `${DAYS[weekday(iso)]}, ${MONTHS[month - 1]} ${day}, ${year}`,
  );
}

/** "Fri, Nov 6" (agenda headers, the day view's title). */
export function shortDate(iso: ISODate, locale: string): string {
  const {month, day} = parts(iso);
  return format(
    locale,
    {weekday: 'short', month: 'short', day: 'numeric'},
    utc(iso),
    `${DAYS[weekday(iso)]}, ${MONTHS[month - 1]} ${day}`,
  );
}

/** "Fri" — a week column's head. */
export function weekdayShort(iso: ISODate, locale: string): string {
  return format(locale, {weekday: 'short'}, utc(iso), DAYS[weekday(iso)] ?? '');
}

/** "6" in the locale's digits. */
export function dayNumber(iso: ISODate, locale: string): string {
  return format(locale, {day: 'numeric'}, utc(iso), String(parts(iso).day));
}

/** "9:30 AM" / "09:30": the locale's own hour cycle. */
export function timeLabel(minutes: number, locale: string): string {
  const clamped = Math.max(0, Math.min(24 * 60 - 1, minutes));
  const fallback = `${Math.floor(clamped / 60)}:${two(clamped % 60)}`;
  return format(
    locale,
    {hour: 'numeric', minute: '2-digit'},
    utc('2000-01-01', clamped),
    fallback,
  );
}

/** "9 AM" / "09": an hour line's label. */
export function hourLabel(hour: number, locale: string): string {
  return format(
    locale,
    {hour: 'numeric'},
    utc('2000-01-01', (hour % 24) * 60),
    String(hour % 24),
  );
}

/**
 * "9:30" / "09:30": the time without its day period ("AM", "PM", or a prefix such as "午後"), as iOS Calendar's now
 * pill shows it. Takes the label's first hours-separator-minutes run; a label without one is returned whole.
 */
export function clockTime(minutes: number, locale: string): string {
  const label = timeLabel(minutes, locale);
  return CLOCK_RUN.exec(label)?.[0] ?? label;
}

/**
 * Whether an hour line reads "Noon" (STRINGS.noon) instead of "12 PM": hour 12 on a 12-hour clock, as iOS Calendar
 * labels it. English only, the language of the app's own words; other locales keep their own hour label.
 */
export function isNoonLine(hour: number, locale: string): boolean {
  if (hour % 24 !== 12 || !/^en(?:[-_]|$)/i.test(locale)) {
    return false;
  }
  return hourLabelParts(hourLabel(hour, locale)).some(part => !part.isNumeral);
}

/** Digits in the scripts the calendar formats with (Latin, Arabic-Indic, Extended Arabic-Indic, Devanagari). */
const NUMERAL_RUN = /([0-9\u0660-\u0669\u06f0-\u06f9\u0966-\u096f]+)/;
const NUMERAL_ONLY = /^[0-9\u0660-\u0669\u06f0-\u06f9\u0966-\u096f]+$/;
/** Hours, one or two separator characters (":", ".", " h "), then two-digit minutes, in those scripts. */
const CLOCK_RUN =
  /[0-9\u0660-\u0669\u06f0-\u06f9\u0966-\u096f]{1,2}[^0-9\u0660-\u0669\u06f0-\u06f9\u0966-\u096f]{1,3}[0-9\u0660-\u0669\u06f0-\u06f9\u0966-\u096f]{2}/;

/**
 * An hour label split into its numeral runs and the rest ("11 PM" → "11", " PM"; "23 Uhr" → "23", " Uhr"; "09" → "09"),
 * so the gutter can let the numeral grow more than the day period, as iOS Calendar does. Joined, the parts are the label.
 */
export function hourLabelParts(
  label: string,
): {text: string; isNumeral: boolean}[] {
  return label
    .split(NUMERAL_RUN)
    .filter(text => text.length > 0)
    .map(text => ({text, isNumeral: NUMERAL_ONLY.test(text)}));
}

/** `HH:MM` for the library's TimeInput, and back. */
export const toTimeValue = (minutes: number): string =>
  `${two(Math.floor(minutes / 60) % 24)}:${two(minutes % 60)}`;
export function fromTimeValue(value: string): number | null {
  const match = /^(\d{2}):(\d{2})/.exec(value);
  if (!match) {
    return null;
  }
  return Number(match[1]) * 60 + Number(match[2]);
}

/** "2026" (the month view's title: the grid names the month). */
export function yearLabel(iso: ISODate, locale: string): string {
  return format(locale, {year: 'numeric'}, utc(iso), String(parts(iso).year));
}

/** "F" / "Fri": the day strip's weekday initial (narrow where the engine has it). */
export function weekdayNarrow(iso: ISODate, locale: string): string {
  return format(
    locale,
    {weekday: 'narrow'},
    utc(iso),
    (DAYS[weekday(iso)] ?? '').slice(0, 1),
  );
}
