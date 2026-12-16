// Copyright (c) Meta Platforms, Inc. and affiliates.

import {expect, test} from '@playwright/test';

const guide = '/docs/visualization-layout-and-interactions';

test('zero and missing values are visible without interacting with the chart', async ({
  page,
}) => {
  await page.goto(`${guide}#zero-and-missing-orders`);
  const card = page.locator('#zero-and-missing-orders');
  await expect(
    card.getByText('Tuesday: 0 orders · Wednesday: no report', {exact: true}),
  ).toBeVisible();
  const table = card.getByRole('table', {name: /Daily orders/});
  await expect(
    table.getByRole('row', {name: 'Tue 0', exact: true}),
  ).toBeAttached();
  await expect(
    table.getByRole('row', {name: 'Wed No report', exact: true}),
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

test('Explore orders reveals the visible exact counts for the current filter on demand', async ({
  page,
}) => {
  await page.goto(`${guide}#explore-orders`);
  const card = page.locator('#explore-orders');
  await expect(
    card.getByText(/Use the dropdown in the card header/),
  ).toBeVisible();
  await card.getByRole('combobox', {name: 'Example'}).click();
  await page.getByRole('option', {name: 'Filtering'}).click();

  const disclose = card.getByRole('button', {name: 'View order counts'});
  const west = card.getByRole('table', {name: 'Order counts · West'});
  await expect(disclose).toHaveAttribute('aria-expanded', 'false');
  await expect(west).toBeHidden();
  await disclose.press('Enter');
  await expect(disclose).toHaveAttribute('aria-expanded', 'true');
  await expect(west.getByRole('row', {name: 'Jun 1–7 148 98'})).toBeVisible();

  await card.getByRole('button', {name: 'Filters', exact: true}).click();
  await page.getByRole('combobox', {name: 'Region'}).click();
  await page.getByRole('option', {name: 'East'}).click();
  await page.keyboard.press('Escape');
  const east = card.getByRole('table', {name: 'Order counts · East'});
  await expect(east.getByRole('row', {name: 'Jun 1–7 106 68'})).toBeVisible();
  await disclose.press('Space');
  await expect(disclose).toHaveAttribute('aria-expanded', 'false');
  await expect(east).toBeHidden();
});

test('legend toggle keeps the swatch and reflects the shown series in exact values', async ({
  page,
}) => {
  await page.goto(`${guide}#explore-orders`);
  const card = page.locator('#explore-orders');
  await card.getByRole('combobox', {name: 'Example'}).click();
  await page.getByRole('option', {name: 'Legend toggle'}).click();
  await card.getByRole('button', {name: 'View order counts'}).click();

  const table = card.getByRole('table', {name: 'Order counts · West'});
  const channels = card.getByRole('group', {name: 'Sales channels'});
  const online = channels.getByRole('button', {name: 'Online', exact: true});
  const inStore = channels.getByRole('button', {name: 'In-store', exact: true});
  const swatch = online.locator('div[aria-hidden="true"]');
  await expect(swatch).toBeVisible();
  const swatchColor = await swatch.evaluate(
    element => getComputedStyle(element).backgroundColor,
  );
  const marks = card
    .getByRole('img', {name: 'Weekly orders'})
    .locator('path[fill]');
  const countSwatchMatches = () =>
    marks.evaluateAll(
      (paths, color) =>
        paths.filter(path => getComputedStyle(path).fill === color).length,
      swatchColor,
    );
  await expect.poll(countSwatchMatches).toBe(3);
  await expect(online).toHaveAttribute('aria-pressed', 'true');

  await online.press('Space');
  await expect(online).toBeFocused();
  await expect(online).toHaveAttribute('aria-pressed', 'false');
  await expect(online).toBeEnabled();
  await expect(swatch).toHaveCSS('background-color', swatchColor);
  await expect.poll(countSwatchMatches).toBe(0);
  await expect(table.getByRole('columnheader', {name: 'Online'})).toBeHidden();
  await expect(table.getByRole('row', {name: 'Jun 1–7 98'})).toBeVisible();

  await online.press('Enter');
  await expect(online).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(countSwatchMatches).toBe(3);
  await inStore.click();
  await expect(inStore).toHaveAttribute('aria-pressed', 'false');
  await expect(table.getByRole('row', {name: 'Jun 1–7 148'})).toBeVisible();
});
