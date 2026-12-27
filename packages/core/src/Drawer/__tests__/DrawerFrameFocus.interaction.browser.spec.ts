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

import {createServer, request, type Server} from 'node:http';
import type {AddressInfo} from 'node:net';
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

/** Starts `server` on a free loopback port and gives its origin. */
async function listen(server: Server): Promise<string> {
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

async function close(server: Server): Promise<void> {
  server.closeAllConnections();
  await new Promise<void>(resolve => server.close(() => resolve()));
}

/**
 * Serves a top page with a field and a middle page that frames a story, each
 * from a loopback server of its own. Chromium blocks a request to a loopback
 * address from a page of another origin that a route fulfilled, so a route
 * cannot serve them. The top page's server passes every other path to the
 * Storybook, so the story is of the top page's origin, and the middle page
 * is of another origin. With `hasUpperPage`, a page of the top page's
 * origin with a field of its own sits between the top page and the middle
 * page; with `isMiddleInClosedRoot`, that page holds the middle page's frame
 * inside a closed shadow root.
 */
async function serveBelowOtherOrigin(
  story: 'scrim' | 'row-inspector',
  hasUpperPage = false,
  isMiddleInClosedRoot = false,
) {
  const storybookOrigin = storybook();
  let topOrigin = '';
  const middle = createServer((_incoming, outgoing) => {
    outgoing.writeHead(200, {'content-type': 'text/html'});
    outgoing.end(`<!doctype html><body style="margin:0">
<iframe id="story" title="Story" style="width:900px;height:640px;border:0"
  src="${topOrigin}/iframe.html?id=core-drawer--${story}&viewMode=story"></iframe>
</body>`);
  });
  const middleOrigin = await listen(middle);
  const middleFrame = `<iframe id="middle" title="Middle"
  style="width:920px;height:660px;border:0"
  src="${middleOrigin}/middle.html"></iframe>`;
  const top = createServer((incoming, outgoing) => {
    if (incoming.url === '/top.html') {
      outgoing.writeHead(200, {'content-type': 'text/html'});
      outgoing.end(`<!doctype html><html><body style="margin:0">
<input id="field" aria-label="Top field" style="display:block;margin:8px">
${
  hasUpperPage
    ? `<iframe id="upper" title="Upper" style="width:940px;height:720px;border:0"
  src="${topOrigin}/upper.html"></iframe>`
    : middleFrame
}
</body></html>`);
      return;
    }
    if (incoming.url === '/upper.html') {
      outgoing.writeHead(200, {'content-type': 'text/html'});
      outgoing.end(`<!doctype html><html><body style="margin:0">
<input id="upper-field" aria-label="Upper field" style="display:block;margin:8px">
<div id="upper-host" tabindex="0" aria-label="Upper host" style="margin:8px">Upper host</div>
<script>
document.getElementById('upper-host').attachShadow({mode: 'open'}).innerHTML =
  '<slot></slot>';
</script>
${
  isMiddleInClosedRoot
    ? `<div id="holder"></div><script>
document.getElementById('holder').attachShadow({mode: 'closed'}).innerHTML =
  ${JSON.stringify(middleFrame)};
</script>`
    : middleFrame
}
</body></html>`);
      return;
    }
    const upstream = request(
      `${storybookOrigin}${incoming.url ?? '/'}`,
      {method: incoming.method},
      response => {
        outgoing.writeHead(response.statusCode ?? 502, response.headers);
        response.pipe(outgoing);
      },
    );
    upstream.on('error', () => {
      outgoing.writeHead(502);
      outgoing.end();
    });
    incoming.pipe(upstream);
  });
  topOrigin = await listen(top);
  return {
    topPage: `${topOrigin}/top.html`,
    close: async () => {
      await close(top);
      await close(middle);
    },
  };
}

/**
 * Opens a story's drawer in a frame of the top page's origin, held by a
 * frame of another origin, on the top page with a field. The drawer's page
 * cannot reach the middle page, but it can read the top one.
 */
async function openBelowOtherOrigin(
  page: Page,
  topPage: string,
  opener: string,
  dialogName: string,
  hasUpperPage = false,
) {
  await page.goto(topPage);
  const frame = (
    hasUpperPage
      ? page.frameLocator('#upper').frameLocator('#middle')
      : page.frameLocator('#middle')
  ).frameLocator('#story');
  const button = frame.getByRole('button', {name: opener});
  await expect(button).toBeVisible();
  const storyFrame = page.frame({url: /iframe\.html/});
  if (storyFrame == null) {
    throw new Error('no story frame');
  }
  await storyFrame.addStyleTag({
    content: 'dialog { transition-duration: 1.5s !important; }',
  });
  await button.click();
  const dialog = frame.getByRole('dialog', {name: dialogName});
  await expect(dialog).toBeVisible();
  await expect
    .poll(async () => dialog.evaluate(el => getComputedStyle(el).transform), {
      timeout: 5_000,
    })
    .toMatch(/^(none|matrix\(1, 0, 0, 1, 0, 0\))$/);
  return {dialog, storyFrame};
}

async function topFocus(page: Page) {
  return page.evaluate(() => ({
    page: document.hasFocus()
      ? document.activeElement?.id || document.activeElement?.tagName
      : 'none',
  }));
}

for (const [story, opener, dialogName, kind, inside] of [
  ['row-inspector', 'Open drawer', 'Details', 'non-modal', 'Close inspector'],
  ['scrim', 'With scrim', 'Modal details', 'modal', null],
] as const) {
  test(`a field on a top page of the drawer's origin, above a frame of another origin, ends with focus a person moves to it during a ${kind} drawer's slide-out`, async ({
    page,
  }) => {
    const pages = await serveBelowOtherOrigin(story);
    try {
      const {dialog, storyFrame} = await openBelowOtherOrigin(
        page,
        pages.topPage,
        opener,
        dialogName,
      );
      // Focus is inside the drawer when the person moves it: a modal drawer
      // takes it as it opens, and a control in a non-modal one takes it here.
      if (inside != null) {
        await dialog.getByRole('button', {name: inside}).focus();
      }
      await page.keyboard.press('Escape');
      await page.locator('#field').click();
      expect(await topFocus(page)).toEqual({page: 'field'});
      await expect
        .poll(
          async () =>
            storyFrame.evaluate(
              () =>
                document.querySelector('dialog[open], dialog:popover-open') !=
                null,
            ),
          {timeout: 5_000},
        )
        .toBe(false);
      await page.waitForTimeout(300);
      expect(await topFocus(page)).toEqual({page: 'field'});
    } finally {
      await pages.close();
    }
  });
}

for (const [story, opener, dialogName, kind, inside] of [
  ['row-inspector', 'Open drawer', 'Details', 'non-modal', 'Close inspector'],
  ['scrim', 'With scrim', 'Modal details', 'modal', null],
] as const) {
  test(`a field on a page of the drawer's origin between the top page and a frame of another origin ends with focus a person moves to it during a ${kind} drawer's slide-out`, async ({
    page,
  }) => {
    const pages = await serveBelowOtherOrigin(story, true);
    try {
      const {dialog, storyFrame} = await openBelowOtherOrigin(
        page,
        pages.topPage,
        opener,
        dialogName,
        true,
      );
      if (inside != null) {
        await dialog.getByRole('button', {name: inside}).focus();
      }
      await page.keyboard.press('Escape');
      const upper = page.frameLocator('#upper');
      await upper.locator('#upper-field').click();
      const upperFocus = async () => {
        const frame = page.frame({url: /\/upper\.html$/});
        return frame?.evaluate(() =>
          document.hasFocus() ? document.activeElement?.id : 'none',
        );
      };
      expect(await upperFocus()).toBe('upper-field');
      await expect
        .poll(
          async () =>
            storyFrame.evaluate(
              () =>
                document.querySelector('dialog[open], dialog:popover-open') !=
                null,
            ),
          {timeout: 5_000},
        )
        .toBe(false);
      await page.waitForTimeout(300);
      expect(await upperFocus()).toBe('upper-field');
    } finally {
      await pages.close();
    }
  });
}

test("a scrimless drawer's close returns focus to its opener when a page above a frame of another origin holds the frame chain in a closed shadow root", async ({
  page,
}) => {
  const pages = await serveBelowOtherOrigin('row-inspector', true, true);
  try {
    await page.goto(pages.topPage);
    // A locator cannot reach past the closed shadow root; the page's frames
    // can.
    await expect
      .poll(() => page.frame({url: /iframe\.html/}) != null, {timeout: 10_000})
      .toBe(true);
    const storyFrame = page.frame({url: /iframe\.html/});
    if (storyFrame == null) {
      throw new Error('no story frame');
    }
    const opener = storyFrame.getByRole('button', {name: 'Open drawer'});
    await expect(opener).toBeVisible();
    await storyFrame.addStyleTag({
      content: 'dialog { transition-duration: 1.5s !important; }',
    });
    await opener.click();
    const dialog = storyFrame.getByRole('dialog', {name: 'Details'});
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', {name: 'Close inspector'}).focus();
    await page.keyboard.press('Escape');
    await expect
      .poll(
        async () =>
          storyFrame.evaluate(
            () =>
              document.querySelector('dialog[open], dialog:popover-open') !=
              null,
          ),
        {timeout: 5_000},
      )
      .toBe(false);
    await page.waitForTimeout(300);
    expect(
      await storyFrame.evaluate(() =>
        document.hasFocus() ? document.activeElement?.textContent : 'none',
      ),
    ).toBe('Open drawer');
  } finally {
    await pages.close();
  }
});

for (const [story, opener, dialogName, kind, inside] of [
  ['row-inspector', 'Open drawer', 'Details', 'non-modal', 'Close inspector'],
  ['scrim', 'With scrim', 'Modal details', 'modal', null],
] as const) {
  test(`a field on a page above a frame of another origin that holds the frame chain in a closed shadow root ends with focus a person moves to it during a ${kind} drawer's slide-out`, async ({
    page,
  }) => {
    const pages = await serveBelowOtherOrigin(story, true, true);
    try {
      await page.goto(pages.topPage);
      await expect
        .poll(() => page.frame({url: /iframe\.html/}) != null, {
          timeout: 10_000,
        })
        .toBe(true);
      const storyFrame = page.frame({url: /iframe\.html/});
      if (storyFrame == null) {
        throw new Error('no story frame');
      }
      const button = storyFrame.getByRole('button', {name: opener});
      await expect(button).toBeVisible();
      await storyFrame.addStyleTag({
        content: 'dialog { transition-duration: 1.5s !important; }',
      });
      await button.click();
      const dialog = storyFrame.getByRole('dialog', {name: dialogName});
      await expect(dialog).toBeVisible();
      await expect
        .poll(
          async () => dialog.evaluate(el => getComputedStyle(el).transform),
          {timeout: 5_000},
        )
        .toMatch(/^(none|matrix\(1, 0, 0, 1, 0, 0\))$/);
      if (inside != null) {
        await dialog.getByRole('button', {name: inside}).focus();
      }
      await page.keyboard.press('Escape');
      await page.frameLocator('#upper').locator('#upper-field').click();
      const upperFocus = async () =>
        page
          .frame({url: /\/upper\.html$/})
          ?.evaluate(() =>
            document.hasFocus() ? document.activeElement?.id : 'none',
          );
      expect(await upperFocus()).toBe('upper-field');
      await expect
        .poll(
          async () =>
            storyFrame.evaluate(
              () =>
                document.querySelector('dialog[open], dialog:popover-open') !=
                null,
            ),
          {timeout: 5_000},
        )
        .toBe(false);
      await page.waitForTimeout(300);
      expect(await upperFocus()).toBe('upper-field');
    } finally {
      await pages.close();
    }
  });
}

for (const [story, opener, dialogName, kind, inside] of [
  ['row-inspector', 'Open drawer', 'Details', 'non-modal', 'Close inspector'],
  ['scrim', 'With scrim', 'Modal details', 'modal', null],
] as const) {
  test(`an element that hosts an open shadow root, on a page above a frame of another origin that holds the frame chain in a closed shadow root, ends with focus a person moves to it during a ${kind} drawer's slide-out`, async ({
    page,
  }) => {
    const pages = await serveBelowOtherOrigin(story, true, true);
    try {
      await page.goto(pages.topPage);
      await expect
        .poll(() => page.frame({url: /iframe\.html/}) != null, {
          timeout: 10_000,
        })
        .toBe(true);
      const storyFrame = page.frame({url: /iframe\.html/});
      if (storyFrame == null) {
        throw new Error('no story frame');
      }
      const button = storyFrame.getByRole('button', {name: opener});
      await expect(button).toBeVisible();
      await storyFrame.addStyleTag({
        content: 'dialog { transition-duration: 1.5s !important; }',
      });
      await button.click();
      const dialog = storyFrame.getByRole('dialog', {name: dialogName});
      await expect(dialog).toBeVisible();
      await expect
        .poll(
          async () => dialog.evaluate(el => getComputedStyle(el).transform),
          {timeout: 5_000},
        )
        .toMatch(/^(none|matrix\(1, 0, 0, 1, 0, 0\))$/);
      if (inside != null) {
        await dialog.getByRole('button', {name: inside}).focus();
      }
      await page.keyboard.press('Escape');
      await page.frameLocator('#upper').locator('#upper-host').click();
      const upperFocus = async () =>
        page
          .frame({url: /\/upper\.html$/})
          ?.evaluate(() =>
            document.hasFocus() ? document.activeElement?.id : 'none',
          );
      expect(await upperFocus()).toBe('upper-host');
      await expect
        .poll(
          async () =>
            storyFrame.evaluate(
              () =>
                document.querySelector('dialog[open], dialog:popover-open') !=
                null,
            ),
          {timeout: 5_000},
        )
        .toBe(false);
      await page.waitForTimeout(300);
      expect(await upperFocus()).toBe('upper-host');
    } finally {
      await pages.close();
    }
  });
}
