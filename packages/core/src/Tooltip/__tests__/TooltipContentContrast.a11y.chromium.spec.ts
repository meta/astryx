// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^packages/core/src/theme/ ^packages/themes/

/**
 * @file TooltipContentContrast.a11y.chromium.spec.ts
 * @input The built `Core/Tooltip` RichContent story in every shipped theme,
 *   light and dark: a plain string, the docs' `Text` example, default and
 *   secondary `Text`, an icon with text, bare text mixed with an element,
 *   inline `Code`, and accent `Text` beside a `Kbd`,
 *   each in an open tooltip
 * @output Chromium proof that text in a tooltip, inline Code included, meets
 *   WCAG AA (4.5:1) and an icon meets 3:1 against what it paints on, and that
 *   all of a tooltip's text outside inline code takes one color
 * @position The content takes the inverted surface's media side, and its
 *   text roles take that side's one text color. The surface does not restyle
 *   an inline code chip, so code text is left out of the one-color check.
 *   Only a real engine resolves the theme tokens and the painted surface, so
 *   the measure runs in a browser.
 *
 * SYNC: Fixture lives in /apps/storybook/stories/Tooltip.stories.tsx
 *   (RichContent).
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

const STORY = 'core-tooltip--rich-content';
// 'none' is Core's base tokens with no theme.
// 'none-root-mode' is Core's base tokens with the page mode on
// `<html data-theme>`; 'none' sets only the frame's `color-scheme`.
const SHIPPED_THEMES = [
  'none',
  'none-root-mode',
  'butter',
  'chocolate',
  'gothic',
  'matcha',
  'neutral',
  'stone',
  'y2k',
];
const MODES = ['light', 'dark'];

/**
 * Open the story in a theme and mode. Storybook's frame without a theme sets
 * only an inline `color-scheme`; 'none-root-mode' also names the mode on
 * `<html data-theme>`, as Core's reset reads it.
 */
async function openRichContent(
  page: Page,
  theme: string,
  mode: string,
): Promise<void> {
  const globalTheme = theme === 'none-root-mode' ? 'none' : theme;
  await page.goto(
    `${storybook.origin}/iframe.html?id=${STORY}&viewMode=story&globals=astryxTheme:${globalTheme};colorMode:${mode}`,
  );
  if (theme === 'none-root-mode') {
    await page.evaluate(pageMode => {
      document.documentElement.setAttribute('data-theme', pageMode);
    }, mode);
  }
}

/**
 * Each tooltip's text runs and icons that fall below their minimum: 4.5:1 for
 * text, 3:1 for an icon. The measure uses the painted surface behind the
 * content and the color each part draws with, opacity included.
 */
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
    for (const tooltip of document.querySelectorAll('[role="tooltip"]')) {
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

for (const theme of SHIPPED_THEMES) {
  test(`tooltip text reaches 4.5:1 and icons 3:1 in ${theme}, light and dark`, async ({
    page,
  }) => {
    const failures: string[] = [];
    for (const mode of MODES) {
      await openRichContent(page, theme, mode);
      // Measure at rest, not during the entrance fade.
      await holdMotionStill(page);
      await expect(page.getByRole('tooltip')).toHaveCount(9);
      await expect(page.getByText('Body text')).toBeVisible();
      await page.evaluate(async () => {
        await document.fonts.ready;
        await new Promise(resolve =>
          requestAnimationFrame(() => requestAnimationFrame(resolve)),
        );
      });
      failures.push(
        ...(await lowContrastParts(page)).map(failure => `${mode}: ${failure}`),
      );
    }
    expect(failures).toEqual([]);
  });
}

for (const theme of SHIPPED_THEMES) {
  test(`all tooltip text outside inline code takes one color in ${theme}, light and dark`, async ({
    page,
  }) => {
    const mismatches: string[] = [];
    for (const mode of MODES) {
      await openRichContent(page, theme, mode);
      // Measure at rest, not during the entrance fade.
      await holdMotionStill(page);
      await expect(page.getByRole('tooltip')).toHaveCount(9);
      const found = await page.evaluate(() => {
        const out: string[] = [];
        for (const tooltip of document.querySelectorAll('[role="tooltip"]')) {
          const colors = new Map<string, string>();
          const walker = document.createTreeWalker(
            tooltip,
            NodeFilter.SHOW_TEXT,
          );
          for (let node = walker.nextNode(); node; node = walker.nextNode()) {
            const text = node.textContent?.trim();
            const element = node.parentElement;
            if (!text || element == null || element.closest('code')) {
              continue;
            }
            colors.set(text, getComputedStyle(element).color);
          }
          if (new Set(colors.values()).size > 1) {
            out.push(JSON.stringify(Object.fromEntries(colors)));
          }
        }
        return out;
      });
      mismatches.push(...found.map(mismatch => `${mode}: ${mismatch}`));
    }
    expect(mismatches).toEqual([]);
  });
}
