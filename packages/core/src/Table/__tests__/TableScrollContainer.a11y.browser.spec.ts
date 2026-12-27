// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^(packages/core/src/Table/Table\.tsx|apps/storybook/stories/TableScrollContainer\.stories)

/**
 * @file TableScrollContainer.a11y.browser.spec.ts
 * @input The Table "ScrollContainer" stories in a built Storybook, and the
 *   default Table story
 * @output Real-browser evidence for `component:Table` FR36, FR38 and FR39:
 *   a Table without `scrollContainer` keeps its header in flow; with
 *   `"page"` the header stays in flow while the columns scroll sideways;
 *   with `"table"` resizable columns' headers stick, a composed Table's
 *   header and footer stick, and focus under the stuck header scrolls clear
 *   of it in a Table inside a dialog; a ref outside the Table counts as none
 * @position Testing; the engine-sensitive sticky and focus cases are in
 *   TableScrollContainer.interaction.browser.spec.ts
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
    .getByRole('table')
    .first()
    .evaluate(
      table => getComputedStyle((table as HTMLTableElement).tHead!).position,
    );
  expect(position).toBe('static');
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

test('with "table", resizable columns\' headers stick as well', async ({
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
  });
  const tops = await page
    .getByRole('table', {name: 'Services in a panel'})
    .getByRole('columnheader')
    .evaluateAll(cells =>
      cells.map(cell => Math.round(cell.getBoundingClientRect().top)),
    );
  for (const top of tops) {
    expect(top).toBeCloseTo(Math.round(regionTop), 0);
  }
  // Block scrolling still chains to the page at the region's ends.
  expect(
    await region.evaluate(
      element => getComputedStyle(element).overscrollBehaviorY,
    ),
  ).toBe('auto');
});

test('a composed Table with "table" sticks its header and footer', async ({
  page,
}) => {
  await openStory(
    page,
    'core-tablescrollcontainer--composed-in-panel',
    'Composed services',
  );
  const region = page.getByRole('group', {name: 'Composed services'});
  const box = await region.boundingBox();
  if (box == null) {
    throw new Error('The region has no box');
  }
  await region.evaluate(element => {
    element.scrollTop = 200;
  });
  const table = page.getByRole('table', {name: 'Composed services'});
  const headerTop = await table
    .getByRole('columnheader')
    .first()
    .evaluate(cell => cell.getBoundingClientRect().top);
  expect(headerTop).toBeCloseTo(box.y, 0);
  const footerBottom = await table
    .getByRole('cell', {name: 'Total'})
    .evaluate(cell => cell.getBoundingClientRect().bottom);
  expect(Math.abs(footerBottom - (box.y + box.height))).toBeLessThanOrEqual(20);
});

test('with "table" inside a dialog, focus under the stuck header still scrolls clear of it', async ({
  page,
}) => {
  await page.setViewportSize({width: 1024, height: 700});
  await page.goto(
    `${storybook?.origin ?? ''}/iframe.html?id=core-tablescrollcontainer--in-dialog&viewMode=story`,
  );
  await page.getByRole('button', {name: 'Open services'}).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  const target = dialog.getByRole('button', {name: 'Open Service 10'});
  await target.evaluate(element => {
    const region = element.closest('[role="group"]');
    if (region == null) {
      throw new Error('No Scroll region');
    }
    region.scrollTop +=
      element.getBoundingClientRect().top -
      region.getBoundingClientRect().top -
      8;
  });
  await dialog.getByRole('button', {name: 'Open Service 11'}).focus();
  await page.keyboard.press('Shift+Tab');
  await expect(target).toBeFocused();
  const headerBottom = await dialog
    .getByRole('columnheader')
    .first()
    .evaluate(cell => cell.getBoundingClientRect().bottom);
  const focusedTop = await target.evaluate(
    element => element.getBoundingClientRect().top,
  );
  expect(focusedTop).toBeGreaterThanOrEqual(headerBottom - 1);
});

for (const name of ['Services in a wrapper', 'Services in a card']) {
  test(`a ref to a box that does not scroll leaves the header in flow: ${name}`, async ({
    page,
  }) => {
    const table = await openStory(
      page,
      'core-tablescrollcontainer--ref-to-box-that-does-not-scroll',
      name,
    );
    expect(
      await table.evaluate(element => {
        const head = (element as HTMLTableElement).tHead;
        return head == null ? null : getComputedStyle(head).position;
      }),
    ).toBe('static');
  });
}

test('a ref to a ScrollableArea the rows fit sticks the header where any sticky element in it sticks', async ({
  page,
}) => {
  const table = await openStory(
    page,
    'core-tablescrollcontainer--ref-to-box-that-does-not-scroll',
    'Services in a pane they fit',
  );
  const marker = page.getByTestId('sticky-in-fitting-pane');
  await table.evaluate(element => {
    window.scrollTo(
      0,
      window.scrollY + element.getBoundingClientRect().top + 40,
    );
  });
  const [markerTop, headerTop] = await Promise.all([
    marker.evaluate(element => element.getBoundingClientRect().top),
    table.evaluate(
      element =>
        (element as HTMLTableElement).tHead?.getBoundingClientRect().top ?? NaN,
    ),
  ]);
  expect(markerTop).toBeCloseTo(0, 0);
  expect(headerTop).toBeCloseTo(0, 0);
});

test('a ref to an element outside the Table leaves the header in flow', async ({
  page,
}) => {
  await openStory(
    page,
    'core-tablescrollcontainer--ref-outside-table',
    'Services beside a note',
  );
  const position = await page
    .getByRole('table', {name: 'Services beside a note'})
    .evaluate(
      table => getComputedStyle((table as HTMLTableElement).tHead!).position,
    );
  expect(position).toBe('static');
});
