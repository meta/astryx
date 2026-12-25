// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file ChartTooltip.tsx
 * @output Chart tooltip. On a chart whose primary series are all dot marks
 *         (dot, dotGL, dotGLInteractive), a hovering mouse or pen gets the
 *         nearest eligible dot's tooltip, within the dot's radius plus 8 px.
 *         A one-heatmap chart describes the hovered cell. Every other chart,
 *         and touch or a pen in contact on a dot-only chart, show all series
 *         values at the hovered x-position. Composable: drop into `<Chart tooltip>` or render
 *         directly inside a chart.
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
import {useLayerDismissal} from '@astryxdesign/core/Layer';
import {watchOutsidePress} from '@astryxdesign/core/internal/outside-press';
import {useCommittedRef} from '@astryxdesign/core/internal/committed-ref';
import {
  ChartBarShapeContext,
  ChartPointModeContext,
  ChartValueTextContext,
  useChart,
} from './ChartContext';
import {cornerRadius} from './marks/bar';
import {ChartSwatch, swatchVariantForType} from './ChartSwatch';
import {
  deriveTooltipSeriesValues,
  hasMultiplePrimarySeries,
  shouldRenderHoverDot,
  type TooltipSeriesValue,
} from './tooltip';
import type {ChartPointerEvent, ResolvedPoint, SeriesDef} from './types';
import {isBandScale, TINT_PAD, whenIdle, xPixel} from './utils';
import {chartsSlot} from './sharedSlot';
import {formatValueText} from './valueText';
import {
  heatmapHook,
  readHeatmapCells,
  type CellCardView,
  type CellMode,
  type CellOverlay,
  type CellPick,
  type CellSession,
} from './marks/heatmapHook';
import {placeCard} from './cardPlacement';
import {
  buildPointIndex,
  collectEligibleDots,
  isEligibleDot,
  isPointModeChart,
  overlayStackVersion,
  readDotGeometry,
  readOverlayCanvas,
  type EligibilityContext,
  type PointCandidate,
  type PointIndex,
} from './pointPick';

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
  // While a touch selection is kept, its card takes the press that ends it.
  cardKept: {
    pointerEvents: 'auto',
  },
  hoverTint: {
    fill: colorVars['--color-tint-hover'],
    opacity: 0.06,
    pointerEvents: 'none',
  },
  // The point highlight above WebGL overlay canvases, which paint over the
  // chart's SVG. Positive z-index orders it within the chart only.
  ringOverlay: {
    position: 'absolute',
    overflow: 'visible',
    pointerEvents: 'none',
    zIndex: 1,
  },
  ringOverlayAt: (
    left: number,
    top: number,
    width: number,
    height: number,
  ) => ({
    left,
    top,
    width,
    height,
  }),
});

/** Radius and stroke of the hover-dot highlight, in CSS px. */
const HOVER_DOT_RADIUS = 4;
const HOVER_DOT_STROKE = 2;

interface PointIndexInputs extends EligibilityContext {
  readonly series: readonly SeriesDef[];
  readonly resolved: ReadonlyMap<string, ResolvedPoint[]>;
}

/** Where a picked dot sits, for placing its card and highlight. */
interface PointTarget {
  readonly series: SeriesDef;
  readonly dataIndex: number;
  readonly px: number;
  readonly py: number;
  readonly radius: number;
}

/** What the Layer last showed for a pick, and the inputs it used. */
interface PointPlacement {
  readonly series: SeriesDef;
  readonly dataIndex: number;
  readonly px: number;
  readonly py: number;
  readonly render: ChartTooltipProps['render'];
  readonly showHoverDots: boolean;
  readonly placement: ChartTooltipPlacement;
  readonly radius: number;
  /** The card's text when it was placed; a new text can change its size. */
  readonly content: string;
  /** The card's box when it was placed; 0 while it is hidden. */
  readonly width: number;
  readonly height: number;
  readonly hidden: boolean;
}

/**
 * The chart's own overlay canvases: one entry per WebGL-overlay series, the
 * canvas it paints into or null, then the mounted canvases in document order.
 * Ties between overlay series follow this order.
 */
function overlayStackOf(
  series: readonly SeriesDef[],
): readonly (Element | null)[] {
  const canvases = series
    .filter(s => readDotGeometry(s)?.surface === 'webgl-overlay')
    .map(s => readOverlayCanvas(s));
  const mounted = canvases.filter((c): c is Element => c != null);
  mounted.sort((a, b) =>
    a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
  );
  return [...canvases, ...mounted];
}

