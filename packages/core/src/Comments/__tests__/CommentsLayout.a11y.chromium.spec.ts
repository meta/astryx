// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^apps/storybook/stories/Comments\.stories\.tsx$

/**
 * @file CommentsLayout.a11y.chromium.spec.ts
 * @input The built Lab/Comments composed-pieces story in real Chromium
 * @output Evidence that pieces a product places in a thread line up without a
 *   width it passes: a CommentAvatarColumn child centers under the avatars,
 *   and the row's text and a typing line's label start on the comment text
 *   line, in LTR and RTL
 * @position Browser binding for the thread's two columns. jsdom has no
 *   layout, so it cannot measure them.
 */

import {expect, test, type Page} from '@astryxdesign/a11y-spec/playwright';
import {
  DEFAULT_STORYBOOK_DIR,
  serveStorybook,
  type StaticServer,
} from '@astryxdesign/a11y-spec/storybook';

const STORY = 'core-comments--composed-pieces';
const VIEWPORT = {width: 900, height: 900};
// Layout lands on device pixels, so edges can differ by a fraction of one.
const TOLERANCE = 1;

let storybook: StaticServer;
test.beforeAll(async () => {
  storybook = await serveStorybook(
    process.env.ASTRYX_STORYBOOK_DIR ?? DEFAULT_STORYBOOK_DIR,
  );
});
test.afterAll(async () => {
  await storybook?.close();
});

interface Reading {
  readonly avatarCenter: number;
  readonly textStart: number;
  readonly columnCenter: number;
  readonly rowTextStart: number;
  readonly dotsCenter: number;
  readonly labelStart: number;
}

/** Where each column's content sits, read from the rendered thread. */
async function read(page: Page, isRtl: boolean): Promise<Reading> {
  return page.evaluate(rtl => {
    const root = document.querySelector('#storybook-root') as HTMLElement;
    const rect = (element: Element | null) => {
      if (element == null) {
        throw new Error('Element not found');
      }
      return element.getBoundingClientRect();
    };
    const start = (box: DOMRect) => (rtl ? box.right : box.left);
    const center = (box: DOMRect) => box.left + box.width / 2;
    const article = root.querySelector('article');
    const avatar = rect(article?.querySelector('.astryx-avatar') ?? null);
    // The column beside the avatar holds the comment text. Its edge, not the
    // text's, marks the start: a paragraph can run in its own direction.
    const avatarFrame = article?.querySelector('.astryx-avatar')?.parentElement;
    const body = rect(avatarFrame?.nextElementSibling ?? null);
    const row = root.querySelector('[data-testid="status-row"]');
    const column = rect(
      row?.querySelector('.astryx-comment-avatar-column svg') ?? null,
    );
    const rowText = rect(row?.lastElementChild ?? null);
    const indicator = root.querySelector('.astryx-chat-typing-indicator');
    const dots = rect(indicator?.firstElementChild ?? null);
    const label = rect(indicator?.lastElementChild ?? null);
    return {
      avatarCenter: center(avatar),
      textStart: start(body),
      columnCenter: center(column),
      rowTextStart: start(rowText),
      dotsCenter: center(dots),
      labelStart: start(label),
    };
  }, isRtl);
}

for (const direction of ['ltr', 'rtl'] as const) {
  test(`pieces line up with the avatars and the comment text (${direction})`, async ({
    page,
  }) => {
    await page.setViewportSize(VIEWPORT);
    await page.goto(
      `${storybook.origin}/iframe.html?id=${STORY}&viewMode=story&globals=direction:${direction}`,
    );
    await page.locator('.astryx-chat-typing-indicator').waitFor();
    const reading = await read(page, direction === 'rtl');
    expect(
      Math.abs(reading.columnCenter - reading.avatarCenter),
    ).toBeLessThanOrEqual(TOLERANCE);
    expect(
      Math.abs(reading.dotsCenter - reading.avatarCenter),
    ).toBeLessThanOrEqual(TOLERANCE);
    expect(
      Math.abs(reading.rowTextStart - reading.textStart),
    ).toBeLessThanOrEqual(TOLERANCE);
    expect(
      Math.abs(reading.labelStart - reading.textStart),
    ).toBeLessThanOrEqual(TOLERANCE);
  });
}
