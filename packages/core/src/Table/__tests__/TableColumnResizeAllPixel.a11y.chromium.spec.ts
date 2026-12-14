// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^(packages/core/src/Table/plugins/columnResize/|apps/storybook/stories/TableColumnResize\.stories)

/**
 * @file TableColumnResizeAllPixel.a11y.chromium.spec.ts
 * @input Storybook story core-tablecolumnresize--all-pixel-columns-in-wide-container:
 *   a controlled Table of pixel columns in a container wider than their sum
 * @output Proof that a dragged column renders at the width the app saves
 * @position Real-browser geometry check; jsdom lays nothing out.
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

test('a dragged pixel column renders at the width the app saves', async ({
  page,
}) => {
  await page.setViewportSize({width: 1200, height: 800});
  await page.goto(
    `${storybook.origin}/iframe.html?id=core-tablecolumnresize--all-pixel-columns-in-wide-container&viewMode=story`,
    {waitUntil: 'load'},
  );
  const name = page.getByRole('columnheader', {name: /Name/});
  const handle = name.getByRole('separator');
  await expect(handle).toBeAttached();
  const before = (await name.boundingBox())?.width ?? 0;
  const box = await handle.boundingBox();
  if (box == null) {
    throw new Error('The Name column has no resize handle box');
  }
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;

  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 25, y);
  await page.mouse.move(x + 50, y);
  await page.mouse.up();

  await expect
    .poll(async () => Math.round((await name.boundingBox())?.width ?? 0))
    .toBe(Math.round(before + 50));
});