function sameOverlayStack(
  a: readonly (Element | null)[],
  b: readonly (Element | null)[],
): boolean {
  return a.length === b.length && a.every((canvas, i) => canvas === b[i]);
}

/**
 * The touch selection kept after a lift, one per document: a press that
 * starts or keeps a selection on one chart ends the one kept on another.
 * Copies of Charts on this protocol share the store.
 */
interface KeptTouchStore {
  readonly byDocument: WeakMap<Document, () => void>;
}

const keptTouchStore: KeptTouchStore = chartsSlot(
  'touch-selection/kept',
  1,
  (): KeptTouchStore => ({byDocument: new WeakMap()}),
  (value): value is KeptTouchStore =>
    typeof value === 'object' &&
    value !== null &&
    (value as KeptTouchStore).byDocument instanceof WeakMap,
);

/**
 * Whether `scroller` contains `node`, looking through every shadow root
 * between them, so a scroller outside a shadow host contains what the host
 * renders.
 */
function containsAcrossShadows(scroller: Node, node: Node): boolean {
  let current: Node | null = node;
  while (current) {
    if (scroller.contains(current)) {
      return true;
    }
    const root = current.getRootNode();
    current = root instanceof ShadowRoot ? root.host : null;
  }
  return false;
}

/**
 * Ends a kept selection on a scroll of the page or of a scroller that
 * contains `plot`, in its document or any shadow root around it. Returns the
 * cleanup.
 */
function watchContainingScroll(plot: Element, onScroll: () => void) {
  const targets: (Document | ShadowRoot)[] = [];
  let root = plot.getRootNode();
  while (root instanceof ShadowRoot) {
    targets.push(root);
    root = root.host.getRootNode();
  }
  targets.push(plot.ownerDocument);
  const handle = (event: Event) => {
    const target = event.target;
    if (
      target instanceof Document ||
      (target instanceof Node && containsAcrossShadows(target, plot))
    ) {
      onScroll();
    }
  };
  for (const target of targets) {
    target.addEventListener('scroll', handle, {capture: true, passive: true});
  }
  return () => {
    for (const target of targets) {
      target.removeEventListener('scroll', handle, {capture: true});
    }
  };
}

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

/**
 * The tint rectangle that marks a hovered bar band. Its four corners are
 * quarter circles of the theme radius the chart resolves, capped at half the
 * rectangle's width and height and rounded down, as a bar's corners are.
 * Internal to Charts.
 */
export function HoverBand(box: TintBox) {
  const {innerRadius} = useContext(ChartBarShapeContext);
  return (
    <HoverTint
      {...box}
      radius={cornerRadius(undefined, innerRadius, box.width, box.height)}
    />
  );
}

