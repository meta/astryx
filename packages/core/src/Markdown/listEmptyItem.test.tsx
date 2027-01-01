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

/** Streams `markdown` a character at a time, and at once, to its full parse. */
function expectStreamsToFullParse(markdown: string): void {
  for (const sourceRanges of [false, true]) {
    const full = parseMarkdown(markdown, {sourceRanges});
    const state = createIncrementalState();
    let streamed = parseMarkdownIncremental('', state, {sourceRanges});
    for (let end = 1; end <= markdown.length; end++) {
      streamed = parseMarkdownIncremental(markdown.slice(0, end), state, {
        sourceRanges,
      });
    }
    expect(streamed).toEqual(full);
    expect(
      parseMarkdownIncremental(markdown, createIncrementalState(), {
        sourceRanges,
      }),
    ).toEqual(full);
  }
}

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

  it('starts a numbered list at its number', () => {
    const [list, ...rest] = parseMarkdown('3.\n4. b');
    expect(rest).toEqual([]);
    expect(list).toMatchObject({type: 'list', ordered: true, start: 3});
    expect(list).toHaveProperty('items.length', 2);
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
    [
      'below a nested item, then text and a fence',
      '- a\n  - b\n  -\nx\n  ```\n\nend\n',
    ],
    [
      'below a nested number, then text and a fence',
      '1. a\n   1. b\n   2.\nx\n   ```\n\nend\n',
    ],
    [
      'below a blockquote in an item, then text and a fence',
      '- a\n  > b\n  -\nx\n  ```\n\nend\n',
    ],
    [
      'in a blockquote, then text, a marker and a fence',
      '> - a\n> -\nx\n-\n  ```\n\nend\n',
    ],
    ['after a table, holding a fence', 'a|b\n-|-\n-\n  ```\n```\n\nend\n'],
    ['after an image, holding a fence', '![a](b.png)\n-\n  ```\n```\n\nend\n'],
    [
      'after a link definition, holding a fence',
      '[a]: /b\n-\n  ```\n```\n\nend\n',
    ],
    [
      'after a blockquote that ends in a list, then a fence',
      '> - a\n2.\n3.\n   ```\n\nend\n',
    ],
  ])('streams empty items %s to the full parse', (_, markdown) => {
    expectStreamsToFullParse(markdown);
  });

  it.each([
    ['under a blank quoted line', '> a\n>\nb\n-\n  ```\n\nend\n'],
    ['under text after an empty quote', '>\nb\n-\n  ```\n\nend\n'],
    [
      'under a fence indented as paragraph text after a quoted list',
      '> - a\n    ```\n2. q\n   ```\n\nend\n',
    ],
  ])(
    'streams a marker in paragraph text %s to the full parse',
    (_, markdown) => {
      expectStreamsToFullParse(markdown);
    },
  );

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
