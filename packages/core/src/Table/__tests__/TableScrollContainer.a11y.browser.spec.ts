// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^(packages/core/src/Table/Table\.tsx|apps/storybook/stories/TableScrollContainer\.stories)

/**
 * @file TableScrollContainer.a11y.browser.spec.ts
 * @input The Table "ScrollContainer" stories in a built Storybook, and the
 *   default Table story
 * @output Real-browser evidence for `component:Table` FR36, FR38 and FR39:
 *   without `sticky` the header stays in flow; with it, a
 *   Table its Stack squeezes scrolls its rows inside
 *   the parent's space, the header sticks to the Table's top, and the pinned
 *   header cell stays above the pinned body cells, resizable columns'
 *   headers stick too, the region still hands wheel scrolling on to the
 *   page at its ends, a composed Table's header and footer stick, and focus
 *   that lands under the stuck header or footer scrolls clear of it, also in
 *   a Table inside a dialog. Column header groups stick as one block with the
 *   column headers
 * @position Testing; runs in Chromium and WebKit
 */

import {
  expect,
  test,
  type Locator,
  type Page,
} from '@astryxdesign/a11y-spec/playwright';
import {
  DEFAULT_STORYBOOK_DIR,
  serveStorybook,
  type StaticServer,
} from '@astryxdesign/a11y-spec/storybook';
// @ts-expect-error -- pngjs ships no declarations; runtime support is pinned.
import {PNG} from 'pngjs';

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

