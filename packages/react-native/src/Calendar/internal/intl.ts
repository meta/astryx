// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Calendar/internal/intl.ts
 * @input A BCP 47 locale (`useStrings().locale`, set by InternationalizationProvider) — or the strings catalog where an
 *   English fallback may be needed (`IntlStrings`) — and ISO dates or times
 * @output Locale formatting and parsing for B15 from the JS engine's `Intl` only: month titles, weekday names, day
 *   names, display formats, ranges, relative words, the locale's hour cycle and day periods, typed-date and
 *   typed-time parsing. Every `Intl` feature is probed; a missing one falls back to a plain form (and B15's gaps say so).
 * @position Calendar's grid is Gregorian (core's ISO dates), so formatting asks for `calendar: 'gregory'` in UTC:
 *   a locale whose default calendar differs still labels the Gregorian grid it is drawn on.
 */
import {
  daysInMonth,
  isValidDate,
  parseISODate,
  toISODate,
  toUTCDate,
  todayISO,
  type DateParts,
} from './dates';
import {catalogList, type Strings} from '../../i18n/strings';
import {
  intlConstructor,
  intlSupport,
  stripBidiMarks,
  toAsciiDigits,
} from '../../i18n/intlSupport';
import {trustedDateParts} from '../../i18n/internal/dateParts';

type DTFOptions = Intl.DateTimeFormatOptions;

/** The catalog members these helpers fall back to when the engine's `Intl` lacks a form (src/i18n/strings.ts). */
export type IntlStrings = Pick<
  Strings,
  | 'locale'
  | 'today'
  | 'nextMonth'
  | 'previousMonth'
  | 'nextDay'
  | 'previousDay'
  | 'dayPeriodAM'
  | 'dayPeriodPM'
  | 'weekdaysShort'
  | 'weekdaysLong'
  | 'dateRangeSeparator'
>;

const formatterCache = new Map<string, Intl.DateTimeFormat | null>();

/** A cached UTC, Gregorian `Intl.DateTimeFormat`, or null when the engine has none for these options. */
export function dateFormatter(
  locale: string,
  options: DTFOptions,
): Intl.DateTimeFormat | null {
  const key = `${locale}|${JSON.stringify(options)}`;
  if (formatterCache.has(key)) {
    return formatterCache.get(key) ?? null;
  }
  let formatter: Intl.DateTimeFormat | null = null;
  for (const candidate of [locale, 'en-US']) {
    try {
      formatter = new Intl.DateTimeFormat(candidate, {
        calendar: 'gregory',
        timeZone: 'UTC',
        ...options,
      });
      break;
    } catch {
      formatter = null;
    }
  }
  formatterCache.set(key, formatter);
  return formatter;
}

function format(
  locale: string,
  options: DTFOptions,
  date: Date,
): string | null {
  try {
    return dateFormatter(locale, options)?.format(date) ?? null;
  } catch {
    return null;
  }
}

/** Memoises a string-keyed pure formatter (keys are locale + ISO strings, a bounded set per screen). */
function memo<T>(fn: (key: string) => T): (key: string) => T {
  const cache = new Map<string, T>();
  return key => {
    if (cache.has(key)) {
      return cache.get(key) as T;
    }
    const value = fn(key);
    if (cache.size > 2000) {
      cache.clear();
    }
    cache.set(key, value);
    return value;
  };
}

/** "March 2026". Fallback: `2026-03`. */
export function formatMonthTitle(iso: string, locale: string): string {
  const parts = parseISODate(iso);
  if (!parts) {
    return iso;
  }
  return (
    format(locale, {month: 'long', year: 'numeric'}, toUTCDate(parts)) ??
    iso.slice(0, 7)
  );
}

const weekdayCache = memo(key => {
  const [locale = 'en-US', style = 'short', fallback = ''] =
    key.split('\u0000');
  return computeWeekdayNames(
    locale,
    style as 'short' | 'long' | 'narrow',
    catalogList(fallback),
  );
});

