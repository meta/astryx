// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file ChartAxis.tsx (v2)
 * @input Chart context scales, axis presentation props, the provider locale
 *   and resolved calendar, and grapheme-safe text utilities
 * @output Renders an axis (top, right, bottom, left) using the chart's scales
 * @position Child of Chart v2; reads scales from chart context
 *
 * The axis edge line and tick marks are independently toggleable so callers
 * can compose: line-only, line + ticks, or line + ticks + grid (paired with
 * `<ChartGrid>`). To stay consistent with most charts, the bottom axis
 * draws its edge line by default and other positions don't.
 *
 * Without `formatTick`, a continuous tick shows `String(value)`, the shared
 * default value text, and a band tick shows its category. The default also
 * applies when `formatTick` returns `null` or `undefined`. Labels are
 * auto-thinned to the available width or height to avoid overlap.
 *
 * Ticks use CSS transitions for smooth sliding during streaming updates.
 */

import {useCallback, useMemo} from 'react';
import * as stylex from '@stylexjs/stylex';
import {useLocale} from '@astryxdesign/core';
import {useCalendarSystem} from '@astryxdesign/core/internal/calendar-system';
import {characterCount, truncateCharacters} from '@astryxdesign/core/utils';
import {colorVars, typeScaleVars} from '@astryxdesign/core/theme/tokens.stylex';
import {zeroBaselineProps} from './privateAttributes/zeroBaseline.stylex';
import {useChart} from './ChartContext';
import type {ChartValueFormat} from './types';
import {DEFAULT_TICK_COUNT, isBandScale} from './utils';
import {defaultValueText} from './valueText';
import type {ScaleLinear, ScaleTime} from 'd3-scale';

export interface ChartAxisProps {
  /** Which edge to render the axis on */
  position: 'top' | 'right' | 'bottom' | 'left';
  /** Show the entire axis, including its labels, ticks, and line. Default: `true`. */
  visible?: boolean;
  /** Number of ticks (approximate — d3 decides final count) */
  tickCount?: number;
  /**
   * Maximum number of tick labels to show. Leave unset to thin labels to fit
   * the axis width. A set value wins over that fit, so its labels can overlap
   * on a narrow chart. Labels are thinned to at most this many; the first and
   * last labels stay.
   */
  maxTicks?: number;
  /**
   * Tick text format. It receives the tick value, the provider locale, and
   * the calendar the provider resolves. A `null` or `undefined` result shows
   * the default tick text. `truncate` applies to the returned text.
   */
  formatTick?: ChartValueFormat;
  /** Truncate labels to this many user-perceived characters (appends "\u2026"). */
  truncate?: number;
  /** Enable smooth transitions for streaming (default: true) */
  animated?: boolean;
  /**
   * Show the axis edge line. Defaults to `true` for `position="bottom"`,
   * `false` otherwise. Forced to `true` when `showTicks` is enabled.
   * Pair with `<ChartGrid vertical />` and pass `showAxisLine` on the
   * corresponding side axis to keep the visual edge grounded.
   */
  showAxisLine?: boolean;
  /** Width of the axis line in CSS pixels. Does not affect tick marks. Default: `1`. */
  axisLineWidth?: number;
  /** Use the emphasized gridline color for a zero baseline, without changing its width. Default: `false`. */
  emphasizeZeroBaseline?: boolean;
  /** Show perpendicular tick marks at each tick label. Default: `false`. */
  showTicks?: boolean;
}

const styles = stylex.create({
  axisLine: {
    stroke: colorVars['--color-text-primary'],
  },
  zeroBaseline: {
    stroke: `var(--astryx-chart-grid-preview-stroke, ${colorVars['--color-border-emphasized']})`,
  },
  emphasizedZeroBaseline: {
    stroke: `var(--astryx-chart-grid-emphasized-preview-stroke, var(--astryx-chart-grid-preview-stroke, ${colorVars['--color-text-primary']}))`,
  },
  tickMark: {
    stroke: colorVars['--color-text-primary'],
    strokeWidth: 1,
  },
  tickLabel: {
    fill: colorVars['--color-text-secondary'],
    fontSize: typeScaleVars['--text-supporting-size'],
    fontWeight: typeScaleVars['--text-supporting-weight'],
    lineHeight: typeScaleVars['--text-supporting-leading'],
  },
  // SVG resolves `start` and `end` against the text's direction. The axis
  // edge is physical, so a left label ends at its tick and a right label
  // starts at it in both directions. The label text keeps the inherited
  // direction, so its characters keep their bidi order.
  leftLabel: {
    textAnchor: {default: 'end', ':dir(rtl)': 'start'},
  },
  rightLabel: {
    textAnchor: {default: 'start', ':dir(rtl)': 'end'},
  },
});

