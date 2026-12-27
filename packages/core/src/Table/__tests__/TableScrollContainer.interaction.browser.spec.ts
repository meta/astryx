// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file TableScrollContainer.interaction.browser.spec.ts
 * @input The Table "ScrollContainer" stories in a built Storybook
 * @output Proof, in Chromium and WebKit, that the header and footer stick to
 *   the configured container: the window with `"page"`, the Table's own
 *   region with `"table"`, and the referenced element with a ref, also one
 *   that scrolls both ways and carries the pinned columns and their edge
 *   shadows; and that focus that lands under the stuck header or footer
 *   scrolls clear of it
 * @position Engine-sensitive half of `component:Table` FR38 and FR39 (sticky
 *   placement and focus scrolling differ between engines); the
 *   accessibility file beside it holds the rest. Run with
 *   `pnpm test:interaction TableScrollContainer`.
 */

import {expect, test, type Page} from '@astryxdesign/a11y-spec/playwright';
import {withStorybook} from '@astryxdesign/interaction-harness';

const storybook = withStorybook(test);

// A desktop window: the interaction projects default to a phone.
test.use({isMobile: false, hasTouch: false, deviceScaleFactor: 1});

async function openStory(page: Page, id: string, tableName: string) {
  await page.setViewportSize({width: 1024, height: 600});
  await page.goto(`${storybook()}/iframe.html?id=${id}&viewMode=story`);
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
  // The table is as wide as its columns (1,300 px), and the pane scrolls just
  // that far: not the unbounded width a percentage table takes inside
  // content sized to its content.
  const [tableWidth, paneScrollWidth] = await pane.evaluate(element => [
    element.querySelector('table')?.getBoundingClientRect().width ?? 0,
    element.scrollWidth,
  ]);
  expect(tableWidth).toBeGreaterThan(1250);
  expect(tableWidth).toBeLessThan(1350);
  expect(Math.abs(paneScrollWidth - tableWidth)).toBeLessThan(40);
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

test('with a ref that scrolls both ways, a columns capability renders every column and keeps truncated text', async ({
  page,
}) => {
  const table = await openStory(
    page,
    'core-tablescrollcontainer--in-scrollable-area-both-axes-windowed',
    'Services with windowed columns',
  );
  const pane = page.getByRole('group', {name: 'Services, windowed columns'});
  await pane.evaluate(element => {
    element.scrollLeft = element.scrollWidth;
  });
  await expect(table.getByRole('columnheader')).toHaveCount(24);
  // The columns capability still sets the default text: one truncated line,
  // with no native tooltip on the headers.
  expect(
    await table
      .getByRole('cell')
      .first()
      .evaluate(cell => getComputedStyle(cell).whiteSpace),
  ).toBe('nowrap');
  expect(
    await table
      .getByRole('columnheader')
      .first()
      .evaluate(header => header.hasAttribute('title')),
  ).toBe(false);
});

test('a ref to the page root is the page, also with a root that always shows its scrollbar', async ({
  page,
}) => {
  await openStory(
    page,
    'core-tablescrollcontainer--ref-to-page-root',
    'Services under the page root',
  );
  // `overflow-y: scroll` on the root makes its `overflow-x` compute to
  // `auto`; the Table still keeps its columns in its own region.
  expect(
    await page.evaluate(
      () => getComputedStyle(document.documentElement).overflowX,
    ),
  ).toBe('auto');
  const region = page.getByRole('group', {
    name: 'Services under the page root',
  });
  expect(
    await region.evaluate(element => getComputedStyle(element).overflowX),
  ).not.toBe('visible');
  const table = page.getByRole('table', {name: 'Services under the page root'});
  const tableTop = await table.evaluate(
    element => element.getBoundingClientRect().top + window.scrollY,
  );
  await page.evaluate(top => {
    window.scrollTo(0, top + 300);
  }, tableTop);
  await expect
    .poll(async () => headerTop(page, 'Services under the page root'))
    .toBeCloseTo(0, 0);
});
