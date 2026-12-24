// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file marks/linePath.ts
 * @input A series context, one data key, and a curve name
 * @output The per-row points, the SVG path of a line through one data key,
 *   and the same path's pieces as plain geometry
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

/**
 * One drawn piece of a line's path: a straight segment, or a cubic Bézier
 * curve, in plot coordinates. A `line` holds x0, y0, x1, y1; a `cubic` holds
 * x0, y0, then the two control points, then x1, y1. `joined` is true when the
 * piece continues the previous piece in the same subpath, so the stroke
 * draws a join between them.
 */
export interface LinePiece {
  readonly kind: 'line' | 'cubic';
  readonly p: readonly number[];
  readonly joined: boolean;
}

/**
 * The pieces of the path that `linePath` draws for the same points and curve.
 * d3 draws the path into a recording context, so the pieces follow the curve
 * the browser paints: steps, smoothed curves and the gaps at points that are
 * not drawable. A move, and a piece whose points all coincide, draw no ink
 * with the line's butt caps and give no piece.
 */
export function linePieces(
  points: readonly ResolvedPoint[],
  curve: CurveType,
): LinePiece[] {
  const pieces: LinePiece[] = [];
  let x = 0;
  let y = 0;
  let joined = false;
  // The path string rounds each coordinate to d3's default 3 decimals, so
  // the pieces do too: a piece the browser draws with no length gives none.
  const add = (kind: LinePiece['kind'], p: number[]) => {
    let drawn = false;
    for (let i = 2; i < p.length; i++) {
      p[i] = Math.round(p[i] * 1000) / 1000;
      drawn ||= p[i] !== p[i % 2];
    }
    if (drawn) {
      pieces.push({kind, p, joined});
      joined = true;
    }
    x = p[p.length - 2];
    y = p[p.length - 1];
  };
  const context = {
    moveTo(nx: number, ny: number) {
      x = Math.round(nx * 1000) / 1000;
      y = Math.round(ny * 1000) / 1000;
      joined = false;
    },
    lineTo(nx: number, ny: number) {
      add('line', [x, y, nx, ny]);
    },
    bezierCurveTo(
      c1x: number,
      c1y: number,
      c2x: number,
      c2y: number,
      nx: number,
      ny: number,
    ) {
      add('cubic', [x, y, c1x, c1y, c2x, c2y, nx, ny]);
    },
    // A one-point run closes back onto its own start: zero length, no ink.
    closePath() {},
  };
  d3Line<ResolvedPoint>()
    .defined(isFinitePoint)
    .x(d => d.px)
    .y(d => d.py)
    .curve(CURVES[curve] ?? curveLinear)
    .context(context as unknown as CanvasRenderingContext2D)(
    points as ResolvedPoint[],
  );
  return pieces;
}
