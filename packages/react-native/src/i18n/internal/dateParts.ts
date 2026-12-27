// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/i18n/internal/dateParts.ts
 * @input An Intl.DateTimeFormat (or anything with its `format` / `formatToParts`), an instant and the part types wanted
 * @output Those parts' values, or null when the engine has no formatToParts or its parts cannot be trusted
 * @position Private to the library (not in the `./i18n` barrel). Hermes on iOS (Apple's Intl, on device and on macOS)
 *   mislabels part types in some patterns (a year typed
 *   `month`, a day and an hour typed `literal`, a minute typed `hour`), while the parts still spell `format()`'s text.
 *   Callers read `format()` when this returns null; a caller whose pattern is fixed also compares the values with that
 *   text's numbers (Timestamp's `partsIn`), which catches a swap the checks here cannot see.
 */
import {intlSupport, stripBidiMarks, toAsciiDigits} from '../intlSupport';

/** The part types a date or time pattern may need as numbers (digits in any script). */
export const NUMERIC_DATE_PARTS = [
  'year',
  'month',
  'day',
  'hour',
  'minute',
  'second',
] as const;

/** What `trustedDateParts` reads: a formatter with `format`, and `formatToParts` where the engine has it. */
export interface DatePartsFormatter {
  format(date?: Date | number): string;
  formatToParts?: (date?: Date | number) => Intl.DateTimeFormatPart[];
}

/** A letter in any script (a day period's word: PM, م, 午後); Hermes compiles Unicode property escapes (Avatar's initials use them). */
const HAS_WORD = /\p{L}/u;

/**
 * `formatter.formatToParts(date)` as a type → value record for the `wanted` types, or null. The parts are used only when
 * every wanted type appears exactly once, a `numeric` type holds only digits (any script), a `dayPeriod` holds a word
 * and no digit, and the values put together are `format(date)`'s text.
 */
export function trustedDateParts<T extends Intl.DateTimeFormatPartTypes>(
  formatter: DatePartsFormatter,
  date: Date | number,
  wanted: readonly T[],
  numeric: readonly T[] = [],
): Record<T, string> | null {
  if (
    !intlSupport.dateTimeFormatToParts() ||
    typeof formatter.formatToParts !== 'function'
  ) {
    return null;
  }
  let parts: Intl.DateTimeFormatPart[];
  try {
    parts = formatter.formatToParts(date);
    if (parts.map(part => part.value).join('') !== formatter.format(date)) {
      return null;
    }
  } catch {
    return null;
  }
  const out = {} as Record<T, string>;
  for (const type of wanted) {
    const found = parts.filter(part => part.type === type);
    if (found.length !== 1) {
      return null;
    }
    const value = found[0]!.value;
    const text = toAsciiDigits(stripBidiMarks(value)).trim();
    if (numeric.includes(type) && !/^\d+$/.test(text)) {
      return null;
    }
    if (
      type === 'dayPeriod' &&
      (text === '' || /\d/.test(text) || !HAS_WORD.test(text))
    ) {
      return null;
    }
    out[type] = value;
  }
  return out;
}
