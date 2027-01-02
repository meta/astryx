// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file ChartTooltip.tsx
 * @output Chart tooltip. On a chart whose primary series are all dot marks
 *         (dot, dotGL, dotGLInteractive), a hovering mouse or pen gets the
 *         nearest eligible dot's tooltip, within the dot's radius plus 8 px.
 *         A chart with any other primary series, touch and a pen in contact
 *         show all series values at the hovered x-position. Composable: drop
 *         into `<Chart tooltip>` or render directly inside a chart.
 * @position Reads from ChartContext — must render inside an <Chart>.
 *
 * @example
 * ```
 * // Default — declarative on Chart
 * <Chart tooltip />
 *
 * // Custom render function via Chart prop
 * <Chart tooltip={{render: (x, rows) => <MyCard x={x} rows={rows} />}} />
 *
 * // Composable — drop into the chart's children for full control
 * <Chart>
 *   <ChartTooltip
 *     series={series}
 *     hoverIndicator={false}
 *     placement="top"
 *   />
 * </Chart>
 * ```
 */

'use client';

import {
  memo,
  useContext,
  useState,
  useEffect,
  useMemo,
  useRef,
  useCallback,
  type ReactNode,
} from 'react';
import {createPortal, flushSync} from 'react-dom';
import * as stylex from '@stylexjs/stylex';
import {
  colorVars,
  radiusVars,
  shadowVars,
  spacingVars,
} from '@astryxdesign/core/theme/tokens.stylex';
import {HStack, Text, useLayer, VStack} from '@astryxdesign/core';
import {useCommittedRef} from '@astryxdesign/core/internal/committed-ref';
import {
  ChartPointModeContext,
  ChartThemeCornerContext,
  ChartValueTextContext,
  useChart,
} from './ChartContext';
import {ChartSwatch, swatchVariantForType} from './ChartSwatch';
import {
  deriveTooltipSeriesValues,
  hasMultiplePrimarySeries,
  shouldRenderHoverDot,
  type TooltipSeriesValue,
} from './tooltip';
import type {ChartPointerEvent, SeriesDef} from './types';
import {isBandScale, TINT_PAD, xPixel} from './utils';
import {formatValueText} from './valueText';
import {readHeatmapCells} from './marks/heatmapHook';
import {fitsOnRight} from './cardPlacement';
import {
  pointModeHook,
  type PointIndexInputs,
  type PointMode,
  type PointPickState,
  type PointSession,
  type PointTarget,
  type RingOverlay,
} from './marks/pointModeHook';

export type ChartTooltipPlacement = 'auto' | 'right' | 'left' | 'top';

export interface ChartTooltipProps {
  /**
   * Series definitions — used to map the hovered datum to per-series rows.
   * When rendered via `<Chart tooltip />`, Chart injects this automatically.
   * When composing directly, pass the same `series` array you gave Chart.
   */
  series?: readonly SeriesDef[];
  /**
   * Custom render function. Receives the raw x-value and one row per visible
   * series. Each row carries its raw `value` and the `formattedValue` that the
   * default card shows. Returning `null` hides the card while still rendering
   * the band highlight + dots.
   */
  render?: (xValue: unknown, seriesValues: TooltipSeriesValue[]) => ReactNode;
  /**
   * Whether to mark the hovered x-position. Picks the shape automatically:
   * - **band-highlight rect** when the chart includes bar series on a band scale
   * - **vertical crosshair line** for line / area / dot charts
   *
   * Applies to the grouped (x-group) tooltip only. On a chart whose primary
   * series are all dot marks (dot, dotGL, dotGLInteractive), a hovering mouse
   * or pen gets the nearest eligible dot's tooltip, within its radius plus
   * 8 px (point mode), and this prop draws nothing. On a chart that holds a
   * series the built-in `heatmapGL` made, it draws nothing.
   *
   * Default: `true`.
   */
  hoverIndicator?: boolean;
  /**
   * Whether to draw the highlight rings at the hovered points: one ring at
   * each series' point at the hovered x (skipped for bars), or, in point
   * mode, the one ring at the picked dot. On a chart that holds a series the
   * built-in `heatmapGL` made, it draws nothing.
   * Default: `true`.
   */
  showHoverDots?: boolean;
  /**
   * Card placement relative to the hovered point. In point mode, sides are
   * measured from the picked dot.
   * - `'auto'` (default): starts on the right and flips left on overflow, in
   *   both modes, on both page directions, whatever the y axes' sides or the
   *   x domain's order. The card's content respects its containing text
   *   direction, so inside a right-to-left region it reads right to left
   * - `'right'` / `'left'`: that physical side, in both modes
   * - `'top'`: above the point
   */
  placement?: ChartTooltipPlacement;
}

