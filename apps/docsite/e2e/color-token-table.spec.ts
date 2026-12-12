// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file color-token-table.spec.ts
 * @input The production /docs/color and /docs/tokens pages, with and without
 *   script
 * @output Proof that the color token tables never scroll sideways above the
 *   phone layout, that their two mode columns take the widest step that fits
 *   the screen, and that a phone shows each mode as a swatch only under a
 *   short header while assistive technology keeps the full header, already in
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
  {widths: [320, 360, 390], column: 68},
  {widths: [769, 859, 1025, 1124], column: 160},
  {widths: [860, 899, 1125, 1164], column: 212},
  {widths: [900, 1024, 1165, 1280, 1600], column: 232},
];

/** The table with a header cell that reads `header`, measured. */
async function measure(page: Page, header: string) {
  return page.evaluate(lightHeader => {
    const table = [...document.querySelectorAll('table')].find(candidate =>
      [...candidate.querySelectorAll('thead th')].some(th =>
        th.textContent?.includes(lightHeader),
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
    // The header text a reader sees: each text whose box is wider than the
    // 1px box that visually hidden text keeps.
    const seen = (th: Element) => {
      const spans = [...th.querySelectorAll('span')].filter(
        span => span.children.length === 0,
      );
      return spans.length === 0
        ? (th.textContent?.trim() ?? '')
        : spans
            .filter(span => span.getBoundingClientRect().width > 1)
            .map(span => span.textContent?.trim())
            .join(' ');
    };
    return {
      headers: [...table.querySelectorAll('thead th')].slice(1).map(seen),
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
          expect(table?.headers).toEqual(
            width > 768
              ? ['Neutral theme (light)', 'Neutral theme (dark)']
              : ['Light', 'Dark'],
          );
          for (const name of [
            'Neutral theme (light)',
            'Neutral theme (dark)',
          ]) {
            await expect(
              page.getByRole('columnheader', {name, exact: true}),
            ).toHaveCount(1);
          }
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
      expect(table?.columns.slice(1)).toEqual([68, 68]);
      expect(table?.valueShown).toBe(false);
      expect(table?.headers).toEqual(['Light', 'Dark']);
      for (const name of ['Core default (light)', 'Core default (dark)']) {
        await expect(
          page.getByRole('columnheader', {name, exact: true}),
        ).toHaveCount(1);
      }
    });
  });
}
