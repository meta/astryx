// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^(packages/core/src/Table/|apps/storybook/stories/TableVirtualization\.stories)

/**
 * @file TableCustomCellWindowing.a11y.chromium.spec.ts
 * @input The built story of a row-windowed Table of 2,000 rows whose first
 *   column has a custom renderCell: every row fits rowHeight, the second row
 *   is taller, or row 1,901 is taller, in Chromium
 * @output Evidence that custom cells stay windowed while every row fits
 *   rowHeight, and that a taller row makes the Table render every row, at
 *   once when it is among the first rows and when it mounts far down
 * @position Real-engine proof for the mounted-row height check; jsdom has no
 *   layout
 */

import {expect, test, type Page} from '@astryxdesign/a11y-spec/playwright';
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

async function open(page: Page, tallRow: 'none' | 'first' | 'far') {
  await page.goto(
    `${storybook.origin}/iframe.html?id=core-table-virtualization--custom-cell-windowing&viewMode=story&args=tallRow:${tallRow}`,
  );
  await expect(page.getByRole('table')).toBeVisible();
}

async function mountedRows(page: Page) {
  return page
    .getByRole('table')
    .evaluate(
      table =>
        Array.from(table.querySelectorAll('tbody > tr')).filter(
          row => row.getAttribute('aria-hidden') !== 'true',
        ).length,
    );
}

test('custom cells that fit rowHeight stay windowed', async ({page}) => {
  await open(page, 'none');
  await expect.poll(async () => mountedRows(page)).toBeLessThan(40);
});

test('a taller row among the first rows makes the Table render every row', async ({
  page,
}) => {
  await open(page, 'first');
  await expect.poll(async () => mountedRows(page)).toBe(2000);
});

test('a taller row far down makes the Table render every row when it mounts', async ({
  page,
}) => {
  await open(page, 'far');
  await expect.poll(async () => mountedRows(page)).toBeLessThan(40);
  // Scroll the windowed region so that row 1,901 mounts.
  await page.getByRole('table').evaluate(table => {
    let region = table.parentElement;
    while (region != null && region.scrollHeight <= region.clientHeight + 1) {
      region = region.parentElement;
    }
    if (region != null) {
      region.scrollTop = 1898 * 56;
    }
  });
  await expect.poll(async () => mountedRows(page)).toBe(2000);
});
