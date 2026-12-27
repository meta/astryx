// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Timer/internal/format.ts
 * @input Elapsed milliseconds, a core Timer format and the locale (useStrings().locale)
 * @output The elapsed words and how long until they next change
 * @position Private to Timer. `elapsed`: compact units through `Intl.NumberFormat` (`unit`, narrow), seconds dropped
 *   from one hour; `clock`: m:ss or h:mm:ss with locale digits. `Intl` only (rn-library.md section 3.6).
 */
import type {TimerCoreProps} from '../Timer.contract';
import {numberFormatter} from '../../i18n/numbers';

export type TimerFormat = NonNullable<TimerCoreProps['format']>;

const NARROW_UNIT = {hour: 'h', minute: 'm', second: 's'} as const;

function unit(
  locale: string,
  name: 'hour' | 'minute' | 'second',
  value: number,
): string {
  // NumberFormat's `unit` style is newer than the rest of NumberFormat; an engine that refuses it gets the short form.
  try {
    return numberFormatter(locale, {
      style: 'unit',
      unit: name,
      unitDisplay: 'narrow',
    }).format(value);
  } catch {
    return `${value}${NARROW_UNIT[name]}`;
  }
}

export function formatElapsed(
  ms: number,
  format: TimerFormat,
  locale: string,
): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  if (format === 'clock') {
    // Clock fields, not counts: digits without group separators (h:mm:ss reads as one time).
    const two = numberFormatter(locale, {
      minimumIntegerDigits: 2,
      useGrouping: false,
    });
    const one = numberFormatter(locale, {useGrouping: false});
    return hours > 0
      ? `${one.format(hours)}:${two.format(minutes)}:${two.format(seconds)}`
      : `${one.format(minutes)}:${two.format(seconds)}`;
  }
  if (hours > 0) {
    return minutes > 0
      ? `${unit(locale, 'hour', hours)} ${unit(locale, 'minute', minutes)}`
      : unit(locale, 'hour', hours);
  }
  if (minutes > 0) {
    return seconds > 0
      ? `${unit(locale, 'minute', minutes)} ${unit(locale, 'second', seconds)}`
      : unit(locale, 'minute', minutes);
  }
  return unit(locale, 'second', seconds);
}

/** Milliseconds until the words change: the next second, or the next minute for `elapsed` past one hour. */
export function msUntilChange(ms: number, format: TimerFormat): number {
  const elapsed = Math.max(0, ms);
  const step = format === 'elapsed' && elapsed >= 3_600_000 ? 60_000 : 1000;
  return step - (elapsed % step);
}
