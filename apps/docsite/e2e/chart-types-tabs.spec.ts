// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file chart-types-tabs.spec.ts
 * @input The production docsite's Chart types page, opened plainly, with
 *   `?tab=`, with an old anchor of its own, from the recipes guide's slug, and
 *   from Layout & interactions with an anchor of the recipes that moved
 * @output Real-browser proof that the page opens on Guidelines, that a tab
 *   change writes `?tab=` and replaces the history entry, and that every old
 *   address of a moved or renamed section opens it on its tab
 * @position Docsite browser tests; the Vitest suite checks the tab split and
 *   the anchor maps, and jsdom has no navigation
 */

import {expect, test, type Page} from '@playwright/test';

const PAGE = '/docs/visualization-chart-types';

const selectedTab = (page: Page) =>
  page.getByRole('tab', {selected: true, includeHidden: false});

test('opens on Guidelines, and a tab change writes ?tab= without a history entry', async ({
  page,
}) => {
  await page.goto('/docs/visualization');
  await page.goto(PAGE);
  await expect(selectedTab(page)).toHaveAccessibleName('Guidelines');
  await expect(page.getByRole('heading', {name: 'Bar charts'})).toBeVisible();
  await expect(
    page.getByRole('columnheader', {name: 'Stacked bar chart', exact: true}),
  ).toBeVisible();
  await expect(page.getByRole('heading', {name: 'Bar corners'})).toHaveCount(0);

  await page.getByRole('tab', {name: 'Implementation'}).click();
  await page.waitForURL(`**${PAGE}?tab=implementation`);
  await expect(selectedTab(page)).toHaveAccessibleName('Implementation');
  await expect(page.getByRole('heading', {name: 'Bar corners'})).toBeVisible();
  await expect(page.getByRole('heading', {name: 'Bar charts'})).toHaveCount(0);

  await page.goBack();
  await page.waitForURL('**/docs/visualization');
});

test('opens the tab that ?tab= names', async ({page}) => {
  await page.goto(`${PAGE}?tab=implementation`);
  await expect(selectedTab(page)).toHaveAccessibleName('Implementation');
  await expect(
    page.getByRole('heading', {name: 'Chart type recipes'}),
  ).toBeVisible();
});

test('opens a recipe anchor from Layout & interactions on the Implementation tab of Chart types', async ({
  page,
}) => {
  const anchor = 'chart-type-recipes-bar-corners';
  await page.goto(`/docs/visualization-layout-and-interactions#${anchor}`);
  await page.waitForURL(`**${PAGE}#${anchor}`);
  await expect(selectedTab(page)).toHaveAccessibleName('Implementation');
  const heading = page.locator(`[id="${anchor}"]`);
  await expect(heading).toHaveText(/Bar corners/);
  await expect(heading).toBeInViewport();
});

test('opens the recipes guide slug on the Implementation tab', async ({
  page,
}) => {
  await page.goto('/docs/visualization-chart-types-chart-type-recipes');
  await page.waitForURL(`**${PAGE}#chart-type-recipes`);
  await expect(selectedTab(page)).toHaveAccessibleName('Implementation');
});

test('opens the old #defaults-by-chart-type anchor at #defaults-for-every-chart', async ({
  page,
}) => {
  await page.goto(`${PAGE}#defaults-by-chart-type`);
  await page.waitForURL(`**${PAGE}#defaults-for-every-chart`);
  await expect(selectedTab(page)).toHaveAccessibleName('Guidelines');
  const heading = page.locator('[id="defaults-for-every-chart"]');
  await expect(heading).toHaveText(/Defaults for every chart/);
  await expect(heading).toBeInViewport();
});
