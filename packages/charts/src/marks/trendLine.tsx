// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file marks/trendLine.tsx
 * @input One data key read per data row, like `line()`, and stroke and label
 *   options
 * @output A trend line annotation: a dashed line through one value per x, with
 *   an optional label badge at its last visible point
 * @position A utility mark: it adds no tooltip row, legend item, palette slot,
 *   data-table column or pointer point
 */

import type {ResolvedPoint, SeriesDef} from '../types';
import {AnnotationLabel, BADGE_H, clamp, labelWidth} from './annotationLabel';
import {
  isFinitePoint,
  linePath,
  resolveLinePoints,
  type CurveType,
} from './linePath';

export interface TrendLineOptions {
  /** Stroke and label color. Default: the secondary text color. */
  color?: string;
  /** How points join, as on `line()`. Default `'linear'`. */
  curve?: CurveType;
  /** Stroke width. Default `1.5`. */
  strokeWidth?: number;
  /** Dash pattern. Default `'6 3'`. */
  strokeDasharray?: string;
  /**
   * Text of a badge at the last visible point of the line. The badge width is
   * estimated from the character count, so a long label or wide glyphs can
   * overflow it. The badge is left out when the plot is too narrow for the
   * badge and a small horizontal inset, or shorter than the badge.
   */
  label?: string;
}

const DEFAULT_COLOR = 'var(--color-text-secondary)';
const DEFAULT_STROKE_WIDTH = 1.5;
const DEFAULT_DASH = '6 3';
const LABEL_GAP = 4;
const BADGE_INSET = 2;

/**
 * The last of the line's finite points that is inside the plot. A line with
 * one finite point draws no visible stroke, so it gets no badge.
 */
function lastVisiblePoint(
  points: ResolvedPoint[],
  width: number,
  height: number,
): ResolvedPoint | undefined {
  if (points.length < 2) {
    return undefined;
  }
  for (let i = points.length - 1; i >= 0; i--) {
    const p = points[i];
    if (p.px >= 0 && p.px <= width && p.py >= 0 && p.py <= height) {
      return p;
    }
  }
  return undefined;
}

/**
 * A trend line: an annotation drawn through one value per data row, such as a
 * fitted trend, a moving average, a forecast or a target path. You compute the
 * values; the chart draws them like `line()` does, dashed, and leaves them out
 * of the tooltip, the legend, the palette and the hidden data table.
 *
 * Its finite values take part in the automatic y domain like other series
 * values. A smoothed `curve` can still overshoot the domain, and the plot
 * clips what falls outside the plot. Set `yDomain` on the chart to keep an exact
 * scale. A forecast needs data rows for its future x values.
 *
 * Unlike `line()`, the line joins across a missing or non-finite value: on an
 * annotation, a missing row states no value. So a moving average or a
 * forecast with missing rows is drawn across them; draw two marks where a
 * visible gap matters. Rows join in data order, so sort scatter data by x
 * first. State what the trend shows in the chart's
 * `subtitle` or in visible text beside the chart; the subtitle is the chart's
 * accessible description. Give exact values that a reader needs, such as a
 * forecast, in a form outside the chart, because the mark exposes none.
 *
 * @example
 * ```
 * series={[dot('loadTimeMs'), trendLine('trendMs', {label: 'Trend'})]}
 * ```
 */
export function trendLine(
  dataKey: string,
  options: TrendLineOptions = {},
): SeriesDef {
  const color = options.color ?? DEFAULT_COLOR;
  const curve = options.curve ?? 'linear';
  const strokeWidth =
    typeof options.strokeWidth === 'number' &&
    Number.isFinite(options.strokeWidth)
      ? Math.max(0, options.strokeWidth)
      : DEFAULT_STROKE_WIDTH;
  const strokeDasharray = options.strokeDasharray ?? DEFAULT_DASH;
  const label = options.label;
  const textW = labelWidth(label);

  return {
    type: 'trendLine',
    key: `trend-${dataKey}`,
    dataKeys: [dataKey],
    label,
    layout: {},

    resolve() {
      return [];
    },

    render(_resolved, ctx) {
      // Joining across rows with no value is deliberate: on an annotation, a
      // missing row states no value.
      const points = resolveLinePoints(ctx, dataKey).filter(isFinitePoint);
      const pathD = linePath(points, curve);
      if (pathD === '') {
        return null;
      }
      const {width, height} = ctx;
      const badgeFits = textW + 2 * BADGE_INSET <= width && BADGE_H <= height;
      const anchor =
        label && strokeWidth > 0 && badgeFits
          ? lastVisiblePoint(points, width, height)
          : undefined;
      return (
        <g>
          <path
            d={pathD}
            fill="none"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeDasharray={strokeDasharray}
          />
          {label && anchor && (
            <AnnotationLabel
              x={clamp(
                anchor.px - textW,
                BADGE_INSET,
                width - textW - BADGE_INSET,
              )}
              topY={clamp(anchor.py - BADGE_H - LABEL_GAP, 0, height - BADGE_H)}
              width={textW}
              color={color}
              text={label}
            />
          )}
        </g>
      );
    },
  };
}
