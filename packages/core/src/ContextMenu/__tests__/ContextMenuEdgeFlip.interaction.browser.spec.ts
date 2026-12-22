// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file ContextMenuEdgeFlip.interaction.browser.spec.ts
 * @input The built "Inline trigger in prose" ContextMenu story at a phone's
 *   width, and real Chromium/WebKit layout
 * @output Browser evidence that a menu opened near the viewport's inline end
 *   lands end-aligned at the press point through the menu's named flip
 *   options, and one with room keeps its own position
 * @position Cross-browser proof; jsdom has no layout or anchor positioning.
 *
 * At 412px, T123 ends its line near the inline end, so its menu has no room
 * after the press point and flips across the alignment axis. D456 starts the
 * next line, so its menu keeps its own alignment. The box is measured once its
 * entrance is at rest.
 */

import {expect, test, type Page} from '@astryxdesign/a11y-spec/playwright';
import {
  openStory,
  waitForRest,
  withStorybook,
} from '@astryxdesign/interaction-harness';

const storybook = withStorybook(test);

const STORY = 'core-contextmenu--inline-trigger';

interface Opened {
  point: {x: number; y: number};
  menu: {left: number; right: number; top: number; bottom: number};
}

/** Right-clicks the middle of `text` and returns the press and the menu box. */
async function openAt(page: Page, text: string): Promise<Opened> {
  const box = await page.getByText(text, {exact: true}).boundingBox();
  if (box == null) {
    throw new Error(`${text} has no box`);
  }
  const point = {
    x: Math.round(box.x + box.width / 2),
    y: Math.round(box.y + box.height / 2),
  };
  await page.mouse.click(point.x, point.y, {button: 'right'});
  await expect(page.getByRole('menu')).toBeVisible();
  const popover = page.locator('[popover]:has([role="menu"])');
  await waitForRest(popover);
  const layer = await popover.boundingBox();
  if (layer == null) {
    throw new Error('the menu has no box');
  }
  return {
    point,
    menu: {
      left: layer.x,
      right: layer.x + layer.width,
      top: layer.y,
      bottom: layer.y + layer.height,
    },
  };
}

test.describe('near the inline end', () => {
  test.use({viewport: {width: 412, height: 900}});

  test('a menu with no room after the press point ends at the press point, below it', async ({
    page,
  }) => {
    await openStory(page, storybook(), STORY);
    const {point, menu} = await openAt(page, 'T123');
    expect(Math.abs(menu.right - point.x)).toBeLessThanOrEqual(1);
    expect(menu.top).toBeGreaterThanOrEqual(point.y);
    expect(menu.left).toBeGreaterThanOrEqual(0);
  });

  test('a menu with room after the press point starts at the press point, below it', async ({
    page,
  }) => {
    await openStory(page, storybook(), STORY);
    const {point, menu} = await openAt(page, 'D456');
    expect(Math.abs(menu.left - point.x)).toBeLessThanOrEqual(1);
    expect(menu.top).toBeGreaterThanOrEqual(point.y);
  });
});
