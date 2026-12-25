// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file marks/referenceLine.tsx
 * @output Horizontal or vertical reference line/band annotation. Annotation
 *   labels are clamped to stay fully inside the plot (which is clipped) for
 *   both orientations, and a value with no position renders nothing. A number
 *   places on a numeric x axis; a string names a category on a categorical
 *   one, and an x range covers its categories whole.
 */

import {warnOnce} from '@astryxdesign/core/utils';
import {dataVars} from '@astryxdesign/core/theme/dataTokens.stylex';
import type {ChartScale, SeriesDef} from '../types';
import {isBandScale} from '../utils';
import {withDomainHint, type DomainHint} from '../domainHint';
import {
  AnnotationLabel,
  annotationLabelWidth,
  clamp,
  type AnnotationLabelMetrics,
  type Box,
} from './annotationLabel';
import {WithAnnotationLabelMetrics} from './annotationLabelMetrics';

// A line without a label places nothing by these.
const UNLABELLED_METRICS: AnnotationLabelMetrics = {
  fontSize: 12,
  lineBox: 20,
  gap: 4,
};

// Bundlers replace this value at build time, so production drops the warning
// text. The declaration lets a product without Node's types type-check it.
declare const process: {readonly env: {readonly NODE_ENV?: string}};

interface ReferenceLineStyle {
  /**
   * Line, edge and band color. Default: the data neutral color. It does not
   * color the annotation label.
   */
  color?: string;
  /** Stroke width (for lines) */
  strokeWidth?: number;
  /** Dash pattern */
  strokeDasharray?: string;
  /**
   * Text of the annotation label, in secondary supporting text on a halo in
   * the surface color, so it reads over a mark under it.
   */
  label?: string;
  /**
   * Label position: along the line for a horizontal reference; the bottom
   * (`start`) or the top (`end`) of the plot for a vertical one
   */
  labelPosition?: 'start' | 'end';
  /** Band fill opacity (when y2 or x2 is set) */
  bandOpacity?: number;
}

interface HorizontalReferenceLineOptions extends ReferenceLineStyle {
  /** Horizontal reference at this y value */
  y?: number;
  /** Second y value — draws a shaded band between y and y2 */
  y2?: number;
  x?: never;
  x2?: never;
}

interface VerticalReferenceLineOptions extends ReferenceLineStyle {
  /**
   * Vertical reference at this x: a number on a numeric x axis, or a category
   * name on a categorical x axis
   */
  x: number | string;
  /**
   * Second x value — draws a shaded band between x and x2. On a categorical
   * x axis the band covers both categories whole.
   */
  x2?: number | string;
  y?: never;
  y2?: never;
}

/** A horizontal reference (`y`, `y2`) or a vertical one (`x`, `x2`). */
export type ReferenceLineOptions =
  HorizontalReferenceLineOptions | VerticalReferenceLineOptions;

/** The [low, high] of a scale domain, whichever order it runs in. */
function domainBounds(domain: readonly number[]): [number, number] {
  const [a, b] = [domain[0], domain[domain.length - 1]];
  return a <= b ? [a, b] : [b, a];
}

const inDomain = (v: number, [lo, hi]: [number, number]): boolean =>
  v >= lo && v <= hi;

const finite = (v: unknown): v is number =>
  typeof v === 'number' && Number.isFinite(v);

/**
 * The extent an automatic axis range includes for these options: only values
 * the mark can draw, with `y` read before `x` as the render does.
 */
function domainHintFor(options: ReferenceLineOptions): DomainHint | undefined {
  const [axis, a, b] =
    options.y != null
      ? (['y', options.y, options.y2] as const)
      : (['x', options.x, options.x2] as const);
  if (!finite(a)) {
    return undefined;
  }
  const end = finite(b) ? b : a;
  return {axis, lo: Math.min(a, end), hi: Math.max(a, end)};
}

/**
 * The pixel span a value owns on the x axis, or null when it has no position.
 * A number on a numeric axis owns one point. A category owns its step: its
 * band plus half the gap on each side, so ranges on adjacent categories meet.
 */
function xExtent(
  value: number | string,
  xScale: ChartScale,
): [number, number] | null {
  if (isBandScale(xScale)) {
    const bandStart = typeof value === 'string' ? xScale(value) : undefined;
    if (bandStart == null) {
      return null;
    }
    const center = bandStart + xScale.bandwidth() / 2;
    const halfStep = xScale.step() / 2;
    return [center - halfStep, center + halfStep];
  }
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return null;
  }
  const px = xScale(value);
  return Number.isFinite(px) ? [px, px] : null;
}