const styles = stylex.create({
  // Visual card chrome is applied to the Layer host. useLayer owns its fixed
  // positioning and browser top-layer promotion.
  card: {
    backgroundColor: colorVars['--color-background-surface'],
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: colorVars['--color-border'],
    borderRadius: radiusVars['--radius-container'],
    // Longhands match the Layer host's padding reset, so the card padding
    // still wins when each package ships its own prebuilt stylesheet.
    paddingBlockStart: spacingVars['--spacing-3'],
    paddingBlockEnd: spacingVars['--spacing-3'],
    paddingInlineStart: spacingVars['--spacing-3'],
    paddingInlineEnd: spacingVars['--spacing-3'],
    boxShadow: shadowVars['--shadow-med'],
    pointerEvents: 'none',
    whiteSpace: 'nowrap',
  },
  crosshair: {
    stroke: colorVars['--color-text-primary'],
    strokeWidth: 1,
  },
  hoverTint: {
    fill: colorVars['--color-tint-hover'],
    opacity: 0.06,
    pointerEvents: 'none',
  },
});

interface TintBox {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/**
 * The hover tint: a rectangle in the theme's hover tint color, which takes no
 * pointer events. Square without a `radius`. Internal to Charts.
 */
export function HoverTint({
  x,
  y,
  width,
  height,
  radius,
}: TintBox & {readonly radius?: number}) {
  return (
    <rect
      x={x}
      y={y}
      width={width}
      height={height}
      rx={radius}
      ry={radius}
      {...stylex.props(styles.hoverTint)}
    />
  );
}

/** Default tooltip body — used when `render` is not provided. */
const DefaultTooltipContent = memo(function DefaultTooltipContent({
  xText,
  rows,
  labelRows,
}: {
  xText: string;
  rows: TooltipSeriesValue[];
  labelRows: boolean;
}) {
  return (
    <VStack gap={2}>
      <Text type="body" weight="semibold">
        {xText}
      </Text>
      {rows.length === 1 && !labelRows ? (
        <Text type="supporting">{rows[0].formattedValue}</Text>
      ) : (
        <VStack gap={2}>
          {rows.map((row, i) => (
            <HStack key={`${row.key}-${i}`} gap={2} vAlign="center">
              <ChartSwatch
                color={row.color}
                variant={swatchVariantForType(row.type)}
              />
              <Text type="supporting">{row.label}</Text>
              <Text type="supporting" weight="semibold">
                {row.formattedValue}
              </Text>
            </HStack>
          ))}
        </VStack>
      )}
    </VStack>
  );
});

/**
 * Composable grouped tooltip for Chart.
 *
 * Subscribes to the chart's pointer event stream and only re-renders when the
 * hovered data index changes (not on every pointer move). Card coordinates retain
 * their previous state when the resolved point and browser geometry are unchanged.
 */
export function ChartTooltip({
  series = [],
  render,
  hoverIndicator = true,
  showHoverDots = true,
  placement = 'auto',
}: ChartTooltipProps) {
  const {
    data,
    xKey,
    resolved,
    onPointer,
    svgRef,
    margin,
    xScale,
    width,
    height,
    formatXValue,
  } = useChart();
  // The chart's own formatting context, so this tooltip and the chart's data
  // table agree under a nested provider.
  const textContext = useContext(ChartValueTextContext);
  if (textContext == null) {
    throw new Error('Must be used inside <Chart>');
  }
  // Point mode needs the chart's own series and each move's input type, which
  // the public context does not carry. Without them, the tooltip stays x-group.
  const pointModeContext = useContext(ChartPointModeContext);
  const themeCorner = useContext(ChartThemeCornerContext)?.corner;
  const chartSeries = pointModeContext?.series ?? series;
  const pointerInputRef = pointModeContext?.inputRef ?? null;
  // The dot factories install point mode. Before a page builds a dot series,
  // no chart is a point chart.
  const pointMode = pointModeHook.mode;
  const isPointChart = useMemo(
    () =>
      pointModeContext != null &&
      pointMode != null &&
      pointMode.isPointModeChart(chartSeries),
    [pointModeContext, pointMode, chartSeries],
  );
  // A heatmap encodes no position along y. A crosshair, band or hover dot on
  // its chart would mark a place it does not hold.
  const holdsHeatmap = useMemo(
    () => chartSeries.some(s => readHeatmapCells(s) != null),
    [chartSeries],
  );
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  // A pick is the series definition object and the datum index. A new
  // definition in the same slot, or with the same key, is another series.
  const [pointPick, setPointPick] = useState<PointPickState | null>(null);
  // The pick, the index and the last placement. The session is made on first
  // use, so a tooltip that never becomes a point chart holds none.
  const pointSessionRef = useRef<PointSession | null>(null);
  // Only a point chart asks for a session, and only installed point mode
  // makes a point chart.
  const pointSession = useCallback((): PointSession => {
    pointSessionRef.current ??= (pointModeHook.mode as PointMode).session();
    return pointSessionRef.current;
  }, []);
  // The x-group row on show. It outlives a re-subscription, so a switch to
  // point mode always clears a grouped card.
  const groupIndexRef = useRef<number | null>(null);
  // Where the highlight goes when WebGL overlay canvases paint over the SVG:
  // the plot's top-left corner inside the chart's HTML parent.
  const [ringOverlay, setRingOverlay] = useState<RingOverlay | null>(null);
  const [cardPosition, setCardPosition] = useState({x: 0, y: 0});
  const [portalTarget, setPortalTarget] = useState<HTMLElement | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const lastPointerEventRef = useRef<ChartPointerEvent | null>(null);
  const {
    hide: hideLayer,
    isOpen: isLayerOpen,
    render: renderLayer,
    show: showLayer,
  } = useLayer({
    mode: 'fixed',
  });
  // Whether the card is currently suppressed (no content, or a custom `render`
  // opted out by returning null). Start closed; once present content opens the
  // Layer, a content-bearing index change keeps it open while React swaps the
  // content. positionCard also reads this so a same-index pointer move cannot
  // re-reveal a suppressed card before the visibility effect confirms content.
  const cardHiddenRef = useRef(true);

  // The Layer host must remain in the chart's nearest HTML subtree so nested
  // Theme and MediaTheme scopes keep applying. The portal crosses only the SVG
  // boundary; browser top-layer promotion remains Layer's responsibility.
  useEffect(() => {
    const nextTarget = svgRef.current?.parentElement ?? null;
    setPortalTarget(current => (current === nextTarget ? current : nextTarget));
  }, [svgRef, width]);

  // Stable Set of resolved series keys — used by deriveTooltipSeriesValues.
  // Recomputed only when the resolved map identity changes (per layout pass).
  const resolvedKeys = useMemo(() => new Set(resolved.keys()), [resolved]);
  // The series this tooltip shows rows for; a composed tooltip may omit some.
  const shownSeries = useMemo(() => new Set<SeriesDef>(series), [series]);
  const pointIndexInputs = useMemo<PointIndexInputs | null>(
    () =>
      isPointChart
        ? {series: chartSeries, resolved, data, xKey, xScale, width, height}
        : null,
    [isPointChart, chartSeries, resolved, data, xKey, xScale, width, height],
  );

  // Syncs with the window's scroll and resize events: either moves the picked
  // dot on screen, so the next point-mode move re-places the card once.
  useEffect(() => {
    if (!isPointChart) {
      return;
    }
    return pointSession().watchViewport();
  }, [isPointChart, pointSession]);

  const placePointCard = useCallback(
    (target: PointTarget, sync: boolean) => {
      pointSession().place(
        {
          cardRef,
          svgRef,
          margin,
          placement,
          showHoverDots,
          render,
          chartSeries,
          hideLayer,
          showLayer,
          setCardPosition,
          setRingOverlay,
        },
        target,
        sync,
      );
    },
    [
      pointSession,
      svgRef,
      margin,
      placement,
      showHoverDots,
      render,
      chartSeries,
      hideLayer,
      showLayer,
    ],
  );

  const handlePointMove = useCallback(
    (e: ChartPointerEvent, inputs: PointIndexInputs) => {
      pointSession().move(
        e,
        inputs,
        shownSeries,
        hideLayer,
        setPointPick,
        placePointCard,
      );
    },
    [pointSession, shownSeries, hideLayer, placePointCard],
  );

  // ─── Card positioning ──────────────────────────────────────────────────
  // Layer owns top-layer promotion. Pointer moves update coordinates only when
  // the hovered point or browser geometry changes, so moves within one point do
  // not force a React commit.
  const positionCard = useCallback(
    (e: ChartPointerEvent) => {
      const card = cardRef.current;
      const svg = svgRef.current;
      if (!card) {
        return;
      }
      if (!svg || !e.nearest || cardHiddenRef.current) {
        hideLayer();
        return;
      }

      showLayer();
      const layerHost = card.parentElement;
      if (!layerHost) {
        return;
      }

      const svgRect = svg.getBoundingClientRect();
      const screenX = svgRect.left + margin.left + e.nearest.px;
      const screenY = svgRect.top + margin.top;
      const cardWidth = layerHost.offsetWidth;
      const cardHeight = layerHost.offsetHeight;
      const viewportWidth = window.innerWidth;
      const viewportHeight = window.innerHeight;
      const gap = 8;

      let x: number;
      let y = screenY;
      switch (placement) {
        case 'left':
          x = screenX - cardWidth - gap;
          break;
        case 'right':
          x = screenX + gap;
          break;
        case 'top':
          x = screenX - cardWidth / 2;
          y = screenY - cardHeight - gap;
          break;
        case 'auto':
        default: {
          const rightX = screenX + gap;
          x = fitsOnRight(rightX, cardWidth, viewportWidth, gap)
            ? rightX
            : screenX - cardWidth - gap;
        }
      }

      // Clamp the card coordinates to the viewport. Oversized custom content
      // keeps its caller-owned dimensions and may extend past the far edge.
      x = Math.max(gap, Math.min(x, viewportWidth - cardWidth - gap));
      y = Math.max(gap, Math.min(y, viewportHeight - cardHeight - gap));

      setCardPosition(current =>
        current.x === x && current.y === y ? current : {x, y},
      );
    },
    [svgRef, margin, placement, hideLayer, showLayer],
  );

  // Syncs with the browser's idle scheduler: builds the point index before
  // the first hover, so the first move only queries it.
  useEffect(() => {
    if (!pointIndexInputs) {
      pointSessionRef.current?.releaseIndex();
      return;
    }
    return pointSession().prebuild(pointIndexInputs);
  }, [pointIndexInputs, pointSession]);

  // ─── Subscribe to pointer events ───────────────────────────────────────
  useEffect(() => {
    const unsub = onPointer((e: ChartPointerEvent) => {
      lastPointerEventRef.current = e;
      if (
        pointIndexInputs &&
        (pointSession().hovers(pointerInputRef?.current ?? null) ||
          e.nearest == null)
      ) {
        if (groupIndexRef.current != null) {
          groupIndexRef.current = null;
          cardHiddenRef.current = true;
          flushSync(() => setHoveredIndex(null));
          hideLayer();
        }
        handlePointMove(e, pointIndexInputs);
        return;
      }
      // Touch, a pen in contact, or an x-group chart: drop any point pick
      // first, so switching input leaves no stale card behind.
      if (pointSessionRef.current?.dropPick()) {
        hideLayer();
        setPointPick(null);
      }
      const newIndex = e.nearest?.dataIndex ?? null;
      if (newIndex !== groupIndexRef.current) {
        groupIndexRef.current = newIndex;
        // Keep a closed/suppressed card closed until React resolves content.
        // Do not preemptively close an already-visible card for another index:
        // the visibility effect closes absent content after commit, while
        // content-bearing transitions keep the same Layer continuously open.
        if (newIndex == null) {
          cardHiddenRef.current = true;
        }
        setHoveredIndex(newIndex);
      }
      positionCard(e);
    });
    return unsub;
  }, [
    onPointer,
    positionCard,
    pointIndexInputs,
    pointerInputRef,
    pointSession,
    handlePointMove,
    hideLayer,
  ]);

  // ─── Derived data ──────────────────────────────────────────────────────
  // A point pick counts only while it is still eligible: a data or layout
  // change that removes it, or makes it ineligible, closes the card.
  const pointSeries = useMemo(
    () =>
      isPointChart && pointMode != null && pointPick != null
        ? pointMode.livePick(pointPick, chartSeries, resolved, shownSeries, {
            data,
            xKey,
            xScale,
            width,
            height,
          })
        : null,
    [
      isPointChart,
      pointMode,
      pointPick,
      chartSeries,
      resolved,
      shownSeries,
      data,
      xKey,
      xScale,
      width,
      height,
    ],
  );
  const isPointActive = pointSeries != null;
  const activeIndex = isPointActive
    ? pointSeries.point.dataIndex
    : hoveredIndex;
  const rowSeries = useMemo(
    () => (pointSeries ? [pointSeries.def] : series),
    [pointSeries, series],
  );
  const datum = activeIndex != null ? data[activeIndex] : undefined;
  const xValue = datum?.[xKey];

  const seriesValues = useMemo(
    () =>
      deriveTooltipSeriesValues(rowSeries, datum, resolvedKeys, textContext),
    [rowSeries, datum, resolvedKeys, textContext],
  );
  // A custom render shows its own heading, so the x format does not run.
  const xText = useMemo(
    () =>
      datum == null || render != null
        ? ''
        : formatValueText(xValue, formatXValue, textContext),
    [datum, render, xValue, formatXValue, textContext],
  );
  // A picked row is labelled by the chart's own series, which a composed
  // tooltip may list only in part.
  const labelRows = useMemo(
    () => hasMultiplePrimarySeries(isPointActive ? chartSeries : series),
    [isPointActive, chartSeries, series],
  );

  // Hover dots — read from the resolved map at the hovered index.
  const dots = useMemo(() => {
    if (!showHoverDots) {
      return null;
    }
    if (pointSeries) {
      return ringOverlay ? null : (pointMode?.ring(pointSeries) ?? null);
    }
    if (hoveredIndex == null || holdsHeatmap) {
      return null;
    }
    const elements: ReactNode[] = [];
    for (const s of series) {
      if (!shouldRenderHoverDot(s.type)) {
        continue;
      }
      const points = s._uid ? resolved.get(s._uid) : undefined;
      const point = points?.find(p => p.dataIndex === hoveredIndex);
      // A resolved point exists at every index, but its coordinates are NaN when
      // this series' value here is missing/non-finite (the mark itself filters
      // these at render time — mirror that so we never emit cx/cy="NaN").
      if (!point || !Number.isFinite(point.px) || !Number.isFinite(point.py)) {
        continue;
      }
      elements.push(
        <circle
          key={s._uid}
          cx={point.px}
          cy={point.py}
          r={4}
          fill="var(--color-background-surface)"
          stroke={
            s.color ?? s._resolvedColor ?? 'var(--color-border-emphasized)'
          }
          strokeWidth={2}
          pointerEvents="none"
        />,
      );
    }
    return elements;
  }, [
    showHoverDots,
    pointSeries,
    ringOverlay,
    pointMode,
    hoveredIndex,
    holdsHeatmap,
    series,
    resolved,
  ]);

  // Hover indicator — band-highlight rect for bar charts, vertical crosshair
  // line for line/area charts. Same source-of-truth (hoveredIndex), distinct
  // visual idioms picked automatically based on the series mix.
  const hoverIndicatorElement = useMemo(() => {
    if (
      !hoverIndicator ||
      isPointActive ||
      hoveredIndex == null ||
      holdsHeatmap
    ) {
      return null;
    }
    const hoveredDatum = data[hoveredIndex];
    const xv = hoveredDatum?.[xKey];
    if (hoveredDatum == null || xv == null) {
      return null;
    }
    const hasBars = series.some(s => s.type === 'bar');

    // Bar charts on a band scale → soft column highlight.
    if (hasBars && isBandScale(xScale)) {
      const x = xScale(String(xv)) ?? 0;
      const bw = xScale.bandwidth();
      const pad = TINT_PAD;
      const rectX = Math.max(0, x - pad);
      const rectRight = Math.min(width, x + bw + pad);
      const rectWidth = rectRight - rectX;
      const topPad = Math.min(pad, margin.top);
      const bandHeight = height + topPad;
      // A bar series reports this corner rule to the chart.
      // The band applies the rule to its own width and height.
      return (
        <HoverTint
          x={rectX}
          y={-topPad}
          width={rectWidth}
          height={bandHeight}
          radius={themeCorner?.(rectWidth, bandHeight) ?? 0}
        />
      );
    }

    // Line / area / dot charts → vertical crosshair through the point
    // (band-center or linear position, resolved by the shared helper).
    const px = xPixel(hoveredDatum, xKey, xScale);
    // xPixel returns NaN for a non-finite x on a linear scale; skip rather than
    // emit x1/x2="NaN". (The band branch above is always finite via `?? 0`.)
    if (!Number.isFinite(px)) {
      return null;
    }
    return (
      <line
        x1={px}
        x2={px}
        y1={0}
        y2={height}
        {...stylex.props(styles.crosshair)}
        pointerEvents="none"
      />
    );
  }, [
    hoverIndicator,
    isPointActive,
    hoveredIndex,
    holdsHeatmap,
    series,
    xScale,
    data,
    xKey,
    width,
    height,
    margin.top,
    themeCorner,
  ]);

  // Render props are ordinary React content. Resolve them once per commit so a
  // custom renderer is not invoked separately by the visibility synchronizer.
  // Keep it browser-only: the layer has no portal target during SSR.
  const cardContent =
    typeof document === 'undefined' ||
    activeIndex == null ||
    datum == null ? null : render ? (
      render(xValue, seriesValues)
    ) : (
      <DefaultTooltipContent
        xText={xText}
        rows={seriesValues}
        labelRows={labelRows}
      />
    );
  const isCardHidden =
    activeIndex == null ||
    datum == null ||
    (render != null && cardContent == null);
  const hasNativePopover =
    typeof HTMLElement !== 'undefined' &&
    typeof HTMLElement.prototype.showPopover === 'function';
  const shouldHideLayerHost =
    isCardHidden || (!hasNativePopover && !isLayerOpen);

  // Synchronize the shared Layer's native Popover state after React commits the
  // new card body. The second positioning pass measures that final body; later
  // moves within the same data point usually resolve to the existing state.
  useEffect(() => {
    // Point mode opens, closes and places the card in its pointer handler.
    if (isPointActive) {
      return;
    }
    cardHiddenRef.current = isCardHidden;
    if (isCardHidden) {
      hideLayer();
      return;
    }

    const pointerEvent = lastPointerEventRef.current;
    if (pointerEvent) {
      positionCard(pointerEvent);
    }
  }, [
    isPointActive,
    isCardHidden,
    hoveredIndex,
    xValue,
    xText,
    seriesValues,
    render,
    hideLayer,
    positionCard,
  ]);

  const placePointCardRef = useCommittedRef(placePointCard);
  // Syncs with the browser's ResizeObserver for the Layer host's lifetime:
  // when the card's border box changes size for the same pick (a font load, a
  // padding or border change, non-text content), the card is re-placed once
  // beside its point. The observer watches the border box, which placement
  // measures; the shared observeResize helper watches the content box, which
  // a padding or border change leaves unchanged.
  useEffect(() => {
    const host = cardRef.current?.parentElement;
    if (!isPointChart || !host) {
      return;
    }
    return pointSession().observeCard(host, placePointCardRef);
  }, [isPointChart, portalTarget, placePointCardRef, pointSession]);

  // Syncs the Layer's native Popover with the point card after a commit that
  // the pointer handler did not make: a data or layout change that makes the
  // pick ineligible or eligible again, new card text, or a new renderer,
  // highlight or placement. It never picks: it keeps the committed pick. A
  // re-layout that only moves a still-valid pick marks placement stale, and
  // the next move re-places the card once.
  useEffect(() => {
    if (!isPointChart) {
      return;
    }
    pointSession().syncCard(
      pointSeries,
      {render, showHoverDots, placement, hidden: isCardHidden, cardRef},
      hideLayer,
      placePointCard,
    );
  }, [
    isPointChart,
    pointSeries,
    render,
    showHoverDots,
    placement,
    isCardHidden,
    xText,
    seriesValues,
    labelRows,
    hideLayer,
    placePointCard,
    pointSession,
  ]);

  // ─── Render ────────────────────────────────────────────────────────────
  if (typeof document === 'undefined') {
    // SSR: no DOM portal target; band highlight + dots still render in SVG.
    return (
      <>
        {hoverIndicatorElement}
        {dots}
      </>
    );
  }

  const overlayRing =
    pointMode && pointSeries && ringOverlay && showHoverDots && portalTarget
      ? pointMode.overlayRing(
          pointSeries,
          ringOverlay,
          width,
          height,
          portalTarget,
        )
      : null;

  return (
    <>
      {hoverIndicatorElement}
      {dots}
      {overlayRing}
      {portalTarget
        ? createPortal(
            renderLayer(
              <div ref={cardRef} role="tooltip">
                {cardContent}
              </div>,
              {
                x: cardPosition.x,
                y: cardPosition.y,
                // Native Popover keeps a closed host out of layout itself, so
                // remove our guard before showPopover() measures it. Layer's
                // reduced fallback needs the explicit closed display state.
                style: shouldHideLayerHost ? {display: 'none'} : undefined,
                xstyle: styles.card,
              },
            ),
            portalTarget,
          )
        : null}
    </>
  );
}
