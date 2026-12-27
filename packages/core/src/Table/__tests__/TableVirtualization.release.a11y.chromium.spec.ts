// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file TableVirtualization.release.a11y.chromium.spec.ts (measurement only)
 * @input The row release fixture on the release runner
 * @output Five repetitions per size and combination of the incremental
 *   timing the row proof gates: seven series over the same rows, each series'
 *   p95, and the median series p95
 * @position Measurement-only branch; never merged
 */
import {test} from '@astryxdesign/a11y-spec/playwright';
import {
  mountRows,
  scrollRows,
  startRowFixture,
} from './TableVirtualization.release.harness';
import type {Combination} from './TableVirtualization.release.fixture';
import {
  medianSeriesP95,
  p95,
  ROW_TIMING,
  rowTimingSteps,
} from './TableVirtualization.release.timing';

const SIZES = [1000, 10000, 100000];
const REPETITIONS = 5;
let fixture: Awaited<ReturnType<typeof startRowFixture>>;
test.beforeAll(async () => {
  fixture = await startRowFixture(test.info().parallelIndex);
});
test.afterAll(async () => {
  await fixture?.close();
});

test('measures the row proof incremental timing five times per combination', async ({
  browser,
}, info) => {
  test.setTimeout(840000);
  const rows = rowTimingSteps();
  const medians: Record<string, number[]> = {};
  const raw: Record<string, number[][][]> = {};
  for (const count of SIZES) {
    for (const combination of ['core', 'supported'] as Combination[]) {
      const key = `${count}/${combination}`;
      medians[key] = [];
      raw[key] = [];
      const context = await browser.newContext({
        viewport: {width: 1280, height: 800},
      });
      try {
        const page = await context.newPage();
        await mountRows(page, fixture.origin, count, combination);
        const warmupStart =
          ROW_TIMING.firstRow - ROW_TIMING.warmupSteps * ROW_TIMING.rowsPerStep;
        for (let step = 0; step < ROW_TIMING.warmupSteps; step++) {
          await scrollRows(
            page,
            (warmupStart + step * ROW_TIMING.rowsPerStep) * 56,
          );
        }
        for (let repetition = 0; repetition < REPETITIONS; repetition++) {
          const series: number[][] = [];
          for (let run = 0; run < ROW_TIMING.series; run++) {
            await scrollRows(
              page,
              (ROW_TIMING.firstRow - ROW_TIMING.rowsPerStep) * 56,
            );
            await page.evaluate(() =>
              window.__rowRelease.startRangeProbe({includesLayout: true}),
            );
            for (const row of rows) {
              await scrollRows(page, row * 56);
            }
            series.push(
              await page.evaluate(() => window.__rowRelease.stopRangeProbe()),
            );
          }
          medians[key].push(medianSeriesP95(series));
          raw[key].push(series);
          process.stdout.write(
            `MEASURE ${key} repetition ${repetition + 1} median series p95 ${medianSeriesP95(series).toFixed(2)} pooled p95 ${(p95(series.flat()) ?? 0).toFixed(2)}\n`,
          );
        }
      } finally {
        await context.close();
      }
    }
  }
  for (const count of SIZES) {
    const increments = medians[`${count}/supported`].map(
      (value, repetition) => value - medians[`${count}/core`][repetition],
    );
    process.stdout.write(
      `MEASURE ${count} median series increment by repetition: ${increments.map(value => value.toFixed(2)).join(' ')}\n`,
    );
  }
  await info.attach('table-row-measure.json', {
    body: JSON.stringify({plan: ROW_TIMING, medians, raw}),
    contentType: 'application/json',
  });
});
