// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file DialogFrameFocus.interaction.browser.spec.ts
 * @input The built Default Dialog story in a same-origin frame, on a page
 *   with a field of its own, and real clicks
 * @output A proof that a field on the page that holds the frame keeps focus
 *   when a person focused it while a modal dialog was open and the dialog
 *   then closes. The browser's close
 *   of a modal dialog moves focus to the opener in the frame. A control
 *   proves that a close with no move still ends on that opener.
 * @position An interaction proof for Dialog's focus return at close
 */

import {expect, test, type Page} from '@astryxdesign/a11y-spec/playwright';
import {withStorybook} from '@astryxdesign/interaction-harness';

const storybook = withStorybook(test);

interface FocusState {
  readonly page: string;
  readonly frame: string;
  readonly isDialogOpen: boolean;
}

/**
 * Opens the story's modal dialog in a frame on a page of the Storybook's own
 * origin.
 */
async function openInFrame(page: Page) {
  const host = `${storybook()}/dialog-frame-focus.html`;
  await page.route(host, async route =>
    route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><html><body style="margin:0">
<input id="field" aria-label="Page field" style="display:block;margin:8px">
<iframe id="story" title="Story" style="width:900px;height:640px;border:0"
  src="/iframe.html?id=core-dialog--default&viewMode=story"></iframe>
</body></html>`,
    }),
  );
  await page.goto(host);
  const frame = page.frameLocator('#story');
  const opener = frame.getByRole('button', {name: 'Open Modal'});
  await expect(opener).toBeVisible();
  const storyFrame = page.frame({url: /iframe\.html/});
  if (storyFrame == null) {
    throw new Error('no story frame');
  }
  await opener.click();
  const dialog = frame.getByRole('dialog');
  await expect(dialog).toBeVisible();
  return {frame, field: page.locator('#field')};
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

test("a field on the page that holds a modal dialog's frame keeps focus that a person moved to it before the dialog closes", async ({
  page,
}) => {
  const {frame, field} = await openInFrame(page);
  // The frame's document is inert under the modal dialog, but the page that
  // holds the frame is not: a person can focus its field.
  await field.click();
  expect(await readFocus(page)).toMatchObject({
    page: 'field',
    isDialogOpen: true,
  });
  // The app closes the dialog (a save finished): no press moves focus.
  await frame
    .getByRole('button', {name: 'Cancel'})
    .evaluate(button => (button as HTMLButtonElement).click());
  const state = await waitForClose(page);
  expect(state.page).toBe('field');
  expect(state.frame).toBe('none');
});

test('a close with no move returns focus to the opener in the frame', async ({
  page,
}) => {
  const {frame} = await openInFrame(page);
  await frame
    .getByRole('button', {name: 'Cancel'})
    .evaluate(button => (button as HTMLButtonElement).click());
  const state = await waitForClose(page);
  expect(state.frame).toBe('Open Modal');
});
