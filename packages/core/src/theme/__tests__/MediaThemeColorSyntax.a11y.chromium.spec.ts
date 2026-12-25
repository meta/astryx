// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^packages/core/src/hooks/useAutoMediaMode ^packages/core/src/theme/MediaTheme ^apps/storybook/stories/MediaThemeAuto

/**
 * @file MediaThemeColorSyntax.a11y.chromium.spec.ts
 * @input The MediaTheme Auto "Newer Color Syntaxes" story in real Chromium, on
 *   a light and a dark page
 * @output Browser evidence that `mode="auto"` measures an `oklch()` surface
 *   and a translucent `color-mix()` one, so text on each reads at 4.5:1
 *   (WCAG 2.2 SC 1.4.3)
 * @position Browser evidence for useAutoMediaMode's color conversion; jsdom
 *   computes neither syntax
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

for (const page of ['light', 'dark'] as const) {
  for (const surface of [
    'oklch(0.2 0 0)',
    'oklch(0.97 0 0)',
    'color-mix(in oklab, black 70%, transparent)',
  ]) {
    test(`text on ${surface} reads on a ${page} page`, async ({page: tab}) => {
      await tab.goto(
        `${storybook.origin}/iframe.html?id=core-themes-mediatheme-auto--newer-color-syntaxes&viewMode=story&globals=colorMode:${page}`,
      );
      const text = tab.getByText(surface, {exact: true});
      await text.waitFor();
      const contrast = await text.evaluate(element => {
        // One canvas pixel holds the page, the surface and then the text, so
        // the browser itself composites and converts every color.
        const context = document.createElement('canvas').getContext('2d');
        if (context === null) {
          throw new Error('The page gives no 2D canvas');
        }
        const paint = (color: string) => {
          context.fillStyle = color;
          context.fillRect(0, 0, 1, 1);
          const linear = Array.from(
            context.getImageData(0, 0, 1, 1).data.slice(0, 3),
            value => {
              const c = value / 255;
              return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
            },
          );
          return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
        };
        const backgrounds: string[] = [];
        for (
          let node: Element | null = element;
          node;
          node = node.parentElement
        ) {
          backgrounds.unshift(getComputedStyle(node).backgroundColor);
        }
        const [high, low] = [
          'white',
          ...backgrounds,
          getComputedStyle(element).color,
        ]
          .map(paint)
          .slice(-2)
          .sort((a, b) => b - a);
        return (high + 0.05) / (low + 0.05);
      });
      expect(contrast).toBeGreaterThanOrEqual(4.5);
    });
  }
}
