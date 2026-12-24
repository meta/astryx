// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file marks/bar.tsx
 * @output Bar series — self-contained resolve + render
 * @position Standalone mark; chart root calls resolve() then render()
 *
 * Robust to missing/NaN values (bars with no finite height are skipped rather
 * than drawn at the baseline) and to degenerate bandwidths (grouped bar widths
 * are clamped to a non-negative value). Negative values grow downward from zero.
 * A bar rounds only its end away from the baseline, with the theme's inner
 * radius, unless the series passes its own radius. Each bar series reads the
 * theme's radius from its own hidden probe, so a chart without bars reads
 * nothing.
 */

import type {
  SeriesDef,
  ResolvedPoint,
  ColorAccessor,
  ChartValueFormat,
} from '../types';
import {useCallback, useContext} from 'react';
import type {ScaleBand, ScaleLinear} from 'd3-scale';
import * as stylex from '@stylexjs/stylex';
import {radiusVars} from '@astryxdesign/core/theme/tokens.stylex';
import {pointFill} from '../markColor';
import {barSlot} from '../utils';
import {useProbeMetric} from '../probeMetric';
import {ChartThemeCornerContext} from '../ChartContext';
import {timeInstant, timeScaleInfo} from '../timeScale';
import {barInGroup} from '../timeBars';

export type {ColorAccessor};

export interface BarOptions {
  color?: ColorAccessor;
  opacity?: number;
  /**
   * Corner radius in CSS pixels for the bar's end away from the baseline. A
   * finite value is clamped to 0 or more and capped at half the bar's width
   * and half its height. Without it, the corner is the theme's
   * `--radius-inner`, capped the same way and rounded down to a whole pixel.
   */
  radius?: number;
  stack?: string;
  group?: string;
  label?: string;
  /**
   * How this series' values read in the tooltip and the hidden data table.
   * It receives each value, empty values included, with the provider locale
   * and calendar. A `null` or `undefined` result reads "No data".
   */
  formatValue?: ChartValueFormat;
}

/** Clamp a user opacity into [0,1], falling back when it isn't a finite number. */
function clampOpacity(value: number | undefined, fallback: number): number {
  const n =
    typeof value === 'number' && Number.isFinite(value) ? value : fallback;
  return Math.min(1, Math.max(0, n));
}

/** True when every coordinate is finite — a NaN/Infinity would corrupt the path. */
function rectIsFinite(x: number, y: number, w: number, h: number): boolean {
  return (
    Number.isFinite(x) &&
    Number.isFinite(y) &&
    Number.isFinite(w) &&
    Number.isFinite(h)
  );
}

/**
 * The corner radius of a box `width` by `height`. A finite `explicit` radius
 * is capped at half the width and half the height. Otherwise the theme's
 * radius is capped the same way and rounded down, so each arc ends on a whole
 * pixel.
 */
export function cornerRadius(
  explicit: number | undefined,
  themeRadius: number,
  width: number,
  height: number,
): number {
  const cap = Math.max(0, Math.min(width / 2, height / 2));
  if (typeof explicit === 'number' && Number.isFinite(explicit)) {
    return Math.min(Math.max(0, explicit), cap);
  }
  if (!Number.isFinite(themeRadius)) {
    return 0;
  }
  // Band arithmetic can make a whole-pixel bar slightly narrower, such as
  // 7.999999999999999 px. The margin keeps that bar's radius at its whole pixel.
  return Math.floor(Math.min(Math.max(0, themeRadius), cap) + 1e-9);
}

/**
 * An SVG path for a bar. With `r` above 0, the two corners at the top
 * (`roundTop`) or at the bottom are quarter circles of radius `r`, and the
 * other two stay square. Draws nothing for a non-finite coordinate.
 */
