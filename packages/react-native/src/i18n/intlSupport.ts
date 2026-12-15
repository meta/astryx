// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/i18n/intlSupport.ts
 * @input The running engine's `Intl` (Hermes on device, Node in Jest), a locale and typed text
 * @output Feature flags for each Intl member the library uses, a locale's number symbols without `formatToParts`, and
 *   typed numbers / dates with native digits, Arabic separators and bidi marks normalised to ASCII
 * @position One place for the library's Intl feature detection. Measured on the doc site's Release builds (Hermes):
 *   iOS and Android have NumberFormat, DateTimeFormat (with formatToParts), Collator, getCanonicalLocales and the
 *   toLocale* methods; neither has RelativeTimeFormat, PluralRules, ListFormat, Segmenter, DisplayNames, Locale,
 *   supportedValuesOf or formatRange/formatRangeToParts; iOS also lacks NumberFormat.prototype.formatToParts (calling it
 *   aborted the app: NumberInput's Return). Every caller checks the flag here and keeps a fallback, and
 *   `test/hermesIntl.ts` removes the same members in Jest so a missing guard fails a test.
 */

import {formatNumber} from './numbers';

function intl(): Record<string, unknown> {
  return ((globalThis as {Intl?: Record<string, unknown>}).Intl ??
    {}) as Record<string, unknown>;
}

function isFunction(value: unknown): boolean {
  return typeof value === 'function';
}

function protoHas(ctor: unknown, method: string): boolean {
  const proto = (ctor as {prototype?: Record<string, unknown>} | undefined)
    ?.prototype;
  return isFunction(proto?.[method]);
}

/**
 * What the engine has, read at call time (cheap; Jest's Hermes-shaped suite removes members between tests). Names
 * follow the member: `numberFormatToParts` is `Intl.NumberFormat.prototype.formatToParts`.
 */
export const intlSupport = {
  numberFormat: (): boolean => isFunction(intl().NumberFormat),
  dateTimeFormat: (): boolean => isFunction(intl().DateTimeFormat),
  numberFormatToParts: (): boolean =>
    protoHas(intl().NumberFormat, 'formatToParts'),
  dateTimeFormatToParts: (): boolean =>
    protoHas(intl().DateTimeFormat, 'formatToParts'),
  dateTimeFormatRange: (): boolean =>
    protoHas(intl().DateTimeFormat, 'formatRange'),
  relativeTimeFormat: (): boolean => isFunction(intl().RelativeTimeFormat),
  pluralRules: (): boolean => isFunction(intl().PluralRules),
  segmenter: (): boolean => isFunction(intl().Segmenter),
  locale: (): boolean => isFunction(intl().Locale),
};

/** `Intl[name]` as a constructor when the engine has it, else undefined. */
export function intlConstructor<T>(
  name: 'RelativeTimeFormat' | 'PluralRules' | 'Segmenter' | 'Locale',
): T | undefined {
  const value = intl()[name];
  return (isFunction(value) ? value : undefined) as T | undefined;
}

// --- Digits and marks ------------------------------------------------------------------------------------------------

/**
 * Zero of every Unicode decimal-digit block a locale's NumberFormat or a keyboard may produce (Nd blocks of ten
 * consecutive code points): Arabic-Indic, Extended Arabic-Indic (Persian, Urdu), NKo, Devanagari, Bengali, Gurmukhi,
 * Gujarati, Oriya, Tamil, Telugu, Kannada, Malayalam, Sinhala, Thai, Lao, Tibetan, Myanmar (and Shan), Khmer,
 * Mongolian, Limbu, New Tai Lue, Tai Tham, Balinese, Sundanese, Lepcha, Ol Chiki, Vai, Saurashtra, Kayah Li,
 * Javanese, Cham, Meetei Mayek and fullwidth digits.
 */
const DIGIT_ZEROS = [
  0x0660, 0x06f0, 0x07c0, 0x0966, 0x09e6, 0x0a66, 0x0ae6, 0x0b66, 0x0be6,
  0x0c66, 0x0ce6, 0x0d66, 0x0de6, 0x0e50, 0x0ed0, 0x0f20, 0x1040, 0x1090,
  0x17e0, 0x1810, 0x1946, 0x19d0, 0x1a80, 0x1a90, 0x1b50, 0x1bb0, 0x1c40,
  0x1c50, 0xa620, 0xa8d0, 0xa900, 0xa9d0, 0xa9f0, 0xaa50, 0xabf0, 0xff10,
];

function asciiDigit(code: number): string | null {
  for (const zero of DIGIT_ZEROS) {
    if (code >= zero && code <= zero + 9) {
      return String(code - zero);
    }
  }
  return null;
}

/** Native decimal digits (any block above) as ASCII 0–9; other characters unchanged. */
export function toAsciiDigits(text: string): string {
  let out = '';
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0;
    out += code < 0x80 ? ch : (asciiDigit(code) ?? ch);
  }
  return out;
}

/** Bidi controls a formatted or pasted number may carry (LRM, RLM, ALM, embeddings and isolates). */
const BIDI_MARKS = /[\u200e\u200f\u061c\u202a-\u202e\u2066-\u2069]/g;

export function stripBidiMarks(text: string): string {
  return text.replace(BIDI_MARKS, '');
}

// --- Number symbols --------------------------------------------------------------------------------------------------

export interface NumberSymbols {
  readonly group: string;
  readonly decimal: string;
  readonly minus: string;
}

