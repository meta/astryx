// Copyright (c) Meta Platforms, Inc. and affiliates.

import {describe, expect, it} from 'vitest';
import {
  createIncrementalState,
  parseMarkdown,
  parseMarkdownAst,
  parseMarkdownIncremental,
} from './parser';

type Json = {type: string; value?: string; children?: Json[]};

/** The document's blocks as compact markup. */
function blocks(markdown: string): string {
  const show = (node: Json): string =>
    node.children != null
      ? `${node.type}[${node.children.map(show).join(', ')}]`
      : node.value == null
        ? node.type
        : `${node.type === 'text' ? '' : node.type}${JSON.stringify(node.value)}`;
  return (parseMarkdownAst(markdown).children as unknown as Json[])
    .map(show)
    .join(' | ');
}

const A = 'listItem[paragraph["a"]]';
const B = 'listItem[paragraph["b"]]';

describe('a list marker alone on its line opens an empty item (CommonMark 0.31 §5.2)', () => {
  it.each([
    ['between two bullets', '- a\n-\n- b', `list[${A}, listItem[], ${B}]`],
    ['between two numbers', '1. a\n2.\n3. b', `list[${A}, listItem[], ${B}]`],
    ['first in the list', '*\n* b', `list[listItem[], ${B}]`],
    ['last in the list', '1) a\n2)', `list[${A}, listItem[]]`],
    [
      'in a nested list',
      '- a\n  - b\n  -',
      `list[listItem[paragraph["a"], list[${B}, listItem[]]]]`,
    ],
    [
      'in a blockquote',
      '> - a\n> -\n> - b',
      `blockquote[list[${A}, listItem[], ${B}]]`,
    ],
    [
      'with CRLF line endings',
      '- a\r\n-\r\n- b',
      `list[${A}, listItem[], ${B}]`,
    ],
    ['with its content on the next line', '-\n  a\n- b', `list[${A}, ${B}]`],
  ])('%s', (_, markdown, expected) => {
    expect(blocks(markdown).replaceAll('\\r', '')).toBe(expected);
  });

  it('keeps the list after it in the same numbering', () => {
    const [list, ...rest] = parseMarkdown('3. a\n4.\n5. b');
    expect(rest).toEqual([]);
    expect(list).toMatchObject({type: 'list', ordered: true, start: 3});
  });

  it.each([
    ['a dash', 'text\n-', 'paragraph["text\\n-"]'],
    ['a number', 'text\n1.', 'paragraph["text\\n1."]'],
  ])(
    'leaves %s under paragraph text in the paragraph',
    (_, markdown, expected) => {
      expect(blocks(markdown)).toBe(expected);
    },
  );

  it.each([
    [
      'between items, and before a fence',
      '- a\n-\n- b\n\ntext\n\n1. a\n2.\n3. b\n\n-\n  ```\n  x\n\n  y\n  ```\n\nend\n',
    ],
    [
      'nested, then text and a fence at the margin',
      '- a\n- -\nx\n  ```\n\nend\n',
    ],
    ['after a blockquote, holding a fence', '> a\n-\n  ```\n```\n\nend\n'],
  ])('streams empty items %s to the full parse', (_, markdown) => {
    for (const sourceRanges of [false, true]) {
      const state = createIncrementalState();
      let streamed = parseMarkdownIncremental('', state, {sourceRanges});
      for (let end = 1; end <= markdown.length; end++) {
        streamed = parseMarkdownIncremental(markdown.slice(0, end), state, {
          sourceRanges,
        });
      }
      expect(streamed).toEqual(parseMarkdown(markdown, {sourceRanges}));
    }
  });

  it.each([
    ['- a\n-', '- a'],
    ['- a\n- ', '- a'],
    ['1. a\n2.', '1. a'],
  ])('holds the marker that ends %j back while it streams', (text, shown) => {
    expect(parseMarkdownIncremental(text, createIncrementalState())).toEqual(
      parseMarkdown(shown),
    );
  });
});
