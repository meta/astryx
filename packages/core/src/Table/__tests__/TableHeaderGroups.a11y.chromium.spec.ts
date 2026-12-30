// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^(packages/core/src/Table/(BaseTable\.tsx|tableHeaderGroupRows\.ts|tablePinnedColumnRuns\.ts|plugins/(headerGroups|stickyColumns|virtualization)/)|apps/storybook/stories/Table(Virtualization)?\.stories\.tsx$)

/**
 * @file TableHeaderGroups.a11y.chromium.spec.ts
 * @input The built Table column header groups story in real Chromium
 * @output Evidence that each group header cell lines up with the column
 *   header cells it spans, that a part over pinned columns stays while the
 *   rest scrolls, and that a windowed group header row keeps the column
 *   header row's spacers, in both directions
 * @position Browser binding for the group header rows. jsdom has no layout,
 *   so it cannot show that the spans line up or that a part sticks.
 */

import {expect, test, type Page} from '@astryxdesign/a11y-spec/playwright';
import {
  DEFAULT_STORYBOOK_DIR,
  serveStorybook,
  type StaticServer,
} from '@astryxdesign/a11y-spec/storybook';

let storybook: StaticServer;
test.beforeAll(async () => {
  storybook = await serveStorybook(
    process.env.ASTRYX_STORYBOOK_DIR ?? DEFAULT_STORYBOOK_DIR,
  );
});
test.afterAll(async () => {
  await storybook?.close();
});

async function openStory(page: Page, id: string, dir: string): Promise<void> {
  await page.setViewportSize({width: 1100, height: 700});
  await page.goto(
    `${storybook.origin}/iframe.html?id=${id}&viewMode=story&globals=direction:${dir}`,
    {waitUntil: 'load'},
  );
  await page.locator('#storybook-root thead tr').first().waitFor();
  await page.evaluate(async () => document.fonts.ready);
}

/**
 * The largest distance, in CSS pixels, between a group header row cell's
 * edges and the outer edges of the column header cells it spans. Infinity
 * when a row's spans do not add up to the column header row's cells.
 */
async function worstMisalignment(page: Page): Promise<number> {
  return page.evaluate(() => {
    const rows = Array.from(
      document.querySelector<HTMLTableSectionElement>('#storybook-root thead')
        ?.rows ?? [],
    );
    const columnCells: HTMLTableCellElement[] = Array.from(
      rows[rows.length - 1]?.cells ?? [],
    );
    let worst = 0;
    for (const row of rows.slice(0, -1)) {
      let index = 0;
      for (const cell of Array.from(row.cells)) {
        const members = columnCells.slice(index, index + cell.colSpan);
        index += cell.colSpan;
        const rect = cell.getBoundingClientRect();
        const left = Math.min(
          ...members.map(member => member.getBoundingClientRect().left),
        );
        const right = Math.max(
          ...members.map(member => member.getBoundingClientRect().right),
        );
        worst = Math.max(
          worst,
          Math.abs(rect.left - left),
          Math.abs(rect.right - right),
        );
      }
      if (index !== columnCells.length) {
        return Infinity;
      }
    }
    return worst;
  });
}

/** Scrolls the Table's region to `offset`, or its inline end, and waits. */
async function scrollTo(page: Page, offset?: number): Promise<void> {
  await page.evaluate(async offset => {
    const region = document.querySelector<HTMLElement>(
      '#storybook-root .astryx-table-scroll-wrapper',
    );
    if (region == null) {
      throw new Error('No Table scroll region');
    }
    const end = offset ?? region.scrollWidth;
    region.scrollLeft =
      getComputedStyle(region).direction === 'rtl' ? -end : end;
    for (let frame = 0; frame < 4; frame++) {
      await new Promise(resolve => requestAnimationFrame(resolve));
    }
  }, offset);
}

