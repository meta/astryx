// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Chart.tsx (v2)
 * @input Data, scale configuration, series definitions, optional chrome, and root DOM props
 * @output Root chart — coordinates layout, rendering, and events
 * @position Top-level; delegates everything to series configs and interaction slots
 *
 * The chart root delegates drawing to each series. It knows only which marks
 * are utility marks, and runs the link resolver that `follow()` installs. It:
 *   1. Runs the layout engine (scales + stacking + grouping)
 *   2. Calls each series' resolve() and render() methods
 *   3. Provides a single event layer for interaction children
 *
 * Accessibility: the svg is exposed as a named image (role="img"; `title` or a
 * derived default as aria-label). Its description is the subtitle, then each
 * axis title's entry. Small datasets are mirrored in a visually hidden data
 * table for screen reader users; above 100 cells a summary replaces it.
 */

'use client';

import {
  type ReactNode,
  type Ref,
  useId,
  useMemo,
  useRef,
  useState,
  useCallback,
  useLayoutEffect,
  useSyncExternalStore,
} from 'react';
import type {
  ChartValueFormat,
  ResolvedPoint,
  SeriesDef,
  YBaseline,
} from './types';
import type {ChartContext, ChartMargin, ChartPointerEvent} from './types';
import {computeLayout} from './layout';
import {
  buildNearestX,
  needsIndex,
  scanNearestX,
  type NearestX,
} from './nearestX';
import {
  ChartPointModeContext,
  ChartProvider,
  ChartThemeCornerContext,
  ChartValueTextContext,
  type ChartPointerInput,
  type ChartThemeCornerValue,
} from './ChartContext';
import {
  Text,
  VStack,
  HStack,
  VisuallyHidden,
  useLocale,
  type BaseProps,
} from '@astryxdesign/core';
import {useDevWarning, useMergedRefs} from '@astryxdesign/core/hooks';
import {useCalendarSystem} from '@astryxdesign/core/internal/calendar-system';
import {
  registerEnglishFallback,
  useComponentTranslator,
} from '@astryxdesign/core/internal/component-translator';
import {cutTextDirection} from '@astryxdesign/core/internal/text-direction';
import {mergeProps, observeResize} from '@astryxdesign/core/utils';
import {spacingVars} from '@astryxdesign/core/theme/tokens.stylex';
import * as stylex from '@stylexjs/stylex';
import {ChartLegend, type ChartLegendProps} from './ChartLegend';
import {deriveLegendItems} from './legend';
import {ChartTooltip, type ChartTooltipProps} from './ChartTooltip';
import {useChartColors} from './useChartColors';
import {formatList} from './formatters';
import {isUtilityMarkType} from './types';
import {linkHook, type MarkLinks} from './marks/linkHook';
import {
  formatValueText,
  formatXText,
  MAX_TABLE_CELLS,
  type ValueTextContext,
} from './valueText';
import {
  addTitleAllowance,
  AxisTitles,
  AxisTitleTargets,
  axisTitleEntries,
  fitAxisTitles,
} from './axisTitle';
import {getChartSideAxes} from './privateAttributes/chartAxisEdge.stylex';
import {isBandScale, whenIdle, xPixel} from './utils';
import {readHeatmapTables} from './marks/heatmapHook';
import {timeInstant, timeScaleInfo} from './timeScale';
import {timeValueFormat} from './timeFields';
import {pickTimeBarRow, type TimeBarGroup} from './timeBars';
import type {LayoutResult} from './layout';
import {CategoryLabelTargetLayer} from './categoryLabelTargets';
import {
  applyLabelRooms,
  ChartLabelRoomContext,
  createLabelRoomStore,
  getNoRooms,
  getNoTargets,
  labelRoomCaps,
  sideAxisPlotHeight,
  type ChartLabelRoomValue,
  type LabelRoomStore,
} from './labelRoom';
import english from './i18n/generated-english/Chart.generated';

registerEnglishFallback(english);

