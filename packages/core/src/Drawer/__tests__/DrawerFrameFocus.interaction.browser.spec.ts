// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file DrawerFrameFocus.interaction.browser.spec.ts
 * @input The built "Scrim" Drawer story in a same-origin frame, on a page
 *   with a field, an SVG control and a second same-origin frame of its own,
 *   and real clicks and keys
 * @output A proof that a control on the page that holds the frame ends with
 *   focus when a person or the page focuses it while a modal drawer slides
 *   out: a field, an SVG control, or a field in the second frame. The
 *   browser's close of a modal dialog moves focus to the opener in the frame
 *   first. A control proves that a close with no move ends on that opener.
 * @position An interaction proof beside DrawerTouchEntrance, for
 *   useDrawerDialogPresence's focus at the exit's end.
 */

import {expect, test, type Page} from '@astryxdesign/a11y-spec/playwright';
import {withStorybook} from '@astryxdesign/interaction-harness';

const storybook = withStorybook(test);

/**
 * Where focus is on the page, in the story's frame and in the second frame,
 * and whether the dialog is open.
 */
interface FocusState {
  readonly page: string;
  readonly frame: string;
  readonly other: string;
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
<svg id="graphic" tabindex="0" aria-label="Page graphic" width="24" height="24"
  style="display:block;margin:8px"><rect width="24" height="24"/></svg>
<iframe id="other" title="Other" style="width:240px;height:40px;border:0"
  srcdoc="<input id=other-field aria-label='Other field'>"></iframe>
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
  return {
    field: page.locator('#field'),
    graphic: page.locator('#graphic'),
    otherField: page.frameLocator('#other').locator('#other-field'),
  };
}

async function readFocus(page: Page): Promise<FocusState> {
  return page.evaluate(() => {
    const frame = document.getElementById('story') as HTMLIFrameElement;
    const doc = frame.contentDocument;
    const otherFrame = document.getElementById('other') as HTMLIFrameElement;
    const otherDoc = otherFrame.contentDocument;
    if (doc == null || otherDoc == null) {
      throw new Error('no frame document');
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
      other: otherDoc.hasFocus() ? name(otherDoc.activeElement) : 'none',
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

test("a field on the page that holds a modal drawer's frame ends with focus that a person moves to it during the slide-out", async ({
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
    other: 'none',
    isDialogOpen: true,
  });
  const atEnd = await waitForClose(page);
  expect(atEnd, JSON.stringify(atEnd)).toEqual({
    page: 'field',
    frame: 'none',
    other: 'none',
    isDialogOpen: false,
  });
});

test("an SVG control on the page that holds a modal drawer's frame ends with focus that the page moves to it during the slide-out", async ({
  page,
}) => {
  const {graphic} = await openInFrame(page);
  await page.keyboard.press('Escape');
  await graphic.focus();
  const duringExit = await readFocus(page);
  expect(duringExit, JSON.stringify(duringExit)).toEqual({
    page: 'graphic',
    frame: 'none',
    other: 'none',
    isDialogOpen: true,
  });
  const atEnd = await waitForClose(page);
  expect(atEnd, JSON.stringify(atEnd)).toEqual({
    page: 'graphic',
    frame: 'none',
    other: 'none',
    isDialogOpen: false,
  });
});

test("a field in a second frame on the page that holds a modal drawer's frame ends with focus that the page moves to it during the slide-out", async ({
  page,
}) => {
  const {otherField} = await openInFrame(page);
  await page.keyboard.press('Escape');
  await otherField.focus();
  const duringExit = await readFocus(page);
  expect(duringExit, JSON.stringify(duringExit)).toEqual({
    page: 'other',
    frame: 'none',
    other: 'other-field',
    isDialogOpen: true,
  });
  const atEnd = await waitForClose(page);
  expect(atEnd, JSON.stringify(atEnd)).toEqual({
    page: 'other',
    frame: 'none',
    other: 'other-field',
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
    other: 'none',
    isDialogOpen: false,
  });
});
