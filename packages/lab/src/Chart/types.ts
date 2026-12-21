// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file types.ts
 * @output Chart types, scale context, and margin convention
 * @position Foundation types consumed by all chart sub-components
 */

import type {ScaleLinear, ScaleBand, ScaleTime} from 'd3-scale';

/** Margin convention for chart SVG */
export interface ChartMargin {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

/** Any d3 scale that maps a domain to a pixel range */
export type ChartScale =
  ScaleLinear<number, number> | ScaleBand<string> | ScaleTime<number, number>;

/** Resolved data coordinates from pixel position */
export interface DataPoint {
  /** X value in data space (number for linear, string for band) */
  x: number | string | null;
  /** Y value in data space */
  y: number;
  /** Pixel x within the plot area */
  px: number;
  /** Pixel y within the plot area */
  py: number;
}

/** The heatmap cell under a plot position. */
export interface ChartCell {
  /** Column category (the value under the heatmap's xKey) */
  column: string;
  /** Row category (the value under the heatmap's yKey) */
  row: string;
  /** Data key of the column category */
  columnKey: string;
  /** Data key of the row category */
  rowKey: string;
  /** Data key of the cell value */
  valueKey: string;
  /** The row of data that fills the cell, or null when its value is missing */
  datum: Record<string, unknown> | null;
  /** Index of `datum` in the chart's data, or -1 when the value is missing */
  index: number;
}

/** Finds the heatmap cell at a position in plot pixels, or null outside every cell. */
export type ChartCellLookup = (px: number, py: number) => ChartCell | null;

/** Scale context provided by Chart to children */
export interface ChartContext {
  /** Inner width (SVG width minus margins) */
  width: number;
  /** Inner height (SVG height minus margins) */
  height: number;
  /** Margin offsets */
  margin: ChartMargin;
  /** The data key used for x-axis values */
  xKey: string;
  /** The full dataset */
  data: Record<string, unknown>[];
  /** X scale — band for categorical, linear/time for continuous */
  xScale: ChartScale;
  /** Y scale — typically linear */
  yScale: ScaleLinear<number, number>;
  /** Ref to the SVG element — used for coordinate transforms */
  svgRef: React.RefObject<SVGSVGElement | null>;
  /**
   * Convert a pointer event to data coordinates.
   * Handles SVG coordinate transform (margin offset) automatically.
   */
  pointerToData: (e: React.PointerEvent) => DataPoint;
  /**
   * Convert pixel coordinates (relative to plot area) to data values.
   */
  pixelToData: (px: number, py: number) => DataPoint;
  /**
   * Cell lookup of the chart's heatmap, or null when the chart has none.
   * ChartTooltip reads it to name the hovered cell instead of a point.
   */
  cellLookupRef: React.RefObject<ChartCellLookup | null>;
}
