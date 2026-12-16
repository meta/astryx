// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file LayerFixedRtl.interaction.browser.spec.ts
 * @input The Core/Layer FixedMode story: a left-to-right layer on a
 *   left-to-right and on a right-to-left document, and a right-to-left layer
 *   on a right-to-left document, each in a horizontal and in both vertical
 *   writing modes
 * @output Proves a fixed-mode layer is drawn at the `x` and `y` it is given
 *   in each case: its box starts at its inline `left` and `top`
 * @position Interaction proof for useLayer's fixed mode, in Chromium and
 *   WebKit
 */

import {expect, test, type Page} from '@astryxdesign/a11y-spec/playwright';
import {openStory, withStorybook} from '@astryxdesign/interaction-harness';

const storybook = withStorybook(test);

test.use({
  viewport: {width: 1280, height: 800},
  isMobile: false,
  hasTouch: false,
});

const AREA_TEXT = 'Click anywhere in this area to show a fixed-position layer';

type WritingMode = 'horizontal-tb' | 'vertical-rl' | 'vertical-lr';

// Sets the document's direction, and the writing mode of the area the layer
// renders in. A vertical writing mode sizes the area by its text, so the area
// gets a fixed width, held at the page's left edge in either direction. So
// the click lands at the same viewport point in every case.
async function setUp(page: Page, dir: 'ltr' | 'rtl', writingMode: WritingMode) {
  await page.evaluate(
    ({direction, mode, text}) => {
      document.documentElement.dir = direction;
      const label = [...document.querySelectorAll('#storybook-root *')].find(
        element => element.textContent === text,
      );
      const area = label?.parentElement;
      if (area == null) {
        throw new Error('The click area is missing.');
      }
      area.style.writingMode = mode;
      area.style.width = '600px';
      area.style.setProperty('margin-left', '0');
      area.style.setProperty('margin-right', 'auto');
    },
    {direction: dir, mode: writingMode, text: AREA_TEXT},
  );
}

// Opens the fixed layer near the area's top-left corner, far from the
// viewport's right edge and from its center, where a layer the browser
// moves would land.
async function placement(page: Page) {
  const area = page.getByText(AREA_TEXT).locator('xpath=..');
  const box = await area.boundingBox();
  if (box == null) {
    throw new Error('The click area has no box.');
  }
  await page.mouse.click(box.x + 40, box.y + 40);
  const layer = page.locator('[popover]:popover-open');
  await expect(layer).toHaveCount(1);
  return layer.evaluate(element => {
    const host = element as HTMLElement;
    const drawn = host.getBoundingClientRect();
    return {
      left: parseFloat(host.style.left),
      top: parseFloat(host.style.top),
      drawnLeft: drawn.left,
      drawnTop: drawn.top,
      direction: getComputedStyle(host).direction,
      writingMode: getComputedStyle(host).writingMode,
    };
  });
}

async function openFixedModeStory(page: Page, host: 'ltr' | 'rtl') {
  if (host === 'rtl') {
    // Storybook's direction global sets the story's `dir`; openStory has no
    // globals.
    await page.goto(
      `${storybook()}/iframe.html?id=core-layer--fixed-mode&viewMode=story&globals=direction:rtl`,
    );
    await page.locator('#storybook-root > *').first().waitFor();
    await page.evaluate(async () => {
      await document.fonts.ready;
      await new Promise<void>(resolve =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      );
    });
  } else {
    await openStory(page, storybook(), 'core-layer--fixed-mode');
  }
}

// The document's direction and the layer's own direction. Storybook keeps a
// story left to right when only the document flips, so a right-to-left layer
// needs the story's direction too.
for (const [doc, host] of [
  ['ltr', 'ltr'],
  ['rtl', 'ltr'],
  ['rtl', 'rtl'],
] as const) {
  for (const writingMode of [
    'horizontal-tb',
    'vertical-rl',
    'vertical-lr',
  ] as const) {
    test(`a ${host} fixed-mode layer is drawn at its coordinates on a ${doc} document, in ${writingMode}`, async ({
      page,
    }) => {
      await openFixedModeStory(page, host);
      await setUp(page, doc, writingMode);
      const placed = await placement(page);
      expect(placed.direction).toBe(host);
      expect(placed.writingMode).toBe(writingMode);
      expect(placed.left).toBeLessThan(200);
      expect(placed.drawnLeft).toBeCloseTo(placed.left, 0);
      expect(placed.drawnTop).toBeCloseTo(placed.top, 0);
    });
  }
}
