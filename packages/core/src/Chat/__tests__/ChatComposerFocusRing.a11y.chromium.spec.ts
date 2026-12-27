// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^packages/core/src/Chat/ChatComposer ^packages/core/src/Field/inputStyles ^packages/core/src/utils/focusOutline ^apps/storybook/stories/ChatComposer

/**
 * @file ChatComposerFocusRing.a11y.chromium.spec.ts
 * @input The built ChatComposer "Flat" and "Simplest" stories in real
 *   Chromium, focus moved into the editor with Tab or a click, in default
 *   and forced colors
 * @output Browser evidence for `architecture:interaction-modality` INV3:
 *   keyboard focus in the editor shows exactly one focus indicator, the
 *   shared ring on the body; keyboard focus on Send shows only Send's ring;
 *   and pointer focus shows no outline
 * @position Regression proof for the flat body, whose inset focus ring
 *   stands down under keyboard focus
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

const EDITOR = '#storybook-root [contenteditable="true"]';

async function open(
  page: Page,
  story: string,
  forcedColors: 'active' | 'none',
) {
  await page.setViewportSize({width: 640, height: 360});
  await page.emulateMedia({forcedColors});
  await page.goto(
    `${storybook.origin}/iframe.html?id=core-chatcomposer--${story}&viewMode=story`,
  );
  await page.locator(EDITOR).waitFor();
}

/** Presses Tab from the page until the editor has focus. */
async function tabToEditor(page: Page) {
  await page.mouse.click(4, 350);
  for (let stop = 0; stop < 8; stop += 1) {
    await page.keyboard.press('Tab');
    const isEditorFocused = await page
      .locator(EDITOR)
      .evaluate(editor => editor === document.activeElement);
    if (isEditorFocused) {
      return;
    }
  }
  throw new Error('Tab never reached the editor');
}

/**
 * Every focus indicator under the story root: an outline that paints, or an
 * inset box-shadow ring (no offset, no blur, a spread of 1px or more, and a
 * color that is not fully transparent).
 */
async function focusIndicators(page: Page): Promise<string[]> {
  // The focus styles transition, so read them once they settle.
  await page.evaluate(async () => {
    await Promise.all(
      document.getAnimations().map(async animation => animation.finished),
    );
  });
  return page.evaluate(() => {
    const out: string[] = [];
    for (const element of document.querySelectorAll('#storybook-root *')) {
      const box = element.getBoundingClientRect();
      if (box.width <= 1 || box.height <= 1) {
        continue;
      }
      const style = getComputedStyle(element);
      const name = element.tagName.toLowerCase();
      if (
        style.outlineStyle !== 'none' &&
        Number.parseFloat(style.outlineWidth) > 0
      ) {
        out.push(`${name} outline`);
      }
      if (style.boxShadow === 'none') {
        continue;
      }
      for (const shadow of style.boxShadow.split(/,(?![^(]*\))/)) {
        const ring = shadow.match(
          /^\s*(.*?)\s+0px 0px 0px ([\d.]+)px inset\s*$/,
        );
        const isTransparent =
          ring != null && /rgba\([^)]*,\s*0\)|transparent/.test(ring[1]);
        if (ring != null && Number(ring[2]) >= 1 && !isTransparent) {
          out.push(`${name} inset ring`);
        }
      }
    }
    return out;
  });
}

for (const story of ['flat', 'simplest']) {
  for (const forcedColors of ['none', 'active'] as const) {
    const colors =
      forcedColors === 'active' ? 'forced colors' : 'default colors';

    test(`${story}, ${colors}: keyboard focus in the editor shows one indicator`, async ({
      page,
    }) => {
      await open(page, story, forcedColors);
      await tabToEditor(page);

      expect(await focusIndicators(page)).toEqual(['div outline']);
    });

    test(`${story}, ${colors}: pointer focus in the editor shows no outline`, async ({
      page,
    }) => {
      await open(page, story, forcedColors);
      await page.locator(EDITOR).click();

      const indicators = await focusIndicators(page);
      expect(indicators.filter(item => item.endsWith('outline'))).toEqual([]);
      expect(indicators.length).toBeLessThanOrEqual(1);
    });

    test(`${story}, ${colors}: keyboard focus on Send shows one indicator`, async ({
      page,
    }) => {
      await open(page, story, forcedColors);
      await page.locator(EDITOR).click();
      await page.keyboard.type('Hi');
      await page.keyboard.press('Tab');

      await expect(
        page.locator('#storybook-root button:focus-visible'),
      ).toHaveCount(1);
      expect(await focusIndicators(page)).toEqual(['button outline']);
    });
  }
}
