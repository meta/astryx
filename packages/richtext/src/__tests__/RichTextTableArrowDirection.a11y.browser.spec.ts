// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope richtext/* ^(apps/storybook/stories/RichTextEditor\.stories|packages/richtext/src/__tests__/RichTextTableArrowDirection) ^packages/richtext/src/(RichTextEditorTablePlugin|tableArrowDirection|RichTextEditor\.tsx)

/**
 * @file RichTextTableArrowDirection.a11y.browser.spec.ts
 * @input The built Storybook's "With table" RichTextEditor story, in both
 *   document directions.
 * @output Real-browser proof that ArrowLeft and ArrowRight at a table cell's
 *   edge move to the cell on that key's side when the table and its text read
 *   right to left, merged cells included, and that inside the text they move
 *   the caret as they do anywhere else. A left-to-right table keeps its
 *   arrow keys, and so does left-to-right text in a right-to-left table.
 *
 * Run after building Storybook:
 *   pnpm storybook:build
 *   pnpm exec playwright test RichTextTableArrowDirection --project chromium
 */

import {expect, test, type Page} from '@astryxdesign/a11y-spec/playwright';
import {
  DEFAULT_STORYBOOK_DIR,
  serveStorybook,
  type StaticServer,
} from '@astryxdesign/a11y-spec/storybook';

const STORYBOOK_DIR = process.env.ASTRYX_STORYBOOK_DIR ?? DEFAULT_STORYBOOK_DIR;
const STORY = 'richtext-richtexteditor--with-table';
const CELLS = '#storybook-root [contenteditable="true"] :is(td, th)';

// The story's header row, then the same cells in Hebrew: step, owner, due.
const HEADERS = ['Step', 'Owner', 'Due'];
const HEBREW = ['שלב', 'אחראי', 'מועד'];

let storybook: StaticServer;

test.beforeAll(async () => {
  storybook = await serveStorybook(STORYBOOK_DIR);
});

test.afterAll(async () => {
  await storybook?.close();
});

async function open(page: Page, direction: 'ltr' | 'rtl') {
  await page.goto(
    `${storybook.origin}/iframe.html?id=${STORY}&viewMode=story&globals=astryxTheme:neutral;colorMode:light;direction:${direction}`,
    {waitUntil: 'load'},
  );
  await expect(page.locator(CELLS).first()).toBeVisible();
}

/** Puts the caret at the start or end of the text in the cell holding `text`. */
async function caretAt(page: Page, text: string, at: 'start' | 'end') {
  await page.locator(CELLS).filter({hasText: text}).first().click();
  await page.evaluate(
    ({cells, wanted, end}) => {
      for (const cell of document.querySelectorAll(cells)) {
        if (cell.textContent?.trim() !== wanted) {
          continue;
        }
        const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT);
        const nodes: Node[] = [];
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          nodes.push(node);
        }
        const node = end ? nodes.at(-1) : nodes[0];
        if (node != null) {
          document
            .getSelection()
            ?.collapse(node, end ? (node.textContent?.length ?? 0) : 0);
          return;
        }
      }
      throw new Error(`no cell holds "${wanted}"`);
    },
    {cells: CELLS, wanted: text, end: at === 'end'},
  );
  // Lexical reads the new selection on selectionchange.
  await page.waitForTimeout(100);
}

/** The text of the cell that holds the caret, and the caret's offset in it. */
async function caret(page: Page) {
  return page.evaluate(cells => {
    const selection = document.getSelection();
    const node = selection?.focusNode ?? null;
    const element =
      node == null ? null : node instanceof Element ? node : node.parentElement;
    const cell = element?.closest(cells.replace(/^.*:is/, ':is')) ?? null;
    return {
      cell: cell?.textContent?.trim() ?? null,
      offset: selection?.focusOffset ?? null,
    };
  }, CELLS);
}

async function press(page: Page, key: string) {
  await page.keyboard.press(key);
  await page.waitForTimeout(60);
}

/** Deletes the text of the cell that holds `text`, leaving the caret there. */
async function emptyCell(page: Page, text: string) {
  await caretAt(page, text, 'end');
  await page.keyboard.press('Shift+Home');
  await page.keyboard.press('Delete');
  await expect(page.locator(CELLS).filter({hasText: text})).toHaveCount(0);
}

