// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file marks/heatmapHook.ts
 * @input Nothing; the heatmapGL factory records each series it builds
 * @output The realm-shared record of built-in heatmap series, which Chart and
 *   ChartTooltip read to find a chart's heatmaps
 * @position Package-internal; Chart and ChartTooltip read it, and
 *   marks/heatmapGL.tsx fills it
 *
 * Chart and ChartTooltip import only this record, not the heatmap mark, so a
 * chart without a heatmap ships none of the heatmap's code. A chart's series
 * are built before it renders, so the record is filled for the first render.
 */

import type {SeriesDef} from '../types';
import {chartsSlot} from '../sharedSlot';

/** What a built-in heatmap series reads, for the chart's tooltip and table. */
export interface HeatmapCells {
  readonly xKey: string;
  readonly yKey: string;
  readonly valueKey: string;
  readonly cellGap: number;
}

interface HeatmapHook {
  readonly records: WeakMap<object, HeatmapCells>;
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

/**
 * What the built-in heatmapGL factory recorded for `def`, or undefined for a
 * series that factory did not build, whatever its `type`.
 */
export function readHeatmapCells(def: SeriesDef): HeatmapCells | undefined {
  return heatmapHook.records.get(def);
}
