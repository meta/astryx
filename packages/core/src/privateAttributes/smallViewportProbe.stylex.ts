// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file privateAttributes/smallViewportProbe.stylex.ts
 * @input The hidden element a touch BottomSheet measures the small viewport with
 * @output smallViewportProbeProps, which mark that element, and
 *   isSmallViewportProbe, which reads the mark
 * @position Owner module of the private small-viewport-probe attribute: the
 *   only file that writes its name. BottomSheetPanel spreads the props on its
 *   probe. No package entry exports it.
 */

/** Spread on the hidden element that measures `100svh` for a touch sheet. */
export const smallViewportProbeProps = {
  'data-astryx-small-viewport-probe': '',
} as const;

/** Whether `element` is that hidden element. */
export function isSmallViewportProbe(element: Element): boolean {
  return element.hasAttribute('data-astryx-small-viewport-probe');
}
