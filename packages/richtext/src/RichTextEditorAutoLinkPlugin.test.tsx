// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file RichTextEditorAutoLinkPlugin.test.tsx
 * @input RichTextEditor with RichTextEditorAutoLinkPlugin mounted
 * @output Proof that auto-linking skips code blocks, on import and on paste,
 *   and still links a URL in ordinary text; that a caller's matchers replace
 *   the defaults; that onChange reports a link as it is created and removed;
 *   and that the default links open in a new tab (spec:AST-062 FR3, FR6)
 * @position Colocated tests for the auto-link plugin
 */

import {afterAll, beforeAll, describe, expect, it, vi} from 'vitest';
import {act, render, waitFor} from '@testing-library/react';
import {useEffect, type ReactNode} from 'react';
import {useLexicalComposerContext} from '@lexical/react/LexicalComposerContext';
import {$isCodeNode, type CodeNode} from '@lexical/code';
import {$isAutoLinkNode, createLinkMatcherWithRegExp} from '@lexical/link';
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

  it('stores a caller matcher URL with a blocked scheme as about:blank', async () => {
    // A caller matcher that returns its text as the URL. A javascript:,
    // vbscript: or data: URL is stored and reported as about:blank.
    const rawSchemeMatcher = createLinkMatcherWithRegExp(
      /(?:javascript|vbscript|data):\S+/,
      url => url,
    );
    const onChange = vi.fn();
    const editor = await renderEditor(
      'Start\n',
      <RichTextEditorAutoLinkPlugin
        matchers={[rawSchemeMatcher, ticketMatcher]}
        onChange={onChange}
      />,
    );
    typeAtEnd(
      editor,
      ' see javascript:alert(document.domain) and vbscript:msgbox and data:text/html and T7 now',
    );
    expect(editor.read(() => $linkUrls($getRoot()))).toEqual([
      'about:blank',
      'about:blank',
      'about:blank',
      'https://tasks.example.com/T7',
    ]);
    // The typed words stay as text; only each link's stored url matters.
    const json = JSON.stringify(editor.getEditorState().toJSON());
    expect([...json.matchAll(/"url":"([^"]*)"/g)].map(m => m[1])).toEqual([
      'about:blank',
      'about:blank',
      'about:blank',
      'https://tasks.example.com/T7',
    ]);
    for (const [url] of onChange.mock.calls) {
      expect(url).not.toMatch(/^(?:javascript|vbscript|data):/);
    }
  });

  it('keeps a caller matcher URL without a blocked scheme as returned', async () => {
    // Paths, fragments and other schemes, sms: included, are the caller's
    // own links and stay as the matcher returns them.
    const keptMatchers = [
      createLinkMatcherWithRegExp(/@alice\b/, () => '/users/alice'),
      createLinkMatcherWithRegExp(/§2\b/, () => '#section-2'),
      createLinkMatcherWithRegExp(/\bSMS\b/, () => 'sms:+15550100'),
    ];
    const editor = await renderEditor(
      'Start\n',
      <RichTextEditorAutoLinkPlugin matchers={keptMatchers} />,
    );
    typeAtEnd(editor, ' ask @alice about §2 by SMS today');
    expect(editor.read(() => $linkUrls($getRoot()))).toEqual([
      '/users/alice',
      '#section-2',
      'sms:+15550100',
    ]);
  });

  it('reports a saved link with a blocked scheme as about:blank when it changes', async () => {
    // Content saved before this fix can hold an auto link whose url is a
    // javascript: URL; breaking that link reports it as the previous URL.
    const saved = {
      root: {
        type: 'root',
        version: 1,
        format: '',
        indent: 0,
        direction: null,
        children: [
          {
            type: 'paragraph',
            version: 1,
            format: '',
            indent: 0,
            direction: null,
            textFormat: 0,
            textStyle: '',
            children: [
              {
                type: 'autolink',
                version: 1,
                format: '',
                indent: 0,
                direction: null,
                url: 'javascript:alert(1)',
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
                    text: 'javascript:alert(1)',
                  },
                ],
              },
            ],
          },
        ],
      },
    };
    const onChange = vi.fn();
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
        defaultValue={JSON.stringify(saved)}
        plugins={
          <>
            <RichTextEditorAutoLinkPlugin onChange={onChange} />
            <CaptureEditor />
          </>
        }
      />,
    );
    await waitFor(() => expect(captured).toBeDefined());
    act(() => {
      captured!.update(() => undefined, {discrete: true});
    });
    for (const call of onChange.mock.calls) {
      for (const url of call) {
        expect(url ?? '').not.toMatch(/^javascript:/);
      }
    }
    expect(onChange).toHaveBeenCalledWith(null, 'about:blank');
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
