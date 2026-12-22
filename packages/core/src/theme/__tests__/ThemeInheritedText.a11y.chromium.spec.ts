// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^packages/core/src/(theme/Theme|reset)|^apps/storybook/stories/Theme\.stories

/**
 * @file ThemeInheritedText.a11y.chromium.spec.ts
 * @input The Theme "Inherited text" story in a built Storybook, in Chromium
 * @output Real-engine proof that plain text inside a Theme that sets no size
 *   of its own draws at that theme's body size: 14px under a theme on Core's
 *   default scale, and the theme's own size when it sets one
 * @position Run with `pnpm test:a11y-contract`. Only a real engine resolves
 *   the inherited custom property into a used font size.
 */

import {expect, test} from '@astryxdesign/a11y-spec/playwright';
import {
  DEFAULT_STORYBOOK_DIR,
  serveStorybook,
  type StaticServer,
} from '@astryxdesign/a11y-spec/storybook';

let storybook: StaticServer;
let storyId: string;
test.beforeAll(async () => {
  storybook = await serveStorybook(
    process.env.ASTRYX_STORYBOOK_DIR ?? DEFAULT_STORYBOOK_DIR,
  );
  // The story's id carries its package, which can change; find it by name.
  const index = (await (
    await fetch(`${storybook.origin}/index.json`)
  ).json()) as {entries: Record<string, unknown>};
  const id = Object.keys(index.entries).find(entry =>
    entry.endsWith('theme--inherited-text'),
  );
  if (id == null) {
    throw new Error('No Theme inherited text story in the build');
  }
  storyId = id;
});
test.afterAll(async () => {
  await storybook?.close();
});

test.describe('Text inside a Theme (Chromium)', () => {
  test('plain text that sets no size takes the theme body size', async ({
    page,
  }) => {
    await page.goto(
      `${storybook.origin}/iframe.html?id=${storyId}&viewMode=story`,
    );
    const fontSize = async (testId: string) => {
      const element = page.getByTestId(testId);
      await element.waitFor();
      return element.evaluate(node => getComputedStyle(node).fontSize);
    };
    expect(await fontSize('inherited-default')).toBe('14px');
    expect(await fontSize('inherited-large')).toBe('18px');
  });
});