for (const dir of ['ltr', 'rtl']) {
  test.describe(`Table column header groups, ${dir}`, () => {
    test('group header cells line up with their columns, and pinned parts stay', async ({
      page,
    }) => {
      await openStory(page, 'core-table--column-header-groups', dir);
      await expect(
        page.getByRole('columnheader', {name: '2026'}),
      ).toBeVisible();
      await expect(page.getByRole('columnheader', {name: 'Q1'})).toBeVisible();
      expect(await worstMisalignment(page)).toBeLessThan(1);

      const firstRow = page.locator('#storybook-root thead tr').first();
      const pinnedFiller = firstRow.locator('td').first();
      const year = firstRow.getByRole('columnheader', {name: '2026'});
      const before = {
        filler: (await pinnedFiller.boundingBox())?.x,
        year: (await year.boundingBox())?.x,
      };
      await scrollTo(page);
      const after = {
        filler: (await pinnedFiller.boundingBox())?.x,
        year: (await year.boundingBox())?.x,
      };
      expect(after.filler).toBe(before.filler);
      expect(after.year).not.toBe(before.year);
      expect(await worstMisalignment(page)).toBeLessThan(1);
    });

    test('a sticky unpinned group filler covers scrolled rows without drawing a divider', async ({
      page,
    }) => {
      await openStory(page, 'core-table--column-header-groups-sticky', dir);
      const table = page.getByRole('table', {
        name: 'Scrollable sales by month',
      });
      const filler = table.locator('thead tr').first().locator('td').first();
      const heading = table.getByRole('columnheader', {name: 'Region'});
      const region = page.getByRole('group', {
        name: 'Scrollable sales by month',
      });
      await expect(filler).toHaveCSS('position', 'static');
      const before = await filler.evaluate(
        cell => cell.getBoundingClientRect().top,
      );
      await region.evaluate(area => {
        area.scrollTop = 160;
      });
      await expect
        .poll(async () => region.evaluate(area => area.scrollTop))
        .toBe(160);
      await expect
        .poll(async () => {
          const top = await filler.evaluate(
            cell => cell.getBoundingClientRect().top,
          );
          return Math.abs(top - before);
        })
        .toBeLessThan(1);

      const background = await heading.evaluate(
        cell => getComputedStyle(cell).backgroundColor,
      );
      expect(background).not.toBe('rgba(0, 0, 0, 0)');
      await expect(filler).toHaveCSS('background-color', background);
      await expect(filler).toHaveCSS('border-bottom-width', '0px');
      await expect(filler).toHaveCSS('box-shadow', 'none');
    });

    for (const [state, story] of [
      ['disabled', 'core-table--column-header-groups-scroll-disabled'],
      ['omitted', 'core-table--column-header-groups-scroll-omitted'],
    ]) {
      test(`an unpinned group filler stays transparent and in flow with isScrollable ${state}`, async ({
        page,
      }) => {
        await openStory(page, story, dir);
        const header = page
          .getByRole('table', {name: 'Scrollable sales by month'})
          .locator('thead');
        const filler = header.locator('tr').first().locator('td').first();
        await expect(header).toHaveCSS('position', 'static');
        await expect(filler).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
        await expect(filler).toHaveCSS('border-bottom-width', '0px');
        await expect(filler).toHaveCSS('box-shadow', 'none');
      });
    }

    test('unwindowed grid headers expose only headings with no explicit indices', async ({
      page,
    }) => {
      await openStory(page, 'core-table--column-header-groups-grid', dir);
      const grid = page.getByRole('grid', {name: 'Sales by month'});
      const header = grid.locator('thead');
      await expect(header.getByRole('gridcell')).toHaveCount(0);
      await expect(
        header.getByRole('columnheader', {name: 'Q1'}),
      ).toBeVisible();
      await expect(
        grid.locator('[aria-colindex], [aria-colcount]'),
      ).toHaveCount(0);
      await expect(
        header.getByRole('columnheader', {name: 'Region'}),
      ).toBeVisible();
      await expect(
        grid.locator('tbody').getByRole('gridcell').first(),
      ).toBeVisible();
      expect(await worstMisalignment(page)).toBeLessThan(1);
    });

    test('windowed grid headers index the pinned filler without exposing it', async ({
      page,
    }) => {
      await openStory(
        page,
        'core-table-virtualization--column-windowing-header-groups-grid',
        dir,
      );
      const grid = page.getByRole('grid', {name: 'Account metrics'});
      const header = grid.locator('thead');
      const groups = header.locator('tr').first();
      const filler = groups.locator('td').first();
      await expect(grid).toHaveAttribute('aria-colcount', '300');
      await expect(filler).toHaveAttribute('aria-hidden', 'true');
      await expect(filler).toHaveAttribute('aria-colindex', '1');

      await scrollTo(page, 6000);
      await expect(header.locator('th[aria-colindex="2"]')).toHaveCount(0);
      await expect(filler).toHaveAttribute('aria-hidden', 'true');
      await expect(filler).toHaveAttribute('aria-colindex', '1');
      await expect(header.getByRole('gridcell')).toHaveCount(0);
      expect(await worstMisalignment(page)).toBeLessThan(1);
    });

    test('a windowed group header row keeps the column header row spacers', async ({
      page,
    }) => {
      await openStory(
        page,
        'core-table-virtualization--column-windowing-header-groups',
        dir,
      );
      await scrollTo(page, 6000);
      await expect.poll(async () => worstMisalignment(page)).toBeLessThan(1);
      const [groups, columns] = await page.evaluate(() =>
        Array.from(
          document.querySelector<HTMLTableSectionElement>(
            '#storybook-root thead',
          )?.rows ?? [],
        ).map(row => {
          const cells: HTMLTableCellElement[] = Array.from(row.cells);
          return {
            spacers: cells
              .filter(cell => cell.getAttribute('aria-hidden') === 'true')
              .map(cell => Math.round(cell.getBoundingClientRect().width)),
            colindex: cells
              .filter(cell => cell.getAttribute('aria-hidden') !== 'true')
              .map(cell => cell.getAttribute('aria-colindex')),
          };
        }),
      );
      expect(columns.spacers.length).toBeGreaterThan(0);
      expect(groups.spacers).toEqual(columns.spacers);
      // Each group part starts at one of the mounted columns.
      for (const colindex of groups.colindex) {
        expect(columns.colindex).toContain(colindex);
      }
    });
  });
}
