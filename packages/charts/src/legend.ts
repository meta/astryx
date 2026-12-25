// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file legend.ts
 * @output Legend utility — derives legend items from series definitions
 * @position Used by Chart to bridge series → legend items
 */

import {swatchVariantForType} from './ChartSwatch';
import {DEFAULT_SERIES_COLOR, isUtilityMarkType, type SeriesDef} from './types';

/**
 * Whether pointing at or focusing a derived legend item inside Chart
 * highlights its series: `'series'` highlights, `'none'` does not.
 */
export type LegendHighlightBehavior = 'series' | 'none';

/** The highlight behavior a legend config that sets none takes. */
export const DEFAULT_LEGEND_HIGHLIGHT_BEHAVIOR: LegendHighlightBehavior =
  'series';

export interface LegendItem {
  label: string;
  color: string;
  /** Mark type — determines swatch shape (square for bar, line for everything else) */
  type?: string;
}

/**
 * A series appears in the legend if it's a primary (non-utility) mark. Its
 * representative color is the static color, else the root-assigned palette color
 * (so auto-colored AND accessor-colored series still show up — previously an
 * accessor color silently dropped the series from the legend).
 */
function legendColor(series: SeriesDef): string | undefined {
  if (isUtilityMarkType(series.type)) {
    return undefined;
  }
  return series.color ?? series._resolvedColor ?? DEFAULT_SERIES_COLOR;
}

/** A derived legend item and the primary series it stands for. */
export interface DerivedLegendEntry {
  readonly item: LegendItem;
  /** The series in `series` order. They share the item's label, color and swatch shape. */
  readonly series: readonly SeriesDef[];
}

/**
 * Derive legend entries from series definitions. Skips utility marks. Series
 * that share a label, a representative color and a swatch shape read as one
 * key, so they share one entry at the position of the first of them.
 */
export function deriveLegendEntries(
  series: readonly SeriesDef[],
): DerivedLegendEntry[] {
  const entries: {item: LegendItem; series: SeriesDef[]}[] = [];
  // label → color → swatch shape → entry. Nested maps, so no joined key can
  // make two different triples collide.
  const byLook = new Map<
    string,
    Map<string, Map<string, (typeof entries)[number]>>
  >();
  for (const s of series) {
    const color = legendColor(s);
    if (color == null) {
      continue;
    }
    const label = s.label ?? s.key;
    const shape = swatchVariantForType(s.type);
    let byColor = byLook.get(label);
    if (!byColor) {
      byColor = new Map();
      byLook.set(label, byColor);
    }
    let byShape = byColor.get(color);
    if (!byShape) {
      byShape = new Map();
      byColor.set(color, byShape);
    }
    const existing = byShape.get(shape);
    if (existing) {
      existing.series.push(s);
      continue;
    }
    const entry = {item: {label, color, type: s.type}, series: [s]};
    byShape.set(shape, entry);
    entries.push(entry);
  }
  return entries;
}

/** Derive legend items from series definitions (see deriveLegendEntries). */
export function deriveLegendItems(series: readonly SeriesDef[]): LegendItem[] {
  return deriveLegendEntries(series).map(entry => entry.item);
}
