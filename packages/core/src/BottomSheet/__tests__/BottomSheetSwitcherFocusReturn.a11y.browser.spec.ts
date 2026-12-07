// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y release-only
// @visits BottomSheetSwitcher

/**
 * @file BottomSheetSwitcherFocusReturn.a11y.browser.spec.ts
 * @input The `Core/BottomSheetSwitcher (deprecated)` stories "No scrim",
 *   "Removed while open", "Removed while open, no scrim", "Step with an
 *   autoFocus field" and "No scrim, in a frame", in a built Storybook, with
 *   real keyboard and pointer input.
 * @output Browser evidence for `component:BottomSheet` FR11 and FR20 on the
 *   switcher: a flow without its scrim that closes with focus inside returns
 *   focus to its opener, and a switcher
 *   removed while its sheet is open returns focus to the flow's opener, with
 *   and without the scrim; a flow whose step mounts an autoFocus field as it
 *   opens returns focus to its opener (FR12, FR9); a flow without its scrim
 *   in a same-origin frame returns focus to its opener, in the frame or in
 *   the page.
 * @position jsdom stubs the dialog methods and implements neither `inert` nor
 *   the browser's own focus return, so only a browser shows where focus ends.
 */

import {
  expect,
  test,
  type Locator,
  type Page,
} from '@astryxdesign/a11y-spec/playwright';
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

async function openFromKeyboard(page: Page, story: string): Promise<Locator> {
  await page.goto(
    `${storybook.origin}/iframe.html?id=core-bottomsheetswitcher--${story}&viewMode=story`,
  );
  const opener = page.getByRole('button', {
    name: 'Set up notifications',
    exact: true,
  });
  await expect(opener).toBeVisible();
  if (story === 'no-scrim') {
    // The story's play function opens the flow without focus. Let that flow
    // end, so the flow under test opens from the focused opener.
    await page.getByRole('button', {name: 'Cancel', exact: true}).click();
    await expect(page.locator('dialog[open]')).toHaveCount(0);
  }
  await opener.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toBeVisible();
  // The open has settled once the sheet has taken focus.
  await expect
    .poll(async () =>
      page.evaluate(
        () =>
          document
            .querySelector('dialog[open]')
            ?.contains(document.activeElement) === true,
      ),
    )
    .toBe(true);
  return opener;
}

test('a flow without its scrim returns focus to its opener when it closes from inside', async ({
  page,
}) => {
  const opener = await openFromKeyboard(page, 'no-scrim');
  const cancel = page.getByRole('button', {name: 'Cancel', exact: true});
  await cancel.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(opener).toBeFocused();
});

for (const story of ['removed-while-open', 'removed-while-open-no-scrim']) {
  test(`a switcher removed while its sheet is open returns focus to the opener (${story})`, async ({
    page,
  }) => {
    const opener = await openFromKeyboard(page, story);
    const close = page.getByRole('button', {
      name: 'Close by removing',
      exact: true,
    });
    await close.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(opener).toBeFocused();
  });
}

for (const close of ['Escape', 'Done']) {
  test(`a flow whose step mounts an autoFocus field returns focus to its opener (closed by ${close})`, async ({
    page,
  }) => {
    const opener = await openFromKeyboard(page, 'auto-focus-step');
    if (close === 'Escape') {
      await page.keyboard.press('Escape');
    } else {
      await page.getByRole('button', {name: 'Done', exact: true}).focus();
      await page.keyboard.press('Enter');
    }
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(opener).toBeFocused();
  });
}

for (const close of ['click', 'keyboard'] as const) {
  test(`a flow without its scrim in a frame returns focus to its opener in that frame (Done by ${close})`, async ({
    page,
  }) => {
    await page.goto(
      `${storybook.origin}/iframe.html?id=core-bottomsheetswitcher--no-scrim-in-frame&viewMode=story`,
    );
    const frame = page.frameLocator('iframe[title="Embedded frame"]');
    const opener = frame.getByRole('button', {
      name: 'Start in frame',
      exact: true,
    });
    await opener.scrollIntoViewIfNeeded();
    await opener.focus();
    await page.keyboard.press('Enter');
    const done = frame.getByRole('button', {name: 'Done', exact: true});
    await expect(done).toBeVisible();
    await done.scrollIntoViewIfNeeded();
    if (close === 'click') {
      await done.click();
    } else {
      await done.focus();
      await page.keyboard.press('Enter');
    }
    await expect(frame.getByRole('dialog')).toBeHidden();
    // The frame's own document holds focus; the page reports only the frame.
    await expect(opener).toBeFocused();
  });
}

test('a flow without its scrim in a frame returns focus to the page control that opened it', async ({
  page,
}) => {
  await page.goto(
    `${storybook.origin}/iframe.html?id=core-bottomsheetswitcher--no-scrim-in-frame&viewMode=story`,
  );
  const opener = page.getByRole('button', {
    name: 'Start from the page',
    exact: true,
  });
  await opener.scrollIntoViewIfNeeded();
  await opener.focus();
  await page.keyboard.press('Enter');
  const frame = page.frameLocator('iframe[title="Embedded frame"]');
  const done = frame.getByRole('button', {name: 'Done', exact: true});
  await expect(done).toBeVisible();
  await done.scrollIntoViewIfNeeded();
  await done.focus();
  await page.keyboard.press('Enter');
  await expect(frame.getByRole('dialog')).toBeHidden();
  await expect(opener).toBeFocused();
});
