// Copyright (c) Meta Platforms, Inc. and affiliates.

import {expect, test} from '@playwright/test';

const guide = '/docs/data-visualization-layout-and-interactions';

test('zero and missing values are visible without interacting with the chart', async ({
  page,
}) => {
  await page.goto(`${guide}#zero-and-missing-orders`);
  const card = page.locator('#zero-and-missing-orders');
  await expect(
    card.getByText(
      'The week of June 8 had zero orders, and the June 15 and June 29 reports are missing.',
      {
        exact: true,
      },
    ),
  ).toBeVisible();
  const table = card.getByRole('table', {name: /Weekly orders/});
  await expect(
    table.getByRole('row', {name: 'Jun 8 0', exact: true}),
  ).toBeAttached();
  await expect(
    table.getByRole('row', {name: 'Jun 15 No report', exact: true}),
  ).toBeAttached();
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
