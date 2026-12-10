// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^(packages/core/src/CodeBlock/|apps/storybook/stories/CodeBlock)

/**
 * @file CodeBlockLineNumbersWrap.a11y.chromium.spec.ts
 * @input The built CodeBlock Wrapped story (line numbers on, isWrapped) in
 *   Chromium
 * @output Real-browser proof that the line numbers stay visible but are not in
 *   the accessibility tree, so a screen reader reads the code alone, and that
 *   a wrapped line breaks at its ordinary break points, inside a word only
 *   when that word alone is wider than the line (component:CodeBlock FR4)
 * @position Accessibility spec. jsdom builds no accessibility tree from CSS
 *   generated content and does no line layout.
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

const STORY = 'core-codeblock--wrapped';

async function mount(page: Page, width: number) {
  await page.setViewportSize({width, height: 800});
  await page.goto(`${storybook.origin}/iframe.html?id=${STORY}&viewMode=story`);
  await page.locator('[data-line]').first().waitFor();
}

/** The names of the text nodes in the accessibility tree under the code. */
async function codeText(page: Page): Promise<string[]> {
  const cdp = await page.context().newCDPSession(page);
  const {nodes} = (await cdp.send('Accessibility.getFullAXTree')) as {
    nodes: {role?: {value?: string}; name?: {value?: string}}[];
  };
  return nodes
    .filter(node => node.role?.value === 'StaticText')
    .map(node => (node.name?.value ?? '').trim())
    .filter(name => name !== '');
}

test('the line numbers stay visible and are not in the accessibility tree', async ({
  page,
}) => {
  await mount(page, 800);
  const visible = await page
    .locator('[data-line]')
    .first()
    .evaluate(line => getComputedStyle(line, '::before').content);
  expect(visible, 'the first line paints its number').not.toMatch(
    /^(none|normal)$/,
  );
  const text = await codeText(page);
  // Present first: the code itself is in the tree.
  expect(text.some(name => name.includes('someVeryLongFunctionName'))).toBe(
    true,
  );
  const lineCount = await page.locator('[data-line]').count();
  for (let number = 1; number <= lineCount; number += 1) {
    expect(text, `line number ${number} read as text`).not.toContain(
      String(number),
    );
  }
});

test('at 360 px, a wrapped line breaks at its break points, not inside a word', async ({
  page,
}) => {
  await mount(page, 360);
  const split = await page.evaluate(() => {
    const splitRuns: string[] = [];
    let wrappedLines = 0;
    for (const row of document.querySelectorAll('[data-line]')) {
      // The line's code, without its number: the cell that carries dir.
      const code = row.querySelector('[dir]') ?? row;
      const codeWidth = code.getBoundingClientRect().width;
      const nodes: {node: Text; start: number}[] = [];
      let text = '';
      const walker = document.createTreeWalker(code, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        nodes.push({node: node as Text, start: text.length});
        text += node.textContent ?? '';
      }
      const at = (offset: number): [Text, number] => {
        const entry =
          [...nodes].reverse().find(({start}) => start <= offset) ?? nodes[0];
        return [entry.node, offset - entry.start];
      };
      const lineTops = new Set<number>();
      // A run between spaces that fits on a line alone must sit on one line.
      for (const match of text.matchAll(/\S+/g)) {
        const range = document.createRange();
        range.setStart(...at(match.index));
        range.setEnd(...at(match.index + match[0].length));
        const rects = [...range.getClientRects()].filter(r => r.width > 0);
        const tops = new Set(rects.map(r => Math.round(r.top)));
        for (const top of tops) {
          lineTops.add(top);
        }
        const width = rects.reduce((sum, rect) => sum + rect.width, 0);
        if (tops.size > 1 && width < codeWidth) {
          splitRuns.push(match[0]);
        }
      }
      if (lineTops.size > 1) {
        wrappedLines += 1;
      }
    }
    return {splitRuns, wrappedLines};
  });
  expect(split.wrappedLines, 'lines that wrap').toBeGreaterThan(0);
  expect(split.splitRuns, 'runs split across lines').toEqual([]);
});
