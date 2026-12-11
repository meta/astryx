// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file CommandPaletteCloseWhileSearching.interaction.browser.spec.ts
 * @input The built "Close While Searching" CommandPalette story on the phone
 *   profile, real touch input and the interaction harness
 * @output A proof that a palette closed while its search is in flight
 *   reopens with an empty query, after an Escape and after a tap outside it,
 *   and that the abandoned search's late answer shows no rows
 * @position Touch lane of CommandPalette. Run with
 *   `pnpm test:interaction CommandPaletteCloseWhileSearching`.
 */

import {
  expect,
  test,
  type Locator,
  type Page,
} from '@astryxdesign/a11y-spec/playwright';
import {
  frames,
  openStory,
  touchDriver,
  waitForRest,
  withStorybook,
  type Point,
  type TouchDriver,
} from '@astryxdesign/interaction-harness';

const storybook = withStorybook(test);
const STORY = 'core-commandpalette--close-while-searching';

const centerOf = async (locator: Locator): Promise<Point> => {
  const box = await locator.boundingBox();
  if (box == null) {
    throw new Error('no box');
  }
  return {x: box.x + box.width / 2, y: box.y + box.height / 2};
};

/** Opens the palette with a tap and types "a"; the story never answers it. */
async function openAndType(
  page: Page,
): Promise<{driver: TouchDriver; trigger: Locator; dialog: Locator}> {
  await openStory(page, storybook(), STORY);
  const driver = await touchDriver(page);
  const trigger = page.getByRole('button', {name: 'Open file search'});
  await driver.tap(await centerOf(trigger));
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await waitForRest(dialog);
  const input = dialog.getByRole('combobox', {name: 'Search files'});
  await input.pressSequentially('a');
  await expect(input).toHaveValue('a');
  return {driver, trigger, dialog};
}

for (const close of ['an Escape', 'a tap outside the palette'] as const) {
  test(`a search in flight at close leaves no query after ${close} and a reopen`, async ({
    page,
  }) => {
    const {driver, trigger, dialog} = await openAndType(page);
    if (close === 'an Escape') {
      await page.keyboard.press('Escape');
    } else {
      await driver.tap({x: 6, y: 6});
    }
    await expect(dialog).toBeHidden();
    await driver.tap(await centerOf(trigger));
    await expect(dialog).toBeVisible();
    await expect(
      dialog.getByRole('combobox', {name: 'Search files'}),
    ).toHaveValue('');

    // The abandoned search answers now, with a row that matches "a".
    await page.evaluate(() => {
      (
        window as unknown as {__releaseCloseWhileSearching?: () => void}
      ).__releaseCloseWhileSearching?.();
    });
    await frames(page, 4);
    await expect(dialog.getByRole('option', {name: 'README.md'})).toHaveCount(
      0,
    );
  });
}
