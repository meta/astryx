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
 * applies when `formatTick` returns `null` or `undefined`. Continuous labels
 * are auto-thinned to the available width or height to avoid overlap.
 * Category labels wrap, shorten, rotate and, last, thin to fit
 * (`categoryLabelFit.ts`); the axis reports the room they need to Chart and
 * the targets that show a shortened label in full.
 *
 * Ticks use CSS transitions for smooth sliding during streaming updates.
 */

import {useCallback, useContext, useId, useMemo} from 'react';
import * as stylex from '@stylexjs/stylex';
import {useLocale} from '@astryxdesign/core';
import {useCalendarSystem} from '@astryxdesign/core/internal/calendar-system';
import {characterCount, truncateCharacters} from '@astryxdesign/core/utils';
import {
  borderVars,
  colorVars,
  spacingVars,
  typeScaleVars,
} from '@astryxdesign/core/theme/tokens.stylex';
import {cutTextDirection} from '@astryxdesign/core/internal/text-direction';
import {
  DEFAULT_LABEL_METRICS,
  estimatedLineBox,
  type LabelMetrics,
  planCategoryLabels,
  resolveMaxLabelLines,
  thinTicks,
  type CategoryLabelInput,
  type CategoryLabelPlan,
  type PlannedLabel,
} from './categoryLabelFit';
import {useChart} from './ChartContext';
import {
  ChartLabelRoomContext,
  sideBandCenters,
  type LabelTarget,
} from './labelRoom';
import {CategoryLabelTargetsInSvg} from './categoryLabelTargets';
import {readLabelMetrics, sameLabelMetrics} from './labelMetrics';
import {useProbeMetric} from './probeMetric';
import {chartAxisEdgeProps} from './privateAttributes/chartAxisEdge.stylex';
import type {ChartValueFormat} from './types';
import {isBandScale} from './utils';
import {defaultValueText} from './valueText';
import {generateTimeTicks, timeScaleInfo} from './timeScale';
import {planTimeLabels, type TimeLabel} from './timeLabels';
import type {ScaleLinear, ScaleTime} from 'd3-scale';

export interface ChartAxisProps {
  /** Which edge to render the axis on */
  position: 'top' | 'right' | 'bottom' | 'left';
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
  /**
   * Truncate labels to this many user-perceived characters (appends "\u2026").
   * On a category axis the label can then shorten further to fit, and a hover
   * or a tap shows the text before truncation in full.
   */
  truncate?: number;
  /**
   * The most lines a category label wraps to before it ends in an ellipsis.
   * Labels wrap only at word boundaries, and the room the chart gives the
   * labels can lower the limit. A value that is not a positive whole number
   * uses the default. Continuous axes keep one-line labels.
   * @default 2
   */
  maxLabelLines?: number;
  /** Enable smooth transitions for streaming (default: true) */
  animated?: boolean;
  /**
   * Show the axis edge line. Defaults to `true` for `position="bottom"`,
   * `false` otherwise. Forced to `true` when `showTicks` is enabled.
   * Pair with `<ChartGrid vertical />` and pass `showAxisLine` on the
   * corresponding side axis to keep the visual edge grounded.
   */
  showAxisLine?: boolean;
  /** Show perpendicular tick marks at each tick label. Default: `false`. */
  showTicks?: boolean;
}

