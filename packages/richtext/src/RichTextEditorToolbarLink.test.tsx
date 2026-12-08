// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file RichTextEditorToolbarLink.test.tsx
 * @input Uses vitest, @testing-library/react, Lexical, RichTextEditor and
 *   RichTextEditorToolbar
 * @output Tests for the toolbar's link popover: a non-modal Popover anchored
 *   to the Link button that holds one URL field and Apply, Remove, and Cancel
 *   icon buttons; Enter applies; Escape and Cancel give the editor back its
 *   focus and selection; an invalid URL keeps focus in the field with an
 *   inline error; Cmd/Ctrl+K opens it; `promptForUrl` still replaces it.
 * @position Testing; validates the link UI of RichTextEditorToolbar.tsx
 */

import {beforeAll, describe, expect, it, vi} from 'vitest';
import {act, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {useEffect, type ReactElement} from 'react';
import {useLexicalComposerContext} from '@lexical/react/LexicalComposerContext';
import {
  $createAutoLinkNode,
  $createLinkNode,
  $isLinkNode,
  createLinkMatcherWithRegExp,
  TOGGLE_LINK_COMMAND,
} from '@lexical/link';
import {
  $createLineBreakNode,
  $createParagraphNode,
  $createRangeSelection,
  $createTextNode,
  $getRoot,
  $getSelection,
  $isElementNode,
  $isRangeSelection,
  $setSelection,
  type ElementNode,
  type LexicalEditor,
  type LexicalNode,
  type TextNode,
} from 'lexical';
import {
  editorStateJSONToMarkdown,
  markdownToEditorStateJSON,
} from './markdownSerializers';
import {RichTextEditor} from './RichTextEditor';
import {RichTextEditorAutoLinkPlugin} from './RichTextEditorAutoLinkPlugin';
import {
  RICHTEXT_ICON_KEYS,
  RichTextEditorToolbar,
} from './RichTextEditorToolbar';
import {registerIcons, resetIcons} from '@astryxdesign/core/Icon';

// The popover's surface is a native popover, which jsdom does not draw open.
const h = {hidden: true} as const;

beforeAll(() => {
  // jsdom's Range has no geometry; Lexical measures it when it scrolls a
  // selection into view in a focused editor.
  if (typeof Range.prototype.getBoundingClientRect !== 'function') {
    Range.prototype.getBoundingClientRect = () => new DOMRect();
  }
  // jsdom has no scrolling; opening the form brings the Link button into view.
  if (typeof Element.prototype.scrollIntoView !== 'function') {
    Element.prototype.scrollIntoView = () => {};
  }
});

function CaptureEditor({onReady}: {onReady: (editor: LexicalEditor) => void}) {
  const [editor] = useLexicalComposerContext();
  useEffect(() => {
    onReady(editor);
  }, [editor, onReady]);
  return null;
}

async function renderEditor(
  toolbar: ReactElement = <RichTextEditorToolbar />,
  extraPlugins: ReactElement | null = null,
): Promise<LexicalEditor> {
  let captured: LexicalEditor | null = null;
  render(
    <RichTextEditor
      label="Notes"
      toolbar={toolbar}
      plugins={
        <>
          {extraPlugins}
          <CaptureEditor onReady={editor => (captured = editor)} />
        </>
      }
    />,
  );
  await waitFor(() => expect(captured).not.toBeNull());
  return captured as unknown as LexicalEditor;
}

/**
 * Focuses the editor and seeds one paragraph with a selection, as a person
 * leaves it before pressing Link. Plain: "Ship it today." with "Ship"
 * selected. With `link`: "See the docs today.", "the docs" linked to
 * https://example.com/docs and selected.
 */
async function seed(
  editor: LexicalEditor,
  {link = false, autoLinkTo = null as string | null} = {},
) {
  // jsdom collapses the page's selection into an element that takes focus
  // and reports it a task later: let that land before selecting.
  act(() => editor.getRootElement()?.focus());
  await act(async () => {});
  act(() => {
    editor.update(
      () => {
        const root = $getRoot();
        root.clear();
        const paragraph = $createParagraphNode();
        root.append(paragraph);
        if (autoLinkTo != null) {
          const words = $createTextNode('the docs');
          paragraph.append(
            $createTextNode('See '),
            $createAutoLinkNode(autoLinkTo).append(words),
            $createTextNode(' today.'),
          );
          words.select(0, words.getTextContentSize());
        } else if (link) {
          const words = $createTextNode('the docs');
          paragraph.append(
            $createTextNode('See '),
            $createLinkNode('https://example.com/docs').append(words),
            $createTextNode(' today.'),
          );
          words.select(0, words.getTextContentSize());
        } else {
          const text = $createTextNode('Ship it today.');
          paragraph.append(text);
          text.select(0, 4);
        }
      },
      {discrete: true},
    );
  });
  await act(async () => {});
  expect(editor.getRootElement()).toHaveFocus();
  expect(document.getSelection()?.toString()).toBe(
    link || autoLinkTo != null ? 'the docs' : 'Ship',
  );
}

function selectedText(editor: LexicalEditor): string {
  return editor
    .getEditorState()
    .read(() => $getSelection()?.getTextContent() ?? '');
}

function linksIn(editor: LexicalEditor) {
  return editor.getEditorState().read(() => {
    const links: Array<{url: string; target: string | null; text: string}> = [];
    const visit = (node: LexicalNode) => {
      if ($isLinkNode(node)) {
        links.push({
          url: node.getURL(),
          target: node.getTarget(),
          text: node.getTextContent(),
        });
      }
      if ($isElementNode(node)) {
        node.getChildren().forEach(visit);
      }
    };
    visit($getRoot());
    return links;
  });
}

/**
 * The text of the tooltip a button shows. A tooltip that repeats the
 * button's name is not its description, so the tooltip's own text is read:
 * its layer once it has shown, or before then the hidden copy of its text.
 */
async function tooltipOf(button: HTMLElement): Promise<string> {
  const described = (button.getAttribute('aria-describedby') ?? '')
    .split(' ')
    .map(id => document.getElementById(id)?.textContent ?? '')
    .join(' ')
    .trim();
  if (described !== '') {
    return described;
  }
  // A tooltip that repeats the name describes nothing, and its layer mounts
  // at its first show, so hover to read it.
  const name = button.getAttribute('aria-label') ?? '';
  fireEvent.mouseEnter(button);
  fireEvent.pointerMove(button);
  const text = await waitFor(() => {
    const tooltip = Array.from(
      document.querySelectorAll<HTMLElement>('[role="tooltip"]'),
    ).find(element => element.textContent === name);
    expect(tooltip).toBeDefined();
    return tooltip?.textContent ?? '';
  });
  fireEvent.mouseLeave(button);
  return text;
}

async function openFromLinkButton() {
  const button = screen.getByRole('button', {name: 'Link'});
  // The button keeps the editor's selection: its press never takes focus.
  expect(fireEvent.mouseDown(button)).toBe(false);
  fireEvent.click(button);
  const field = await screen.findByRole('textbox', {name: 'URL', ...h});
  await waitFor(() => expect(field).toHaveFocus());
  return {button, field};
}

describe('RichTextEditorToolbar link popover', () => {
  it('opens a non-modal popover anchored to the Link button, outside the toolbar', async () => {
    const editor = await renderEditor();
    await seed(editor);
    const {button, field} = await openFromLinkButton();

    const popover = screen.getByRole('dialog', {name: 'Insert link', ...h});
    expect(popover).not.toHaveAttribute('aria-modal');
    expect(popover).toContainElement(field);
    // No modal dialog: the page stays usable around the popover.
    expect(document.querySelector('dialog')).toBeNull();
    expect(button).toHaveAttribute('aria-haspopup', 'dialog');
    expect(button).toHaveAttribute('aria-expanded', 'true');
    const controlled = document.getElementById(
      button.getAttribute('aria-controls') ?? '',
    );
    expect(controlled).not.toBeNull();
    expect(controlled).toContainElement(popover);
    // Outside the toolbar's roving tab stop, so Tab moves through the form.
    expect(screen.getByRole('toolbar')).not.toContainElement(popover);
    // Anchored to a wrapper around the button, which a press never scales,
    // not to the button itself.
    const anchor = button.parentElement as HTMLElement;
    expect(anchor.getAttribute('style') ?? '').toContain('anchor-name');
    expect(button.getAttribute('style') ?? '').not.toContain('anchor-name');
  });

  it('holds one plain-text URL field with a placeholder', async () => {
    const editor = await renderEditor();
    await seed(editor);
    const {field} = await openFromLinkButton();

    const textboxes = screen.getAllByRole('textbox', h);
    expect(textboxes).toHaveLength(2);
    expect(textboxes).toContain(screen.getByRole('textbox', {name: 'Notes'}));
    expect(textboxes).toContain(field);
    expect(field).toHaveAttribute('type', 'text');
    expect(field).toHaveAttribute('inputmode', 'url');
    expect(field).toHaveAttribute('autocomplete', 'url');
    expect(field).toHaveAttribute('spellcheck', 'false');
    expect(field).toHaveAttribute('placeholder', 'example.com');
    expect(field).toHaveValue('');
  });

  it('offers Apply and Cancel as icon buttons with tooltips, and no Remove outside a link', async () => {
    const editor = await renderEditor();
    await seed(editor);
    await openFromLinkButton();

    const popover = screen.getByRole('dialog', {name: 'Insert link', ...h});
    const buttons = [...popover.querySelectorAll('button')];
    expect(buttons.map(button => button.getAttribute('aria-label'))).toEqual([
      'Add link',
      'Cancel',
    ]);
    for (const button of buttons) {
      // Icon-only: the name is the label, the glyph is decorative.
      expect(button.textContent).toBe('');
      expect(button.querySelector('svg')).not.toBeNull();
      expect(await tooltipOf(button)).toBe(button.getAttribute('aria-label'));
    }
  });

  it('draws Apply and Cancel from the shared check and close icons, with no new richtext keys', async () => {
    registerIcons({
      check: <svg data-testid="shared-check" />,
      close: <svg data-testid="shared-close" />,
    });
    try {
      const editor = await renderEditor();
      await seed(editor);
      await openFromLinkButton();
      expect(
        screen
          .getByRole('button', {name: 'Add link', ...h})
          .querySelector('[data-testid="shared-check"]'),
      ).not.toBeNull();
      expect(
        screen
          .getByRole('button', {name: 'Cancel', ...h})
          .querySelector('[data-testid="shared-close"]'),
      ).not.toBeNull();
      expect(Object.keys(RICHTEXT_ICON_KEYS)).not.toEqual(
        expect.arrayContaining(['applyLink', 'removeLink', 'cancel']),
      );
    } finally {
      resetIcons();
    }
  });

  it('edits a link the selection is in, and Remove unlinks it keeping the text', async () => {
    const editor = await renderEditor();
    await seed(editor, {link: true});
    const {button, field} = await openFromLinkButton();

    expect(
      screen.getByRole('dialog', {name: 'Edit link', ...h}),
    ).toBeInTheDocument();
    expect(field).toHaveValue('https://example.com/docs');
    expect(
      screen.getByRole('button', {name: 'Update link', ...h}),
    ).toBeInTheDocument();
    const remove = screen.getByRole('button', {name: 'Remove link', ...h});
    expect(await tooltipOf(remove)).toBe('Remove link');

    fireEvent.click(remove);
    await waitFor(() => expect(linksIn(editor)).toEqual([]));
    expect(
      editor.getEditorState().read(() => $getRoot().getTextContent()),
    ).toBe('See the docs today.');
    await waitFor(() =>
      expect(button).toHaveAttribute('aria-expanded', 'false'),
    );
    expect(editor.getRootElement()).toHaveFocus();
  });

  it('treats a refused auto-link as plain text: the Link button is not pressed and the form adds a link', async () => {
    const editor = await renderEditor();
    await seed(editor, {autoLinkTo: 'data:text/plain,note'});
    await waitFor(() =>
      expect(screen.getByRole('button', {name: 'Link'})).toHaveAttribute(
        'aria-pressed',
        'false',
      ),
    );
    await openFromLinkButton();

    expect(
      screen.getByRole('dialog', {name: 'Insert link', ...h}),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', {name: 'Remove link', ...h}),
    ).toBeNull();
  });

  it('offers no refused auto-link destination to edit, and stores none', async () => {
    // A destination core Markdown refuses as a link.
    const refused = 'data:text/plain,note';
    const editor = await renderEditor();
    await seed(editor, {autoLinkTo: refused});
    const {field} = await openFromLinkButton();

    expect(field).not.toHaveValue(refused);
    expect(JSON.stringify(editor.getEditorState().toJSON())).not.toContain(
      refused,
    );
  });

  it('makes a refused auto-link a working link when a valid URL is applied', async () => {
    const editor = await renderEditor();
    await seed(editor, {autoLinkTo: 'data:text/plain,note'});
    const {field} = await openFromLinkButton();

    fireEvent.change(field, {target: {value: 'https://valid.example/'}});
    fireEvent.keyDown(field, {key: 'Enter'});

    await waitFor(() =>
      expect(linksIn(editor)).toEqual([
        {url: 'https://valid.example/', target: '_blank', text: 'the docs'},
      ]),
    );
    expect(
      editor
        .getRootElement()
        ?.querySelector('a[href="https://valid.example/"]'),
    ).toHaveTextContent('the docs');
  });

  it('keeps a refused auto-link as text when a link toggle runs with the auto-link plugin on', async () => {
    const noteMatcher = createLinkMatcherWithRegExp(
      /\bnote-\d+\b/,
      note => `data:text/plain,${note}`,
    );
    const editor = await renderEditor(
      <RichTextEditorToolbar />,
      <RichTextEditorAutoLinkPlugin matchers={[noteMatcher]} />,
    );
    act(() => editor.getRootElement()?.focus());
    await act(async () => {});
    act(() => {
      editor.update(
        () => {
          const words = $createTextNode('note-1');
          $getRoot()
            .clear()
            .append(
              $createParagraphNode().append(
                $createTextNode('See '),
                $createAutoLinkNode('data:text/plain,note-1').append(words),
                $createTextNode(' today.'),
              ),
            );
          words.select(0, words.getTextContentSize());
        },
        {discrete: true},
      );
    });
    await act(async () => {});
    // What Remove sends; the auto-link plugin answers it by toggling the
    // auto-link's unlinked state.
    act(() => {
      editor.dispatchCommand(TOGGLE_LINK_COMMAND, null);
    });

    await act(async () => {});
    expect(editor.getRootElement()?.querySelector('a')).toBeNull();
    expect(editor.read(() => $getRoot().getTextContent())).toBe(
      'See note-1 today.',
    );
  });

  it('links the whole selection when it runs past a refused auto-link', async () => {
    const editor = await renderEditor();
    await seed(editor, {autoLinkTo: 'data:text/plain,note'});
    act(() => {
      editor.update(
        () => {
          const paragraph = $getRoot().getFirstChildOrThrow<ElementNode>();
          const first = paragraph.getFirstDescendant<TextNode>();
          const last = paragraph.getLastDescendant<TextNode>();
          if (first == null || last == null) {
            throw new Error('The paragraph holds no text');
          }
          const selection = $createRangeSelection();
          selection.anchor.set(first.getKey(), 0, 'text');
          selection.focus.set(last.getKey(), last.getTextContentSize(), 'text');
          $setSelection(selection);
        },
        {discrete: true},
      );
    });
    const {field} = await openFromLinkButton();

    fireEvent.change(field, {target: {value: 'https://valid.example/'}});
    fireEvent.keyDown(field, {key: 'Enter'});

    await waitFor(() =>
      expect(
        [
          ...(editor
            .getRootElement()
            ?.querySelectorAll('a[href="https://valid.example/"]') ?? []),
        ]
          .map(anchor => anchor.textContent)
          .join(''),
      ).toBe('See the docs today.'),
    );
  });

  it('keeps a live auto-link at its own address when a range that runs past it is linked', async () => {
    const editor = await renderEditor();
    act(() => editor.getRootElement()?.focus());
    await act(async () => {});
    act(() => {
      editor.update(
        () => {
          const paragraph = $createParagraphNode().append(
            $createTextNode('See '),
            $createAutoLinkNode('https://example.com/').append(
              $createTextNode('https://example.com/'),
            ),
            $createTextNode(' today.'),
          );
          $getRoot().clear().append(paragraph);
          const first = paragraph.getFirstDescendant<TextNode>();
          const last = paragraph.getLastDescendant<TextNode>();
          if (first == null || last == null) {
            throw new Error('The paragraph holds no text');
          }
          const selection = $createRangeSelection();
          selection.anchor.set(first.getKey(), 0, 'text');
          selection.focus.set(last.getKey(), last.getTextContentSize(), 'text');
          $setSelection(selection);
        },
        {discrete: true},
      );
    });
    await act(async () => {});
    const {field} = await openFromLinkButton();

    fireEvent.change(field, {target: {value: 'https://valid.example/'}});
    fireEvent.keyDown(field, {key: 'Enter'});

    await waitFor(() =>
      expect(linksIn(editor)).toEqual([
        {url: 'https://valid.example/', target: '_blank', text: 'See '},
        {
          url: 'https://example.com/',
          target: null,
          text: 'https://example.com/',
        },
        {url: 'https://valid.example/', target: '_blank', text: ' today.'},
      ]),
    );
  });

  it('edits the live auto-links a selection made only of auto-links covers', async () => {
    const editor = await renderEditor();
    act(() => editor.getRootElement()?.focus());
    await act(async () => {});
    act(() => {
      editor.update(
        () => {
          const one = $createTextNode('https://one.example/');
          const two = $createTextNode('https://two.example/');
          $getRoot()
            .clear()
            .append(
              $createParagraphNode().append(
                $createAutoLinkNode('https://one.example/').append(one),
                $createAutoLinkNode('https://two.example/').append(two),
              ),
            );
          const selection = $createRangeSelection();
          selection.anchor.set(one.getKey(), 0, 'text');
          selection.focus.set(two.getKey(), two.getTextContentSize(), 'text');
          $setSelection(selection);
        },
        {discrete: true},
      );
    });
    await act(async () => {});
    const {field} = await openFromLinkButton();

    fireEvent.change(field, {target: {value: 'https://valid.example/'}});
    fireEvent.keyDown(field, {key: 'Enter'});

    // Both become regular links to the new address, which Lexical joins.
    await waitFor(() =>
      expect(linksIn(editor)).toEqual([
        {
          url: 'https://valid.example/',
          target: '_blank',
          text: 'https://one.example/https://two.example/',
        },
      ]),
    );
  });

  it('edits the live auto-links a selection covers across paragraphs', async () => {
    const editor = await renderEditor();
    act(() => editor.getRootElement()?.focus());
    await act(async () => {});
    act(() => {
      editor.update(
        () => {
          const one = $createTextNode('https://one.example/');
          const two = $createTextNode('https://two.example/');
          $getRoot()
            .clear()
            .append(
              $createParagraphNode().append(
                $createAutoLinkNode('https://one.example/').append(one),
              ),
              $createParagraphNode().append(
                $createAutoLinkNode('https://two.example/').append(two),
              ),
            );
          const selection = $createRangeSelection();
          selection.anchor.set(one.getKey(), 0, 'text');
          selection.focus.set(two.getKey(), two.getTextContentSize(), 'text');
          $setSelection(selection);
        },
        {discrete: true},
      );
    });
    await act(async () => {});
    const {field} = await openFromLinkButton();

    fireEvent.change(field, {target: {value: 'https://valid.example/'}});
    fireEvent.keyDown(field, {key: 'Enter'});

    await waitFor(() =>
      expect(linksIn(editor).map(link => link.url)).toEqual([
        'https://valid.example/',
        'https://valid.example/',
      ]),
    );
  });

  it('edits a live auto-link whose line a selection from the end of the line above covers', async () => {
    const editor = await renderEditor();
    act(() => editor.getRootElement()?.focus());
    await act(async () => {});
    act(() => {
      editor.update(
        () => {
          const above = $createTextNode('Notes');
          const words = $createTextNode('https://one.example/');
          $getRoot()
            .clear()
            .append(
              $createParagraphNode().append(above),
              $createParagraphNode().append(
                $createAutoLinkNode('https://one.example/').append(words),
              ),
            );
          const selection = $createRangeSelection();
          selection.anchor.set(
            above.getKey(),
            above.getTextContentSize(),
            'text',
          );
          selection.focus.set(
            words.getKey(),
            words.getTextContentSize(),
            'text',
          );
          $setSelection(selection);
        },
        {discrete: true},
      );
    });
    await act(async () => {});
    const {field} = await openFromLinkButton();

    fireEvent.change(field, {target: {value: 'https://valid.example/'}});
    fireEvent.keyDown(field, {key: 'Enter'});

    await waitFor(() =>
      expect(linksIn(editor).map(link => link.url)).toEqual([
        'https://valid.example/',
      ]),
    );
  });

  it('makes no link of only the space between two auto-links in a range', async () => {
    const editor = await renderEditor();
    act(() => editor.getRootElement()?.focus());
    await act(async () => {});
    act(() => {
      editor.update(
        () => {
          const one = $createTextNode('https://one.example/');
          const two = $createTextNode('https://two.example/');
          $getRoot()
            .clear()
            .append(
              $createParagraphNode().append(
                $createAutoLinkNode('https://one.example/').append(one),
                $createTextNode(' '),
                $createAutoLinkNode('https://two.example/').append(two),
              ),
            );
          const selection = $createRangeSelection();
          selection.anchor.set(one.getKey(), 0, 'text');
          selection.focus.set(two.getKey(), two.getTextContentSize(), 'text');
          $setSelection(selection);
        },
        {discrete: true},
      );
    });
    await act(async () => {});
    const {button, field} = await openFromLinkButton();

    fireEvent.change(field, {target: {value: 'https://valid.example/'}});
    fireEvent.keyDown(field, {key: 'Enter'});

    await waitFor(() =>
      expect(button).toHaveAttribute('aria-expanded', 'false'),
    );
    expect(linksIn(editor)).toEqual([
      {url: 'https://one.example/', target: null, text: 'https://one.example/'},
      {url: 'https://two.example/', target: null, text: 'https://two.example/'},
    ]);
  });

  it('still joins two links and the space between them into one link', async () => {
    const editor = await renderEditor();
    act(() => editor.getRootElement()?.focus());
    await act(async () => {});
    act(() => {
      editor.update(
        () => {
          const alpha = $createTextNode('alpha');
          const beta = $createTextNode('beta');
          $getRoot()
            .clear()
            .append(
              $createParagraphNode().append(
                $createLinkNode('https://alpha.example/').append(alpha),
                $createTextNode(' '),
                $createLinkNode('https://beta.example/').append(beta),
              ),
            );
          const selection = $createRangeSelection();
          selection.anchor.set(alpha.getKey(), 0, 'text');
          selection.focus.set(beta.getKey(), beta.getTextContentSize(), 'text');
          $setSelection(selection);
        },
        {discrete: true},
      );
    });
    await act(async () => {});
    const {field} = await openFromLinkButton();

    fireEvent.change(field, {target: {value: 'https://valid.example/'}});
    fireEvent.keyDown(field, {key: 'Enter'});

    await waitFor(() =>
      expect(linksIn(editor)).toEqual([
        {url: 'https://valid.example/', target: '_blank', text: 'alpha beta'},
      ]),
    );
  });

  it('makes no link of only the line break between two auto-links in a range', async () => {
    const editor = await renderEditor();
    act(() => editor.getRootElement()?.focus());
    await act(async () => {});
    act(() => {
      editor.update(
        () => {
          const one = $createTextNode('https://one.example/');
          const two = $createTextNode('https://two.example/');
          $getRoot()
            .clear()
            .append(
              $createParagraphNode().append(
                $createAutoLinkNode('https://one.example/').append(one),
                $createLineBreakNode(),
                $createAutoLinkNode('https://two.example/').append(two),
              ),
            );
          const selection = $createRangeSelection();
          selection.anchor.set(one.getKey(), 0, 'text');
          selection.focus.set(two.getKey(), two.getTextContentSize(), 'text');
          $setSelection(selection);
        },
        {discrete: true},
      );
    });
    await act(async () => {});
    const {button, field} = await openFromLinkButton();

    fireEvent.change(field, {target: {value: 'https://valid.example/'}});
    fireEvent.keyDown(field, {key: 'Enter'});

    await waitFor(() =>
      expect(button).toHaveAttribute('aria-expanded', 'false'),
    );
    // Only auto-links hold text here, so both are edited (the range-Apply rule);
    // the line break between them stays outside any link.
    expect(linksIn(editor).map(link => link.text)).toEqual([
      'https://one.example/',
      'https://two.example/',
    ]);
    expect(editor.getRootElement()?.querySelector('a br')).toBeNull();
  });

  it('keeps a whitespace-only link a person made when a range over it is linked', async () => {
    const editor = await renderEditor();
    act(() => editor.getRootElement()?.focus());
    await act(async () => {});
    act(() => {
      editor.update(
        () => {
          const space = $createTextNode(' ');
          $getRoot()
            .clear()
            .append(
              $createParagraphNode().append(
                $createTextNode('See'),
                $createLinkNode('https://space.example/').append(space),
                $createTextNode('today.'),
              ),
            );
          space.select(0, space.getTextContentSize());
        },
        {discrete: true},
      );
    });
    await act(async () => {});
    const {field} = await openFromLinkButton();

    fireEvent.change(field, {target: {value: 'https://valid.example/'}});
    fireEvent.keyDown(field, {key: 'Enter'});

    await waitFor(() =>
      expect(linksIn(editor)).toEqual([
        {url: 'https://valid.example/', target: '_blank', text: ' '},
      ]),
    );
  });

  it('edits a live auto-link the selection is inside', async () => {
    const editor = await renderEditor();
    act(() => editor.getRootElement()?.focus());
    await act(async () => {});
    act(() => {
      editor.update(
        () => {
          const words = $createTextNode('https://example.com/');
          $getRoot()
            .clear()
            .append(
              $createParagraphNode().append(
                $createTextNode('See '),
                $createAutoLinkNode('https://example.com/').append(words),
                $createTextNode(' today.'),
              ),
            );
          words.select(0, words.getTextContentSize());
        },
        {discrete: true},
      );
    });
    await act(async () => {});
    const {field} = await openFromLinkButton();

    fireEvent.change(field, {target: {value: 'https://valid.example/'}});
    fireEvent.keyDown(field, {key: 'Enter'});

    await waitFor(() =>
      expect(linksIn(editor).map(link => link.url)).toEqual([
        'https://valid.example/',
      ]),
    );
  });

  it('makes a re-pointed auto-link a regular link, so the Markdown export keeps its new address', async () => {
    const editor = await renderEditor();
    act(() => editor.getRootElement()?.focus());
    await act(async () => {});
    act(() => {
      editor.update(
        () => {
          const words = $createTextNode('https://example.com/');
          $getRoot()
            .clear()
            .append(
              $createParagraphNode().append(
                $createTextNode('See '),
                $createAutoLinkNode('https://example.com/').append(words),
                $createTextNode(' today.'),
              ),
            );
          words.select(0, 0);
        },
        {discrete: true},
      );
    });
    await act(async () => {});
    const {field} = await openFromLinkButton();

    fireEvent.change(field, {target: {value: 'https://valid.example/'}});
    fireEvent.keyDown(field, {key: 'Enter'});

    await waitFor(() =>
      expect(
        editor.read(() =>
          $getRoot()
            .getFirstChildOrThrow<ElementNode>()
            .getChildren()
            .map(node => node.getType()),
        ),
      ).toEqual(['text', 'link', 'text']),
    );
    const markdown = editorStateJSONToMarkdown(
      JSON.stringify(editor.getEditorState().toJSON()),
    );
    expect(markdown).toContain(
      '[https://example.com/](https://valid.example/)',
    );
    const reloaded = markdownToEditorStateJSON(markdown);
    expect(reloaded).toContain('https://valid.example/');
  });

  it('leaves the regular link alone when the auto-link plugin runs and typing goes on', async () => {
    const editor = await renderEditor(
      <RichTextEditorToolbar />,
      <RichTextEditorAutoLinkPlugin />,
    );
    act(() => editor.getRootElement()?.focus());
    await act(async () => {});
    act(() => {
      editor.update(
        () => {
          const words = $createTextNode('https://example.com/');
          $getRoot()
            .clear()
            .append(
              $createParagraphNode().append(
                $createTextNode('See '),
                $createAutoLinkNode('https://example.com/').append(words),
              ),
            );
          words.select(0, 0);
        },
        {discrete: true},
      );
    });
    await act(async () => {});
    const {field} = await openFromLinkButton();

    fireEvent.change(field, {target: {value: 'https://valid.example/'}});
    fireEvent.keyDown(field, {key: 'Enter'});
    await waitFor(() =>
      expect(linksIn(editor).map(link => link.url)).toEqual([
        'https://valid.example/',
      ]),
    );
    act(() => {
      editor.update(
        () => {
          $getRoot().selectEnd();
          const selection = $getSelection();
          if ($isRangeSelection(selection)) {
            selection.insertText(' and more');
          }
        },
        {discrete: true},
      );
    });

    expect(
      editor.read(() =>
        $getRoot()
          .getFirstChildOrThrow<ElementNode>()
          .getChildren()
          .map(node => node.getType()),
      ),
    ).toEqual(['text', 'link', 'text']);
    expect(linksIn(editor).map(link => link.url)).toEqual([
      'https://valid.example/',
    ]);
  });

  it('keeps a refused auto-link as text when a refused URL is applied', async () => {
    const refused = 'data:text/plain,note';
    const editor = await renderEditor();
    await seed(editor, {autoLinkTo: refused});
    const {field} = await openFromLinkButton();

    fireEvent.change(field, {target: {value: refused}});
    fireEvent.keyDown(field, {key: 'Enter'});

    await screen.findByText('Enter a valid http, https, mailto, or tel URL.');
    expect(editor.getRootElement()?.querySelector('a')).toBeNull();
    expect(JSON.stringify(editor.getEditorState().toJSON())).not.toContain(
      refused,
    );
  });

  it('applies the URL on Enter and gives the editor back its focus', async () => {
    const editor = await renderEditor();
    await seed(editor);
    const {button, field} = await openFromLinkButton();

    fireEvent.change(field, {target: {value: 'example.com'}});
    // The Enter is claimed, so it cannot go on to type a new line into the
    // editor, which has focus by then.
    expect(fireEvent.keyDown(field, {key: 'Enter'})).toBe(false);

    await waitFor(() =>
      expect(linksIn(editor)).toEqual([
        {url: 'https://example.com/', target: '_blank', text: 'Ship'},
      ]),
    );
    await waitFor(() =>
      expect(button).toHaveAttribute('aria-expanded', 'false'),
    );
    expect(editor.getRootElement()).toHaveFocus();
  });

  it('writes same-tab links when hasNewTabLinks is false', async () => {
    const editor = await renderEditor(
      <RichTextEditorToolbar hasNewTabLinks={false} />,
    );
    await seed(editor);
    const {field} = await openFromLinkButton();

    fireEvent.change(field, {target: {value: 'https://example.com/a'}});
    fireEvent.keyDown(field, {key: 'Enter'});

    await waitFor(() =>
      expect(linksIn(editor)).toEqual([
        {url: 'https://example.com/a', target: null, text: 'Ship'},
      ]),
    );
  });

  it.each([
    [
      'Escape',
      (field: HTMLElement) => fireEvent.keyDown(field, {key: 'Escape'}),
    ],
    [
      'Cancel',
      () => fireEvent.click(screen.getByRole('button', {name: 'Cancel', ...h})),
    ],
  ])(
    '%s closes it and returns focus and the selection to the editor',
    async (_name, dismiss) => {
      const editor = await renderEditor();
      await seed(editor);
      const {button, field} = await openFromLinkButton();
      fireEvent.change(field, {target: {value: 'example.com'}});

      dismiss(field);

      await waitFor(() =>
        expect(button).toHaveAttribute('aria-expanded', 'false'),
      );
      const root = editor.getRootElement();
      expect(root).toHaveFocus();
      expect(selectedText(editor)).toBe('Ship');
      const domSelection = document.getSelection();
      expect(root?.contains(domSelection?.anchorNode ?? null)).toBe(true);
      expect(domSelection?.toString()).toBe('Ship');
      expect(linksIn(editor)).toEqual([]);
    },
  );

  it('shows an inline error for an invalid URL and keeps focus in the field', async () => {
    const editor = await renderEditor();
    await seed(editor);
    const {button, field} = await openFromLinkButton();
    const message = 'Enter a valid http, https, mailto, or tel URL.';

    fireEvent.change(field, {target: {value: 'javascript:alert(1)'}});
    fireEvent.keyDown(field, {key: 'Enter'});

    await screen.findByText(message);
    expect(field).toHaveAttribute('aria-invalid', 'true');
    // The field is described by its error.
    const descriptions = (field.getAttribute('aria-describedby') ?? '')
      .split(' ')
      .map(id => document.getElementById(id)?.textContent ?? '');
    expect(descriptions).toContain(message);
    // Announced at once, through the persistent assertive live region.
    await waitFor(() =>
      expect(
        document.querySelector('[data-astryx-live-region="assertive"]'),
      ).toHaveTextContent(message),
    );
    expect(field).toHaveFocus();
    expect(button).toHaveAttribute('aria-expanded', 'true');
    expect(linksIn(editor)).toEqual([]);

    // Apply from its button: focus goes back to the field to fix it.
    const apply = screen.getByRole('button', {name: 'Add link', ...h});
    act(() => apply.focus());
    fireEvent.click(apply);
    await waitFor(() => expect(field).toHaveFocus());

    // Typing clears the error.
    fireEvent.change(field, {target: {value: 'example.com'}});
    expect(field).not.toHaveAttribute('aria-invalid');
    expect(screen.queryByText(message)).toBeNull();
  });

  it('opens on Cmd/Ctrl+K but not on Cmd/Ctrl+Shift+K', async () => {
    const editor = await renderEditor();
    await seed(editor);
    const root = editor.getRootElement() as HTMLElement;
    const button = screen.getByRole('button', {name: 'Link'});

    fireEvent.keyDown(root, {
      key: 'k',
      code: 'KeyK',
      ctrlKey: true,
      shiftKey: true,
    });
    fireEvent.keyDown(root, {
      key: 'k',
      code: 'KeyK',
      metaKey: true,
      shiftKey: true,
    });
    expect(button).toHaveAttribute('aria-expanded', 'false');

    // The Link button can be scrolled out of view; opening brings it back.
    const scrollIntoView = vi.fn();
    button.scrollIntoView = scrollIntoView;
    // jsdom is not an Apple platform, so the primary modifier is Ctrl.
    fireEvent.keyDown(root, {key: 'k', code: 'KeyK', ctrlKey: true});
    expect(scrollIntoView).toHaveBeenCalledWith({
      block: 'nearest',
      inline: 'nearest',
    });
    const field = await screen.findByRole('textbox', {name: 'URL', ...h});
    await waitFor(() => expect(field).toHaveFocus());
    expect(button).toHaveAttribute('aria-expanded', 'true');
  });

  it('leaves the built-in popover out when promptForUrl replaces it', async () => {
    const promptForUrl = vi.fn(() => 'example.com');
    const editor = await renderEditor(
      <RichTextEditorToolbar promptForUrl={promptForUrl} />,
    );
    await seed(editor);
    const button = screen.getByRole('button', {name: 'Link'});
    expect(button).not.toHaveAttribute('aria-haspopup');

    fireEvent.click(button);

    expect(promptForUrl).toHaveBeenCalledWith('Ship');
    expect(screen.queryByRole('dialog', h)).toBeNull();
    expect(screen.queryByRole('textbox', {name: 'URL', ...h})).toBeNull();
    await waitFor(() =>
      expect(linksIn(editor)).toEqual([
        {url: 'https://example.com/', target: '_blank', text: 'Ship'},
      ]),
    );
  });
});
