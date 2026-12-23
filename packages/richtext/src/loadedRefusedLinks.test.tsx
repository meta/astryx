// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file loadedRefusedLinks.test.tsx
 * @input RichTextEditor with a `defaultValue` and RichTextView with a `value`
 *   that hold links, and a caller link class registered through `nodes`
 * @output Proof that a loaded link whose destination core Markdown refuses
 *   becomes its text in the editor and in the view alike, also when the
 *   view's value changes and for a caller's LinkNode subclass, that a stored
 *   refused auto-link renders as text, and that an accepted link stays a link
 * @position Colocated tests for refusedLinksExtension
 *   (markdownCharacterReferences.ts)
 */

import {describe, expect, it} from 'vitest';
import {render, waitFor} from '@testing-library/react';
import {useEffect} from 'react';
import {useLexicalComposerContext} from '@lexical/react/LexicalComposerContext';
import {$isLinkNode, LinkNode, type SerializedLinkNode} from '@lexical/link';
import {
  $getRoot,
  $isElementNode,
  type LexicalEditor,
  type LexicalNode,
} from 'lexical';
import {RichTextEditor} from './RichTextEditor';
import {RichTextView} from './RichTextView';

// A destination core Markdown refuses as a link.
const REFUSED_TARGET = 'data:text/plain,note';
const ACCEPTED_TARGET = 'https://example.com/';

/** A caller's own link class, registered through `nodes`. */
class NoteLinkNode extends LinkNode {
  static getType(): string {
    return 'note-link';
  }
  static clone(node: NoteLinkNode): NoteLinkNode {
    return new NoteLinkNode(node.__url, {}, node.__key);
  }
  static importJSON(json: SerializedLinkNode): NoteLinkNode {
    return new NoteLinkNode(json.url).updateFromJSON(json);
  }
  exportJSON(): SerializedLinkNode {
    return {...super.exportJSON(), type: 'note-link'};
  }
}

function linkJson(type: string, url: string) {
  return {
    ...(type === 'autolink' ? {isUnlinked: false} : {}),
    type,
    version: 1,
    direction: null,
    format: '',
    indent: 0,
    url,
    rel: null,
    target: null,
    title: null,
    children: [
      {
        type: 'text',
        version: 1,
        detail: 0,
        format: 0,
        mode: 'normal',
        style: '',
        text: `link to ${url.slice(0, 5)}`,
      },
    ],
  };
}

/** A one-paragraph state holding a refused and an accepted link of `type`. */
function stateWith(type = 'link'): string {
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
            linkJson(type, REFUSED_TARGET),
            linkJson(type, ACCEPTED_TARGET),
          ],
        },
      ],
    },
  });
}

function $linkUrls(node: LexicalNode): string[] {
  if ($isLinkNode(node)) {
    return [node.getURL()];
  }
  return $isElementNode(node) ? node.getChildren().flatMap($linkUrls) : [];
}

function captureInto(holder: {editor?: LexicalEditor}) {
  return function CaptureEditor() {
    const [editor] = useLexicalComposerContext();
    useEffect(() => {
      holder.editor = editor;
    }, [editor]);
    return null;
  };
}

async function editorLinks(holder: {
  editor?: LexicalEditor;
}): Promise<string[]> {
  await waitFor(() => expect(holder.editor).toBeDefined());
  return holder.editor!.read(() => $linkUrls($getRoot()));
}

describe('refusedLinksExtension', () => {
  it('loads a refused link in defaultValue as its text, and keeps an accepted one', async () => {
    const holder: {editor?: LexicalEditor} = {};
    const Capture = captureInto(holder);
    render(
      <RichTextEditor
        label="Notes"
        defaultValue={stateWith()}
        plugins={<Capture />}
      />,
    );

    expect(await editorLinks(holder)).toEqual([ACCEPTED_TARGET]);
    expect(holder.editor!.read(() => $getRoot().getTextContent())).toContain(
      'link to data:',
    );
  });

  it('renders the same links in RichTextView as in the editor', () => {
    const {container} = render(<RichTextView value={stateWith()} />);

    const anchors = [...container.querySelectorAll('a')];
    expect(anchors.map(anchor => anchor.getAttribute('href'))).toEqual([
      ACCEPTED_TARGET,
    ]);
    expect(container.textContent).toContain('link to data:');
  });

  it('keeps a refused link out of RichTextView when its value changes', async () => {
    const accepted = JSON.stringify({
      root: {
        ...JSON.parse(stateWith()).root,
        children: [
          {
            ...JSON.parse(stateWith()).root.children[0],
            children: [linkJson('link', ACCEPTED_TARGET)],
          },
        ],
      },
    });
    const {container, rerender} = render(<RichTextView value={accepted} />);
    rerender(<RichTextView value={stateWith()} />);

    await waitFor(() =>
      expect(container.textContent).toContain('link to data:'),
    );
    expect(
      [...container.querySelectorAll('a')].map(anchor =>
        anchor.getAttribute('href'),
      ),
    ).toEqual([ACCEPTED_TARGET]);
  });

  it('renders a stored refused auto-link as text in RichTextView and the editor', async () => {
    const {container} = render(<RichTextView value={stateWith('autolink')} />);
    expect(
      [...container.querySelectorAll('a')].map(anchor =>
        anchor.getAttribute('href'),
      ),
    ).toEqual([ACCEPTED_TARGET]);

    const holder: {editor?: LexicalEditor} = {};
    const Capture = captureInto(holder);
    const editor = render(
      <RichTextEditor
        label="Notes"
        defaultValue={stateWith('autolink')}
        plugins={<Capture />}
      />,
    );
    await waitFor(() => expect(holder.editor).toBeDefined());
    expect(
      [...editor.container.querySelectorAll('[contenteditable] a')].map(
        anchor => anchor.getAttribute('href'),
      ),
    ).toEqual([ACCEPTED_TARGET]);
  });

  it("applies to a caller's LinkNode subclass", async () => {
    const holder: {editor?: LexicalEditor} = {};
    const Capture = captureInto(holder);
    render(
      <RichTextEditor
        label="Notes"
        nodes={[NoteLinkNode]}
        defaultValue={stateWith('note-link')}
        plugins={<Capture />}
      />,
    );

    expect(await editorLinks(holder)).toEqual([ACCEPTED_TARGET]);
  });
});
