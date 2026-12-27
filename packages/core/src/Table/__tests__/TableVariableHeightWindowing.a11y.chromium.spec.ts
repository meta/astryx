// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^(packages/core/src/Table/|packages/core/src/virtualization/|apps/storybook/stories/TableVirtualization\.stories)

/**
 * @file TableVariableHeightWindowing.a11y.chromium.spec.ts
 * @input The built story of a row-windowed Table of 2,000 rows with custom
 *   cells and wrapped notes, so rows differ in height, in Chromium
 * @output Evidence that the Table stays windowed, cuts nothing off, moves each
 *   visible row by the scrolled distance, holds position when a row above
 *   grows, reaches the last row and keeps full-table positions
 * @position Real-engine proof for measured row heights; jsdom has no layout
 */

import {expect, test, type Page} from '@astryxdesign/a11y-spec/playwright';
import {
  DEFAULT_STORYBOOK_DIR,
  serveStorybook,
  type StaticServer,
} from '@astryxdesign/a11y-spec/storybook';
import {frames} from '@astryxdesign/interaction-harness';

let storybook: StaticServer;
test.beforeAll(async () => {
  storybook = await serveStorybook(
    process.env.ASTRYX_STORYBOOK_DIR ?? DEFAULT_STORYBOOK_DIR,
  );
});
test.afterAll(async () => {
  await storybook?.close();
});

test.beforeEach(async ({page}) => {
  await page.goto(
    `${storybook.origin}/iframe.html?id=core-table-virtualization--variable-height-windowing&viewMode=story`,
  );
  await expect(page.getByRole('table')).toBeVisible();
  await frames(page, 3);
});

async function readRows(page: Page) {
  return page.getByRole('table').evaluate(table => {
    const region = table.closest('[role="group"]') as HTMLElement;
    const box = region.getBoundingClientRect();
    const header = table.querySelector('thead')!.getBoundingClientRect().height;
    const rows = Array.from(table.querySelectorAll('tbody > tr'))
      .filter(row => row.getAttribute('aria-hidden') !== 'true')
      .map(row => {
        const rect = row.getBoundingClientRect();
        return {
          index: Number(row.getAttribute('aria-rowindex')),
          number: Number(row.querySelector('td')?.textContent),
          top: rect.top - box.top,
          bottom: rect.bottom - box.top,
          isCut: Array.from(row.querySelectorAll('td')).some(
            cell =>
              cell.scrollHeight > cell.clientHeight + 1 ||
              cell.scrollWidth > cell.clientWidth + 1,
          ),
        };
      });
    return {
      scrollTop: region.scrollTop,
      viewportHeight: region.clientHeight,
      headerHeight: header,
      rows,
    };
  });
}

async function scrollBy(page: Page, distance: number) {
  await page.getByRole('table').evaluate((table, delta) => {
    table.closest('[role="group"]')!.scrollTop += delta;
  }, distance);
  await frames(page, 3);
}

function expectContiguousAndWhole(state: Awaited<ReturnType<typeof readRows>>) {
  const {rows, viewportHeight} = state;
  expect(rows.length).toBeLessThanOrEqual(18);
  expect(rows[0].top).toBeLessThanOrEqual(state.headerHeight + 1);
  expect(rows.at(-1)!.bottom).toBeGreaterThanOrEqual(viewportHeight - 1);
  for (let i = 0; i < rows.length; i++) {
    expect(rows[i].isCut).toBe(false);
    expect(rows[i].number).toBe(rows[i].index - 1);
    if (i > 0) {
      expect(rows[i].index).toBe(rows[i - 1].index + 1);
      expect(Math.abs(rows[i].top - rows[i - 1].bottom)).toBeLessThan(1);
    }
  }
}

test('rows of unequal height stay windowed and whole', async ({page}) => {
  const warnings: string[] = [];
  page.on('console', message => {
    if (message.type() === 'warning') {
      warnings.push(message.text());
    }
  });
  const state = await readRows(page);
  expectContiguousAndWhole(state);
  const heights = state.rows.map(row => row.bottom - row.top);
  expect(Math.max(...heights) - Math.min(...heights)).toBeGreaterThan(40);
  expect(Math.min(...heights)).toBeGreaterThanOrEqual(55.5);
  await expect(page.getByRole('table')).toHaveAttribute(
    'aria-rowcount',
    '2001',
  );
  expect(warnings.join('\n')).not.toContain('Rendering all rows');
});

