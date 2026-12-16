// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file BottomSheetReplaceReopen.a11y.chromium.spec.ts
 * @input The `Core/BottomSheetReplace` "Hug content" story in a built
 *   Storybook, real Chromium keyboard and pointer input, and one scripted
 *   press on the flow's opener.
 * @output Browser evidence that a flow of standalone sheets opened again as
 *   its previous close ends, before React commits that end, comes back as a
 *   modal dialog with its opener, and that Escape after a step change then
 *   returns focus to the flow's opener, at each delay tested.
 * @position The scripted press lands in that moment on purpose: it runs in a
 *   microtask after the closing sheet's exit closes its dialog. A real press
 *   lands there only by chance, more often on a busy machine. jsdom stubs the
 *   dialog methods, so only a browser shows the page's inertness and where
 *   focus ends.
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

test.use({viewport: {width: 390, height: 844}, hasTouch: true});

const OPENER = 'Set up notifications';

/**
 * Closes the flow that the story's play function opened with Escape, and
 * presses the opener again in a microtask after that sheet's exit closes its
 * dialog: after the exit's own handler has run, and before React commits the
 * end of the exit.
 */
async function reopenAsTheCloseEnds(page: Page): Promise<void> {
  await expect(page.locator('dialog[open]')).toHaveCount(1);
  await page.evaluate(name => {
    const dialog = document.querySelector<HTMLDialogElement>(
      `dialog[aria-label="${name}"]`,
    );
    const opener = Array.from(document.querySelectorAll('button')).find(
      button => button.textContent?.trim() === name,
    );
    if (dialog == null || opener == null) {
      throw new Error('story markup not found');
    }
    dialog.close = function (returnValue?: string) {
      delete (dialog as {close?: unknown}).close;
      HTMLDialogElement.prototype.close.call(this, returnValue);
      queueMicrotask(() => {
        opener.focus();
        opener.click();
        document.body.dataset.reopened = 'true';
      });
    };
  }, OPENER);
  await page.keyboard.press('Escape');
  await expect(page.locator('body[data-reopened="true"]')).toHaveCount(1, {
    timeout: 3000,
  });
}

for (const delay of [250, 325, 400, 900]) {
  test(`a flow reopened as its close ends is modal again, and Escape ${delay} ms after a step change returns focus to the opener`, async ({
    page,
  }) => {
    await page.goto(
      `${storybook.origin}/iframe.html?id=core-bottomsheetreplace--hug-content&viewMode=story`,
    );
    const opener = page.getByRole('button', {name: OPENER, exact: true});
    await reopenAsTheCloseEnds(page);

    await expect(page.getByRole('dialog', {name: OPENER})).toBeVisible();
    // Shown by showModal(): the page behind it is inert, and focus is inside.
    await expect(page.locator('dialog:modal')).toHaveCount(1, {timeout: 3000});
    await expect
      .poll(async () =>
        page.evaluate(
          () =>
            document
              .querySelector('dialog:modal')
              ?.contains(document.activeElement) === true,
        ),
      )
      .toBe(true);

    await page.getByRole('button', {name: 'Continue', exact: true}).click();
    await page.waitForTimeout(delay);
    await page.keyboard.press('Escape');
    await expect(page.locator('dialog[open]')).toHaveCount(0, {timeout: 3000});
    await expect(opener).toBeFocused();
  });
}
