// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/SegmentedControl/internal/balancedRows.ts
 * @input The segments' one-line widths (icon, words and padding), the room inside the track and the gap between segments
 * @output balancedRowSizes: how many segments go on each row of a wrapping track, balanced by count (the first rows take
 *   the extra one: 4 → [2, 2], 5 → [3, 2], 7 → [3, 2, 2]); one row when everything fits
 * @position SegmentedControl's wrapping track (large text, or a label that would break inside a word). Greedy wrapping
 *   fills each row before starting the next, so 4 segments could land 3 + 1 with the last one alone across a row.
 */

/** Row sizes for `count` segments on `rows` rows, balanced by count: the first `count % rows` rows take one more. */
export function rowSizes(count: number, rows: number): number[] {
  const base = Math.floor(count / rows);
  const extra = count % rows;
  return Array.from({length: rows}, (_, row) => base + (row < extra ? 1 : 0));
}

/**
 * The fewest balanced rows whose segments each fit on their row at their one-line widths. When even one segment per row
 * does not fit (a segment wider than the track), one per row: its words then wrap at word breaks (never cut). Null
 * while any width or the room is unknown.
 */
export function balancedRowSizes(
  widths: readonly (number | undefined)[],
  room: number | null,
  gap: number,
): number[] | null {
  const count = widths.length;
  if (
    count === 0 ||
    room === null ||
    room <= 0 ||
    widths.some(width => width === undefined || !(width > 0))
  ) {
    return null;
  }
  const known = widths as readonly number[];
  for (let rows = 1; rows <= count; rows += 1) {
    const sizes = rowSizes(count, rows);
    let index = 0;
    const fits = sizes.every(size => {
      let total = gap * (size - 1);
      for (let end = index + size; index < end; index += 1) {
        total += known[index]!;
      }
      return total <= room + 0.5;
    });
    if (fits) {
      return sizes;
    }
  }
  return rowSizes(count, count);
}
