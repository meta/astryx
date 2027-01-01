// Copyright (c) Meta Platforms, Inc. and affiliates.

import {describe, expect, it} from 'vitest';
import {HEADING, type Transformer} from '@lexical/markdown';
import {$createHeadingNode, type HeadingTagType} from '@lexical/rich-text';
import {$createTextNode, $getRoot, createEditor} from 'lexical';
import {parseMarkdownAst} from '@astryxdesign/core/Markdown/parser';
import {DEFAULT_NODES} from './editorNodes';
import {DEFAULT_TRANSFORMERS} from './markdownTable';
import {HEADING_MARKERS} from './markdownHeading';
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
    ['## foo \\##', ['h2:foo ##']],
  ])('imports %j as core reads it', (markdown, expected) => {
    expect(richBlocks(markdown)).toEqual(expected);
    expect(coreBlocks(markdown)).toEqual(expected);
  });
});

describe('heading text that ends like a closing run stays text', () => {
  it.each([
    ['h2', 'Setup #', 'Setup #'],
    ['h1', 'a ###', 'a ###'],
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

describe('a heading saved before this change', () => {
  // The import before this change: the marker pattern, with the closing run
  // kept as text.
  const BEFORE: Array<Transformer> = DEFAULT_TRANSFORMERS.map(transformer =>
    transformer === HEADING_MARKERS
      ? {...HEADING, regExp: /^ {0,3}(#{1,6})\s/}
      : transformer,
  );

  it('still exports exactly as it was written', () => {
    for (const markdown of ['## Setup ##\n', '# foo #########\n']) {
      const saved = markdownToEditorStateJSON(markdown, {
        transformers: BEFORE,
      });
      expect(JSON.stringify(JSON.parse(saved))).toContain('"text":"');
      expect(editorStateJSONToMarkdown(saved)).toBe(markdown);
    }
  });
});

describe('a long run of spaces in a heading', () => {
  it('imports in one pass', () => {
    const markdown = `# a${' '.repeat(40_000)}b\n`;
    const started = performance.now();
    expect(richBlocks(markdown)).toHaveLength(1);
    expect(performance.now() - started).toBeLessThan(500);
  });
});
