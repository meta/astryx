// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/datePicker/values.ts
 * @input ISO wall-clock strings in a picker mode's shape, bounds, a minute step
 * @output The starting value of a picker opened with no value (now, local, rounded to the step, inside the bounds), and
 *   bound checks on ISO strings
 * @position Read by the iOS sheet (its draft) and the Android dialogs (the time bounds MaterialTimePicker cannot take).
 *   Local wall-clock arithmetic only (Date's local getters); nothing goes through UTC.
 */
import type {NativePickerMode} from './types';

const pad = (value: number) => String(value).padStart(2, '0');

export function isoDate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function isoTime(hour: number, minute: number): string {
  return `${pad(hour)}:${pad(minute)}`;
}

/** ISO strings of one shape compare as text (zero-padded, most significant first). */
export function clampISO(
  value: string,
  min: string | undefined,
  max: string | undefined,
): string {
  if (min && value < min) {
    return min;
  }
  if (max && value > max) {
    return max;
  }
  return value;
}

export function isInside(
  value: string,
  min: string | undefined,
  max: string | undefined,
): boolean {
  return !(min && value < min) && !(max && value > max);
}

/** Now in the mode's shape, the minutes rounded down to the step, inside the bounds. */
export function startingValue(
  mode: NativePickerMode,
  minuteInterval: number,
  min?: string,
  max?: string,
  now: Date = new Date(),
): string {
  const step = Math.max(1, Math.floor(minuteInterval));
  const time = isoTime(
    now.getHours(),
    now.getMinutes() - (now.getMinutes() % step),
  );
  const value =
    mode === 'date'
      ? isoDate(now)
      : mode === 'time'
        ? time
        : `${isoDate(now)}T${time}`;
  return clampISO(value, min, max);
}
