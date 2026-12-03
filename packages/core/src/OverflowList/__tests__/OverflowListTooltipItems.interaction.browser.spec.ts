// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file OverflowListTooltipItems.interaction.browser.spec.ts
 * @input The OverflowList items-with-tooltips story in a built Storybook, in
 *   real Chromium layout
 * @output Real-browser evidence that a child which renders more than one
 *   element (an IconButton with a tooltip) or a `display: contents` wrapper
 *   (a Button inside a Tooltip) counts as one item: a row too narrow for its
 *   four actions collapses some of them and keeps its visible items inside
 *   its box
 * @position Browser layer of OverflowList FR1 and FR2; the jsdom layer is
 *   OverflowList.test.tsx "items that render more than one element"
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

const STORY = 'core-overflowlist--items-with-tooltips';

for (const frame of ['icon-tooltips', 'wrapped-tooltips']) {
  test(`${frame}: a row too narrow for its four actions collapses some, and none overflow its box`, async ({
    page,
  }) => {
    await page.goto(
      `${storybook.origin}/iframe.html?id=${STORY}&viewMode=story`,
    );
    const row = page.locator(`[data-testid="${frame}"] .astryx-overflow-list`);
    await row.waitFor();
    await page.waitForTimeout(300);
    const result = await row.evaluate(list => {
      const box = list.getBoundingClientRect();
      const buttons = [...list.querySelectorAll('button')];
      const labels = buttons.map(
        button =>
          button.getAttribute('aria-label') ?? button.textContent?.trim() ?? '',
      );
      const rightmost = Math.max(
        ...buttons.map(button => button.getBoundingClientRect().right),
      );
      return {labels, overflows: rightmost > box.right + 0.5};
    });
    // Three actions or fewer, plus the "+N" indicator.
    expect(result.labels.length).toBeLessThan(5);
    expect(result.labels.some(label => label.startsWith('+'))).toBe(true);
    expect(result.overflows).toBe(false);
  });
}
