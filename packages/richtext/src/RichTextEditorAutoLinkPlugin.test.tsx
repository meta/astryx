// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file RichTextEditorAutoLinkPlugin.test.tsx
 * @input RichTextEditor with RichTextEditorAutoLinkPlugin mounted
 * @output Proof that auto-linking skips code blocks, on import and on paste,
 *   and still links a URL in ordinary text; that a caller's matchers replace
 *   the defaults; that onChange reports a link as it is created and removed;
 *   and that the default links open in a new tab (spec:AST-062 FR3, FR6).
 *   A caller matcher links only an allowed target, also when it recognizes a
 *   loaded auto-link
 * @position Colocated tests for the auto-link plugin
 */

import {afterAll, beforeAll, describe, expect, it, vi} from 'vitest';
import {act, render, waitFor} from '@testing-library/react';
import {useEffect, type ReactNode} from 'react';
import {AutoLinkPlugin} from '@lexical/react/LexicalAutoLinkPlugin';
import {useLexicalComposerContext} from '@lexical/react/LexicalComposerContext';
import {$isCodeNode, type CodeNode} from '@lexical/code';
import {
  $isAutoLinkNode,
  type AutoLinkNode,
  createLinkMatcherWithRegExp,
} from '@lexical/link';
import {
  $getRoot,
  $getSelection,
  $isElementNode,
  $isRangeSelection,
  PASTE_COMMAND,
  type ElementNode,
  type LexicalEditor,
  type LexicalNode,
} from 'lexical';
import {RichTextEditor} from './RichTextEditor';
import {
  DEFAULT_LINK_MATCHERS,
  RichTextEditorAutoLinkPlugin,
} from './RichTextEditorAutoLinkPlugin';
import {markdownToEditorStateJSON} from './markdown';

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

async function renderEditor(
  document: string,
  autoLink: ReactNode = <RichTextEditorAutoLinkPlugin />,
): Promise<LexicalEditor> {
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
      defaultValue={markdownToEditorStateJSON(document)}
      plugins={
        <>
          {autoLink}
          <CaptureEditor />
        </>
      }
    />,
  );
  await waitFor(() => expect(captured).toBeDefined());
  // Let the node transforms run on the imported state.
  act(() => {
    captured!.update(() => undefined, {discrete: true});
  });
  return captured!;
}

function $codeBlock(): CodeNode {
  const code = $getRoot().getChildren().find($isCodeNode);
  if (code == null) {
    throw new Error('The editor holds no code block');
  }
  return code;
}

/** The auto-links that still act as links, in document order. */
function $liveAutoLinks(node: LexicalNode): AutoLinkNode[] {
  if ($isAutoLinkNode(node)) {
    return node.getIsUnlinked() ? [] : [node];
  }
  return $isElementNode(node) ? node.getChildren().flatMap($liveAutoLinks) : [];
}

