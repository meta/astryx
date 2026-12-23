// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file DividerThemePaint.a11y.browser.spec.ts
 * @input The `Core/Divider` UnpaintedThemeVariant story in a built Storybook,
 *   with theme rules for added variants injected into the page.
 * @output Real-engine proof, in Chromium and WebKit, that a theme-added
 *   variant's line draws as `subtle` while no theme paints its root, and
 *   draws nothing over a root the theme paints with a color, a gradient or a
 *   translucent color, so the root shows that paint once.
 * @position jsdom computes no invalid-at-computed-value-time `calc()`, so
 *   Divider.test.tsx only asserts the declarations.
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

// What a theme's root paint compiles to: the paint, and the private variable
// Divider's registry entry copies it to.
const THEME_CSS = `
.astryx-divider[data-variant="solid"] {background-color: rgb(200, 0, 0); --_divider-root-paint: rgb(200, 0, 0)}
.astryx-divider[data-variant="glass"] {background-color: rgba(200, 0, 0, 0.4); --_divider-root-paint: rgba(200, 0, 0, 0.4)}
.astryx-divider[data-variant="ramp"] {background-image: linear-gradient(90deg, red, blue); --_divider-root-paint: linear-gradient(90deg, red, blue)}
`;

test('a theme-added line is subtle until a theme paints the root, then draws nothing over it', async ({
  page,
}) => {
  await page.goto(
    `${storybook.origin}/iframe.html?id=core-divider--unpainted-theme-variant&viewMode=story`,
  );
  const unpainted = page.locator('[data-variant="hairline"]');
  await expect(unpainted).toBeVisible();
  await page.addStyleTag({content: THEME_CSS});
  const lines = await page.evaluate(() => {
    const line = (root: Element) =>
      getComputedStyle(root.firstElementChild as Element).backgroundColor;
    const subtle = document.querySelector('[data-variant="subtle"]');
    const hairline = document.querySelector('[data-variant="hairline"]');
    if (!subtle || !hairline) {
      throw new Error('The story lost a divider.');
    }
    const painted: Record<string, {root: string; line: string}> = {};
    for (const name of ['solid', 'glass', 'ramp']) {
      const copy = hairline.cloneNode(true) as Element;
      copy.setAttribute('data-variant', name);
      hairline.after(copy);
      painted[name] = {
        root: getComputedStyle(copy).backgroundColor,
        line: line(copy),
      };
    }
    return {subtle: line(subtle), hairline: line(hairline), painted};
  });
  const transparent = 'rgba(0, 0, 0, 0)';
  expect(lines.hairline).toBe(lines.subtle);
  expect(lines.hairline).not.toBe(transparent);
  for (const name of ['solid', 'glass', 'ramp']) {
    expect(lines.painted[name].line, name).toBe(transparent);
  }
  expect(lines.painted.glass.root).toBe('rgba(200, 0, 0, 0.4)');
});
