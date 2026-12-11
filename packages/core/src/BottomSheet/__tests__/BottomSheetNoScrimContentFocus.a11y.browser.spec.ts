// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope core/BottomSheet

/**
 * @file BottomSheetNoScrimContentFocus.a11y.browser.spec.ts
 * @input The `Core/BottomSheet` "No scrim with content that closes with it"
 *   story in a built Storybook, opened and closed with real keyboard and
 *   pointer input.
 * @output Browser evidence that a no-scrim sheet whose focused content leaves
 *   in the commit that closes it returns focus to its opener (FR11), and that
 *   focus the person moved to the page stays there.
 * @position Cross-browser proof; jsdom does not show where a browser moves
 *   focus when React removes the focused element.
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

async function openFromKeyboard(page: Page) {
  await page.goto(
    `${storybook.origin}/iframe.html?id=core-bottomsheet--no-scrim-content-closes-with-sheet&viewMode=story`,
  );
  const opener = page.getByRole('button', {name: 'Show filters'});
  await expect(opener).toBeVisible();
  await opener.focus();
  await page.keyboard.press('Enter');
  const done = page.getByRole('button', {name: 'Done'});
  await expect(done).toBeVisible();
  return {opener, done};
}

test('Enter on Done in a no-scrim sheet returns focus to the opener', async ({
  page,
}) => {
  const {opener, done} = await openFromKeyboard(page);
  await done.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(opener).toBeFocused();
});

test('a click on Done in a no-scrim sheet returns focus to the opener', async ({
  page,
}) => {
  const {opener, done} = await openFromKeyboard(page);
  await done.focus();
  await done.click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(opener).toBeFocused();
});

test('focus the person moved to the page stays there when the sheet closes', async ({
  page,
}) => {
  const {done} = await openFromKeyboard(page);
  await done.focus();
  // A press on an empty part of the page takes focus to the page body.
  await page.mouse.click(5, 790);
  await expect(done).not.toBeFocused();
  await done.dispatchEvent('click');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect
    .poll(async () => page.evaluate(() => document.activeElement?.tagName))
    .toBe('BODY');
});
