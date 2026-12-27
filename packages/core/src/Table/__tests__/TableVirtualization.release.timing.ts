// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file TableVirtualization.release.timing.ts
 * @input Timed scroll steps from a Table release proof, split into series
 * @output The p95 of one series, the p95 a proof holds to its target (the
 *   median of the series' p95s), and the row proof's timing plan
 * @position Pure helpers for TableColumnVirtualization.release.a11y.chromium.spec.ts,
 *   the row proof's range-plus-commit and supported-plugin gates in
 *   TableVirtualization.release.a11y.chromium.spec.ts,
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
 * The p95 a release proof holds to its target: the median of each series'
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

/**
 * The row proof's range-plus-commit timing: series that each start from a
 * fresh mount, jump to the row before the timed rows, and time the same rows,
 * two rows a step, so every series pays each row's first render and the
 * median removes only runner noise. A series' p95 is its third-slowest step,
 * not its slowest.
 */
export const ROW_TIMING = {
  series: 7,
  stepsPerSeries: 50,
  firstRow: 60,
  rowsPerStep: 2,
} as const;

/** The first logical row in view at each timed step; every series times these. */
export function rowTimingSteps(plan: typeof ROW_TIMING = ROW_TIMING): number[] {
  return Array.from(
    {length: plan.stepsPerSeries},
    (_, step) => plan.firstRow + step * plan.rowsPerStep,
  );
}

/**
 * The increment the row proof holds to its supported-plugin target: the
 * supported median series p95 minus the core one.
 */
export function medianSeriesIncrement(
  supported: ReadonlyArray<ReadonlyArray<number>>,
  core: ReadonlyArray<ReadonlyArray<number>>,
): number {
  return medianSeriesP95(supported) - medianSeriesP95(core);
}