const styles = stylex.create({
  axisLine: {
    stroke: colorVars['--color-border-emphasized'],
    strokeWidth: borderVars['--border-width'],
  },
  tickMark: {
    stroke: colorVars['--color-border-emphasized'],
    strokeWidth: borderVars['--border-width'],
  },
  labelType: {
    fontSize: typeScaleVars['--text-supporting-size'],
    fontWeight: typeScaleVars['--text-supporting-weight'],
    lineHeight: typeScaleVars['--text-supporting-leading'],
  },
  labelColor: {
    fill: colorVars['--color-text-secondary'],
  },
  topGap: {
    transform: `translateY(calc(-1 * ${spacingVars['--spacing-2']}))`,
  },
  bottomGap: {
    transform: `translateY(${spacingVars['--spacing-2']})`,
  },
  leftGap: {
    transform: `translateX(calc(-1 * ${spacingVars['--spacing-2']}))`,
  },
  rightGap: {
    transform: `translateX(${spacingVars['--spacing-2']})`,
  },
  metricProbe: {
    visibility: 'hidden',
  },
  gapAndLeading: {
    width: spacingVars['--spacing-2'],
    height: '1lh',
  },
  fontSize: {
    width: '1em',
    height: 1,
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
const CONTINUOUS_SIDE_LABEL_STEP = 18;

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
export function ChartAxis({
  position,
  tickCount = 5,
  maxTicks,
  formatTick,
  truncate,
  maxLabelLines,
  animated = true,
  showAxisLine = position === 'bottom',
  showTicks = false,
}: ChartAxisProps) {
  // Tick marks need an axis line to anchor against; force it on when ticks
  // are enabled so the two visuals stay coherent.
  const renderAxisLine = showAxisLine || showTicks;
  const {width, height, xScale, yScale, yBandScale, margin} = useChart();
  const labelRoom = useContext(ChartLabelRoomContext);
  const {value: metrics, probeRef} = useProbeMetric(
    DEFAULT_LABEL_METRICS,
    readLabelMetrics,
    sameLabelMetrics,
  );
  const axisId = useId();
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

  const category = useMemo(() => {
    if (!isBandScale(scale)) {
      return null;
    }
    const bandScale = scale;
    // Format each category once; the fit and the tooltip share the text.
    const values = scale.domain();
    const labels: CategoryLabelInput[] = values.map(d => {
      const fullText = formatTick?.(d, locale, calendar) ?? defaultValueText(d);
      const shortened = truncate
        ? truncateCharacters(fullText, truncate, '')
        : fullText;
      const truncated = shortened !== fullText;
      return {
        fullText,
        text: truncated ? shortened + '\u2026' : fullText,
        truncated,
        offset: (scale(d) ?? 0) + scale.bandwidth() / 2,
      };
    });
    const roomCap = labelRoom ? labelRoom.caps[position] : margin[position];
    // The planner clamps the line limit to the lines the room cap holds.
    const maxLines = resolveMaxLabelLines(maxLabelLines);
    const plan = isHorizontal
      ? planCategoryLabels({
          edge: position,
          labels,
          length: width,
          insetStart: margin.left,
          insetEnd: margin.right,
          roomCap,
          maxLines,
          maxTicks,
          locale,
          metrics,
        })
      : planSideLabels();
    function planSideLabels() {
      // A side axis plans its bands at the plot height Chart gives it, which
      // the top and bottom rooms do not change, so the rooms settle. The
      // drawn labels keep the drawn band centers.
      if (!labelRoom) {
        return planCategoryLabels({
          edge: position,
          labels,
          length: height,
          insetStart: margin.top,
          insetEnd: margin.bottom,
          roomCap,
          maxLines,
          maxTicks,
          locale,
          metrics,
        });
      }
      const planHeight = labelRoom.sidePlotHeight;
      const centers = sideBandCenters(bandScale, planHeight);
      return planCategoryLabels({
        edge: position,
        labels: labels.map((label, i) => ({...label, offset: centers[i]})),
        length: planHeight,
        insetStart: labelRoom.base.top,
        insetEnd: labelRoom.base.bottom,
        roomCap,
        maxLines,
        maxTicks,
        locale,
        metrics,
      });
    }
    return {values, labels, plan};
  }, [
    scale,
    formatTick,
    locale,
    calendar,
    truncate,
    labelRoom,
    position,
    margin,
    isHorizontal,
    maxLabelLines,
    width,
    height,
    maxTicks,
    metrics,
  ]);

  const labelTargets = useMemo(
    () =>
      category
        ? categoryTargets(
            category.plan,
            category.labels,
            position,
            axisId,
            metrics,
          )
        : [],
    [category, position, axisId, metrics],
  );

  // The axis reports its labels' room and targets when it commits, so Chart
  // applies the room before the chart paints. Unmounting removes the report.
  const reportRoom = useCallback(
    (node: SVGGElement | null) => {
      if (!node || !labelRoom || !category) {
        return;
      }
      const originX = margin.left + (position === 'right' ? width : 0);
      const originY = margin.top + (position === 'bottom' ? height : 0);
      labelRoom.store.set(axisId, {
        edge: position,
        room: category.plan.room,
        targets: labelTargets.map(target => ({
          ...target,
          box: {
            ...target.box,
            x: target.box.x + originX,
            y: target.box.y + originY,
          },
        })),
      });
      return () => labelRoom.store.remove(axisId);
    },
    [
      labelRoom,
      category,
      labelTargets,
      axisId,
      position,
      margin,
      width,
      height,
    ],
  );

  // A time x axis keeps one line per label and thins at calendar boundaries.
  const time = isHorizontal ? timeScaleInfo(xScale) : undefined;
  const timePlan = useMemo(() => {
    if (!time) {
      return null;
    }
    const {step, instants} = generateTimeTicks(
      time.domain,
      time.zone,
      tickCount,
    );
    const linear = xScale as ScaleLinear<number, number>;
    const offsets = instants.map(instant => linear(instant));
    const labels = step
      ? planTimeLabels({
          instants,
          step,
          zone: time.zone,
          locale,
          calendar,
          formatTick,
          truncate,
          offsets,
          length: width,
          insetStart: margin.left,
          insetEnd: margin.right,
          room: labelRoom ? labelRoom.base[position] : margin[position],
          maxTicks,
          metrics,
        })
      : [];
    return {instants, offsets, labels};
  }, [
    time,
    xScale,
    tickCount,
    locale,
    calendar,
    formatTick,
    truncate,
    width,
    margin,
    labelRoom,
    position,
    maxTicks,
    metrics,
  ]);

  const timeTargets = useMemo(
    () =>
      timePlan
        ? timeLabelTargets(
            timePlan.labels,
            timePlan.offsets,
            position,
            axisId,
            metrics,
          )
        : [],
    [timePlan, position, axisId, metrics],
  );

  // Shortened time labels report their targets; time labels take no room.
  const reportTimeTargets = useCallback(
    (node: SVGGElement | null) => {
      if (!node || !labelRoom || timeTargets.length === 0) {
        return;
      }
      const originY = margin.top + (position === 'bottom' ? height : 0);
      labelRoom.store.set(axisId, {
        edge: position,
        room: 0,
        targets: timeTargets.map(target => ({
          ...target,
          box: {
            ...target.box,
            x: target.box.x + margin.left,
            y: target.box.y + originY,
          },
        })),
      });
      return () => labelRoom.store.remove(axisId);
    },
    [labelRoom, timeTargets, axisId, position, margin, height],
  );

  const minSideHeight = labelRoom?.sidePlotHeight ?? height;
  const {ticks, canAlignHeading} = useMemo(() => {
    if (isBandScale(scale) || time) {
      return {ticks: [], canAlignHeading: false};
    }
    // Format each generated tick once so density and rendering share the same
    // grapheme-safe label instead of repeating consumer formatting/segmentation.
    const linearScale = scale as
      ScaleLinear<number, number> | ScaleTime<number, number>;
    let allTicks: {value: unknown; offset: number; label: string}[] =
      linearScale.ticks(safeTickCount).map(d => ({
        value: d,
        offset: linearScale(d as number & Date),
        label: format(d),
      }));

    // Cap label count to avoid overlap. An explicit `maxTicks` always wins.
    // Otherwise derive a cap from the available space and label size so dense
    // axes don't smear into an unreadable blur: width ÷ widest-label for
    // horizontal (e.g. 30 daily categories), height ÷ line-height for vertical
    // (e.g. a categorical y-axis on a horizontal bar chart). Labels are then
    // thinned down to the cap; the first and last labels stay.
    // The heading inset changes plot width, which can change how many lines
    // the horizontal labels need. Only a stable tick set may drive that inset.
    const canAlignHeading =
      !isHorizontal &&
      (maxTicks != null ||
        allTicks.length <=
          Math.max(1, Math.floor(minSideHeight / CONTINUOUS_SIDE_LABEL_STEP)));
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
        cap = Math.max(1, Math.floor(height / CONTINUOUS_SIDE_LABEL_STEP));
      }
    }
    if (cap && allTicks.length > cap) {
      allTicks = thinTicks(allTicks, cap);
    }

    return {ticks: allTicks, canAlignHeading};
  }, [
    scale,
    safeTickCount,
    maxTicks,
    isHorizontal,
    width,
    height,
    format,
    minSideHeight,
    time,
  ]);

  const transform =
    position === 'bottom'
      ? `translate(0,${height})`
      : position === 'right'
        ? `translate(${width},0)`
        : undefined;

  // For the bottom axis, draw the axis line at y=0 when the domain spans
  // negative values (so the axis line still represents zero, not the chart edge).
  const axisLineY = (() => {
    // Categorical y (e.g. heatmap rows): there is no meaningful zero, and the
    // linear yScale is degenerate — anchor the bottom edge line to the plot edge
    // so it frames the grid instead of cutting across the cells.
    if (position !== 'bottom' || yBandScale) {
      return 0;
    }
    const domain = yScale.domain();
    if (domain[0] < 0 && domain[1] > 0) {
      return yScale(0) - height;
    }
    return 0;
  })();

  const tickTransition = animated
    ? 'transform 150ms linear, opacity 150ms ease'
    : undefined;

  if (timePlan) {
    const y = position === 'bottom' ? TICK_SIZE : -TICK_SIZE;
    return (
      <g
        ref={reportTimeTargets}
        transform={transform}
        role="group"
        aria-label={`${position} axis`}>
        {renderAxisLine && (
          <line
            x1={0}
            x2={width}
            y1={axisLineY}
            y2={axisLineY}
            {...stylex.props(styles.axisLine)}
          />
        )}
        {timePlan.labels.length > 0 && (
          <g
            ref={probeRef}
            aria-hidden="true"
            {...stylex.props(styles.metricProbe, styles.labelType)}>
            <rect {...stylex.props(styles.gapAndLeading)} />
            <rect {...stylex.props(styles.fontSize)} />
          </g>
        )}
        {timePlan.labels.map(label => (
          <g
            key={timePlan.instants[label.index]}
            style={{
              transform: `translateX(${timePlan.offsets[label.index]}px)`,
              transition: tickTransition,
            }}>
            {showTicks && <line y2={y} {...stylex.props(styles.tickMark)} />}
            <text
              dominantBaseline={
                position === 'bottom' ? 'text-before-edge' : 'text-after-edge'
              }
              textAnchor="middle"
              direction={cutTextDirection(label.fullText).dir}
              {...stylex.props(
                styles.labelType,
                styles.labelColor,
                position === 'bottom' ? styles.bottomGap : styles.topGap,
              )}>
              {label.text}
            </text>
          </g>
        ))}
        <CategoryLabelTargetsInSvg targets={timeTargets} />
      </g>
    );
  }

  if (category) {
    return (
      <g
        ref={reportRoom}
        transform={transform}
        role="group"
        aria-label={`${position} axis`}>
        {renderAxisLine && (
          <line
            x1={0}
            x2={isHorizontal ? width : 0}
            y1={isHorizontal ? axisLineY : 0}
            y2={isHorizontal ? axisLineY : height}
            {...stylex.props(styles.axisLine)}
          />
        )}
        {category.labels.some(label => label.text.trim() !== '') && (
          <g
            ref={probeRef}
            aria-hidden="true"
            {...stylex.props(styles.metricProbe, styles.labelType)}>
            <rect {...stylex.props(styles.gapAndLeading)} />
            <rect {...stylex.props(styles.fontSize)} />
          </g>
        )}
        {category.plan.labels.map(label => {
          const value = category.values[label.index];
          const blankCategory =
            typeof value === 'string' && value.trim() === '';
          // A label that draws no glyph and has no tick mark needs no node,
          // so a format that returns empty text adds nothing per category.
          if (!showTicks && label.lines.length === 0 && !blankCategory) {
            return null;
          }
          return (
            <CategoryTick
              key={String(value)}
              label={label}
              input={category.labels[label.index]}
              blankCategory={blankCategory}
              position={position}
              angle={category.plan.angle}
              metrics={metrics}
              showTicks={showTicks}
              transition={tickTransition}
            />
          );
        })}
        <CategoryLabelTargetsInSvg targets={labelTargets} />
      </g>
    );
  }

  return (
    <g
      transform={transform}
      role="group"
      aria-label={`${position} axis`}
      {...chartAxisEdgeProps(
        canAlignHeading && (position === 'left' || position === 'right')
          ? position
          : undefined,
      )}>
      {renderAxisLine && (
        <line
          x1={0}
          x2={isHorizontal ? width : 0}
          y1={isHorizontal ? axisLineY : 0}
          y2={isHorizontal ? axisLineY : height}
          {...stylex.props(styles.axisLine)}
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
                dominantBaseline={
                  position === 'bottom' ? 'text-before-edge' : 'text-after-edge'
                }
                textAnchor="middle"
                {...stylex.props(
                  styles.labelType,
                  styles.labelColor,
                  position === 'bottom' ? styles.bottomGap : styles.topGap,
                )}>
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
              dy="0.32em"
              {...stylex.props(
                styles.labelType,
                styles.labelColor,
                position === 'left' ? styles.leftGap : styles.rightGap,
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

/** A label's own direction; undefined when it follows the page. */
type Direction = 'ltr' | 'rtl' | undefined;

/**
 * The anchor that puts a label's physical right end at its tick: `end` for
 * left-to-right text and `start` for right-to-left text. A label that
 * follows the page takes its anchor from the page's direction in CSS.
 */
function categoryLabelStyle(
  anchor: 'left' | 'right' | 'middle',
  direction: Direction,
) {
  return {
    ...stylex.props(
      styles.labelType,
      styles.labelColor,
      direction === undefined &&
        (anchor === 'right'
          ? styles.leftLabel
          : anchor === 'left' && styles.rightLabel),
    ),
    direction,
    textAnchor:
      anchor === 'middle'
        ? ('middle' as const)
        : direction === undefined
          ? undefined
          : (anchor === 'right') === (direction === 'rtl')
            ? ('start' as const)
            : ('end' as const),
  };
}

function CategoryTick({
  label,
  input,
  blankCategory,
  position,
  angle,
  metrics,
  showTicks,
  transition,
}: {
  label: PlannedLabel;
  input: CategoryLabelInput;
  /** Whether the raw category is a blank string. */
  blankCategory: boolean;
  position: ChartAxisProps['position'];
  angle: number;
  metrics: LabelMetrics;
  showTicks: boolean;
  transition: string | undefined;
}) {
  const isHorizontal = position === 'top' || position === 'bottom';
  // The full text decides the direction, by Core's rule for a label that
  // cuts its own text: no right-to-left letter reads left to right, only
  // right-to-left letters read right to left, and mixed scripts follow the
  // page. A shortened label keeps its ellipsis at the end of its text.
  const direction = cutTextDirection(input.fullText).dir;
  const {lines} = label;
  const tickMark = isHorizontal ? (
    <line
      y2={position === 'bottom' ? TICK_SIZE : -TICK_SIZE}
      {...stylex.props(styles.tickMark)}
    />
  ) : (
    <line
      x2={position === 'left' ? -TICK_SIZE : TICK_SIZE}
      {...stylex.props(styles.tickMark)}
    />
  );
  return (
    <g
      style={{
        transform: isHorizontal
          ? `translateX(${input.offset}px)`
          : `translateY(${input.offset}px)`,
        transition,
      }}>
      {showTicks && tickMark}
      {/* A blank raw category keeps a label element, which draws nothing; a
          label with no room has none. */}
      {(lines.length > 0 ||
        (blankCategory && input.fullText.trim() === '')) && (
        <CategoryText
          lines={lines.length > 0 ? lines : [input.fullText]}
          position={position}
          angle={angle}
          metrics={metrics}
          direction={direction}
        />
      )}
    </g>
  );
}

function CategoryText({
  lines,
  position,
  angle,
  metrics: {gap, lineHeight},
  direction,
}: {
  lines: readonly string[];
  position: ChartAxisProps['position'];
  angle: number;
  metrics: LabelMetrics;
  direction: Direction;
}) {
  if (angle > 0) {
    // Bottom labels turn down and left; top labels turn up and left.
    const transform =
      position === 'bottom'
        ? `translate(0,${gap}) rotate(${-angle})`
        : `translate(0,${-gap}) rotate(${angle})`;
    return (
      <text
        transform={transform}
        dominantBaseline="central"
        {...categoryLabelStyle('right', direction)}>
        {lines[0]}
      </text>
    );
  }
  const span = (lines.length - 1) * lineHeight;
  const isSide = position === 'left' || position === 'right';
  const x = position === 'left' ? -gap : position === 'right' ? gap : 0;
  const y = isSide ? -span / 2 : position === 'top' ? -gap - span : gap;
  return (
    <text
      x={x}
      y={y}
      dominantBaseline={
        isSide
          ? 'central'
          : position === 'top'
            ? 'text-after-edge'
            : 'text-before-edge'
      }
      {...categoryLabelStyle(
        position === 'left'
          ? 'right'
          : position === 'right'
            ? 'left'
            : 'middle',
        direction,
      )}>
      {lines.length === 1
        ? lines[0]
        : lines.map((line, i) => (
            <tspan key={i} x={x} dy={i === 0 ? undefined : lineHeight}>
              {line}
            </tspan>
          ))}
    </text>
  );
}

/**
 * The targets of the shortened labels that draw a glyph, in the axis's own
 * coordinates: each covers its label's estimated box and turns with it.
 */
function categoryTargets(
  plan: CategoryLabelPlan,
  labels: readonly CategoryLabelInput[],
  position: ChartAxisProps['position'],
  axisId: string,
  {gap, fontSize, lineHeight}: LabelMetrics,
): LabelTarget[] {
  const lineBox = estimatedLineBox(fontSize);
  const targets: LabelTarget[] = [];
  for (const label of plan.labels) {
    if (!label.shortened || label.lines.length === 0) {
      continue;
    }
    const input = labels[label.index];
    const n = label.lines.length;
    const key = `${axisId}-${label.index}`;
    const w = label.width;
    if (plan.angle > 0) {
      const y = (position === 'bottom' ? gap : -gap) - lineBox / 2;
      targets.push({
        key,
        box: {x: input.offset - w, y, width: w, height: lineBox},
        rotation: {
          angle: position === 'bottom' ? -plan.angle : plan.angle,
          originX: w,
          originY: lineBox / 2,
        },
        text: input.fullText,
      });
      continue;
    }
    const blockHeight = (n - 1) * lineHeight + lineBox;
    if (position === 'bottom' || position === 'top') {
      const y = position === 'bottom' ? gap : -gap - blockHeight;
      targets.push({
        key,
        box: {x: input.offset - w / 2, y, width: w, height: blockHeight},
        text: input.fullText,
      });
      continue;
    }
    targets.push({
      key,
      box: {
        x: position === 'left' ? -gap - w : gap,
        y: input.offset - blockHeight / 2,
        width: w,
        height: blockHeight,
      },
      text: input.fullText,
    });
  }
  return targets;
}

/**
 * The targets of the shortened time labels, in the axis's own coordinates:
 * each covers its label's estimated one-line box.
 */
function timeLabelTargets(
  labels: readonly TimeLabel[],
  offsets: readonly number[],
  position: ChartAxisProps['position'],
  axisId: string,
  {gap, fontSize}: LabelMetrics,
): LabelTarget[] {
  const lineBox = estimatedLineBox(fontSize);
  return labels
    .filter(label => label.shortened)
    .map(label => ({
      key: `${axisId}-t${label.index}`,
      box: {
        x: offsets[label.index] - label.width / 2,
        y: position === 'bottom' ? gap : -gap - lineBox,
        width: label.width,
        height: lineBox,
      },
      text: label.fullText,
    }));
}
