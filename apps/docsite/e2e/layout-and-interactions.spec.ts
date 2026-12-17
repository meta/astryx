// Copyright (c) Meta Platforms, Inc. and affiliates.

import {expect, test} from '@playwright/test';

const guide = '/docs/data-visualization-layout-and-interactions';

test('zero and missing values are visible without interacting with the chart', async ({
  page,
}) => {
  await page.goto(`${guide}#zero-and-missing-orders`);
  const card = page.locator('#zero-and-missing-orders');
  await expect(
    card
      .getByText('Tuesday: 0 orders · Wednesday: no report', {exact: true})
      .and(card.locator('span')),
  ).toBeVisible();
  await card.getByText('View counts', {exact: true}).click();
  const tables = card.getByRole('table', {name: /Daily orders/});
  await expect(tables).toHaveCount(2);
  for (const table of await tables.all()) {
    await expect(
      table.getByRole('row', {name: 'Tue 0', exact: true}),
    ).toBeAttached();
    await expect(
      table.getByRole('row', {name: 'Wed No report', exact: true}),
    ).toBeAttached();
  }
});

test('clearing filters updates the same status region without an empty row', async ({
  page,
}) => {
  await page.goto(`${guide}#preview-weekly-order-states`);
  const card = page.locator('#preview-weekly-order-states');
  await card.getByRole('combobox', {name: 'Preview state'}).click();
  await page.getByRole('option', {name: 'No matching results'}).click();

  const clear = card.getByRole('button', {name: 'Clear filters'});
  await expect(clear).toBeVisible();
  const status = card.locator('div[role="status"]');
  await expect(status).toBeEmpty();
  await expect(status).toHaveCSS('position', 'absolute');
  const before = await status.evaluateHandle(element => element);

  await clear.click();
  await expect(status).toHaveText('Showing all regions.');
  await expect(status).toBeVisible();
  expect(
    await status.evaluate((element, original) => element === original, before),
  ).toBe(true);
  await before.dispose();
});

test('filtering updates the chart and its built-in data table', async ({
  page,
}) => {
  await page.goto(`${guide}#explore-orders`);
  const card = page.locator('#explore-orders');
  await card.getByRole('combobox', {name: 'Example'}).click();
  await page.getByRole('option', {name: 'Filtering'}).click();
  const table = card.getByRole('table', {name: /Online.*In-store/});
  await expect(table.getByRole('row', {name: 'Jun 1–7 148 98'})).toBeAttached();
  await card.getByRole('button', {name: 'Filters', exact: true}).click();
  await page.getByRole('combobox', {name: 'Region'}).click();
  await page.getByRole('option', {name: 'East'}).click();
  await page.keyboard.press('Escape');
  await expect(
    card.locator('div:text-is("East · Sample order counts")'),
  ).toBeVisible();
  await expect(
    card.getByRole('status').filter({hasText: 'East · Sample order counts'}),
  ).toHaveCount(1);
  await expect(table.getByRole('row', {name: 'Jun 1–7 106 68'})).toBeAttached();
});

test('series toggles show and hide bars without losing keyboard focus', async ({
  page,
}) => {
  await page.goto(`${guide}#explore-orders`);
  const card = page.locator('#explore-orders');
  await card.getByRole('combobox', {name: 'Example'}).click();
  await page.getByRole('option', {name: 'Legend toggle'}).click();
  const table = card.getByRole('table', {name: /Weekly orders/});
  const online = card.getByRole('button', {name: 'Online'});
  const marks = card
    .getByRole('img', {name: 'Weekly orders'})
    .locator('g[clip-path] path[fill]');
  await expect(online).toHaveAttribute('aria-pressed', 'true');
  await expect(marks).toHaveCount(6);
  await online.press('Space');
  await expect(online).toBeFocused();
  await expect(online).toHaveAttribute('aria-pressed', 'false');
  await expect(marks).toHaveCount(3);
  await expect(table.getByRole('row', {name: 'Jun 1–7 98'})).toBeAttached();
  await online.press('Space');
  await expect(online).toHaveAttribute('aria-pressed', 'true');
  await expect(marks).toHaveCount(6);
});
