// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^(packages/lab/(src/TablePrefetch/|blocks/TablePrefetchShowcase)|apps/storybook/stories/TablePrefetch\.stories\.tsx)

/**
 * @file TablePrefetch.a11y.chromium.spec.ts
 * @input The Lab/TablePrefetch story in a built Storybook, real Chromium
 *   pointer and keyboard input
 * @output Browser evidence that a resting pointer and keyboard focus warm a
 *   row, that leaving first cancels, and that pressing Open still opens the
 *   row and warms it at once
 * @position Chromium proof for Lab's useTablePrefetch
 */

import {expect, test, type Page} from '@astryxdesign/a11y-spec/playwright';
import {openStory, withStorybook} from '@astryxdesign/interaction-harness';

const storybook = withStorybook(test);

const warmed = (page: Page) => page.getByText(/^Warmed:/);

async function open(page: Page) {
  await openStory(page, storybook(), 'lab-tableprefetch--warm-order-details');
  await expect(warmed(page)).toHaveText('Warmed: none yet');
}

test('a pointer that rests on a row warms it after the delay', async ({
  page,
}) => {
  await open(page);
  await page.getByRole('cell', {name: 'Bruno Silva'}).hover();
  await expect(warmed(page)).toHaveText('Warmed: #1043 (hover)');
});

test('a pointer that leaves before the delay warms nothing', async ({page}) => {
  await open(page);
  const cell = page.getByRole('cell', {name: 'Dana Levi'});
  const box = await cell.boundingBox();
  if (box == null) {
    throw new Error('the Dana Levi cell has no box');
  }
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.move(2, 2);
  await page.waitForTimeout(500);
  await expect(warmed(page)).toHaveText('Warmed: none yet');
});

test('keyboard focus that rests in a row warms it', async ({page}) => {
  await open(page);
  const target = page.getByRole('button', {name: 'Open order #1044'});
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press('Tab');
    if (await target.evaluate(node => node === document.activeElement)) {
      break;
    }
  }
  await expect(target).toBeFocused();
  await expect(warmed(page)).toContainText('#1044 (focus)');
});

test('pressing Open opens the row and warms it at once', async ({page}) => {
  await open(page);
  await page.getByRole('button', {name: 'Open order #1042'}).click();
  await expect(page.getByText('Order #1042: 3 items')).toBeVisible();
  await expect(warmed(page)).toHaveText('Warmed: #1042 (press)');
});
