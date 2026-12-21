// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file BottomSheetFreeformHeight.a11y.chromium.spec.ts
 * @input Built BottomSheet stories in a phone-sized Chromium
 * @output Browser evidence that a sheet given a CSS-length `height` taller
 *   than the viewport opens with its top edge and grab bar on screen, capped
 *   at 92% of the viewport, also after a resize or a rotation, and that a
 *   height below that cap keeps its length
 * @position Chromium proof of component:BottomSheet FR28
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

type Reading = {
  viewportHeight: number;
  panelTop: number;
  barTop: number;
  barBottom: number;
};

async function openWithHeight(page: Page, height: string) {
  await page.goto(
    `${storybook.origin}/iframe.html?id=core-bottomsheet--text-only&viewMode=story&args=height:${height}`,
  );
  await expect(page.locator('dialog[open]')).toBeVisible();
  await page.waitForTimeout(800); // the entrance
}

// The panel and its grab bar, as painted.
async function read(page: Page): Promise<Reading> {
  return page.evaluate(() => {
    const panel = document.querySelector<HTMLElement>(
      'dialog[open] .astryx-bottom-sheet',
    );
    if (panel == null) {
      throw new Error('no open sheet');
    }
    // The grab bar is the panel's first child, hidden from assistive
    // technology.
    const bar = panel.firstElementChild;
    if (!(bar instanceof HTMLElement)) {
      throw new Error('no grab bar');
    }
    const barBox = bar.getBoundingClientRect();
    return {
      viewportHeight: window.innerHeight,
      panelTop: panel.getBoundingClientRect().top,
      barTop: barBox.top,
      barBottom: barBox.bottom,
    };
  });
}

test.describe('a phone held sideways (844 × 390)', () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: {width: 844, height: 390},
  });

  test('a height taller than the viewport opens with its top and grab bar on screen', async ({
    page,
  }) => {
    await openWithHeight(page, '600px');
    const reading = await read(page);
    expect(reading.panelTop).toBeGreaterThanOrEqual(0);
    expect(reading.barTop).toBeGreaterThanOrEqual(0);
    expect(reading.barBottom).toBeLessThan(reading.viewportHeight);
    // Capped at 92% of the viewport, the `tall` ceiling.
    expect(
      Math.abs(
        reading.viewportHeight -
          reading.panelTop -
          reading.viewportHeight * 0.92,
      ),
    ).toBeLessThanOrEqual(1);
  });
});

test.describe('a phone held upright (390 × 844)', () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: {width: 390, height: 844},
  });

  test('a height below the cap keeps its length', async ({page}) => {
    await openWithHeight(page, '600px');
    const reading = await read(page);
    expect(
      Math.abs(reading.viewportHeight - reading.panelTop - 600),
    ).toBeLessThanOrEqual(1);
  });

  test('when the window shrinks while open, the sheet applies the cap to the new viewport', async ({
    page,
  }) => {
    await openWithHeight(page, '600px');
    await page.setViewportSize({width: 390, height: 560});
    await page.waitForTimeout(800); // the resize settles
    const reading = await read(page);
    expect(reading.viewportHeight).toBe(560);
    expect(reading.panelTop).toBeGreaterThanOrEqual(0);
    expect(reading.barTop).toBeGreaterThanOrEqual(0);
    expect(
      Math.abs(
        reading.viewportHeight -
          reading.panelTop -
          reading.viewportHeight * 0.92,
      ),
    ).toBeLessThanOrEqual(1);
  });

  test('turned sideways while open, the sheet applies the cap to the new viewport', async ({
    page,
  }) => {
    await openWithHeight(page, '600px');
    await page.setViewportSize({width: 844, height: 390});
    await page.waitForTimeout(800); // the resize settles
    const reading = await read(page);
    expect(reading.viewportHeight).toBe(390);
    expect(reading.panelTop).toBeGreaterThanOrEqual(0);
    expect(reading.barTop).toBeGreaterThanOrEqual(0);
    expect(
      Math.abs(
        reading.viewportHeight -
          reading.panelTop -
          reading.viewportHeight * 0.92,
      ),
    ).toBeLessThanOrEqual(1);
  });
});
