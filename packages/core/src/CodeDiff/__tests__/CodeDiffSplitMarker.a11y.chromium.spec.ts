// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^apps/storybook/stories/CodeDiff\.stories\.tsx$

/**
 * @file CodeDiffSplitMarker.a11y.chromium.spec.ts
 * @input The built Core/CodeDiff split story in real Chromium, with each
 *   change indicator
 * @output Evidence that the pinned marker cell of a split pane ends where the
 *   code begins, so no glyph of a line sits under it
 * @position Browser binding for the split panes' marker column. jsdom does no
 *   layout, so it cannot see one cell covering another.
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

for (const indicator of ['classic', 'bars', 'none'] as const) {
  test(`a split pane's marker cell ends where the code begins with the ${indicator} indicator`, async ({
    page,
  }) => {
    await page.goto(
      `${storybook.origin}/iframe.html?id=core-codediff--split&viewMode=story&args=changeIndicator:${indicator}`,
    );
    await expect(
      page
        .locator('#storybook-root [role="cell"]')
        .filter({hasText: 'CartItem'})
        .first(),
    ).toBeVisible();
    const overlaps = await page.evaluate(() => {
      const found: string[] = [];
      for (const row of document.querySelectorAll(
        '#storybook-root [role="row"]',
      )) {
        const cells = Array.from(row.children).filter(
          cell => cell.getAttribute('role') === 'cell',
        );
        if (cells.length < 2 || row.getBoundingClientRect().width === 0) {
          continue;
        }
        const marker = cells[cells.length - 2].getBoundingClientRect();
        const code = cells[cells.length - 1].getBoundingClientRect();
        if (marker.right > code.left + 0.5) {
          found.push(`${marker.right.toFixed(1)} > ${code.left.toFixed(1)}`);
        }
      }
      return found;
    });
    expect(overlaps).toEqual([]);
  });
}
