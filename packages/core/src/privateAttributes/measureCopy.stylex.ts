// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file privateAttributes/measureCopy.stylex.ts
 * @input The hidden container OverflowList renders to measure its items
 * @output measureCopyProps, which mark that container, and isInMeasureCopy,
 *   which reads the mark on an element or its ancestors
 * @position Owner module of the private measure-copy attribute: the only file
 *   that writes its name. OverflowList spreads the props on its measuring
 *   wrapper. utils/useFocusAcrossSwap.ts reads it, so a measuring copy of a
 *   control takes no focus hand-off. No package entry exports it.
 */

/** Spread on a hidden container that holds a measuring copy of its items. */
export const measureCopyProps = {'data-astryx-measure-copy': ''} as const;

/** Whether `element` is in a measuring copy: it renders only to be measured. */
export function isInMeasureCopy(element: Element): boolean {
  return element.closest('[data-astryx-measure-copy]') != null;
}
