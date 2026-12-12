// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y release-only
// @a11y-isolated
/**
 * @file TableColumnVirtualization.release.a11y.chromium.spec.ts
 * @input Production row fixture, isolated Chromium, a 1,000-column by 20-row
 *   column corpus
 * @output Raw samples and percentile receipts for column windowing; the
 *   median series p95 is held to budget
 * @position Release evidence on the actual public Table path, not unit timing.
 *   It is its own file so it runs on its own worker, beside the row release
 *   proof in TableVirtualization.release.a11y.chromium.spec.ts
 */
import {expect, test} from '@astryxdesign/a11y-spec/playwright';
import fs from 'node:fs';
import os from 'node:os';
import {frames} from '@astryxdesign/interaction-harness';
import {startRowFixture} from './TableVirtualization.release.harness';
import {
  GATES_TIMING,
  TIMING_BUDGETS,
  distribution,
  expectTiming,
  readHeadCommit,
} from './TableVirtualization.release.receipt';
import {medianSeriesP95} from './TableVirtualization.release.timing';

let fixture: Awaited<ReturnType<typeof startRowFixture>>;
test.beforeAll(async () => {
  fixture = await startRowFixture(test.info().parallelIndex);
});
test.afterAll(async () => {
  await fixture?.close();
});

const COLUMN_PITCH = 120;
// The column proof's 4 ms target sits close to one runner's scheduling noise,
// so it times each probe as several series of the same steps and holds the
// median series p95 to the target. One series that a busy moment slowed
// cannot fail the proof on its own, and work that every series repeats
// slows the median. Each range series steps over the same 300 columns, so
// work a column does only on its first render falls in the first series. It
// can fail the median only in a run where exactly three later series are over
// budget as well.
const COLUMN_SERIES = 7;
const COLUMN_SERIES_STEPS = 300;
const COLUMN_SAMPLES = COLUMN_SERIES * COLUMN_SERIES_STEPS;
// Steps run before each probe starts. The first steps pay for JIT compilation
// and first layout of the scroll path, which the targets do not measure.
const WARMUP_STEPS = 30;