export interface ChartProps extends BaseProps<HTMLDivElement> {
  /** Ref forwarded to the root chart container. */
  ref?: Ref<HTMLDivElement>;
  /** Rows to visualize. Each row may contain the x field and one or more series fields. */
  data: Record<string, unknown>[];
  /** Field name read from each data row for the shared x scale. */
  xKey: string;
  /**
   * How the value under `xKey` reads in the tooltip heading and the hidden
   * data table's row headers. It receives each x value, empty values
   * included, with the provider locale and calendar. A `null` or `undefined`
   * result reads "No data". Without it, a present x value reads
   * `String(value)`.
   */
  formatXValue?: ChartValueFormat;
  /** Mark definitions rendered against the chart's shared scales. */
  series: SeriesDef[];
  /** Chart height in CSS pixels. Non-finite and negative values resolve to 0. @default 300 */
  height?: number;
  /**
   * Partial plot inset override in CSS pixels. It is the base inset: an edge
   * with an axis title adds the title's room outside it.
   */
  margin?: Partial<ChartMargin>;
  /** How the y-domain is derived when `yDomain` is not set. @default 'auto' */
  yBaseline?: YBaseline;
  /** Explicit y-domain [min, max]. Authoritative — disables baseline/headroom. */
  yDomain?: [number, number];
  /**
   * Explicit x-domain [min, max] for numeric/linear x. Honored even when `data`
   * is empty (stable streaming window). Ignored for categorical (band) scales.
   */
  xDomain?: [number, number];
  /**
   * `'time'` places each row at its instant on the x axis, so the distance
   * between rows follows elapsed time and the ticks fall on calendar steps.
   * x values are `Date` objects or epoch milliseconds; date strings are not
   * parsed. Bars sit at their instants, sized from the closest pair of
   * instants. Series with categorical rows, such as `heatmapGL`, draw
   * nothing on a time axis. Without it, Chart picks the x scale from the
   * data as before.
   */
  xScaleType?: 'time';
  /**
   * The timezone of a time axis's tick boundaries and default tick text:
   * the viewer's local timezone, or UTC. It does nothing without
   * `xScaleType="time"`.
   * @default 'local'
   */
  timezoneID?: 'local' | 'UTC';
  /** Grid content rendered behind the series, normally `ChartGrid`. */
  grid?: ReactNode;
  /** Axis content rendered after the series, normally one or more `ChartAxis` elements. */
  axes?: ReactNode;
  /** Show the derived legend, or configure its items and layout. @default false */
  legend?: boolean | ChartLegendProps;
  /** Show the grouped pointer tooltip, or configure its presentation. @default false */
  tooltip?: boolean | Omit<ChartTooltipProps, 'series'>;
  /** Interaction overlays rendered above the pointer-capture layer. */
  interactions?: ReactNode;
  /** Additional SVG content rendered after the built-in tooltip. */
  children?: ReactNode;
  /** Visible chart heading and accessible name for the SVG image. */
  title?: string;
  /** Visible supporting text and accessible description for the SVG image. */
  subtitle?: string;
  /**
   * What the bottom axis measures, such as "Month". It draws centered below
   * the plot, in one line of room that the chart adds outside the bottom
   * inset, and the chart's accessible description reads it in full after the
   * subtitle. The chart estimates the title's width: a title longer than the
   * plot is wide ends in an ellipsis, and a hover or a tap shows it in full in
   * a tooltip. A keyboard cannot open that tooltip, and a plot too narrow for
   * one character and the ellipsis draws no title text. An empty string adds
   * no title.
   */
  bottomAxisTitle?: string;
  /**
   * What the left axis measures, such as "Revenue (USD)". It draws rotated to
   * read bottom to top, centered beside the plot, in one line of room that the
   * chart adds outside the left inset, and the chart's accessible description
   * reads it in full after the bottom title. The chart estimates the title's
   * width: a title longer than the plot is tall ends in an ellipsis, and a
   * hover or a tap shows it in full in a tooltip. A keyboard cannot open that
   * tooltip, and a plot too short for one character and the ellipsis draws no
   * title text. An empty string adds no title.
   */
  leftAxisTitle?: string;
}

const DEFAULT_MARGIN: ChartMargin = {top: 24, right: 24, bottom: 32, left: 48};

type TitleLabelInset = {edge: 'left' | 'right'; value: number};

function insetForTitleLabels(
  heading: HTMLElement,
  svg: SVGSVGElement,
  axes: readonly SVGGElement[],
  edge: TitleLabelInset['edge'],
  currentInset: number,
  plotAreaWidth: number,
  cap: number,
): TitleLabelInset | null {
  const scale = svg.getBoundingClientRect().width / plotAreaWidth;
  if (!Number.isFinite(scale) || scale <= 0) {
    return null;
  }
  const titleEdge = heading.getBoundingClientRect()[edge];
  let outmost = edge === 'left' ? Infinity : -Infinity;
  for (const axis of axes) {
    for (const label of axis.querySelectorAll('text')) {
      if (label.parentElement?.style.opacity === '0') {
        continue;
      }
      const box = label.getBoundingClientRect();
      if (box.width > 0) {
        outmost =
          edge === 'left'
            ? Math.min(outmost, box.left)
            : Math.max(outmost, box.right);
      }
    }
  }
  if (!Number.isFinite(outmost)) {
    return null;
  }
  const shift = edge === 'left' ? titleEdge - outmost : outmost - titleEdge;
  const inset = currentInset + shift / scale;
  // Snap the measured outcome so subpixel layout cannot keep changing it.
  const value = Math.min(cap, Math.max(0, Math.round(inset * 64) / 64));
  return {edge, value};
}

const styles = stylex.create({
  container: {
    width: '100%',
  },
  title: {
    marginBlockEnd: spacingVars['--spacing-4'],
  },
  chartArea: {
    flex: 1,
    minWidth: 0,
    overflow: 'clip',
  },
  reservedHeight: (height: number) => ({
    height,
  }),
  plotAnchor: (anchorName: string) => ({
    anchorName,
  }),
});

type MeasureTarget = 'root' | 'chartArea';

interface MeasuredWidth {
  target: MeasureTarget;
  width: number;
}

/**
 * Reports the content-box width of the chart root on each resize. The root
 * has its own observer: an app can observe the root through the forwarded
 * ref with the shared resize observer, and the shared observer gives no first
 * notification to a second subscriber of an element it already observes. On
 * the shared observer, the plot would then wait for the next resize.
 */
function observeRootWidth(
  element: Element,
  onWidth: (width: number) => void,
): () => void {
  const observer = new ResizeObserver(entries => {
    const entry = entries[0];
    if (entry) {
      onWidth(entry.contentRect.width);
    }
  });
  observer.observe(element);
  return () => observer.disconnect();
}

/**
 * Reports the content-box width of the chart area on each resize, through the
 * shared resize observer. Only Chart observes this element.
 */
function observeChartAreaWidth(
  element: Element,
  onWidth: (width: number) => void,
): () => void {
  return observeResize(element, entry => {
    // The call made on registration carries no size. The browser's first
    // notification after layout brings the first width.
    if (entry.contentRect) {
      onWidth(entry.contentRect.width);
    }
  });
}

// Bundlers replace this value at build time. The declaration lets a product
// without Node's types type-check this file.
declare const process: {readonly env: {readonly NODE_ENV?: string}};

