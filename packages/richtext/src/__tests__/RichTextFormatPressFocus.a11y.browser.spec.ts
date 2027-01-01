// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope richtext/* ^(apps/storybook/stories/RichTextEditor\.stories|packages/richtext/src/__tests__/RichTextFormatPressFocus) ^packages/richtext/src/RichText(EditorToolbar|EditorSelectionToolbar)

/**
 * @file RichTextFormatPressFocus.a11y.browser.spec.ts
 * @input The built Storybook's "With selection toolbar" and "With toolbar"
 *   RichTextEditor stories.
 * @output Real-browser proof that a format button pressed from the keyboard
 *   keeps focus, in the selection toolbar and in RichTextEditorToolbar: the
 *   format applies, the selected words stay, a second Enter or Space toggles
 *   the format again instead of replacing them, arrow keys move along the
 *   toolbar, and Escape (selection toolbar) returns to the text with the words
 *   selected. A pointer press still leaves focus in the text.
 *
 * Run after building Storybook:
 *   pnpm storybook:build
 *   pnpm exec playwright test RichTextFormatPressFocus --project chromium
 */

import {
  expect,
  test,
  type Locator,
  type Page,
} from '@astryxdesign/a11y-spec/playwright';
import {
  DEFAULT_STORYBOOK_DIR,
  serveStorybook,
  type StaticServer,
} from '@astryxdesign/a11y-spec/storybook';

const STORYBOOK_DIR = process.env.ASTRYX_STORYBOOK_DIR ?? DEFAULT_STORYBOOK_DIR;
const SELECTION_STORY = 'richtext-richtexteditor--with-selection-toolbar';
const TOOLBAR_STORY = 'richtext-richtexteditor--with-toolbar';
const LINE = 'The next paragraph stays where it is.';
const WORDS = 'next paragraph';

let storybook: StaticServer;

test.beforeAll(async () => {
  storybook = await serveStorybook(STORYBOOK_DIR);
});

test.afterAll(async () => {
  await storybook?.close();
});

/** Opens a story with one line typed in the editor and `WORDS` selected. */
async function openWithSelection(page: Page, story: string) {
  await page.goto(
    `${storybook.origin}/iframe.html?id=${story}&viewMode=story&globals=astryxTheme:neutral;colorMode:light;direction:ltr`,
    {waitUntil: 'load'},
  );
  const editor = page.getByRole('textbox', {name: 'Notes'});
  await editor.click();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.press('Delete');
  await page.keyboard.type(LINE);
  await page.evaluate(
    ({line, words}) => {
      const root = document.querySelector('[contenteditable="true"]');
      const walker = document.createTreeWalker(
        root as Node,
        NodeFilter.SHOW_TEXT,
      );
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        if (node.textContent === line) {
          const start = line.indexOf(words);
          document
            .getSelection()
            ?.setBaseAndExtent(node, start, node, start + words.length);
          return;
        }
      }
      throw new Error('no text run holds the line');
    },
    {line: LINE, words: WORDS},
  );
  // Lexical reads a selection that script sets on the asynchronous
  // selectionchange event. An editor update that lands after a key has moved
  // focus out puts focus back into the text, so wait until the editor's own
  // selection holds the words before the first key.
  await page.waitForFunction(words => {
    const root = document.querySelector('[contenteditable="true"]') as
      | (HTMLElement & {
          __lexicalEditor?: {
            getEditorState(): {
              _selection: {getTextContent(): string} | null;
              read<T>(callback: () => T): T;
            };
          };
        })
      | null;
    const state = root?.__lexicalEditor?.getEditorState();
    const selection = state?._selection;
    return (
      state != null &&
      selection != null &&
      state.read(() => selection.getTextContent()) === words
    );
  }, WORDS);
  return editor;
}

const pageSelection = (page: Page) =>
  page.evaluate(() => document.getSelection()?.toString() ?? '');

async function expectWordsKept(editor: Locator) {
  await expect(editor).toHaveText(LINE);
}

