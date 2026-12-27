// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Chart scales (the charts: LineChart, AreaChart, BarChart, Sparkline, DonutChart): "nice" axis ticks, linear maps and
 * compact number words. Pure functions, unit-tested.
 */
import {numberFormatter} from '../../i18n/numbers';

export type Ticks = {min: number; max: number; step: number; values: number[]};

/** Round numbers covering [min, max] in about `count` steps (1, 2, 2.5 or 5 × a power of ten). */
export function niceTicks(min: number, max: number, count = 5): Ticks {
  if (!Number.isFinite(min) || !Number.isFinite(max)) {
    return {min: 0, max: 1, step: 1, values: [0, 1]};
  }
  if (min === max) {
    const pad = min === 0 ? 1 : Math.abs(min) * 0.1;
    min -= pad;
    max += pad;
  }
  if (min > max) {
    [min, max] = [max, min];
  }
  const raw = (max - min) / Math.max(1, count);
  const power = Math.pow(10, Math.floor(Math.log10(raw)));
  const step =
    [1, 2, 2.5, 5, 10].map(m => m * power).find(s => s >= raw) ?? 10 * power;
  const lo = Math.floor(min / step + 1e-9) * step;
  const hi = Math.ceil(max / step - 1e-9) * step;
  const values: number[] = [];
  for (let v = lo; v <= hi + step / 2; v += step) {
    values.push(Math.abs(v) < step * 1e-9 ? 0 : Number(v.toPrecision(12)));
  }
  return {min: lo, max: hi, step, values};
}

/** A linear map from [d0, d1] to [r0, r1]. */
export function linear(
  d0: number,
  d1: number,
  r0: number,
  r1: number,
): (v: number) => number {
  const k = d1 === d0 ? 0 : (r1 - r0) / (d1 - d0);
  return v => r0 + (v - d0) * k;
}

/** The smallest and largest finite values (loops: no argument spreading, so any length works). */
export function minMax(
  values: readonly (number | null | undefined)[],
): [number, number] {
  let lo = Infinity;
  let hi = -Infinity;
  for (const v of values) {
    if (v == null || !Number.isFinite(v)) {
      continue;
    }
    if (v < lo) {
      lo = v;
    }
    if (v > hi) {
      hi = v;
    }
  }
  return [lo, hi];
}

/** The value domain of the series (nulls skipped), widened to include `include` (a zero baseline). */
export function extent(
  series: readonly (readonly (number | null | undefined)[])[],
  include?: number,
): [number, number] {
  let lo = Infinity;
  let hi = -Infinity;
  for (const s of series) {
    for (const v of s) {
      if (v == null || !Number.isFinite(v)) {
        continue;
      }
      if (v < lo) {
        lo = v;
      }
      if (v > hi) {
        hi = v;
      }
    }
  }
  if (include !== undefined) {
    lo = Math.min(lo, include);
    hi = Math.max(hi, include);
  }
  if (lo === Infinity) {
    return [0, 1];
  }
  return [lo, hi];
}

/**
 * Compact words for a number in the locale (core charts' `compactNumber(value, locale)`): `Intl.NumberFormat` with
 * compact notation (27.3K, 2,7 k, 2.7万), the precision of `step` where it matters; the English fallback below where the
 * engine's Intl has no compact notation.
 */
export function formatCompact(
  v: number,
  locale: string,
  step?: number,
): string {
  try {
    const a = Math.abs(v);
    const unit =
      a >= 1e12 ? 1e12 : a >= 1e9 ? 1e9 : a >= 1e6 ? 1e6 : a >= 1e3 ? 1e3 : 1;
    const digits =
      step !== undefined && step < unit
        ? Math.min(2, Math.max(0, Math.ceil(-Math.log10(step / unit))))
        : unit > 1 && a / unit < 10
          ? 1
          : 0;
    const text = numberFormatter(locale, {
      notation: 'compact',
      maximumFractionDigits: digits,
    } as Intl.NumberFormatOptions).format(v);
    // An engine without compact notation formats the whole number; prefer the short form then.
    if (
      unit > 1 &&
      text.replace(/\D/g, '').length >= String(Math.round(a)).length
    ) {
      return compactNumber(v, step);
    }
    return text;
  } catch {
    return compactNumber(v, step);
  }
}

/** Compact words for a number, English: 950, 1.2K, 27.3K, 4.5M, 1.1B (the precision of `step` where it matters). */
export function compactNumber(v: number, step?: number): string {
  const a = Math.abs(v);
  const units: [number, string][] = [
    [1e12, 'T'],
    [1e9, 'B'],
    [1e6, 'M'],
    [1e3, 'K'],
  ];
  for (const [size, unit] of units) {
    if (a >= size) {
      const scaled = v / size;
      const digits =
        step !== undefined && step < size
          ? Math.min(2, Math.max(0, Math.ceil(-Math.log10(step / size))))
          : Math.abs(scaled) < 10
            ? 1
            : 0;
      return `${trim(scaled.toFixed(digits))}${unit}`;
    }
  }
  const digits =
    step !== undefined && step < 1
      ? Math.min(4, Math.ceil(-Math.log10(step)))
      : a > 0 && a < 1
        ? 2
        : 0;
  return trim(v.toFixed(digits));
}

function trim(s: string): string {
  return s.includes('.') ? s.replace(/\.?0+$/, '') : s;
}

/** Which category indices to label on an axis `length` long when each label needs about `labelSize`. */
export function labelIndices(
  count: number,
  length: number,
  labelSize: number,
): number[] {
  if (count <= 0) {
    return [];
  }
  const fit = Math.max(1, Math.floor(length / Math.max(1, labelSize)));
  if (count <= fit) {
    return Array.from({length: count}, (_, i) => i);
  }
  const every = Math.ceil((count - 1) / Math.max(1, fit - 1));
  const out: number[] = [];
  for (let i = 0; i < count; i += every) {
    out.push(i);
  }
  if (
    out[out.length - 1] !== count - 1 &&
    (count - 1 - out[out.length - 1]!) * (length / count) >= labelSize
  ) {
    out.push(count - 1);
  }
  return out;
}

/** How the value axis is derived without an explicit domain (core charts' `yBaseline`). */
export type YBaseline = 'auto' | 'zero' | 'data';

/**
 * The value domain (core charts' rules): `auto` pins zero for bars and areas (`zeroBaseline`) and gives lines a little
 * headroom; `zero` is symmetric around zero; `data` is the tight extent.
 */
export function valueDomain(
  series: readonly (readonly (number | null | undefined)[])[],
  baseline: YBaseline,
  zeroBaseline: boolean,
): [number, number] {
  let lo = Infinity;
  let hi = -Infinity;
  for (const s of series) {
    const [a, b] = minMax(s);
    if (a < lo) {
      lo = a;
    }
    if (b > hi) {
      hi = b;
    }
  }
  if (lo === Infinity) {
    return [0, 1];
  }
  if (baseline === 'data') {
    return [lo, hi];
  }
  if (baseline === 'zero') {
    const m = Math.max(Math.abs(lo), Math.abs(hi)) || 1;
    return [-m, m];
  }
  if (zeroBaseline) {
    return [Math.min(lo, 0), Math.max(hi, 0)];
  }
  const pad = (hi - lo || Math.abs(hi) || 1) * 0.05;
  return [lo - pad, hi + pad];
}
