// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^(packages/core/src/Table/Table\.tsx|apps/storybook/stories/TableScrollContainer\.stories)

/**
 * @file TableScrollContainer.a11y.browser.spec.ts
 * @input The Table "ScrollContainer" stories in a built Storybook, and the
 *   default Table story
 * @output Real-browser evidence for `component:Table` FR36, FR38 and FR39:
 *   a Table without `scrollContainer` keeps its header in flow; with
 *   `"page"` the header sticks to the window while the columns fit and stays
 *   in flow while they scroll sideways; with `"table"` the rows scroll inside
 *   the parent's space, the header sticks to the Table's top, and the pinned
 *   header cell stays above the pinned body cells, resizable columns'
 *   headers stick too, the region still hands wheel scrolling on to the
 *   page at its ends, a composed Table's header and footer stick, and focus
 *   that lands under the stuck header or footer scrolls clear of it, also in
 *   a Table inside a dialog; with a ref, the header sticks to the referenced
 *   element, an element that scrolls both ways scrolls the columns with the
 *   pinned edges and their shadows, and a ref outside the Table counts as none
 * @position Testing; runs in Chromium and WebKit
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

for (const [id, name, scroller] of [
  ['core-tablescrollcontainer--page', 'Services', 'page'],
  ['core-tablescrollcontainer--in-panel', 'Services in a panel', 'table'],
] as const) {
  test(`with "${scroller}", focus that lands under the stuck header scrolls clear of it`, async ({
    page,
  }) => {
    await openStory(page, id, name);
    const target = page.getByRole('button', {name: 'Open Service 10'});
    // Put Service 10's row under the header's place at the top.
    await target.evaluate((element, onPage) => {
      const offset = element.getBoundingClientRect().top;
      if (onPage) {
        window.scrollBy(0, offset - 8);
        return;
      }
      const region = element.closest('[role="group"]');
      if (region == null) {
        throw new Error('No Scroll region');
      }
      region.scrollTop += offset - region.getBoundingClientRect().top - 8;
    }, scroller === 'page');
    await page.getByRole('button', {name: 'Open Service 11'}).focus();
    await page.keyboard.press('Shift+Tab');
    await expect(target).toBeFocused();
    const headerBottom = await page
      .getByRole('table', {name})
      .getByRole('columnheader')
      .first()
      .evaluate(cell => cell.getBoundingClientRect().bottom);
    const focusedTop = await target.evaluate(
      element => element.getBoundingClientRect().top,
    );
    expect(focusedTop).toBeGreaterThanOrEqual(headerBottom - 1);
  });
}

test('with "table", focus that lands under the stuck footer scrolls clear of it', async ({
  page,
}) => {
  await openStory(
    page,
    'core-tablescrollcontainer--composed-in-panel',
    'Composed services',
  );
  const target = page.getByRole('button', {name: 'Edit Service 12'});
  // Put Service 12's row under the footer's place at the bottom.
  await target.evaluate(element => {
    const region = element.closest('[role="group"]');
    if (region == null) {
      throw new Error('No Scroll region');
    }
    region.scrollTop +=
      element.getBoundingClientRect().bottom -
      region.getBoundingClientRect().bottom +
      8;
  });
  await page.getByRole('button', {name: 'Edit Service 11'}).focus();
  await page.keyboard.press('Tab');
  await expect(target).toBeFocused();
  const footerTop = await page
    .getByRole('table', {name: 'Composed services'})
    .evaluate(
      table => (table as HTMLTableElement).tFoot!.getBoundingClientRect().top,
    );
  const focusedBottom = await target.evaluate(
    element => element.getBoundingClientRect().bottom,
  );
  expect(focusedBottom).toBeLessThanOrEqual(footerTop + 1);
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

test('with a ref, the header sticks to the referenced element', async ({
  page,
}) => {
  await openStory(
    page,
    'core-tablescrollcontainer--in-scrollable-area',
    'Services in a pane',
  );
  const pane = page.getByRole('group', {name: 'Services pane'});
  const paneTop = await pane.evaluate(
    element => element.getBoundingClientRect().top,
  );
  await pane.evaluate(element => {
    element.scrollTop = 300;
  });
  expect(await headerTop(page, 'Services in a pane')).toBeCloseTo(paneTop, 0);
  // Focus under the stuck header scrolls clear of it in the element too.
  const target = page.getByRole('button', {name: 'Open Service 10'});
  await target.evaluate(element => {
    const scroller = element.closest('[aria-label="Services pane"]');
    if (scroller == null) {
      throw new Error('No pane');
    }
    scroller.scrollTop +=
      element.getBoundingClientRect().top -
      scroller.getBoundingClientRect().top -
      8;
  });
  await page.getByRole('button', {name: 'Open Service 11'}).focus();
  await page.keyboard.press('Shift+Tab');
  await expect(target).toBeFocused();
  const headerBottom = await page
    .getByRole('table', {name: 'Services in a pane'})
    .getByRole('columnheader')
    .first()
    .evaluate(cell => cell.getBoundingClientRect().bottom);
  expect(
    await target.evaluate(element => element.getBoundingClientRect().top),
  ).toBeGreaterThanOrEqual(headerBottom - 1);
});

test('with a ref that scrolls both ways, it scrolls the columns and pinned edges follow it', async ({
  page,
}) => {
  await openStory(
    page,
    'core-tablescrollcontainer--in-scrollable-area-both-axes',
    'Services in a two-way pane',
  );
  const pane = page.getByRole('group', {name: 'Services, every column'});
  const region = page.getByRole('group', {name: 'Services in a two-way pane'});
  // The Table's own region is no scroll container and no tab stop.
  expect(
    await region.evaluate(element => [
      getComputedStyle(element).overflowX,
      element.tabIndex,
    ]),
  ).toEqual(['visible', -1]);
  const paneBox = await pane.boundingBox();
  if (paneBox == null) {
    throw new Error('The pane has no box');
  }
  await pane.evaluate(element => {
    element.scrollTop = 300;
    element.scrollLeft = 200;
  });
  await page.waitForTimeout(100);
  expect(await headerTop(page, 'Services in a two-way pane')).toBeCloseTo(
    paneBox.y,
    0,
  );
  const pinned = page.getByRole('columnheader', {name: 'Service'});
  expect(
    await pinned.evaluate(cell => cell.getBoundingClientRect().left),
  ).toBeCloseTo(paneBox.x, 0);
  // The pinned edge's shadow shows while the columns are scrolled.
  expect(
    await region.evaluate(element =>
      element.style.getPropertyValue('--table-sticky-shadow-start'),
    ),
  ).toBe('1');
  await pane.evaluate(element => {
    element.scrollLeft = 0;
  });
  await page.waitForTimeout(100);
  expect(
    await region.evaluate(element =>
      element.style.getPropertyValue('--table-sticky-shadow-start'),
    ),
  ).toBe('0');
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
