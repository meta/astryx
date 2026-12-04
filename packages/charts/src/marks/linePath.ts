// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file marks/linePath.ts
 * @input A series context, one data key, and a curve name
 * @output The per-row points and the SVG path of a line through one data key
 * @position Shared by `line()` and `trendLine()`, so both place points and
 *   draw paths the same way
 */

import {
  line as d3Line,
  curveLinear,
  curveMonotoneX,
  curveNatural,
  curveStep,
} from 'd3-shape';
import type {ResolvedPoint, SeriesContext} from '../types';
import {xPixel} from '../utils';

const CURVES = {
  linear: curveLinear,
  monotone: curveMonotoneX,
  natural: curveNatural,
  step: curveStep,
} as const;
export type CurveType = keyof typeof CURVES;

/** A point is drawable only when both of its plotted coordinates are finite. */
export function isFinitePoint(p: ResolvedPoint): boolean {
  return Number.isFinite(p.px) && Number.isFinite(p.py);
}

/**
 * One point per data row. A missing or non-finite value gets a non-finite
 * `py`, so the path can skip it.
 */
export function resolveLinePoints(
  ctx: SeriesContext,
  dataKey: string,
): ResolvedPoint[] {
  const {data, xKey, xScale, yScale} = ctx;
  const points: ResolvedPoint[] = [];
  for (let i = 0; i < data.length; i++) {
    const d = data[i];
    const raw = d[dataKey];
    const v = typeof raw === 'number' && Number.isFinite(raw) ? raw : NaN;
    points.push({
      px: xPixel(d, xKey, xScale),
      py: yScale(v),
      py0: yScale(0),
      dataIndex: i,
    });
  }
  return points;
}

/**
 * The SVG path through the drawable points, in data row order. A point that is
 * not drawable starts a gap.
 */
export function linePath(points: ResolvedPoint[], curve: CurveType): string {
  const pathGen = d3Line<ResolvedPoint>()
    .defined(isFinitePoint)
    .x(d => d.px)
    .y(d => d.py)
    .curve(CURVES[curve] ?? curveLinear);
  return pathGen(points) ?? '';
}
