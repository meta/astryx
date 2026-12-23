// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file DividerThemePaint.a11y.browser.spec.ts
 * @input The `Core/Divider` UnpaintedThemeVariant story in a built Storybook,
 *   with theme rules for added variants injected into the page.
 * @output Real-engine proof, in Chromium and WebKit, that a theme-added
 *   variant's line paints the same screen pixels as the `subtle` line while
 *   no theme paints its root (at device scale 1 and 2, light and dark, on a
 *   white and a dark background), and draws nothing over a root the theme
 *   paints with a color, a translucent color or a gradient. A plain line in
 *   the label of a painted divider still draws.
 * @position jsdom paints nothing, so Divider.test.tsx only asserts the
 *   declarations.
 */

import {
  expect,
  keepRequestsLocal,
  test,
  type Page,
} from '@astryxdesign/a11y-spec/playwright';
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

// A taller line, so the sampled row is never a blended edge row.
const TALL_LINES = '.astryx-divider > div:empty {height: 4px !important}';

async function openStory(page: Page, mode: 'light' | 'dark') {
  await page.goto(
    `${storybook.origin}/iframe.html?id=core-divider--unpainted-theme-variant&viewMode=story&globals=colorMode:${mode};astryxTheme:neutral;direction:ltr`,
  );
  await expect(page.locator('[data-variant="hairline"]').first()).toBeVisible();
}

/** The colors of one line's middle device-pixel row, as painted. */
async function paintedRow(page: Page, variant: string) {
  const line = page.locator(`[data-variant="${variant}"] > div:empty`).first();
  const png = await line.screenshot({animations: 'disabled'});
  return page.evaluate(async base64 => {
    const image = new Image();
    image.src = `data:image/png;base64,${base64}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('No 2D canvas.');
    }
    context.drawImage(image, 0, 0);
    const row = Math.floor(image.height / 2);
    const {data} = context.getImageData(0, row, image.width, 1);
    const colors = new Set<string>();
    for (let i = 0; i < data.length; i += 4) {
      colors.add(`${data[i]},${data[i + 1]},${data[i + 2]},${data[i + 3]}`);
    }
    return [...colors];
  }, png.toString('base64'));
}

for (const deviceScaleFactor of [1, 2]) {
  for (const mode of ['light', 'dark'] as const) {
    for (const background of ['#ffffff', '#111111']) {
      test(`an unpainted theme-added line paints the subtle line's pixels (scale ${deviceScaleFactor}, ${mode}, on ${background})`, async ({
        browser,
      }) => {
        const context = await browser.newContext({
          deviceScaleFactor,
          colorScheme: mode,
          viewport: {width: 480, height: 320},
        });
        try {
          await keepRequestsLocal(context);
          const page = await context.newPage();
          await openStory(page, mode);
          await page.addStyleTag({content: TALL_LINES});
          await page.evaluate(color => {
            const stack = document.querySelector(
              '[data-variant="hairline"]',
            )?.parentElement;
            if (!stack) {
              throw new Error('The story lost its dividers.');
            }
            stack.style.background = color;
          }, background);
          const subtle = await paintedRow(page, 'subtle');
          const hairline = await paintedRow(page, 'hairline');
          expect(subtle).toHaveLength(1);
          expect(hairline).toEqual(subtle);
        } finally {
          await context.close();
        }
      });
    }
  }
}

test('a theme-added line draws nothing over a root the theme paints', async ({
  page,
}) => {
  await openStory(page, 'light');
  await page.addStyleTag({content: THEME_CSS});
  const painted = await page.evaluate(() => {
    const hairline = document.querySelector('[data-variant="hairline"]');
    if (!hairline) {
      throw new Error('The story lost its divider.');
    }
    const result: Record<string, {root: string; line: string}> = {};
    for (const name of ['solid', 'glass', 'ramp']) {
      const copy = hairline.cloneNode(true) as Element;
      copy.setAttribute('data-variant', name);
      hairline.after(copy);
      result[name] = {
        root: getComputedStyle(copy).backgroundColor,
        line: getComputedStyle(copy.firstElementChild as Element)
          .backgroundColor,
      };
    }
    return result;
  });
  for (const name of ['solid', 'glass', 'ramp']) {
    expect(painted[name].line, name).toBe('rgba(0, 0, 0, 0)');
  }
  expect(painted.glass.root).toBe('rgba(200, 0, 0, 0.4)');
});

test("a theme-added line in a painted divider's label draws its line", async ({
  page,
}) => {
  await openStory(page, 'light');
  await page.addStyleTag({content: THEME_CSS});
  const lines = await page.evaluate(() => {
    const lineOf = (selector: string) => {
      const root = document.querySelector(selector);
      if (!root?.firstElementChild) {
        throw new Error(`The story lost ${selector}.`);
      }
      return getComputedStyle(root.firstElementChild).backgroundColor;
    };
    return {
      outer: lineOf('[data-variant="solid"]'),
      inLabel: lineOf('[data-testid="label-hairline"]'),
      plain: lineOf('[data-variant="hairline"]'),
    };
  });
  expect(lines.outer).toBe('rgba(0, 0, 0, 0)');
  expect(lines.inLabel).not.toBe('rgba(0, 0, 0, 0)');
  expect(lines.inLabel).toBe(lines.plain);
});
