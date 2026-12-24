// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^(packages/charts/src/(Chart|ChartTooltip)\.tsx|apps/storybook/stories/charts/Tooltip\.stories)

/**
 * @file ChartTooltipTouch.a11y.chromium.spec.ts
 * @input The built Tooltip touch story and real Chromium touch input (CDP)
 * @output Browser evidence that a touch press selects a column and keeps it
 *   after the lift, that the plot lets the page pan vertically but not
 *   sideways while the axes pan both ways, and that a press on the card, a
 *   second tap and a page scroll end the selection
 * @position Chromium proof for the chart's touch selection: touch-action,
 *   pointer cancel and the card's hit testing, which jsdom does not model
 */

import {
  expect,
  test,
  type CDPSession,
  type Locator,
  type Page,
} from '@astryxdesign/a11y-spec/playwright';
import {
  DEFAULT_STORYBOOK_DIR,
  serveStorybook,
  type StaticServer,
} from '@astryxdesign/a11y-spec/storybook';

let storybook: StaticServer;
test.beforeAll(async () => {
  storybook = await serveStorybook(
    process.env.ASTRYX_STORYBOOK_DIR ?? DEFAULT_STORYBOOK_DIR,
  );
});
test.afterAll(async () => {
  await storybook?.close();
});

test.use({hasTouch: true, viewport: {width: 390, height: 844}});

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'];

interface Plot {
  readonly cdp: CDPSession;
  readonly card: Locator;
  /** The viewport point at the center of a month's column. */
  readonly at: (month: string) => {x: number; y: number};
}

async function openStory(page: Page): Promise<Plot> {
  await page.goto(
    `${storybook.origin}/iframe.html?id=charts-chrome-tooltip--touch-selection&viewMode=story`,
  );
  const layer = page.locator('svg rect[fill="transparent"]').first();
  await expect(layer).toBeVisible();
  const box = await layer.boundingBox();
  if (box == null) {
    throw new Error('no plot box');
  }
  const cdp = await page.context().newCDPSession(page);
  return {
    cdp,
    card: page.locator('[role="tooltip"]'),
    at: month => ({
      x: box.x + ((MONTHS.indexOf(month) + 0.5) * box.width) / MONTHS.length,
      y: box.y + box.height / 2,
    }),
  };
}

/** Adds a spacer past the viewport's right edge, so the page pans sideways. */
async function widenPage(page: Page) {
  await page.evaluate(() => {
    const spacer = document.createElement('div');
    spacer.style.width = '300vw';
    spacer.style.height = '1px';
    document.body.append(spacer);
  });
}

async function touch(
  cdp: CDPSession,
  type: 'touchStart' | 'touchMove' | 'touchEnd',
  point: {x: number; y: number},
) {
  await cdp.send('Input.dispatchTouchEvent', {
    type,
    touchPoints: type === 'touchEnd' ? [] : [point],
  });
}

async function tap(cdp: CDPSession, point: {x: number; y: number}) {
  await touch(cdp, 'touchStart', point);
  await touch(cdp, 'touchEnd', point);
}

test('a tap selects a column and keeps its card after the lift', async ({
  page,
}) => {
  const {cdp, card, at} = await openStory(page);
  await touch(cdp, 'touchStart', at('Mar'));
  await expect(card).toBeVisible();
  await expect(card).toContainText('Mar');
  await touch(cdp, 'touchEnd', at('Mar'));
  // The lift and the pointer leave that follows it keep the selection.
  await page.waitForTimeout(300);
  await expect(card).toBeVisible();
  await expect(card).toContainText('Mar');
});

test('a sideways drag moves the selection and the lift keeps the last column', async ({
  page,
}) => {
  const {cdp, card, at} = await openStory(page);
  const start = at('Feb');
  const end = at('May');
  await touch(cdp, 'touchStart', start);
  const steps = 12;
  for (let i = 1; i <= steps; i += 1) {
    await touch(cdp, 'touchMove', {
      x: start.x + ((end.x - start.x) * i) / steps,
      y: start.y,
    });
  }
  await touch(cdp, 'touchEnd', end);
  await expect(card).toBeVisible();
  await expect(card).toContainText('May');
});

test('a vertical swipe on the plot scrolls the page and ends the selection', async ({
  page,
}) => {
  const {cdp, card, at} = await openStory(page);
  const start = at('Apr');
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  // A finger moving up the plot: the page takes the gesture and scrolls.
  await touch(cdp, 'touchStart', start);
  for (let i = 1; i <= 15; i += 1) {
    await touch(cdp, 'touchMove', {x: start.x, y: start.y - i * 20});
  }
  await touch(cdp, 'touchEnd', {x: start.x, y: start.y - 300});
  await expect
    .poll(() => page.evaluate(() => window.scrollY))
    .toBeGreaterThan(100);
  await expect(card).toBeHidden();
});

