// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file marks/errorBar.tsx
 * @output Error bar (whisker) series — vertical high/low bounds. Bounds are
 *   absolute (so asymmetric intervals work); a point missing either bound is
 *   skipped rather than drawn down to the axis. An error bar that follows a
 *   bar draws at that bar's x.
 * @position Mark factory; with `series: follow(bar)` it paints the points that
 *   Chart resolves for it, with no eager dependency on the resolver
 */

import {warnOnce} from '@astryxdesign/core/utils';
import type {SeriesDef, ResolvedPoint} from '../types';
import {xPixel} from '../utils';
import type {FollowedSeries} from './follow';
import {attachSeries} from './linkHook';

// Bundlers replace this value at build time. The declaration lets a product
// without Node's types type-check this file.
declare const process: {readonly env: {readonly NODE_ENV?: string}};

export interface ErrorBarOptions {
  /** Data key for the upper bound */
  high: string;
  /** Data key for the lower bound */
  low: string;
  /** Stroke color */
  color?: string;
  /** Stroke width */
  strokeWidth?: number;
  /** Width of the whisker caps in pixels */
  capWidth?: number;
  /**
   * The bar these error bars follow: `follow(bar)`, where `bar` is a `bar()`
   * definition in the chart's `series`. Each whisker then draws at the x of
   * that bar's point for the same row, also when bars are grouped or stacked. The bounds
   * stay `high` and `low`. If the bar is not in the chart's `series`, the
   * whiskers keep their own x (the category center on a band x axis, the
   * data x on a linear x axis), and the chart warns once in development.
   */
  series?: FollowedSeries;
}

/**
 * Error bars with whisker caps. Pair with bar() or dot().
 *
 * Pass `series: follow(bar)` with a `bar()` definition from the same chart to draw each
 * whisker on that bar, also when bars are grouped or stacked side by side.
 *
 * @example
 * ```
 * const control = bar('control', {group: 'variant'});
 * const test = bar('test', {group: 'variant'});
 * series={[
 *   control,
 *   test,
 *   errorBar({series: follow(control), high: 'controlHi', low: 'controlLo'}),
 *   errorBar({series: follow(test), high: 'testHi', low: 'testLo'}),
 * ]}
 * ```
 */
export function errorBar(options: ErrorBarOptions): SeriesDef {
  const {high, low} = options;
  const color = options.color ?? 'var(--color-text-primary)';
  const strokeWidth = options.strokeWidth ?? 1.5;
  const capWidth = options.capWidth ?? 8;

  const def: SeriesDef = {
    type: 'errorBar',
    key: `errorBar-${high}-${low}`,
    dataKeys: [high, low],
    layout: {},

    resolve(ctx) {
      const {data, xKey, xScale, yScale} = ctx;
      const points: ResolvedPoint[] = [];
      for (let i = 0; i < data.length; i++) {
        const d = data[i];
        // NaN for a missing bound so render() skips the whole whisker instead
        // of anchoring a cap at the axis (a misleading zero-height error bar).
        const hiVal = d[high];
        const loVal = d[low];
        const upper =
          typeof hiVal === 'number' && Number.isFinite(hiVal) ? hiVal : NaN;
        const lower =
          typeof loVal === 'number' && Number.isFinite(loVal) ? loVal : NaN;
        points.push({
          px: xPixel(d, xKey, xScale),
          py: yScale(upper),
          py0: yScale(lower),
          dataIndex: i,
        });
      }
      return points;
    },

    render(resolved) {
      // Non-finite capWidth (NaN/±Infinity) would leak into the cap x-coords;
      // treat it like a non-positive width — draw the stem, drop the caps.
      const half = Number.isFinite(capWidth) ? Math.max(0, capWidth) / 2 : 0;
      return (
        <g>
          {resolved.map(p => {
            if (
              !Number.isFinite(p.px) ||
              !Number.isFinite(p.py) ||
              !Number.isFinite(p.py0)
            ) {
              return null;
            }
            return (
              <g key={p.dataIndex}>
                {/* Vertical stem */}
                <line
                  x1={p.px}
                  x2={p.px}
                  y1={p.py}
                  y2={p.py0}
                  stroke={color}
                  strokeWidth={strokeWidth}
                />
                {/* Upper cap */}
                <line
                  x1={p.px - half}
                  x2={p.px + half}
                  y1={p.py}
                  y2={p.py}
                  stroke={color}
                  strokeWidth={strokeWidth}
                />
                {/* Lower cap */}
                <line
                  x1={p.px - half}
                  x2={p.px + half}
                  y1={p.py0}
                  y2={p.py0}
                  stroke={color}
                  strokeWidth={strokeWidth}
                />
              </g>
            );
          })}
        </g>
      );
    },
  };

  attachSeries(
    def,
    'errorBar',
    options.series,
    process.env.NODE_ENV !== 'production'
      ? () =>
          warnOnce(
            'charts/errorBar/series-not-follow-handle',
            'errorBar',
            'series takes follow(bar).',
          )
      : undefined,
  );
  return def;
}
