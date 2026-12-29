// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^(packages/core/src/(Toolbar|SegmentedControl|Pagination)/|packages/core/src/hooks/useListFocus|packages/core/src/utils/enclosingToolbar|apps/storybook/stories/ToolbarA11y)

/**
 * @file ToolbarNestedControls.a11y.chromium.spec.ts
 * @input The toolbar stories that hold a SegmentedControl and Pagination's dots, left to right and right to left, in real Chromium
 * @output Browser evidence that the toolbar's arrow keys move through both controls and out without selecting, that Space or Enter selects, and that the dots keep their Tab stop on the current page
 * @position Chromium lane for Toolbar FR4 and DEC-1, SegmentedControl FR2 and FR3, and Pagination FR9 in a toolbar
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

async function open(page: Page, story: string): Promise<void> {
  await page.goto(
    `${storybook.origin}/iframe.html?id=a11y-toolbar--${story}&viewMode=story`,
  );
  await expect(page.getByRole('button', {name: 'Back'})).toBeVisible();
}

const ROW = [
  {role: 'button', name: 'Back'},
  {role: 'radio', name: 'List'},
  {role: 'radio', name: 'Grid'},
  {role: 'radio', name: 'Board'},
  {role: 'button', name: 'Go to previous page'},
  {role: 'radio', name: 'Page 1'},
  {role: 'radio', name: 'Page 2'},
  {role: 'radio', name: 'Page 3'},
  {role: 'button', name: 'Go to next page'},
  {role: 'button', name: 'Share'},
] as const;

for (const [story, next, previous] of [
  ['nested-controls', 'ArrowRight', 'ArrowLeft'],
  ['nested-controls-rtl', 'ArrowLeft', 'ArrowRight'],
] as const) {
  test(`${story}: ${next} moves through the segments and the dots and out, and ${previous} back, selecting nothing`, async ({
    page,
  }) => {
    await open(page, story);
    const selection = page.getByTestId('selection');
    await expect(selection).toHaveText('list 2');
    const control = (index: number) =>
      page.getByRole(ROW[index].role, {name: ROW[index].name, exact: true});

    await control(0).focus();
    for (let index = 1; index < ROW.length; index++) {
      await page.keyboard.press(next);
      await expect(control(index)).toBeFocused();
    }
    for (let index = ROW.length - 2; index >= 0; index--) {
      await page.keyboard.press(previous);
      await expect(control(index)).toBeFocused();
    }
    await expect(selection).toHaveText('list 2');
  });
}

test('in a toolbar, Space selects a segment and Enter a page dot', async ({
  page,
}) => {
  await open(page, 'nested-controls');
  await page.getByRole('radio', {name: 'List'}).focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Space');
  await page.getByRole('radio', {name: 'Page 2'}).focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('selection')).toHaveText('grid 3');
});

test('the dots keep their Tab stop on the current page after the arrows pass through them, so Shift+Tab returns to it', async ({
  page,
}) => {
  await open(page, 'nested-controls');
  await page.getByRole('radio', {name: 'Page 2'}).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('radio', {name: 'Page 3'})).toBeFocused();
  await expect(page.getByRole('radio', {name: 'Page 2'})).toHaveAttribute(
    'tabindex',
    '0',
  );
  await expect(page.getByRole('radio', {name: 'Page 3'})).toHaveAttribute(
    'tabindex',
    '-1',
  );
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', {name: 'After'})).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(page.getByRole('radio', {name: 'Page 2'})).toBeFocused();
});
