// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file utils.ts
 * @output Shared utilities for chart components
 * @position Internal helpers; consumed by mark, axis, and interaction components
 */

import type {ScaleBand} from 'd3-scale';
import type {ChartScale} from './types';

// A shared target lets the automatic Y range end on a default labeled guide.
export const DEFAULT_TICK_COUNT = 5;

/** Type guard for d3 band scales */
export function isBandScale(scale: ChartScale): scale is ScaleBand<string> {
  return typeof scale === 'function' && 'bandwidth' in scale;
}

/** Whether a raw x is missing: null, undefined, a boolean or a blank string. */
export function isMissingX(raw: unknown): boolean {
  return (
    raw == null ||
    typeof raw === 'boolean' ||
    (typeof raw === 'string' && raw.trim() === '')
  );
}

/** The number a continuous x scale places for a raw x, or NaN for none. */
export function continuousXValue(raw: unknown): number {
  if (isMissingX(raw)) {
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
 * x without a position gives NaN.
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
  const value = continuousXValue(raw);
  return Number.isFinite(value) ? xScale(value) : NaN;
}
