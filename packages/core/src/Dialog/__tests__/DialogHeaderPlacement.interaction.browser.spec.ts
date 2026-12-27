// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file DialogHeaderPlacement.interaction.browser.spec.ts
 * @input The built Storybook's `Core/Dialog` Header Placements story: a
 *   DialogHeader directly in a Dialog, one in a Section in a Dialog, and one in
 *   a Layout header slot
 * @output Real-browser evidence for `module:Dialog/DialogHeader` FR11: both
 *   placements put the title and the close action at the same distance from
 *   the surface edge
 * @position Run by `pnpm test:interaction`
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

// The project emulates a phone; the measured geometry is a desktop dialog's.
test.use({
  isMobile: false,
  hasTouch: false,
  viewport: {width: 1280, height: 800},
});

test('a DialogHeader directly in a Dialog, or in a Section in one, sits where it sits in a Layout header slot', async ({
  page,
}) => {
  await page.goto(
    `${storybook.origin}/iframe.html?id=core-dialog--header-placements&viewMode=story`,
  );
  const offsets = async (testId: string) =>
    page.getByTestId(testId).evaluate(surface => {
      const title = surface.querySelector('h2');
      const close = surface.querySelector('button[aria-label]');
      if (title == null || close == null) {
        throw new Error('the header has no title or close action');
      }
      const box = surface.getBoundingClientRect();
      const titleBox = title.getBoundingClientRect();
      const closeBox = close.getBoundingClientRect();
      return {
        titleStart: Math.round(titleBox.left - box.left),
        titleTop: Math.round(titleBox.top - box.top),
        closeEnd: Math.round(box.right - closeBox.right),
        closeTop: Math.round(closeBox.top - box.top),
      };
    });
  await page.getByTestId('direct').locator('h2').waitFor();
  const slot = await offsets('slot');
  expect(await offsets('direct')).toEqual(slot);
  expect(await offsets('section')).toEqual(slot);
});
