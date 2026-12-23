// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^(packages/core/src/Table/|packages/core/src/Card/|apps/storybook/stories/TableVirtualization\.stories)

/**
 * @file TableWindowedFallback.a11y.chromium.spec.ts
 * @input The built stories of a Table asked to window that falls back (wrapped
 *   text), inside a 400px Card and, with infinite loading, in that Card and
 *   in a parent with no height, in Chromium
 * @output Evidence that the fallback renders every row inside the Card's
 *   height, in a scroll region that still scrolls, instead of past the Card;
 *   and that a fallback with infinite loading loads only when its Load more
 *   row reaches the browser viewport
 * @position Real-engine proof for the fallback's block size; jsdom has no layout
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

test('a Table that falls back keeps the Card height and scrolls inside it', async ({
  page,
}) => {
  await page.goto(
    `${storybook.origin}/iframe.html?id=core-table-virtualization--fallback-in-sized-card&viewMode=story`,
  );
  const table = page.getByRole('table');
  await expect(table).toBeVisible();
  const fit = await table.evaluate(el => {
    const region = el.closest('[role="group"]') as HTMLElement;
    const card = region.parentElement as HTMLElement;
    const r = region.getBoundingClientRect();
    const c = card.getBoundingClientRect();
    const rows = Array.from(el.querySelectorAll('tbody > tr')).filter(
      row => row.getAttribute('aria-hidden') !== 'true',
    ).length;
    return {
      top: r.top - c.top,
      bottom: c.bottom - r.bottom,
      cardHeight: c.height,
      scrolls: region.scrollHeight > region.clientHeight + 1,
      rows,
    };
  });
  // Every row renders, and the region still ends at the Card's bottom edge.
  expect(fit.rows).toBe(2000);
  expect(fit.cardHeight).toBeCloseTo(400, 0);
  expect(Math.abs(fit.top - fit.bottom)).toBeLessThanOrEqual(1);
  expect(fit.scrolls).toBe(true);
});

// Records the loading sentinel's entries, which sit just before Load more.
async function recordSentinelEntries(page: Page) {
  await page.addInitScript(() => {
    const Native = window.IntersectionObserver;
    const entries: {hasRoot: boolean; isIntersecting: boolean}[] = [];
    Object.defineProperty(window, '__sentinelEntries', {value: entries});
    window.IntersectionObserver = class extends Native {
      constructor(
        callback: IntersectionObserverCallback,
        options?: IntersectionObserverInit,
      ) {
        super((list, observer) => {
          for (const entry of list) {
            if (entry.target.nextElementSibling instanceof HTMLButtonElement) {
              entries.push({
                hasRoot: options?.root != null,
                isIntersecting: entry.isIntersecting,
              });
            }
          }
          callback(list, observer);
        }, options);
      }
    };
  });
  return async () =>
    page.evaluate(
      () =>
        (
          window as unknown as {
            __sentinelEntries: {hasRoot: boolean; isIntersecting: boolean}[];
          }
        ).__sentinelEntries,
    );
}

for (const {story, where} of [
  {
    story: 'fallback-loading-in-unsized-parent',
    where: 'a parent with no height',
  },
  {story: 'fallback-loading-in-sized-card', where: 'a 400px Card'},
]) {
  test(`a Table that falls back in ${where} loads only when its Load more row reaches the viewport`, async ({
    page,
  }) => {
    const sentinelEntries = await recordSentinelEntries(page);
    await page.setViewportSize({width: 1280, height: 720});
    await page.goto(
      `${storybook.origin}/iframe.html?id=core-table-virtualization--${story}&viewMode=story`,
    );
    const rows = page.locator('#storybook-root tbody > tr');
    const loadMore = page.getByRole('button', {name: 'Load more'});
    await expect(rows).toHaveCount(20);
    await expect
      .poll(async () => (await sentinelEntries()).length)
      .toBeGreaterThan(0);
    // The browser viewport decides, clipped by any scroll area around the
    // sentinel: the Load more row is out of view, so nothing loads at mount.
    expect((await sentinelEntries())[0]).toEqual({
      hasRoot: false,
      isIntersecting: false,
    });
    await expect(loadMore).not.toHaveAttribute('aria-busy', 'true');
    await expect(rows).toHaveCount(20);
    // Reaching the Load more row loads the next page.
    await loadMore.scrollIntoViewIfNeeded();
    await expect(rows).toHaveCount(40);
  });
}
