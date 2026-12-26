// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file docs-table-wrap.spec.ts
 * @input Production /docs pages, rich-prose pages included, whose tables hold
 *   long code tokens, such as
 *   `draw-canvas-with-resolved-colors` and `--color-text-primary`, and long
 *   words
 * @output Proof that the text and code in a doc table cell never wrap
 *   inside a word and that no code reaches past its cell, on a phone and on
 *   a desktop; that a table too wide for a phone scrolls in its own frame to
 *   its last column, not the page; and that the tables that fit a desktop
 *   frame still fit
 * @position Docsite browser tests; jsdom has no line layout
 */

import {expect, test, type Page} from '@playwright/test';

/** Pages whose doc tables fit a desktop frame. */
const FITTING_PAGES = ['/docs/visualization', '/docs/styling-libraries'];
const PAGES = [
  ...FITTING_PAGES,
  '/docs/theme',
  '/docs/authoring',
  '/docs/global',
  // Pages whose tables render rich prose, on each tab with tables.
  '/docs/visualization-chart-styling',
  '/docs/visualization-chart-styling?tab=implementation',
  '/docs/visualization-layout-and-interactions',
  '/docs/visualization-layout-and-interactions?tab=implementation',
];

/**
 * Every line break inside a word in a doc table body cell, as the nearby
 * text with a `|` at the break. Inside one code span, a line may break only
 * at a space or after a hyphen. In code that a doc table renders in pieces,
 * it may also break after a slash or a dot, and the hyphen, slash, or dot
 * must end a word: not the "-" of a flag such as "-D", and not the "." of a
 * number such as "0.5". In other text, a break inside a word falls
 * between two letters or digits, after an opening bracket, or before a
 * closing bracket, within one text node. A break where one element ends and
 * the next begins, such as between two code spans, is between words.
 * @param {Page} page
 */
function midWordBreaks(page: Page) {
  return page.evaluate(() => {
    const found: string[] = [];
    for (const cell of document.querySelectorAll(
      '#astryx-app-shell-main table td',
    )) {
      let text = '';
      const boxes: Array<DOMRect | null> = [];
      const nodeStarts = new Set<number>();
      const codes: Array<Element | null> = [];
      const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const data = (node as Text).data;
        const code = node.parentElement?.closest('code') ?? null;
        nodeStarts.add(text.length);
        for (let i = 0; i < data.length; i++) {
          const range = document.createRange();
          range.setStart(node, i);
          range.setEnd(node, i + 1);
          boxes.push(range.getClientRects()[0] ?? null);
          codes.push(code);
        }
        text += data;
      }
      for (let i = 1; i < text.length; i++) {
        const before = boxes[i - 1];
        const after = boxes[i];
        // A character on a later line starts below the one before it ends.
        if (before == null || after == null || after.top < before.bottom - 1) {
          continue;
        }
        const left = text[i - 1];
        const right = text[i];
        const code =
          codes[i] != null && codes[i] === codes[i - 1] ? codes[i] : null;
        // Code that a doc table renders in pieces breaks only after a
        // hyphen, a slash, or a dot that ends a word, one that follows a
        // letter, a digit, "_" or a closing bracket (for a slash, also ">"):
        // not after the hyphen of "-D" or "(-50%", and not after the dot of
        // "0.5" or "~/.config". Other code may break after any hyphen.
        const isPieced = code?.querySelector('span') != null;
        const beforeLeft = text[i - 2] ?? ' ';
        const afterWord = /[\p{L}\p{N}_)\]}]/u.test(beforeLeft);
        const endsWord = isPieced
          ? (left === '-' && afterWord && right !== '-') ||
            (left === '.' && afterWord && /[A-Za-z]/.test(right)) ||
            (left === '/' &&
              /[\p{L}\p{N}_)\]}>]/u.test(beforeLeft) &&
              /[^\s/]/.test(right))
          : left === '-';
        const splitsWord = code
          ? !/\s/.test(left + right) && !endsWord
          : !nodeStarts.has(i) &&
            !/\s/.test(left + right) &&
            ((/[\p{L}\p{N}_]/u.test(left) && /[\p{L}\p{N}_]/u.test(right)) ||
              /[([{]/.test(left) ||
              /[)\]}]/.test(right));
        if (splitsWord) {
          found.push(
            `${text.slice(Math.max(0, i - 30), i)}|${text.slice(i, i + 30)}`,
          );
        }
      }
    }
    return found;
  });
}

