// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file token-reference-redirects.spec.ts
 * @input The production docsite's Token reference addresses, which redirect
 *   to the Styling page's Tokens tab
 * @output Real-browser proof that each address opens the Tokens tab, at the
 *   guide's section when it names one, and that Back and Forward restore the
 *   tab and the section
 * @position Docsite browser tests; route-resolution.test.ts checks the
 *   redirect map itself
 */

import {expect, test, type Page} from '@playwright/test';

const STYLING = '/docs/visualization-chart-styling';

async function expectTokensTab(page: Page, anchor?: string) {
  const url = new URL(page.url());
  expect(url.pathname).toBe(STYLING);
  expect(url.searchParams.get('tab')).toBe('tokens');
  expect(url.hash).toBe(anchor ? `#${anchor}` : '');
  await expect(page.getByRole('tab', {name: 'Tokens'})).toHaveAttribute(
    'aria-selected',
    'true',
  );
  if (anchor) {
    await expect(page.locator(`[id="${anchor}"]`)).toBeInViewport();
  }
}

for (const {from, anchor} of [
  {from: '/docs/visualization-references', anchor: undefined},
  {
    from: '/docs/visualization-references-chart-categorical-colors',
    anchor: 'categorical',
  },
]) {
  test(`${from} opens the Tokens tab, and Back restores it`, async ({page}) => {
    await page.goto(from);
    await page.waitForURL(
      `**${STYLING}?tab=tokens${anchor ? `#${anchor}` : ''}`,
    );
    await expectTokensTab(page, anchor);

    await page.goto('/docs/visualization');
    await expect(
      page.locator('#astryx-app-shell-main').getByRole('heading', {level: 1}),
    ).toBeVisible();

    await page.goBack();
    await expectTokensTab(page, anchor);
  });

  test(`${from}, reached again by Forward, restores the Tokens tab`, async ({
    page,
  }) => {
    await page.goto('/docs/visualization');
    await expect(
      page.locator('#astryx-app-shell-main').getByRole('heading', {level: 1}),
    ).toBeVisible();

    await page.goto(from);
    await expectTokensTab(page, anchor);

    await page.goBack();
    expect(new URL(page.url()).pathname).toBe('/docs/visualization');
    await expect(
      page.locator('#astryx-app-shell-main').getByRole('heading', {level: 1}),
    ).toBeVisible();

    await page.goForward();
    await expectTokensTab(page, anchor);
  });
}
