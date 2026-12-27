// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/ProgressBar/internal/markLabels.ts
 * @input The marks' tick positions, their labels' measured widths, the track width and the gap between labels
 * @output Each label's left edge and row under the track
 * @position ProgressBar's mark labels (drawn under the track: core's hover tooltip has no touch equivalent). Not exported.
 */
/**
 * Where each mark label goes: centred on its tick and kept inside the track, on the first row where it clears the label
 * before it by `gap` (labels too close to share a row move to the next one rather than overlap). `widths` are measured;
 * a label not measured yet is placed at 0 on row 0 (and drawn transparent).
 */
export function placeMarkLabels(
  centres: readonly number[],
  widths: readonly (number | undefined)[],
  trackWidth: number,
  gap: number,
): {left: number; row: number}[] {
  const rowEnds: number[] = [];
  const order = centres
    .map((centre, index) => ({centre, index}))
    .sort((x, y) => x.centre - y.centre);
  const placed: {left: number; row: number}[] = centres.map(() => ({
    left: 0,
    row: 0,
  }));
  for (const {centre, index} of order) {
    const width = widths[index];
    if (width === undefined || trackWidth <= 0) {
      continue;
    }
    const left = Math.min(
      Math.max(0, centre - width / 2),
      Math.max(0, trackWidth - width),
    );
    let row = rowEnds.findIndex(end => left >= end + gap);
    if (row < 0) {
      row = rowEnds.length;
    }
    rowEnds[row] = left + width;
    placed[index] = {left, row};
  }
  return placed;
}