function $autoLinks(node: LexicalNode): number {
  if ($isAutoLinkNode(node)) {
    return 1;
  }
  return $isElementNode(node)
    ? node.getChildren().reduce((sum, child) => sum + $autoLinks(child), 0)
    : 0;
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

describe('RichTextEditorAutoLinkPlugin and code blocks', () => {
  it('leaves a URL in an imported fence as code', async () => {
    const editor = await renderEditor(
      '```sh\ncurl https://example.com/api\n```\n',
    );
    expect(editor.read(() => $autoLinks($codeBlock()))).toBe(0);
    expect(editor.read(() => $codeBlock().getTextContent())).toBe(
      'curl https://example.com/api',
    );
  });

  it('leaves a URL in a rich paste into a code block as code', async () => {
    const editor = await renderEditor('```ts\nconst x = 1;\n\n```\n');
    act(() => {
      editor.update(() => $codeBlock().selectEnd(), {discrete: true});
    });
    paste(editor, {
      'text/html': '<p>See https://example.com</p>',
      'text/plain': 'See https://example.com',
    });
    expect(editor.read(() => $codeBlock().getTextContent())).toBe(
      'const x = 1;\nSee https://example.com',
    );
    expect(editor.read(() => $autoLinks($codeBlock()))).toBe(0);
  });

  it('leaves a URL typed into a code block as code', async () => {
    const editor = await renderEditor('```ts\nconst x = 1;\n\n```\n');
    act(() => {
      editor.update(
        () => {
          $codeBlock().selectEnd();
          const selection = $getSelection();
          if ($isRangeSelection(selection)) {
            selection.insertText('// see https://example.com ');
          }
        },
        {discrete: true},
      );
    });
    expect(editor.read(() => $codeBlock().getTextContent())).toBe(
      'const x = 1;\n// see https://example.com ',
    );
    expect(editor.read(() => $autoLinks($codeBlock()))).toBe(0);
  });

  it('still links a URL in ordinary text', async () => {
    const editor = await renderEditor('See https://example.com today.\n');
    expect(editor.read(() => $autoLinks($getRoot()))).toBe(1);
  });
});

/** Types `text` at the end of the document's last paragraph. */
function typeAtEnd(editor: LexicalEditor, text: string) {
  act(() => {
    editor.update(
      () => {
        $getRoot().selectEnd();
        const selection = $getSelection();
        if ($isRangeSelection(selection)) {
          selection.insertText(text);
        }
      },
      {discrete: true},
    );
  });
}

function $linkUrls(node: LexicalNode): string[] {
  if ($isAutoLinkNode(node)) {
    return [node.getURL()];
  }
  return $isElementNode(node) ? node.getChildren().flatMap($linkUrls) : [];
}

const ticketMatcher = createLinkMatcherWithRegExp(
  /\bT\d+\b/,
  ticket => `https://tasks.example.com/${ticket}`,
);

describe('RichTextEditorAutoLinkPlugin props', () => {
  it('links only what the matchers prop recognizes, replacing the defaults', async () => {
    const editor = await renderEditor(
      'Start\n',
      <RichTextEditorAutoLinkPlugin matchers={[ticketMatcher]} />,
    );
    typeAtEnd(editor, ' see T123 and https://example.com today');
    expect(editor.read(() => $linkUrls($getRoot()))).toEqual([
      'https://tasks.example.com/T123',
    ]);
  });

  it('keeps a match with a refused target as text under Lexical’s own AutoLinkPlugin, without a transform loop', async () => {
    const noteMatcher = createLinkMatcherWithRegExp(
      /\bnote-\d+\b/,
      note => `data:text/plain,${note}`,
    );
    // Lexical's plugin links a refused target, so the editor's transform is
    // what keeps it text, and it must not loop with the plugin.
    const editor = await renderEditor(
      'Start\n',
      <AutoLinkPlugin matchers={[noteMatcher, ticketMatcher]} />,
    );
    typeAtEnd(editor, ' see note-1 and T123 today');
    expect(editor.read(() => $getRoot().getTextContent())).toContain(
      'see note-1 and T123 today',
    );
    expect(
      editor.read(() => $liveAutoLinks($getRoot()).map(link => link.getURL())),
    ).toEqual(['https://tasks.example.com/T123']);
    const root = editor.getRootElement();
    expect(
      [...(root?.querySelectorAll('a') ?? [])].map(anchor =>
        anchor.getAttribute('href'),
      ),
    ).toEqual(['https://tasks.example.com/T123']);
  });

  it('keeps the default links when the caller spreads DEFAULT_LINK_MATCHERS', async () => {
    const editor = await renderEditor(
      'Start\n',
      <RichTextEditorAutoLinkPlugin
        matchers={[...DEFAULT_LINK_MATCHERS, ticketMatcher]}
      />,
    );
    typeAtEnd(editor, ' see T123 and https://example.com today');
    expect(editor.read(() => $linkUrls($getRoot()))).toEqual([
      'https://tasks.example.com/T123',
      'https://example.com/',
    ]);
  });

  it('calls onChange as a link is created and as it is removed', async () => {
    const onChange = vi.fn();
    const editor = await renderEditor(
      'Start\n',
      <RichTextEditorAutoLinkPlugin onChange={onChange} />,
    );
    typeAtEnd(editor, ' https://example.com today');
    expect(onChange).toHaveBeenCalledWith('https://example.com/', null);
    onChange.mockClear();
    // Text joined to the front of the URL breaks the match.
    act(() => {
      editor.update(
        () => {
          const link = $getRoot()
            .getFirstChildOrThrow<ElementNode>()
            .getChildren()
            .find($isAutoLinkNode);
          link?.getFirstDescendant()?.selectStart();
          const selection = $getSelection();
          if ($isRangeSelection(selection)) {
            selection.insertText('x');
          }
        },
        {discrete: true},
      );
    });
    expect(onChange).toHaveBeenCalledWith(null, 'https://example.com/');
    expect(editor.read(() => $linkUrls($getRoot()))).toEqual([]);
  });

  it('links a caller matcher only to an allowed target, and leaves other text as text', async () => {
    const otherScheme = createLinkMatcherWithRegExp(
      /\bnote-\d+\b/,
      note => `notes-app:${note}`,
    );
    const encodedScheme = createLinkMatcherWithRegExp(
      /\bblob-\d+\b/,
      // A tab inside a scheme is dropped as a browser reads the URL.
      blob => `notes\t-app:${blob}`,
    );
    const relativeTarget = createLinkMatcherWithRegExp(
      /\bpage-\d+\b/,
      page => `/pages/${page}`,
    );
    const onChange = vi.fn();
    const editor = await renderEditor(
      'Start\n',
      <RichTextEditorAutoLinkPlugin
        matchers={[otherScheme, encodedScheme, relativeTarget, ticketMatcher]}
        onChange={onChange}
      />,
    );
    typeAtEnd(editor, ' see note-1, blob-2, page-3 and T4 today');

    expect(editor.read(() => $linkUrls($getRoot()))).toEqual([
      '/pages/page-3',
      'https://tasks.example.com/T4',
    ]);
    expect(onChange.mock.calls.map(([url]) => url)).toEqual([
      '/pages/page-3',
      'https://tasks.example.com/T4',
    ]);
    expect(editor.read(() => $getRoot().getTextContent())).toContain(
      'note-1, blob-2',
    );
  });

  it('unlinks a loaded auto-link that a caller matcher recognizes but whose target is not allowed', async () => {
    const noteMatcher = createLinkMatcherWithRegExp(
      /\bnote-\d+\b/,
      note => `notes-app:${note}`,
    );
    const editor = await renderEditor(
      'Start\n',
      <RichTextEditorAutoLinkPlugin matchers={[noteMatcher]} />,
    );
    act(() => {
      editor.setEditorState(
        editor.parseEditorState({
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
                    type: 'autolink',
                    version: 1,
                    direction: null,
                    format: '',
                    indent: 0,
                    url: 'notes-app:note-1',
                    rel: null,
                    target: null,
                    title: null,
                    isUnlinked: false,
                    children: [
                      {
                        type: 'text',
                        version: 1,
                        detail: 0,
                        format: 0,
                        mode: 'normal',
                        style: '',
                        text: 'note-1',
                      },
                    ],
                  },
                ],
              },
            ],
          },
        }),
      );
    });
    // A later edit runs the plugin's transform on the loaded link.
    typeAtEnd(editor, ' now');

    expect(editor.read(() => $linkUrls($getRoot()))).toEqual([]);
    expect(editor.read(() => $getRoot().getTextContent())).toBe('note-1 now');
  });

  it('gives a www. host the https scheme', () => {
    expect(DEFAULT_LINK_MATCHERS[0]('see www.example.org now')?.url).toBe(
      'https://www.example.org/',
    );
  });

  it('writes a default link that opens in a new tab', async () => {
    const editor = await renderEditor('Start\n');
    typeAtEnd(editor, ' https://example.com today');
    const anchor = editor.getRootElement()?.querySelector('a');
    expect(anchor?.getAttribute('href')).toBe('https://example.com/');
    expect(anchor?.getAttribute('target')).toBe('_blank');
    expect(anchor?.getAttribute('rel')).toBe('noopener noreferrer');
  });
});
