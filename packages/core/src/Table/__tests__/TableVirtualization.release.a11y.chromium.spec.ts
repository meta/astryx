// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file TableVirtualization.release.a11y.chromium.spec.ts (measurement only)
 * @input The row release fixture on the release runner
 * @output Five repetitions per size and combination of the incremental
 *   timing the row proof gates: seven series over the same rows, each from a
 *   fresh mount, each series'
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
import {frames} from '@astryxdesign/interaction-harness';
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
  const pooled: Record<string, number> = {};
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
        const pooledRows = Array.from(
          {length: 100},
          (_, step) => 10 + step * 2,
        );
        await page.evaluate(() =>
          window.__rowRelease.startRangeProbe({includesLayout: true}),
        );
        for (const row of pooledRows) {
          await scrollRows(page, row * 56);
        }
        const pooledSpans = await page.evaluate(() =>
          window.__rowRelease.stopRangeProbe(),
        );
        pooled[key] = p95(pooledSpans) ?? 0;
        for (let repetition = 0; repetition < REPETITIONS; repetition++) {
          const series: number[][] = [];
          for (let run = 0; run < ROW_TIMING.series; run++) {
            await page.evaluate(() => window.__rowRelease.unmount());
            await frames(page, 2);
            await page.evaluate(
              combination => window.__rowRelease.mount(combination),
              combination,
            );
            await frames(page, 3);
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
            `MEASURE ${key} repetition ${repetition + 1} fresh-mount median series p95 ${medianSeriesP95(series).toFixed(2)}\n`,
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
      `MEASURE ${count} median series increment by repetition: ${increments.map(value => value.toFixed(2)).join(' ')} | pooled supported p95 ${pooled[`${count}/supported`].toFixed(2)} core ${pooled[`${count}/core`].toFixed(2)}\n`,
    );
  }
  await info.attach('table-row-measure.json', {
    body: JSON.stringify({plan: ROW_TIMING, medians, pooled, raw}),
    contentType: 'application/json',
  });
});