test('a press on the visible card ends the selection without reaching the plot', async ({
  page,
}) => {
  const {cdp, card, at} = await openStory(page);
  await tap(cdp, at('Feb'));
  await expect(card).toBeVisible();
  const box = await card.boundingBox();
  if (box == null) {
    throw new Error('no card box');
  }
  const onCard = {x: box.x + box.width / 2, y: box.y + box.height / 2};
  // The card sits over the plot, so a press that reached the plot would
  // select the column under it instead of ending the selection.
  const hit = await page.evaluate(
    ({x, y}) =>
      document.elementFromPoint(x, y)?.closest('[role="tooltip"]') != null,
    onCard,
  );
  expect(hit).toBe(true);
  await tap(cdp, onCard);
  await expect(card).toBeHidden();
});

test('a second tap on the kept column ends the selection', async ({page}) => {
  const {cdp, card, at} = await openStory(page);
  await tap(cdp, at('Jan'));
  await expect(card).toContainText('Jan');
  await touch(cdp, 'touchStart', at('Jan'));
  await expect(card).toBeVisible();
  await touch(cdp, 'touchEnd', at('Jan'));
  await expect(card).toBeHidden();
});

test('a page scroll ends a kept selection', async ({page}) => {
  const {cdp, card, at} = await openStory(page);
  await tap(cdp, at('Jun'));
  await expect(card).toBeVisible();
  await page.evaluate(() => window.scrollBy(0, 40));
  await expect(card).toBeHidden();
});

test('a sideways swipe on an axis pans the page; on the plot it scrubs', async ({
  page,
}) => {
  const {cdp, card, at} = await openStory(page);
  // A page wider than the viewport, so a sideways swipe can pan it.
  await widenPage(page);
  const plot = at('Mar');
  await touch(cdp, 'touchStart', plot);
  for (let i = 1; i <= 10; i += 1) {
    await touch(cdp, 'touchMove', {x: plot.x - i * 12, y: plot.y});
  }
  await touch(cdp, 'touchEnd', {x: plot.x - 120, y: plot.y});
  expect(await page.evaluate(() => window.scrollX)).toBe(0);
  await expect(card).toBeVisible();

  const box = await page
    .locator('svg rect[fill="transparent"]')
    .first()
    .boundingBox();
  if (box == null) {
    throw new Error('no plot box');
  }
  // The bottom axis's labels, below the plot, inside the viewport.
  const axis = {x: box.x + 60, y: box.y + box.height + 12};
  await touch(cdp, 'touchStart', {x: axis.x + 200, y: axis.y});
  for (let i = 1; i <= 10; i += 1) {
    await touch(cdp, 'touchMove', {x: axis.x + 200 - i * 20, y: axis.y});
  }
  await touch(cdp, 'touchEnd', {x: axis.x, y: axis.y});
  await expect
    .poll(() => page.evaluate(() => window.scrollX))
    .toBeGreaterThan(50);
});

test('a sideways swipe on a chart with no tooltip pans the page', async ({
  page,
}) => {
  await page.goto(
    `${storybook.origin}/iframe.html?id=charts-marks-bar--stacked&viewMode=story`,
  );
  const layer = page.locator('svg rect[fill="transparent"]').first();
  await expect(layer).toBeVisible();
  await widenPage(page);
  const box = await layer.boundingBox();
  if (box == null) {
    throw new Error('no plot box');
  }
  const cdp = await page.context().newCDPSession(page);
  const start = {
    x: box.x + Math.min(box.width, 300) - 20,
    y: box.y + box.height / 2,
  };
  await touch(cdp, 'touchStart', start);
  for (let i = 1; i <= 10; i += 1) {
    await touch(cdp, 'touchMove', {x: start.x - i * 20, y: start.y});
  }
  await touch(cdp, 'touchEnd', {x: start.x - 200, y: start.y});
  await expect
    .poll(() => page.evaluate(() => window.scrollX))
    .toBeGreaterThan(50);
});

test('a two-finger pinch on the plot zooms the page and ends the selection', async ({
  page,
}) => {
  const {cdp, card, at} = await openStory(page);
  const center = at('Mar');
  await touch(cdp, 'touchStart', center);
  await expect(card).toContainText('Mar');
  // A second finger joins, and both spread apart.
  const pair = (spread: number) => [
    {x: center.x - spread, y: center.y, id: 0},
    {x: center.x + spread, y: center.y, id: 1},
  ];
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: pair(10),
  });
  for (let spread = 20; spread <= 120; spread += 10) {
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: pair(spread),
    });
  }
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchEnd',
    touchPoints: [],
  });
  await expect
    .poll(() => page.evaluate(() => window.visualViewport?.scale ?? 1))
    .toBeGreaterThan(1);
  await expect(card).toBeHidden();
});
