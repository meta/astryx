// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file preview-zero-size-recovery.spec.ts
 * @input Production docsite component pages at phone and desktop widths
 * @output Proof that an example or showcase with no width of its own fills
 *   its frame, and that other previews keep the layout their frame gives them
 * @position Docsite browser tests; jsdom cannot measure layout
 */

import {expect, test, type Page} from '@playwright/test';

/** The showcase stage's gutter, `--spacing-4` in the neutral preview theme, in px. */
const GUTTER = 16;

const CHART_EXAMPLE = 'example--astryxdesign-charts-ChartTrendComparison';

type Frame = {example: string} | 'showcase';

/**
 * Measures a preview frame and the preview's box, its first element child.
 * Gaps are from the frame's content box to the preview's box.
 */
async function measure(page: Page, frame: Frame) {
  return page.evaluate(which => {
    const frames = [
      ...document.querySelectorAll<HTMLElement>('div[style*="safe center"]'),
    ];
    const el =
      which === 'showcase'
        ? frames.find(f => f.style.minHeight !== '200px')
        : document
            .getElementById(which.example)
            ?.querySelector<HTMLElement>('div[style*="safe center"]');
    const box = el?.firstElementChild;
    if (el == null || box == null) {
      return null;
    }
    const style = getComputedStyle(el);
    const frameBox = el.getBoundingClientRect();
    const contentStart =
      frameBox.left +
      parseFloat(style.borderLeftWidth) +
      parseFloat(style.paddingLeft);
    const contentEnd =
      frameBox.right -
      parseFloat(style.borderRightWidth) -
      parseFloat(style.paddingRight);
    const previewBox = box.getBoundingClientRect();
    // A chart draws one labelled svg that clips its plot; icons do not.
    const chartWidths = [
      ...el.querySelectorAll('svg[role="img"]:has(> defs > clipPath)'),
    ].map(svg => svg.getBoundingClientRect().width);
    return {
      frameWidth: frameBox.width,
      contentWidth: contentEnd - contentStart,
      startGap: previewBox.left - contentStart,
      endGap: contentEnd - previewBox.right,
      width: previewBox.width,
      height: previewBox.height,
      chartWidth: Math.max(0, ...chartWidths),
      childWidth: box.firstElementChild?.getBoundingClientRect().width ?? null,
      direction: style.direction,
      scrolls: el.scrollWidth > el.clientWidth + 1,
      scrollWidth: el.scrollWidth,
    };
  }, frame);
}

/** Measures a frame that must be on the page. */
async function measured(page: Page, frame: Frame) {
  const m = await measure(page, frame);
  if (m == null) {
    throw new Error('The frame is not on the page.');
  }
  return m;
}

async function open(page: Page, path: string, width: number) {
  await page.setViewportSize({width, height: width < 768 ? 844 : 900});
  await page.goto(path);
}

/** Waits until the frame's chart draws, then measures. */
async function measureChart(page: Page, frame: Frame) {
  await expect
    .poll(async () => (await measure(page, frame))?.chartWidth ?? 0, {
      message: 'the chart in the frame draws with a width',
    })
    .toBeGreaterThan(0);
  return await measured(page, frame);
}

async function measureLoaded(page: Page, frame: Frame) {
  await expect
    .poll(async () => (await measure(page, frame))?.height ?? 0)
    .toBeGreaterThan(0);
  return await measured(page, frame);
}

function expectFillsExampleCard(
  m: NonNullable<Awaited<ReturnType<typeof measure>>>,
) {
  expect(Math.abs(m.width - m.contentWidth)).toBeLessThanOrEqual(1);
  expect(Math.abs(m.startGap)).toBeLessThanOrEqual(1);
  expect(m.scrolls).toBe(false);
}

function expectFillsStage(m: NonNullable<Awaited<ReturnType<typeof measure>>>) {
  expect(Math.abs(m.startGap - GUTTER)).toBeLessThanOrEqual(1);
  expect(Math.abs(m.endGap - GUTTER)).toBeLessThanOrEqual(1);
  expect(m.scrolls).toBe(false);
}

