// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^(packages/core/src/Table/Table\.tsx|apps/storybook/stories/TableScrollContainer\.stories)

/**
 * @file TableScrollContainer.a11y.chromium.spec.ts
 * @input The Table "ScrollContainer" stories in a built Storybook, and the
 *   default Table story
 * @output Real-browser evidence for `component:Table` FR36, FR38 and FR39:
 *   a Table without `scrollContainer` keeps its header in flow; with
 *   `"page"` the header sticks to the window while the columns fit and stays
 *   in flow while they scroll sideways; with `"table"` the rows scroll inside
 *   the parent's space, the header sticks to the Table's top, and the pinned
 *   header cell stays above the pinned body cells
 * @position Testing; the unit cases are Table/Table.scrollContainer.test.tsx
 */

import {expect, test, type Page} from '@astryxdesign/a11y-spec/playwright';
import {
  DEFAULT_STORYBOOK_DIR,
  serveStorybook,
  type StaticServer,
} from '@astryxdesign/a11y-spec/storybook';

let storybook: StaticServer | undefined;
test.beforeAll(async () => {
  storybook = await serveStorybook(
    process.env.ASTRYX_STORYBOOK_DIR ?? DEFAULT_STORYBOOK_DIR,
  );
});
test.afterAll(async () => {
  await storybook?.close();
});

async function openStory(page: Page, id: string, tableName: string) {
  await page.setViewportSize({width: 1024, height: 600});
  await page.goto(
    `${storybook?.origin ?? ''}/iframe.html?id=${id}&viewMode=story`,
  );
  const table = page.getByRole('table', {name: tableName});
  await expect(table).toBeVisible();
  return table;
}

async function headerTop(page: Page, tableName: string) {
  return page
    .getByRole('table', {name: tableName})
    .getByRole('columnheader')
    .first()
    .evaluate(cell => cell.getBoundingClientRect().top);
}

test('a Table without scrollContainer keeps its header in flow', async ({
  page,
}) => {
  await page.setViewportSize({width: 1024, height: 600});
  await page.goto(
    `${storybook?.origin ?? ''}/iframe.html?id=core-table--default&viewMode=story`,
  );
  await expect(page.getByRole('table').first()).toBeVisible();
  const position = await page
    .getByRole('columnheader')
    .first()
    .evaluate(cell => getComputedStyle(cell).position);
  expect(position).toBe('static');
});

test('with "page", the header sticks to the window while the columns fit', async ({
  page,
}) => {
  const table = await openStory(
    page,
    'core-tablescrollcontainer--page',
    'Services',
  );
  const tableTop = await table.evaluate(
    element => element.getBoundingClientRect().top + window.scrollY,
  );
  await page.evaluate(top => window.scrollTo(0, top + 300), tableTop);
  expect(await headerTop(page, 'Services')).toBeCloseTo(0, 0);
  // Past the last row, the header leaves with the Table.
  const tableBottom = await table.evaluate(
    element => element.getBoundingClientRect().bottom + window.scrollY,
  );
  await page.evaluate(bottom => window.scrollTo(0, bottom + 50), tableBottom);
  expect(await headerTop(page, 'Services')).toBeLessThan(0);
});

test('with "page", the header stays in flow while the columns scroll sideways', async ({
  page,
}) => {
  const table = await openStory(
    page,
    'core-tablescrollcontainer--page-wide-columns',
    'Services, every column',
  );
  const tableTop = await table.evaluate(
    element => element.getBoundingClientRect().top + window.scrollY,
  );
  await page.evaluate(top => window.scrollTo(0, top + 300), tableTop);
  expect(await headerTop(page, 'Services, every column')).toBeLessThan(-200);
});

test('with "table", the rows scroll inside the panel under a stuck header', async ({
  page,
}) => {
  await openStory(
    page,
    'core-tablescrollcontainer--in-panel',
    'Services in a panel',
  );
  const region = page.getByRole('group', {name: 'Services in a panel'});
  const regionTop = await region.evaluate(
    element => element.getBoundingClientRect().top,
  );
  await region.evaluate(element => {
    element.scrollTop = 400;
    element.scrollLeft = 300;
  });
  expect(await headerTop(page, 'Services in a panel')).toBeCloseTo(
    regionTop,
    0,
  );
  // The panel's heading and its footer line stay in view.
  await expect(page.getByText('40 services')).toBeInViewport();
  // The pinned header cell stays above the pinned body cells under it.
  const pinnedHeader = page.getByRole('columnheader', {name: 'Service'});
  const box = await pinnedHeader.boundingBox();
  if (box == null) {
    throw new Error('The pinned header cell has no box');
  }
  const hit = await page.evaluate(
    ([x, y]) =>
      document.elementFromPoint(x, y)?.closest('th, td')?.tagName ?? null,
    [box.x + 8, box.y + box.height / 2],
  );
  expect(hit).toBe('TH');
});
