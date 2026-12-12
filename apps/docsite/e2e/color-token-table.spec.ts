// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file color-token-table.spec.ts
 * @input The production /docs/color and /docs/tokens pages, with and without
 *   script
 * @output Proof that the color token tables never scroll sideways above the
 *   phone layout, that their two mode columns take the widest step that fits
 *   the screen, and that a phone shows each mode as a swatch only, already in
 *   the server render
 * @position Docsite browser tests; the Vitest suite renders the tables without
 *   StyleX, so it cannot see the CSS that sizes the columns
 */

import {expect, test, type Page} from '@playwright/test';

/**
 * The mode column width at each screen width, and the screens to check. The
 * docs layout adds the page outline above 1024px, so the table narrows there.
 */
const STEPS = [
  {widths: [390], column: 112},
  {widths: [769, 859, 1025, 1124], column: 160},
  {widths: [860, 899, 1125, 1164], column: 212},
  {widths: [900, 1024, 1165, 1280, 1600], column: 232},
];

/** The table with a header cell that reads `header`, measured. */
async function measure(page: Page, header: string) {
  return page.evaluate(lightHeader => {
    const table = [...document.querySelectorAll('table')].find(candidate =>
      [...candidate.querySelectorAll('thead th')].some(
        th => th.textContent?.trim() === lightHeader,
      ),
    );
    if (table == null) {
      return null;
    }
    let scroller = table.parentElement;
    while (scroller && getComputedStyle(scroller).overflowX === 'visible') {
      scroller = scroller.parentElement;
    }
    const columns = [...table.querySelectorAll('thead th')].map(th =>
      Math.round(th.getBoundingClientRect().width),
    );
    const firstValue = table.querySelector(
      'tbody tr td:nth-child(2) .astryx-text',
    );
    return {
      overflow: scroller ? scroller.scrollWidth - scroller.clientWidth : -1,
      columns,
      valueShown: firstValue != null && firstValue.getClientRects().length > 0,
    };
  }, header);
}

for (const javaScriptEnabled of [false, true]) {
  test.describe(`with script ${javaScriptEnabled ? 'on' : 'off'}`, () => {
    test.use({javaScriptEnabled});

    for (const {widths, column} of STEPS) {
      for (const width of widths) {
        test(`the Color page's table fits a ${width}px screen`, async ({
          page,
        }) => {
          await page.setViewportSize({width, height: 900});
          await page.goto('/docs/color', {waitUntil: 'domcontentloaded'});
          await expect(page.locator('table').first()).toBeVisible();
          const table = await measure(page, 'Neutral theme (light)');
          expect(table).not.toBeNull();
          expect(table?.overflow).toBe(0);
          expect(table?.columns.slice(1)).toEqual([column, column]);
          expect(table?.valueShown).toBe(width > 768);
        });
      }
    }

    test('the Data Visualization table fits a phone', async ({page}) => {
      await page.setViewportSize({width: 390, height: 900});
      await page.goto('/docs/tokens', {waitUntil: 'domcontentloaded'});
      await expect(page.locator('table').first()).toBeVisible();
      const table = await measure(page, 'Core default (light)');
      expect(table).not.toBeNull();
      expect(table?.overflow).toBe(0);
      expect(table?.columns.slice(1)).toEqual([112, 112]);
      expect(table?.valueShown).toBe(false);
    });
  });
}
