// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^(packages/core/src/Table/Table\.tsx|apps/storybook/stories/TableScrollContainer\.stories)

/**
 * @file TableScrollContainer.a11y.browser.spec.ts
 * @input The Table "ScrollContainer" stories in a built Storybook, and the
 *   default Table story
 * @output Real-browser evidence for `component:Table` FR36, FR38 and FR39:
 *   every Table's header sticks to the nearest scroller: the page, below an
 *   AppShell's header, a ScrollableArea, an app's own scroller that resets
 *   the offset, and below an app's toolbar at the offset it sets; with
 *   `isScrollable` the rows scroll inside
 *   the parent's space, the header sticks to the Table's top, and the pinned
 *   header cell stays above the pinned body cells, resizable columns'
 *   headers stick too, the region still hands wheel scrolling on to the
 *   page at its ends, a composed Table's header and footer stick, and focus
 *   that lands under the stuck header or footer scrolls clear of it, also in
 *   a Table inside a dialog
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

/** Scrolls `scroller` (the page when null) so the table's middle rows pass. */
async function headerOffsetAfterScroll(
  page: Page,
  tableName: string,
  scrollerSelector: string | null,
) {
  const table = page.getByRole('table', {name: tableName});
  return table.evaluate(async (element, selector) => {
    const header = (element as HTMLTableElement).tHead!;
    const scroller =
      selector == null ? null : element.closest<HTMLElement>(selector);
    if (scroller == null) {
      window.scrollTo(0, element.getBoundingClientRect().top + scrollY + 400);
    } else {
      scroller.scrollTop = 400;
    }
    await new Promise(resolve =>
      requestAnimationFrame(() => requestAnimationFrame(resolve)),
    );
    const top = scroller == null ? 0 : scroller.getBoundingClientRect().top;
    const bar = document.querySelector('.astryx-app-shell-header');
    return {
      fromScrollerTop: Math.round(header.getBoundingClientRect().top - top),
      barBottom:
        bar == null ? null : Math.round(bar.getBoundingClientRect().bottom),
    };
  }, scrollerSelector);
}

test('on a scrolling page, the header sticks to the top of the page', async ({
  page,
}) => {
  await openStory(
    page,
    'core-tablescrollcontainer--sticky-on-page',
    'Services on the page',
  );
  const {fromScrollerTop} = await headerOffsetAfterScroll(
    page,
    'Services on the page',
    null,
  );
  expect(fromScrollerTop).toBe(0);
});

test('in an AppShell with height="auto", the header sticks below the app bar', async ({
  page,
}) => {
  await openStory(
    page,
    'core-tablescrollcontainer--sticky-in-app-shell',
    'Services in the shell',
  );
  const {fromScrollerTop, barBottom} = await headerOffsetAfterScroll(
    page,
    'Services in the shell',
    null,
  );
  expect(barBottom).toBeGreaterThan(0);
  expect(fromScrollerTop).toBe(barBottom);
});

test("in a ScrollableArea inside the shell, the header sticks to the area's top", async ({
  page,
}) => {
  await openStory(
    page,
    'core-tablescrollcontainer--sticky-in-scrollable-area',
    'Services in a scrollable area',
  );
  const {fromScrollerTop} = await headerOffsetAfterScroll(
    page,
    'Services in a scrollable area',
    '[data-scrollable-block="true"]:not(table *):not([role="group"][aria-label^="Services"])',
  );
  expect(fromScrollerTop).toBe(0);
});

test("in the app's own scroller with the offset reset, the header sticks to its top", async ({
  page,
}) => {
  await openStory(
    page,
    'core-tablescrollcontainer--sticky-in-own-scroller',
    "Services in the app's scroller",
  );
  const {fromScrollerTop} = await headerOffsetAfterScroll(
    page,
    "Services in the app's scroller",
    'div[style*="overflow"]',
  );
  expect(fromScrollerTop).toBe(0);
});

test("below an app's own sticky toolbar, the header sticks at the offset the app sets", async ({
  page,
}) => {
  await openStory(
    page,
    'core-tablescrollcontainer--sticky-below-toolbar',
    'Services below a toolbar',
  );
  const {fromScrollerTop} = await headerOffsetAfterScroll(
    page,
    'Services below a toolbar',
    null,
  );
  expect(fromScrollerTop).toBe(48);
});

test("below an app's toolbar under the AppShell header, the toolbar sticks under the header and the Table header under both", async ({
  page,
}) => {
  await openStory(
    page,
    'core-tablescrollcontainer--sticky-below-toolbar-in-app-shell',
    'Services below a toolbar in the shell',
  );
  const {fromScrollerTop, barBottom} = await headerOffsetAfterScroll(
    page,
    'Services below a toolbar in the shell',
    null,
  );
  expect(barBottom).toBeGreaterThan(0);
  expect(fromScrollerTop).toBe((barBottom ?? 0) + 48);
  const toolbarTop = await page
    .getByRole('button', {name: 'Add service'})
    .evaluate(button => {
      let el: HTMLElement | null = button.parentElement;
      while (el && getComputedStyle(el).position !== 'sticky') {
        el = el.parentElement;
      }
      return Math.round(el?.getBoundingClientRect().top ?? -1);
    });
  expect(toolbarTop).toBe(barBottom);
});

test('with isScrollable, the rows scroll inside the panel under a stuck header', async ({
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

test("with isScrollable, resizable columns' headers stick as well", async ({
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

test('a composed Table with isScrollable sticks its header and footer', async ({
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

test('with isScrollable, focus that lands under the stuck header scrolls clear of it', async ({
  page,
}) => {
  const name = 'Services in a panel';
  await openStory(page, 'core-tablescrollcontainer--in-panel', name);
  const target = page.getByRole('button', {name: 'Open Service 10'});
  // Put Service 10's row under the header's place at the top.
  await target.evaluate(element => {
    const offset = element.getBoundingClientRect().top;
    const region = element.closest('[role="group"]');
    if (region == null) {
      throw new Error('No Scroll region');
    }
    region.scrollTop += offset - region.getBoundingClientRect().top - 8;
  });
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

test('with isScrollable, focus that lands under the stuck footer scrolls clear of it', async ({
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

test('with isScrollable inside a dialog, focus under the stuck header still scrolls clear of it', async ({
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
