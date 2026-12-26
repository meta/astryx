// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file rowMeasurement.ts
 * @input The mounted rows' DOM, the stored row offsets and the window's state
 *   at this and the last measurement
 * @output Stored row heights and the scroll position that keeps a visible row
 *   in place
 * @position Row measurement of the private list-windowing module. A consumer
 *   whose rows differ in height passes it to `useListWindow`, so a consumer
 *   of equal rows does not load it.
 */
import type {ListWindowKey} from './useListFocusIsland';
import {createRowOffsets, type RowOffsets} from './rowOffsets';

export interface RowMeasureInputs {
  readonly keys: ReadonlyArray<ListWindowKey>;
  readonly rowHeight: number;
  readonly start: number;
  readonly end: number;
  readonly focusIndex: number | undefined;
  readonly startOffset: number;
  readonly viewportHeight: number;
  readonly revision: number | undefined;
}

export interface RowMeasurer {
  /**
   * Stores heights in `offsets` and returns the new layout, or undefined when
   * no row moved.
   */
  measure: (
    container: HTMLElement,
    offsets: RowOffsets,
    scrollTop: number,
    inputs: RowMeasureInputs,
    last: RowMeasureInputs | undefined,
  ) => {offsets: RowOffsets; scrollTop: number} | undefined;
}

/** Reads the height of each mounted row that `isWanted` accepts, by index. */
export type RowHeightReader = (
  container: HTMLElement,
  isWanted: (index: number) => boolean,
) => [index: number, size: number][];

/** A measured mean this far from the estimate, as a fraction, replaces it. */
const ESTIMATE_TOLERANCE = 0.1;
/** A row that moves by less, in CSS pixels, keeps its stored height. */
const HEIGHT_TOLERANCE = 0.05;
/** A new row this close to its estimate, in CSS pixels, moves no other row. */
const ESTIMATE_MATCH = 0.01;
/** Browsers round the heights of long gaps, so the list can be this far off. */
const EXTENT_TOLERANCE = 2;

const isMounted = (inputs: RowMeasureInputs, index: number) =>
  (index >= inputs.start && index < inputs.end) || index === inputs.focusIndex;

export function createRowMeasurer(readHeights: RowHeightReader): RowMeasurer {
  const measure: RowMeasurer['measure'] = (
    container,
    offsets,
    scrollTop,
    inputs,
    last,
  ) => {
    const {keys, rowHeight, startOffset, viewportHeight} = inputs;
    const rowCount = keys.length;
    const isSameList =
      last !== undefined && last.keys === keys && last.rowHeight === rowHeight;
    const hasNoNewRow =
      isSameList &&
      inputs.start >= last.start &&
      inputs.end <= last.end &&
      (inputs.focusIndex === undefined || isMounted(last, inputs.focusIndex));
    // A scroll that mounts no row reads nothing. A content or layout change
    // reads the rows only when the list is not as tall as the stored heights.
    if (
      hasNoNewRow &&
      (last.revision === inputs.revision ||
        Math.abs(container.offsetHeight - offsets.offset(rowCount)) <=
          EXTENT_TOLERANCE)
    ) {
      return undefined;
    }
    // Rows that stay mounted keep their heights, so only new rows are read.
    const isPartial =
      isSameList && !hasNoNewRow && last.revision === inputs.revision;
    const rows = readHeights(
      container,
      index => index < rowCount && !(isPartial && isMounted(last, index)),
    );
    const changed = rows.filter(
      ([index, size]) =>
        size > 0 &&
        Math.abs((offsets.sizes.get(index) ?? -1) - size) > HEIGHT_TOLERANCE,
    );
    const isMoved = changed.some(
      ([index, size]) =>
        Math.abs(offsets.offset(index + 1) - offsets.offset(index) - size) >
        ESTIMATE_MATCH,
    );
    if (!isMoved) {
      for (const [index, size] of changed) {
        offsets.set(index, size);
      }
      return undefined;
    }
    const lastStartOffset = last?.startOffset ?? startOffset;
    const top = scrollTop - lastStartOffset;
    const bottom = top + viewportHeight;
    const first = offsets.indexAt(Math.max(0, top));
    // The first visible row that was already on screen keeps its place.
    let known = first;
    while (
      known < rowCount &&
      !offsets.sizes.has(known) &&
      offsets.offset(known) < bottom
    ) {
      known++;
    }
    const hasKnown = offsets.sizes.has(known) && offsets.offset(known) < bottom;
    const anchor = hasKnown ? known : first;
    // Unmeasured rows at the end of the list stay at the end.
    const isAtEnd =
      !hasKnown && top > 0 && bottom >= offsets.offset(rowCount) - 1;
    const before = offsets.offset(anchor);
    const beforeSize = offsets.offset(anchor + 1) - before;
    // When most measured rows change together, as after a text-size or column
    // width change, the heights kept for unmounted rows are stale too.
    const changedCount = changed.filter(([index]) =>
      offsets.sizes.has(index),
    ).length;
    const isStale =
      !isPartial && changedCount > 2 && changedCount * 2 > rows.length;
    const next = isStale
      ? createRowOffsets(rowCount, offsets.estimate)
      : offsets;
    for (const [index, size] of isStale ? rows : changed) {
      next.set(index, size);
    }
    const mean = Math.max(rowHeight, next.mean() ?? rowHeight);
    if (Math.abs(mean - next.estimate) > next.estimate * ESTIMATE_TOLERANCE) {
      next.estimate = mean;
    }
    if (isAtEnd) {
      return {
        offsets: next,
        scrollTop: startOffset + next.offset(rowCount) - viewportHeight,
      };
    }
    if (top <= 0) {
      return {offsets: next, scrollTop};
    }
    // An anchor that starts above the viewport keeps the fraction scrolled
    // past. A header can change height together with the rows.
    const after = next.offset(anchor);
    const past = Math.min(beforeSize, Math.max(0, top - before));
    const growth = next.offset(anchor + 1) - after - beforeSize;
    return {
      offsets: next,
      scrollTop:
        scrollTop +
        (startOffset - lastStartOffset) +
        (after - before) +
        (past / beforeSize) * growth,
    };
  };
  return {measure};
}
