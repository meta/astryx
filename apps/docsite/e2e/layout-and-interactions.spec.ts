// Copyright (c) Meta Platforms, Inc. and affiliates.

import {expect, test} from '@playwright/test';

const guide = '/docs/visualization-layout-and-interactions';

test('zero and missing values are visible without interacting with the chart', async ({
  page,
}) => {
  await page.goto(`${guide}#zero-and-missing-orders`);
  const card = page.locator('#zero-and-missing-orders');
  await expect(
    card
      .getByText(
        'Weeks of May 4–Aug 24 · Jun 8: 0 orders · Jun 15 and 29: no data',
        {exact: true},
      )
      .and(card.locator('span')),
  ).toBeVisible();
  await card.getByText('View counts', {exact: true}).click();
  const tables = card.getByRole('table', {name: /Weekly orders/});
  await expect(tables).toHaveCount(2);
  for (const table of await tables.all()) {
    for (const name of [
      'Jun 8 0',
      'Jun 15 No data',
      'Jun 22 61',
      'Jun 29 No data',
    ]) {
      await expect(table.getByRole('row', {name, exact: true})).toBeAttached();
    }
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

test('keeps interaction guidance without the two demo cards', async ({
  page,
}) => {
  await page.goto(`${guide}#interactions`);
  await expect(
    page.getByRole('heading', {name: 'Selection, filters, and drill-down'}),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', {name: 'Zoom and range selection'}),
  ).toBeVisible();
  await expect(page.locator('#inspect-orders-by-channel')).toBeVisible();
  await expect(page.locator('#explore-orders, #zoom-range')).toHaveCount(0);
});
