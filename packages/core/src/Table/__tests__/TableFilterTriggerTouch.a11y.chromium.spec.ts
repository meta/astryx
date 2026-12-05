// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file TableFilterTriggerTouch.a11y.chromium.spec.ts
 * @input The TableFiltering header-density stories under a coarse and a fine
 *   pointer
 * @output Checks the filter trigger's touch band: 44 px across and below, up
 *   to the row's top above, and toward the Sort control beside it, whose own
 *   box stays its own; and that a fine pointer keeps the header row heights
 * @position Chromium spec for the filtering plugin's header trigger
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
  await expect(page.getByRole('button', {name: 'Filter Name'})).toHaveCount(3);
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
          // (`spec:AST-094` FR42), so the band may lie past half the gap;
          // the Sort control's own box stays its own.
          return (
            at(box.left - half + 0.5) === trigger &&
            at(sortEnd - 0.5) === sort &&
            at(box.right + endReach) === trigger
          );
        }),
      );
    await expect.poll(stop).toEqual([true, true, true]);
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
