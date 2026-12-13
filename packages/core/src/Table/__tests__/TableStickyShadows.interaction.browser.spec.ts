// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file TableStickyShadows.interaction.browser.spec.ts
 * @input The `Core/TableStickyColumns` Pin Both Edges story in a built
 *   Storybook, scrolled in left-to-right and right-to-left pages
 * @output Proof that the edge shadows show and hide at the scroll positions
 *   they always have: at the start only the end shadow shows, in the middle
 *   both show, at the end only the start shadow shows
 * @position Chromium and WebKit check of `component:Table` FR31's edge
 *   shadows for the sticky-columns plugin; jsdom has no layout.
 */

import {expect, test, type Page} from '@astryxdesign/a11y-spec/playwright';
import {withStorybook} from '@astryxdesign/interaction-harness';

const storybook = withStorybook(test);

const WRAPPER = '.astryx-table-scroll-wrapper';

/** The wrapper's two shadow values, start then end. */
async function shadows(page: Page): Promise<[string, string]> {
  return page.evaluate(selector => {
    const wrapper = document.querySelector(selector) as HTMLElement;
    return [
      wrapper.style.getPropertyValue('--table-sticky-shadow-start'),
      wrapper.style.getPropertyValue('--table-sticky-shadow-end'),
    ] as [string, string];
  }, WRAPPER);
}

/**
 * Scrolls the wrapper to `fraction` of its scroll range from its inline
 * start, then waits two frames for the scroll to land and paint. A
 * right-to-left scroll position counts down from 0.
 */
async function scrollToFraction(page: Page, fraction: number): Promise<void> {
  await page.evaluate(
    ([selector, at]) => {
      const wrapper = document.querySelector(selector) as HTMLElement;
      const range = wrapper.scrollWidth - wrapper.clientWidth;
      const sign = getComputedStyle(wrapper).direction === 'rtl' ? -1 : 1;
      wrapper.scrollLeft = sign * Math.round(range * at);
    },
    [WRAPPER, fraction] as const,
  );
  await page.evaluate(
    async () =>
      new Promise(resolve =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      ),
  );
}

for (const direction of ['ltr', 'rtl'] as const) {
  test(`the edge shadows show at the same scroll positions on a ${direction} page: end at the start, both in the middle, start at the end`, async ({
    page,
  }) => {
    await page.goto(
      `${storybook()}/iframe.html?id=core-tablestickycolumns--pin-both-edges&viewMode=story&globals=direction:${direction}`,
    );
    const wrapper = page.locator(WRAPPER);
    await expect(wrapper).toBeVisible();
    // Fixture: the table scrolls inside the wrapper at this viewport.
    expect(
      await wrapper.evaluate(el => el.scrollWidth - el.clientWidth),
    ).toBeGreaterThan(40);

    await expect.poll(async () => shadows(page)).toEqual(['0', '1']);
    await scrollToFraction(page, 0.5);
    await expect.poll(async () => shadows(page)).toEqual(['1', '1']);
    await scrollToFraction(page, 1);
    await expect.poll(async () => shadows(page)).toEqual(['1', '0']);
    await scrollToFraction(page, 0);
    await expect.poll(async () => shadows(page)).toEqual(['0', '1']);
  });
}
