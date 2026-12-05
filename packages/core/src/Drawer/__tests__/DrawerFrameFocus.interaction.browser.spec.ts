// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file DrawerFrameFocus.interaction.browser.spec.ts
 * @input The built "Scrim" Drawer story in a same-origin frame, on a page
 *   with a field of its own, and real clicks and keys
 * @output A proof that a field on the page that holds the frame keeps focus
 *   when a person focuses it while a modal drawer slides out. The browser's
 *   close of a modal dialog moves focus to the opener in the frame. A control
 *   proves that a close with no move still ends on that opener.
 * @position An interaction proof beside DrawerTouchEntrance, for
 *   useDrawerDialogPresence's focus at the exit's end.
 */

import {expect, test, type Page} from '@astryxdesign/a11y-spec/playwright';
import {withStorybook} from '@astryxdesign/interaction-harness';

const storybook = withStorybook(test);

/** Where focus is on the page and in the frame, and whether the dialog is open. */
interface FocusState {
  readonly page: string;
  readonly frame: string;
  readonly isDialogOpen: boolean;
}

/**
 * Opens the story's modal drawer in a frame on a page of the Storybook's own
 * origin. The slide-out lasts 1.5 s, so a click during it lands in time.
 */
async function openInFrame(page: Page) {
  const host = `${storybook()}/drawer-frame-focus.html`;
  await page.route(host, async route =>
    route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><html><body style="margin:0">
<input id="field" aria-label="Page field" style="display:block;margin:8px">
<iframe id="story" title="Story" style="width:900px;height:640px;border:0"
  src="/iframe.html?id=core-drawer--scrim&viewMode=story"></iframe>
</body></html>`,
    }),
  );
  await page.goto(host);
  const frame = page.frameLocator('#story');
  const opener = frame.getByRole('button', {name: 'With scrim'});
  await expect(opener).toBeVisible();
  const storyFrame = page.frame({url: /iframe\.html/});
  if (storyFrame == null) {
    throw new Error('no story frame');
  }
  await storyFrame.addStyleTag({
    content: 'dialog { transition-duration: 1.5s !important; }',
  });
  await opener.click();
  const dialog = frame.getByRole('dialog', {name: 'Modal details'});
  await expect(dialog).toBeVisible();
  // The dialog moves while it slides in: wait for it to stop.
  await expect
    .poll(async () => dialog.evaluate(el => getComputedStyle(el).transform), {
      timeout: 5_000,
    })
    .toMatch(/^(none|matrix\(1, 0, 0, 1, 0, 0\))$/);
  return {field: page.locator('#field')};
}

async function readFocus(page: Page): Promise<FocusState> {
  return page.evaluate(() => {
    const frame = document.getElementById('story') as HTMLIFrameElement;
    const doc = frame.contentDocument;
    if (doc == null) {
      throw new Error('no story document');
    }
    const name = (element: Element | null) =>
      element == null
        ? 'none'
        : element.id ||
          element.getAttribute('aria-label') ||
          (element.textContent ?? '').trim().slice(0, 24) ||
          element.tagName;
    return {
      page: document.hasFocus() ? name(document.activeElement) : 'none',
      frame: doc.hasFocus() ? name(doc.activeElement) : 'none',
      isDialogOpen: doc.querySelector('dialog[open]') != null,
    };
  });
}

async function waitForClose(page: Page): Promise<FocusState> {
  await expect
    .poll(async () => (await readFocus(page)).isDialogOpen, {timeout: 5_000})
    .toBe(false);
  return readFocus(page);
}

test("a field on the page that holds a modal drawer's frame keeps focus that a person moves to it during the slide-out", async ({
  page,
}) => {
  const {field} = await openInFrame(page);
  await page.keyboard.press('Escape');
  await field.click();
  const duringExit = await readFocus(page);
  // The click proves nothing unless it lands while the drawer slides out.
  expect(duringExit, JSON.stringify(duringExit)).toEqual({
    page: 'field',
    frame: 'none',
    isDialogOpen: true,
  });
  const atEnd = await waitForClose(page);
  expect(atEnd, JSON.stringify(atEnd)).toEqual({
    page: 'field',
    frame: 'none',
    isDialogOpen: false,
  });
});

test("a modal drawer's close in a frame with no move ends on its opener", async ({
  page,
}) => {
  await openInFrame(page);
  await page.keyboard.press('Escape');
  const atEnd = await waitForClose(page);
  expect(atEnd, JSON.stringify(atEnd)).toEqual({
    page: 'story',
    frame: 'With scrim',
    isDialogOpen: false,
  });
});
