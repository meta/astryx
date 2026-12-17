// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file moved-guide-anchors.spec.ts
 * @input The production docsite's Data visualization overview, opened with
 *   the anchor of a section that moved to the Styling page, and with an
 *   anchor that did not move
 * @output Real-browser proof that a saved link to a moved guide's section on
 *   its old page opens that section on its new page, and that any other
 *   anchor stays on the old page
 * @position Docsite browser tests; the Vitest suite checks the anchor map and
 *   the component in jsdom, which has no navigation
 */

import {expect, test} from '@playwright/test';

const SECTION = 'choose-how-your-chart-renderer-reads-data-colors';

test('a moved section anchor on the overview opens that section on the Styling page', async ({
  page,
}) => {
  await page.goto(`/docs/visualization#${SECTION}`);
  await page.waitForURL(`**/docs/data-visualization-styling#${SECTION}`);
  expect(new URL(page.url()).pathname).toBe('/docs/data-visualization-styling');
  expect(new URL(page.url()).hash).toBe(`#${SECTION}`);
  const heading = page.locator(`[id="${SECTION}"]`);
  await expect(heading).toBeInViewport();
  await expect(heading).toHaveText(
    /Choose how your chart renderer reads data colors/,
  );
});

test('an anchor that did not move stays on the overview', async ({page}) => {
  await page.goto('/docs/visualization#overview');
  await expect(
    page.locator('#astryx-app-shell-main').getByRole('heading', {level: 1}),
  ).toBeVisible();
  // Give the client a moment to forward, as it would a moved anchor.
  await page.waitForTimeout(1_000);
  expect(new URL(page.url()).pathname).toBe('/docs/data-visualization');
  expect(new URL(page.url()).hash).toBe('#overview');
});

for (const oldSlug of ['visualization-styling', 'visualization-chart-styling']) {
  test(`${oldSlug} keeps its tab and section`, async ({page}) => {
    await page.goto(`/docs/${oldSlug}?tab=tokens#sequential`);
    await page.waitForURL(
      '**/docs/data-visualization-styling?tab=tokens#sequential',
    );
    await expect(page.locator('#sequential')).toBeInViewport();
  });
}
