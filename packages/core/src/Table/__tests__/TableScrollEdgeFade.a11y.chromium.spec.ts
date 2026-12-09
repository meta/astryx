// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y release-only

/**
 * @file TableScrollEdgeFade.a11y.chromium.spec.ts
 * @input Built responsive Table story in real Chromium, with a touch pointer
 * @output Browser evidence that a table viewport, which shows its native
 *   scrollbar, takes no edge fade under a touch pointer, in LTR and RTL, as
 *   under a fine pointer (TableScrollEdgeFadeScrollbar)
 * @position Table integration proof that the edge fade is the same on every
 *   device (architecture:public-component-api INV32)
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

// A phone: the pointer under which the fade used to apply.
test.use({hasTouch: true, isMobile: true});

let storybook: StaticServer;
test.beforeAll(async () => {
  storybook = await serveStorybook(
    process.env.ASTRYX_STORYBOOK_DIR ?? DEFAULT_STORYBOOK_DIR,
  );
});
test.afterAll(async () => {
  await storybook?.close();
});

async function overflowingTable(
  page: Page,
  direction: 'ltr' | 'rtl' = 'ltr',
): Promise<Locator> {
  await page.goto(
    `${storybook.origin}/iframe.html?id=core-table--responsive-scroll&viewMode=story&globals=direction:${direction}`,
  );
  const viewport = page.locator('.astryx-table-scroll-wrapper').first();
  await expect(viewport).toHaveAttribute('data-scrollable-inline', 'true');
  return viewport;
}

async function maskOf(viewport: Locator): Promise<string> {
  return viewport.evaluate(element => getComputedStyle(element).maskImage);
}

async function scrollTo(viewport: Locator, edge: 'start' | 'middle' | 'end') {
  await viewport.evaluate((element: HTMLElement, where) => {
    const max = element.scrollWidth - element.clientWidth;
    const rtl = getComputedStyle(element).direction === 'rtl';
    const offset = where === 'start' ? 0 : where === 'end' ? max : max / 2;
    element.scrollLeft = rtl ? -offset : offset;
  }, edge);
}

for (const dir of ['ltr', 'rtl'] as const) {
  test(`${dir}: no edge of an overflowing table fades under a touch pointer`, async ({
    page,
  }) => {
    const viewport = await overflowingTable(page, dir);
    expect(
      await viewport.evaluate(element => getComputedStyle(element).direction),
    ).toBe(dir);
    for (const edge of ['start', 'middle', 'end'] as const) {
      await scrollTo(viewport, edge);
      // A fade would show at this edge on a phone and not on a desktop.
      expect(await maskOf(viewport), `mask at the ${edge}`).toBe('none');
    }
  });
}
