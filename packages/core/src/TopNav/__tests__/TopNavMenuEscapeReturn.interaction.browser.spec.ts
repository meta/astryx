// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file TopNavMenuEscapeReturn.interaction.browser.spec.ts
 * @input The built `Core/TopNavMenu` "Default" story, driven by a real mouse
 * @output Real-browser proof that a `TopNavMenu` closed with Escape opens
 *   again when the pointer moves back onto its trigger soon after. Its panel
 *   does not cover the trigger, so the panel's leave as it hides is a real
 *   leave and ends the reopen suppression.
 * @position Browser proof for the shared `useMenuHover` hook
 */

import {expect, test} from '@astryxdesign/a11y-spec/playwright';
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

// The project emulates a phone; the hover-open needs a mouse.
test.use({
  isMobile: false,
  hasTouch: false,
  viewport: {width: 1280, height: 800},
});

test('a TopNavMenu closed with Escape opens again when the pointer moves back onto its trigger', async ({
  page,
}) => {
  await page.goto(
    `${storybook.origin}/iframe.html?id=core-topnavmenu--default&viewMode=story`,
  );
  const trigger = page.getByRole('button', {name: 'Products'});
  await trigger.waitFor();
  const triggerBox = await trigger.boundingBox();
  if (triggerBox == null) {
    throw new Error('The trigger has no box');
  }
  const onTrigger = {
    x: triggerBox.x + triggerBox.width / 2,
    y: triggerBox.y + triggerBox.height / 2,
  };

  await page.mouse.move(10, 10);
  await page.waitForTimeout(100);
  await page.mouse.move(onTrigger.x, onTrigger.y, {steps: 5});
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');

  // Into the panel, then Escape with the pointer resting there.
  const item = page.getByRole('menuitem').first();
  const itemBox = await item.boundingBox();
  if (itemBox == null) {
    throw new Error('The menu item has no box');
  }
  await page.mouse.move(itemBox.x + 10, itemBox.y + itemBox.height / 2, {
    steps: 5,
  });
  await page.keyboard.press('Escape');
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');

  // Back onto the trigger soon after: a deliberate enter opens the menu.
  await page.mouse.move(onTrigger.x, onTrigger.y, {steps: 3});
  await expect(trigger).toHaveAttribute('aria-expanded', 'true', {
    timeout: 1000,
  });
});