/**
 * Weekday names indexed 0 = Sunday … 6 = Saturday; the catalog's names where `Intl` has none ('narrow': the first
 * character of each short name after the prefix all seven share, so "周日|周一|…" gives 日 一 …, not 周 seven times).
 */
export function weekdayNames(
  strings: IntlStrings,
  style: 'short' | 'long' | 'narrow',
): string[] {
  const fallback =
    style === 'short'
      ? strings.weekdaysShort
      : style === 'long'
        ? strings.weekdaysLong
        : narrowFromShort(catalogList(strings.weekdaysShort)).join('|');
  return weekdayCache(`${strings.locale}\u0000${style}\u0000${fallback}`);
}

/** Each short name's first character after the prefix every name shares (the whole name stays when it is that prefix). */
export function narrowFromShort(names: readonly string[]): string[] {
  const chars = names.map(name => Array.from(name));
  let shared = 0;
  while (
    chars.length > 0 &&
    chars.every(
      name => name.length > shared + 1 && name[shared] === chars[0]![shared],
    )
  ) {
    shared += 1;
  }
  return chars.map(name => name[shared] ?? name[0] ?? '');
}

function computeWeekdayNames(
  locale: string,
  style: 'short' | 'long' | 'narrow',
  fallback: readonly string[],
): string[] {
  const names: string[] = [];
  for (let day = 0; day < 7; day += 1) {
    // 1 January 2023 was a Sunday.
    const name = format(
      locale,
      {weekday: style},
      toUTCDate({year: 2023, month: 1, day: 1 + day}),
    );
    names.push(name ?? fallback[day] ?? '');
  }
  return names;
}

const dayNumberCache = memo(key => {
  const [locale = 'en-US', day = '1'] = key.split('|');
  return (
    format(
      locale,
      {day: 'numeric'},
      toUTCDate({year: 2023, month: 1, day: Number(day)}),
    ) ?? day
  );
});

/** The day-of-month numeral in the locale's digits. */
export function formatDayNumber(parts: DateParts, locale: string): string {
  return dayNumberCache(`${locale}|${parts.day}`);
}

