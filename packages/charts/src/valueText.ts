// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file valueText.ts
 * @output The shared default value text, the resolvers that turn one chart
 *         value into display text, with or without a declared format, and
 *         the cell cap that the hidden tables share
 * @position Used by Chart and the heatmap mark (hidden tables), ChartTooltip
 *           (default body) and ChartAxis (default tick text), so every
 *           surface shows the same text for the same value.
 */

import type {CalendarSystem, Locale} from '@astryxdesign/core/i18n';
import type {ChartValueFormat} from './types';

/** The default text for a present value with no declared format. */
export const defaultValueText: (value: unknown) => string = String;

/**
 * Returns the display text for one chart value. An empty value (`null` or
 * `undefined`) reads `noDataText`. Every other value, `NaN` and infinities
 * included, reads its default text.
 */
export function resolveValueText(value: unknown, noDataText: string): string {
  return value == null ? noDataText : defaultValueText(value);
}

/** The most body cells a hidden table renders. Above it, a summary stands in. */
export const MAX_TABLE_CELLS = 100;

/** What a format call needs beside the value. */
export interface ValueTextContext {
  /** The translated text for an empty value or a nullish format result. */
  readonly noDataText: string;
  readonly locale: Locale;
  readonly calendar: CalendarSystem;
  /** The x text of a time chart without `formatXValue`; absent elsewhere. */
  readonly timeXFormat?: ChartValueFormat;
}

/**
 * Returns the display text for one chart value with an optional format.
 * The format receives every value, empty values included. A `null` or
 * `undefined` result reads `noDataText`; a string, empty included, reads as
 * given. Without a format, the value reads as `resolveValueText` gives it.
 */
export function formatValueText(
  value: unknown,
  format: ChartValueFormat | undefined,
  context: ValueTextContext,
): string {
  if (format == null) {
    return resolveValueText(value, context.noDataText);
  }
  return format(value, context.locale, context.calendar) ?? context.noDataText;
}

/**
 * Returns the display text for one x value: the chart's `formatXValue`, or
 * on a time axis without one, the date text of `context.timeXFormat`.
 */
export function formatXText(
  value: unknown,
  formatXValue: ChartValueFormat | undefined,
  context: ValueTextContext,
): string {
  return formatValueText(value, formatXValue ?? context.timeXFormat, context);
}
