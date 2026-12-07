// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file pastedLinks.test.tsx
 * @input RichTextEditor with pasted HTML and Lexical clipboard content that
 *   holds links
 * @output Proof that a pasted link whose destination core Markdown refuses
 *   stays as its text, inline or inside a pasted block, while an accepted
 *   link stays a link, and that the Markdown export then holds no refused
 *   destination
 * @position Colocated tests for internal/pastedLinks.ts, through CodePastePlugin's
 *   clipboard-insertion handler
 */

import {afterAll, beforeAll, describe, expect, it, vi} from 'vitest';
import {act, render, waitFor} from '@testing-library/react';
import {useEffect} from 'react';
import {useLexicalComposerContext} from '@lexical/react/LexicalComposerContext';
import {$isLinkNode} from '@lexical/link';
import {
  $getRoot,
  $isElementNode,
  PASTE_COMMAND,
  type LexicalEditor,
  type LexicalNode,
} from 'lexical';
import {RichTextEditor} from '../RichTextEditor';
import {
  editorStateJSONToMarkdown,
  markdownToEditorStateJSON,
} from '../markdownSerializers';

// jsdom has no clipboard or drag events; Lexical tells a paste from a drop
// by these classes.
beforeAll(() => {
  if (typeof ClipboardEvent === 'undefined') {
    vi.stubGlobal('ClipboardEvent', class ClipboardEvent extends Event {});
  }
  if (typeof DragEvent === 'undefined') {
    vi.stubGlobal('DragEvent', class DragEvent extends Event {});
  }
});
afterAll(() => {
  vi.unstubAllGlobals();
});

// A destination core Markdown refuses as a link.
const REFUSED_TARGET = 'data:text/plain,note';

async function renderEditor(): Promise<LexicalEditor> {
  let captured: LexicalEditor | undefined;
  function CaptureEditor() {
    const [editor] = useLexicalComposerContext();
    useEffect(() => {
      captured = editor;
    }, [editor]);
    return null;
  }
  render(
    <RichTextEditor
      label="Notes"
      defaultValue={markdownToEditorStateJSON('Start\n')}
      plugins={<CaptureEditor />}
    />,
  );
  await waitFor(() => expect(captured).toBeDefined());
  act(() => {
    captured!.update(() => $getRoot().selectEnd(), {discrete: true});
  });
  return captured!;
}

function paste(editor: LexicalEditor, data: Record<string, string>) {
  const event = new ClipboardEvent('paste', {cancelable: true});
  Object.defineProperty(event, 'clipboardData', {
    value: {
      getData: (type: string) => data[type] ?? '',
      types: Object.keys(data),
      files: [],
    },
  });
  act(() => {
    editor.dispatchCommand(PASTE_COMMAND, event);
    editor.read(() => undefined);
  });
}

function $linkUrls(node: LexicalNode): string[] {
  if ($isLinkNode(node)) {
    return [node.getURL()];
  }
  return $isElementNode(node) ? node.getChildren().flatMap($linkUrls) : [];
}

function markdownOf(editor: LexicalEditor): string {
  return editorStateJSONToMarkdown(
    JSON.stringify(editor.getEditorState().toJSON()),
  );
}

describe('pasted links', () => {
  it('keeps an inline pasted link with a refused destination as its text, and an accepted one as a link', async () => {
    const editor = await renderEditor();
    paste(editor, {
      'text/html': `<a href="${REFUSED_TARGET}">open note</a> and <a href="https://example.com/">site</a>`,
      'text/plain': 'open note and site',
    });

    expect(editor.read(() => $linkUrls($getRoot()))).toEqual([
      'https://example.com/',
    ]);
    expect(editor.read(() => $getRoot().getTextContent())).toContain(
      'open note and site',
    );
    expect(markdownOf(editor)).not.toContain(REFUSED_TARGET);
  });

  it('keeps a refused link inside pasted blocks as its text', async () => {
    const editor = await renderEditor();
    paste(editor, {
      'text/html': `<p>First</p><ul><li>See <a href="${REFUSED_TARGET}">the note</a></li></ul>`,
      'text/plain': 'First\nSee the note',
    });

    expect(editor.read(() => $linkUrls($getRoot()))).toEqual([]);
    expect(editor.read(() => $getRoot().getTextContent())).toContain(
      'See the note',
    );
    expect(markdownOf(editor)).not.toContain(REFUSED_TARGET);
  });
});
