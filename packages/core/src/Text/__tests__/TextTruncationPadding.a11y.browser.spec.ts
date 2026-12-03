// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope core/Text

/**
 * @file TextTruncationPadding.a11y.browser.spec.ts
 * @input Storybook stories a11y-text-truncation--fits-with-padded-link and
 *   --overflows-with-padded-link
 * @output Text FR4 in real browsers (Chromium and WebKit): two lines in a two-line clamp, one
 *   holding a link with block padding, are not measured as truncated, so a
 *   hover opens no truncation tooltip; text that runs past the clamp opens it
 * @position Text FR4 browser evidence. jsdom lays nothing out, so only a
 *   browser shows the padded link's box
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

async function open(page: Page, story: string) {
  await page.goto(
    `${storybook.origin}/iframe.html?id=a11y-text-truncation--${story}&viewMode=story`,
  );
  const text = page.getByTestId('text');
  await expect(text).toBeVisible();
  return text;
}

/** How many line boxes the text nodes occupy, read from their own rects. */
async function textLineCount(page: Page): Promise<number> {
  return page.getByTestId('text').evaluate(element => {
    const tops = new Set<number>();
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (!node.textContent?.trim()) {
        continue;
      }
      const range = document.createRange();
      range.selectNodeContents(node);
      for (const rect of range.getClientRects()) {
        tops.add(Math.round(rect.top));
      }
    }
    return tops.size;
  });
}

async function hoverAndWait(page: Page) {
  // Hover the first word, not the link, so only the text's own tooltip can open.
  const box = await page.getByTestId('text').boundingBox();
  if (box == null) {
    throw new Error('the text has no box');
  }
  await page.mouse.move(box.x + 3, box.y + 8);
  await page.waitForTimeout(1500);
}

test('text that fits its clamp with a padded inline link opens no truncation tooltip', async ({
  page,
}) => {
  await open(page, 'fits-with-padded-link');
  expect(await textLineCount(page)).toBe(2);
  await hoverAndWait(page);
  await expect(page.getByRole('tooltip')).toHaveCount(0);
});

test('text that runs past its clamp opens its truncation tooltip', async ({
  page,
}) => {
  await open(page, 'overflows-with-padded-link');
  expect(await textLineCount(page)).toBeGreaterThan(2);
  await hoverAndWait(page);
  await expect(page.getByRole('tooltip')).toBeVisible();
});
