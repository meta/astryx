// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file BottomSheetRemainingFocusReturnProbe.a11y.browser.spec.ts
 * @input The `Core/BottomSheet` remaining focus return probe story.
 * @output Where focus goes when a switcher step with an autoFocus field
 *   closes, and when a non-modal sheet closes with focus in content that is
 *   removed on close. Evidence only, not for merge.
 * @position Probe.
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

async function activeAfterClose(page: Page): Promise<string> {
  const active = await page.evaluate(
    () => document.activeElement?.outerHTML.slice(0, 80) ?? 'null',
  );
  test
    .info()
    .annotations.push({type: 'active-after-close', description: active});
  return active;
}

for (const how of ['keyboard', 'pointer']) {
  for (const close of ['Escape', 'Done']) {
    test(`switcher step with autoFocus, opened by ${how}, closed by ${close}: focus returns to the opener`, async ({
      page,
    }) => {
      await page.goto(
        `${storybook.origin}/iframe.html?id=core-bottomsheet--remaining-focus-return-probe&viewMode=story&probe=switcher`,
      );
      const opener = page.getByRole('button', {name: 'Open flow'});
      if (how === 'keyboard') {
        await opener.focus();
        await page.keyboard.press('Enter');
      } else {
        await opener.click();
      }
      const dialog = page.getByRole('dialog', {name: 'Probe flow'});
      await expect(dialog).toBeVisible();
      await page.waitForTimeout(300);
      const afterOpen = await page.evaluate(
        () => document.activeElement?.outerHTML.slice(0, 80) ?? 'null',
      );
      test
        .info()
        .annotations.push({type: 'active-after-open', description: afterOpen});
      if (close === 'Escape') {
        await page.keyboard.press('Escape');
      } else {
        await dialog.getByRole('button', {name: 'Done'}).focus();
        await page.keyboard.press('Enter');
      }
      await expect(dialog).toBeHidden();
      await page.waitForTimeout(600);
      await activeAfterClose(page);
      await expect(opener).toBeFocused();
    });
  }
}

for (const where of ['Search', 'Done']) {
  test(`non-modal sheet closed with focus on ${where} in content removed on close: focus returns to the opener`, async ({
    page,
  }) => {
    await page.goto(
      `${storybook.origin}/iframe.html?id=core-bottomsheet--remaining-focus-return-probe&viewMode=story&probe=nonmodal`,
    );
    const opener = page.getByRole('button', {name: 'Open sheet'});
    await opener.focus();
    await page.keyboard.press('Enter');
    const sheet = page.getByRole('dialog', {name: 'Non-modal sheet'});
    await expect(sheet).toBeVisible();
    if (where === 'Search') {
      await sheet.getByRole('textbox', {name: 'Search'}).focus();
      await page.keyboard.press('Escape');
    } else {
      await sheet.getByRole('button', {name: 'Done'}).focus();
      await page.keyboard.press('Enter');
    }
    await expect(sheet).toBeHidden();
    await page.waitForTimeout(600);
    await activeAfterClose(page);
    await expect(opener).toBeFocused();
  });
}
