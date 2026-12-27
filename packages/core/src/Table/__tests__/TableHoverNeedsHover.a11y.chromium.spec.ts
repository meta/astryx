// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^packages/core/src/Table/plugins/(sortable/useTableSortable|filtering/useTableFiltering|groupedRows/useTableGroupedRows|rowExpansion/useTableRowExpansion|tree/useTableTreeData)\.tsx$

/**
 * @file TableHoverNeedsHover.a11y.chromium.spec.ts
 * @input Storybook stories Core/TableSortable SingleSort,
 *   Core/TableFiltering TextFilter and Core/TableGroupedRows Default
 * @output In real Chromium: with a mouse, hovering a header shows its
 *   unsorted Sort button at full opacity and hovering a group toggle darkens
 *   its chevron; on a touch screen (no hover), a tap on a header leaves its
 *   Filter button at rest (and at full opacity once keyboard focus reaches
 *   it), and a tap on a toggle leaves no darker chevron
 * @position Real-browser check that Table's hover styles apply only where the
 *   primary input can hover: jsdom does not evaluate `(hover: hover)`.
 */

import {expect, test, type Browser} from '@astryxdesign/a11y-spec/playwright';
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

async function openStory(browser: Browser, id: string, isTouch: boolean) {
  const context = await browser.newContext({
    viewport: {width: 900, height: 700},
    hasTouch: isTouch,
    isMobile: isTouch,
    reducedMotion: 'reduce',
  });
  const page = await context.newPage();
  await page.goto(`${storybook.origin}/iframe.html?id=${id}&viewMode=story`, {
    waitUntil: 'load',
  });
  expect(await page.evaluate(() => matchMedia('(hover: hover)').matches)).toBe(
    !isTouch,
  );
  return {context, page};
}

test('an unsorted Sort button with a mouse', async ({browser}) => {
  const {context, page} = await openStory(
    browser,
    'core-tablesortable--single-sort',
    false,
  );
  // The last header's Sort button: the story sorts by its first column.
  const header = page.locator('#storybook-root th').last();
  const sort = header.locator('button');
  await expect(sort).toBeVisible();
  const opacity = async () =>
    sort.evaluate(node => Number(getComputedStyle(node).opacity));
  expect(await opacity()).toBeCloseTo(0.35, 2);
  await header.hover({position: {x: 8, y: 8}});
  await expect.poll(opacity).toBeCloseTo(1, 2);
  await context.close();
});

test('an inactive Filter button after a tap on its header', async ({
  browser,
}) => {
  const {context, page} = await openStory(
    browser,
    'core-tablefiltering--text-filter',
    true,
  );
  // A header that only filters, so a tap on its text changes nothing.
  const header = page
    .locator('#storybook-root th')
    .filter({has: page.locator('button[aria-label^="Filter"]')})
    .first();
  const filter = header.locator('button');
  await expect(filter).toBeVisible();
  const opacity = async () =>
    filter.evaluate(node => Number(getComputedStyle(node).opacity));
  expect(await opacity()).toBeCloseTo(0.35, 2);
  await header.tap({position: {x: 8, y: 8}});
  expect(await opacity()).toBeCloseTo(0.35, 2);
  // Keyboard focus after the tap still shows the button at full opacity.
  await filter.evaluate(node => {
    const options: FocusOptions = {focusVisible: true};
    node.focus(options);
  });
  await expect.poll(opacity).toBeCloseTo(1, 2);
  await context.close();
});

for (const isTouch of [false, true]) {
  const input = isTouch ? 'a tap on a touch screen' : 'a mouse';
  test(`a group toggle's chevron with ${input}`, async ({browser}) => {
    const {context, page} = await openStory(
      browser,
      'core-tablegroupedrows--default',
      isTouch,
    );
    const toggles = page.locator('#storybook-root button[aria-expanded]');
    await expect(toggles.first()).toBeVisible();
    const colorOf = async (index: number) =>
      toggles.nth(index).evaluate(node => getComputedStyle(node).color);
    const rest = await colorOf(1);
    if (isTouch) {
      await toggles.first().tap();
      // The tapped toggle keeps the resting color of its untouched sibling.
      expect(await colorOf(0)).toBe(rest);
    } else {
      await toggles.first().hover();
      await expect.poll(async () => colorOf(0)).not.toBe(rest);
    }
    await context.close();
  });
}
