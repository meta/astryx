// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^(packages/core/src/Markdown/|apps/storybook/stories/(CodeBlock|Markdown)\.stories) ^packages/core/src/utils/(selectionLock|flatTree)\.

/**
 * @file CodeBlockSelectionCopy.a11y.browser.spec.ts
 * @input Built CodeBlock and Markdown stories, and a real selection and copy
 *   in Chromium and WebKit
 * @output Browser evidence that a copy of selected code is the source text:
 *   every empty line, no added character, and no diff marker
 * @position CodeBlock copy of a selection inside the code (Code Body design
 *   relationship)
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

const ZERO_WIDTH_SPACE = '\u200b';
const LINES = 'pre code [data-line]';

async function openStory(page: Page, story: string): Promise<void> {
  await page.goto(`${storybook.origin}/iframe.html?id=${story}&viewMode=story`);
  await expect(page.locator(LINES).first()).toBeVisible();
}

/** The code of the lines from `first` to `last`, as the page shows it. */
async function shownCode(
  page: Page,
  first: number,
  last: number,
): Promise<string> {
  return page.evaluate(
    ({selector, from, to}) =>
      Array.from(document.querySelectorAll(selector))
        .slice(from, to + 1)
        .map(row => row.lastElementChild?.textContent ?? '')
        .join('\n'),
    {selector: LINES, from: first, to: last},
  );
}

/** Drags from the start of the code of one line to the end of a later one. */
async function dragOverLines(
  page: Page,
  first: number,
  last: number,
): Promise<void> {
  const points = await page.evaluate(
    ({selector, from, to}) => {
      const rows = Array.from(document.querySelectorAll(selector));
      const edge = (row: Element, isEnd: boolean) => {
        const range = document.createRange();
        range.selectNodeContents(row.lastElementChild ?? row);
        const rects = range.getClientRects();
        if (rects.length === 0) {
          throw new Error('a drag starts and ends on a line that has text');
        }
        const rect = isEnd ? rects[rects.length - 1] : rects[0];
        return {
          x: isEnd ? rect.right - 1 : rect.left + 1,
          y: rect.top + rect.height / 2,
        };
      };
      return {start: edge(rows[from], false), end: edge(rows[to], true)};
    },
    {selector: LINES, from: first, to: last},
  );
  await page.mouse.move(points.start.x, points.start.y);
  await page.mouse.down();
  await page.mouse.move(points.end.x, points.end.y, {steps: 8});
  await page.mouse.up();
}

interface CopyResult {
  /** The plain text the page wrote for the copy; empty when it wrote none. */
  text: string;
  /** The code inside the preformatted block the page wrote. */
  preformatted: string | null;
  isWrittenByPage: boolean;
  /** Whether the copy fires inside the code, where CodeBlock listens. */
  isFiredInCode: boolean;
}

/** Copies the selection, and reads what the page wrote to the clipboard. */
async function copySelection(page: Page): Promise<CopyResult> {
  return page.evaluate(
    async () =>
      new Promise<CopyResult>((resolve, reject) => {
        document.addEventListener(
          'copy',
          event => {
            const html = event.clipboardData?.getData('text/html') ?? '';
            const block = new DOMParser()
              .parseFromString(html, 'text/html')
              .querySelector('body > pre:only-child > code:only-child');
            resolve({
              text: event.clipboardData?.getData('text/plain') ?? '',
              preformatted: block?.textContent ?? null,
              isWrittenByPage: event.defaultPrevented,
              isFiredInCode:
                event.target instanceof Element &&
                event.target.closest('pre code') != null,
            });
          },
          {once: true},
        );
        if (!document.execCommand('copy')) {
          reject(new Error('the browser refused the copy command'));
        }
      }),
  );
}

test.describe('CodeBlock copy of a selection', () => {
  test('a drag over lines of code copies them as written, empty lines included', async ({
    page,
  }) => {
    await openStory(page, 'core-codeblock--python');
    const source = await shownCode(page, 1, 6);
    // The story's lines 2 to 7 hold two empty lines.
    expect(source.split('\n').filter(line => line === '')).toHaveLength(2);
    expect(source).not.toContain(ZERO_WIDTH_SPACE);

    await dragOverLines(page, 1, 6);
    const copy = await copySelection(page);

    expect(copy.isWrittenByPage).toBe(true);
    expect(copy.text).toBe(source);
    expect(copy.preformatted).toBe(source);
  });

  test('a drag over a diff copies the code without its markers', async ({
    page,
  }) => {
    await openStory(page, 'core-codeblock--diff');
    const lineCount = await page.locator(LINES).count();
    const source = await shownCode(page, 0, lineCount - 1);
    await expect(page.locator('[data-diff-marker]').first()).toBeVisible();

    await dragOverLines(page, 0, lineCount - 1);
    const copy = await copySelection(page);

    expect(copy.isWrittenByPage).toBe(true);
    expect(copy.text).toBe(source);
    expect(copy.preformatted).toBe(source);
  });

  test('a selection that ends after the block keeps the copy of the browser', async ({
    page,
  }) => {
    await openStory(page, 'core-markdown--default');
    // From the start of a fence's code to the text after the fence.
    const selected = await page.evaluate(selector => {
      const firstCode = document.querySelector(selector)?.lastElementChild;
      const block = firstCode?.closest('pre');
      if (firstCode == null || block == null) {
        throw new Error('the story has no code fence');
      }
      const walker = document.createTreeWalker(
        document.body,
        NodeFilter.SHOW_TEXT,
      );
      walker.currentNode = block;
      let after = walker.nextNode();
      while (
        after != null &&
        (block.contains(after) || (after.textContent ?? '').trim() === '')
      ) {
        after = walker.nextNode();
      }
      if (after == null) {
        throw new Error('the story has no text after its code fence');
      }
      window.getSelection()?.setBaseAndExtent(firstCode, 0, after, 4);
      return String(window.getSelection());
    }, LINES);
    // The fence holds an empty line, and the selection covers the whole fence.
    expect(selected).toContain('}\n\nfunction greet');
    expect(selected).not.toContain(ZERO_WIDTH_SPACE);

    // The copy command runs in a key press.
    await page.keyboard.down('Shift');
    const copy = await copySelection(page);
    await page.keyboard.up('Shift');

    expect(copy.isFiredInCode).toBe(true);
    expect(copy.isWrittenByPage).toBe(false);
  });
});