/**
 * Reference line or band annotation. Not a data series — renders at fixed values.
 *
 * @example
 * ```
 * series={[line('revenue'), referenceLine({y: 100, label: 'Target'})]}
 * series={[line('visitors'), referenceLine({x: 'Jun 10', x2: 'Jun 11', label: 'Outage'})]}
 * ```
 */
export function referenceLine(options: ReferenceLineOptions): SeriesDef {
  const color = options.color ?? dataVars['--color-data-neutral'];
  const strokeWidth = options.strokeWidth ?? 1;
  const strokeDasharray = options.strokeDasharray ?? '6 3';
  const label = options.label;
  const labelPosition = options.labelPosition ?? 'end';
  const bandOpacity = options.bandOpacity ?? 0.1;

  const def: SeriesDef = {
    type: 'referenceLine',
    key: `ref-${options.y ?? options.x ?? 'none'}`,
    dataKeys: [],
    layout: {},

    // No data points to resolve — this is a fixed annotation
    resolve() {
      return [];
    },

    render(_resolved, ctx) {
      // Only a labelled line reads the label metrics.
      return label ? (
        <WithAnnotationLabelMetrics>{draw}</WithAnnotationLabelMetrics>
      ) : (
        draw(UNLABELLED_METRICS)
      );

      function draw(metrics: AnnotationLabelMetrics) {
        const {width, height, xScale, yScale} = ctx;
        const labelW = annotationLabelWidth(label, metrics);
        const lineBox = metrics.lineBox;
        const gap = metrics.gap;
        const drawLabel = (box: Box | null) =>
          label && box && <AnnotationLabel box={box} text={label} />;
        const vline = (x: number, box: Box | null, key = 0) => {
          // A labelled line stops short of its label, so the dash never crosses
          // the text.
          let y1 = 0;
          let y2 = height;
          if (box && x >= box.x && x <= box.x + box.width) {
            if (labelPosition === 'end') {
              y1 = Math.min(height, box.y + box.height + gap);
            } else {
              y2 = Math.max(0, box.y - gap);
            }
          }
          return (
            <line
              key={key}
              x1={x}
              x2={x}
              y1={y1}
              y2={y2}
              stroke={color}
              strokeWidth={strokeWidth}
              strokeDasharray={strokeDasharray}
            />
          );
        };
        // A vertical reference's label sits at the top (`end`) or the bottom
        // (`start`) of the plot.
        const verticalLabelTop = clamp(
          labelPosition === 'end' ? 0 : height - lineBox,
          0,
          Math.max(0, height - lineBox),
        );

        // Horizontal reference line or band
        if (options.y != null) {
          if (!Number.isFinite(options.y)) {
            return null;
          }
          const py = yScale(options.y);
          if (!Number.isFinite(py)) {
            return null;
          }
          // The y scale's domain holds every counted reference value on an
          // automatic axis, so this test only removes values outside a fixed one.
          const yBounds = domainBounds(yScale.domain());
          // The label sits a gap above its line, or a gap below it where the
          // room above is less than its line box.
          const labelBox: Box | null = label
            ? {
                x: clamp(
                  labelPosition === 'end' ? width - labelW : 0,
                  0,
                  Math.max(0, width - labelW),
                ),
                y: clamp(
                  py - gap < lineBox ? py + gap : py - gap - lineBox,
                  0,
                  Math.max(0, height - lineBox),
                ),
                width: labelW,
                height: lineBox,
              }
            : null;
          const yLine = (y: number, key = 0) => (
            <line
              key={key}
              x1={0}
              x2={width}
              y1={y}
              y2={y}
              stroke={color}
              strokeWidth={strokeWidth}
              strokeDasharray={strokeDasharray}
            />
          );

          // Band mode: shaded region between y and y2
          if (options.y2 != null && Number.isFinite(options.y2)) {
            const lo = Math.min(options.y, options.y2);
            const hi = Math.max(options.y, options.y2);
            const visibleLo = Math.max(lo, yBounds[0]);
            const visibleHi = Math.min(hi, yBounds[1]);
            // Equal values keep their two coincident lines; a range the fixed
            // domain cuts to nothing, or only touches, draws nothing.
            if (visibleHi < visibleLo || (lo < hi && visibleHi === visibleLo)) {
              return null;
            }
            const top = Math.min(yScale(visibleLo), yScale(visibleHi));
            const bottom = Math.max(yScale(visibleLo), yScale(visibleHi));
            const edges = [options.y, options.y2].filter(v =>
              inDomain(v, yBounds),
            );
            return (
              <g>
                {
                  <rect
                    x={0}
                    y={top}
                    width={width}
                    height={bottom - top}
                    fill={color}
                    opacity={bandOpacity}
                  />
                }
                {edges.map((v, i) => yLine(yScale(v), i))}
                {drawLabel(labelBox)}
              </g>
            );
          }

          if (!inDomain(options.y, yBounds)) {
            return null;
          }
          return (
            <g>
              {yLine(py)}
              {drawLabel(labelBox)}
            </g>
          );
        }

        if (options.x != null) {
          const from = xExtent(options.x, xScale);
          if (from == null) {
            return null;
          }
          const to = options.x2 != null ? xExtent(options.x2, xScale) : null;
          if (
            process.env.NODE_ENV !== 'production' &&
            options.x2 != null &&
            to == null
          ) {
            warnOnce(
              'charts/referenceLine/x2-without-position',
              'referenceLine',
              'x2 has no position on this x axis, so only the line at x draws. ' +
                'A number places on a numeric x axis; a string names a category ' +
                'of a categorical x axis.',
              options.x2,
            );
          }
          let start: number;
          let end: number;
          let edges: number[];
          if (isBandScale(xScale)) {
            const center = (from[0] + from[1]) / 2;
            start = to != null ? Math.min(from[0], to[0]) : center;
            end = to != null ? Math.max(from[1], to[1]) : center;
            edges = [start, end];
          } else {
            // The x scale's domain holds every counted value on an automatic
            // axis. So this test removes only values outside a fixed domain.
            // A value in the inset for overhanging marks stays outside.
            const xBounds = domainBounds(xScale.domain());
            const a = options.x as number;
            const b = to != null ? (options.x2 as number) : a;
            const lo = Math.min(a, b);
            const hi = Math.max(a, b);
            const visibleLo = Math.max(lo, xBounds[0]);
            const visibleHi = Math.min(hi, xBounds[1]);
            if (visibleHi < visibleLo || (lo < hi && visibleHi === visibleLo)) {
              return null;
            }
            start = Math.min(xScale(visibleLo), xScale(visibleHi));
            end = Math.max(xScale(visibleLo), xScale(visibleHi));
            edges = [lo, hi].filter(v => inDomain(v, xBounds)).map(xScale);
          }

          // Equal ends fall through to the single line.
          if (end > start) {
            const visibleStart = Math.max(start, 0);
            const visibleEnd = Math.min(end, width);
            if (visibleEnd <= visibleStart) {
              return null;
            }
            edges = edges.filter(e => e >= 0 && e <= width);
            // The label needs its width plus a 2px inset on each side, and its
            // line box; when the plot is smaller, the range draws no label.
            const labelFits = width >= labelW + 4 && height >= lineBox;
            const labelBox: Box | null =
              label && labelFits
                ? {
                    x: clamp(
                      (visibleStart + visibleEnd) / 2 - labelW / 2,
                      2,
                      width - labelW - 2,
                    ),
                    y: verticalLabelTop,
                    width: labelW,
                    height: lineBox,
                  }
                : null;
            return (
              <g>
                {
                  <rect
                    x={visibleStart}
                    y={0}
                    width={visibleEnd - visibleStart}
                    height={height}
                    fill={color}
                    opacity={bandOpacity}
                  />
                }
                {edges.map((edge, i) => vline(edge, labelBox, i))}
                {drawLabel(labelBox)}
              </g>
            );
          }

          const px = (start + end) / 2;
          const labelBox: Box | null = label
            ? {
                x: clamp(px - labelW / 2, 0, Math.max(0, width - labelW)),
                y: verticalLabelTop,
                width: labelW,
                height: lineBox,
              }
            : null;
          return (
            <g>
              {vline(px, labelBox)}
              {drawLabel(labelBox)}
            </g>
          );
        }

        return null;
      }
    },
  };
  return withDomainHint(def, domainHintFor(options));
}
