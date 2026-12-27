// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/DateTimeInput/internal/dateTime.ts
 * @input An ISO datetime string (`YYYY-MM-DDTHH:MM` or `YYYY-MM-DDTHH:MM:SS`)
 * @output Its date and time parts, or null when either part is not a valid ISO date/time
 * @position DateTimeInput splits its value, min and max with it; the parts feed its date and time segments.
 */
import {parseISODate} from '../../Calendar/internal/dates';
import {parseISOTime} from '../../Calendar/internal/intl';

export function splitDateTime(
  value: string | undefined,
): {date: string; time: string} | null {
  if (!value) {
    return null;
  }
  const [date, time, extra] = value.split('T');
  if (
    extra !== undefined ||
    !date ||
    !time ||
    parseISODate(date) === null ||
    parseISOTime(time) === null
  ) {
    return null;
  }
  return {date, time};
}
