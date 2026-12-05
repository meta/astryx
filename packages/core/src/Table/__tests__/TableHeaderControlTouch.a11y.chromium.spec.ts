// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file TableHeaderControlTouch.a11y.chromium.spec.ts
 * @input The TableFiltering header-density stories under a coarse and a fine
 *   pointer
 * @output Checks the touch bands of the filter trigger and the Sort control:
 *   44 px across and below, up to the row's top above, toward a neighboring
 *   control, whose own box stays its own, and past the cell's end; that a
 *   tap in the next column's cell, past the band, sorts the next column;
 *   and that a fine pointer keeps the header row heights
 * @position Chromium spec for the header controls of the filtering and
 *   sortable plugins
 */

import {
  expect,
  test,
  type Browser,
  type Page,
} from '@astryxdesign/a11y-spec/playwright';
import {
  DEFAULT_STORYBOOK_DIR,
  serveStorybook,
  type StaticServer,
} from '@astryxdesign/a11y-spec/storybook';

let server: StaticServer;

test.beforeAll(async () => {
  server = await serveStorybook(
    process.env.ASTRYX_STORYBOOK_DIR ?? DEFAULT_STORYBOOK_DIR,
  );
});

test.afterAll(async () => {
  await server?.close();
});

async function openStory(
  browser: Browser,
  story: string,
  pointer: 'coarse' | 'fine',
): Promise<{page: Page; close: () => Promise<void>}> {
  const context = await browser.newContext({hasTouch: pointer === 'coarse'});
  const page = await context.newPage();
  await page.setViewportSize({width: 390, height: 844});
  if (pointer === 'coarse') {
    // Playwright has no pointer media option; Chromium takes it over CDP.
    const cdp = await context.newCDPSession(page);
    await cdp.send('Emulation.setEmulatedMedia', {
      features: [
        {name: 'hover', value: 'none'},
        {name: 'any-hover', value: 'none'},
        {name: 'pointer', value: 'coarse'},
        {name: 'any-pointer', value: 'coarse'},
      ],
    });
  }
  await page.goto(`${server.origin}/iframe.html?id=${story}&viewMode=story`);
  await expect(page.locator('#storybook-root thead').first()).toBeVisible();
  return {page, close: async () => context.close()};
}

test('the filter trigger takes taps 44 px across and below, up to the row top above', async ({
  browser,
}) => {
  const {page, close} = await openStory(
    browser,
    'core-tablefiltering--filter-header-densities',
    'coarse',
  );
  try {
    const reach = async () =>
      page.evaluate(() =>
        Array.from(
          document.querySelectorAll<HTMLElement>(
            '#storybook-root button[aria-label="Filter Name"]',
          ),
        ).map(trigger => {
          const box = trigger.getBoundingClientRect();
          const x = box.left + box.width / 2;
          const y = box.top + box.height / 2;
          const takes = (dx: number, dy: number) =>
            document.elementFromPoint(x + dx, y + dy)?.closest('button') ===
            trigger;
          const rowTop = trigger.closest('tr')?.getBoundingClientRect().top;
          return {
            start: takes(-21, 0),
            end: takes(21, 0),
            below: takes(0, 21),
            // Above, the band stops at the top of the table's scroll region.
            rowTop: rowTop != null && takes(0, Math.max(rowTop - y + 1, -21)),
          };
        }),
      );
    const all = {start: true, end: true, below: true, rowTop: true};
    // The hit area settles in a frame after layout.
    await expect.poll(reach).toEqual([all, all, all]);
  } finally {
    await close();
  }
});