const TICK_SIZE = 6;
const TICK_LABEL_GAP = 8;

/**
 * Keeps at most `cap` ticks: every `step`-th tick from the first, plus the last
 * tick. The last tick is the end of the data (often the newest value), so it
 * must keep its label. It replaces the kept tick before it when that tick sits
 * closer than one step, so labels never come closer than the step allows.
 */
function thinTicks<T>(ticks: T[], cap: number): T[] {
  if (ticks.length <= cap) {
    return ticks;
  }
  if (cap < 2) {
    return ticks.slice(0, Math.max(0, cap));
  }
  const step = Math.ceil(ticks.length / cap);
  const last = ticks.length - 1;
  const kept = ticks.filter((_, i) => i % step === 0 && last - i >= step);
  kept.push(ticks[last]);
  return kept;
}

/**
 * Chart axis. Always draws tick labels; the axis edge line and tick marks
 * are independently toggleable. Pair with `<ChartGrid>` for grid lines.
 *
 * @example
 * ```
 * <ChartAxis position="bottom" />               // edge line + labels
 * <ChartAxis position="left" />                 // labels only (no edge line)
 * <ChartAxis position="left" showAxisLine showTicks />
 * ```
 */
export function ChartAxis({visible = true, ...props}: ChartAxisProps) {
  return visible ? <ChartAxisContent {...props} /> : null;
}

