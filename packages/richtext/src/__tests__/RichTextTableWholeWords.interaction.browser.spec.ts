// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file RichTextTableWholeWords.interaction.browser.spec.ts
 * @input The built "Wide Table On Phone" story: one wide table in
 *   RichTextEditor and the same table in RichTextView, at 390px and 320px,
 *   in both document directions, in Chromium and WebKit.
 * @output Proofs that no word in a table cell breaks over two lines, that
 *   each table scrolls inside its own wrapper, and that the page itself does
 *   not scroll sideways.
 * @position Cross-browser check of the table cell styles in editorTheme.ts.
 *   RichTextWideTable.interaction.browser.spec.ts checks the column floors.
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

const STORY = 'richtext-richtexteditor--wide-table-on-phone';

/** Per table: the words that break over two lines, and whether it scrolls. */
async function readTables(page: Page) {
  return page.evaluate(() => {
    const tables = [
      ...document.querySelectorAll<HTMLElement>('#storybook-root table'),
    ];
    return {
      tables: tables.map(table => {
        const brokenWords: string[] = [];
        for (const cell of table.querySelectorAll('td, th')) {
          const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT);
          for (let node = walker.nextNode(); node; node = walker.nextNode()) {
            for (const match of (node.textContent ?? '').matchAll(/\S+/g)) {
              const range = document.createRange();
              range.setStart(node, match.index);
              range.setEnd(node, match.index + match[0].length);
              const lines = new Set(
                [...range.getClientRects()]
                  .filter(rect => rect.width > 0)
                  .map(rect => Math.round(rect.top)),
              );
              if (lines.size > 1) {
                brokenWords.push(match[0]);
              }
            }
          }
        }
        const wrapper = table.parentElement as HTMLElement;
        return {
          brokenWords,
          scrolls: wrapper.scrollWidth > wrapper.clientWidth + 1,
        };
      }),
      pageOverflow: document.documentElement.scrollWidth - window.innerWidth,
    };
  });
}

for (const width of [390, 320]) {
  for (const direction of ['ltr', 'rtl'] as const) {
    test(`a wide table keeps its words whole at ${width}px (${direction})`, async ({
      page,
    }) => {
      await page.setViewportSize({width, height: 800});
      await page.goto(
        `${storybook.origin}/iframe.html?id=${STORY}&viewMode=story&globals=direction:${direction}`,
      );
      const tables = page.locator('#storybook-root table');
      await expect(tables).toHaveCount(2);
      // The column floors are written after the editor's first update.
      await expect
        .poll(() =>
          page.evaluate(() =>
            [
              ...document.querySelectorAll<HTMLElement>('#storybook-root th'),
            ].every(cell => parseFloat(getComputedStyle(cell).minWidth) > 0),
          ),
        )
        .toBe(true);
      const layout = await readTables(page);
      for (const [index, table] of layout.tables.entries()) {
        const surface = index === 0 ? 'RichTextEditor' : 'RichTextView';
        expect(table.brokenWords, `${surface}: words broken in two`).toEqual(
          [],
        );
        expect(table.scrolls, `${surface}: the table scrolls`).toBe(true);
      }
      expect(layout.pageOverflow).toBeLessThanOrEqual(1);
    });
  }
}
