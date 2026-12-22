// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The part of the container's top the window's top band covers (the safe area plus the app's chrome over it, a native
 * header the host reports): the sheet's stops are fractions of the container below it. 0 without top chrome (the safe
 * area alone never moves a sheet: a full-screen map keeps its stops), with an unmeasured container, or when the
 * container starts below the band; never more than the container.
 */
export function inlineSheetTopClearance(input: {
  containerTop: number | null;
  containerHeight: number;
  safeTop: number;
  chromeTop: number;
}): number {
  const {containerTop, containerHeight, safeTop, chromeTop} = input;
  if (chromeTop <= 0 || containerTop === null) {
    return 0;
  }
  const band = Math.max(0, safeTop) + chromeTop;
  return Math.max(
    0,
    Math.min(Math.max(0, containerHeight), band - containerTop),
  );
}
