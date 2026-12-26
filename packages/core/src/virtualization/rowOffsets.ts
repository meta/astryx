// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file rowOffsets.ts
 * @input A row count, an estimated height and measured heights
 * @output Row start offsets and the row at an offset, in O(log n)
 * @position Height model of the private list-windowing module
 */
export interface RowOffsets {
  /** The height of each row that has no measured height. */
  estimate: number;
  /** Measured heights, by row index. */
  readonly sizes: ReadonlyMap<number, number>;
  set: (index: number, size: number) => void;
  /** The start of a row; the row count gives the total extent. */
  offset: (index: number) => number;
  /** The last row that starts at or before `offset`. */
  indexAt: (offset: number) => number;
  /** The mean measured height, or undefined before the first measurement. */
  mean: () => number | undefined;
}

/** Two Fenwick trees, so a new estimate moves every unmeasured row at once. */
export function createRowOffsets(count: number, estimate: number): RowOffsets {
  const sums = new Float64Array(count + 1);
  const counts = new Int32Array(count + 1);
  const sizes = new Map<number, number>();
  const topStep = count > 0 ? 1 << (31 - Math.clz32(count)) : 0;
  let total = 0;
  const offsets: RowOffsets = {
    estimate,
    sizes,
    set(index, size) {
      const previous = sizes.get(index);
      const delta = size - (previous ?? 0);
      sizes.set(index, size);
      total += delta;
      for (let node = index + 1; node <= count; node += node & -node) {
        sums[node] += delta;
        counts[node] += previous === undefined ? 1 : 0;
      }
    },
    offset(index) {
      let sum = 0;
      let measured = 0;
      for (let node = index; node > 0; node -= node & -node) {
        sum += sums[node];
        measured += counts[node];
      }
      return sum + (index - measured) * offsets.estimate;
    },
    indexAt(offset) {
      let index = 0;
      let rest = offset;
      for (let step = topStep; step > 0; step >>= 1) {
        const next = index + step;
        if (next <= count) {
          const span = sums[next] + (step - counts[next]) * offsets.estimate;
          if (span <= rest) {
            index = next;
            rest -= span;
          }
        }
      }
      return Math.max(0, Math.min(count - 1, index));
    },
    mean: () => (sizes.size === 0 ? undefined : total / sizes.size),
  };
  return offsets;
}
