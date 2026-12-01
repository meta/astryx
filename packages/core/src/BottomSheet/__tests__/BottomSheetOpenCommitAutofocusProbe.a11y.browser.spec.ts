// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file BottomSheetOpenCommitAutofocusProbe.a11y.browser.spec.ts
 * @input The `Core/BottomSheet` open-commit autoFocus probe story.
 * @output Whether focus returns to the opener after a sheet whose autoFocus
 *   field mounts in the open commit closes. Evidence only, not for merge.
 * @position Probe.
 */

import {expect, test} from '@astryxdesign/a11y-spec/playwright';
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

for (const probe of ['raw', 'textinput']) {
  for (const how of ['keyboard', 'pointer']) {
    test(`${probe} autoFocus in the open commit, opened by ${how}: focus returns to the opener on close`, async ({
      page,
    }) => {
      await page.goto(
        `${storybook.origin}/iframe.html?id=core-bottomsheet--open-commit-auto-focus-probe&viewMode=story&probe=${probe}`,
      );
      const opener = page.getByRole('button', {name: 'Open sheet'});
      if (how === 'keyboard') {
        await opener.focus();
        await page.keyboard.press('Enter');
      } else {
        await opener.click();
      }
      const dialog = page.getByRole('dialog', {name: 'Probe sheet'});
      await expect(dialog).toBeVisible();
      await expect(dialog.getByRole('textbox', {name: 'Search'})).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
      const active = await page.evaluate(
        () => document.activeElement?.outerHTML.slice(0, 80) ?? 'null',
      );
      test.info().annotations.push({type: 'active-after-close', description: active});
      await expect(opener).toBeFocused();
    });
  }
}