function barPath(
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  roundTop: boolean,
): string {
  if (!rectIsFinite(x, y, w, h)) {
    return '';
  }
  if (!(r > 0)) {
    return `M${x},${y + h}V${y}H${x + w}V${y + h}Z`;
  }
  if (roundTop) {
    return (
      `M${x},${y + h}` +
      `V${y + r}A${r},${r} 0 0 1 ${x + r},${y}` +
      `H${x + w - r}A${r},${r} 0 0 1 ${x + w},${y + r}` +
      `V${y + h}Z`
    );
  }
  return (
    `M${x},${y}` +
    `V${y + h - r}A${r},${r} 0 0 0 ${x + r},${y + h}` +
    `H${x + w - r}A${r},${r} 0 0 0 ${x + w},${y + h - r}` +
    `V${y}Z`
  );
}

interface BarPathsProps {
  readonly seriesDef: SeriesDef;
  readonly resolved: readonly ResolvedPoint[];
  readonly data: readonly Record<string, unknown>[];
  readonly color: ColorAccessor | undefined;
  readonly opacity: number;
  readonly radius: number | undefined;
  readonly barWidth: number;
}

const styles = stylex.create({
  radiusProbe: {
    visibility: 'hidden',
  },
  // Its width is the theme's inner radius as the browser resolves it for the
  // chart, so a theme's radius multiplier and any override apply.
  radiusBox: {
    width: radiusVars['--radius-inner'],
    height: 0,
  },
});

/**
 * The theme's inner radius that a radius probe resolves to, in CSS pixels, or
 * 0 when it does not resolve to a length.
 */
function readInnerRadius(probe: Element): number {
  const box = probe.firstElementChild;
  const width = box ? Number.parseFloat(getComputedStyle(box).width) : NaN;
  return Number.isFinite(width) && width > 0 ? width : 0;
}

function sameRadius(a: number | undefined, b: number | undefined) {
  return a === b;
}

function BarPaths({
  seriesDef,
  resolved,
  data,
  color,
  opacity,
  radius,
  barWidth,
}: BarPathsProps) {
  // Until the probe is read, a series without its own radius draws only the
  // probe. The read runs when the probe attaches, before the browser paints,
  // so the first frame with bars already has the theme's corners.
  const themed = !(typeof radius === 'number' && Number.isFinite(radius));
  // Each read also goes to the chart. The tooltip's hover band then takes
  // the theme's corners, also after a theme change under a resting hover.
  const report = useContext(ChartThemeCornerContext)?.report;
  const read = useCallback(
    (probe: Element) => {
      const next = readInnerRadius(probe);
      if (next !== undefined && report) {
        report(next, (width, height) =>
          cornerRadius(undefined, next, width, height),
        );
      }
      return next;
    },
    [report],
  );
  const {value: innerRadius, probeRef} = useProbeMetric<number | undefined>(
    undefined,
    read,
    sameRadius,
  );
  const probe = (
    <g ref={probeRef} aria-hidden="true" {...stylex.props(styles.radiusProbe)}>
      <rect {...stylex.props(styles.radiusBox)} />
    </g>
  );
  const roundedEnds = seriesDef._roundedEnds;
  if (themed && innerRadius === undefined) {
    return <g opacity={opacity}>{probe}</g>;
  }
  return (
    <g opacity={opacity}>
      {probe}
      {resolved.map(p => {
        const d = data[p.dataIndex];
        if (
          !d ||
          !Number.isFinite(p.px) ||
          !Number.isFinite(p.py) ||
          !Number.isFinite(p.py0)
        ) {
          return null;
        }
        const fill = pointFill(seriesDef, color, d, p.dataIndex);
        const x = p.px - barWidth / 2;
        const y = Math.min(p.py, p.py0);
        const h = Math.max(0, Math.abs(p.py0 - p.py));
        const rounds = roundedEnds == null || roundedEnds[p.dataIndex] === true;
        const r = rounds
          ? cornerRadius(radius, innerRadius ?? 0, barWidth, h)
          : 0;
        return (
          <path
            key={p.dataIndex}
            d={barPath(x, y, barWidth, h, r, p.py <= p.py0)}
            fill={fill}
          />
        );
      })}
    </g>
  );
}

