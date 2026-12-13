// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope core/DropdownMenu

/**
 * @file DropdownMenuScrolledOpen.a11y.browser.spec.ts
 * @input The `Core/DropdownMenu` InAScrolledList story in a built Storybook:
 *   thirty rows with a menu each, opened after the page scrolls, in Chromium,
 *   WebKit and Firefox.
 * @output Real-engine proof that a menu opened below its trigger after a page
 *   scroll sits beside the trigger and on screen, for a row in the middle of
 *   the viewport and one near its bottom (architecture:layer-runtime INV21).
 * @position Run with `pnpm test:a11y-contract`; Firefox runs it as one of
 *   FIREFOX_HOVER_SPECS.
 */

import {expect, test, type Page} from '@astryxdesign/a11y-spec/playwright';
import {
  DEFAULT_STORYBOOK_DIR,
  serveStorybook,
  type StaticServer,
} from '@astryxdesign/a11y-spec/storybook';

// The gap between a trigger and the menu beside it, with room for the
// clearance and rounding.
const MAX_GAP = 24;

let storybook: StaticServer;
test.beforeAll(async () => {
  storybook = await serveStorybook(
    process.env.ASTRYX_STORYBOOK_DIR ?? DEFAULT_STORYBOOK_DIR,
  );
});
test.afterAll(async () => {
  await storybook?.close();
});

test.use({viewport: {width: 900, height: 700}});

/** Scrolls the page by `y`, waits for scrolling to stop, then opens `row`'s menu. */
async function openAfterScroll(
  page: Page,
  y: number,
  row: number,
): Promise<{trigger: Rect; menu: Rect; viewportHeight: number}> {
  await page.goto(
    `${storybook.origin}/iframe.html?id=core-dropdownmenu--in-a-scrolled-list&viewMode=story`,
  );
  const trigger = page.getByRole('button', {name: `Actions for row ${row}`});
  await expect(trigger).toBeVisible();
  await page.evaluate(top => window.scrollTo(0, top), y);
  await page.waitForTimeout(500);
  await trigger.click();
  const menu = page.getByRole('menu');
  await expect(menu).toBeVisible();
  const triggerBox = await trigger.boundingBox();
  const menuBox = await menu.boundingBox();
  if (triggerBox == null || menuBox == null) {
    throw new Error('the trigger or the menu has no box');
  }
  const viewportHeight = await page.evaluate(() => window.innerHeight);
  return {trigger: toRect(triggerBox), menu: toRect(menuBox), viewportHeight};
}

interface Rect {
  top: number;
  bottom: number;
}

function toRect(box: {y: number; height: number}): Rect {
  return {top: box.y, bottom: box.y + box.height};
}

function expectBesideItsTrigger(r: {
  trigger: Rect;
  menu: Rect;
  viewportHeight: number;
}): void {
  const below = r.menu.top - r.trigger.bottom;
  const above = r.trigger.top - r.menu.bottom;
  const beside =
    (below >= -1 && below <= MAX_GAP) || (above >= -1 && above <= MAX_GAP);
  expect(
    beside,
    `menu ${Math.round(r.menu.top)}..${Math.round(r.menu.bottom)}, trigger ${Math.round(r.trigger.top)}..${Math.round(r.trigger.bottom)}`,
  ).toBe(true);
  expect(r.menu.top).toBeGreaterThanOrEqual(-1);
  expect(r.menu.bottom).toBeLessThanOrEqual(r.viewportHeight + 1);
}

test('a menu opened after a page scroll sits below its trigger, mid-viewport', async ({
  page,
}) => {
  // Rows are 72px tall: row 15 sits near the middle after this scroll.
  const r = await openAfterScroll(page, 720, 15);
  expectBesideItsTrigger(r);
  expect(r.menu.top - r.trigger.bottom).toBeLessThanOrEqual(MAX_GAP);
});

test('a menu opened after scrolling to the bottom sits beside its trigger', async ({
  page,
}) => {
  const r = await openAfterScroll(page, 10_000, 25);
  expectBesideItsTrigger(r);
});
