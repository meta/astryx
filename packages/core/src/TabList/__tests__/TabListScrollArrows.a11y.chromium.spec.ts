// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^(packages/core/src/TabList/|apps/storybook/stories/TabList)

/**
 * @file TabListScrollArrows.a11y.chromium.spec.ts
 * @input The built Overflow TabList story in Chromium, as a phone (touch, no
 *   hover) and as a desktop (mouse, hover)
 * @output Real-browser proof of architecture:public-component-api INV32 for
 *   the strip's scroll arrows: an overflowing strip shows its end arrow on
 *   every device, and a press on it scrolls the strip toward its end
 * @position Accessibility spec. jsdom applies no media queries, so only a
 *   browser shows whether the arrow paints under a pointer without hover.
 */

import {expect, test} from '@astryxdesign/a11y-spec/playwright';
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

const DEVICES = {
  phone: {
    viewport: {width: 390, height: 844},
    hasTouch: true,
    isMobile: true,
  },
  desktop: {viewport: {width: 480, height: 800}},
} as const;

for (const [device, options] of Object.entries(DEVICES)) {
  test(`on a ${device}, an overflowing strip shows its end arrow, and a press on it scrolls the strip`, async ({
    browser,
  }) => {
    const context = await browser.newContext(options);
    const page = await context.newPage();
    try {
      await page.goto(
        `${storybook.origin}/iframe.html?id=core-tablist--overflow&viewMode=story`,
      );
      const arrow = page.locator('.astryx-tab-scroll-button').last();
      await arrow.waitFor({state: 'attached'});
      const hover = await page.evaluate(
        () => matchMedia('(hover: hover)').matches,
      );
      expect(hover, 'the device can hover').toBe(device === 'desktop');
      await expect(arrow).toBeVisible();

      const scrolled = async () =>
        page.evaluate(() => {
          let scroller = document.querySelector('.astryx-tab-strip');
          while (
            scroller != null &&
            scroller.scrollWidth <= scroller.clientWidth + 1
          ) {
            scroller = scroller.parentElement;
          }
          if (scroller == null) {
            throw new Error('The strip does not overflow');
          }
          return Math.abs(scroller.scrollLeft);
        });
      const before = await scrolled();
      if (device === 'phone') {
        await arrow.tap();
      } else {
        await arrow.click();
      }
      await expect.poll(scrolled).toBeGreaterThan(before);
    } finally {
      await context.close();
    }
  });
}
