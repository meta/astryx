// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Slider/internal/value.ts
 * @input A raw value or a position along the track, and min/max/step
 * @output The value snapped to the step grid from `min`, clamped, with the step's precision; positions as fractions
 * @position Slider's value math, shared by the drag, a tap on the track and the increment/decrement actions.
 */

function decimals(value: number): number {
  const text = String(value);
  const dot = text.indexOf('.');
  return dot < 0 ? 0 : text.length - dot - 1;
}

export interface Range {
  readonly min: number;
  readonly max: number;
  readonly step: number;
}

export function snap(value: number, {min, max, step}: Range): number {
  const clamped = Math.min(max, Math.max(min, value));
  if (step <= 0) {
    return clamped;
  }
  const steps = Math.round((clamped - min) / step);
  const precision = Math.max(decimals(step), decimals(min));
  const snapped = Number((min + steps * step).toFixed(precision));
  return snapped > max ? Number((snapped - step).toFixed(precision)) : snapped;
}

/** 0 at min, 1 at max. */
export function fractionOf(value: number, {min, max}: Range): number {
  if (max <= min) {
    return 0;
  }
  return Math.min(1, Math.max(0, (value - min) / (max - min)));
}

export function valueAt(fraction: number, range: Range): number {
  return snap(
    range.min + Math.min(1, Math.max(0, fraction)) * (range.max - range.min),
    range,
  );
}

/** One value, or a range's lower and upper value. */
export type SliderValues = readonly number[];

/**
 * How far thumb `index` may travel (core `siblingLimit`): the whole track, and in a range only as far as the other
 * thumb, less `minSteps` steps.
 */
export function boundsOf(
  values: SliderValues,
  index: number,
  {min, max, step}: Range,
  minSteps: number,
): readonly [number, number] {
  if (values.length < 2) {
    return [min, max];
  }
  const other = values[1 - index]!;
  const gap = Math.max(0, minSteps) * Math.max(0, step);
  const precision = Math.max(decimals(other), decimals(gap), decimals(step));
  const limit = Number(
    (index === 0 ? other - gap : other + gap).toFixed(Math.min(precision, 20)),
  );
  const held = Math.min(max, Math.max(min, limit));
  return index === 0 ? [min, held] : [held, max];
}

/** `values` with thumb `index` moved to `next`, or as near as its bounds allow. */
export function moveThumb(
  values: SliderValues,
  index: number,
  next: number,
  range: Range,
  minSteps: number,
): SliderValues {
  const [low, high] = boundsOf(values, index, range, minSteps);
  const moved = [...values];
  moved[index] = Math.min(high, Math.max(low, next));
  return moved;
}

/** The thumb nearest a value; the lower one when both are as near (core `getClosestThumb`). */
export function nearestThumb(values: SliderValues, value: number): number {
  return values.length > 1 &&
    Math.abs(value - values[1]!) < Math.abs(value - values[0]!)
    ? 1
    : 0;
}

export function sameValues(a: SliderValues, b: SliderValues): boolean {
  return a.length === b.length && a.every((value, index) => value === b[index]);
}

/**
 * A slider with at most this many steps is a stepped slider: every step is a detent (a rating, a 0–10 scale). A finer
 * slider's detents are its marks only, so a continuous-feeling drag never buzzes on every value.
 */
export const SLIDER_DETENT_MAX_STEPS = 10;

/** Whether the slider has detents at all (a stepped slider, or marks inside the range). */
export function hasDetents(
  range: Range,
  marks?: ReadonlyArray<{value: number}>,
): boolean {
  if (
    range.step > 0 &&
    (range.max - range.min) / range.step <= SLIDER_DETENT_MAX_STEPS
  ) {
    return true;
  }
  return (marks ?? []).some(
    mark => mark.value > range.min && mark.value < range.max,
  );
}

/**
 * Whether a drag from `from` to `to` lands on or passes a detent (`select` haptic): a mark strictly past `from` up to
 * and including `to`, or any change at all on a stepped slider. The ends are `edge`, not detents.
 */
export function crossesDetent(
  from: number,
  to: number,
  range: Range,
  marks?: ReadonlyArray<{value: number}>,
): boolean {
  if (from === to || to === range.min || to === range.max) {
    return false;
  }
  if (
    range.step > 0 &&
    (range.max - range.min) / range.step <= SLIDER_DETENT_MAX_STEPS
  ) {
    return true;
  }
  const low = Math.min(from, to);
  const high = Math.max(from, to);
  return (marks ?? []).some(
    mark =>
      mark.value !== from &&
      mark.value >= low &&
      mark.value <= high &&
      mark.value !== range.min &&
      mark.value !== range.max,
  );
}
