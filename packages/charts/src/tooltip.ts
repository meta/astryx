// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file tooltip.ts
 * @output Tooltip types + series-value derivation
 * @position Used by Chart to bridge series + hovered datum → tooltip rows.
 *           Mirrors the legend.ts split: data shaping lives here, presentation
 *           lives in ChartTooltip.tsx.
 */

import {DEFAULT_SERIES_COLOR, isUtilityMarkType, type SeriesDef} from './types';
import type {StackPlace} from './stackSections';
import {formatValueText, type ValueTextContext} from './valueText';

/**
 * One row of tooltip data — represents a single series' value at the
 * hovered x-position. Stable shape so custom `render` functions can rely on it.
 */
export interface TooltipSeriesValue {
  /** Series key (matches SeriesDef.key) */
  key: string;
  /** Display label — falls back to key when not set on the series */
  label: string;
  /** Series color token */
  color: string;
  /** Mark type — drives swatch variant in the default render */
  type: string;
  /** Raw value at the hovered x for this series */
  value: unknown;
  /**
   * The text the default tooltip shows for `value`: the series' `formatValue`
   * result, or the chart's default text.
   */
  formattedValue: string;
  /**
   * The series' stack name, as written, on a row of a bar series in a grouped
   * stack: a bar `group` whose shown bar series use two or more `stack` names.
   * Absent on every other row.
   */
  stack?: string;
}

/**
 * Build the ordered list of tooltip rows for a given hovered datum.
 * Skips utility marks, series that read no data key, and any series the
 * layout couldn't resolve. Each row's text uses its own series' format, and a
 * row of a series in `stacks` carries that series' stack name. `placed`
 * receives the place of each such row, for the default card's sections.
 *
 * Pure / synchronous — safe to memoize on the caller.
 */
export function deriveTooltipSeriesValues(
  series: readonly SeriesDef[],
  datum: Record<string, unknown> | undefined,
  resolvedKeys: ReadonlySet<string>,
  textContext: ValueTextContext,
  stacks?: ReadonlyMap<SeriesDef, StackPlace>,
  placed?: Map<TooltipSeriesValue, StackPlace>,
): TooltipSeriesValue[] {
  if (!datum) {
    return [];
  }
  const out: TooltipSeriesValue[] = [];
  for (const s of series) {
    if (isUtilityMarkType(s.type) || s.dataKeys.length === 0) {
      continue;
    }
    // resolvedKeys holds layout-assigned _uids (collision-free), not `key`.
    if (!s._uid || !resolvedKeys.has(s._uid)) {
      continue;
    }
    const value = datum[s.dataKeys[0]];
    const place = stacks?.get(s);
    const row: TooltipSeriesValue = {
      key: s.key,
      label: s.label ?? s.key,
      // Same representative-color precedence as the legend, so a series' tooltip
      // swatch and legend swatch always match.
      color: s.color ?? s._resolvedColor ?? DEFAULT_SERIES_COLOR,
      type: s.type,
      value,
      formattedValue: formatValueText(value, s.formatValue, textContext),
      ...(place?.[2] != null && {stack: place[2]}),
    };
    if (place) {
      placed?.set(row, place);
    }
    out.push(row);
  }
  return out;
}

/**
 * Whether the chart draws more than one primary series. The default card then
 * labels every row, also when only one row resolves at the hovered x.
 */
export function hasMultiplePrimarySeries(
  series: readonly SeriesDef[],
): boolean {
  return series.filter(s => !isUtilityMarkType(s.type)).length > 1;
}

/**
 * Whether a series should render a hover dot at the focused index.
 * Bars get a band-highlight rect instead, and utility marks have no
 * data point to highlight.
 */
export function shouldRenderHoverDot(seriesType: string): boolean {
  return seriesType !== 'bar' && !isUtilityMarkType(seriesType);
}
