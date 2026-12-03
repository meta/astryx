// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file marks/line.tsx
 * @output Line series — self-contained resolve + render
 *
 * Missing / non-finite values become gaps (via d3's `.defined()`) instead of a
 * misleading drop to the baseline, and per-point dots are only drawn where the
 * point is finite.
 */

import {
  line as d3Line,
  curveLinear,
  curveMonotoneX,
  curveNatural,
  curveStep,
} from 'd3-shape';
import type {SeriesDef, ResolvedPoint, ChartValueFormat} from '../types';
import {seriesFill} from '../markColor';
import {xPixel} from '../utils';

const CURVES = {
  linear: curveLinear,
  monotone: curveMonotoneX,
  natural: curveNatural,
  step: curveStep,
} as const;
export type CurveType = keyof typeof CURVES;

export interface LineOptions {
  color?: string;
  /**
   * How points join. Default `'linear'`: straight segments, which measured
   * data keeps so each value reads as a point. `'monotone'` and `'natural'`
   * draw smoothed values between the points.
   */
  curve?: CurveType;
  strokeWidth?: number;
  dots?: boolean;
  label?: string;
  /**
   * How this series' values read in the tooltip and the hidden data table.
   * It receives each value, empty values included, with the provider locale
   * and calendar. A `null` or `undefined` result reads "No data".
   */
  formatValue?: ChartValueFormat;
}

/** A point is drawable only when both of its plotted coordinates are finite. */
function isFinitePoint(p: ResolvedPoint): boolean {
  return Number.isFinite(p.px) && Number.isFinite(p.py);
}

export function line(dataKey: string, options: LineOptions = {}): SeriesDef {
  const color = options.color;
  const curve = options.curve ?? 'linear';
  const strokeWidth =
    typeof options.strokeWidth === 'number' &&
    Number.isFinite(options.strokeWidth)
      ? Math.max(0, options.strokeWidth)
      : 2;
  const dots = options.dots ?? false;
  const dotRadius = 3;

  const seriesDef: SeriesDef = {
    type: 'line',
    key: dataKey,
    dataKeys: [dataKey],
    color,
    label: options.label ?? dataKey,
    formatValue: options.formatValue,
    layout: dots ? {xOverhang: dotRadius} : {},

    resolve(ctx) {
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
    },

    render(resolved) {
      if (resolved.length === 0) {
        return null;
      }
      const curveFactory = CURVES[curve] ?? curveLinear;
      const pathGen = d3Line<ResolvedPoint>()
        .defined(isFinitePoint)
        .x(d => d.px)
        .y(d => d.py)
        .curve(curveFactory);

      const pathD = pathGen(resolved) ?? '';
      const strokeColor = seriesFill(seriesDef, color);
      return (
        <g>
          <path
            d={pathD}
            fill="none"
            stroke={strokeColor}
            strokeWidth={strokeWidth}
          />
          {dots &&
            resolved
              .filter(isFinitePoint)
              .map(p => (
                <circle
                  key={p.dataIndex}
                  cx={p.px}
                  cy={p.py}
                  r={dotRadius}
                  fill={strokeColor}
                />
              ))}
        </g>
      );
    },
  };

  return seriesDef;
}
