// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file TooltipMaxWidth.interaction.browser.spec.ts
 * @input The `Core/Tooltip` MaxWidth story in a built Storybook: one open
 *   tooltip per `maxWidth` value, each with text that wraps at any cap.
 * @output Real-engine proof that `maxWidth` caps the surface, and that a
 *   number that is not positive, or a string that is not a plain positive
 *   length (a number without a unit, a unit the browser rejects, a
 *   percentage, or a keyword), keeps the default 300 px cap.
 * @position Interaction proof for Tooltip FR1, run in Chromium and WebKit.
 *
 * SYNC: The fixture lives in /apps/storybook/stories/Tooltip.stories.tsx
 *   (MaxWidth).
 */

import {expect, test} from '@astryxdesign/a11y-spec/playwright';
import {openStory, withStorybook} from '@astryxdesign/interaction-harness';

const storybook = withStorybook(test);

const CASES: ReadonlyArray<readonly [name: string, width: number]> = [
  ['default', 300],
  ['384', 384],
  ['24rem', 384],
  ['-5', 300],
  ['0', 300],
  ['"384"', 300],
  ['"wide"', 300],
  ['"5foo"', 300],
  ['"50%"', 300],
  ['"inherit"', 300],
];

test('maxWidth caps the surface, and a value that is not a length keeps 300 px', async ({
  page,
}) => {
  await page.setViewportSize({width: 1280, height: 1450});
  await openStory(page, storybook(), 'core-tooltip--max-width');
  for (const [name, width] of CASES) {
    const tooltip = page
      .getByRole('tooltip')
      .filter({hasText: `maxWidth ${name}:`});
    await expect(tooltip).toBeVisible();
    const box = await tooltip.boundingBox();
    expect(box, name).not.toBeNull();
    // The text wraps, so the surface is as wide as its cap.
    expect(Math.round(box?.width ?? 0), `maxWidth ${name}`).toBe(width);
  }
});
