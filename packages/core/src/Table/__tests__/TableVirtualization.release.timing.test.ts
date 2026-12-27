// Copyright (c) Meta Platforms, Inc. and affiliates.

import {describe, expect, it} from 'vitest';
import {
  medianSeriesIncrement,
  medianSeriesP95,
  p95,
  ROW_TIMING,
  rowTimingSteps,
} from './TableVirtualization.release.timing';

const BUDGET_MS = 4;

/**
 * One series of 130 steps whose nearest-rank p95 is `p95Ms` (the proof takes
 * 300 per series; the rank rule is the same): most steps
 * between 2 and 2.9 ms, and a short tail around the p95. Timer readings come
 * in 0.1 ms steps.
 */
function series(p95Ms: number): number[] {
  const body = Array.from({length: 123}, (_, step) => 2 + (step % 10) / 10);
  const tail = Array.from({length: 7}, (_, step) => p95Ms + step / 10);
  return [...body, ...tail].map(value => Math.round(value * 10) / 10);
}

/** Seven series as one release run measures them. */
function run(p95s: ReadonlyArray<number>, slowdown = 1): number[][] {
  return p95s.map(target => series(target).map(value => value * slowdown));
}

describe('the column release proof timing', () => {
  it('reads p95 by nearest rank, as the receipt reports it', () => {
    expect(
      p95([
        1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20,
      ]),
    ).toBe(19);
    expect(
      p95([
        20, 3, 17, 1, 19, 5, 11, 2, 14, 8, 16, 4, 13, 6, 18, 9, 12, 7, 15, 10,
      ]),
    ).toBe(19);
  });

  it('passes a run whose first series alone does first-render work', () => {
    const measured = run([4.3, 3.4, 3.5, 3.5, 3.6, 3.5, 3.4]);
    // The old gate read the first series alone, and it fails here.
    expect(p95(measured[0])).toBeGreaterThan(BUDGET_MS);
    expect(medianSeriesP95(measured)).toBeLessThanOrEqual(BUDGET_MS);
  });

  it('passes a run where one series met a long stall', () => {
    // A mean of the p95s would fail here; the median ignores the outlier.
    expect(
      medianSeriesP95(run([3.4, 3.5, 3.5, 40, 3.6, 3.5, 3.4])),
    ).toBeLessThanOrEqual(BUDGET_MS);
  });

  it('passes a run where three of seven series met a busy moment', () => {
    expect(
      medianSeriesP95(run([3.4, 4.2, 3.5, 4.3, 3.6, 4.4, 3.4])),
    ).toBeLessThanOrEqual(BUDGET_MS);
  });

  it('passes a run where one series met a busy moment', () => {
    // The busy series sits in the middle, so a median read without sorting
    // would read it and fail.
    const measured = run([3.4, 3.5, 3.5, 4.2, 3.6, 3.5, 3.4]);
    // A single series' p95 is what the proof gated before, and it fails here.
    expect(p95(measured[3])).toBe(4.2);
    expect(medianSeriesP95(measured)).toBeLessThanOrEqual(BUDGET_MS);
  });

  it('fails a scroll path that is 50% slower in every series', () => {
    const healthy = run([3.4, 3.5, 3.5, 3.4, 3.6, 3.5, 3.4]);
    expect(medianSeriesP95(healthy)).toBeLessThanOrEqual(BUDGET_MS);
    expect(
      medianSeriesP95(run([3.4, 3.5, 3.5, 3.4, 3.6, 3.5, 3.4], 1.5)),
    ).toBeGreaterThan(BUDGET_MS);
  });

  it('fails a run where most series are over budget', () => {
    expect(
      medianSeriesP95(run([4.2, 4.3, 3.5, 4.1, 4.2, 3.6, 4.4])),
    ).toBeGreaterThan(BUDGET_MS);
  });

  it('reads no p95 from no samples, and counts an empty series as over budget', () => {
    expect(p95([])).toBeUndefined();
    const measured = run([3.4, 3.5, 3.5, 3.4, 3.6, 3.5, 3.4]);
    measured[0] = [];
    measured[1] = [];
    measured[2] = [];
    measured[3] = [];
    expect(medianSeriesP95(measured)).toBe(Number.POSITIVE_INFINITY);
  });

  it('refuses an even series count, which has no measured median', () => {
    expect(() => medianSeriesP95(run([3.4, 3.5]))).toThrow(/odd number/);
  });
});