// Each kind of mark gets one hook call, so each kind warns once per mount.
// The build fixes which function runs, so every render calls the same hooks.
// Production builds drop the development function and its text.
const useTimeAxisWarnings: (
  isTime: boolean,
  hasTimezone: boolean,
  excluded: readonly string[],
) => void =
  process.env.NODE_ENV !== 'production'
    ? function useTimeAxisWarningsInDevelopment(isTime, hasTimezone, excluded) {
        useDevWarning(
          'Chart',
          'timezoneID has no effect without xScaleType="time".',
          !isTime && hasTimezone,
        );
        useDevWarning(
          'Chart',
          `A time x axis draws no series with categorical rows: ${excluded.join(', ')}.`,
          isTime && excluded.length > 0,
        );
      }
    : function skipTimeAxisWarnings() {};

const useLinkWarnings: (markLinks: MarkLinks | undefined) => void =
  process.env.NODE_ENV !== 'production'
    ? function useLinkWarningsInDevelopment(markLinks) {
        const bandLinkWarning = markLinks?.warnings.get('band');
        useDevWarning('Chart', bandLinkWarning ?? '', bandLinkWarning != null);
        const errorBarLinkWarning = markLinks?.warnings.get('errorBar');
        useDevWarning(
          'Chart',
          errorBarLinkWarning ?? '',
          errorBarLinkWarning != null,
        );
      }
    : function skipLinkWarnings() {};

/**
 * Holds the bars' theme corner for the hover band. The state lives here, not
 * in Chart, so a report re-renders only the context's readers. This scope's
 * children are Chart's elements, which React keeps as they are.
 */
function ChartThemeCornerScope({children}: {children: ReactNode}) {
  // The state is the context value: `report` keeps its identity, and the
  // value changes only when a bar series reads another radius.
  const [value, setValue] = useState<ChartThemeCornerValue>(() => ({
    corner: undefined,
    report: (radius, corner) =>
      setValue(current =>
        current.radius === radius ? current : {...current, radius, corner},
      ),
  }));
  return (
    <ChartThemeCornerContext.Provider value={value}>
      {children}
    </ChartThemeCornerContext.Provider>
  );
}

/**
 * Renders several series against one responsive x/y coordinate system.
 *
 * @example
 * ```
 * <Chart
 *   data={monthlyRevenue}
 *   xKey="month"
 *   series={[bar('revenue'), line('trend')]}
 *   title="Monthly revenue"
 *   grid={<ChartGrid horizontal />}
 *   axes={<><ChartAxis position="bottom" /><ChartAxis position="left" /></>}
 *   legend
 *   tooltip
 * />
 * ```
 */
