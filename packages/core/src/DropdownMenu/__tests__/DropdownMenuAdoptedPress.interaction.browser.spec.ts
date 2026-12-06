// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file DropdownMenuAdoptedPress.interaction.browser.spec.ts
 * @input The built OpenedLateDuringPress and MountedOpenDuringPress
 *   DropdownMenu stories on a desktop profile, with a real mouse in Chromium
 *   and WebKit
 * @output Proof that a menu that opens while its mouse press is still down
 *   takes that press. The release over a row picks it, and a release outside
 *   before the settle time leaves the menu open, the browser's light dismiss
 *   included
 * @position Browser evidence beside
 *   DropdownMenuOpeningRelease.interaction.browser.spec.ts; the press model's
 *   own states are in menuPressGesture.test.ts
 */

import {
  expect,
  test,
  type Locator,
  type Page,
} from '@astryxdesign/a11y-spec/playwright';
import {openStory, withStorybook} from '@astryxdesign/interaction-harness';
import {MENU_PRESS_SETTLE_MS} from '../../hooks/menuPressGesture';

const storybook = withStorybook(test);

test.use({
  viewport: {width: 1280, height: 800},
  isMobile: false,
  hasTouch: false,
});

// A release this close to the settle time cannot be judged: the page's clock
// and the press model's clock can differ by this much.
const SETTLE_MARGIN_MS = 10;

const openMenus = (page: Page) =>
  page.locator('[data-layer-anchored]:popover-open');

async function centerOf(locator: Locator) {
  const box = await locator.boundingBox();
  if (box == null) {
    throw new Error('the element has no rendered box');
  }
  return {x: box.x + box.width / 2, y: box.y + box.height / 2};
}

// Records when the menu shows and when the press ends, on the press model's
// clock.
async function installShowClock(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as {__show: {shown: number; up: number}};
    w.__show = {shown: 0, up: 0};
    addEventListener(
      'toggle',
      event => {
        if (event.newState === 'open' && w.__show.shown === 0) {
          w.__show.shown = Date.now();
        }
      },
      true,
    );
    addEventListener(
      'pointerup',
      () => {
        w.__show.up = Date.now();
      },
      true,
    );
  });
}

for (const {story, trigger} of [
  {story: 'core-dropdownmenu--opened-late-during-press', trigger: 'Opens late'},
  {story: 'core-dropdownmenu--mounted-open-during-press', trigger: 'Views'},
]) {
  test(`${story}: the press held from the trigger, released over a row, picks it`, async ({
    page,
  }) => {
    await openStory(page, storybook(), story);
    const start = await centerOf(page.getByRole('button', {name: trigger}));
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await expect(openMenus(page)).toHaveCount(1);
    const row = await centerOf(page.getByRole('menuitem', {name: 'Archive'}));
    await page.mouse.move(row.x, row.y, {steps: 5});
    await page.waitForTimeout(MENU_PRESS_SETTLE_MS + 50);
    await page.mouse.up();
    await expect(page.getByTestId('picks')).toHaveText('Archive');
    await expect(openMenus(page)).toHaveCount(0);
  });

  test(`${story}: the press released outside before the settle time leaves the menu open and picks nothing`, async ({
    page,
  }) => {
    await openStory(page, storybook(), story);
    await installShowClock(page);
    const start = await centerOf(page.getByRole('button', {name: trigger}));
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await expect(openMenus(page)).toHaveCount(1);
    await page.mouse.move(start.x + 600, start.y + 400, {steps: 2});
    await page.mouse.up();
    const {shown, up} = await page.evaluate(
      () => (window as unknown as {__show: {shown: number; up: number}}).__show,
    );
    expect(shown, 'the show was seen').toBeGreaterThan(0);
    const lasted = up - shown;
    if (lasted >= MENU_PRESS_SETTLE_MS - SETTLE_MARGIN_MS) {
      throw new Error(
        `The release came ${lasted} ms after the show, not before the ${MENU_PRESS_SETTLE_MS} ms settle time, so its outcome cannot be judged`,
      );
    }
    await page.waitForTimeout(100);
    await expect(openMenus(page)).toHaveCount(1);
    await expect(page.getByTestId('picks')).toHaveText('');
  });
}
