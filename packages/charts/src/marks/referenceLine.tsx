// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file marks/referenceLine.tsx
 * @output Horizontal or vertical reference line/band annotation. Labels are
 *   clamped to stay fully inside the plot (which is clipped) for both
 *   orientations, and a value with no position renders nothing. A number
 *   places on a numeric x axis; a string names a category on a categorical
 *   one, and an x range covers its categories whole.
 */

import {warnOnce} from '@astryxdesign/core/utils';
import type {ChartScale, SeriesDef} from '../types';
import {isBandScale} from '../utils';
import {isInDateRange, timeScaleInfo} from '../timeScale';
import {withDomainHint, type DomainHint} from '../domainHint';
import {AnnotationLabel, BADGE_H, clamp, labelWidth} from './annotationLabel';

// Bundlers replace this value at build time, so production drops the warning
// text. The declaration lets a product without Node's types type-check it.
declare const process: {readonly env: {readonly NODE_ENV?: string}};

interface ReferenceLineStyle {
  /** Line/band color */
  color?: string;
  /** Stroke width (for lines) */
  strokeWidth?: number;
  /** Dash pattern */
  strokeDasharray?: string;
  /** Text label */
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
  return {
    axis,
    lo: Math.min(a, end),
    hi: Math.max(a, end),
    ends: finite(b) ? [a, b] : [a],
  };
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
  const time = timeScaleInfo(xScale);
  if (time && (time.domain == null || !isInDateRange(value))) {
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
  const color = options.color ?? 'var(--color-border-emphasized)';
  const strokeWidth = options.strokeWidth ?? 1;
  const strokeDasharray = options.strokeDasharray ?? '6 3';
  const label = options.label;
  const labelPosition = options.labelPosition ?? 'end';
  const bandOpacity = options.bandOpacity ?? 0.1;

  const textW = labelWidth(label);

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
      const {width, height, xScale, yScale} = ctx;
      // Keep the badge fully inside the (clipped) plot on both axes.
      const bxMax = width - textW - 2;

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
        const desiredBx = labelPosition === 'end' ? bxMax : 2;
        const bx = clamp(desiredBx, 2, bxMax);
        const labelTopY = clamp(py - BADGE_H / 2, 0, height - BADGE_H);
        const badge = label && (
          <AnnotationLabel
            x={bx}
            topY={labelTopY}
            width={textW}
            color={color}
            text={label}
          />
        );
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
              <rect
                x={0}
                y={top}
                width={width}
                height={bottom - top}
                fill={color}
                opacity={bandOpacity}
              />
              {edges.map((v, i) => yLine(yScale(v), i))}
              {badge}
            </g>
          );
        }

        if (!inDomain(options.y, yBounds)) {
          return null;
        }
        return (
          <g>
            {yLine(py)}
            {badge}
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
        const labelTopY = clamp(
          labelPosition === 'end' ? 4 : height - BADGE_H - 4,
          0,
          height - BADGE_H,
        );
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
          // The badge needs its width plus a 2px inset on each side, and its
          // full height; when the plot is smaller, the range draws no badge.
          const badgeFits = bxMax >= 2 && height >= BADGE_H;
          const bx = clamp(
            (visibleStart + visibleEnd) / 2 - textW / 2,
            2,
            bxMax,
          );
          return (
            <g>
              <rect
                x={visibleStart}
                y={0}
                width={visibleEnd - visibleStart}
                height={height}
                fill={color}
                opacity={bandOpacity}
              />
              {edges.map((edge, i) => (
                <line
                  key={i}
                  x1={edge}
                  x2={edge}
                  y1={0}
                  y2={height}
                  stroke={color}
                  strokeWidth={strokeWidth}
                  strokeDasharray={strokeDasharray}
                />
              ))}
              {label && badgeFits && (
                <AnnotationLabel
                  x={bx}
                  topY={labelTopY}
                  width={textW}
                  color={color}
                  text={label}
                />
              )}
            </g>
          );
        }

        const px = (start + end) / 2;
        const bx = clamp(px - textW / 2, 2, bxMax);
        return (
          <g>
            <line
              x1={px}
              x2={px}
              y1={0}
              y2={height}
              stroke={color}
              strokeWidth={strokeWidth}
              strokeDasharray={strokeDasharray}
            />
            {label && (
              <AnnotationLabel
                x={bx}
                topY={labelTopY}
                width={textW}
                color={color}
                text={label}
              />
            )}
          </g>
        );
      }

      return null;
    },
  };
  return withDomainHint(def, domainHintFor(options));
}
