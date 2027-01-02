// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file utils.ts
 * @output Shared utilities for chart components, including the bar spacing
 *   and group split that category bars and time bars share
 * @position Internal helpers; consumed by mark, axis, and interaction components
 */

import type {ScaleBand} from 'd3-scale';
import type {ChartScale} from './types';
import {timeInstant, timeScaleInfo} from './timeScale';

/** The padding an ordinary category band takes on each side, as a share of its step. */
export const CATEGORY_PADDING = 0.2;
/** The gutter between bars of one group, as a share of the group width. */
export const GROUP_GUTTER = 0.05;
/** How far the hover tint reaches past a bar band or group on each side, in CSS pixels. */
export const TINT_PAD = 8;

/**
 * The width of bar `index` of `count` in a group `groupWidth` wide, and the
 * distance from the group's left edge to the bar's left edge. Bars keep a
 * gutter of `GROUP_GUTTER` of the group width between them. Many bars in a
 * narrow group get a width of 0, because a negative width mirrors the path.
 */
export function barSlot(
  groupWidth: number,
  index: number,
  count: number,
): {width: number; start: number} {
  if (count <= 1) {
    return {width: groupWidth, start: 0};
  }
  const gutter = groupWidth * GROUP_GUTTER;
  const width = Math.max(0, (groupWidth - gutter * (count - 1)) / count);
  return {width, start: index * (width + gutter)};
}

/** Type guard for d3 band scales */
export function isBandScale(scale: ChartScale): scale is ScaleBand<string> {
  return typeof scale === 'function' && 'bandwidth' in scale;
}

/**
 * The smallest positive difference between neighbours in `sorted`, an
 * ascending list; null when there is none. Equal neighbours are skipped.
 */
export function smallestPositiveGap(sorted: readonly number[]): number | null {
  let gap = Infinity;
  for (let i = 1; i < sorted.length; i++) {
    const d = sorted[i] - sorted[i - 1];
    if (d > 0 && d < gap) {
      gap = d;
    }
  }
  return Number.isFinite(gap) ? gap : null;
}

/** Whether a raw value is missing: null, undefined, a boolean or a blank string. */
export function isMissingValue(raw: unknown): boolean {
  return (
    raw == null ||
    typeof raw === 'boolean' ||
    (typeof raw === 'string' && raw.trim() === '')
  );
}

/** The number a continuous x scale places for a raw x, or NaN for none. */
export function continuousXValue(raw: unknown): number {
  if (isMissingValue(raw)) {
    return NaN;
  }
  const value = typeof raw === 'number' ? raw : Number(raw);
  // d3 maps an infinite value to a pixel off the range, so it gets no
  // position either.
  return Number.isFinite(value) ? value : NaN;
}

/**
 * Get the x pixel position for a datum using the chart's xKey and xScale.
 * For band scales, returns the center of the band. On a continuous scale, an
 * x without a position gives NaN. On a time axis, an x outside the Date range
 * or an axis without a domain also gives NaN.
 */
export function xPixel(
  d: Record<string, unknown>,
  xKey: string,
  xScale: ChartScale,
): number {
  const raw = d[xKey];
  if (isBandScale(xScale)) {
    return (xScale(String(raw)) ?? 0) + xScale.bandwidth() / 2;
  }
  const time = timeScaleInfo(xScale);
  if (time) {
    const instant = time.domain ? timeInstant(raw) : NaN;
    return Number.isFinite(instant) ? xScale(instant) : NaN;
  }
  const value = continuousXValue(raw);
  return Number.isFinite(value) ? xScale(value) : NaN;
}

/**
 * Runs `task` when the browser is idle, or on a 0 ms timer where
 * `requestIdleCallback` is missing.
 * @returns a function that cancels the task if it has not run
 */
export function whenIdle(task: () => void): () => void {
  if (typeof window.requestIdleCallback === 'function') {
    const handle = window.requestIdleCallback(task);
    return () => window.cancelIdleCallback(handle);
  }
  const handle = window.setTimeout(task, 0);
  return () => window.clearTimeout(handle);
}