describe('the row release proof incremental gate', () => {
  // The gate's own budget does not decide these cases: a healthy run reads
  // about 1 ms of increment, and each case is far from 2 ms either way.
  const INCREMENT_BUDGET_MS = 2;
  const rows = rowTimingSteps();

  /** Seven series over the plan's rows, with a reading for each step. */
  function rowRun(
    base: number,
    slow: (run: number, row: number, step: number) => number = () => 0,
  ): number[][] {
    return Array.from({length: ROW_TIMING.series}, (_, run) =>
      rows.map(
        (row, step) =>
          Math.round((base + (step % 6) / 10 + slow(run, row, step)) * 10) / 10,
      ),
    );
  }

  it('times the same rows in every series, rows 70 through 158 included', () => {
    expect(ROW_TIMING.series % 2).toBe(1);
    expect(rows).toHaveLength(ROW_TIMING.stepsPerSeries);
    expect(rows[0]).toBeLessThanOrEqual(70);
    expect(rows.at(-1)).toBeGreaterThanOrEqual(158);
    // A series' p95 is not its slowest step, so one slow step cannot decide it.
    expect(Math.ceil(ROW_TIMING.stepsPerSeries * 0.95)).toBeLessThan(
      ROW_TIMING.stepsPerSeries,
    );
  });

  it('fails the range-plus-commit target when every series is 2 ms slower', () => {
    const RANGE_BUDGET_MS = 4;
    // Supported spans near today's release-runner level.
    expect(medianSeriesP95(rowRun(3.1))).toBeLessThanOrEqual(RANGE_BUDGET_MS);
    expect(medianSeriesP95(rowRun(3.1, () => 2))).toBeGreaterThan(
      RANGE_BUDGET_MS,
    );
  });

  it('passes a healthy run', () => {
    expect(medianSeriesIncrement(rowRun(2), rowRun(1))).toBeLessThanOrEqual(
      INCREMENT_BUDGET_MS,
    );
  });

  it('fails 3 ms more work on the supported rows 70 through 158 in every series', () => {
    const slowRows = (_run: number, row: number) =>
      row >= 70 && row <= 158 ? 3 : 0;
    expect(
      medianSeriesIncrement(rowRun(2, slowRows), rowRun(1)),
    ).toBeGreaterThan(INCREMENT_BUDGET_MS);
  });

  it('passes one slow step', () => {
    const oneStep = (run: number, _row: number, step: number) =>
      run === 3 && step === 20 ? 10 : 0;
    expect(
      medianSeriesIncrement(rowRun(2, oneStep), rowRun(1)),
    ).toBeLessThanOrEqual(INCREMENT_BUDGET_MS);
  });

  it('passes one slow series', () => {
    const oneSeries = (run: number) => (run === 2 ? 3 : 0);
    expect(
      medianSeriesIncrement(rowRun(2, oneSeries), rowRun(1)),
    ).toBeLessThanOrEqual(INCREMENT_BUDGET_MS);
  });
});

describe("main's pooled row gate, for comparison", () => {
  it('also fails 3 ms more work on rows 70 through 158: one pass of 100 steps over rows 10 through 208', () => {
    const steps = Array.from({length: 100}, (_, step) => 10 + step * 2);
    const read = (base: number, slow: (row: number) => number) =>
      steps.map(
        (row, step) =>
          Math.round((base + (step % 6) / 10 + slow(row)) * 10) / 10,
      );
    const supported = read(2, row => (row >= 70 && row <= 158 ? 3 : 0));
    const core = read(1, () => 0);
    expect((p95(supported) ?? 0) - (p95(core) ?? 0)).toBeGreaterThan(2);
  });
});
