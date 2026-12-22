// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file ChartTooltip.tsx
 * @output Hover tooltip with optional crosshair lines, rendered in the top layer;
 *   over a heatmap it names the hovered cell and draws no crosshair or dot
 * @position Child of Chart; reads scales from context
 *
 * Combines tooltip content and crosshair display into one component.
 * Uses the Astryx Layer system (Popover API) so the tooltip renders above
 * all other content — portaled to the chart container div (outside SVG).
 */

'use client';

import {useState, useCallback, useMemo, useRef, type ReactNode} from 'react';
import {createPortal} from 'react-dom';
import {useLayer, useLayerDismissal} from '@astryxdesign/core/Layer';
import {useTranslator} from '@astryxdesign/core/i18n';
import {useChart} from './ChartContext';
import {
  createPointerGestureState,
  pointerGestureHandlers,
  suspendPointerGesture,
  type PointerGestureState,
} from './pointerGesture';
import {
  isSamePair,
  useChartCells,
  type ChartCellPair,
} from './ChartCellContext';
import {xPixel} from './utils';
import type {DataPoint} from './types';

/**
 * Crosshair mode:
 * - `'x'` — vertical line only (most common for time series)
 * - `'y'` — horizontal line only
 * - `'xy'` — both axes
 * - `false` — no crosshair lines
 */
export type ChartCrosshairMode = 'x' | 'y' | 'xy' | false;

export interface ChartTooltipProps {
  /**
   * Custom render function for tooltip content.
   * Receives the nearest data point and its index.
   * Over a heatmap, it receives the hovered cell's data row. For a cell
   * whose value is missing, it receives only the column and row values,
   * and the index is -1.
   * Return `null` to hide the tooltip card while keeping crosshair visible.
   *
   * @default Renders all keys as "key: value" lines
   */
  render?: (datum: Record<string, unknown>, index: number) => ReactNode;

  /**
   * Crosshair line display mode.
   * - `'x'` — vertical crosshair line (default)
   * - `'y'` — horizontal crosshair line
   * - `'xy'` — both axes
   * - `false` — no crosshair lines, tooltip only
   *
   * @default 'x'
   */
  crosshair?: ChartCrosshairMode;

  /**
   * Whether to show axis value labels on the crosshair lines.
   * Only relevant when `crosshair` is not `false`.
   *
   * @default false
   */
  crosshairLabels?: boolean;

  /**
   * Whether to snap to the nearest data point (true) or follow
   * the pointer freely (false). Snap mode finds the closest datum
   * by x-distance and positions the tooltip at that point.
   *
   * @default true
   */
  snap?: boolean;

  /**
   * Format function for x-axis crosshair label.
   */
  xFormat?: (value: number | string | null) => string;

  /**
   * Format function for y-axis crosshair label.
   */
  yFormat?: (value: number) => string;

  /**
   * Color for crosshair lines.
   * @default 'var(--color-border-emphasized)'
   */
  crosshairColor?: string;

  /**
   * Whether to show a dot indicator at the snapped data point.
   * @default true
   */
  dot?: boolean;
}

/**
 * Chart tooltip with integrated crosshair.
 *
 * Renders crosshair lines within the SVG and a floating tooltip card
 * in the top layer (via Popover API, portaled outside the SVG).
 *
 * @example
 * ```
 * <ChartTooltip />
 * <ChartTooltip crosshair="xy" crosshairLabels />
 * <ChartTooltip crosshair={false} />
 * <ChartTooltip render={(d) => <span>{d.month}: ${d.revenue}</span>} />
 * ```
 */
