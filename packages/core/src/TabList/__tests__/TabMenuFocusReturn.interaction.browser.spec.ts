// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file TabMenuFocusReturn.interaction.browser.spec.ts
 * @input The built "With menu" TabList story, in a real browser with a mouse
 * @output Proof of where focus goes when an open TabMenu closes: back to the
 *   trigger after Escape, after choosing an option, and after a press on the
 *   page that takes no focus; on the pressed control after a press on another
 *   tab in the strip
 * @position Focus-return evidence for TabMenu in /packages/core/src/TabList
 */

import {expect, test, type Page} from '@astryxdesign/a11y-spec/playwright';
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

const STORY = 'core-tablist--with-menu';

// A mouse and a desktop window: this file checks where focus goes after a
// mouse press or a key, not touch behavior.
test.use({
  viewport: {width: 1100, height: 700},
  isMobile: false,
  hasTouch: false,
  deviceScaleFactor: 1,
});

/** Opens the story and returns its menu trigger. */
async function openStory(page: Page) {
  const params = new URLSearchParams({id: STORY, viewMode: 'story'});
  await page.goto(`${storybook.origin}/iframe.html?${params}`);
  const trigger = page.locator('[data-tab-menu]');
  await trigger.waitFor();
  return trigger;
}

/**
 * Waits until the menu has closed and every animation on the page has
 * finished, so focus is read after the menu's close handling has run.
 */
async function settleClose(page: Page) {
  await expect(page.getByRole('menu')).toBeHidden();
  // A cancelled animation rejects its promise, so wait for each to settle.
  await page.evaluate(async () =>
    Promise.allSettled(
      document.getAnimations().map(async animation => animation.finished),
    ),
  );
  await page.evaluate(
    async () =>
      new Promise(resolve => requestAnimationFrame(() => resolve(null))),
  );
}

/** Opens the menu with a press and waits for focus on its first option. */
async function openMenu(page: Page) {
  const trigger = page.locator('[data-tab-menu]');
  await trigger.click();
  await expect(page.getByRole('menu')).toBeVisible();
  await expect(page.getByRole('menuitemradio').first()).toBeFocused();
}

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  test.describe(`with reduced motion ${reducedMotion}`, () => {
    test.use({contextOptions: {reducedMotion}});

    test('Escape closes the menu and returns focus to the trigger', async ({
      page,
    }) => {
      const trigger = await openStory(page);
      await openMenu(page);

      await page.keyboard.press('Escape');

      await settleClose(page);
      await expect(trigger).toBeFocused();
    });

    test('choosing an option closes the menu and returns focus to the trigger', async ({
      page,
    }) => {
      const trigger = await openStory(page);
      await openMenu(page);
      const option = page.getByRole('menuitemradio').nth(1);
      const label = (await option.textContent())?.trim() ?? '';

      await option.click();

      await settleClose(page);
      await expect(trigger).toBeFocused();
      await expect(trigger).toContainText(label);
    });

    test('a press on the page that takes no focus returns focus to the trigger', async ({
      page,
    }) => {
      const trigger = await openStory(page);
      await openMenu(page);
      const viewport = page.viewportSize() ?? {width: 1280, height: 720};

      await page.mouse.click(viewport.width - 4, viewport.height - 4);

      await settleClose(page);
      await expect(trigger).toBeFocused();
    });

    test('a press on another tab while the menu is open leaves focus on that tab', async ({
      page,
      browserName,
    }) => {
      // WebKit does not focus a pressed button, so there the press leaves focus
      // nowhere and it returns to the trigger.
      test.skip(
        browserName === 'webkit',
        'WebKit gives a pressed button no focus',
      );
      await openStory(page);
      await openMenu(page);
      const otherTab = page
        .locator('.astryx-tab-strip [data-tab-value]')
        .nth(1);
      await expect(otherTab).not.toHaveAttribute('aria-current', 'true');

      await otherTab.click();

      await settleClose(page);
      await expect(otherTab).toBeFocused();
      await expect(otherTab).toHaveAttribute('aria-current', 'true');
    });
  });
}