export function Chart({
  data,
  xKey,
  formatXValue,
  series: seriesProp,
  height = 300,
  margin: marginOverride,
  yBaseline,
  yDomain,
  xDomain,
  xScaleType,
  timezoneID,
  grid,
  axes,
  legend,
  tooltip,
  interactions,
  children,
  title,
  subtitle,
  bottomAxisTitle,
  leftAxisTitle,
  ref,
  xstyle,
  className,
  style,
  ...rest
}: ChartProps) {
  const chartId = useId();
  const descId = `${chartId}-desc`;
  // useId() can contain ':' which is invalid in an SVG url(#id) reference.
  const clipId = `plot-${chartId.replace(/:/g, '')}`;
  const containerRef = useRef<HTMLDivElement>(null);
  const mergedContainerRef = useMergedRefs(containerRef, ref);
  const svgRef = useRef<SVGSVGElement>(null);
  const titleRef = useRef<HTMLDivElement>(null);
  const [titleLabelInset, setTitleLabelInset] =
    useState<TitleLabelInset | null>(null);
  const t = useComponentTranslator();
  const locale = useLocale();
  const calendar = useCalendarSystem(undefined, 'Chart');
  const noDataText = t('@astryx.chart.noData');
  const isTimeAxis = xScaleType === 'time';
  const timeXFormat = useMemo(
    () =>
      isTimeAxis && formatXValue == null
        ? timeValueFormat(
            data
              .map(row => timeInstant(row[xKey]))
              .filter(instant => Number.isFinite(instant)),
            timezoneID === 'UTC' ? 'UTC' : 'local',
            locale,
          )
        : undefined,
    [isTimeAxis, formatXValue, data, xKey, timezoneID, locale],
  );
  const textContext = useMemo<ValueTextContext>(
    () => ({noDataText, locale, calendar, timeXFormat}),
    [noDataText, locale, calendar, timeXFormat],
  );
  const pointerHandlers = useRef<Set<(e: ChartPointerEvent) => void>>(
    new Set(),
  );

  // A time axis removes series with categorical rows before any derivation.
  const series = useMemo(
    () =>
      isTimeAxis
        ? seriesProp.filter(mark => mark.layout.yBandKey == null)
        : seriesProp,
    [seriesProp, isTimeAxis],
  );
  const excludedTypes = isTimeAxis
    ? [
        ...new Set(
          seriesProp
            .filter(mark => mark.layout.yBandKey != null)
            .map(mark => mark.type),
        ),
      ]
    : [];
  useTimeAxisWarnings(isTimeAxis, timezoneID != null, excludedTypes);

  const legendConfig = legend === true ? {} : legend || null;
  const legendPosition = legendConfig?.position ?? 'bottom';
  const isLegendHorizontal =
    legendPosition === 'start' || legendPosition === 'end';
  const hasSideLegend = legendConfig != null && isLegendHorizontal;

  // The plot takes the width of the element that holds the svg. That is the
  // root, or the chart area beside a start or end legend, which takes part of
  // the root's width. When the legend
  // moves between a side and the top or bottom, the observed element changes,
  // and the render that moves it drops the old width. The plot then waits for
  // the new observer's first width, so it never uses a width from an earlier
  // observer, of either element.
  const measureTarget: MeasureTarget = hasSideLegend ? 'chartArea' : 'root';
  const [measured, setMeasured] = useState<MeasuredWidth>({
    target: measureTarget,
    width: 0,
  });
  if (measured.target !== measureTarget) {
    setMeasured({target: measureTarget, width: 0});
  }
  const plotAreaWidth = measured.target === measureTarget ? measured.width : 0;

  const recordWidth = useCallback(
    (target: MeasureTarget, width: number) =>
      setMeasured(previous =>
        previous.target === target && previous.width === width
          ? previous
          : {target, width},
      ),
    [],
  );

  useLayoutEffect(() => {
    if (hasSideLegend || !containerRef.current) {
      return;
    }
    return observeRootWidth(containerRef.current, width =>
      recordWidth('root', width),
    );
  }, [hasSideLegend, recordWidth]);

  const chartAreaRef = useCallback(
    (element: HTMLDivElement | null) => {
      if (!element) {
        return;
      }
      return observeChartAreaWidth(element, width =>
        recordWidth('chartArea', width),
      );
    },
    [recordWidth],
  );

  // Clamp plot dimensions to finite, non-negative values. layout.ts hardens
  // against NaN in the *data*, but a non-finite `height` prop or margin override
  // would still collapse every scale range — and the clipPath/event-rect
  // geometry — into NaN. Measured widths are always finite (from ResizeObserver).
  const safeHeight = Number.isFinite(height) ? Math.max(0, height) : 0;

  // Category axes report the room their labels need when they commit. Each
  // edge's inset is that room, between its base inset and its cap; the title
  // allowance adds outside it.
  const [labelStore] = useState(createLabelRoomStore);
  const labelRooms = useSyncExternalStore(
    labelStore.subscribe,
    labelStore.getRooms,
    getNoRooms,
  );
  const mayAlignTitle = Boolean(
    title &&
    axes &&
    legendPosition !== 'start' &&
    // Category axes own their inset so their label fitting stays render-derived.
    !series.some(mark => mark.layout.yBandKey != null),
  );
  const baseMargin = useMemo(() => {
    const base = {...DEFAULT_MARGIN, ...marginOverride};
    if (
      mayAlignTitle &&
      titleLabelInset &&
      marginOverride?.[titleLabelInset.edge] === undefined &&
      (titleLabelInset.edge !== 'left' || !leftAxisTitle)
    ) {
      base[titleLabelInset.edge] = titleLabelInset.value;
    }
    return base;
  }, [marginOverride, mayAlignTitle, titleLabelInset, leftAxisTitle]);
  const labelCaps = useMemo(
    () => labelRoomCaps(baseMargin, safeHeight, plotAreaWidth),
    [baseMargin, safeHeight, plotAreaWidth],
  );
  const labelMargin = useMemo(
    () => applyLabelRooms(baseMargin, labelRooms, labelCaps),
    [baseMargin, labelRooms, labelCaps],
  );
  const margin = useMemo(
    () =>
      addTitleAllowance(labelMargin, {
        bottom: bottomAxisTitle,
        left: leftAxisTitle,
      }),
    [labelMargin, bottomAxisTitle, leftAxisTitle],
  );
  const sidePlotHeight = sideAxisPlotHeight({
    height: safeHeight,
    base: baseMargin,
    caps: labelCaps,
    rooms: labelRooms,
    allowance: {
      top: margin.top - labelMargin.top,
      bottom: margin.bottom - labelMargin.bottom,
    },
  });
  const rawInnerWidth = plotAreaWidth - margin.left - margin.right;
  const rawInnerHeight = safeHeight - margin.top - margin.bottom;
  const innerWidth = Number.isFinite(rawInnerWidth)
    ? Math.max(0, rawInnerWidth)
    : 0;
  const innerHeight = Number.isFinite(rawInnerHeight)
    ? Math.max(0, rawInnerHeight)
    : 0;

  // ─── Color assignment ─────────────────────────────────────────────────
  // Give every primary series that doesn't supply a static color (auto-colored
  // or accessor-colored) a distinct color from the theme's categorical palette.
  // Utility marks (band/errorBar/referenceLine) don't consume palette slots.
  // Assigned during render (like the layout pass annotates `_uid`) so the first
  // paint is already colored; intentionally not a `useMemo` — it mutates the
  // caller's series defs, and useMemo is allowed to drop its cached result.
  const chartColors = useChartColors();
  const needsColor = series.filter(
    s => !isUtilityMarkType(s.type) && s.color == null,
  );
  const palette = chartColors.categorical(Math.max(needsColor.length, 1));
  for (let i = 0; i < needsColor.length; i++) {
    needsColor[i]._resolvedColor = palette[i % palette.length];
  }

  // ─── Layout pass ──────────────────────────────────────────────────────
  const layout = useMemo(
    () =>
      computeLayout({
        data,
        xKey,
        series,
        width: innerWidth,
        height: innerHeight,
        yBaseline,
        yDomain,
        xDomain,
        xScaleType,
        timezoneID,
      }),
    [
      data,
      xKey,
      series,
      innerWidth,
      innerHeight,
      yBaseline,
      yDomain,
      xDomain,
      xScaleType,
      timezoneID,
    ],
  );

  // Runs after palette assignment and layout, every render, because a theme
  // change moves palette colors without a new series array.
  const markLinks = linkHook.resolve?.(series, layout.resolved);
  useLinkWarnings(markLinks);

  const seriesCtx = useMemo(
    () => ({
      data,
      xKey,
      xScale: layout.xScale,
      yScale: layout.yScale,
      yBandScale: layout.yBandScale,
      width: innerWidth,
      height: innerHeight,
    }),
    [data, xKey, layout, innerWidth, innerHeight],
  );

  // On a time axis with bars, the pointer compares group centers, not the
  // offsets of each group's bars.
  const timeBarGroups = useMemo(
    () => buildTimeBarGroups(series, layout, data, xKey),
    [series, layout, data, xKey],
  );

  // ─── Event dispatch ───────────────────────────────────────────────────
  const onPointer = useCallback((handler: (e: ChartPointerEvent) => void) => {
    pointerHandlers.current.add(handler);
    return () => {
      pointerHandlers.current.delete(handler);
    };
  }, []);

  const dispatch = useCallback((e: ChartPointerEvent) => {
    for (const handler of pointerHandlers.current) {
      handler(e);
    }
  }, []);

  const pointerInputRef = useRef<ChartPointerInput | null>(null);
  const nearestIndexRef = useRef<NearestX | null>(null);
  const pointModeValue = useMemo(
    () => ({series, inputRef: pointerInputRef, timeBarGroups}),
    [series, timeBarGroups],
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<SVGRectElement>) => {
      const svg = svgRef.current;
      if (!svg) {
        return;
      }
      const point = svg.createSVGPoint();
      point.x = e.clientX;
      point.y = e.clientY;
      const ctm = e.currentTarget.getScreenCTM()?.inverse();
      if (!ctm) {
        return;
      }
      const cursor = point.matrixTransform(ctm);
      pointerInputRef.current = {
        pointerType: e.pointerType,
        buttons: e.buttons,
        pressure: e.pressure,
      };
      if (pointerHandlers.current.size === 0) {
        return;
      }

      // The nearest point by x only: the full plot column is the hover zone.
      // On a time axis that draws bars, the nearest group decides the row.
      // Otherwise the ref holds only the current layout's index.
      const index = nearestIndexRef.current;
      let nearest: ChartPointerEvent['nearest'];
      if (timeBarGroups) {
        nearest = nearestTimeBarPoint(timeBarGroups, cursor.x);
      } else if (index) {
        nearest = index(cursor.x);
      } else {
        nearest = scanNearestX(layout.resolved, cursor.x);
      }
      dispatch({
        x: cursor.x,
        y: cursor.y,
        nearest,
        active: e.buttons > 0,
      });
    },
    [layout.resolved, timeBarGroups, dispatch],
  );

  // A large layout builds its index when the browser is idle after its
  // commit, so the first hover usually finds it ready. The cleanup cancels a
  // build that has not run; a new layout drops the old index.
  const scheduleNearestIndex = useCallback(
    (eventLayer: SVGRectElement | null) => {
      nearestIndexRef.current = null;
      const resolved = layout.resolved;
      if (!eventLayer || timeBarGroups || !needsIndex(resolved)) {
        return undefined;
      }
      return whenIdle(() => {
        if (pointerHandlers.current.size > 0) {
          nearestIndexRef.current = buildNearestX(resolved);
        }
      });
    },
    [layout.resolved, timeBarGroups],
  );

  const handlePointerLeave = useCallback(() => {
    dispatch({x: -1, y: -1, nearest: null, active: false});
  }, [dispatch]);

  // ─── Context for interactions + v1 chrome ─────────────────────────────
  const ctx: ChartContext = useMemo(
    () => ({
      width: innerWidth,
      height: innerHeight,
      margin,
      data,
      xKey,
      xScale: layout.xScale,
      yScale: layout.yScale,
      yBandScale: layout.yBandScale,
      resolved: layout.resolved,
      formatXValue,
      onPointer,
      svgRef,
    }),
    [
      innerWidth,
      innerHeight,
      margin,
      data,
      xKey,
      layout,
      formatXValue,
      onPointer,
    ],
  );

  // ─── Accessibility ─────────────────────────────────────────────────────
  // The svg is exposed as a named image. `title` (when given) is the name;
  // otherwise a localized default is derived from the primary series + x key.
  const primarySeries = series.filter(s => !isUtilityMarkType(s.type));
  const accessibleLabel =
    title ??
    (primarySeries.length > 0
      ? t('@astryx.chart.labelWithSeries', {
          series: formatList(
            primarySeries.map(s => s.label ?? s.key),
            locale,
          ),
          xKey,
        })
      : t('@astryx.chart.label'));
  // Two series can read one key. The column takes the first series' format,
  // so a later series' tooltip row can differ.
  const tableColumnFormats = new Map<string, ChartValueFormat | undefined>();
  for (const s of primarySeries) {
    for (const key of s.dataKeys) {
      if (!tableColumnFormats.has(key)) {
        tableColumnFormats.set(key, s.formatValue);
      }
    }
  }
  const tableColumns = Array.from(tableColumnFormats, ([key, format]) => ({
    key,
    format,
  }));
  // The heatmapGL factory installs the heatmaps' tables, so a chart without
  // a heatmap ships none of their code.
  const HeatmapTables = readHeatmapTables();

  const axisTitles = {bottom: bottomAxisTitle, left: leftAxisTitle};
  const hasAxisTitle = Boolean(bottomAxisTitle || leftAxisTitle);
  const plotAnchorName = `--astryx-chart-plot-${chartId.replace(/[^\w-]/g, '')}`;
  // Shortened time labels use the same targets as category labels.
  const hasCategoryScale =
    isBandScale(layout.xScale) ||
    layout.yBandScale != null ||
    timeScaleInfo(layout.xScale) != null;
  const labelRoomValue = useMemo<ChartLabelRoomValue>(
    () => ({
      store: labelStore,
      caps: labelCaps,
      sidePlotHeight,
      base: baseMargin,
      anchorName: plotAnchorName,
    }),
    [labelStore, labelCaps, sidePlotHeight, baseMargin, plotAnchorName],
  );
  // The chart heading stays at the content edge. Fit the automatic side
  // inset to the rendered numeric labels, which can change with theme fonts.
  const observeTitleInset = useCallback(
    (svg: SVGSVGElement | null) => {
      const heading = titleRef.current;
      if (!svg) {
        return;
      }
      if (!mayAlignTitle || !heading) {
        if (titleLabelInset !== null) {
          setTitleLabelInset(null);
        }
        return;
      }
      const edge =
        getComputedStyle(heading).direction === 'rtl' ? 'right' : 'left';
      if (
        marginOverride?.[edge] !== undefined ||
        (edge === 'left' && leftAxisTitle)
      ) {
        if (titleLabelInset !== null) {
          setTitleLabelInset(null);
        }
        return;
      }
      const sideAxes = getChartSideAxes(svg, edge);
      const observeLabels = () => {
        const next = insetForTitleLabels(
          heading,
          svg,
          sideAxes,
          edge,
          margin[edge],
          plotAreaWidth,
          labelCaps[edge],
        );
        if (
          titleLabelInset?.edge !== next?.edge ||
          titleLabelInset?.value !== next?.value
        ) {
          setTitleLabelInset(next);
        }
      };
      if (sideAxes.length === 0) {
        observeLabels();
        return;
      }
      const stops = sideAxes.map(axis => observeResize(axis, observeLabels));
      return () => stops.forEach(stop => stop());
    },
    [
      axes,
      mayAlignTitle,
      titleLabelInset,
      marginOverride,
      leftAxisTitle,
      margin,
      plotAreaWidth,
      labelCaps,
      layout,
      rest.dir,
    ],
  );
  const chartSvgRef = useMergedRefs(svgRef, observeTitleInset);
  const axisTitleFit = fitAxisTitles(axisTitles, innerWidth, innerHeight);
  const titleEntries = axisTitleEntries(axisTitles, (edge, axisTitle) =>
    edge === 'bottom'
      ? t('@astryx.chart.bottomAxisTitle', {title: axisTitle})
      : t('@astryx.chart.leftAxisTitle', {title: axisTitle}),
  );
  // The caller's subtitle stays first; each axis title's entry follows it.
  const describedBy =
    [
      ...(subtitle ? [descId] : []),
      ...titleEntries.map(entry => axisTitleEntryId(entry.edge)),
    ].join(' ') || undefined;

  // ─── Legend ────────────────────────────────────────────────────────────
  const legendElement = legendConfig ? (
    <ChartLegend
      items={legendConfig.items ?? deriveLegendItems(series)}
      position={legendConfig.position}
      alignment={legendConfig.alignment}
    />
  ) : null;

  // ─── Render ───────────────────────────────────────────────────────────
  if (plotAreaWidth === 0 && !hasSideLegend) {
    return (
      <div
        ref={mergedContainerRef}
        {...mergeProps(
          stylex.props(styles.container, xstyle),
          {style: {height: safeHeight}},
          className,
          style,
        )}
        {...rest}
      />
    );
  }

  return (
    <div
      ref={mergedContainerRef}
      {...mergeProps(stylex.props(styles.container, xstyle), className, style)}
      {...rest}>
      {(title || subtitle) && (
        <div ref={titleRef} {...stylex.props(styles.title)}>
          {/* Text in one script reads in its own direction, so punctuation
              stays at its end. Mixed text follows the region. The block
              keeps the region's direction and alignment. */}
          {title && (
            <Text type="body" weight="semibold" display="block">
              <span {...cutTextDirection(title)}>{title}</span>
            </Text>
          )}
          {subtitle && (
            <Text type="supporting" display="block">
              <span {...cutTextDirection(subtitle)}>{subtitle}</span>
            </Text>
          )}
        </div>
      )}
      <ChartProvider value={ctx}>
        <ChartLabelRoomContext.Provider value={labelRoomValue}>
          <ChartValueTextContext.Provider value={textContext}>
            <ChartPointModeContext.Provider value={pointModeValue}>
              <ChartThemeCornerScope>
                {legendConfig == null ? (
                  renderPlot()
                ) : isLegendHorizontal ? (
                  <HStack gap={4}>
                    {legendPosition === 'start' && legendElement}
                    <div ref={chartAreaRef} {...stylex.props(styles.chartArea)}>
                      {plotAreaWidth > 0 ? (
                        renderPlot()
                      ) : (
                        <div
                          {...stylex.props(styles.reservedHeight(safeHeight))}
                        />
                      )}
                    </div>
                    {legendPosition === 'end' && legendElement}
                  </HStack>
                ) : (
                  <VStack gap={4}>
                    {legendPosition === 'top' && legendElement}
                    {renderPlot()}
                    {legendPosition === 'bottom' && legendElement}
                  </VStack>
                )}
              </ChartThemeCornerScope>
            </ChartPointModeContext.Provider>
          </ChartValueTextContext.Provider>
        </ChartLabelRoomContext.Provider>
      </ChartProvider>
      {titleEntries.map(entry => (
        <span key={entry.edge} id={axisTitleEntryId(entry.edge)} hidden>
          {entry.text}
        </span>
      ))}
      {/* A time axis reads x in the viewer's timezone, which a server render
          cannot know, so its table waits for the first measure. */}
      {(!isTimeAxis || plotAreaWidth > 0) && (
        <ChartDataTable
          data={data}
          xKey={xKey}
          formatXValue={formatXValue}
          columns={tableColumns}
          label={accessibleLabel}
          textContext={textContext}
        />
      )}
      {HeatmapTables && (
        <HeatmapTables
          data={data}
          formatXValue={formatXValue}
          series={primarySeries}
          layout={layout}
          label={accessibleLabel}
          textContext={textContext}
        />
      )}
    </div>
  );

  function axisTitleEntryId(edge: 'bottom' | 'left') {
    return `${chartId}-${edge}-axis-title`;
  }

  // The targets follow the SVG as siblings, so adding or removing a title
  // keeps the SVG and everything inside it mounted.
  function renderPlot() {
    return (
      <>
        {renderSvg()}
        {hasAxisTitle && (
          <AxisTitleTargets
            anchorName={plotAnchorName}
            titles={axisTitles}
            fit={axisTitleFit}
            margin={margin}
            width={innerWidth}
            height={innerHeight}
          />
        )}
        {hasCategoryScale && (
          <CategoryLabelTargets
            store={labelStore}
            anchorName={plotAnchorName}
          />
        )}
      </>
    );
  }

  function renderSvg() {
    return (
      <svg
        ref={mayAlignTitle ? chartSvgRef : svgRef}
        role="img"
        width="100%"
        height={safeHeight}
        aria-label={accessibleLabel}
        aria-describedby={describedBy}
        {...stylex.props(
          (hasAxisTitle || hasCategoryScale) &&
            styles.plotAnchor(plotAnchorName),
        )}>
        {title && <title>{title}</title>}
        {subtitle && <desc id={descId}>{subtitle}</desc>}
        <defs>
          <clipPath id={clipId}>
            <rect x={0} y={0} width={innerWidth} height={innerHeight} />
          </clipPath>
        </defs>
        <g transform={`translate(${margin.left},${margin.top})`}>
          {/* 1. Grid */}
          {grid}

          {/* 2. Marks — each series renders itself. Clipped to the plot area so
              curve overshoot (monotone/natural) can't escape into the margins. */}
          <g clipPath={`url(#${clipId})`}>
            {series.map(s => {
              const resolved = s._uid ? layout.resolved.get(s._uid) : undefined;
              if (!resolved) {
                return null;
              }
              return (
                <g key={s._uid}>
                  {s.render(
                    markLinks?.points(s) ?? resolved,
                    markLinks?.context(s, seriesCtx) ?? seriesCtx,
                  )}
                </g>
              );
            })}
          </g>

          {/* 3. Axes, then the axis titles in their room outside the inset */}
          {axes}
          <AxisTitles
            titles={axisTitles}
            fit={axisTitleFit}
            margin={margin}
            width={innerWidth}
            height={innerHeight}
          />

          {/* 4. Event capture + interactions */}
          <rect
            ref={scheduleNearestIndex}
            x={0}
            y={0}
            width={innerWidth}
            height={innerHeight}
            fill="transparent"
            onPointerMove={handlePointerMove}
            onPointerLeave={handlePointerLeave}
          />
          {interactions}

          {/* 5. Tooltip — declarative shortcut. For full control, render
              <ChartTooltip> directly via the `children` slot. */}
          {tooltip && (
            <ChartTooltip
              series={series}
              {...(tooltip === true ? {} : tooltip)}
            />
          )}

          {/* 6. Escape hatch */}
          {children}
        </g>
      </svg>
    );
  }
}