/** Default tooltip body — used when `render` is not provided. */
const DefaultTooltipContent = memo(function DefaultTooltipContent({
  xText,
  rows,
  labelRows,
  swatches = true,
}: {
  xText: string;
  rows: TooltipSeriesValue[];
  labelRows: boolean;
  swatches?: boolean;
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
              {swatches && (
                <ChartSwatch
                  color={row.color}
                  variant={swatchVariantForType(row.type)}
                />
              )}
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
    yBandScale,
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
  const chartSeries = pointModeContext?.series ?? series;
  const pointerInputRef = pointModeContext?.inputRef ?? null;
  const isPointChart = useMemo(
    () => pointModeContext != null && isPointModeChart(chartSeries),
    [pointModeContext, chartSeries],
  );
  // A heatmap encodes no position along y. A crosshair, band or hover dot on
  // its chart would mark a place it does not hold.
  const holdsHeatmap = useMemo(
    () => chartSeries.some(s => readHeatmapCells(s) != null),
    [chartSeries],
  );
  // Cell mode applies when the only primary series is one built-in heatmap
  // with both band scales. The tooltip then describes the cell under the
  // pointer. The heatmapGL factory installs cell mode, so a chart without a
  // heatmap ships none of its code. Every hook here runs whether or not it is
  // installed, so hook order holds when a heatmap first appears.
  const cellMode = heatmapHook.cellMode;
  const cellModel = useMemo(
    () => cellMode?.select(chartSeries, xScale, yBandScale, data) ?? null,
    [chartSeries, cellMode, xScale, yBandScale, data],
  );
  const isCellChart = cellModel != null;
  const [cellPick, setCellPick] = useState<CellPick | null>(null);
  // Where the cell tint goes: above the heatmap's canvas, which paints over
  // the chart's SVG, at the plot's top-left corner inside the chart's parent.
  const [cellOverlay, setCellOverlay] = useState<CellOverlay | null>(null);
  const cellSessionRef = useRef<CellSession | null>(null);
  // Only a cell chart calls it, and a cell chart's model came from the
  // installed cell mode.
  const cellSession = useCallback((): CellSession => {
    cellSessionRef.current ??= (heatmapHook.cellMode as CellMode).session();
    return cellSessionRef.current;
  }, []);
  // A touch or pen-contact selection is active while the contact is down,
  // kept after it lifts, and idle otherwise. The press records the selection
  // it made and whether it landed on the kept one, so a second tap on the
  // kept selection ends it and a drag scrubs instead.
  const touchRef = useRef({
    phase: 'idle' as 'idle' | 'active' | 'kept',
    pressKey: null as string | null,
    pressOnKept: false,
    scrubbed: false,
  });
  const [touchKept, setTouchKept] = useState(false);
  const keptCleanupRef = useRef<(() => void) | null>(null);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  // A pick is the series definition object and the datum index. A new
  // definition in the same slot, or with the same key, is another series.
  const [pointPick, setPointPick] = useState<{
    series: SeriesDef;
    dataIndex: number;
  } | null>(null);
  const pointPickRef = useRef<PointCandidate | null>(null);
  const pointIndexRef = useRef<{
    inputs: PointIndexInputs;
    overlayVersion: number;
    overlayStack: readonly (Element | null)[];
    index: PointIndex;
  } | null>(null);
  const pointPlacementRef = useRef<PointPlacement | null>(null);
  // The pick the pointer handler is committing and placing, so the Effect
  // that re-places the card leaves that commit to the handler.
  const handlerPickRef = useRef<{series: SeriesDef; dataIndex: number} | null>(
    null,
  );
  // The x-group row on show. It outlives a re-subscription, so a switch to
  // point mode always clears a grouped card.
  const groupIndexRef = useRef<number | null>(null);
  // Where the highlight goes when WebGL overlay canvases paint over the SVG:
  // the plot's top-left corner inside the chart's HTML parent.
  const [ringOverlay, setRingOverlay] = useState<{
    left: number;
    top: number;
  } | null>(null);
  // A page scroll, a window resize or a re-layout moves the picked dot on
  // screen; the next move re-places the card once.
  const pointPlacementStaleRef = useRef(true);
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
  // dot or cell on screen, so the next move within it re-places the card once.
  useEffect(() => {
    if (!isPointChart && !isCellChart) {
      return;
    }
    const markStale = () => {
      pointPlacementStaleRef.current = true;
      cellSessionRef.current?.markStale();
    };
    window.addEventListener('scroll', markStale, {
      capture: true,
      passive: true,
    });
    window.addEventListener('resize', markStale, {passive: true});
    return () => {
      window.removeEventListener('scroll', markStale, {capture: true});
      window.removeEventListener('resize', markStale);
    };
  }, [isPointChart, isCellChart]);

  // The highlight's place above a WebGL overlay is set even when a custom
  // render leaves the card empty. A pick change commits before the browser
  // paints.
  const placePointCard = useCallback(
    (target: PointTarget, sync: boolean) => {
      const card = cardRef.current;
      const svg = svgRef.current;
      if (!card || !svg) {
        return;
      }
      // Open or close the Layer before the layout reads below, so no read
      // comes before the Layer changes.
      const hidden = card.firstChild == null;
      const layerHost = card.parentElement;
      if (hidden) {
        hideLayer();
      } else if (layerHost) {
        showLayer();
      }
      const svgRect = svg.getBoundingClientRect();
      const parent = svg.parentElement;
      let ring: {left: number; top: number} | null = null;
      if (parent && chartSeries.some(s => readOverlayCanvas(s) != null)) {
        const parentRect = parent.getBoundingClientRect();
        ring = {
          left: svgRect.left + margin.left - parentRect.left,
          top: svgRect.top + margin.top - parentRect.top,
        };
      }
      let position: {x: number; y: number} | null = null;
      let size = {width: 0, height: 0};
      if (!hidden && layerHost) {
        const centerX = svgRect.left + margin.left + target.px;
        const centerY = svgRect.top + margin.top + target.py;
        const clearance = showHoverDots
          ? Math.max(HOVER_DOT_RADIUS + HOVER_DOT_STROKE / 2, target.radius)
          : target.radius;
        size = {width: layerHost.offsetWidth, height: layerHost.offsetHeight};
        // A point card does not mirror. It starts on the right on both page
        // directions, whatever the y axes' sides or the x domain's order.
        position = placeCard(
          {
            left: centerX - clearance,
            top: centerY - clearance,
            right: centerX + clearance,
            bottom: centerY + clearance,
          },
          size,
          {width: window.innerWidth, height: window.innerHeight},
          placement,
          {centered: true},
        );
      }
      pointPlacementRef.current = {
        series: target.series,
        dataIndex: target.dataIndex,
        px: target.px,
        py: target.py,
        radius: target.radius,
        render,
        showHoverDots,
        placement,
        content: card.textContent ?? '',
        ...size,
        hidden,
      };
      pointPlacementStaleRef.current = false;
      const commit = () => {
        if (position) {
          const {x, y} = position;
          setCardPosition(current =>
            current.x === x && current.y === y ? current : {x, y},
          );
        }
        setRingOverlay(current =>
          current?.left === ring?.left && current?.top === ring?.top
            ? current
            : ring,
        );
      };
      if (sync) {
        flushSync(commit);
      } else {
        commit();
      }
    },
    [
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

  // A rebuild means the dots may have moved, so placement goes stale.
  // Overlay canvases attach after the chart commits, and their stacking
  // decides ties. The page-wide stack version says that some canvas changed;
  // the index rebuilds only when this chart's own canvases changed.
  const ensurePointIndex = useCallback((inputs: PointIndexInputs) => {
    let entry = pointIndexRef.current;
    const overlayVersion = overlayStackVersion();
    if (
      entry &&
      entry.inputs === inputs &&
      entry.overlayVersion !== overlayVersion &&
      sameOverlayStack(entry.overlayStack, overlayStackOf(inputs.series))
    ) {
      entry = {...entry, overlayVersion};
      pointIndexRef.current = entry;
    }
    if (
      !entry ||
      entry.inputs !== inputs ||
      entry.overlayVersion !== overlayVersion
    ) {
      entry = {
        inputs,
        overlayVersion,
        overlayStack: overlayStackOf(inputs.series),
        index: buildPointIndex(
          collectEligibleDots(inputs.series, inputs.resolved, inputs),
        ),
      };
      pointIndexRef.current = entry;
      pointPlacementStaleRef.current = true;
    }
    return entry.index;
  }, []);

  // A new pick commits before the browser paints, so the previous card never
  // shows for a frame beside the new point.
  const handlePointMove = useCallback(
    (e: ChartPointerEvent, inputs: PointIndexInputs) => {
      let candidate: PointCandidate | null = null;
      if (e.nearest != null) {
        candidate = ensurePointIndex(inputs).nearest(e.x, e.y);
      }
      if (candidate && !shownSeries.has(candidate.series)) {
        candidate = null;
      }
      const previous = pointPickRef.current;
      pointPickRef.current = candidate;
      if (candidate == null) {
        if (previous != null) {
          pointPlacementRef.current = null;
          hideLayer();
          setPointPick(null);
        }
        return;
      }
      if (
        previous != null &&
        candidate.series === previous.series &&
        candidate.dataIndex === previous.dataIndex
      ) {
        if (pointPlacementStaleRef.current) {
          placePointCard(candidate, false);
        }
        return;
      }
      const next = {series: candidate.series, dataIndex: candidate.dataIndex};
      handlerPickRef.current = next;
      flushSync(() => {
        setPointPick(next);
      });
      placePointCard(candidate, true);
      handlerPickRef.current = null;
    },
    [ensurePointIndex, shownSeries, hideLayer, placePointCard],
  );

  // What the cell-mode session reads from this tooltip to open, close and
  // place the cell card.
  const cellView = useCallback(
    (card: HTMLDivElement, hidden: boolean): CellCardView => ({
      card,
      svg: svgRef.current,
      margin,
      placement,
      hidden,
      hideLayer,
      showLayer,
      setCardPosition,
    }),
    [svgRef, margin, placement, hideLayer, showLayer],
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
      if (cellModel) {
        cellSession().place(cellModel, cellView(card, cardHiddenRef.current));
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
      // Oversized custom content keeps its caller-owned size and may extend
      // past the far edge.
      const {x, y} = placeCard(
        {left: screenX, top: screenY, right: screenX, bottom: screenY},
        {width: layerHost.offsetWidth, height: layerHost.offsetHeight},
        {width: window.innerWidth, height: window.innerHeight},
        placement,
      );

      setCardPosition(current =>
        current.x === x && current.y === y ? current : {x, y},
      );
    },
    [svgRef, margin, placement, hideLayer, showLayer, cellModel, cellSession],
  );

  // Syncs with the browser's idle scheduler: builds the point index before
  // the first hover, so the first move only queries it.
  useEffect(() => {
    if (!pointIndexInputs) {
      pointIndexRef.current = null;
      return;
    }
    return whenIdle(() => {
      ensurePointIndex(pointIndexInputs);
    });
  }, [pointIndexInputs, ensurePointIndex]);

  /** The selection a touch press made: a cell, or an x-group row. */
  const selectionKey = useCallback((): string | null => {
    if (cellModel) {
      const pick = cellSession().current();
      return pick ? `${pick.column}\u0000${pick.row}` : null;
    }
    return groupIndexRef.current == null ? null : String(groupIndexRef.current);
  }, [cellModel, cellSession]);

  // Ends a touch selection, kept or active: closes its card, clears its
  // indicator and releases its dismissal watchers.
  const endTouchSelection = useCallback(() => {
    keptCleanupRef.current?.();
    keptCleanupRef.current = null;
    touchRef.current = {
      phase: 'idle',
      pressKey: null,
      pressOnKept: false,
      scrubbed: false,
    };
    cellSessionRef.current?.clear();
    groupIndexRef.current = null;
    cardHiddenRef.current = true;
    hideLayer();
    setTouchKept(false);
    setCellPick(null);
    setHoveredIndex(null);
  }, [hideLayer]);

  const plotRef = pointModeContext?.plotRef;
  // Keeps the selection after a lift. A press outside the plot, an outside
  // pan, or a scroll of the page or of a scroller around the chart ends it.
  const keepTouchSelection = useCallback(() => {
    touchRef.current.phase = 'kept';
    setTouchKept(true);
    const plot = plotRef?.current;
    if (!plot || keptCleanupRef.current) {
      return;
    }
    const doc = plot.ownerDocument;
    const other = keptTouchStore.byDocument.get(doc);
    if (other && other !== endTouchSelection) {
      other();
    }
    keptTouchStore.byDocument.set(doc, endTouchSelection);
    const root = plot.getRootNode();
    const stopPress = watchOutsidePress(
      plot,
      (path: ReadonlyArray<EventTarget>) => path.includes(plot),
      endTouchSelection,
      {closesOnPan: true, root: root instanceof ShadowRoot ? root : null},
    );
    const stopScroll = watchContainingScroll(plot, endTouchSelection);
    keptCleanupRef.current = () => {
      stopPress();
      stopScroll();
      if (keptTouchStore.byDocument.get(doc) === endTouchSelection) {
        keptTouchStore.byDocument.delete(doc);
      }
    };
  }, [plotRef, endTouchSelection]);

  // Escape ends a kept selection through Core's shared dismissal stack.
  useLayerDismissal({
    isActive: touchKept,
    onDismiss: endTouchSelection,
    getContainer: () => svgRef.current?.parentElement ?? null,
  });

  // ─── Subscribe to pointer events ───────────────────────────────────────
  useEffect(() => {
    const select = (e: ChartPointerEvent) => {
      lastPointerEventRef.current = e;
      if (cellModel) {
        const next = cellSession().move(e, cellModel, () => positionCard(e));
        if (next === undefined) {
          return;
        }
        if (next == null) {
          cardHiddenRef.current = true;
          hideLayer();
        }
        // The card ref callback places the card once React commits the new
        // cell's content.
        setCellPick(next);
        return;
      }
      const input = pointerInputRef?.current ?? null;
      // The tip and eraser bits (1 and 32) decide whether a pen touches the
      // surface. With no button pressed, a pressure above 0 also means
      // contact. With a barrel button pressed, hardware without pressure
      // support reports 0.5, so pressure does not count.
      const penContact =
        input != null &&
        ((input.buttons & 33) !== 0 ||
          (input.buttons === 0 && input.pressure > 0));
      const hovering =
        input != null &&
        (input.pointerType === 'mouse' ||
          (input.pointerType === 'pen' && !penContact));
      if (pointIndexInputs && (hovering || e.nearest == null)) {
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
      if (pointPickRef.current) {
        pointPickRef.current = null;
        pointPlacementRef.current = null;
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
    };
    const unsub = onPointer((e: ChartPointerEvent) => {
      const touch = touchRef.current;
      const input = pointerInputRef?.current ?? null;
      const contact =
        input != null &&
        (input.pointerType === 'touch' ||
          (input.pointerType === 'pen' &&
            ((input.buttons & 33) !== 0 ||
              (input.buttons === 0 && input.pressure > 0))));
      // A contact selects only from its press, which the chart reports as a
      // gesture; a move from a contact with no press, such as after a
      // cancel, selects nothing.
      if (contact && touch.phase === 'idle' && pointModeContext?.onGesture) {
        return;
      }
      if (touch.phase !== 'idle') {
        // A leave that follows a lift keeps the selection.
        if (e.nearest == null) {
          return;
        }
        // A mouse move replaces a kept touch selection with the hovered one.
        if (input?.pointerType === 'mouse') {
          endTouchSelection();
        } else if (touch.phase === 'kept') {
          return;
        }
      }
      select(e);
      if (touch.phase === 'active' && selectionKey() !== touch.pressKey) {
        touch.scrubbed = true;
      }
    });
    const unsubGesture = pointModeContext?.onGesture?.((e, phase) => {
      const touch = touchRef.current;
      if (phase === 'cancel') {
        if (touch.phase !== 'idle') {
          endTouchSelection();
        }
        return;
      }
      if (phase === 'down') {
        const plot = plotRef?.current;
        const other = plot
          ? keptTouchStore.byDocument.get(plot.ownerDocument)
          : undefined;
        if (other && other !== endTouchSelection) {
          other();
        }
        const keptKey = touch.phase === 'kept' ? selectionKey() : null;
        select(e);
        const key = selectionKey();
        if (key == null) {
          // A press with nothing to select shows nothing.
          if (touch.phase !== 'idle') {
            endTouchSelection();
          }
          return;
        }
        touchRef.current = {
          phase: 'active',
          pressKey: key,
          pressOnKept: keptKey === key,
          scrubbed: false,
        };
        return;
      }
      if (touch.phase !== 'active') {
        return;
      }
      if (touch.pressOnKept && !touch.scrubbed) {
        // A second tap on the kept selection ends it on release.
        endTouchSelection();
      } else {
        keepTouchSelection();
      }
    });
    return () => {
      unsub();
      unsubGesture?.();
    };
  }, [
    onPointer,
    positionCard,
    pointIndexInputs,
    pointerInputRef,
    handlePointMove,
    hideLayer,
    cellModel,
    svgRef,
    margin,
    pointModeContext,
    plotRef,
    selectionKey,
    endTouchSelection,
    keepTouchSelection,
  ]);

  // ─── Derived data ──────────────────────────────────────────────────────
  // A point pick counts only while it is still eligible: a data or layout
  // change that removes it, or makes it ineligible, closes the card.
  const pointSeries = useMemo(() => {
    if (!isPointChart || pointPick == null) {
      return null;
    }
    const def = chartSeries.includes(pointPick.series)
      ? pointPick.series
      : undefined;
    const geometry = def ? readDotGeometry(def) : undefined;
    const point = def?._uid
      ? resolved.get(def._uid)?.find(p => p.dataIndex === pointPick.dataIndex)
      : undefined;
    if (
      !def ||
      !geometry ||
      !point ||
      !shownSeries.has(def) ||
      !isEligibleDot(def, point, geometry.radius, {
        data,
        xKey,
        xScale,
        width,
        height,
      })
    ) {
      return null;
    }
    return {def, point, radius: geometry.radius};
  }, [
    isPointChart,
    pointPick,
    chartSeries,
    resolved,
    shownSeries,
    data,
    xKey,
    xScale,
    width,
    height,
  ]);
  const isPointActive = pointSeries != null;
  const activeIndex = isPointActive
    ? pointSeries.point.dataIndex
    : hoveredIndex;
  const rowSeries = useMemo(
    () => (pointSeries ? [pointSeries.def] : series),
    [pointSeries, series],
  );
  const datum = activeIndex != null ? data[activeIndex] : undefined;
  const cell = useMemo(
    () =>
      cellModel && cellPick
        ? cellModel.hovered(cellPick, data, textContext)
        : null,
    [cellModel, cellPick, data, textContext],
  );
  const hasContent = cell != null || datum != null;
  const xValue = cell ? cell.xValue : datum?.[xKey];

  const seriesValues = useMemo(
    () =>
      cell
        ? [cell.seriesValue]
        : deriveTooltipSeriesValues(
            rowSeries,
            datum,
            resolvedKeys,
            textContext,
          ),
    [cell, rowSeries, datum, resolvedKeys, textContext],
  );
  // A custom render shows its own heading, so the x format does not run.
  const xText = useMemo(
    () =>
      !hasContent || render != null
        ? ''
        : formatValueText(xValue, formatXValue, textContext),
    [hasContent, render, xValue, formatXValue, textContext],
  );
  // A picked row is labelled by the chart's own series, which a composed
  // tooltip may list only in part. A cell's row always names its row.
  const labelRows = useMemo(
    () =>
      cell != null ||
      hasMultiplePrimarySeries(isPointActive ? chartSeries : series),
    [cell, isPointActive, chartSeries, series],
  );

  // Hover dots — read from the resolved map at the hovered index.
  const dots = useMemo(() => {
    if (!showHoverDots) {
      return null;
    }
    if (pointSeries) {
      if (ringOverlay) {
        return null;
      }
      const {def, point} = pointSeries;
      return (
        <circle
          key={def._uid}
          cx={point.px}
          cy={point.py}
          r={HOVER_DOT_RADIUS}
          fill="var(--color-background-surface)"
          stroke={
            def.color ?? def._resolvedColor ?? 'var(--color-border-emphasized)'
          }
          strokeWidth={HOVER_DOT_STROKE}
          pointerEvents="none"
        />
      );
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
      return (
        <HoverBand
          x={rectX}
          y={-topPad}
          width={rectWidth}
          height={height + topPad}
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
  ]);

  // Render props are ordinary React content. Resolve them once per commit so a
  // custom renderer is not invoked separately by the visibility synchronizer.
  // Keep it browser-only: the layer has no portal target during SSR.
  const cardContent =
    typeof document === 'undefined' || !hasContent ? null : render ? (
      render(xValue, seriesValues)
    ) : (
      <DefaultTooltipContent
        xText={xText}
        rows={seriesValues}
        labelRows={labelRows}
        swatches={cell == null}
      />
    );
  const isCardHidden = !hasContent || (render != null && cardContent == null);
  const hasNativePopover =
    typeof HTMLElement !== 'undefined' &&
    typeof HTMLElement.prototype.showPopover === 'function';
  const shouldHideLayerHost =
    isCardHidden || (!hasNativePopover && !isLayerOpen);

  // Synchronize the shared Layer's native Popover state after React commits the
  // new card body. The second positioning pass measures that final body; later
  // moves within the same data point usually resolve to the existing state.
  useEffect(() => {
    // Point mode opens, closes and places the card in its pointer handler;
    // cell mode does it in the card's ref callback.
    if (isPointActive || isCellChart) {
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
    isCellChart,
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
    if (!isPointChart || !host || typeof ResizeObserver === 'undefined') {
      return;
    }
    const observer = new ResizeObserver(() => {
      const placed = pointPlacementRef.current;
      if (placed == null || placed.hidden || pointPlacementStaleRef.current) {
        return;
      }
      if (
        host.offsetWidth === placed.width &&
        host.offsetHeight === placed.height
      ) {
        return;
      }
      placePointCardRef.current(
        {
          series: placed.series,
          dataIndex: placed.dataIndex,
          px: placed.px,
          py: placed.py,
          radius: placed.radius,
        },
        false,
      );
    });
    observer.observe(host, {box: 'border-box'});
    return () => observer.disconnect();
  }, [isPointChart, portalTarget, placePointCardRef]);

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
    const placed = pointPlacementRef.current;
    if (pointSeries == null) {
      if (placed != null) {
        pointPlacementRef.current = null;
        hideLayer();
      }
      return;
    }
    const {def, point, radius} = pointSeries;
    const handlerPick = handlerPickRef.current;
    if (
      handlerPick != null &&
      handlerPick.series === def &&
      handlerPick.dataIndex === point.dataIndex
    ) {
      return;
    }
    if (
      placed != null &&
      placed.series === def &&
      placed.dataIndex === point.dataIndex &&
      placed.render === render &&
      placed.showHoverDots === showHoverDots &&
      placed.placement === placement &&
      placed.hidden === isCardHidden &&
      placed.content === (cardRef.current?.textContent ?? '')
    ) {
      if (placed.px !== point.px || placed.py !== point.py) {
        pointPlacementStaleRef.current = true;
      }
      return;
    }
    placePointCard(
      {
        series: def,
        dataIndex: point.dataIndex,
        px: point.px,
        py: point.py,
        radius,
      },
      false,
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
  ]);

  // Cell mode opens, closes and places its card here, after React commits the
  // card's final content, and moves the tint's origin when the plot moves.
  // React calls the callback again only when the cell, its content or the
  // plot geometry changes. A move within one cell commits nothing, so it does
  // not call the callback. The card lives for the tooltip's lifetime, so the
  // cleanup also releases a kept touch selection's watchers when the tooltip
  // unmounts.
  const attachCard = useCallback(
    (card: HTMLDivElement | null) => {
      cardRef.current = card;
      if (!card) {
        return;
      }
      if (isCellChart) {
        cardHiddenRef.current = isCardHidden;
        const pointerEvent = lastPointerEventRef.current;
        cellSession().attach(
          cellView(card, isCardHidden),
          cellPick != null,
          setCellOverlay,
          pointerEvent ? () => positionCard(pointerEvent) : null,
        );
      }
      return () => {
        cardRef.current = null;
        // When only the callback's inputs change, React attaches the new
        // callback in the same commit; a card still unset afterwards means
        // the tooltip unmounted.
        queueMicrotask(() => {
          if (cardRef.current == null) {
            keptCleanupRef.current?.();
            keptCleanupRef.current = null;
          }
        });
      };
    },
    // `cell`, `xText`, `seriesValues` and `render` stand for the committed
    // card content; `positionCard` changes with the plot geometry.
    [
      isCellChart,
      isCardHidden,
      cellPick,
      cell,
      xText,
      seriesValues,
      render,
      cellView,
      positionCard,
      cellSession,
    ],
  );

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

  // An SVG over the chart's canvases, at `at` inside the chart's parent, the
  // size of the plot.
  const overlay = (at: CellOverlay, children: ReactNode) =>
    portalTarget &&
    createPortal(
      <svg
        aria-hidden
        {...stylex.props(
          styles.ringOverlay,
          styles.ringOverlayAt(at.left, at.top, width, height),
        )}>
        {children}
      </svg>,
      portalTarget,
    );

  const overlayRing =
    pointSeries && ringOverlay && showHoverDots
      ? overlay(
          ringOverlay,
          <circle
            cx={pointSeries.point.px}
            cy={pointSeries.point.py}
            r={HOVER_DOT_RADIUS}
            fill="var(--color-background-surface)"
            stroke={
              pointSeries.def.color ??
              pointSeries.def._resolvedColor ??
              'var(--color-border-emphasized)'
            }
            strokeWidth={HOVER_DOT_STROKE}
          />,
        )
      : null;

  const cellTint =
    cell && cellModel && hoverIndicator && cellOverlay
      ? overlay(
          cellOverlay,
          <HoverTint {...cellModel.paintBox(cell.column, cell.row)} />,
        )
      : null;

  return (
    <>
      {hoverIndicatorElement}
      {dots}
      {overlayRing}
      {cellTint}
      {portalTarget
        ? createPortal(
            renderLayer(
              <div ref={attachCard} role="tooltip">
                {cardContent}
              </div>,
              {
                x: cardPosition.x,
                y: cardPosition.y,
                // Native Popover keeps a closed host out of layout itself, so
                // remove our guard before showPopover() measures it. Layer's
                // reduced fallback needs the explicit closed display state.
                style: shouldHideLayerHost ? {display: 'none'} : undefined,
                xstyle: [styles.card, touchKept && styles.cardKept],
              },
            ),
            portalTarget,
          )
        : null}
    </>
  );
}
