// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file TableNotScrollable.interaction.browser.spec.ts
 * @input The Table "ScrollContainer" Scrollable Area Both Unscrolled stories
 *   (wide and narrow columns) and Sticky Wide Unscrolled In Pane story in a
 *   built Storybook
 * @output Proof, in Chromium and WebKit, that a Table with
 *   `isScrollable={false}` inside a ScrollableArea that scrolls both ways is
 *   as wide as its columns (not a million pixels), fills the pane while its
 *   columns fit, that the pane reaches its last column, and that a page rule
 *   that scrolls every table's parent does not stop its sticky header
 * @position Engine-sensitive check of the Table's width as no scroll
 *   container; table width under a max-content box differs between engines.
 *   Run with `pnpm test:interaction TableNotScrollable`.
 */

import {expect, test, type Page} from '@astryxdesign/a11y-spec/playwright';
import {withStorybook} from '@astryxdesign/interaction-harness';

const storybook = withStorybook(test);

// A desktop window: the interaction projects default to a phone.
test.use({isMobile: false, hasTouch: false, deviceScaleFactor: 1});

async function open(page: Page, id: string) {
  await page.setViewportSize({width: 1024, height: 900});
  await page.goto(`${storybook()}/iframe.html?id=${id}&viewMode=story`);
}

test('a wide Table is as wide as its columns, and the pane reaches the last one', async ({
  page,
}) => {
  await open(
    page,
    'core-tablescrollcontainer--scrollable-area-both-unscrolled',
  );
  const pane = page.getByRole('group', {name: 'Wide services', exact: true});
  const table = page.getByRole('table', {
    name: 'Wide services in a scrollable area',
  });
  await expect(table).toBeVisible();
  const sizes = await table.evaluate(element => {
    const cells = [...element.querySelectorAll('thead th')];
    return {
      table: element.getBoundingClientRect().width,
      columns: cells.reduce(
        (sum, cell) => sum + cell.getBoundingClientRect().width,
        0,
      ),
    };
  });
  // Without a definite width the table used to grow to a million pixels.
  expect(sizes.table).toBeLessThan(2000);
  expect(Math.abs(sizes.table - sizes.columns)).toBeLessThanOrEqual(2);
  const lastInView = await pane.evaluate(element => {
    element.scrollLeft = element.scrollWidth;
    const last = [...element.querySelectorAll('thead th')].at(-1);
    if (last == null) {
      return false;
    }
    const cell = last.getBoundingClientRect();
    const box = element.getBoundingClientRect();
    return cell.right <= box.right + 1 && cell.left >= box.left - 1;
  });
  expect(lastInView).toBe(true);
});

test('a narrow Table fills the pane', async ({page}) => {
  await open(
    page,
    'core-tablescrollcontainer--scrollable-area-both-unscrolled-narrow',
  );
  const pane = page.getByRole('group', {name: 'Services', exact: true});
  const table = page.getByRole('table', {
    name: 'Services in a scrollable area',
  });
  await expect(table).toBeVisible();
  const [paneWidth, tableWidth] = await Promise.all([
    pane.evaluate(element => element.clientWidth),
    table.evaluate(element => element.getBoundingClientRect().width),
  ]);
  expect(Math.abs(paneWidth - tableWidth)).toBeLessThanOrEqual(1);
});

test('a page rule that scrolls every table parent does not unstick the header', async ({
  page,
}) => {
  await open(page, 'core-tablescrollcontainer--sticky-wide-unscrolled-in-pane');
  const table = page.getByRole('table', {
    name: 'Sticky wide services in a pane',
  });
  await expect(table).toBeVisible();
  await page.addStyleTag({content: ':has(> table) {overflow-x: auto}'});
  const offset = await table.evaluate(async element => {
    const pane = element.closest(
      '.astryx-table-scroll-wrapper',
    )!.parentElement!;
    pane.scrollTop = 300;
    await new Promise(resolve =>
      requestAnimationFrame(() => requestAnimationFrame(resolve)),
    );
    return {
      scrolled: pane.scrollTop,
      header:
        element.querySelector('thead')!.getBoundingClientRect().top -
        pane.getBoundingClientRect().top,
    };
  });
  expect(offset.scrolled).toBe(300);
  expect(Math.abs(offset.header)).toBeLessThanOrEqual(1);
});
