// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^(packages/core/src/ContextMenu/|apps/storybook/stories/ContextMenu\.stories)

/**
 * @file ContextMenuKeyboardOpen.a11y.chromium.spec.ts
 * @input The built "Inline trigger in prose" ContextMenu story, a focused
 *   link inside the trigger, and real Shift+F10 and right-click input
 * @output Browser evidence that a keyboard open anchors the menu at the
 *   trigger's bottom-left and a right-click anchors it at the pointer
 * @position Chromium only: Chromium reports a keyboard `contextmenu` at the
 *   focused element's centre, with `button` -1. WebKit's test driver sends
 *   no such event for Shift+F10.
 */

import {expect, test, type Page} from '@astryxdesign/a11y-spec/playwright';
import {holdMotionStill} from '@astryxdesign/a11y-spec/chromium';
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

async function mount(page: Page) {
  await page.goto(
    `${storybook.origin}/iframe.html?id=core-contextmenu--inline-trigger&viewMode=story`,
  );
  await holdMotionStill(page);
  const link = page.getByRole('link', {name: 'T123'});
  // The trigger is the inline span that wraps the link.
  const trigger = link.locator('xpath=..');
  return {link, trigger};
}

async function anchorBox(page: Page) {
  await expect(page.getByRole('menu')).toBeVisible();
  return page
    .locator('span[aria-hidden="true"][style*="anchor-name"]')
    .boundingBox();
}

test('Shift+F10 on a focused link opens the menu at the trigger bottom-left', async ({
  page,
}) => {
  const {link, trigger} = await mount(page);
  await link.focus();
  await page.keyboard.press('Shift+F10');
  const anchor = await anchorBox(page);
  const area = await trigger.boundingBox();
  // The 1px anchor stays inside the trigger, so its bottom edge is the
  // trigger's bottom edge.
  expect(anchor?.x ?? NaN).toBeCloseTo(area?.x ?? NaN, 0);
  expect((anchor?.y ?? NaN) + (anchor?.height ?? NaN)).toBeCloseTo(
    (area?.y ?? NaN) + (area?.height ?? NaN),
    0,
  );
});

test('a right-click still opens the menu at the pointer', async ({page}) => {
  const {trigger} = await mount(page);
  const area = await trigger.boundingBox();
  const x = (area?.x ?? 0) + (area?.width ?? 0) / 2;
  const y = (area?.y ?? 0) + 2;
  await page.mouse.click(x, y, {button: 'right'});
  const anchor = await anchorBox(page);
  // A mouse event reports whole CSS pixels.
  expect(Math.abs((anchor?.x ?? NaN) - x)).toBeLessThanOrEqual(1);
  expect(Math.abs((anchor?.y ?? NaN) - y)).toBeLessThanOrEqual(1);
});
