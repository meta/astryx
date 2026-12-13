// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file TableReducedMotion.a11y.chromium.spec.ts
 * @input Built Core/Table, Core/Table virtualization, Core/TableStickyColumns
 *   and Core/TableRowExpansion stories in real Chromium, with reduced motion
 *   on a fine and a touch pointer, and without it
 * @output Browser evidence that each of a row's hover fills (hover only,
 *   striped, a windowed striped row, children mode), a pinned cell's copy of
 *   it (its `::before`) and the expansion toggle's color change at once under
 *   reduced motion; that the pinned edge shadow (its `::after`) changes at
 *   once on a fine pointer and keeps its short fade on touch; and that all
 *   keep their fade without reduced motion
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
    options: {
      contextOptions: BrowserContextOptions;
      hasTouch?: boolean;
      isMobile?: boolean;
    };
    // The edge shadow is not a hover color: on a coarse pointer it keeps
    // its short cross-fade (design:reduced-motion DR2).
    shadow: string;
  }
> = {
  'reduced motion, fine pointer': {
    options: {contextOptions: {reducedMotion: 'reduce'}},
    shadow: '0s',
  },
  'reduced motion, touch pointer': {
    options: {
      contextOptions: {reducedMotion: 'reduce'},
      hasTouch: true,
      isMobile: true,
    },
    shadow: '0.15s',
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
    // One row of each of TableRow's three hover styles: hover only; striped
    // (a striped table's rows when its rows do not window); and an odd row
    // of a striped table whose rows window.
    hoverRow: await read('core-table--custom-cell-renderer', row, 0),
    stripedHoverRow: await read('core-table--striped-with-hover', row, 1),
    windowedStripedHoverRow: await read(
      'core-table-virtualization--striped-hover-windowing',
      'tbody tr[data-table-logical-index="1"]',
    ),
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

for (const [name, {options, shadow}] of Object.entries(motions)) {
  test.describe(name, () => {
    test.use(options);
    test('row fills, pinned cells and the expansion toggle change at once, and the edge shadow follows the pointer', async ({
      page,
    }) => {
      expect(await durations(page)).toEqual({
        hoverRow: '0s',
        stripedHoverRow: '0s',
        windowedStripedHoverRow: '0s',
        childrenModeRow: '0s',
        pinnedCell: '0s',
        pinnedEdgeShadow: shadow,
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