test('each visible row moves by the scrolled distance, both ways', async ({
  page,
}) => {
  await scrollBy(page, 60_000);
  for (const step of [90, 240, 330, -90, -240, -330, -330, -330]) {
    const before = await readRows(page);
    await scrollBy(page, step);
    const after = await readRows(page);
    expectContiguousAndWhole(after);
    const shared = before.rows.filter(
      row =>
        row.bottom > before.headerHeight && row.top < before.viewportHeight,
    );
    const tops = new Map(after.rows.map(row => [row.index, row.top]));
    const moved = shared.filter(row => tops.has(row.index));
    expect(moved.length).toBeGreaterThan(0);
    for (const row of moved) {
      expect(Math.abs(row.top - step - tops.get(row.index)!)).toBeLessThan(1.5);
    }
  }
});

test('a row above the viewport that grows does not move the visible rows', async ({
  page,
}) => {
  await scrollBy(page, 60_000);
  const before = await readRows(page);
  const anchor = before.rows.find(row => row.top >= before.headerHeight)!;
  // As an image that loads late does: growth without a React commit. The
  // probe samples every painted frame, so a one-frame jump fails.
  const worst = await page.getByRole('table').evaluate(async (table, index) => {
    const region = table.closest('[role="group"]')!;
    const topOf = () =>
      table
        .querySelector(`tr[aria-rowindex="${index}"]`)!
        .getBoundingClientRect().top - region.getBoundingClientRect().top;
    const start = topOf();
    const block = document.createElement('div');
    block.style.height = '180px';
    table.querySelector('tbody > tr:not([aria-hidden]) td')!.append(block);
    let max = 0;
    for (let frame = 0; frame < 6; frame++) {
      await new Promise<void>(resolve => {
        requestAnimationFrame(() => {
          const channel = new MessageChannel();
          channel.port1.onmessage = () => resolve();
          channel.port2.postMessage(null);
        });
      });
      max = Math.max(max, Math.abs(topOf() - start));
    }
    return max;
  }, anchor.index);
  expect(worst).toBeLessThan(1.5);
});

test('End reaches the last row and Home the first, with full-table positions', async ({
  page,
}) => {
  const region = page.getByRole('group', {name: 'Tickets'});
  await region.focus();
  // The browser animates End to the extent it knows at the key press, which
  // is an estimate until the rows there are measured. A repeat finishes.
  await expect(async () => {
    await page.keyboard.press('End');
    await page.waitForTimeout(400);
    const {rows, viewportHeight} = await readRows(page);
    expect(rows.at(-1)!.index).toBe(2001);
    expect(rows.at(-1)!.bottom).toBeLessThanOrEqual(viewportHeight + 1);
  }).toPass({timeout: 5000});
  expectContiguousAndWhole(await readRows(page));
  await page.keyboard.press('Home');
  await expect.poll(async () => (await readRows(page)).rows[0].index).toBe(2);
  await expect(region).toBeFocused();
});

test('a scroll reads only the rows it mounts', async ({page}) => {
  await scrollBy(page, 20_000);
  const reads = await page.getByRole('table').evaluate(async table => {
    const region = table.closest('[role="group"]') as HTMLElement;
    const mounted = () =>
      Array.from(table.querySelectorAll('tbody > tr[aria-rowindex]'));
    const native = Element.prototype.getBoundingClientRect;
    let rowReads = 0;
    Element.prototype.getBoundingClientRect = function () {
      rowReads += this.localName === 'tr' ? 1 : 0;
      return native.call(this);
    };
    const results: {rowReads: number; added: number; dropped: number}[] = [];
    try {
      for (let step = 0; step < 40; step++) {
        const before = mounted();
        rowReads = 0;
        region.scrollTop += 4;
        for (let frame = 0; frame < 3; frame++) {
          await new Promise(resolve => requestAnimationFrame(resolve));
        }
        const after = mounted();
        const added = after.filter(row => !before.includes(row)).length;
        const dropped = before.filter(row => !after.includes(row)).length;
        results.push({rowReads, added, dropped});
      }
    } finally {
      Element.prototype.getBoundingClientRect = native;
    }
    return results;
  });
  expect(reads.some(({added}) => added > 0)).toBe(true);
  expect(reads.some(({added, dropped}) => added === 0 && dropped > 0)).toBe(
    true,
  );
  for (const {rowReads, added} of reads) {
    if (added === 0) {
      expect(rowReads).toBe(0);
    }
  }
});
