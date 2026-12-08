// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file TableReducedMotion.a11y.chromium.spec.ts
 * @input Built Core/Table, Core/TableStickyColumns and Core/TableRowExpansion
 *   stories in real Chromium, with reduced motion on a fine and a touch
 *   pointer, and without it
 * @output Browser evidence that a row's hover fill (data-driven, striped, and
 *   children mode), a pinned cell's copy of it (its `::before`), the pinned
 *   edge shadow (its `::after`) and the expansion toggle's color change at
 *   once under reduced motion, and keep their fade without it
 * @position Real-engine proof for design:reduced-motion DR2 and DR3 on the
 *   Table family; jsdom does not evaluate media queries
 */

import {
  expect,
  test,
  type BrowserContextOptions,
  type Page,
} from '@astryxdesign/a11y-spec/playwright';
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

const motions: Record<
  string,
  {
    contextOptions: BrowserContextOptions;
    hasTouch?: boolean;
    isMobile?: boolean;
  }
> = {
  'reduced motion, fine pointer': {contextOptions: {reducedMotion: 'reduce'}},
  'reduced motion, touch pointer': {
    contextOptions: {reducedMotion: 'reduce'},
    hasTouch: true,
    isMobile: true,
  },
};

async function open(page: Page, story: string) {
  await page.setViewportSize({width: 900, height: 600});
  await page.goto(
    `${storybook.origin}/iframe.html?id=${story}&viewMode=story&globals=astryxTheme:neutral`,
  );
  await expect(page.locator('#storybook-root table').first()).toBeVisible();
}

/**
 * The transition durations of each part that fades on its own. A row is a
 * `table-row` target; the story can render other rows (a measuring table)
 * before it. A pinned cell's fill is its `::before`.
 */
async function durations(page: Page) {
  const read = async (
    story: string,
    selector: string,
    index = 0,
    pseudo?: string,
  ) => {
    await open(page, story);
    return page
      .locator(selector)
      .nth(index)
      .evaluate(
        (element, part) => getComputedStyle(element, part).transitionDuration,
        pseudo,
      );
  };
  const row = 'tbody tr.astryx-table-row';
  return {
    // Data-driven rows: the first row's hover fill, then the second (striped)
    // row's.
    hoverRow: await read('core-table--striped-with-hover', row, 0),
    stripedHoverRow: await read('core-table--striped-with-hover', row, 1),
    childrenModeRow: await read('core-table--children-mode', row, 0),
    pinnedCell: await read(
      'core-tablestickycolumns--pin-start',
      'tbody td[style*="inset-inline-start"]',
      0,
      '::before',
    ),
    pinnedEdgeShadow: await read(
      'core-tablestickycolumns--pin-start',
      'tbody td[style*="inset-inline-start"]',
      0,
      '::after',
    ),
    expansionToggle: await read(
      'core-tablerowexpansion--detail-panel',
      '[data-expansion-toggle]',
    ),
  };
}

for (const [name, options] of Object.entries(motions)) {
  test.describe(name, () => {
    test.use(options);
    test('row fills, pinned cells, the edge shadow and the expansion toggle change at once', async ({
      page,
    }) => {
      expect(await durations(page)).toEqual({
        hoverRow: '0s',
        stripedHoverRow: '0s',
        childrenModeRow: '0s',
        pinnedCell: '0s',
        pinnedEdgeShadow: '0s',
        expansionToggle: '0s',
      });
    });
  });
}

test.describe('without reduced motion', () => {
  test.use({contextOptions: {reducedMotion: 'no-preference'}});
  test('row fills, pinned cells, the edge shadow and the expansion toggle keep their fade', async ({
    page,
  }) => {
    for (const [part, duration] of Object.entries(await durations(page))) {
      expect(duration, part).not.toBe('0s');
    }
  });
});