const dayLabelCache = memo(key => {
  const [locale = 'en-US', iso = ''] = key.split('|');
  const parts = parseISODate(iso);
  if (!parts) {
    return iso;
  }
  return (
    format(
      locale,
      {weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'},
      toUTCDate(parts),
    ) ?? iso
  );
});

/** "Saturday, March 21, 2026": a day button's spoken name. */
export function formatDayLabel(iso: string, locale: string): string {
  return dayLabelCache(`${locale}|${iso}`);
}

export type DateDisplayFormat =
  'date' | 'date_long' | 'date_weekday' | 'system_date';

/** Core's named formats (Timestamp vocabulary): 'Mar 21, 2026', 'March 21, 2026', 'Wed, Mar 21, 2026', '2026-03-21'. */
export const DISPLAY_FORMATS: Readonly<
  Record<Exclude<DateDisplayFormat, 'system_date'>, DTFOptions>
> = {
  date: {month: 'short', day: 'numeric', year: 'numeric'},
  date_long: {month: 'long', day: 'numeric', year: 'numeric'},
  date_weekday: {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  },
};

export function formatDate(
  iso: string,
  locale: string,
  displayFormat: DateDisplayFormat,
): string {
  const parts = parseISODate(iso);
  if (!parts) {
    return '';
  }
  if (displayFormat === 'system_date') {
    return toISODate(parts);
  }
  return (
    format(locale, DISPLAY_FORMATS[displayFormat], toUTCDate(parts)) ??
    toISODate(parts)
  );
}

/** `Intl.DateTimeFormat#formatRange` where the engine has it; else the two dates joined by the catalog's separator. */
export function formatDateRange(
  start: string,
  end: string,
  strings: IntlStrings,
  displayFormat: DateDisplayFormat,
): string {
  const {locale} = strings;
  const a = parseISODate(start);
  const b = parseISODate(end);
  if (!a || !b) {
    return '';
  }
  if (displayFormat !== 'system_date') {
    const formatter = dateFormatter(locale, DISPLAY_FORMATS[displayFormat]) as
      | (Intl.DateTimeFormat & {formatRange?: (x: Date, y: Date) => string})
      | null;
    if (
      formatter &&
      intlSupport.dateTimeFormatRange() &&
      typeof formatter.formatRange === 'function'
    ) {
      try {
        return formatter.formatRange(toUTCDate(a), toUTCDate(b));
      } catch {
        // Fall through to the joined form.
      }
    }
  }
  return `${formatDate(start, locale, displayFormat)}${strings.dateRangeSeparator}${formatDate(end, locale, displayFormat)}`;
}

/** Whether the engine has `Intl.DateTimeFormat#formatRange` (B15 gap when it does not). */
export function hasFormatRange(): boolean {
  return intlSupport.dateTimeFormatRange();
}

// --- Relative words ---------------------------------------------------------------------------------------------

type RelativeUnit = 'day' | 'month';
interface RelativeFormat {
  format(value: number, unit: RelativeUnit): string;
}

function relativeFormatter(locale: string): RelativeFormat | null {
  const RTF =
    intlConstructor<
      new (locale: string, options: {numeric: 'auto'}) => RelativeFormat
    >('RelativeTimeFormat');
  if (!RTF) {
    return null;
  }
  try {
    return new RTF(locale, {numeric: 'auto'});
  } catch {
    return null;
  }
}

type RelativeWords = {
  today: string;
  nextMonth: string;
  previousMonth: string;
  nextDay: string;
  previousDay: string;
};
const RELATIVE_KEYS = [
  'today',
  'nextMonth',
  'previousMonth',
  'nextDay',
  'previousDay',
] as const;
const relativeCache = memo(key => {
  const [locale = 'en-US', ...fallback] = key.split('\u0000');
  return computeRelativeWords(
    locale,
    Object.fromEntries(
      RELATIVE_KEYS.map((name, index) => [name, fallback[index] ?? '']),
    ) as RelativeWords,
  );
});

/**
 * "today", "next month", "last month", "tomorrow", "yesterday" from `Intl.RelativeTimeFormat` (numeric: auto); the
 * catalog's words where the engine has none.
 */
export function relativeWords(strings: IntlStrings): RelativeWords {
  return relativeCache(
    [strings.locale, ...RELATIVE_KEYS.map(name => strings[name])].join(
      '\u0000',
    ),
  );
}

function computeRelativeWords(
  locale: string,
  fallback: RelativeWords,
): RelativeWords {
  const rtf = relativeFormatter(locale);
  const word = (value: number, unit: RelativeUnit, otherwise: string) => {
    try {
      return rtf?.format(value, unit) ?? otherwise;
    } catch {
      return otherwise;
    }
  };
  return {
    today: word(0, 'day', fallback.today),
    nextMonth: word(1, 'month', fallback.nextMonth),
    previousMonth: word(-1, 'month', fallback.previousMonth),
    nextDay: word(1, 'day', fallback.nextDay),
    previousDay: word(-1, 'day', fallback.previousDay),
  };
}

// --- Typed dates ------------------------------------------------------------------------------------------------

/** Native decimal digits (Arabic-Indic, Persian, Devanagari, Bengali, Thai … ; i18n/intlSupport.ts) as ASCII, bidi marks dropped. */
export function asciiDigits(text: string): string {
  return toAsciiDigits(stripBidiMarks(text));
}

type Field = 'y' | 'm' | 'd';

/** The locale's numeric field order, read from how it writes 22 November 2033; `m d y` when that cannot be read. */
export function numericDateOrder(locale: string): Field[] {
  const text = format(
    locale,
    {year: 'numeric', month: '2-digit', day: '2-digit'},
    toUTCDate({year: 2033, month: 11, day: 22}),
  );
  if (text) {
    const latin = asciiDigits(text);
    const at = {
      y: latin.indexOf('2033'),
      m: latin.indexOf('11'),
      d: latin.indexOf('22'),
    };
    if (at.y >= 0 && at.m >= 0 && at.d >= 0) {
      return (['y', 'm', 'd'] as Field[]).sort((p, q) => at[p] - at[q]);
    }
  }
  return ['m', 'd', 'y'];
}

function monthNameTable(
  locale: string,
): Array<{month: number; names: string[]}> {
  const table: Array<{month: number; names: string[]}> = [];
  for (let month = 1; month <= 12; month += 1) {
    const date = toUTCDate({year: 2023, month, day: 1});
    const names = [
      format(locale, {month: 'long'}, date),
      format(locale, {month: 'short'}, date),
      format('en-US', {month: 'long'}, date),
      format('en-US', {month: 'short'}, date),
    ]
      .filter((name): name is string => Boolean(name))
      .map(name => name.toLocaleLowerCase().replace(/\.$/, ''));
    table.push({month, names});
  }
  return table;
}

function fullYear(token: string): number {
  const value = Number(token);
  return token.length <= 2 ? 2000 + value : value;
}

/**
 * Reads a typed date: ISO `2026-03-21`; numbers in the locale's order with any separator (`3/21/2026`, `21.03.2026`);
 * a month name in the locale or English with a day and a year (`March 21, 2026`, `21 mars 2026`). A missing year is the
 * current one. Returns an ISO date or null.
 */
export function parseDateText(
  raw: string,
  locale: string,
  today: string = todayISO(),
): string | null {
  const text = asciiDigits(raw).trim();
  if (!text) {
    return null;
  }
  const iso = parseISODate(text);
  if (iso) {
    return toISODate(iso);
  }
  const tokens = text
    .toLocaleLowerCase()
    .split(/[\s,./\-–]+/)
    .map(token =>
      token.replace(/^[^0-9a-z\u00c0-\uffff]+|[^0-9a-z\u00c0-\uffff]+$/g, ''),
    )
    .filter(token => token.length > 0);
  const numbers = tokens.filter(token => /^\d+$/.test(token));
  const words = tokens.filter(token => !/^\d+$/.test(token));
  const currentYear = Number(today.slice(0, 4));
  let year: number | undefined;
  let month: number | undefined;
  let day: number | undefined;

  if (words.length > 0) {
    const table = monthNameTable(locale);
    for (const word of words) {
      const hit = table.find(entry =>
        entry.names.some(
          name => name === word || (word.length >= 3 && name.startsWith(word)),
        ),
      );
      if (hit) {
        month = hit.month;
        break;
      }
    }
    if (month === undefined) {
      return null;
    }
    const yearToken =
      numbers.find(token => token.length === 4) ??
      (numbers.length === 2
        ? numbers.find(token => Number(token) > 31)
        : undefined);
    const rest = numbers.filter(token => token !== yearToken);
    if (rest.length !== 1) {
      return null;
    }
    day = Number(rest[0]);
    year =
      yearToken !== undefined
        ? fullYear(yearToken)
        : numbers.length === 1
          ? currentYear
          : undefined;
  } else if (numbers.length === 1 && /^\d{8}$/.test(numbers[0] ?? '')) {
    const digits = numbers[0] ?? '';
    return parseDateText(
      `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6, 8)}`,
      locale,
      today,
    );
  } else if (numbers.length === 3 || numbers.length === 2) {
    const order =
      numbers[0]?.length === 4
        ? (['y', 'm', 'd'] as Field[])
        : numericDateOrder(locale);
    const fields =
      numbers.length === 3 ? order : order.filter(field => field !== 'y');
    const value: Partial<Record<Field, string>> = {};
    fields.forEach((field, index) => {
      const token = numbers[index];
      if (token !== undefined) {
        value[field] = token;
      }
    });
    month = Number(value.m);
    day = Number(value.d);
    year = value.y !== undefined ? fullYear(value.y) : currentYear;
  } else {
    return null;
  }
  if (
    year === undefined ||
    month === undefined ||
    day === undefined ||
    !isValidDate(year, month, day)
  ) {
    return null;
  }
  return toISODate({year, month, day: Math.min(day, daysInMonth(year, month))});
}

// --- Times ------------------------------------------------------------------------------------------------------

export interface TimeParts {
  readonly hour: number;
  readonly minute: number;
  readonly second: number;
}

const ISO_TIME = /^(\d{2}):(\d{2})(?::(\d{2}))?$/;

/** `14:30` / `14:30:05` → parts, or null. */
export function parseISOTime(
  text: string | undefined | null,
): TimeParts | null {
  if (!text) {
    return null;
  }
  const match = ISO_TIME.exec(text.trim());
  if (!match) {
    return null;
  }
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  const second = match[3] !== undefined ? Number(match[3]) : 0;
  return hour < 24 && minute < 60 && second < 60
    ? {hour, minute, second}
    : null;
}

export function toISOTime(parts: TimeParts, hasSeconds: boolean): string {
  const two = (value: number) => String(value).padStart(2, '0');
  return hasSeconds
    ? `${two(parts.hour)}:${two(parts.minute)}:${two(parts.second)}`
    : `${two(parts.hour)}:${two(parts.minute)}`;
}

export function timeToSeconds(parts: TimeParts): number {
  return parts.hour * 3600 + parts.minute * 60 + parts.second;
}

export function secondsToTime(total: number): TimeParts {
  const day = 86_400;
  const value = ((Math.trunc(total) % day) + day) % day;
  return {
    hour: Math.floor(value / 3600),
    minute: Math.floor((value % 3600) / 60),
    second: value % 60,
  };
}

/** Whether the locale reads 12-hour time: a `-u-hc-` tag, else the resolved hour cycle, else how it writes 13:00. */
export function localeUses12Hour(locale: string): boolean {
  const tagged = /-u-(?:[a-z0-9]+-)*?hc-(h11|h12|h23|h24)(?:-|$)/i
    .exec(locale)?.[1]
    ?.toLowerCase();
  if (tagged) {
    return tagged === 'h11' || tagged === 'h12';
  }
  try {
    const options = dateFormatter(locale, {
      hour: 'numeric',
    })?.resolvedOptions() as
      (Intl.ResolvedDateTimeFormatOptions & {hourCycle?: string}) | undefined;
    if (options?.hourCycle) {
      return options.hourCycle === 'h11' || options.hourCycle === 'h12';
    }
    if (typeof options?.hour12 === 'boolean') {
      return options.hour12;
    }
  } catch {
    // Fall through.
  }
  const text = format(
    locale,
    {hour: 'numeric'},
    new Date(Date.UTC(2000, 0, 1, 13)),
  );
  return text !== null && !asciiDigits(text).includes('13');
}

/** The locale's AM/PM words, from formatToParts (or the difference between 01:00 and 13:00); the catalog's as fallback. */
export function dayPeriods(strings: IntlStrings): [string, string] {
  const {locale, dayPeriodAM, dayPeriodPM} = strings;
  const words: string[] = [];
  for (const hour of [1, 13]) {
    const date = new Date(Date.UTC(2000, 0, 1, hour));
    let word: string | undefined;
    try {
      const formatter = dateFormatter(locale, {
        hour: 'numeric',
        hourCycle: 'h12',
      });
      // Parts only when they pass the checks (Hermes on iOS mislabels part types).
      if (formatter) {
        word = trustedDateParts(formatter, date, ['dayPeriod'])?.dayPeriod;
      }
      if (word === undefined && formatter) {
        const resolved =
          formatter.resolvedOptions() as Intl.ResolvedDateTimeFormatOptions & {
            hourCycle?: string;
          };
        if (resolved.hourCycle === 'h12' || resolved.hourCycle === 'h11') {
          word =
            asciiDigits(formatter.format(date)).replace(/[\d\s:.]/g, '') ||
            undefined;
        }
      }
    } catch {
      word = undefined;
    }
    words.push(word ?? (hour === 1 ? dayPeriodAM : dayPeriodPM));
  }
  return [words[0] ?? dayPeriodAM, words[1] ?? dayPeriodPM];
}

/** "2:30 PM" / "14:30" (+ seconds). `Intl` when it honours the hour cycle asked for; else a plain `h:mm period` form. */
export function formatTime(
  parts: TimeParts,
  strings: IntlStrings,
  twelveHour: boolean,
  hasSeconds: boolean,
): string {
  const {locale} = strings;
  const date = new Date(
    Date.UTC(2000, 0, 1, parts.hour, parts.minute, parts.second),
  );
  const options: DTFOptions = {
    hour: twelveHour ? 'numeric' : '2-digit',
    minute: '2-digit',
    ...(hasSeconds ? {second: '2-digit'} : null),
    hourCycle: twelveHour ? 'h12' : 'h23',
  };
  const formatter = dateFormatter(locale, options);
  try {
    const resolved = formatter?.resolvedOptions() as
      (Intl.ResolvedDateTimeFormatOptions & {hourCycle?: string}) | undefined;
    const honoured =
      resolved?.hourCycle !== undefined &&
      (resolved.hourCycle === 'h12' || resolved.hourCycle === 'h11') ===
        twelveHour;
    if (formatter && honoured) {
      return formatter.format(date);
    }
  } catch {
    // Fall through to the plain form.
  }
  const two = (value: number) => String(value).padStart(2, '0');
  const seconds = hasSeconds ? `:${two(parts.second)}` : '';
  if (!twelveHour) {
    return `${two(parts.hour)}:${two(parts.minute)}${seconds}`;
  }
  const [am, pm] = dayPeriods(strings);
  const hour = parts.hour % 12 === 0 ? 12 : parts.hour % 12;
  return `${hour}:${two(parts.minute)}${seconds} ${parts.hour < 12 ? am : pm}`;
}

/**
 * Reads a typed time: `14:30`, `2:30 pm`, `2:30p`, `2 PM`, `1430`, `오후 2:30`, with seconds when given. A day period is
 * the locale's word or a latin `a`/`p`; a 12-hour value needs one (or it reads as 24-hour). Returns parts or null.
 */
export function parseTimeText(
  raw: string,
  strings: IntlStrings,
): TimeParts | null {
  const text = asciiDigits(raw).toLocaleLowerCase().trim();
  if (!text) {
    return null;
  }
  const [am, pm] = dayPeriods(strings).map(word =>
    word.toLocaleLowerCase().replace(/\./g, ''),
  );
  const letters = text.replace(/[\d\s:.]/g, '').replace(/\./g, '');
  let period: 'am' | 'pm' | null = null;
  if (letters) {
    if (letters === am || letters === 'am' || letters === 'a') {
      period = 'am';
    } else if (letters === pm || letters === 'pm' || letters === 'p') {
      period = 'pm';
    } else {
      return null;
    }
  }
  const numbers = text.match(/\d+/g) ?? [];
  let hour: number;
  let minute = 0;
  let second = 0;
  if (numbers.length === 1) {
    const digits = numbers[0] ?? '';
    if (digits.length <= 2) {
      hour = Number(digits);
    } else if (digits.length <= 4) {
      hour = Number(digits.slice(0, digits.length - 2));
      minute = Number(digits.slice(-2));
    } else if (digits.length <= 6) {
      hour = Number(digits.slice(0, digits.length - 4));
      minute = Number(digits.slice(-4, -2));
      second = Number(digits.slice(-2));
    } else {
      return null;
    }
  } else if (numbers.length === 2 || numbers.length === 3) {
    hour = Number(numbers[0]);
    minute = Number(numbers[1]);
    second = numbers[2] !== undefined ? Number(numbers[2]) : 0;
  } else {
    return null;
  }
  if (period !== null) {
    if (hour < 1 || hour > 12) {
      return null;
    }
    hour = (hour % 12) + (period === 'pm' ? 12 : 0);
  }
  if (hour > 23 || minute > 59 || second > 59) {
    return null;
  }
  return {hour, minute, second};
}
