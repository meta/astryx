// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file marks/heatmapHook.ts
 * @input Nothing; the heatmapGL factory records each series it builds
 * @output The realm-shared record of built-in heatmap series, which
 *   ChartTooltip and the heatmap tables read to find a chart's heatmaps,
 *   the hidden tables that the factory installs for Chart, kept per React
 *   copy, and the tooltip's cell model
 * @position Package-internal; Chart and ChartTooltip read it, and
 *   marks/heatmapGL.tsx fills it
 *
 * Chart and ChartTooltip import only this record, not the heatmap mark, so a
 * chart without a heatmap ships none of the heatmap's code. A chart's series
 * are built before it renders, so the record is filled for the first render.
 */

import {useState, type ComponentType} from 'react';
import type {ScaleBand} from 'd3-scale';
import type {ChartScale, ChartValueFormat, SeriesDef} from '../types';
import type {ValueTextContext} from '../valueText';
import type {TooltipSeriesValue} from '../tooltip';
import type {ViewportBox} from '../cardPlacement';
import {chartsSlot} from '../sharedSlot';

/** What a built-in heatmap series reads, for the chart's tooltip and table. */
export interface HeatmapCells {
  readonly xKey: string;
  readonly yKey: string;
  readonly valueKey: string;
  readonly cellGap: number;
}

/**
 * What Chart gives the heatmap tables that the factory installs. The
 * component finds the chart's heatmaps among `series` and reads only the
 * scales from `layout`.
 */
export interface HeatmapTablesProps {
  readonly data: readonly Record<string, unknown>[];
  readonly formatXValue: ChartValueFormat | undefined;
  readonly series: readonly SeriesDef[];
  readonly layout: {
    readonly xScale: ChartScale;
    readonly yBandScale?: ScaleBand<string> | null;
  };
  /** The chart's resolved accessible name. */
  readonly label: string;
  readonly textContext: ValueTextContext;
}

/** One pair's value and the data index of the row that supplies it. */
export interface HeatmapPair {
  readonly value: number;
  readonly index: number;
}

/** The hovered heatmap cell: its column and row categories. */
export interface CellPick {
  readonly column: string;
  readonly row: string;
}

/** A box in plot px. */
export interface CellBox {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** The hovered cell: its indexes, its x value and its tooltip row. */
export interface HoveredCell {
  readonly column: number;
  readonly row: number;
  readonly xValue: unknown;
  readonly seriesValue: TooltipSeriesValue;
}

/** A one-heatmap chart's cells, for the tooltip, per layout and data. */
export interface CellModel {
  readonly def: SeriesDef;
  readonly cells: HeatmapCells;
  readonly columnIndex: ReadonlyMap<string, number>;
  readonly rowIndex: ReadonlyMap<string, number>;
  /** Each pair's last finite value, by column and then row category. */
  readonly pairs: {valueAt(x: string, row: string): number | undefined};
  /** The first data index of each column category. */
  readonly firstRow: ReadonlyMap<string, number>;
  /** The cell whose steps hold a plot position, or null outside every cell. */
  pick(x: number, y: number): CellPick | null;
  /** The box the mark paints a cell in, by column and row index. */
  paintBox(column: number, row: number): CellBox;
  /**
   * The picked cell while its column and row are still in the chart. Its row
   * carries the pair's last finite value, or null for a missing cell.
   */
  hovered(
    pick: CellPick,
    data: readonly Record<string, unknown>[],
    textContext: ValueTextContext,
  ): HoveredCell | null;
  /** A cell's paint box in viewport px, from the plot's viewport origin. */
  anchor(column: number, row: number, left: number, top: number): ViewportBox;
}

interface HeatmapHook {
  readonly records: WeakMap<object, HeatmapCells>;
  /** The tooltip's cell model, which the factory installs. */
  cellModel?: (
    def: SeriesDef,
    cells: HeatmapCells,
    xScale: ScaleBand<string>,
    yScale: ScaleBand<string>,
    data: readonly Record<string, unknown>[],
  ) => CellModel;
}

interface HeatmapTables {
  /**
   * The heatmaps' hidden tables or summaries, which the factory installs,
   * per React copy: keyed by that copy's `useState`. A table uses hooks, so
   * it renders only with the React it was written for.
   */
  readonly byReact: WeakMap<object, ComponentType<HeatmapTablesProps>>;
}

// Copies of Charts share one record per realm, so a series that a copy's
// heatmapGL built is a built-in heatmap to every copy.
export const heatmapHook: HeatmapHook = chartsSlot(
  'heatmap/registry',
  1,
  (): HeatmapHook => ({records: new WeakMap()}),
  (value): value is HeatmapHook =>
    typeof value === 'object' &&
    value !== null &&
    (value as HeatmapHook).records instanceof WeakMap,
);

// The tables have a slot of their own, so the record slot keeps the shape
// that every copy of Charts accepts.
export const heatmapTables: HeatmapTables = chartsSlot(
  'heatmap/tables',
  1,
  (): HeatmapTables => ({byReact: new WeakMap()}),
  (value): value is HeatmapTables =>
    typeof value === 'object' &&
    value !== null &&
    (value as HeatmapTables).byReact instanceof WeakMap,
);

/** The heatmap tables that this React copy's heatmapGL installed, if any. */
export function readHeatmapTables():
  ComponentType<HeatmapTablesProps> | undefined {
  return heatmapTables.byReact.get(useState);
}

/** Installs this React copy's heatmap tables. */
export function installHeatmapTables(table: ComponentType<HeatmapTablesProps>) {
  heatmapTables.byReact.set(useState, table);
}

/**
 * What the built-in heatmapGL factory recorded for `def`, or undefined for a
 * series that factory did not build, whatever its `type`.
 */
export function readHeatmapCells(def: SeriesDef): HeatmapCells | undefined {
  return heatmapHook.records.get(def);
}