function ChartAxisContent({
  position,
  tickCount = DEFAULT_TICK_COUNT,
  maxTicks,
  formatTick,
  truncate,
  animated = true,
  showAxisLine = position === 'bottom',
  axisLineWidth = 1,
  emphasizeZeroBaseline = false,
  showTicks = false,
}: ChartAxisProps) {
  // Tick marks need an axis line to anchor against; force it on when ticks
  // are enabled so the two visuals stay coherent.
  const renderAxisLine = showAxisLine || showTicks;
  const {width, height, xScale, yScale, yBandScale} = useChart();
  const locale = useLocale();
  const calendar = useCalendarSystem(undefined, 'Chart');

  const isHorizontal = position === 'top' || position === 'bottom';
  // A categorical y-axis (e.g. heatmap rows) is exposed as `yBandScale`; prefer
  // it over the linear `yScale` so a left/right axis renders the row categories
  // (days) aligned to each band instead of meaningless value ticks.
  const scale = isHorizontal ? xScale : (yBandScale ?? yScale);

  // Sanitize the tick count before it reaches d3. `.ticks()` targets ~N ticks
  // and allocates an array that large, so a huge N throws `RangeError: Invalid
  // array length` and crashes the render; a non-finite or negative N would
  // otherwise blank the axis. Clamp to a sane integer (0 still means "no
  // ticks") and fall back to the default for invalid input.
  const safeTickCount =
    Number.isFinite(tickCount) && tickCount >= 0
      ? Math.min(Math.floor(tickCount), 1000)
      : 5;

  const format = useCallback(
    (value: unknown): string => {
      const str =
        formatTick?.(value, locale, calendar) ?? defaultValueText(value);
      if (!truncate) {
        return str;
      }
      const shortened = truncateCharacters(str, truncate, '');
      return shortened === str ? str : shortened + '\u2026';
    },
    [formatTick, locale, calendar, truncate],
  );

  const ticks = useMemo(() => {
    // Format each generated tick once so density and rendering share the same
    // grapheme-safe label instead of repeating consumer formatting/segmentation.
    let allTicks: {value: unknown; offset: number; label: string}[];
    if (isBandScale(scale)) {
      allTicks = scale.domain().map(d => ({
        value: d,
        offset: (scale(d) ?? 0) + scale.bandwidth() / 2,
        label: format(d),
      }));
    } else {
      const linearScale = scale as
        ScaleLinear<number, number> | ScaleTime<number, number>;
      allTicks = linearScale.ticks(safeTickCount).map(d => ({
        value: d,
        offset: linearScale(d as number & Date),
        label: format(d),
      }));
    }

    // Cap label count to avoid overlap. An explicit `maxTicks` always wins.
    // Otherwise derive a cap from the available space and label size so dense
    // axes don't smear into an unreadable blur: width ÷ widest-label for
    // horizontal (e.g. 30 daily categories), height ÷ line-height for vertical
    // (e.g. a categorical y-axis on a horizontal bar chart). Labels are then
    // thinned down to the cap; the first and last labels stay.
    let cap = maxTicks;
    if (cap == null && allTicks.length > 1) {
      if (isHorizontal && width > 0) {
        const widestChars = allTicks.reduce(
          (m, tick) => Math.max(m, characterCount(tick.label)),
          1,
        );
        const approxLabelPx = widestChars * 7 + 16;
        cap = Math.max(1, Math.floor(width / approxLabelPx));
      } else if (!isHorizontal && height > 0) {
        // ~12px glyph + breathing room keeps stacked labels from touching.
        cap = Math.max(1, Math.floor(height / 18));
      }
    }
    if (cap && allTicks.length > cap) {
      allTicks = thinTicks(allTicks, cap);
    }

    return allTicks;
  }, [scale, safeTickCount, maxTicks, isHorizontal, width, height, format]);

  const transform =
    position === 'bottom'
      ? `translate(0,${height})`
      : position === 'right'
        ? `translate(${width},0)`
        : undefined;

  // A bottom axis doubles as the zero guide when zero is at its edge or
  // inside the plot. Categorical Y has no numeric zero.
  const [yMin, yMax] = yScale.domain();
  const isZeroBaseline =
    position === 'bottom' && !yBandScale && yMin <= 0 && yMax > 0;
  const axisLineY = isZeroBaseline && yMin < 0 ? yScale(0) - height : 0;
  const resolvedAxisLineWidth =
    Number.isFinite(axisLineWidth) && axisLineWidth > 0 ? axisLineWidth : 1;
  const axisLineStyle = !isZeroBaseline
    ? styles.axisLine
    : emphasizeZeroBaseline
      ? styles.emphasizedZeroBaseline
      : styles.zeroBaseline;

  const tickTransition = animated
    ? 'transform 150ms linear, opacity 150ms ease'
    : undefined;

  return (
    <g transform={transform} role="group" aria-label={`${position} axis`}>
      {renderAxisLine && (
        <line
          x1={0}
          x2={isHorizontal ? width : 0}
          y1={isHorizontal ? axisLineY : 0}
          y2={isHorizontal ? axisLineY : height}
          strokeWidth={resolvedAxisLineWidth}
          {...(isZeroBaseline && zeroBaselineProps)}
          {...stylex.props(axisLineStyle)}
        />
      )}
      {ticks.map(({value, offset, label}) => {
        // Key off the raw tick value, not the formatted label: distinct ticks
        // can format (or truncate) to the same string and would collide as keys.
        const key = String(value);
        const isVisible = isHorizontal
          ? offset >= -10 && offset <= width + 10
          : offset >= -10 && offset <= height + 10;

        if (isHorizontal) {
          const y = position === 'bottom' ? TICK_SIZE : -TICK_SIZE;
          return (
            <g
              key={key}
              style={{
                transform: `translateX(${offset}px)`,
                transition: tickTransition,
                opacity: isVisible ? 1 : 0,
              }}>
              {showTicks && <line y2={y} {...stylex.props(styles.tickMark)} />}
              <text
                y={position === 'bottom' ? TICK_LABEL_GAP : -TICK_LABEL_GAP}
                dominantBaseline={
                  position === 'bottom' ? 'text-before-edge' : 'text-after-edge'
                }
                textAnchor="middle"
                {...stylex.props(styles.tickLabel)}>
                {label}
              </text>
            </g>
          );
        }
        // Vertical axis
        const x = position === 'left' ? -TICK_SIZE : TICK_SIZE;
        return (
          <g
            key={key}
            style={{
              transform: `translateY(${offset}px)`,
              transition: tickTransition,
              opacity: isVisible ? 1 : 0,
            }}>
            {showTicks && <line x2={x} {...stylex.props(styles.tickMark)} />}
            <text
              x={position === 'left' ? -TICK_LABEL_GAP : TICK_LABEL_GAP}
              dy="0.32em"
              {...stylex.props(
                styles.tickLabel,
                position === 'left' ? styles.leftLabel : styles.rightLabel,
              )}>
              {label}
            </text>
          </g>
        );
      })}
    </g>
  );
}