Chart.displayName = 'Chart';

/**
 * The targets of shortened category labels, after the svg. It reads them
 * from the axes' reports on its own, so a change of targets re-renders only
 * this layer.
 */
function CategoryLabelTargets({
  store,
  anchorName,
}: {
  store: LabelRoomStore;
  anchorName: string;
}) {
  const targets = useSyncExternalStore(
    store.subscribe,
    store.getTargets,
    getNoTargets,
  );
  return <CategoryLabelTargetLayer targets={targets} anchorName={anchorName} />;
}

interface DataTableColumn {
  /** The data key the column reads; also its header. */
  readonly key: string;
  readonly format: ChartValueFormat | undefined;
}

/** One column's statistics. An extreme is the data index of its first row. */
interface ColumnSummary {
  readonly key: string;
  readonly points: number;
  readonly missing: number;
  readonly minIndex: number | null;
  readonly maxIndex: number | null;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

/**
 * Each column's point count, missing count and extremes, in one pass over the
 * rows. Only a finite number takes part in the extremes; any other value is
 * missing. A tie keeps the first row in data order.
 */
function summarizeColumns(
  data: readonly Record<string, unknown>[],
  keys: readonly string[],
): ColumnSummary[] {
  const missing = keys.map(() => 0);
  const minIndex: (number | null)[] = keys.map(() => null);
  const maxIndex: (number | null)[] = keys.map(() => null);
  for (let i = 0; i < data.length; i++) {
    const row = data[i];
    for (let k = 0; k < keys.length; k++) {
      const value = row[keys[k]];
      if (!isFiniteNumber(value)) {
        missing[k]++;
        continue;
      }
      const low = minIndex[k];
      if (low == null || value < (data[low][keys[k]] as number)) {
        minIndex[k] = i;
      }
      const high = maxIndex[k];
      if (high == null || value > (data[high][keys[k]] as number)) {
        maxIndex[k] = i;
      }
    }
  }
  return keys.map((key, k) => ({
    key,
    points: data.length,
    missing: missing[k],
    minIndex: minIndex[k],
    maxIndex: maxIndex[k],
  }));
}

interface ChartDataTableProps {
  readonly data: readonly Record<string, unknown>[];
  readonly xKey: string;
  readonly formatXValue: ChartValueFormat | undefined;
  readonly columns: readonly DataTableColumn[];
  /** The chart's resolved accessible name. */
  readonly label: string;
  readonly textContext: ValueTextContext;
}

/**
 * The chart's text alternative: a visually hidden table with a row per data
 * row and a column per value key while it renders at most 100 cells, and a
 * summary of each column in its place above that. A chart with no rows or no
 * value columns has neither.
 */
function ChartDataTable({
  data,
  xKey,
  formatXValue,
  columns,
  label,
  textContext,
}: ChartDataTableProps) {
  const t = useComponentTranslator();
  if (data.length === 0 || columns.length === 0) {
    return null;
  }
  const xText = (index: number) =>
    formatXText(data[index][xKey], formatXValue, textContext);

  if (data.length * columns.length <= MAX_TABLE_CELLS) {
    return (
      <VisuallyHidden as="div">
        <table>
          <caption>{t('@astryx.chart.dataTableCaption', {label})}</caption>
          <thead>
            <tr>
              <th scope="col">{xKey}</th>
              {columns.map(({key}) => (
                <th key={key} scope="col">
                  {key}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.map((d, i) => (
              <tr key={i}>
                <th scope="row">{xText(i)}</th>
                {columns.map(({key, format}) => (
                  <td key={key}>
                    {formatValueText(d[key], format, textContext)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </VisuallyHidden>
    );
  }

  const summaries = summarizeColumns(
    data,
    columns.map(column => column.key),
  );
  return (
    <VisuallyHidden as="div">
      <p>{t('@astryx.chart.dataSummaryCaption', {label})}</p>
      <ul>
        {summaries.map((summary, k) => {
          const {format} = columns[k];
          const valueText = (index: number) =>
            formatValueText(data[index][summary.key], format, textContext);
          return (
            <li key={summary.key}>
              {summary.minIndex == null || summary.maxIndex == null
                ? t('@astryx.chart.dataSummaryEntryNoValues', {
                    name: summary.key,
                    points: summary.points,
                    missing: summary.missing,
                  })
                : t('@astryx.chart.dataSummaryEntry', {
                    name: summary.key,
                    points: summary.points,
                    min: valueText(summary.minIndex),
                    minPlace: xText(summary.minIndex),
                    max: valueText(summary.maxIndex),
                    maxPlace: xText(summary.maxIndex),
                    missing: summary.missing,
                  })}
            </li>
          );
        })}
      </ul>
    </VisuallyHidden>
  );
}

/** A time-bar group with each row's resolved points, as the pointer sees it. */
interface PointerTimeBarGroup extends TimeBarGroup {
  readonly points: ReadonlyMap<number, ChartPointerEvent['nearest']>;
}

function isFinitePoint(point: {px: number; py: number; py0: number}): boolean {
  return (
    Number.isFinite(point.px) &&
    Number.isFinite(point.py) &&
    Number.isFinite(point.py0)
  );
}

/**
 * The groups of a time axis that draws bars: one per instant with a drawn bar
 * or another series' point, its rows in input order. Null on any other chart.
 */
function buildTimeBarGroups(
  series: readonly SeriesDef[],
  layout: LayoutResult,
  data: Record<string, unknown>[],
  xKey: string,
): PointerTimeBarGroup[] | null {
  const time = timeScaleInfo(layout.xScale);
  if (!time || !series.some(s => s.type === 'bar')) {
    return null;
  }
  const pointsByRow = series.map(s => {
    const rows = new Map<number, ResolvedPoint>();
    for (const point of (s._uid && layout.resolved.get(s._uid)) || []) {
      if (!rows.has(point.dataIndex)) {
        rows.set(point.dataIndex, point);
      }
    }
    return rows;
  });
  const byInstant = new Map<
    number,
    {
      center: number;
      instant: number;
      rows: {index: number; hasBar: boolean}[];
      points: Map<number, ChartPointerEvent['nearest']>;
    }
  >();
  for (let index = 0; index < data.length; index++) {
    const center = xPixel(data[index], xKey, layout.xScale);
    if (!Number.isFinite(center)) {
      continue;
    }
    let barPoint: ChartPointerEvent['nearest'] = null;
    let otherPoint: ChartPointerEvent['nearest'] = null;
    for (const [seriesIndex, s] of series.entries()) {
      const point = pointsByRow[seriesIndex].get(index);
      if (!point || !s._uid) {
        continue;
      }
      if (s.type === 'bar') {
        // A bar that draws nothing has no position (bar.tsx).
        if (barPoint == null && isFinitePoint(point)) {
          barPoint = {...point, seriesKey: s._uid};
        }
      } else if (
        otherPoint == null &&
        Number.isFinite(point.px) &&
        Number.isFinite(point.py)
      ) {
        otherPoint = {...point, seriesKey: s._uid};
      }
    }
    const nearest = barPoint ?? otherPoint;
    if (nearest == null) {
      continue;
    }
    const instant = timeInstant(data[index][xKey]);
    let group = byInstant.get(instant);
    if (!group) {
      group = {center, instant, rows: [], points: new Map()};
      byInstant.set(instant, group);
    }
    group.rows.push({index, hasBar: barPoint != null});
    group.points.set(index, nearest);
  }
  return [...byInstant.values()];
}

/** The resolved point of the row the pointer selects: the nearest group's bar row first. */
function nearestTimeBarPoint(
  groups: readonly PointerTimeBarGroup[],
  pointerX: number,
): ChartPointerEvent['nearest'] {
  const pick = pickTimeBarRow(groups, pointerX);
  if (!pick) {
    return null;
  }
  return (pick.group as PointerTimeBarGroup).points.get(pick.index) ?? null;
}
