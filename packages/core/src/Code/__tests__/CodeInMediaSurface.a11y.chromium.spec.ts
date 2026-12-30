// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^packages/core/src/theme/ ^packages/themes/
/**
 * @file CodeInMediaSurface.a11y.chromium.spec.ts
 * @input The built `Core/Code` InMediaSurface and InToast stories in every shipped theme and
 *   Core's base tokens, light and dark: default and `color="inherit"` inline
 *   code in Text on an inverted surface
 * @output Chromium proof that each text part on the media surface, the code
 *   chips included, meets WCAG AA (4.5:1) against what it paints on
 * @position A media surface does not restyle the inline code chip; inherited
 *   code text there takes the chip's own primary text.
 *
 * SYNC: Fixture lives in /apps/storybook/stories/Code.stories.tsx
 *   (InMediaSurface, InToast, MediaSurfaceHoverScope).
 */
import {expect, test, type Page} from '@astryxdesign/a11y-spec/playwright';
import {holdMotionStill} from '@astryxdesign/a11y-spec/chromium';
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

// A plain media surface, and a Toast, whose card applies its side itself.
const STORIES = ['core-code--in-media-surface', 'core-code--in-toast'];
// 'none' is Core's base tokens with no theme.
const SHIPPED_THEMES = [
  'none',
  'butter',
  'chocolate',
  'gothic',
  'matcha',
  'neutral',
  'stone',
  'y2k',
];
const MODES = ['light', 'dark'];

/** Each text part on a media surface that falls below 4.5:1. */
async function lowContrastParts(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const canvas = document.createElement('canvas').getContext('2d', {
      willReadFrequently: true,
    }) as CanvasRenderingContext2D;
    type Rgba = [number, number, number, number];
    const rgba = (color: string): Rgba => {
      canvas.clearRect(0, 0, 1, 1);
      canvas.fillStyle = color;
      canvas.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = canvas.getImageData(0, 0, 1, 1).data;
      return [r, g, b, a / 255];
    };
    const over = (top: Rgba, under: Rgba): Rgba => {
      const a = top[3] + under[3] * (1 - top[3]);
      const mix = (i: number) =>
        a === 0
          ? 0
          : (top[i] * top[3] + under[i] * under[3] * (1 - top[3])) / a;
      return [mix(0), mix(1), mix(2), a];
    };
    const luminance = ([r, g, b]: Rgba) => {
      const linear = (v: number) => {
        const c = v / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
    };
    const ratio = (a: Rgba, b: Rgba) => {
      const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
      return (high + 0.05) / (low + 0.05);
    };
    const backdropOf = (element: Element): Rgba => {
      const chain: Element[] = [];
      for (
        let node: Element | null = element;
        node;
        node = node.parentElement
      ) {
        chain.unshift(node);
      }
      let background: Rgba = [255, 255, 255, 1];
      for (const node of chain) {
        background = over(
          rgba(getComputedStyle(node).backgroundColor),
          background,
        );
      }
      return background;
    };
    const drawnColor = (element: Element, color: string, background: Rgba) => {
      let opacity = 1;
      for (
        let node: Element | null = element;
        node;
        node = node.parentElement
      ) {
        opacity *= Number(getComputedStyle(node).opacity);
      }
      const ink = rgba(color);
      return over([ink[0], ink[1], ink[2], ink[3] * opacity], background);
    };

    const failures: string[] = [];
    for (const tooltip of document.querySelectorAll('[data-astryx-media]')) {
      const walker = document.createTreeWalker(tooltip, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const text = node.textContent?.trim();
        const element = node.parentElement;
        if (!text || element == null) {
          continue;
        }
        const background = backdropOf(element);
        const drawn = drawnColor(
          element,
          getComputedStyle(element).color,
          background,
        );
        const found = ratio(drawn, background);
        if (found < 4.5) {
          failures.push(`text "${text}": ${found.toFixed(2)}:1`);
        }
      }
      for (const icon of tooltip.querySelectorAll('svg')) {
        const background = backdropOf(icon);
        const style = getComputedStyle(icon);
        const paint =
          style.fill !== 'none' && !style.fill.startsWith('url(')
            ? style.fill
            : style.stroke !== 'none'
              ? style.stroke
              : style.color;
        const drawn = drawnColor(icon, paint, background);
        const found = ratio(drawn, background);
        if (found < 3) {
          failures.push(`icon: ${found.toFixed(2)}:1`);
        }
      }
    }
    return failures;
  });
}

for (const story of STORIES) {
  for (const theme of SHIPPED_THEMES) {
    test(`inline code reaches 4.5:1 in ${story} in ${theme}, light and dark`, async ({
      page,
    }) => {
      const failures: string[] = [];
      for (const mode of MODES) {
        await page.goto(
          `${storybook.origin}/iframe.html?id=${story}&viewMode=story&globals=astryxTheme:${theme};colorMode:${mode}`,
        );
        await holdMotionStill(page);
        // A Toast's live region repeats its text, so wait on the code itself.
        await expect(
          page.locator('code', {hasText: 'pnpm test'}),
        ).toBeVisible();
        failures.push(
          ...(await lowContrastParts(page)).map(
            failure => `${mode}: ${failure}`,
          ),
        );
      }
      expect(failures).toEqual([]);
    });
  }
}

test('a hover elsewhere on a media surface leaves the hover styles inside it unchanged', async ({
  page,
}) => {
  await page.goto(
    `${storybook.origin}/iframe.html?id=core-code--media-surface-hover-scope&viewMode=story&globals=colorMode:light`,
    {waitUntil: 'load'},
  );
  const drawer = page.locator('[data-evidence="drawer"]');
  await drawer.getByRole('button', {name: /^Collapse/}).waitFor();
  const paints = async () =>
    drawer.getByRole('button', {name: /^Collapse/}).evaluate(toggle =>
      [toggle, ...toggle.querySelectorAll('*')].map(element => {
        const style = getComputedStyle(element);
        return `${style.color} ${style.backgroundColor}`;
      }),
    );
  await page.mouse.move(0, 0);
  const atRest = await paints();
  await page.locator('[data-evidence="elsewhere"]').hover();
  // Wait out the handle's color transition before reading it.
  await page.evaluate(async () =>
    Promise.all(
      document.getAnimations().map(async animation => animation.finished),
    ),
  );
  expect(await paints()).toEqual(atRest);
});
