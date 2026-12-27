// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/List/internal/window.ts
 * @input Row heights, the scroll offset, the viewport height, the overscan and the row count
 * @output Pure windowing arithmetic: row offsets (prefix sums), the row at an offset, the window of rows to draw and
 *   the pool slot each drawn row takes
 * @position The model of List's recycling engine (internal/RecycledRows); no React and no React Native, so the arithmetic is tested on its own.
 */

/** Offsets of every row's top edge plus the total height at the end (`offsets[rows]`). */
export function rowOffsets(heights: ArrayLike<number>): Float64Array {
  const out = new Float64Array(heights.length + 1);
  for (let index = 0; index < heights.length; index += 1) {
    out[index + 1] = out[index]! + Math.max(0, heights[index]!);
  }
  return out;
}

/** The row whose span holds `y` (clamped to the rows; 0 with no rows). Binary search over the offsets. */
export function rowAt(offsets: Float64Array, y: number): number {
  const rows = offsets.length - 1;
  if (rows <= 0) {
    return 0;
  }
  let low = 0;
  let high = rows - 1;
  while (low < high) {
    const mid = Math.floor((low + high + 1) / 2);
    if (offsets[mid]! <= y) {
      low = mid;
    } else {
      high = mid - 1;
    }
  }
  return low;
}

export interface RowWindow {
  /** First row drawn (inclusive). */
  readonly first: number;
  /** Last row drawn (inclusive); `first - 1` when there are no rows. */
  readonly last: number;
}

/**
 * The rows to draw: those that meet the viewport, plus `overscan` viewports above and below it (1 = the viewport's
 * height each way, so a fast fling has a screen of rows already drawn ahead). A viewport not yet measured (0) draws
 * `initialRows` from the top, so the first frame is not empty.
 */
export function rowWindow(
  offsets: Float64Array,
  scrollY: number,
  viewport: number,
  overscan: number,
  initialRows: number,
): RowWindow {
  const rows = offsets.length - 1;
  if (rows <= 0) {
    return {first: 0, last: -1};
  }
  if (viewport <= 0) {
    return {first: 0, last: Math.min(rows, Math.max(1, initialRows)) - 1};
  }
  const ahead = viewport * Math.max(0, overscan);
  const first = rowAt(offsets, Math.max(0, scrollY - ahead));
  const last = rowAt(offsets, Math.max(0, scrollY + viewport + ahead));
  return {first, last};
}

/**
 * The pool slot a drawn row takes: its index modulo the pool size. Rows drawn together form one contiguous run no
 * longer than the pool, so no two share a slot; a row that enters the window takes the slot of the row that left it
 * on the other side, and React keeps that slot's component (same key, same type) and only gives it new props: the
 * row is recycled, not unmounted and mounted again.
 */
export function slotOf(row: number, pool: number): number {
  return pool <= 0 ? row : row % pool;
}

/**
 * The pool size for a window: the most rows the window has held so far, grown (never shrunk) so slots stay stable as
 * the scroll speed or row heights change.
 */
export function poolFor(previous: number, window: RowWindow): number {
  return Math.max(previous, window.last - window.first + 1);
}

/**
 * The window grown to the whole pool (`pool` rows, or every row when there are fewer): every slot then always holds a
 * row, so a row that enters takes the slot of the row that left and nothing mounts or unmounts. A window shorter than
 * the pool would leave a slot empty, and the next row to enter it would mount a new component while the row leaving the
 * other end unmounted its own.
 */
export function filledWindow(
  window: RowWindow,
  pool: number,
  rows: number,
): RowWindow {
  if (rows <= 0) {
    return {first: 0, last: -1};
  }
  const size = Math.min(rows, Math.max(pool, window.last - window.first + 1));
  const first = Math.max(0, Math.min(window.first, rows - size));
  return {first, last: first + size - 1};
}