const DEFAULT_SYMBOLS: NumberSymbols = {group: ',', decimal: '.', minus: '-'};
const symbolCache = new Map<string, NumberSymbols>();

/**
 * The locale's group, decimal and minus signs (bidi marks removed). formatToParts where the engine has it; otherwise
 * what is left of `format()`'s output once its digits are removed (Hermes iOS); the ASCII defaults if Intl throws.
 */
export function numberSymbols(locale: string): NumberSymbols {
  const key = `${locale}|${intlSupport.numberFormatToParts() ? 'parts' : 'format'}`;
  const cached = symbolCache.get(key);
  if (cached) {
    return cached;
  }
  let found = DEFAULT_SYMBOLS;
  try {
    const formatter = new Intl.NumberFormat(locale);
    if (intlSupport.numberFormatToParts()) {
      const parts = formatter.formatToParts(-11111.5);
      const find = (type: string, fallback: string) =>
        stripBidiMarks(parts.find(part => part.type === type)?.value ?? '') ||
        fallback;
      found = {
        group: find('group', ''),
        decimal: find('decimal', '.'),
        minus: find('minusSign', '-'),
      };
    } else {
      const strip = (text: string) =>
        stripBidiMarks(toAsciiDigits(text)).replace(/[0-9]/g, '');
      found = {
        group: strip(formatter.format(11111)),
        decimal: strip(formatter.format(1.5)) || '.',
        minus: strip(formatter.format(-1)) || '-',
      };
    }
  } catch {
    found = DEFAULT_SYMBOLS;
  }
  symbolCache.set(key, found);
  return found;
}

/**
 * Typed or pasted number text as ASCII (`-1234.5` form) for parsing under `locale`: native digits → ASCII, bidi marks
 * and spaces dropped, the locale's group removed and its decimal and minus mapped, and the Arabic decimal (U+066B) and
 * group (U+066C) separators and the minus variants (U+2212, U+FE63, U+FF0D) understood in any locale.
 */
export function normalizeNumberText(text: string, locale: string): string {
  const {group, decimal, minus} = numberSymbols(locale);
  let normalized = toAsciiDigits(stripBidiMarks(text)).replace(
    /[\s\u00a0\u202f]/g,
    '',
  );
  if (group && group !== decimal) {
    normalized = normalized.split(group).join('');
  }
  normalized = normalized.split('\u066c').join('');
  if (decimal !== '.') {
    normalized = normalized.split(decimal).join('.');
  }
  normalized = normalized.split('\u066b').join('.');
  if (minus !== '-') {
    normalized = normalized.split(minus).join('-');
  }
  return normalized.replace(/[\u2212\ufe63\uff0d]/g, '-');
}

// --- Relative time ---------------------------------------------------------------------------------------------------

/**
 * English relative words without `Intl.RelativeTimeFormat` (Hermes in React Native 0.88 has none): CLDR's English
 * `numeric: 'always'` patterns, long ("2 hours ago", "in 1 day") and narrow ("2h ago", "in 1d"), the same text an
 * engine with the API returns for `en`. Other locales keep the absolute fallback (no table for them).
 */
const ENGLISH_NARROW: Readonly<Record<Intl.RelativeTimeFormatUnit, string>> = {
  year: 'y',
  years: 'y',
  quarter: 'q',
  quarters: 'q',
  month: 'mo',
  months: 'mo',
  week: 'w',
  weeks: 'w',
  day: 'd',
  days: 'd',
  hour: 'h',
  hours: 'h',
  minute: 'm',
  minutes: 'm',
  second: 's',
  seconds: 's',
};

export function englishRelative(
  value: number,
  unit: Intl.RelativeTimeFormatUnit,
  style: 'long' | 'narrow',
): string {
  const count = Math.abs(value);
  const past = value < 0 || Object.is(value, -0);
  // Grouped as Intl writes it for en ("1,000 days ago").
  const digits = formatNumber('en-US', count);
  const words =
    style === 'narrow'
      ? `${digits}${ENGLISH_NARROW[unit]}`
      : `${digits} ${unit.replace(/s$/, '')}${count === 1 ? '' : 's'}`;
  return past ? `${words} ago` : `in ${words}`;
}

/** Whether a locale is English (the one relative-time table without Intl). */
export function isEnglishLocale(locale: string): boolean {
  return /^en(-|$)/i.test(locale);
}

/**
 * Relative words ("2 hours ago") for `locale`: Intl.RelativeTimeFormat where the engine has it; else CLDR's English
 * numeric patterns for an English locale (`short` reads as `long`); else null, and the caller shows an absolute date.
 * `numeric: 'auto'` words ("yesterday") need the Intl API.
 */
export function formatRelativeTime(
  locale: string | undefined,
  value: number,
  unit: Intl.RelativeTimeFormatUnit,
  options: {
    style?: 'long' | 'short' | 'narrow';
    numeric?: 'always' | 'auto';
  } = {},
): string | null {
  const style = options.style ?? 'long';
  const RTF =
    intlConstructor<typeof Intl.RelativeTimeFormat>('RelativeTimeFormat');
  if (RTF) {
    try {
      return new RTF(locale, {
        style,
        numeric: options.numeric ?? 'always',
      }).format(value, unit);
    } catch {
      // Fall through to the table.
    }
  }
  const tag =
    locale ??
    (intlSupport.dateTimeFormat()
      ? new Intl.DateTimeFormat().resolvedOptions().locale
      : 'en-US');
  return isEnglishLocale(tag)
    ? englishRelative(value, unit, style === 'narrow' ? 'narrow' : 'long')
    : null;
}