/**
 * Every code span in a doc table body cell that reaches past its cell's
 * content box, which the cell would clip.
 * @param {Page} page
 */
function clippedCode(page: Page) {
  return page.evaluate(() =>
    [...document.querySelectorAll('#astryx-app-shell-main table td code')]
      .filter(code => {
        const cell = code.closest('td') as HTMLElement;
        const style = getComputedStyle(cell);
        const box = cell.getBoundingClientRect();
        const left = box.left + parseFloat(style.paddingLeft);
        const right = box.right - parseFloat(style.paddingRight);
        return [...code.getClientRects()].some(
          rect => rect.left < left - 1 || rect.right > right + 1,
        );
      })
      .map(code => code.textContent ?? ''),
  );
}

/**
 * Each doc table's frame: whether it scrolls sideways, and whether
 * scrolling it to the end shows the whole last header cell.
 * @param {Page} page
 */
function tableFrames(page: Page) {
  return page.evaluate(() =>
    [
      ...document.querySelectorAll<HTMLElement>(
        '#astryx-app-shell-main .astryx-table-scroll-wrapper',
      ),
    ].map(frame => {
      const scrolls = frame.scrollWidth > frame.clientWidth + 1;
      frame.scrollLeft = frame.scrollWidth;
      const headers = frame.querySelectorAll('thead th');
      const last = headers[headers.length - 1];
      const lastColumnReachable =
        last != null &&
        last.getBoundingClientRect().right <=
          frame.getBoundingClientRect().right + 1;
      frame.scrollLeft = 0;
      return {
        header: headers[0]?.textContent ?? '',
        scrolls,
        lastColumnReachable,
      };
    }),
  );
}

for (const viewport of [
  {name: 'phone', width: 390, height: 844},
  {name: 'desktop', width: 1280, height: 900},
]) {
  for (const path of PAGES) {
    test(`doc table text on ${path} breaks only between words on a ${viewport.name}`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await page.goto(path, {waitUntil: 'domcontentloaded'});
      // A tab named in the URL shows after hydration; the server renders the
      // first tab.
      const tab = new URL(path, 'http://localhost').searchParams.get('tab');
      if (tab != null) {
        await expect(
          page.locator(`[role="tab"][id$="-tab-${tab}"]`),
        ).toHaveAttribute('aria-selected', 'true');
      }
      await expect(
        page.locator('#astryx-app-shell-main table td code').first(),
      ).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      expect(await midWordBreaks(page)).toEqual([]);
      expect(await clippedCode(page)).toEqual([]);
      // A wide table scrolls inside its own frame; the page does not.
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        ),
      ).toBeLessThanOrEqual(0);
      const frames = await tableFrames(page);
      expect(frames.length).toBeGreaterThan(0);
      if (viewport.name === 'desktop' && FITTING_PAGES.includes(path)) {
        expect(frames.filter(frame => frame.scrolls)).toEqual([]);
      }
      // The reader can scroll each frame to its last column.
      expect(frames.filter(frame => !frame.lastColumnReachable)).toEqual([]);
    });
  }
}

test('a doc table wider than a phone scrolls to its last column', async ({
  page,
}) => {
  await page.setViewportSize({width: 390, height: 844});
  await page.goto('/docs/visualization-chart-styling?tab=implementation', {
    waitUntil: 'domcontentloaded',
  });
  // The tab shows after hydration; the server renders Guidelines first.
  await expect(
    page.getByRole('columnheader', {name: 'Rendering model'}),
  ).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  // The renderer table on the Styling page's Implementation tab holds
  // `@astryxdesign/core/astryx.css`, which does not fit a phone column.
  const frame = (await tableFrames(page)).find(
    each => each.header === 'Rendering model',
  );
  expect(frame).toEqual({
    header: 'Rendering model',
    scrolls: true,
    lastColumnReachable: true,
  });
});
