// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y always

/**
 * @file TooltipHoverGroup.a11y.chromium.spec.ts
 * @input The `Core/Tooltip` MultipleTooltips story in a built Storybook and
 *   real mouse input.
 * @output Real-engine proof of the tooltip hover group: moving from an open
 *   tooltip's trigger to the next trigger shows the next tooltip at once and
 *   closes the first, and once no tooltip is open the next one waits its
 *   delay again.
 * @position Run with `pnpm test:a11y-contract`. Only a real engine sends the
 *   pointer and mouse events of a move between two triggers in their real
 *   order.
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

const STORY = 'core-tooltip--multiple-tooltips';

async function openStory(page: Page) {
  await page.setViewportSize({width: 900, height: 600});
  await page.goto(`${storybook.origin}/iframe.html?id=${STORY}&viewMode=story`);
  await holdMotionStill(page);
  return {
    save: page.getByRole('button', {name: 'Save'}),
    cancel: page.getByRole('button', {name: 'Cancel'}),
    saveTip: page.getByRole('tooltip', {name: 'Save your changes'}),
    cancelTip: page.getByRole('tooltip', {name: 'Discard changes'}),
  };
}

test('moving from an open tooltip to the next trigger shows the next at once', async ({
  page,
}) => {
  const {save, cancel, saveTip, cancelTip} = await openStory(page);
  await save.hover();
  await expect(saveTip).toBeVisible();

  await cancel.hover();
  // Well under the 200 ms show delay.
  await expect(cancelTip).toBeVisible({timeout: 120});
  await expect(saveTip).toBeHidden();
});

test('once no tooltip is open, the next trigger waits its delay again', async ({
  page,
}) => {
  const {save, cancel, saveTip, cancelTip} = await openStory(page);
  await save.hover();
  await expect(saveTip).toBeVisible();
  await page.mouse.move(5, 5);
  await expect(saveTip).toBeHidden();

  await cancel.hover();
  await page.waitForTimeout(100);
  await expect(cancelTip).toBeHidden();
  await expect(cancelTip).toBeVisible();
});