/** The index, among the table's cells, of the cell that holds the caret. */
async function caretCellIndex(page: Page) {
  return page.evaluate(cells => {
    const node = document.getSelection()?.focusNode ?? null;
    const element =
      node == null ? null : node instanceof Element ? node : node.parentElement;
    return [...document.querySelectorAll(cells)].indexOf(
      element?.closest('td, th') as Element,
    );
  }, CELLS);
}

/** Clicks into the cell at `index` and waits until Lexical reads the caret. */
async function clickCell(page: Page, index: number) {
  await page.locator(CELLS).nth(index).click();
  await page.waitForTimeout(100);
}

/** Replaces the header texts with right-to-left words. */
async function writeHebrewHeaders(page: Page) {
  for (const [index, header] of HEADERS.entries()) {
    await caretAt(page, header, 'end');
    await page.keyboard.press('Shift+Home');
    await page.keyboard.type(HEBREW[index]);
  }
  for (const word of HEBREW) {
    await expect(page.locator(CELLS).filter({hasText: word})).toHaveCount(1);
  }
}

test.describe('a right-to-left table with right-to-left text', () => {
  test.beforeEach(async ({page}) => {
    await open(page, 'rtl');
    await writeHebrewHeaders(page);
  });

  test('an arrow key at a cell edge goes to the cell on its side', async ({
    page,
  }) => {
    // The end of the text is its left edge: ArrowLeft leaves to the left.
    await caretAt(page, HEBREW[1], 'end');
    await press(page, 'ArrowLeft');
    expect((await caret(page)).cell).toBe(HEBREW[2]);

    // The start of the text is its right edge: ArrowRight leaves to the right.
    await caretAt(page, HEBREW[1], 'start');
    await press(page, 'ArrowRight');
    expect((await caret(page)).cell).toBe(HEBREW[0]);
  });

  test('an arrow key that points into the text moves the caret in it', async ({
    page,
  }) => {
    await caretAt(page, HEBREW[1], 'start');
    await press(page, 'ArrowLeft');
    expect(await caret(page)).toEqual({cell: HEBREW[1], offset: 1});

    await caretAt(page, HEBREW[1], 'end');
    await press(page, 'ArrowRight');
    expect(await caret(page)).toEqual({
      cell: HEBREW[1],
      offset: HEBREW[1].length - 1,
    });
  });

  test('an empty cell is left toward the key', async ({page}) => {
    // The cells in document order are right to left: 0, 1 (emptied), 2.
    await emptyCell(page, HEBREW[1]);
    await clickCell(page, 1);
    await press(page, 'ArrowLeft');
    expect(await caretCellIndex(page)).toBe(2);
    await clickCell(page, 1);
    await press(page, 'ArrowRight');
    expect(await caretCellIndex(page)).toBe(0);
  });

  test("a number, a date, or digits or Latin letters at the edge keep today's keys, Arabic-Indic digits included", async ({
    page,
  }) => {
    // Neither edge letter reads right to left, so the table plugin decides, as
    // before: the caret leaves the cell instead of moving in its text.
    for (const [text, at, key] of [
      ['42', 'start', 'ArrowLeft'],
      ['42', 'end', 'ArrowRight'],
      ['2026-01-01', 'start', 'ArrowLeft'],
      ['2026-01-01', 'end', 'ArrowRight'],
      ['שלב Step', 'end', 'ArrowRight'],
      ['שלב 2', 'end', 'ArrowRight'],
      ['٤٢', 'start', 'ArrowLeft'],
      ['٤٢', 'end', 'ArrowRight'],
      ['الخطوة ٣٤', 'end', 'ArrowRight'],
      ['۲۰۲۷', 'end', 'ArrowRight'],
    ] as const) {
      await caretAt(page, HEBREW[1], 'end');
      await page.keyboard.press('Shift+Home');
      await page.keyboard.type(text);
      await caretAt(page, text, at);
      await press(page, key);
      expect((await caret(page)).cell).not.toBe(text);
      await caretAt(page, text, 'end');
      await page.keyboard.press('Shift+Home');
      await page.keyboard.type(HEBREW[1]);
    }
  });

  test('punctuation or emoji at the edge of right-to-left text, or a cell of punctuation only, is part of the text', async ({
    page,
  }) => {
    // The nearest letter past the punctuation or emoji reads right to left, or
    // the cell has no letter and takes the table's direction, so the key that
    // points into the text moves the caret into it.
    for (const [text, at, key] of [
      ['אחראי.', 'end', 'ArrowRight'],
      ['מי אחראי?', 'end', 'ArrowRight'],
      ['(אחראי)', 'start', 'ArrowLeft'],
      ['תודה 👍', 'end', 'ArrowRight'],
      ['תודה ❤️', 'end', 'ArrowRight'],
      ['👍 תודה', 'start', 'ArrowLeft'],
      ['-', 'end', 'ArrowRight'],
      ['-', 'start', 'ArrowLeft'],
    ] as const) {
      await caretAt(page, HEBREW[1], 'end');
      await page.keyboard.press('Shift+Home');
      await page.keyboard.type(text);
      await caretAt(page, text, at);
      await press(page, key);
      expect((await caret(page)).cell).toBe(text);
      await caretAt(page, text, 'end');
      await page.keyboard.press('Shift+Home');
      await page.keyboard.type(HEBREW[1]);
    }
  });

  test('Shift with an arrow key is left to the table plugin', async ({
    page,
  }) => {
    // From the start (right edge) of the first cell's text, Shift+ArrowLeft
    // selects that cell, as the table plugin does without this change.
    await caretAt(page, HEBREW[0], 'start');
    await press(page, 'Shift+ArrowLeft');
    const selection = await page.evaluate(() => {
      const root = document.querySelector(
        '#storybook-root [contenteditable="true"]',
      ) as HTMLElement & {
        __lexicalEditor: {
          getEditorState(): {_selection: object | null};
        };
      };
      const current = root.__lexicalEditor.getEditorState()._selection;
      return current != null && 'tableKey' in current ? 'cells' : 'text';
    });
    expect(selection).toBe('cells');
  });

  test('a merged cell is the cell on its side too', async ({page}) => {
    // The first two header cells become one cell over two columns.
    await page.evaluate(() => {
      const root = document.querySelector(
        '#storybook-root [contenteditable="true"]',
      ) as HTMLElement & {
        __lexicalEditor: {
          getEditorState(): {toJSON(): {root: {children: Node[]}}};
          parseEditorState(json: unknown): unknown;
          setEditorState(state: unknown): void;
        };
      };
      type Node = {type: string; children?: Node[]; colSpan?: number};
      const editor = root.__lexicalEditor;
      const json = editor.getEditorState().toJSON();
      const table = json.root.children.find(node => node.type === 'table');
      const header = table?.children?.[0];
      if (header?.children == null || header.children.length < 3) {
        throw new Error('no header row of three cells');
      }
      header.children[0].colSpan = 2;
      header.children.splice(1, 1);
      editor.setEditorState(editor.parseEditorState(json));
    });
    await expect(page.locator(CELLS).filter({hasText: HEBREW[1]})).toHaveCount(
      0,
    );

    // From the start (right edge) of the last cell, ArrowRight reaches the
    // merged cell on its right.
    await caretAt(page, HEBREW[2], 'start');
    await press(page, 'ArrowRight');
    expect((await caret(page)).cell).toBe(HEBREW[0]);
    // From the end (left edge) of the merged cell, ArrowLeft reaches the cell
    // on its left, and from its start ArrowLeft moves into its text.
    await caretAt(page, HEBREW[0], 'end');
    await press(page, 'ArrowLeft');
    expect((await caret(page)).cell).toBe(HEBREW[2]);
    await caretAt(page, HEBREW[0], 'start');
    await press(page, 'ArrowLeft');
    expect(await caret(page)).toEqual({cell: HEBREW[0], offset: 1});

    // Emptied, the merged cell is left toward each key: ArrowLeft to the
    // last cell, ArrowRight to nothing further right (the caret stays).
    await emptyCell(page, HEBREW[0]);
    await clickCell(page, 0);
    await press(page, 'ArrowLeft');
    expect((await caret(page)).cell).toBe(HEBREW[2]);
  });
});

test('a left-to-right table keeps its arrow keys', async ({page}) => {
  await open(page, 'ltr');
  await caretAt(page, 'Step', 'end');
  await press(page, 'ArrowRight');
  expect((await caret(page)).cell).toBe('Owner');
  await caretAt(page, 'Owner', 'start');
  await press(page, 'ArrowLeft');
  expect((await caret(page)).cell).toBe('Step');
});

test('left-to-right text in a right-to-left table keeps its arrow keys', async ({
  page,
}) => {
  // Which side an arrow takes at the edge of such text is an open question;
  // until it is decided, the next cell in reading order stays the answer.
  await open(page, 'rtl');
  await caretAt(page, 'Step', 'end');
  await press(page, 'ArrowRight');
  expect((await caret(page)).cell).toBe('Owner');
});
