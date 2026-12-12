// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * UIPageControl's tap convention for PageDots: a tap on the trailing half of the row moves one page forward, on the
 * leading half one page back. Under RTL the trailing half is the left one. Pure, so both directions are testable.
 */
export function tapStep(
  locationX: number,
  rowWidth: number,
  isRTL: boolean,
): 1 | -1 {
  const isRightHalf = locationX >= rowWidth / 2;
  return isRightHalf !== isRTL ? 1 : -1;
}
