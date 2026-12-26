// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file scrollStopTabIndex.ts
 * @input Whether a scroll viewport is a Tab stop now, and whether it may hold
 *   focus
 * @output scrollStopTabIndex, the viewport's tabIndex
 * @position Internal. useScrollableArea and StackItemScrollRegion share it, so
 *   a viewport that stops scrolling keeps focus in both.
 */

/**
 * A scroll viewport's tabIndex: 0 while it is a Tab stop. Once it stops, a
 * viewport that may still hold focus keeps -1, so the browser does not blur
 * it; otherwise it has none.
 */
export function scrollStopTabIndex(
  isTabStop: boolean,
  mayHoldFocus: boolean,
): 0 | -1 | undefined {
  return isTabStop ? 0 : mayHoldFocus ? -1 : undefined;
}
