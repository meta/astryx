// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y always

/**
 * @file TokenCallerName.a11y.chromium.spec.ts
 * @input The `Core/Token` Repeated Labels story in a built Storybook.
 * @output Real-engine proof that a caller `aria-label` names a clickable
 *   token's inner button in Chromium's accessibility tree, so two tokens with
 *   the same label read as different buttons.
 * @position Run with `pnpm test:a11y-contract`. jsdom computes no
 *   accessibility tree.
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

test('a caller aria-label names each clickable token button', async ({
  page,
}) => {
  await page.goto(
    `${storybook.origin}/iframe.html?id=core-token--repeated-labels&viewMode=story`,
  );
  await expect(page.locator('#storybook-root button')).toHaveCount(3);
  const cdp = await page.context().newCDPSession(page);
  const {nodes} = await cdp.send('Accessibility.getFullAXTree');
  const buttonNames = nodes
    .filter(node => node.role?.value === 'button' && !node.ignored)
    .map(node => String(node.name?.value));
  expect(buttonNames).toEqual([
    'Invoice for Project A',
    'Remove Invoice',
    'Invoice for Project B',
  ]);
});
