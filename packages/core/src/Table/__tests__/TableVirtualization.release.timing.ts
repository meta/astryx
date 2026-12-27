// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file TableVirtualization.release.timing.ts
 * @input Timed scroll steps from the column release proof, split into series
 * @output The p95 of one series, and the p95 the proof holds to its target:
 *   the median of the series' p95s
 * @position Pure helpers for TableColumnVirtualization.release.a11y.chromium.spec.ts,
 *   TableVirtualization.release.receipt.ts and its unit test; no browser and no
 *   clock
 */

/**
 * The nearest-rank p95 of `values`, as the receipt's distribution reports it,
 * or undefined for no samples, so a probe that collected nothing still writes
 * its receipt and fails on its sample count.
 */
export function p95(values: ReadonlyArray<number>): number | undefined {
  if (values.length === 0) {
    return undefined;
  }
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.ceil(sorted.length * 0.95) - 1];
}

/**
 * The p95 the column proof holds to its target: the median of each series'
 * p95, where every series times the same steps. One series that a busy
 * runner slowed moves the median by at most one rank, so it cannot fail the
 * proof on its own; work that every series repeats moves the median with it.
 * Work only the first series does, such as a column's first render, can fail
 * the median only in a run where exactly three later series are over budget
 * as well. The series count must be odd, so the median is one measured series.
 * A series with no samples counts as over any budget.
 */
export function medianSeriesP95(
  series: ReadonlyArray<ReadonlyArray<number>>,
): number {
  if (series.length === 0 || series.length % 2 === 0) {
    throw new Error('the median needs an odd number of series');
  }
  const p95s = series
    .map(values => p95(values) ?? Number.POSITIVE_INFINITY)
    .sort((a, b) => a - b);
  return p95s[(p95s.length - 1) / 2];
}
