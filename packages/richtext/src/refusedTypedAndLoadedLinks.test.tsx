// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file refusedTypedAndLoadedLinks.test.tsx
 * @input A headless editor with the default nodes, the link Markdown
 *   shortcut transformer, and RichTextEditor with a `defaultValue`
 * @output Proof that a typed link whose destination core Markdown refuses
 *   stays as typed while an accepted one becomes a link, and that a loaded
 *   state's refused link becomes its text while an accepted one stays
 * @position Colocated tests for markdownLink.ts (the typed shortcut) and
 *   internal/loadedLinks.ts (`defaultValue`)
 */

import {describe, expect, it} from 'vitest';
import {render, waitFor} from '@testing-library/react';
import {useEffect} from 'react';
import {createHeadlessEditor} from '@lexical/headless';
import {useLexicalComposerContext} from '@lexical/react/LexicalComposerContext';
import {$isLinkNode} from '@lexical/link';
import {
  $createParagraphNode,
  $createTextNode,
  $getRoot,
  $isElementNode,
  type LexicalEditor,
  type LexicalNode,
} from 'lexical';
import {DEFAULT_NODES} from './editorNodes';
import {LINK_KEEPING_DESTINATIONS} from './markdownLink';
import {RichTextEditor} from './RichTextEditor';
import {withoutRefusedLinks} from './internal/loadedLinks';

// A destination core Markdown refuses as a link.
const REFUSED_TARGET = 'data:text/plain,note';

function $linkUrls(node: LexicalNode): string[] {
  if ($isLinkNode(node)) {
    return [node.getURL()];
  }
  return $isElementNode(node) ? node.getChildren().flatMap($linkUrls) : [];
}

/** Runs the link shortcut on `typed`, as the editor does when it is typed. */
function typeLinkShortcut(typed: string): {links: string[]; text: string} {
  const editor = createHeadlessEditor({nodes: [...DEFAULT_NODES]});
  editor.update(
    () => {
      const text = $createTextNode(typed);
      $getRoot().append($createParagraphNode().append(text));
      const match = typed.match(LINK_KEEPING_DESTINATIONS.regExp);
      if (match == null) {
        throw new Error(`No link shortcut matches ${typed}`);
      }
      LINK_KEEPING_DESTINATIONS.replace?.(text, match);
    },
    {discrete: true},
  );
  return editor.read(() => ({
    links: $linkUrls($getRoot()),
    text: $getRoot().getTextContent(),
  }));
}

describe('the link Markdown shortcut', () => {
  it('leaves a typed link with a refused destination as typed', () => {
    expect(typeLinkShortcut(`[note](${REFUSED_TARGET})`)).toEqual({
      links: [],
      text: `[note](${REFUSED_TARGET})`,
    });
  });

  it('makes a typed link with an accepted destination a link', () => {
    expect(typeLinkShortcut('[site](https://example.com/)').links).toEqual([
      'https://example.com/',
    ]);
  });
});

/** A one-paragraph serialized state holding one link of `type` to `url`. */
function stateWithLink(type: 'link' | 'autolink', url: string): string {
  return JSON.stringify({
    root: {
      type: 'root',
      version: 1,
      direction: null,
      format: '',
      indent: 0,
      children: [
        {
          type: 'paragraph',
          version: 1,
          direction: null,
          format: '',
          indent: 0,
          textFormat: 0,
          textStyle: '',
          children: [
            {
              type: 'text',
              version: 1,
              detail: 0,
              format: 0,
              mode: 'normal',
              style: '',
              text: 'See ',
            },
            {
              type,
              version: 1,
              direction: null,
              format: '',
              indent: 0,
              url,
              rel: null,
              target: null,
              title: null,
              ...(type === 'autolink' ? {isUnlinked: false} : {}),
              children: [
                {
                  type: 'text',
                  version: 1,
                  detail: 0,
                  format: 0,
                  mode: 'normal',
                  style: '',
                  text: 'the note',
                },
              ],
            },
          ],
        },
      ],
    },
  });
}

async function loadedEditor(defaultValue: string): Promise<LexicalEditor> {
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
      defaultValue={defaultValue}
      plugins={<CaptureEditor />}
    />,
  );
  await waitFor(() => expect(captured).toBeDefined());
  return captured!;
}

describe('a loaded defaultValue', () => {
  it('loads a link with a refused destination as its text', async () => {
    const editor = await loadedEditor(stateWithLink('link', REFUSED_TARGET));

    expect(editor.read(() => $linkUrls($getRoot()))).toEqual([]);
    expect(editor.read(() => $getRoot().getTextContent())).toBe('See the note');
  });

  it('loads a link with an accepted destination as a link', async () => {
    const editor = await loadedEditor(
      stateWithLink('link', 'https://example.com/'),
    );

    expect(editor.read(() => $linkUrls($getRoot()))).toEqual([
      'https://example.com/',
    ]);
  });

  it('keeps an auto-link with a refused destination out of the state too', () => {
    const state = JSON.parse(
      withoutRefusedLinks(stateWithLink('autolink', REFUSED_TARGET)),
    ) as {root: {children: Array<{children: Array<{type: string}>}>}};

    expect(state.root.children[0].children.map(child => child.type)).toEqual([
      'text',
      'text',
    ]);
  });

  it('returns a state with no refused link unchanged', () => {
    const state = stateWithLink('link', 'https://example.com/');

    expect(withoutRefusedLinks(state)).toBe(state);
  });
});
