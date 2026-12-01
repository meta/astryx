// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file marks/band.tsx
 * @output Band (confidence interval) series — area between upper/lower bounds.
 *   Non-numeric/NaN bounds break the area into gaps instead of collapsing to a
 *   false zero baseline. A band that names a line paints with that line's color.
 * @position Mark factory; a band with `series: follow(line)` reads the color
 *   that Chart resolves for it, with no eager dependency on the resolver
 */

import {area as d3Area, curveLinear} from 'd3-shape';
import {
  DEFAULT_SERIES_COLOR,
  type SeriesDef,
  type ResolvedPoint,
} from '../types';
import {warnOnce} from '@astryxdesign/core/utils';
import {xPixel} from '../utils';
import type {FollowedSeries} from './follow';
import {attachOf, linkedColorOf} from './linkHook';

// Bundlers replace this value at build time. The declaration lets a product
// without Node's types type-check this file.
declare const process: {readonly env: {readonly NODE_ENV?: string}};

interface BandBounds {
  /** Data key of the upper bound. */
  upper: string;
  /** Data key of the lower bound. */
  lower: string;
  /** Fill opacity of the band. @default 0.15 */
  opacity?: number;
}

/**
 * Options for `band()`. Give the band either its own `color` or the series it
 * follows, not both.
 */
export type BandOptions = BandBounds &
  (
    | {
        /** Fill color of a standalone band. @default 'var(--color-accent)' */
        color?: string;
        series?: never;
      }
    | {
        /**
         * The line this band follows: `follow(line)`, where `line` is a
         * `line()` definition in the chart's `series`. The band then paints
         * with that line's color: its explicit color, else its palette color.
         * The band takes no palette slot, legend item, tooltip row or table
         * column. If that line is not in the chart's `series`, the band paints
         * with the fallback series color, and the chart warns once in
         * development.
         */
        series: FollowedSeries;
        color?: never;
      }
  );

/**
 * Fills the area between two bounds, such as a confidence interval.
 *
 * Pass `series: follow(line)` with a `line()` definition from the same chart
 * to paint the band with that line's color. The band keeps its own place in
 * the chart's `series`, so it can come before its line and paint under it.
 *
 * @example
 * ```
 * const forecast = line('forecast');
 * <Chart
 *   data={data}
 *   xKey="month"
 *   series={[
 *     band({series: follow(forecast), upper: 'hi95', lower: 'lo95', opacity: 0.1}),
 *     band({series: follow(forecast), upper: 'hi80', lower: 'lo80'}),
 *     forecast,
 *   ]}
 * />
 * ```
 */
export function band(options: BandOptions): SeriesDef {
  // A supplied `series` wins: the band never paints `color` beside it, also
  // when the link is broken or `series` is not a handle from follow().
  const standaloneColor =
    (options.series === undefined ? options.color : undefined) ??
    DEFAULT_SERIES_COLOR;
  const opacity = options.opacity ?? 0.15;

  const def: SeriesDef = {
    type: 'band',
    key: `band-${options.upper}-${options.lower}`,
    dataKeys: [options.upper, options.lower],
    layout: {},

    resolve(ctx) {
      const {data, xKey, xScale, yScale} = ctx;
      const points: ResolvedPoint[] = [];
      for (let i = 0; i < data.length; i++) {
        const d = data[i];
        // NaN for missing/non-numeric bounds so render() can gap the area
        // rather than draw a spike down to the axis.
        const upperVal = d[options.upper];
        const lowerVal = d[options.lower];
        const upper =
          typeof upperVal === 'number' && Number.isFinite(upperVal)
            ? upperVal
            : NaN;
        const lower =
          typeof lowerVal === 'number' && Number.isFinite(lowerVal)
            ? lowerVal
            : NaN;
        points.push({
          px: xPixel(d, xKey, xScale),
          py: yScale(upper),
          py0: yScale(lower),
          dataIndex: i,
        });
      }
      return points;
    },

    render(resolved, ctx) {
      if (resolved.length === 0) {
        return null;
      }
      const areaGen = d3Area<ResolvedPoint>()
        .defined(
          d =>
            Number.isFinite(d.px) &&
            Number.isFinite(d.py) &&
            Number.isFinite(d.py0),
        )
        .x(d => d.px)
        .y0(d => d.py0)
        .y1(d => d.py)
        .curve(curveLinear);
      const pathD = areaGen(resolved) ?? '';
      if (!pathD) {
        return null;
      }
      const color = linkedColorOf(ctx) ?? standaloneColor;
      return (
        <path d={pathD} fill={color} fillOpacity={opacity} stroke="none" />
      );
    },
  };

  if (options.series !== undefined) {
    const attach = attachOf(options.series);
    if (attach) {
      attach(def, 'band');
    } else if (process.env.NODE_ENV !== 'production') {
      warnOnce(
        'charts/band/series-not-follow-handle',
        'band',
        'series takes follow(line).',
      );
    }
  }
  return def;
}