test('the touch band reaches toward the Sort control beside the trigger, which keeps its own box, and over the next column', async ({
  browser,
}) => {
  const {page, close} = await openStory(
    browser,
    'core-tablefiltering--header-densities',
    'coarse',
  );
  try {
    const stop = async () =>
      page.evaluate(() =>
        Array.from(
          document.querySelectorAll<HTMLElement>(
            '#storybook-root button[aria-label="Filter Name"]',
          ),
        ).map(trigger => {
          const sort = Array.from(
            trigger.closest('th')?.querySelectorAll('button') ?? [],
          ).find(button => button !== trigger);
          if (sort == null) {
            return 'no Sort control';
          }
          const box = trigger.getBoundingClientRect();
          const y = box.top + box.height / 2;
          const sortEnd = sort.getBoundingClientRect().right;
          const half = (box.left - sortEnd) / 2;
          const at = (x: number) =>
            document.elementFromPoint(x, y)?.closest('button');
          // After the trigger, the band reaches past the cell's end, over a
          // sortable next column's cell, up to half the gap to its control.
          const next = trigger
            .closest('th')
            ?.nextElementSibling?.querySelector('button');
          const endGap =
            next == null ? 24 : next.getBoundingClientRect().left - box.right;
          const endReach = Math.min(11.5, endGap / 2 - 0.5);
          // A tap in the gap goes to the nearer control at the click
          // (`spec:AST-094` FR42), so the band may lie past half the gap,
          // and over the Sort control's box. A tap there is checked below.
          return (
            at(box.left - half + 0.5) === trigger &&
            at(box.right + endReach) === trigger
          );
        }),
      );
    await expect.poll(stop).toEqual([true, true, true]);
    // A tap on the Sort control's own box sorts, also where the trigger's
    // band lies over it: the nearer box takes the click. A sort reorders the
    // rows, so each point is read just before its tap.
    const headers = page.locator(
      '#storybook-root th:has(button[aria-label="Filter Name"])',
    );
    const count = await headers.count();
    for (let index = 0; index < count; index += 1) {
      const point = await headers.nth(index).evaluate(cell => {
        const trigger = cell.querySelector('button[aria-label="Filter Name"]');
        const sort = Array.from(cell.querySelectorAll('button')).find(
          button => button !== trigger,
        );
        const box = sort?.getBoundingClientRect();
        return box == null
          ? null
          : {x: box.right - 0.5, y: box.top + box.height / 2};
      });
      expect(point).not.toBeNull();
      if (point == null) {
        continue;
      }
      const before = await headers.nth(index).getAttribute('aria-sort');
      await page.touchscreen.tap(point.x, point.y);
      await expect
        .poll(async () => headers.nth(index).getAttribute('aria-sort'))
        .not.toBe(before);
    }
  } finally {
    await close();
  }
});

test('the Sort control takes taps 44 px below, and past the end of its cell, in a header with no filter', async ({
  browser,
}) => {
  const {page, close} = await openStory(
    browser,
    'core-tablesortable--single-sort',
    'coarse',
  );
  try {
    const below = async () =>
      page.evaluate(() => {
        const sort = document.querySelector<HTMLElement>(
          '#storybook-root thead th button',
        );
        if (sort == null) {
          return 'no Sort control';
        }
        const box = sort.getBoundingClientRect();
        const at = (x: number, y: number) =>
          document.elementFromPoint(x, y)?.closest('button');
        // After the button, the band reaches over the next column's cell, up
        // to half the gap to that column's Sort control.
        const next = sort
          .closest('th')
          ?.nextElementSibling?.querySelector('button');
        const endGap =
          next == null ? 24 : next.getBoundingClientRect().left - box.right;
        const middle = box.top + box.height / 2;
        return (
          at(box.left + box.width / 2, middle + 21) === sort &&
          at(box.right + Math.min(11.5, endGap / 2 - 0.5), middle) === sort
        );
      });
    await expect.poll(below).toBe(true);
  } finally {
    await close();
  }
});

test('a tap in the next column’s cell, past the Sort control’s band, sorts the next column', async ({
  browser,
}) => {
  const {page, close} = await openStory(
    browser,
    'core-tablesortable--single-sort',
    'coarse',
  );
  try {
    const headers = page.locator('#storybook-root thead th');
    // The first Sort control's band reaches at most 12 px past its box. Past
    // that, a tap in the next column's cell is that cell's, so it sorts the
    // next column.
    const point = await page.evaluate(() => {
      const cells = Array.from(
        document.querySelectorAll('#storybook-root thead th'),
      );
      const first = cells[0]?.querySelector('button')?.getBoundingClientRect();
      const next = cells[1]?.getBoundingClientRect();
      if (first == null || next == null) {
        return null;
      }
      return {
        x: Math.max(next.left + 8, first.right + 13),
        y: first.top + first.height / 2,
      };
    });
    expect(point).not.toBeNull();
    if (point == null) {
      return;
    }
    await page.touchscreen.tap(point.x, point.y);
    await expect(headers.nth(1)).toHaveAttribute('aria-sort', 'ascending');
  } finally {
    await close();
  }
});

test('a fine pointer keeps the header row heights', async ({browser}) => {
  const {page, close} = await openStory(
    browser,
    'core-tablefiltering--filter-header-densities',
    'fine',
  );
  try {
    const heights = await page.evaluate(() =>
      Array.from(
        document.querySelectorAll<HTMLElement>('#storybook-root thead tr'),
      ).map(row => Math.round(row.getBoundingClientRect().height * 10) / 10),
    );
    expect(heights).toEqual([28.5, 36.5, 44.5]);
  } finally {
    await close();
  }
});
