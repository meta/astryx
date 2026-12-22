// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file ChartCellContext.ts
 * @output Private context that lets a heatmap share its cells with Chart and
 *   ChartTooltip: the cell under a plot position, the current cell for a
 *   column and row, and the one hovered pair that Chart tints and
 *   ChartTooltip describes
 * @position Provided by Chart; written by ChartHeatmapGL; read by ChartTooltip
 */

import {createContext, useContext} from 'react';

/** A heatmap cell: a column and row pair, filled or missing. */
export interface ChartCell {
  column: string;
  row: string;
  columnKey: string;
  rowKey: string;
  valueKey: string;
  /** The data row that fills the cell, or null when its value is missing */
  datum: Record<string, unknown> | null;
  /** Index of `datum` in the chart's data, or -1 when the value is missing */
  index: number;
}

/** The box a cell paints, in plot pixels. */
export interface ChartCellBox {
  x0: number;
  y0: number;
  width: number;
  height: number;
}

/** A heatmap's cells, as the canvas draws them for the current data. */
export interface ChartCellSource {
  /** The cell whose band step contains the position, or null. */
  cellAt(px: number, py: number): ChartCell | null;
  /** The current cell for a pair, or null when the pair no longer exists. */
  cellFor(column: string, row: string): ChartCell | null;
  /** The box the canvas paints for a pair, or null when it no longer exists. */
  boxFor(column: string, row: string): ChartCellBox | null;
}

/** A hovered column and row pair. */
export interface ChartCellPair {
  column: string;
  row: string;
}

export interface ChartCellContextValue {
  source: ChartCellSource | null;
  /** The one hovered pair; Chart tints it and ChartTooltip describes it */
  hoveredCell: ChartCellPair | null;
  /**
   * The number of mounted ChartTooltips. While one is mounted, its pointer
   * handlers set the hovered pair, so there is one gesture path.
   */
  tooltipCountRef: React.RefObject<number>;
  setSource: (
    update: (prev: ChartCellSource | null) => ChartCellSource | null,
  ) => void;
  setHoveredCell: (
    update: (prev: ChartCellPair | null) => ChartCellPair | null,
  ) => void;
  /**
   * Asks Chart to let a sideways touch drag scrub while vertical swipes and
   * pinch zoom stay with the page. Call from a ref callback; the returned
   * function releases the claim.
   */
  claimSidewaysScrub: () => () => void;
  /**
   * Ends a ChartTooltip's kept touch selection of a cell. A heatmap that
   * unmounts calls it, so no hidden selection stays behind.
   */
  keptCellDismissRef: React.RefObject<(() => void) | null>;
}

const CellCtx = createContext<ChartCellContextValue | null>(null);

export const ChartCellProvider = CellCtx.Provider;

/** The chart's cell context, or null outside a Chart. */
export function useChartCells(): ChartCellContextValue | null {
  return useContext(CellCtx);
}

/** Whether two pairs name the same cell. */
export function isSamePair(
  a: ChartCellPair | null,
  b: ChartCellPair | null,
): boolean {
  return a?.column === b?.column && a?.row === b?.row;
}
