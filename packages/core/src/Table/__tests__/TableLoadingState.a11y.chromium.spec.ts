// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^(packages/core/src/Table/|packages/core/src/Skeleton/|apps/storybook/stories/TableLoadingState\.stories)

/**
 * @file TableLoadingState.a11y.chromium.spec.ts
 * @input The built Table loading-state stories, in Chromium
 * @output Evidence that placeholder rows are hidden from the accessibility
 *   tree, that the table is busy, that a placeholder row is as tall as a row
 *   of text, that the line follows its column's alignment in both reading
 *   directions, and that a failed row is as tall as a row of text
 * @position Real-engine proof for the placeholder rows; jsdom has no layout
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

function storyUrl(id: string): string {
  return `${storybook.origin}/iframe.html?id=${id}&viewMode=story`;
}

test('placeholder rows are hidden, the table is busy, and each row is one text line tall', async ({
  page,
}) => {
  await page.goto(storyUrl('core-table-loading-state--reload-keeps-rows'));
  const loaded = page.getByRole('table');
  await expect(loaded.getByRole('row')).toHaveCount(5);
  const rowHeight = await loaded
    .locator('tbody > tr')
    .first()
    .evaluate(row => row.getBoundingClientRect().height);

  await page.goto(storyUrl('core-table-loading-state--loading-with-no-rows'));
  const table = page.getByRole('table');
  await expect(table).toHaveAttribute('aria-busy', 'true');
  // Only the header row is in the accessibility tree.
  await expect(table.getByRole('row')).toHaveCount(1);
  await expect(table.getByRole('columnheader')).toHaveCount(3);
  const placeholders = table.locator('tbody > tr[aria-hidden="true"]');
  await expect(placeholders).toHaveCount(5);
  const heights = await placeholders.evaluateAll(rows =>
    rows.map(row => row.getBoundingClientRect().height),
  );
  for (const height of heights) {
    expect(Math.abs(height - rowHeight)).toBeLessThanOrEqual(1);
  }
  // In an end-aligned column the placeholder line ends where text would end.
  const gap = await placeholders.first().evaluate(row => {
    const cell = row.lastElementChild as HTMLElement;
    const line = cell.firstElementChild as HTMLElement;
    const style = getComputedStyle(cell);
    const contentEnd =
      cell.getBoundingClientRect().right - parseFloat(style.paddingRight);
    return contentEnd - line.getBoundingClientRect().right;
  });
  expect(Math.abs(gap)).toBeLessThanOrEqual(1);
});

test('in right-to-left text the end-aligned placeholder line ends at the left', async ({
  page,
}) => {
  await page.goto(
    `${storyUrl('core-table-loading-state--loading-with-no-rows')}&globals=direction:rtl`,
  );
  const table = page.getByRole('table');
  await expect(table).toHaveAttribute('aria-busy', 'true');
  const row = table.locator('tbody > tr[aria-hidden="true"]').first();
  const {direction, gap, startGap} = await row.evaluate(element => {
    const end = element.lastElementChild as HTMLElement;
    const start = element.firstElementChild as HTMLElement;
    const endLine = end.firstElementChild as HTMLElement;
    const startLine = start.firstElementChild as HTMLElement;
    const endStyle = getComputedStyle(end);
    const startStyle = getComputedStyle(start);
    return {
      direction: endStyle.direction,
      // The end-aligned line ends where right-to-left text would end.
      gap:
        endLine.getBoundingClientRect().left -
        (end.getBoundingClientRect().left + parseFloat(endStyle.paddingLeft)),
      // A start-aligned line starts at the right.
      startGap:
        start.getBoundingClientRect().right -
        parseFloat(startStyle.paddingRight) -
        startLine.getBoundingClientRect().right,
    };
  });
  expect(direction).toBe('rtl');
  expect(Math.abs(gap)).toBeLessThanOrEqual(1);
  expect(Math.abs(startGap)).toBeLessThanOrEqual(1);
});

test('a failed grid row keeps the focus ring on its spanning cell', async ({
  page,
}) => {
  await page.goto(storyUrl('core-table-loading-state--failed-grid-row'));
  const grid = page.getByRole('grid', {name: 'Products'});
  const rows = grid.locator('tbody > tr');
  const failed = rows.nth(1);
  const cell = failed.getByRole('gridcell', {
    name: "This row couldn't be shown",
  });
  await expect(cell).toHaveAttribute('colspan', '2');
  await rows.first().focus();
  await page.keyboard.press('ArrowDown');
  await expect(failed).toBeFocused();
  await expect(cell).toHaveCSS('box-shadow', /inset.*inset.*inset.*inset/);
  await page.keyboard.press('ArrowDown');
  await expect(rows.nth(2)).toBeFocused();
  await expect(cell).toHaveCSS('box-shadow', 'none');
});

test('a failed row is as tall as a row of text', async ({page}) => {
  await page.goto(storyUrl('core-table-loading-state--failed-row'));
  const table = page.getByRole('table');
  await expect(table.getByText("This row couldn't be shown")).toBeVisible();
  const heights = await table
    .locator('tbody > tr')
    .evaluateAll(rows => rows.map(row => row.getBoundingClientRect().height));
  expect(heights.length).toBeGreaterThan(1);
  for (const height of heights) {
    expect(Math.abs(height - heights[0])).toBeLessThanOrEqual(0.5);
  }
});
