// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^packages/core/src/theme/ ^packages/themes/

/**
 * @file TooltipContentColor.a11y.chromium.spec.ts
 * @input The built `Core/Tooltip` RichContent story in every shipped theme
 *   and with no theme, light and dark: a plain string, `Text` (body, default,
 *   secondary, accent), icons (default, secondary, accent), mixed content,
 *   inline `Code` and a `Kbd`, each in an open tooltip
 * @output Chromium proof that every text part and icon in a tooltip has the
 *   tooltip's own text color
 * @position Only a real engine resolves the theme tokens, so the check runs
 *   in a browser.
 *
 * SYNC: Fixture lives in /apps/storybook/stories/Tooltip.stories.tsx
 *   (RichContent).
 */

import {expect, test, type Page} from '@astryxdesign/a11y-spec/playwright';
import {holdMotionStill} from '@astryxdesign/a11y-spec/chromium';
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

const STORY = 'core-tooltip--rich-content';
// 'none' is Core's base tokens with no theme.
const THEMES = [
  'none',
  'butter',
  'chocolate',
  'gothic',
  'matcha',
  'neutral',
  'stone',
  'y2k',
];
const MODES = ['light', 'dark'];

async function openRichContent(page: Page, theme: string, mode: string) {
  await page.goto(
    `${storybook.origin}/iframe.html?id=${STORY}&viewMode=story&globals=astryxTheme:${theme};colorMode:${mode}`,
  );
  await holdMotionStill(page);
  await expect(page.getByRole('tooltip')).toHaveCount(9);
}

/** Each text part or icon whose color is not its tooltip's text color. */
async function partsOffTooltipColor(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const out: string[] = [];
    for (const tooltip of document.querySelectorAll('[role="tooltip"]')) {
      const own = getComputedStyle(tooltip).color;
      const walker = document.createTreeWalker(tooltip, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const text = node.textContent?.trim();
        const element = node.parentElement;
        if (!text || element == null) {
          continue;
        }
        const color = getComputedStyle(element).color;
        if (color !== own) {
          out.push(`text "${text}": ${color}, tooltip ${own}`);
        }
      }
      for (const icon of tooltip.querySelectorAll('svg')) {
        const color = getComputedStyle(icon).color;
        if (color !== own) {
          out.push(`icon: ${color}, tooltip ${own}`);
        }
      }
    }
    return out;
  });
}

for (const theme of THEMES) {
  test(`all text and icons in a tooltip take the tooltip's text color in ${theme}, light and dark`, async ({
    page,
  }) => {
    const mismatches: string[] = [];
    for (const mode of MODES) {
      await openRichContent(page, theme, mode);
      mismatches.push(
        ...(await partsOffTooltipColor(page)).map(part => `${mode}: ${part}`),
      );
    }
    expect(mismatches).toEqual([]);
  });
}
