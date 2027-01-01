// Copyright (c) Meta Platforms, Inc. and affiliates.

import {describe, expect, it} from 'vitest';
import {$createHeadingNode, type HeadingTagType} from '@lexical/rich-text';
import {$createTextNode, $getRoot, createEditor} from 'lexical';
import {parseMarkdownAst} from '@astryxdesign/core/Markdown/parser';
import {DEFAULT_NODES} from './editorNodes';
import {DEFAULT_TRANSFORMERS} from './markdownTable';
import {$exportMarkdownKeepingSource} from './markdownSource';
import {
  editorStateJSONToMarkdown,
  markdownToEditorStateJSON,
} from './markdownSerializers';

type Json = {
  type: string;
  tag?: string;
  depth?: number;
  text?: string;
  value?: string;
  children?: Json[];
};

const textOf = (node: Json): string =>
  node.text ?? node.value ?? (node.children ?? []).map(textOf).join('');

/** The editor's top-level blocks: heading level or type, and text. */
function richBlocks(markdown: string): string[] {
  return (
    JSON.parse(markdownToEditorStateJSON(markdown)) as {root: Json}
  ).root.children!.map(
    node => `${node.type === 'heading' ? node.tag : node.type}:${textOf(node)}`,
  );
}

/** Core's top-level blocks: heading level or type, and text. */
function coreBlocks(markdown: string): string[] {
  return (parseMarkdownAst(markdown).children as unknown as Json[]).map(
    node =>
      `${node.type === 'heading' ? `h${node.depth}` : node.type}:${textOf(node)}`,
  );
}

describe("an ATX heading's closing #s are not its text, as core reads them", () => {
  it.each([
    ['## Setup ##', ['h2:Setup']],
    ['# foo #########', ['h1:foo']],
    ['### foo ###   ', ['h3:foo']],
    ['## foo #\t', ['h2:foo']],
    ['## foo ##  ##', ['h2:foo ##']],
    ['# foo#', ['h1:foo#']],
    ['# C#', ['h1:C#']],
    ['## foo \\##', ['h2:foo ##']],
    ['### foo \\###', ['h3:foo ###']],
  ])('imports %j as core reads it', (markdown, expected) => {
    expect(richBlocks(markdown)).toEqual(expected);
    expect(coreBlocks(markdown)).toEqual(expected);
  });

  it('writes an unchanged heading back exactly as authored', () => {
    for (const markdown of ['## Setup ##\n', '# foo #########\n']) {
      expect(
        editorStateJSONToMarkdown(markdownToEditorStateJSON(markdown)),
      ).toBe(markdown);
    }
  });
});

describe('heading text that ends like a closing run stays text', () => {
  it.each([
    ['h2', 'Setup #', 'Setup #'],
    ['h1', 'a ###', 'a ###'],
    ['h2', 'C#', 'C#'],
  ] as const)('writes %s %j so it reads back as %j', (tag, text, readBack) => {
    const editor = createEditor({
      nodes: [...DEFAULT_NODES],
      onError(error) {
        throw error;
      },
    });
    editor.update(
      () => {
        $getRoot()
          .clear()
          .append(
            $createHeadingNode(tag as HeadingTagType).append(
              $createTextNode(text),
            ),
          );
      },
      {discrete: true},
    );
    const exported = editor
      .getEditorState()
      .read(() => $exportMarkdownKeepingSource([...DEFAULT_TRANSFORMERS]));
    expect(richBlocks(exported)).toEqual([`${tag}:${readBack}`]);
    expect(coreBlocks(exported)).toEqual([`${tag}:${readBack}`]);
  });
});