/** Presses ArrowRight until `target` holds focus, as a keyboard user walks a toolbar. */
async function arrowTo(page: Page, target: Locator) {
  for (let step = 0; step < 16; step += 1) {
    if (await target.evaluate(node => node === document.activeElement)) {
      return;
    }
    await page.keyboard.press('ArrowRight');
  }
  throw new Error('arrow keys did not reach the control');
}

/** RichTextEditorToolbar: the toolbar that holds the format buttons. */
const formattingToolbar = (page: Page) =>
  page
    .getByRole('toolbar')
    .filter({has: page.getByRole('button', {name: 'Bold'})})
    .first();

test('a format pressed from the keyboard in the selection toolbar keeps focus there', async ({
  page,
}) => {
  const editor = await openWithSelection(page, SELECTION_STORY);
  const toolbar = page.getByRole('toolbar', {name: 'Selected text'});
  await expect(toolbar).toBeVisible();
  const bold = toolbar.getByRole('button', {name: 'Bold'});

  await page.keyboard.press('Alt+F10');
  await expect(bold).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(bold).toHaveAttribute('aria-pressed', 'true');
  await expect(bold).toBeFocused();
  expect(await pageSelection(page)).toBe(WORDS);

  // A second Enter, then Space, toggle the format; neither types into the text.
  await page.keyboard.press('Enter');
  await expect(bold).toHaveAttribute('aria-pressed', 'false');
  await page.keyboard.press('Space');
  await expect(bold).toHaveAttribute('aria-pressed', 'true');
  await expect(bold).toBeFocused();
  await expectWordsKept(editor);

  await page.keyboard.press('ArrowRight');
  const italic = toolbar.getByRole('button', {name: 'Italic'});
  await expect(italic).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(italic).toHaveAttribute('aria-pressed', 'true');
  await expect(italic).toBeFocused();

  await page.keyboard.press('Escape');
  await expect(editor).toBeFocused();
  expect(await pageSelection(page)).toBe(WORDS);
  await expectWordsKept(editor);
});

test('a pointer press in the selection toolbar leaves focus in the text', async ({
  page,
}) => {
  const editor = await openWithSelection(page, SELECTION_STORY);
  const toolbar = page.getByRole('toolbar', {name: 'Selected text'});
  const bold = toolbar.getByRole('button', {name: 'Bold'});
  await bold.click();
  await expect(bold).toHaveAttribute('aria-pressed', 'true');
  await expect(editor).toBeFocused();
  expect(await pageSelection(page)).toBe(WORDS);
});

test('a format pressed from the keyboard in RichTextEditorToolbar keeps focus there', async ({
  page,
}) => {
  const editor = await openWithSelection(page, TOOLBAR_STORY);
  const toolbar = formattingToolbar(page);
  const bold = toolbar.getByRole('button', {name: 'Bold'});
  const italic = toolbar.getByRole('button', {name: 'Italic'});

  // The keyboard reaches the toolbar before the text: Escape leaves the
  // text's Tab handling, and Shift+Tab moves to the toolbar's tab stop.
  await page.keyboard.press('Escape');
  await page.keyboard.press('Shift+Tab');
  await expect(toolbar.locator(':focus')).toHaveCount(1);
  await arrowTo(page, bold);
  await page.keyboard.press('Enter');
  await expect(bold).toHaveAttribute('aria-pressed', 'true');
  await expect(bold).toBeFocused();

  await page.keyboard.press('Space');
  await expect(bold).toHaveAttribute('aria-pressed', 'false');
  await expect(bold).toBeFocused();
  await expectWordsKept(editor);

  await page.keyboard.press('ArrowRight');
  await expect(italic).toBeFocused();
});

test('a pointer press in RichTextEditorToolbar leaves focus in the text', async ({
  page,
}) => {
  const editor = await openWithSelection(page, TOOLBAR_STORY);
  const bold = formattingToolbar(page).getByRole('button', {name: 'Bold'});
  await bold.click();
  await expect(bold).toHaveAttribute('aria-pressed', 'true');
  await expect(editor).toBeFocused();
  expect(await pageSelection(page)).toBe(WORDS);
});
