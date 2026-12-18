// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/OverflowList/internal/fit.ts
 * @input Measured item widths, the indicator's width, the available width, the gap and the row budget
 * @output `fitCount`: how many items OverflowList shows
 * @position Pure layout arithmetic for OverflowList (unit-tested on its own). Not exported from the package.
 * Rule: the largest count in [floor, cap] whose items, in order, plus the indicator when any collapse, pack greedily
 * into at most `rows` rows of the available width; `floor` (minVisibleItems) is shown even when it does not fit.
 */
import {OVERFLOW_FIT_TOLERANCE} from '../OverflowList.styles';

export interface FitInput {
  widths: readonly number[];
  indicator: number;
  available: number;
  gap: number;
  rows: number;
  floor: number;
  cap: number;
  /** collapseFrom 'end': the first items stay and the indicator follows them; 'start': the last items stay. */
  fromEnd: boolean;
}

export function fitCount({
  widths,
  indicator,
  available,
  gap,
  rows,
  floor,
  cap,
  fromEnd,
}: FitInput): number {
  const limit = available + OVERFLOW_FIT_TOLERANCE;
  const packs = (count: number) => {
    const shown = fromEnd
      ? widths.slice(0, count)
      : widths.slice(widths.length - count);
    const all =
      count < widths.length
        ? fromEnd
          ? [...shown, indicator]
          : [indicator, ...shown]
        : shown;
    let used = 1;
    let line = 0;
    for (const width of all) {
      if (line === 0) {
        line = width;
      } else if (line + gap + width <= limit) {
        line += gap + width;
      } else {
        used += 1;
        line = width;
      }
      if (line > limit) {
        return false;
      }
    }
    return used <= rows;
  };
  for (let count = cap; count > floor; count--) {
    if (packs(count)) {
      return count;
    }
  }
  return floor;
}
