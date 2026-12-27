// Copyright (c) Meta Platforms, Inc. and affiliates.

// @pr-a11y scope richtext/* ^packages/richtext/src/(editorTheme|internal/TableColumnFloorPlugin)

/**
 * @file RichTextWideTable.a11y.browser.spec.ts
 * @input The built "With Link Popover Plugin In Wide Table" story at phone
 *   width, alone and with its root as a flex or a grid host, in Chromium and
 *   WebKit.
 * @output Proofs that a wide table keeps each column's floor and scrolls
 *   inside its wrapper instead of squeezing its words one letter per line, and
 *   that in a flex or a grid host it widens nothing outside its wrapper.
 * @position Cross-browser check of the table wrapper and table styles in
 *   editorTheme.ts. MarkdownParitySandbox.a11y.chromium.spec.ts checks the
 *   other table hosts in Chromium.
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

const STORY = 'richtext-richtexteditor--with-link-popover-plugin-in-wide-table';

/** The table's layout: each header cell's text box against its floor. */
async function readTable(page: Page) {
  return page.evaluate(() => {
    const table = document.querySelector<HTMLElement>('#storybook-root table');
    if (table == null) {
      throw new Error('no table');
    }
    const wrapper = table.parentElement as HTMLElement;
    const cells = [...table.querySelectorAll('th')].map(cell => {
      const style = getComputedStyle(cell);
      const box =
        cell.getBoundingClientRect().width -
        parseFloat(style.paddingLeft) -
        parseFloat(style.paddingRight) -
        parseFloat(style.borderLeftWidth) -
        parseFloat(style.borderRightWidth);
      return {
        text: cell.textContent ?? '',
        box,
        floor: parseFloat(style.minWidth),
      };
    });
    return {
      cells,
      scrolls: wrapper.scrollWidth > wrapper.clientWidth + 1,
      pageOverflow: document.documentElement.scrollWidth - window.innerWidth,
    };
  });
}

for (const host of ['none', 'flex', 'grid'] as const) {
  test(`a wide table keeps its column floors and scrolls in its wrapper (host: ${host})`, async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: {width: 390, height: 844},
    });
    try {
      const page = await context.newPage();
      await page.goto(
        `${storybook.origin}/iframe.html?id=${STORY}&viewMode=story`,
      );
      await expect(page.locator('#storybook-root th').first()).toBeVisible();
      if (host !== 'none') {
        await page.evaluate(display => {
          const root = document.querySelector<HTMLElement>('#storybook-root');
          if (root != null) {
            root.style.display = display;
          }
        }, host);
      }
      // The floors are written after the editor's first update.
      await expect
        .poll(async () =>
          (await readTable(page)).cells.every(cell => cell.floor > 0),
        )
        .toBe(true);
      const layout = await readTable(page);
      for (const cell of layout.cells) {
        expect(
          cell.box,
          `"${cell.text}" keeps its floor`,
        ).toBeGreaterThanOrEqual(cell.floor - 1);
      }
      expect(layout.scrolls).toBe(true);
      expect(layout.pageOverflow).toBeLessThanOrEqual(1);
    } finally {
      await context.close();
    }
  });
}
