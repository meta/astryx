// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file marks/trendLine.tsx
 * @input One data key read per data row, like `line()`, and stroke and label
 *   options
 * @output A trend line annotation: a dashed line through one value per x, with
 *   an optional annotation label at its last visible point
 * @position A utility mark: it adds no tooltip row, legend item, palette slot,
 *   data-table column or pointer point
 */

import type {ResolvedPoint, SeriesDef} from '../types';
import {
  AnnotationLabel,
  annotationLabelWidth,
  clamp,
  type AnnotationLabelMetrics,
} from './annotationLabel';
import {WithAnnotationLabelMetrics} from './annotationLabelMetrics';
import {
  isFinitePoint,
  linePath,
  resolveLinePoints,
  type CurveType,
} from './linePath';

export interface TrendLineOptions {
  /**
   * Stroke color. Default: the secondary text color. The annotation label
   * stays secondary text whatever this color is.
   */
  color?: string;
  /** How points join, as on `line()`. Default `'linear'`. */
  curve?: CurveType;
  /** Stroke width. Default `1.5`. */
  strokeWidth?: number;
  /** Dash pattern. Default `'6 3'`. */
  strokeDasharray?: string;
  /**
   * Text of an annotation label at the last visible point of the line, in
   * secondary supporting text on a halo in the surface color, so it reads
   * over a mark under it. Its width is
   * estimated from the character count, so a long
   * label or wide glyphs can overflow it.
   * The label is left out when the plot is too narrow for it and a small
   * horizontal inset, or shorter than its line box.
   */
  label?: string;
}

const DEFAULT_COLOR = 'var(--color-text-secondary)';
const DEFAULT_STROKE_WIDTH = 1.5;
const DEFAULT_DASH = '6 3';
const LABEL_GAP = 4;
const LABEL_INSET = 2;

/**
 * The last of the line's finite points that is inside the plot. A line with
 * one finite point draws no visible stroke, so it gets no label.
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

  const def: SeriesDef = {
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
      if (points.length === 0) {
        return null;
      }
      const {width, height} = ctx;
      const path = (
        <path
          d={linePath(points, curve)}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeDasharray={strokeDasharray}
        />
      );
      if (!label) {
        return <g>{path}</g>;
      }
      // Only a labelled trend line reads the label metrics.
      return (
        <WithAnnotationLabelMetrics>
          {metrics => drawWithLabel(label, metrics)}
        </WithAnnotationLabelMetrics>
      );

      function drawWithLabel(label: string, metrics: AnnotationLabelMetrics) {
        const labelW = annotationLabelWidth(label, metrics);
        const lineBox = metrics.lineBox;
        const labelFits =
          labelW + 2 * LABEL_INSET <= width && lineBox <= height;
        const anchor =
          strokeWidth > 0 && labelFits
            ? lastVisiblePoint(points, width, height)
            : undefined;
        const labelBox = anchor && {
          x: clamp(
            anchor.px - labelW,
            LABEL_INSET,
            width - labelW - LABEL_INSET,
          ),
          y: clamp(anchor.py - lineBox - LABEL_GAP, 0, height - lineBox),
          width: labelW,
          height: lineBox,
        };
        return (
          <g>
            {path}
            {labelBox && <AnnotationLabel box={labelBox} text={label} />}
          </g>
        );
      }
    },
  };
  return def;
}