test.describe('a preview with no width of its own fills its frame', () => {
  for (const width of [1280, 390]) {
    test(`the Chart example fills its card at ${width}px`, async ({page}) => {
      await open(page, '/components/Chart', width);
      const m = await measureChart(page, {example: CHART_EXAMPLE});
      expectFillsExampleCard(m);
    });
  }

  for (const name of ['Chart', 'ChartBar']) {
    test(`the ${name} page's Chart showcase fills the phone stage between its gutters`, async ({
      page,
    }) => {
      await open(page, `/components/${name}`, 390);
      expectFillsStage(await measureChart(page, 'showcase'));
    });
  }

  test('the Comments showcase fills the phone stage between its gutters', async ({
    page,
  }) => {
    await open(page, '/components/Comments', 390);
    await expect
      .poll(async () => (await measure(page, 'showcase'))?.width ?? 0)
      .toBeGreaterThan(0);
    const m = await measured(page, 'showcase');
    expect(m.height).toBeGreaterThan(0);
    expectFillsStage(m);
  });

  test('a recovered showcase stays filled when the phone viewport widens', async ({
    page,
  }) => {
    await open(page, '/components/Chart', 390);
    await measureChart(page, 'showcase');
    await page.setViewportSize({width: 700, height: 844});
    await expect
      .poll(async () => (await measure(page, 'showcase'))?.endGap ?? -1)
      .toBeCloseTo(GUTTER, 0);
    expectFillsStage(await measured(page, 'showcase'));
  });

  test('a showcase moved to the desktop stage keeps filling it', async ({
    page,
  }) => {
    await open(page, '/components/Chart', 390);
    await measureChart(page, 'showcase');
    await page.setViewportSize({width: 1280, height: 900});
    await expect
      .poll(async () => (await measure(page, 'showcase'))?.contentWidth ?? 0)
      .toBeGreaterThan(800);
    const m = await measureChart(page, 'showcase');
    expect(m.startGap).toBeGreaterThanOrEqual(GUTTER - 2);
    expect(m.startGap).toBeLessThanOrEqual(GUTTER);
    expect(Math.abs(m.startGap - m.endGap)).toBeLessThanOrEqual(1);
  });

  test('an example in a hidden card waits, then fills the card once it shows', async ({
    page,
  }) => {
    await page.addInitScript(id => {
      document.addEventListener('DOMContentLoaded', () => {
        const style = document.createElement('style');
        style.id = 'hide-chart-example';
        style.textContent = `#${id} { display: none !important; }`;
        document.head.append(style);
      });
    }, CHART_EXAMPLE);
    await open(page, '/components/Chart', 1280);
    await measureChart(page, 'showcase');
    expect((await measure(page, {example: CHART_EXAMPLE}))?.frameWidth).toBe(0);

    await page.evaluate(() =>
      document.getElementById('hide-chart-example')?.remove(),
    );
    expectFillsExampleCard(await measureChart(page, {example: CHART_EXAMPLE}));
  });

  test('the Chart example fills its card on a right-to-left page', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      document.addEventListener('DOMContentLoaded', () => {
        const style = document.createElement('style');
        style.textContent = 'html { direction: rtl; }';
        document.head.append(style);
      });
    });
    await open(page, '/components/Chart', 390);
    const m = await measureChart(page, {example: CHART_EXAMPLE});
    expect(m.direction).toBe('rtl');
    expect(Math.abs(m.width - m.contentWidth)).toBeLessThanOrEqual(1);
    expect(Math.abs(m.endGap)).toBeLessThanOrEqual(1);
  });

  test('an example whose own style fixes its width at zero stays at zero', async ({
    page,
  }) => {
    await page.addInitScript(id => {
      document.addEventListener('DOMContentLoaded', () => {
        const style = document.createElement('style');
        style.textContent = `#${id} div[style*="safe center"] > div > * { width: 0 !important; }`;
        document.head.append(style);
      });
    }, CHART_EXAMPLE);
    await open(page, '/components/Chart', 1280);
    await expect
      .poll(
        async () => (await measure(page, {example: CHART_EXAMPLE}))?.width ?? 0,
      )
      .toBeGreaterThan(0);
    const m = await measured(page, {example: CHART_EXAMPLE});
    expectFillsExampleCard(m);
    expect(m.childWidth).toBe(0);
    expect(m.chartWidth).toBe(0);
  });

  test('a recovered example still scrolls to show a child wider than the card', async ({
    page,
  }) => {
    await open(page, '/components/Chart', 1280);
    await measureChart(page, {example: CHART_EXAMPLE});
    await page.evaluate(id => {
      const box = document
        .getElementById(id)
        ?.querySelector('div[style*="safe center"]')?.firstElementChild;
      (box?.firstElementChild as HTMLElement).style.minWidth = '2000px';
    }, CHART_EXAMPLE);
    await expect
      .poll(
        async () => (await measure(page, {example: CHART_EXAMPLE}))?.scrolls,
      )
      .toBe(true);
    const m = await measured(page, {example: CHART_EXAMPLE});
    expect(m.scrollWidth).toBeGreaterThanOrEqual(2000);
    expect(Math.abs(m.startGap)).toBeLessThanOrEqual(1);
  });
});

test.describe('a preview with a width of its own keeps its frame layout', () => {
  test('the Chart showcase keeps its place on the desktop stage', async ({
    page,
  }) => {
    await open(page, '/components/Chart', 1280);
    const m = await measureChart(page, 'showcase');
    expect(m.startGap).toBeGreaterThanOrEqual(GUTTER - 2);
    expect(m.startGap).toBeLessThanOrEqual(GUTTER);
    expect(Math.abs(m.startGap - m.endGap)).toBeLessThanOrEqual(1);
  });

  for (const width of [1280, 390]) {
    test(`a narrow example stays centered in its card at ${width}px`, async ({
      page,
    }) => {
      await open(page, '/components/Badge', width);
      const m = await measureLoaded(page, {
        example: 'example-BadgeStatusLabels',
      });
      expect(m.width).toBeLessThan(m.contentWidth - 20);
      expect(Math.abs(m.startGap - m.endGap)).toBeLessThanOrEqual(1);
      expect(m.scrolls).toBe(false);
    });
  }

  test('an example wider than a phone card keeps its leading edge and scrolls', async ({
    page,
  }) => {
    await open(page, '/components/Button', 390);
    const m = await measureLoaded(page, {example: 'example-ButtonWithEndSlot'});
    expect(m.width).toBeGreaterThan(m.contentWidth);
    expect(Math.abs(m.startGap)).toBeLessThanOrEqual(1);
    expect(m.scrolls).toBe(true);
  });
});