export function ChartTooltip({
  render,
  crosshair = 'x',
  crosshairLabels = false,
  snap = true,
  xFormat,
  yFormat,
  crosshairColor = 'var(--color-border-emphasized)',
  dot = true,
}: ChartTooltipProps) {
  const {data, xKey, xScale, yScale, width, height, svgRef, pointerToData} =
    useChart();
  const cells = useChartCells();
  const cellSource = cells?.source ?? null;
  const hoveredCell = cells?.hoveredCell ?? null;
  const setHoveredCell = cells?.setHoveredCell;
  const tooltipCountRef = cells?.tooltipCountRef;
  const claimScrub = cells?.claimSidewaysScrub;
  const keptCellDismissRef = cells?.keptCellDismissRef;
  const t = useTranslator();

  const [hoverState, setHoverState] = useState<{
    index: number;
    point: DataPoint;
  } | null>(null);

  // Screen-space coords for the tooltip popover
  const [tooltipCoords, setTooltipCoords] = useState({x: 0, y: 0});
  const layerContainerRef = useRef<HTMLElement | null>(null);
  const gestureRef = useRef<PointerGestureState>(createPointerGestureState());
  const captureRef = useRef<SVGRectElement | null>(null);
  const [touchKept, setTouchKept] = useState(false);

  const layer = useLayer({mode: 'fixed'});

  // Find nearest data point. Uses Euclidean distance for scatter (linear x)
  // and x-only distance for categorical/time series (band x).
  const findNearest = useCallback(
    (px: number, py: number): {index: number; point: DataPoint} | null => {
      if (data.length === 0) {
        return null;
      }

      let closestIdx = 0;
      let minDist = Infinity;

      // Determine y keys (all numeric keys that aren't xKey)
      const yKeys =
        data.length > 0
          ? Object.keys(data[0]).filter(
              k => k !== xKey && typeof data[0][k] === 'number',
            )
          : [];

      for (let i = 0; i < data.length; i++) {
        const datum = data[i];
        const datumPx = xPixel(datum, xKey, xScale);
        const dx = datumPx - px;

        // For each y key, compute distance to that point
        let bestDistForDatum = Infinity;
        let _bestYKey = yKeys[0];

        for (const yk of yKeys) {
          const yv = datum[yk];
          if (typeof yv !== 'number') {
            continue;
          }
          const datumPy = yScale(yv);
          const dy = datumPy - py;
          const dist = dx * dx + dy * dy; // squared euclidean
          if (dist < bestDistForDatum) {
            bestDistForDatum = dist;
            _bestYKey = yk;
          }
        }

        if (bestDistForDatum < minDist) {
          minDist = bestDistForDatum;
          closestIdx = i;
        }
      }

      const datum = data[closestIdx];
      const dpx = xPixel(datum, xKey, xScale);

      // Use the y value of the closest key for this datum
      let bestY = 0;
      let bestPy = height / 2;
      let bestDist = Infinity;
      for (const yk of yKeys) {
        const yv = datum[yk];
        if (typeof yv !== 'number') {
          continue;
        }
        const dpy = yScale(yv);
        const dx = dpx - px;
        const dy = dpy - py;
        const dist = dx * dx + dy * dy;
        if (dist < bestDist) {
          bestDist = dist;
          bestY = yv;
          bestPy = dpy;
        }
      }

      return {
        index: closestIdx,
        point: {
          x: datum[xKey] as number | string | null,
          y: bestY,
          px: dpx,
          py: bestPy,
        },
      };
    },
    [data, xKey, xScale, yScale, height],
  );

  const updateTooltip = useCallback(
    (e: React.PointerEvent<SVGRectElement>) => {
      const dataPoint = pointerToData(e);

      // A heatmap has cells, not points: the tooltip sets the chart's one
      // hovered pair, which Chart tints and the card describes. The card
      // reads the cell's data at render, so a data change cannot leave it
      // naming another row.
      if (cellSource && setHoveredCell) {
        const cell = cellSource.cellAt(dataPoint.px, dataPoint.py);
        const pair: ChartCellPair | null = cell && {
          column: cell.column,
          row: cell.row,
        };
        setHoveredCell(prev => (isSamePair(prev, pair) ? prev : pair));
        if (cell) {
          setHoverState({index: -1, point: dataPoint});
          setTooltipCoords({x: e.clientX + 12, y: e.clientY - 8});
          layer.show();
        } else {
          setHoverState(null);
          layer.hide();
        }
        if (!layerContainerRef.current && svgRef.current) {
          layerContainerRef.current = svgRef.current.parentElement;
        }
        return;
      }

      const result = snap
        ? findNearest(dataPoint.px, dataPoint.py)
        : {index: -1, point: dataPoint};

      if (result) {
        setHoverState(result);
        setTooltipCoords({x: e.clientX + 12, y: e.clientY - 8});
        layer.show();
      }

      // Resolve portal container on first interaction
      if (!layerContainerRef.current && svgRef.current) {
        layerContainerRef.current = svgRef.current.parentElement;
      }
    },
    [
      pointerToData,
      findNearest,
      snap,
      layer,
      svgRef,
      cellSource,
      setHoveredCell,
    ],
  );

  const clearTooltip = useCallback(() => {
    setHoverState(null);
    setHoveredCell?.(() => null);
    layer.hide();
  }, [layer, setHoveredCell]);

  // A press on the selection that a lift kept toggles it off.
  const isSelected = useCallback(
    (e: React.PointerEvent<SVGRectElement>) => {
      const p = pointerToData(e);
      if (cellSource) {
        const cell = cellSource.cellAt(p.px, p.py);
        return (
          cell != null &&
          hoveredCell != null &&
          cell.column === hoveredCell.column &&
          cell.row === hoveredCell.row
        );
      }
      if (!hoverState) {
        return false;
      }
      // Without snapping, the kept point is free; the same column is the
      // one nearest to it.
      const kept = snap
        ? hoverState.index
        : findNearest(hoverState.point.px, hoverState.point.py)?.index;
      return kept != null && findNearest(p.px, p.py)?.index === kept;
    },
    [pointerToData, cellSource, hoveredCell, snap, hoverState, findNearest],
  );

  const gesture = useMemo(
    () =>
      pointerGestureHandlers<React.PointerEvent<SVGRectElement>>(
        gestureRef.current,
        {
          select: updateTooltip,
          clear: clearTooltip,
          host: () => captureRef.current,
          isSelected,
          onKeptChange: (kept, dismiss) => {
            setTouchKept(kept);
            if (keptCellDismissRef) {
              keptCellDismissRef.current = kept && cellSource ? dismiss : null;
            }
          },
        },
      ),
    [updateTooltip, clearTooltip, isSelected, keptCellDismissRef, cellSource],
  );

  // A kept touch card joins the shared Escape stack, so one Escape closes
  // only the topmost layer.
  useLayerDismissal({
    isActive: touchKept,
    onDismiss: gesture.dismiss,
    getContainer: () =>
      captureRef.current?.ownerSVGElement?.parentElement ?? null,
  });

  // While mounted, this tooltip's handlers set the chart's hovered cell, so
  // the heatmap's own tracking stands down.
  const attachCapture = useCallback(
    (rect: SVGRectElement | null) => {
      captureRef.current = rect;
      if (!rect || !tooltipCountRef) {
        return;
      }
      tooltipCountRef.current += 1;
      const releaseScrub = claimScrub?.() ?? (() => {});
      return () => {
        tooltipCountRef.current -= 1;
        releaseScrub();
        suspendPointerGesture(gestureRef.current);
        // A heatmap that stays mounted does not own this selection.
        if (gestureRef.current.kept) {
          gestureRef.current.kept = false;
          setHoveredCell?.(() => null);
          setTouchKept(false);
          if (keptCellDismissRef) {
            keptCellDismissRef.current = null;
          }
        }
        captureRef.current = null;
      };
    },
    [tooltipCountRef, claimScrub, setHoveredCell, keptCellDismissRef],
  );

  const fmtX =
    xFormat ??
    ((v: number | string | null) =>
      v != null ? (typeof v === 'number' ? v.toFixed(1) : String(v)) : '');
  const fmtY = yFormat ?? ((v: number) => v.toFixed(1));

  const datum = hoverState ? data[hoverState.index] : null;
  const point = hoverState?.point ?? null;

  const defaultRender = (d: Record<string, unknown>) => (
    <div
      style={{display: 'flex', flexDirection: 'column', gap: 2, fontSize: 12}}>
      {Object.entries(d).map(([k, v]) => (
        <div key={k}>
          <span style={{color: 'var(--color-text-secondary)'}}>{k}:</span>{' '}
          <span style={{fontWeight: 500}}>{String(v)}</span>
        </div>
      ))}
    </div>
  );

  let showCard = false;
  let cardContent: ReactNode = null;
  if (cellSource) {
    const cell =
      hoverState && hoveredCell
        ? cellSource.cellFor(hoveredCell.column, hoveredCell.row)
        : null;
    showCard = cell != null;
    if (cell?.datum) {
      cardContent = render
        ? render(cell.datum, cell.index)
        : defaultRender(cell.datum);
    } else if (cell) {
      const place = {[cell.columnKey]: cell.column, [cell.rowKey]: cell.row};
      cardContent = render
        ? render(place, -1)
        : defaultRender({...place, [cell.valueKey]: t('@astryx.chart.noData')});
    }
  } else if (datum && hoverState && hoverState.index >= 0) {
    showCard = true;
    cardContent = render
      ? render(datum, hoverState.index)
      : defaultRender(datum);
  }

  const showX = crosshair === 'x' || crosshair === 'xy';
  const showY = crosshair === 'y' || crosshair === 'xy';

  // Portal target: the chart's container div (parent of the SVG)
  const portalTarget =
    layerContainerRef.current ?? svgRef.current?.parentElement;

  return (
    <>
      <g>
        {/* Event capture rect — pointer events only, no capture/selection */}
        <rect
          ref={attachCapture}
          x={0}
          y={0}
          width={width}
          height={height}
          fill="transparent"
          style={{touchAction: 'pan-y pinch-zoom'}}
          onPointerDown={gesture.down}
          onPointerMove={gesture.move}
          onPointerUp={gesture.up}
          onPointerCancel={gesture.cancel}
          onPointerLeave={gesture.leave}
        />

        {point && !cellSource && (
          <>
            {/* Vertical crosshair line */}
            {showX && (
              <line
                x1={point.px}
                x2={point.px}
                y1={0}
                y2={height}
                stroke={crosshairColor}
                strokeWidth={1}
                strokeDasharray="3 3"
                pointerEvents="none"
              />
            )}

            {/* Horizontal crosshair line */}
            {showY && (
              <line
                x1={0}
                x2={width}
                y1={point.py}
                y2={point.py}
                stroke={crosshairColor}
                strokeWidth={1}
                strokeDasharray="3 3"
                pointerEvents="none"
              />
            )}

            {/* Data point indicator dot */}
            {dot && snap && hoverState && hoverState.index >= 0 && (
              <circle
                cx={point.px}
                cy={point.py}
                r={4}
                fill="var(--color-background-surface)"
                stroke={crosshairColor}
                strokeWidth={2}
                pointerEvents="none"
              />
            )}

            {/* X-axis label */}
            {crosshairLabels && showX && point.x != null && (
              <g
                transform={`translate(${point.px},${height})`}
                pointerEvents="none">
                <rect
                  x={-24}
                  y={2}
                  width={48}
                  height={16}
                  rx={4}
                  fill="var(--color-background-popover)"
                  stroke={crosshairColor}
                  strokeWidth={0.5}
                />
                <text
                  y={14}
                  textAnchor="middle"
                  fontSize={10}
                  fill="var(--color-text-primary)">
                  {fmtX(point.x)}
                </text>
              </g>
            )}

            {/* Y-axis label */}
            {crosshairLabels && showY && (
              <g transform={`translate(0,${point.py})`} pointerEvents="none">
                <rect
                  x={-48}
                  y={-8}
                  width={44}
                  height={16}
                  rx={4}
                  fill="var(--color-background-popover)"
                  stroke={crosshairColor}
                  strokeWidth={0.5}
                />
                <text
                  x={-26}
                  dy="0.35em"
                  textAnchor="middle"
                  fontSize={10}
                  fill="var(--color-text-primary)">
                  {fmtY(point.y)}
                </text>
              </g>
            )}
          </>
        )}
      </g>

      {/* Tooltip card — portaled outside SVG into chart container div */}
      {portalTarget &&
        createPortal(
          layer.render(
            showCard ? (
              <div
                style={{
                  background: 'var(--color-background-popover)',
                  border: '1px solid var(--color-border)',
                  borderRadius: 8,
                  padding: '8px 12px',
                  boxShadow: 'var(--shadow-med)',
                  whiteSpace: 'nowrap',
                  width: 'fit-content',
                  pointerEvents: 'none',
                }}>
                {cardContent}
              </div>
            ) : null,
            {x: tooltipCoords.x, y: tooltipCoords.y},
          ),
          portalTarget,
        )}
    </>
  );
}