export function bar(dataKey: string, options: BarOptions = {}): SeriesDef {
  const color = options.color;
  const opacity = clampOpacity(options.opacity, 1);
  const radius = options.radius;

  let barWidth = 0;
  let barOffset = 0;

  const seriesDef: SeriesDef = {
    type: 'bar',
    key: dataKey,
    dataKeys: [dataKey],
    color: typeof color === 'string' ? color : undefined,
    label: options.label ?? dataKey,
    formatValue: options.formatValue,
    layout: {
      stack: options.stack,
      group: options.group,
      includeZero: true,
    },

    resolve(ctx, stackOffsets, groupInfo) {
      const {data, xKey, xScale, yScale} = ctx;
      const time = timeScaleInfo(xScale);
      if (time) {
        return resolveOnTime(time.barGroupWidth ?? 0, time.domain);
      }
      if (!('bandwidth' in xScale)) {
        return [];
      }

      const bandScale = xScale as ScaleBand<string>;
      const bw = bandScale.bandwidth();

      const slot = barSlot(bw, groupInfo?.index ?? 0, groupInfo?.count ?? 1);
      barWidth = slot.width;
      barOffset = slot.start;

      const points: ResolvedPoint[] = [];
      for (let i = 0; i < data.length; i++) {
        const d = data[i];
        // Unknown categories aren't in the band domain → NaN px so render skips
        // them rather than stacking phantom bars at the origin.
        const xBase = bandScale(String(d[xKey]));
        const px = xBase == null ? NaN : xBase + barOffset + barWidth / 2;

        let py: number;
        let py0: number;
        if (stackOffsets) {
          const offset = stackOffsets[i];
          py = offset ? yScale(offset.y1) : NaN;
          py0 = offset ? yScale(offset.y0) : NaN;
        } else {
          const raw = d[dataKey];
          const v = typeof raw === 'number' && Number.isFinite(raw) ? raw : NaN;
          py = yScale(v);
          py0 = yScale(0);
        }
        points.push({px, py, py0, dataIndex: i});
      }
      return points;

      /**
       * On a time axis each group centers on its row's instant. A row outside
       * the domain, a missing y and a slot with no width draw no bar, so they
       * get no position and are not inspected as bars.
       */
      function resolveOnTime(
        groupWidth: number,
        domain: readonly [number, number] | null,
      ): ResolvedPoint[] {
        const slot = barInGroup(
          groupWidth,
          groupInfo?.index ?? 0,
          groupInfo?.count ?? 1,
        );
        barWidth = slot.width;
        barOffset = slot.offset;
        const lo = domain ? Math.min(domain[0], domain[1]) : NaN;
        const hi = domain ? Math.max(domain[0], domain[1]) : NaN;
        const timePoints: ResolvedPoint[] = [];
        for (let i = 0; i < data.length; i++) {
          const d = data[i];
          const instant = timeInstant(d[xKey]);
          const raw = d[dataKey];
          const paints =
            barWidth > 0 &&
            typeof raw === 'number' &&
            Number.isFinite(raw) &&
            instant >= lo &&
            instant <= hi;
          const px = paints
            ? (xScale as ScaleLinear<number, number>)(instant) + barOffset
            : NaN;
          timePoints.push({px, ...barY(d, i), dataIndex: i});
        }
        return timePoints;
      }

      function barY(d: Record<string, unknown>, i: number) {
        if (stackOffsets) {
          const offset = stackOffsets[i];
          return {
            py: offset ? yScale(offset.y1) : NaN,
            py0: offset ? yScale(offset.y0) : NaN,
          };
        }
        const raw = d[dataKey];
        const v = typeof raw === 'number' && Number.isFinite(raw) ? raw : NaN;
        return {py: yScale(v), py0: yScale(0)};
      }
    },

    render(resolved, ctx) {
      if (!(barWidth > 0)) {
        return null;
      }
      return (
        <BarPaths
          seriesDef={seriesDef}
          resolved={resolved}
          data={ctx.data}
          color={color}
          opacity={opacity}
          radius={radius}
          barWidth={barWidth}
        />
      );
    },
  };

  return seriesDef;
}