test('records column-windowing range-plus-commit and no-op scroll timing at 1,000 columns by 20 rows', async ({
  browser,
}, info) => {
  test.setTimeout(600000);
  const context = await browser.newContext({
    viewport: {width: 1280, height: 800},
  });
  try {
    const page = await context.newPage();
    await page.goto(`${fixture.origin}/TableVirtualization.release.html`);
    await page.waitForFunction(() => !!window.__rowRelease);
    await page.evaluate(() => window.__rowRelease.prepareColumns(1000, 20));
    const coldMountMs = await page.evaluate(() =>
      window.__rowRelease.mountColumns(),
    );
    await page.evaluate(async () => document.fonts.ready);
    await frames(page, 3);
    const region = page.getByRole('group', {name: 'Release columns'});
    await expect(region).toHaveCount(1);
    const table = page.getByRole('table', {name: 'Release columns'});
    // The header row's mounted cells, by full-table position.
    async function mountedColumns() {
      return table.evaluate(node =>
        Array.from((node as HTMLTableElement).rows[0].cells)
          .filter(cell => cell.getAttribute('aria-hidden') !== 'true')
          .map(cell => Number(cell.getAttribute('aria-colindex'))),
      );
    }
    async function scrollColumns(left: number) {
      await region.evaluate((node, left) => {
        node.scrollLeft = left;
      }, left);
      await frames(page, 3);
    }
    // The proof times a column-windowed Table: all 1,001 columns are counted,
    // and only a bounded run of them mounts (module PR1: the pinned column and
    // at most ceil(740 / 120) + 1 + 4 + 1 windowed columns).
    await expect(table).toHaveAttribute('aria-colcount', '1001');
    const mountedAtStart = await mountedColumns();
    expect(mountedAtStart.length).toBeGreaterThan(1);
    expect(mountedAtStart.length).toBeLessThanOrEqual(14);
    for (let step = 0; step < WARMUP_STEPS; step++) {
      await scrollColumns((10 + step) * COLUMN_PITCH);
    }
    // Each range step moves one column pitch, so one column enters and one
    // leaves. Each series starts one pitch before its first sample.
    const rangeSeries: number[][] = [];
    // Per series: the column before the first step, then one per step, so the
    // check covers every step.
    const firstWindowedBySeries: number[][] = [];
    for (let run = 0; run < COLUMN_SERIES; run++) {
      await scrollColumns(9 * COLUMN_PITCH);
      const firstWindowed = [
        Math.min(...(await mountedColumns()).filter(index => index > 1)),
      ];
      await page.evaluate(() => window.__rowRelease.startRangeProbe());
      for (let step = 0; step < COLUMN_SERIES_STEPS; step++) {
        await scrollColumns((10 + step) * COLUMN_PITCH);
        firstWindowed.push(
          Math.min(...(await mountedColumns()).filter(index => index > 1)),
        );
      }
      rangeSeries.push(
        await page.evaluate(() => window.__rowRelease.stopRangeProbe()),
      );
      firstWindowedBySeries.push(firstWindowed);
    }
    const rangeCommit = rangeSeries.flat();
    // Each no-op step moves 10px inside the mounted columns.
    const rest = (10 + COLUMN_SERIES_STEPS) * COLUMN_PITCH;
    await scrollColumns(rest);
    for (let step = 0; step < WARMUP_STEPS; step++) {
      await scrollColumns(rest + 10 + (step % 2) * 10);
    }
    await scrollColumns(rest);
    const noopSeries: number[][] = [];
    for (let run = 0; run < COLUMN_SERIES; run++) {
      await page.evaluate(() => window.__rowRelease.startRangeProbe());
      for (let step = 0; step < COLUMN_SERIES_STEPS; step++) {
        await scrollColumns(rest + 10 + (step % 2) * 10);
      }
      noopSeries.push(
        await page.evaluate(() => window.__rowRelease.stopRangeProbe()),
      );
    }
    const noopScroll = noopSeries.flat();
    const receipt = {
      environment: {
        platform: os.platform(),
        arch: os.arch(),
        cpu: os.cpus()[0]?.model,
        node: process.version,
        browser: browser.version(),
        commit: readHeadCommit(),
        viewport: {width: 1280, height: 800},
        tableViewportWidth: 900,
        corpus:
          'One pinned 160px name column, 1,000 metric columns of 120px, 20 rows',
        samplesPerProbe: COLUMN_SAMPLES,
        seriesPerProbe: COLUMN_SERIES,
        stepsPerSeries: COLUMN_SERIES_STEPS,
        warmupStepsPerProbe: WARMUP_STEPS,
      },
      timingGate: {
        gates: GATES_TIMING,
        runner: GATES_TIMING ? '4-core-ubuntu' : 'reported only',
        budgets: {
          rangeCommitP95Ms: TIMING_BUDGETS.rangeCommitP95Ms,
          noopScrollP95Ms: TIMING_BUDGETS.noopP95Ms,
        },
        gatedOn: 'the median of the per-series p95s',
      },
      limitations: [
        'Range-plus-commit spans run from the viewport scroll event to the end of the React commit that it causes, including layout effects; they exclude style, layout and paint after the commit.',
        'A no-op step scrolls 10px inside the mounted columns; its span ends after the Table scroll listeners, with or without a commit.',
      ],
      coldMountMs,
      rangeCommitMs: distribution(rangeCommit),
      noopScrollMs: distribution(noopScroll),
      rangeCommitSeriesMs: rangeSeries.map(distribution),
      noopScrollSeriesMs: noopSeries.map(distribution),
      rangeCommitMedianSeriesP95Ms: medianSeriesP95(rangeSeries),
      noopScrollMedianSeriesP95Ms: medianSeriesP95(noopSeries),
      rangeCommit,
      noopScroll,
    };
    fs.writeFileSync(
      info.outputPath('table-column-release.json'),
      JSON.stringify(receipt, null, 2),
    );
    await info.attach('table-column-release.json', {
      body: JSON.stringify(receipt, null, 2),
      contentType: 'application/json',
    });
    expect
      .soft(rangeCommit.length, 'column range-plus-commit samples')
      .toBeGreaterThanOrEqual(COLUMN_SAMPLES);
    // Every range step moved the window by exactly one column.
    expect
      .soft(
        firstWindowedBySeries.map(series =>
          series.slice(1).map((index, step) => index - series[step]),
        ),
        'first windowed column per range step',
      )
      .toEqual(
        Array.from({length: COLUMN_SERIES}, () =>
          Array.from({length: COLUMN_SERIES_STEPS}, () => 1),
        ),
      );
    expect
      .soft(noopScroll.length, 'column no-op scroll samples')
      .toBeGreaterThanOrEqual(COLUMN_SAMPLES);
    expectTiming(
      receipt.rangeCommitMedianSeriesP95Ms,
      TIMING_BUDGETS.rangeCommitP95Ms,
      'columns range-plus-commit',
    );
    expectTiming(
      receipt.noopScrollMedianSeriesP95Ms,
      TIMING_BUDGETS.noopP95Ms,
      'columns no-op scroll',
    );
  } finally {
    await context.close();
  }
});
