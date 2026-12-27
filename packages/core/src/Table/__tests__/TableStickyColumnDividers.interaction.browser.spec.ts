// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file TableStickyColumnDividers.interaction.browser.spec.ts
 * @input The `Core/TableStickyColumns` Pinned Column Dividers story in a
 *   built Storybook, scrolled sideways in left-to-right and right-to-left
 *   pages
 * @output Proof that the column divider between two pinned columns looks the
 *   same at every scroll position: no scrolled cell shows through it, in the
 *   header or in a body row
 * @position Chromium and WebKit check of the sticky-columns plugin's pinned
 *   dividers; jsdom paints nothing.
 */

import {expect, test, type Page} from '@astryxdesign/a11y-spec/playwright';
import {withStorybook} from '@astryxdesign/interaction-harness';
// @ts-expect-error -- pngjs ships no declarations; runtime support is pinned.
import {PNG} from 'pngjs';

const storybook = withStorybook(test);

// A desktop window: the interaction projects default to a phone.
test.use({isMobile: false, hasTouch: false, deviceScaleFactor: 2});

const WRAPPER = '.astryx-table-scroll-wrapper';

/**
 * The largest channel difference between two captures of one strip. Text
 * that shows through differs by well over 100; anti-aliasing by a few.
 */
function largestDifference(a: Buffer, b: Buffer): number {
  const left = PNG.sync.read(a).data;
  const right = PNG.sync.read(b).data;
  let largest = 0;
  for (let index = 0; index < left.length; index += 1) {
    largest = Math.max(largest, Math.abs(left[index] - right[index]));
  }
  return largest;
}

/** A 3 px strip centered on the divider after the first pinned column. */
async function dividerStrips(page: Page): Promise<Buffer[]> {
  const boxes = await page.evaluate(selector => {
    const wrapper = document.querySelector(selector) as HTMLElement;
    const rtl = getComputedStyle(wrapper).direction === 'rtl';
    return ['thead th', 'tbody td'].map(cellSelector => {
      const rect = (
        wrapper.querySelector(cellSelector) as HTMLElement
      ).getBoundingClientRect();
      const edge = rtl ? rect.left : rect.right;
      return {
        x: edge - 1.5,
        y: rect.top + 2,
        width: 3,
        height: rect.height - 4,
      };
    });
  }, WRAPPER);
  return Promise.all(boxes.map(async clip => page.screenshot({clip})));
}

async function scrollTo(page: Page, distance: number): Promise<void> {
  await page.evaluate(
    ([selector, at]) => {
      const wrapper = document.querySelector(selector) as HTMLElement;
      const sign = getComputedStyle(wrapper).direction === 'rtl' ? -1 : 1;
      wrapper.scrollLeft = sign * at;
    },
    [WRAPPER, distance] as const,
  );
  await page.evaluate(
    async () =>
      new Promise(resolve =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      ),
  );
}

for (const direction of ['ltr', 'rtl'] as const) {
  test(`the divider between pinned columns shows no scrolled cell on a ${direction} page`, async ({
    page,
  }) => {
    await page.setViewportSize({width: 800, height: 600});
    await page.goto(
      `${storybook()}/iframe.html?id=core-tablestickycolumns--pinned-column-dividers&viewMode=story&globals=direction:${direction}`,
    );
    await expect(page.locator(WRAPPER)).toBeVisible();
    // The reference is taken once the table has scrolled a little, when the
    // edge shadow beside the pinned columns shows.
    await scrollTo(page, 12);
    const reference = await dividerStrips(page);
    // Every few pixels, so a heading's text crosses the divider.
    for (let distance = 18; distance <= 240; distance += 6) {
      await scrollTo(page, distance);
      const strips = await dividerStrips(page);
      strips.forEach((strip, index) => {
        expect(
          largestDifference(strip, reference[index]),
          `${index === 0 ? 'header' : 'body'} divider at ${distance} px`,
        ).toBeLessThan(16);
      });
    }
  });
}
