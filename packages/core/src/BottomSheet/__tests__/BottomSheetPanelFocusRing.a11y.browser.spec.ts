// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file BottomSheetPanelFocusRing.a11y.browser.spec.ts
 * @input The `Core/BottomSheet` "Showcase" story and the `Core/Selector`
 *   "Searchable Bottom Sheet" story in a built Storybook, on a phone-sized
 *   touch screen, opened with a key and with a tap.
 * @output Browser evidence that a sheet panel holding focus draws the shared
 *   focus ring after keyboard input only, and none while an option it names
 *   as active draws its own.
 * @position Cross-browser proof for BottomSheetPanel's ring; jsdom has no
 *   `:focus-visible`, and WebKit matches it after script focus that a tap
 *   began, which only a real engine shows.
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

test.use({viewport: {width: 390, height: 844}, hasTouch: true, isMobile: true});

async function panelOutline(page: Page): Promise<string> {
  return page.evaluate(() => {
    const panel = document.querySelector<HTMLElement>(
      'dialog[open] .astryx-bottom-sheet',
    );
    if (panel == null || document.activeElement !== panel) {
      return 'panel not focused';
    }
    const ring = getComputedStyle(panel, '::after');
    return ring.visibility === 'hidden' ? 'none' : ring.outlineStyle;
  });
}

async function openStory(page: Page, id: string): Promise<void> {
  await page.goto(`${storybook.origin}/iframe.html?id=${id}&viewMode=story`);
}

test('a sheet opened with a key rings its focused panel', async ({page}) => {
  await openStory(page, 'core-bottomsheet--showcase');
  await page.getByRole('button', {name: 'Open sheet'}).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', {name: 'Filters'})).toBeVisible();
  await expect.poll(async () => panelOutline(page)).toBe('solid');
});

test('a sheet opened with a tap draws no ring on its focused panel', async ({
  page,
}) => {
  await openStory(page, 'core-bottomsheet--showcase');
  await page.getByRole('button', {name: 'Open sheet'}).tap();
  await expect(page.getByRole('dialog', {name: 'Filters'})).toBeVisible();
  await expect.poll(async () => panelOutline(page)).toBe('none');
});

test('a searchable selector sheet rings its panel until an option is active', async ({
  page,
}) => {
  await openStory(page, 'core-selector--searchable-bottom-sheet');
  await page.getByRole('button', {name: /Fruit/}).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', {name: 'Fruit'})).toBeVisible();
  await expect.poll(async () => panelOutline(page)).toBe('solid');
  await page.keyboard.press('ArrowDown');
  await expect.poll(async () => panelOutline(page)).toBe('none');
});

for (const {story, trigger} of [
  {story: 'core-dropdownmenu--action-sheet-custom-trigger', trigger: 0},
  {story: 'core-moremenu--adaptive-presentation', trigger: 0},
]) {
  test(`a menu sheet opened with a key never shows the panel's ring (${story})`, async ({
    page,
  }) => {
    await openStory(page, story);
    await page.locator('#storybook-root button').nth(trigger).focus();
    // Sample every frame: the menu hands focus from the panel to its first
    // item a frame or more after the open.
    await page.evaluate(() => {
      const w = window as Window & {ringFrames?: number};
      w.ringFrames = 0;
      const start = performance.now();
      const sample = () => {
        const panel = document.querySelector<HTMLElement>(
          'dialog[open] .astryx-bottom-sheet',
        );
        if (panel != null && document.activeElement === panel) {
          const ring = getComputedStyle(panel, '::after');
          if (ring.visibility !== 'hidden' && ring.outlineStyle === 'solid') {
            w.ringFrames = (w.ringFrames ?? 0) + 1;
          }
        }
        if (performance.now() - start < 1500) {
          requestAnimationFrame(sample);
        }
      };
      requestAnimationFrame(sample);
    });
    await page.keyboard.press('Enter');
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.waitForTimeout(1600);
    expect(
      await page.evaluate(
        () => (window as Window & {ringFrames?: number}).ringFrames,
      ),
    ).toBe(0);
  });
}