test('without sticky, the header stays in flow', async ({page}) => {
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

test('in a Stack that squeezes it, the rows scroll inside the Table under a stuck header', async ({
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

test("in a squeezed Table, resizable columns' headers stick as well", async ({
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

test('a squeezed composed Table sticks its header and footer', async ({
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

test('focus that lands under the stuck header scrolls clear of it', async ({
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

test('focus that lands under the stuck footer scrolls clear of it', async ({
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

test('inside a dialog, focus under the stuck header still scrolls clear of it', async ({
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

test('focus walking up the rows lands clear of a stuck header and its offset', async ({
  page,
}) => {
  const table = await openStory(
    page,
    'core-tablescrollcontainer--sticky-under-app-toolbar',
    'Sticky services under a toolbar',
  );
  await page.evaluate(() =>
    window.scrollTo(0, document.documentElement.scrollHeight),
  );
  const buttons = table.getByRole('button');
  await buttons.nth((await buttons.count()) - 1).focus();
  for (let step = 0; step < 15; step++) {
    await page.keyboard.press('Shift+Tab');
    const {top, headerBottom} = await page.evaluate(() => {
      const focused = document.activeElement as HTMLElement;
      const header = focused.closest('table')?.tHead;
      return {
        top: focused.getBoundingClientRect().top,
        headerBottom: header?.getBoundingClientRect().bottom ?? 0,
      };
    });
    expect(top).toBeGreaterThanOrEqual(headerBottom - 1);
  }
});

for (const [story, name] of [
  ['sticky-in-muted-card', 'Sticky services in a muted card'],
  ['sticky-in-card-wrapped', 'Sticky services wrapped in a card'],
  ['sticky-virtualized-in-card', 'Sticky windowed services in a card'],
  ['sticky-squeezed-in-card', 'Sticky squeezed services in a card'],
] as const) {
  test(`in a Card with a set height (${story}), the stuck header sits at its scroller's edge`, async ({
    page,
  }) => {
    const table = await openStory(
      page,
      `core-tablescrollcontainer--${story}`,
      name,
    );
    const offset = await table.evaluate(async element => {
      let scroller = element.parentElement;
      while (
        scroller != null &&
        !(
          /(auto|scroll)/.test(getComputedStyle(scroller).overflowY) &&
          scroller.scrollHeight > scroller.clientHeight
        )
      ) {
        scroller = scroller.parentElement;
      }
      if (scroller == null) {
        return null;
      }
      scroller.scrollTop = 300;
      await new Promise(resolve =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      );
      const edge = scroller.getBoundingClientRect().top + scroller.clientTop;
      return Math.round(
        (element as HTMLTableElement).tHead!.getBoundingClientRect().top - edge,
      );
    });
    expect(offset).not.toBeNull();
    expect(Math.abs(offset ?? 99)).toBeLessThanOrEqual(1);
  });
}

test('a wide Table without the plugin in a Stack with a set height reaches its last row by wheel and keyboard', async ({
  page,
}) => {
  const table = await openStory(
    page,
    'core-tablescrollcontainer--stack-wide',
    'Wide services in a Stack',
  );
  const region = page.locator('[data-container-corner]').filter({has: table});
  const box = await region.boundingBox();
  // The Stack shrinks the Table as before: the region keeps that size.
  expect(Math.round(box?.height ?? 0)).toBe(336);
  const lastRow = table.getByRole('row').last();
  await region.hover();
  await page.mouse.wheel(0, 5000);
  await expect(lastRow).toBeInViewport();
  await region.evaluate(element => {
    element.scrollTop = 0;
  });
  await region.focus();
  await page.keyboard.press('End');
  await expect(lastRow).toBeInViewport();
});

test('a themed header colors every header cell, the pinned one included, and stays solid', async ({
  page,
}) => {
  const table = await openStory(
    page,
    'core-tablescrollcontainer--sticky-themed-header-with-pinned-column',
    'Sticky services with a themed header',
  );
  const colors = await table.evaluate(element => {
    const head = (element as HTMLTableElement).tHead!;
    const cells = Array.from(head.querySelectorAll('th'));
    return {
      head: getComputedStyle(head).backgroundColor,
      cells: cells.map(cell => getComputedStyle(cell).backgroundColor),
      filter: getComputedStyle(head).backdropFilter,
    };
  });
  expect(colors.head).not.toBe('rgba(0, 0, 0, 0)');
  expect(new Set(colors.cells)).toEqual(new Set([colors.head]));
  expect(colors.filter).toBe('none');
});

for (const deviceScaleFactor of [1, 2]) {
  test(`a themed stuck header paints nothing below its bottom edge (DPR ${deviceScaleFactor})`, async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: {width: 1024, height: 600},
      deviceScaleFactor,
    });
    const page = await context.newPage();
    await page.goto(
      `${storybook?.origin ?? ''}/iframe.html?id=core-tablescrollcontainer--sticky-themed-header-with-pinned-column&viewMode=story`,
    );
    const table = page.getByRole('table', {
      name: 'Sticky services with a themed header',
    });
    await expect(table).toBeVisible();
    // Row text, and then a row divider, sit right under the header edge,
    // where a stray layer shows.
    for (const step of ['text', 'divider'] as const) {
      const strip = await table.evaluate(async (element, where) => {
        const head = (element as HTMLTableElement).tHead!;
        let scroller = element.parentElement;
        while (
          scroller != null &&
          !(
            /(auto|scroll)/.test(getComputedStyle(scroller).overflowY) &&
            scroller.scrollHeight > scroller.clientHeight
          )
        ) {
          scroller = scroller.parentElement;
        }
        const rows = (element as HTMLTableElement).tBodies[0].rows;
        const rowHeight = rows[0].getBoundingClientRect().height;
        if (scroller != null) {
          scroller.scrollTop =
            where === 'text'
              ? rowHeight * 3 + rowHeight / 3
              : rowHeight * 3 - 1;
        }
        await new Promise(resolve =>
          requestAnimationFrame(() => requestAnimationFrame(resolve)),
        );
        const box = head.getBoundingClientRect();
        return {
          x: Math.ceil(box.left),
          y: box.bottom,
          width: Math.min(Math.floor(box.width), window.innerWidth - 40),
          pinnedWidth: head.rows[0].cells[0].getBoundingClientRect().width,
        };
      }, step);
      // A band from inside the header to below its edge, with and without
      // the header. In every column the last device row the header paints is
      // the same, so a pinned cell paints no further than the others, and it
      // is the divider, not the header's surface.
      const clip = {
        x: strip.x,
        y: Math.floor(strip.y) - 4,
        width: strip.width,
        height: 10,
      };
      const withHeader = PNG.sync.read(await page.screenshot({clip}));
      const hide = await page.addStyleTag({
        content: 'thead{visibility:hidden!important}',
      });
      const withoutHeader = PNG.sync.read(await page.screenshot({clip}));
      await hide.evaluate(style => (style as Element).remove());
      const pixel = (image: typeof withHeader, x: number, y: number) => {
        const index = (y * image.width + x) * 4;
        return Array.from(image.data.slice(index, index + 3)).join(',');
      };
      const lastPainted = (x: number) => {
        for (let y = withHeader.height - 1; y >= 0; y--) {
          if (pixel(withHeader, x, y) !== pixel(withoutHeader, x, y)) {
            return y;
          }
        }
        return -1;
      };
      const pinnedX = Math.floor((strip.pinnedWidth / 2) * deviceScaleFactor);
      const plainX = Math.floor((strip.pinnedWidth + 60) * deviceScaleFactor);
      const edge = lastPainted(plainX);
      expect(lastPainted(pinnedX), step).toBe(edge);
      expect(pixel(withHeader, plainX, edge), step).not.toBe(
        pixel(withHeader, plainX, 0),
      );
    }
    await context.close();
  });
}

test('a wide Table with isScrollable={false} in a scrolling pane keeps its header stuck', async ({
  page,
}) => {
  const table = await openStory(
    page,
    'core-tablescrollcontainer--sticky-wide-unscrolled-in-pane',
    'Sticky wide services in a pane',
  );
  const offset = await table.evaluate(async element => {
    const pane = element.closest<HTMLElement>('div[style*="overflow"]')!;
    pane.scrollTop = 300;
    pane.scrollLeft = 200;
    await new Promise(resolve =>
      requestAnimationFrame(() => requestAnimationFrame(resolve)),
    );
    return Math.round(
      (element as HTMLTableElement).tHead!.getBoundingClientRect().top -
        pane.getBoundingClientRect().top,
    );
  });
  expect(offset).toBe(0);
});

test('in grid mode, Page Down moves by the rows the stuck header leaves visible', async ({
  page,
}) => {
  await page.setViewportSize({width: 1024, height: 600});
  await page.goto(
    `${storybook?.origin ?? ''}/iframe.html?id=core-tablescrollcontainer--sticky-grid-in-stack&viewMode=story`,
  );
  const grid = page.getByRole('grid', {name: 'Sticky services in a grid'});
  await expect(grid).toBeVisible();
  const rows = grid.locator('tbody > tr');
  await rows.first().focus();
  // The rows that fit in the region below the stuck header, and the larger
  // count a page size that ignored the header would give.
  const {withHeader, withoutHeader} = await grid.evaluate(element => {
    const region = element.closest('[data-container-corner]')!;
    const visible = region.getBoundingClientRect().height;
    const header = (element as HTMLTableElement).tHead!.getBoundingClientRect()
      .height;
    const heights = Array.from(
      (element as HTMLTableElement).tBodies[0].rows,
    ).map(row => row.getBoundingClientRect().height);
    const fit = (space: number) => {
      let used = 0;
      let count = 0;
      for (const height of heights.slice(1)) {
        if (count > 0 && used + height > space) {
          break;
        }
        used += height;
        count++;
      }
      return count;
    };
    return {withHeader: fit(visible - header), withoutHeader: fit(visible)};
  });
  expect(withHeader).toBeLessThan(withoutHeader);
  await page.keyboard.press('PageDown');
  const index = await rows.evaluateAll(all =>
    all.findIndex(row => row.contains(document.activeElement)),
  );
  expect(index).toBe(withHeader);
});

test('with the plugin, a narrow Table sticks to the page in every engine and a wide one in Chromium only', async ({
  page,
  browserName,
}) => {
  const offsetAfterScroll = async (story: string, name: string) => {
    const table = await openStory(page, story, name);
    return table.evaluate(async element => {
      window.scrollTo(0, element.getBoundingClientRect().top + scrollY + 400);
      await new Promise(resolve =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      );
      return Math.round(
        (element as HTMLTableElement).tHead!.getBoundingClientRect().top,
      );
    });
  };
  expect(
    await offsetAfterScroll(
      'core-tablescrollcontainer--sticky-on-page',
      'Sticky services on the page',
    ),
  ).toBe(0);
  const wide = await offsetAfterScroll(
    'core-tablescrollcontainer--sticky-wide-on-page',
    'Sticky wide services on the page',
  );
  if (browserName === 'chromium') {
    expect(wide).toBe(0);
  } else {
    // WebKit and Firefox compute `overflow: auto clip` as `auto hidden`, so the
    // header stays in flow while the columns scroll.
    expect(wide).toBeLessThan(0);
  }
});

for (const deviceScaleFactor of [1, 2]) {
  test(`no row shows between two stuck header rows (DPR ${deviceScaleFactor})`, async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: {width: 1024, height: 800},
      deviceScaleFactor,
    });
    const page = await context.newPage();
    await page.goto(
      `${storybook?.origin ?? ''}/iframe.html?id=core-tablescrollcontainer--sticky-two-header-rows&viewMode=story`,
    );
    for (const name of [
      'Sticky two header rows',
      'Sticky two themed header rows',
    ]) {
      const table = page.getByRole('table', {name});
      await expect(table).toBeVisible();
      // No stuck header cell has a bottom border for the rows to show through.
      const borders = await table.evaluate(element =>
        Array.from((element as HTMLTableElement).tHead!.rows).map(
          row => getComputedStyle(row.cells[0]).borderBottomWidth,
        ),
      );
      expect(borders).toEqual(['0px', '0px']);
      for (const offset of [131, 163, 201]) {
        const box = await table.evaluate(async (element, scrollTop) => {
          let scroller = element.parentElement;
          while (
            scroller != null &&
            !(
              /(auto|scroll)/.test(getComputedStyle(scroller).overflowY) &&
              scroller.scrollHeight > scroller.clientHeight
            )
          ) {
            scroller = scroller.parentElement;
          }
          scroller!.scrollTop = scrollTop;
          await new Promise(resolve =>
            requestAnimationFrame(() => requestAnimationFrame(resolve)),
          );
          const head = (element as HTMLTableElement).tHead!;
          const rect = head.getBoundingClientRect();
          return {
            x: Math.ceil(rect.left),
            y: Math.ceil(rect.top),
            width: Math.floor(rect.width),
            height: Math.floor(rect.height) - 1,
          };
        }, offset);
        const shown = await page.screenshot({clip: box});
        await page.addStyleTag({
          content: 'tbody{visibility:hidden!important}',
        });
        const hidden = await page.screenshot({clip: box});
        await page.evaluate(() => {
          document.querySelectorAll('style').forEach(style => {
            if (style.textContent?.includes('tbody{visibility')) {
              style.remove();
            }
          });
        });
        expect(shown.equals(hidden)).toBe(true);
      }
    }
    await context.close();
  });
}

test('with the plugin, a one-row header is as tall as without it', async ({
  page,
}) => {
  const headerHeight = async (story: string, name: string) => {
    const table = await openStory(page, story, name);
    return table.evaluate(
      element =>
        (element as HTMLTableElement).tHead!.getBoundingClientRect().height,
    );
  };
  expect(
    await headerHeight(
      'core-tablescrollcontainer--sticky-wide-on-page',
      'Sticky wide services on the page',
    ),
  ).toBe(
    await headerHeight(
      'core-tablescrollcontainer--page-wide',
      'Wide services on the page',
    ),
  );
});

test.describe('a row brought into view stays clear of the stuck header and footer', () => {
  const STORY = 'core-tablescrollcontainer--sticky-scroll-to-row';
  const NAME = 'Sticky services, scroll to a row';

  /** The row's box and the stuck sections' edges, after the scroll settles. */
  async function edgesAfter(
    page: Page,
    action: 'start' | 'end' | 'nearest' | 'hash',
    from: 'top' | 'bottom',
    rowIndex: number,
  ) {
    const table = await openStory(page, STORY, NAME);
    return table.evaluate(
      async (element, args) => {
        const settle = async () =>
          new Promise(resolve =>
            requestAnimationFrame(() => requestAnimationFrame(resolve)),
          );
        window.scrollTo(
          0,
          args.from === 'top' ? 0 : document.documentElement.scrollHeight,
        );
        await settle();
        const table = element as HTMLTableElement;
        const row = table.tBodies[0].rows[args.rowIndex];
        if (args.action === 'hash') {
          window.location.hash = `#${row.id}`;
        } else {
          row.scrollIntoView({block: args.action});
        }
        await settle();
        await settle();
        const rowBox = row.getBoundingClientRect();
        return {
          rowTop: rowBox.top,
          rowBottom: rowBox.bottom,
          headerBottom: table.tHead!.getBoundingClientRect().bottom,
          footerTop: table.tFoot!.getBoundingClientRect().top,
          viewport: window.innerHeight,
        };
      },
      {action, from, rowIndex},
    );
  }

  test('scrollIntoView from above: the row stops below the stuck header and offset', async ({
    page,
  }) => {
    const edges = await edgesAfter(page, 'start', 'top', 15);
    expect(edges.headerBottom).toBeGreaterThan(48);
    expect(Math.abs(edges.rowTop - edges.headerBottom)).toBeLessThanOrEqual(1);
  });

  test('scrollIntoView from below: the row stops above the stuck footer and offset', async ({
    page,
  }) => {
    const edges = await edgesAfter(page, 'end', 'bottom', 20);
    expect(edges.footerTop).toBeLessThan(edges.viewport - 24);
    expect(Math.abs(edges.rowBottom - edges.footerTop)).toBeLessThanOrEqual(1);
  });

  test('scrollIntoView nearest from above and from below keeps the row clear', async ({
    page,
  }) => {
    const down = await edgesAfter(page, 'nearest', 'top', 15);
    expect(down.rowBottom).toBeLessThanOrEqual(down.footerTop + 1);
    expect(down.rowTop).toBeGreaterThanOrEqual(down.headerBottom - 1);
    const up = await edgesAfter(page, 'nearest', 'bottom', 20);
    expect(up.rowTop).toBeGreaterThanOrEqual(up.headerBottom - 1);
    expect(up.rowBottom).toBeLessThanOrEqual(up.footerTop + 1);
  });

  test('the margin follows the header when its height changes', async ({
    page,
  }) => {
    const table = await openStory(page, STORY, NAME);
    const result = await table.evaluate(async element => {
      const settle = async () =>
        new Promise(resolve =>
          requestAnimationFrame(() => requestAnimationFrame(resolve)),
        );
      const table = element as HTMLTableElement;
      // A heading that wraps onto four lines makes the header taller.
      table.tHead!.rows[0].cells[0].innerHTML =
        'Service<br>name<br>and<br>region';
      await settle();
      await settle();
      window.scrollTo(0, 0);
      await settle();
      const row = table.tBodies[0].rows[15];
      row.scrollIntoView({block: 'start'});
      await settle();
      return {
        headerHeight: table.tHead!.getBoundingClientRect().height,
        gap:
          row.getBoundingClientRect().top -
          table.tHead!.getBoundingClientRect().bottom,
      };
    });
    expect(result.headerHeight).toBeGreaterThan(80);
    expect(Math.abs(result.gap)).toBeLessThanOrEqual(1);
  });

  test('a #link to a row, from above and from below, stops clear of the header', async ({
    page,
  }) => {
    for (const [from, index] of [
      ['top', 15],
      ['bottom', 20],
    ] as const) {
      const edges = await edgesAfter(page, 'hash', from, index);
      expect(
        Math.abs(edges.rowTop - edges.headerBottom),
        `from the ${from}`,
      ).toBeLessThanOrEqual(1);
    }
  });
});

test('sticky with useTableStickyColumns: the header sticks over the pinned body cells', async ({
  page,
}) => {
  const table = await openStory(
    page,
    'core-tablescrollcontainer--sticky-with-pinned-columns',
    'Sticky services with pinned columns',
  );
  const result = await table.evaluate(async element => {
    const settle = async () =>
      new Promise(resolve =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      );
    const region = element.closest('[data-container-corner]') as HTMLElement;
    region.scrollTop = 300;
    region.scrollLeft = 200;
    await settle();
    const table = element as HTMLTableElement;
    const head = table.tHead!;
    const headBox = head.getBoundingClientRect();
    const regionBox = region.getBoundingClientRect();
    const pinnedHeader = head.rows[0].cells[0];
    const pinnedBox = pinnedHeader.getBoundingClientRect();
    // What paints at the middle of the pinned header cell.
    const hit = document.elementFromPoint(
      pinnedBox.left + pinnedBox.width / 2,
      pinnedBox.top + pinnedBox.height / 2,
    );
    // A row brought into view stops below the stuck header.
    const row = table.tBodies[0].rows[25];
    row.scrollIntoView({block: 'start'});
    await settle();
    return {
      headTop: headBox.top - regionBox.top,
      pinnedLeft: pinnedBox.left - regionBox.left,
      hitIsHeader: hit != null && head.contains(hit),
      rowTop: row.getBoundingClientRect().top,
      headBottom: head.getBoundingClientRect().bottom,
    };
  });
  expect(Math.abs(result.headTop)).toBeLessThanOrEqual(1);
  expect(Math.abs(result.pinnedLeft)).toBeLessThanOrEqual(1);
  expect(result.hitIsHeader).toBe(true);
  expect(Math.abs(result.rowTop - result.headBottom)).toBeLessThanOrEqual(1);
});

/** Scrolls the Table's own region on both axes and waits for its edge fades. */
async function scrollRegion(table: Locator, left: number, top: number) {
  await table.evaluate(
    async (element, offset) => {
      const region = element.closest('[data-container-corner]')!;
      region.scrollTo(offset.left, offset.top);
      for (let frame = 0; frame < 4; frame++) {
        await new Promise(resolve => requestAnimationFrame(resolve));
      }
      await Promise.allSettled(
        document.getAnimations().map(async animation => animation.finished),
      );
    },
    {left, top},
  );
}

/** What each stuck header row and cell looks like, and where it sits. */
async function readHeaderBlock(table: Locator) {
  return table.evaluate(element => {
    const region = element
      .closest('[data-container-corner]')!
      .getBoundingClientRect();
    const head = (element as HTMLTableElement).tHead!;
    const rows = Array.from(head.rows);
    const boxes = rows.map(row => row.getBoundingClientRect());
    const columnCells = Array.from(rows[rows.length - 1].cells);
    let worstMisalignment = 0;
    for (const row of rows.slice(0, -1)) {
      let index = 0;
      for (const cell of Array.from(row.cells)) {
        const spanned = columnCells
          .slice(index, index + cell.colSpan)
          .map(member => member.getBoundingClientRect());
        index += cell.colSpan;
        const box = cell.getBoundingClientRect();
        worstMisalignment = Math.max(
          worstMisalignment,
          Math.abs(box.left - Math.min(...spanned.map(item => item.left))),
          Math.abs(box.right - Math.max(...spanned.map(item => item.right))),
        );
      }
      if (index !== columnCells.length) {
        worstMisalignment = Infinity;
      }
    }
    const bottom = head.getBoundingClientRect().bottom;
    return {
      rowCount: rows.length,
      top: boxes[0].top - region.top,
      gaps: boxes.slice(1).map((box, index) => box.top - boxes[index].bottom),
      end: bottom - boxes[boxes.length - 1].bottom,
      surface: getComputedStyle(head).backgroundColor,
      cellSurfaces: Array.from(
        new Set(
          rows.flatMap(row =>
            Array.from(row.cells)
              // A windowed row's spacers hold no surface of their own.
              .filter(cell => cell.matches('th, td:not([aria-hidden])'))
              .map(cell => getComputedStyle(cell).backgroundColor),
          ),
        ),
      ),
      fillers: head.querySelectorAll('td:not([aria-hidden])').length,
      worstMisalignment,
    };
  });
}

for (const [story, name, rowCount, left, top] of [
  ['sticky-header-groups', 'Sticky services in three header rows', 3, 260, 400],
  [
    'sticky-header-groups',
    'Sticky services in two themed header rows',
    2,
    260,
    400,
  ],
  [
    'sticky-header-groups-windowed',
    'Sticky windowed services in header groups',
    2,
    2600,
    4000,
  ],
] as const) {
  test(`column header groups stick as one block on one solid surface (${name})`, async ({
    page,
  }) => {
    const table = await openStory(
      page,
      `core-tablescrollcontainer--${story}`,
      name,
    );
    await scrollRegion(table, left, top);
    const block = await readHeaderBlock(table);
    expect(block.rowCount).toBe(rowCount);
    expect(Math.abs(block.top)).toBeLessThanOrEqual(1);
    for (const gap of [...block.gaps, block.end]) {
      expect(Math.abs(gap)).toBeLessThan(0.1);
    }
    expect(block.fillers).toBeGreaterThan(0);
    expect(block.surface).toMatch(/^rgb\(/);
    expect(block.cellSurfaces).toEqual([block.surface]);
    expect(block.worstMisalignment).toBeLessThan(1);
    // A row brought into view clears every header row, not only the last.
    const gap = await table.evaluate(async element => {
      const {tHead, tBodies} = element as HTMLTableElement;
      const edge = tHead!.getBoundingClientRect().bottom;
      const row = Array.from(tBodies[0].rows)
        .filter(
          item =>
            item.hasAttribute('data-table-logical-index') ||
            item.cells.length > 1,
        )
        .find(item => item.getBoundingClientRect().bottom > edge)!;
      row.scrollIntoView({block: 'start'});
      await new Promise(resolve =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      );
      return (
        row.getBoundingClientRect().top - tHead!.getBoundingClientRect().bottom
      );
    });
    expect(Math.abs(gap)).toBeLessThanOrEqual(1);
  });
}

for (const deviceScaleFactor of [1, 2]) {
  test(`no row shows through stuck column header groups (DPR ${deviceScaleFactor})`, async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: {width: 1024, height: 900},
      deviceScaleFactor,
    });
    const page = await context.newPage();
    for (const [story, name, left, tops] of [
      [
        'sticky-header-groups',
        'Sticky services in three header rows',
        260,
        [131, 163, 201],
      ],
      [
        'sticky-header-groups',
        'Sticky services in two themed header rows',
        260,
        [131, 163, 201],
      ],
      [
        'sticky-header-groups-windowed',
        'Sticky windowed services in header groups',
        2570,
        [4031, 4057],
      ],
    ] as const) {
      await page.goto(
        `${storybook?.origin ?? ''}/iframe.html?id=core-tablescrollcontainer--${story}&viewMode=story`,
      );
      const table = page.getByRole('table', {name});
      await expect(table).toBeVisible();
      for (const top of tops) {
        await scrollRegion(table, left, top);
        const clip = await table.evaluate(element => {
          const region = element
            .closest('[data-container-corner]')!
            .getBoundingClientRect();
          const head = (
            element as HTMLTableElement
          ).tHead!.getBoundingClientRect();
          return {
            x: Math.ceil(region.left),
            y: Math.ceil(head.top),
            width: Math.floor(region.width),
            height: Math.floor(head.height) - 1,
          };
        });
        const shown = await page.screenshot({clip});
        const style = await page.addStyleTag({
          content: 'tbody{visibility:hidden!important}',
        });
        const hidden = await page.screenshot({clip});
        await style.evaluate(element => (element as Element).remove());
        expect(shown.equals(hidden), `${name} at ${top}`).toBe(true);
      }
    }
    await context.close();
  });
}

test('a pinned column splits its group, and the pinned part stays on top of the header and the rows', async ({
  page,
}) => {
  const table = await openStory(
    page,
    'core-tablescrollcontainer--sticky-header-groups',
    'Sticky services in three header rows',
  );
  const read = async () =>
    table.evaluate(element => {
      const {tHead, tBodies} = element as HTMLTableElement;
      const parts = Array.from(tHead!.rows[1].cells).filter(
        cell => cell.textContent === 'Identity',
      );
      const isOnTop = (cell: Element) => {
        const box = cell.getBoundingClientRect();
        return (
          document
            .elementFromPoint(box.left + 8, box.top + box.height / 2)
            ?.closest('th, td') === cell
        );
      };
      const header = tHead!.getBoundingClientRect();
      const body = Array.from(tBodies[0].rows).find(
        row => row.getBoundingClientRect().top >= header.bottom,
      )!;
      return {
        spans: parts.map(cell => cell.colSpan),
        lefts: parts.map(cell => cell.getBoundingClientRect().left),
        pinnedOnTop: Array.from(tHead!.rows).every(row =>
          isOnTop(row.cells[0]),
        ),
        endOnTop: Array.from(tHead!.rows).every(row =>
          isOnTop(row.cells[row.cells.length - 1]),
        ),
        bodyOnTop: isOnTop(body.cells[0]),
      };
    });
  const before = await read();
  await scrollRegion(table, 200, 400);
  const after = await read();
  expect(before.spans).toEqual([1, 2]);
  expect(after.lefts[0]).toBe(before.lefts[0]);
  expect(after.lefts[1]).toBe(before.lefts[1] - 200);
  expect(after).toMatchObject({
    pinnedOnTop: true,
    endOnTop: true,
    bodyOnTop: true,
  });
});

test.describe("the scroll margin is the stuck header's layout size", () => {
  /**
   * Scrolls a row to the start, and returns the gap from the header to the row
   * in the Table's own pixels. A negative gap is a covered row.
   */
  async function gapAfterScroll(table: Locator) {
    return table.evaluate(async element => {
      const settle = async () =>
        new Promise(resolve =>
          requestAnimationFrame(() => requestAnimationFrame(resolve)),
        );
      const {tHead, tBodies} = element as HTMLTableElement;
      const scale =
        element.getBoundingClientRect().width /
        (element as HTMLElement).offsetWidth;
      const gaps: number[] = [];
      for (const index of [9, 14, 21]) {
        const row = tBodies[0].rows[index];
        row.scrollIntoView({block: 'start'});
        await settle();
        const gap =
          row.getBoundingClientRect().top -
          tHead!.getBoundingClientRect().bottom;
        gaps.push(gap / scale);
      }
      return {least: Math.min(...gaps), most: Math.max(...gaps)};
    });
  }

  test('in a dialog whose entrance scales it', async ({page}) => {
    await page.setViewportSize({width: 1024, height: 700});
    await page.goto(
      `${storybook?.origin ?? ''}/iframe.html?id=core-tablescrollcontainer--in-dialog&viewMode=story`,
    );
    await page.getByRole('button', {name: 'Open services'}).click();
    const table = page.getByRole('table', {name: 'Services in a dialog'});
    await expect(table).toBeVisible();
    await page.evaluate(async () =>
      Promise.allSettled(
        document.getAnimations().map(async animation => animation.finished),
      ),
    );
    const gap = await gapAfterScroll(table);
    expect(gap.least).toBeGreaterThanOrEqual(-0.5);
    expect(gap.most).toBeLessThanOrEqual(1);
  });

  test('under a transform, for a row and for a focused control', async ({
    page,
  }) => {
    await openStory(
      page,
      'core-tablescrollcontainer--in-panel',
      'Services in a panel',
    );
    // Scaled before the Table measures its header again.
    await page.addStyleTag({
      content: '#storybook-root{transform:scale(.5);transform-origin:0 0}',
    });
    const table = page.getByRole('table', {name: 'Services in a panel'});
    await table.evaluate(element => {
      (element as HTMLTableElement).tHead!.rows[0].cells[1].append(
        document.createElement('br'),
        'and team',
      );
    });
    const gap = await gapAfterScroll(table);
    expect(gap.least).toBeGreaterThanOrEqual(-0.5);
    expect(gap.most).toBeLessThanOrEqual(1);
    const covered = await table.evaluate(async element => {
      const {tHead, tBodies} = element as HTMLTableElement;
      const region = element.closest('[data-container-corner]')!;
      region.scrollTop = 600;
      const edge = tHead!.getBoundingClientRect().bottom;
      const control = Array.from(
        tBodies[0].querySelectorAll<HTMLElement>('button'),
      )
        .filter(item => item.getBoundingClientRect().top < edge)
        .at(-1)!;
      control.focus({preventScroll: true});
      await new Promise(resolve =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      );
      return (
        (tHead!.getBoundingClientRect().bottom -
          control.getBoundingClientRect().top) *
        2
      );
    });
    expect(covered).toBeLessThanOrEqual(0.5);
  });

  for (const [name, deviceScaleFactor, zoom] of [
    ['display scaling of 1.1', 1.1, 1],
    ['display scaling of 1.25', 1.25, 1],
    ['a zoom of 1.1', 1, 1.1],
  ] as const) {
    test(`at ${name}`, async ({browser}) => {
      const context = await browser.newContext({
        viewport: {width: 1024, height: 600},
        deviceScaleFactor,
      });
      const page = await context.newPage();
      await page.goto(
        `${storybook?.origin ?? ''}/iframe.html?id=core-tablescrollcontainer--sticky-in-stack&viewMode=story`,
      );
      await page.addStyleTag({content: `#storybook-root{zoom:${zoom}}`});
      const table = page.getByRole('table', {
        name: 'Sticky services in a Stack',
      });
      await expect(table).toBeVisible();
      const gap = await gapAfterScroll(table);
      expect(gap.least).toBeGreaterThanOrEqual(-0.5);
      expect(gap.most).toBeLessThanOrEqual(1);
      await context.close();
    });
  }
});
