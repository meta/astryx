// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^(packages/lab/src/TableHeatmap/|apps/storybook/stories/TableHeatmapColumns\.stories\.tsx$)

/**
 * @file TableHeatmapContrast.a11y.chromium.spec.ts
 * @input The built Lab/TableHeatmapColumns stories in real Chromium
 * @output Evidence that every heat cell's text reaches 4.5:1 on the color
 *   the cell shows, in light and dark mode, in a selected row, in a pinned
 *   column and in a windowed table whose cells truncate, with Core's base
 *   tokens and the shipped Storybook themes
 * @position Browser binding for the heat cell contrast. The text color and
 *   the band come from resolved theme tokens, and a pinned cell paints the
 *   row's state on a layer over its base, so only a real engine shows the
 *   color a person sees.
 */

import {expect, test, type Page} from '@astryxdesign/a11y-spec/playwright';
import {
  DEFAULT_STORYBOOK_DIR,
  serveStorybook,
  type StaticServer,
} from '@astryxdesign/a11y-spec/storybook';

const MIN_CONTRAST = 4.5;

let storybook: StaticServer;
test.beforeAll(async () => {
  storybook = await serveStorybook(
    process.env.ASTRYX_STORYBOOK_DIR ?? DEFAULT_STORYBOOK_DIR,
  );
});
test.afterAll(async () => {
  await storybook?.close();
});

interface HeatCellReading {
  readonly text: string;
  readonly background: string;
  readonly ratio: number;
  readonly isSelected: boolean;
}

async function openStory(
  page: Page,
  story: string,
  globals: string,
  theme = 'none',
): Promise<void> {
  await page.goto(
    `${storybook.origin}/iframe.html?id=lab-tableheatmapcolumns--${story}&viewMode=story&globals=${globals};astryxTheme:${theme}`,
    {waitUntil: 'load'},
  );
  await page.locator('#storybook-root tbody td').first().waitFor();
}

/**
 * Each heat cell's contrast: the color of the element that holds its text
 * against the cell's background, with the layer a pinned cell paints over it
 * (`::before`) composited on top.
 */
async function readHeatCells(page: Page): Promise<HeatCellReading[]> {
  return page.evaluate(() => {
    const parse = (value: string): number[] => {
      const match = /rgba?\(([^)]+)\)/.exec(value);
      if (match == null) {
        throw new Error(`Not an rgb color: ${value}`);
      }
      const [r, g, b, a = 1] = match[1]
        .split(/[\s,/]+/)
        .filter(Boolean)
        .map(Number);
      return [r, g, b, a];
    };
    const channel = (c: number) => {
      const v = c / 255;
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    };
    const luminance = ([r, g, b]: number[]) =>
      0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
    return Array.from(
      document.querySelectorAll<HTMLTableCellElement>('#storybook-root td'),
    )
      .filter(cell =>
        (cell.getAttribute('style') ?? '').includes('--color-data-'),
      )
      .map(cell => {
        let base = parse(getComputedStyle(cell).backgroundColor);
        const layer = getComputedStyle(cell, '::before');
        if (layer.content !== 'none') {
          const top = parse(layer.backgroundColor);
          base = base.map((c, i) =>
            i < 3 ? top[i] * top[3] + c * (1 - top[3]) : 1,
          );
        }
        // A truncating cell wraps its value in Text; measure that element.
        const holder =
          Array.from(cell.querySelectorAll<HTMLElement>('*'))
            .filter(element => element.textContent === cell.textContent)
            .pop() ?? cell;
        const text = parse(getComputedStyle(holder).color);
        const [high, low] = [luminance(base), luminance(text)].sort(
          (x, y) => y - x,
        );
        return {
          text: cell.textContent ?? '',
          background: getComputedStyle(cell).backgroundColor,
          ratio: (high + 0.05) / (low + 0.05),
          isSelected:
            cell.closest('tr')?.getAttribute('aria-selected') === 'true',
        };
      });
  });
}

for (const [mode, globals] of [
  ['light', 'colorMode:light'],
  ['dark', 'colorMode:dark'],
] as const) {
  test.describe(`Table heatmap columns, ${mode} mode`, () => {
    test('every band of every ramp has text at 4.5:1 or more', async ({
      page,
    }) => {
      await openStory(page, 'ramps', globals);
      const cells = await readHeatCells(page);
      // Nine ramps of five bands, each its own color.
      expect(cells).toHaveLength(45);
      expect(new Set(cells.map(cell => cell.background)).size).toBe(45);
      for (const cell of cells) {
        expect(cell.ratio, `band value ${cell.text}`).toBeGreaterThanOrEqual(
          MIN_CONTRAST,
        );
      }
    });

    for (const theme of [
      'neutral',
      'stone',
      'butter',
      'chocolate',
      'gothic',
      'matcha',
      'y2k',
    ]) {
      test(`the ${theme} theme keeps text readable on every band`, async ({
        page,
      }) => {
        await openStory(page, 'ramps', globals, theme);
        const cells = await readHeatCells(page);
        expect(cells).toHaveLength(45);
        for (const cell of cells) {
          expect(
            cell.ratio,
            `${theme}: ${cell.text} on ${cell.background}`,
          ).toBeGreaterThanOrEqual(MIN_CONTRAST);
        }
      });
    }

    test('a windowed table, whose cells truncate, keeps the contrast', async ({
      page,
    }) => {
      await openStory(page, 'windowed', globals);
      const cells = await readHeatCells(page);
      expect(cells.length).toBeGreaterThan(5);
      expect(
        await page.locator('#storybook-root td span').count(),
      ).toBeGreaterThan(0);
      for (const cell of cells) {
        expect(cell.ratio, `value ${cell.text}`).toBeGreaterThanOrEqual(
          MIN_CONTRAST,
        );
      }
    });

    test('a pinned heat cell in a selected row keeps its contrast', async ({
      page,
    }) => {
      await openStory(page, 'pinned-and-selected', globals);
      const cells = await readHeatCells(page);
      expect(cells.some(cell => cell.isSelected)).toBe(true);
      for (const cell of cells) {
        expect(cell.ratio, `value ${cell.text}`).toBeGreaterThanOrEqual(
          MIN_CONTRAST,
        );
      }
    });
  });
}
