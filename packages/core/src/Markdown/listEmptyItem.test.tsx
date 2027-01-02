// Copyright (c) Meta Platforms, Inc. and affiliates.

import {describe, expect, it} from 'vitest';
import {
  createIncrementalState,
  parseMarkdown,
  parseMarkdownAst,
  parseMarkdownIncremental,
  trimStreamingArtifacts,
} from './parser';
import {createMarkdownPlugin} from './plugins/protocol';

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

/** The blocks once `markdown` has streamed in pieces that end at `ends`. */
function stream(
  markdown: string,
  ends: number[],
  sourceRanges: boolean,
  math: boolean,
) {
  const state = createIncrementalState();
  const mathState = createIncrementalState<true>();
  return ends
    .map(end => markdown.slice(0, end))
    .map(text =>
      math
        ? parseMarkdownIncremental(text, mathState, {sourceRanges, math})
        : parseMarkdownIncremental(text, state, {sourceRanges}),
    )
    .at(-1);
}

/** Streams `markdown` a character at a time, and at once, to its full parse. */
function expectStreamsToFullParse(markdown: string, math = false): void {
  const everyEnd = Array.from({length: markdown.length + 1}, (_, end) => end);
  for (const sourceRanges of [false, true]) {
    const full = math
      ? parseMarkdown(markdown, {sourceRanges, math})
      : parseMarkdown(markdown, {sourceRanges});
    expect(stream(markdown, everyEnd, sourceRanges, math)).toEqual(full);
    expect(stream(markdown, [markdown.length], sourceRanges, math)).toEqual(
      full,
    );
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
    [
      'after a quoted line that heads a table, holding a fence',
      '> x|y\n-|-\na\n-\n  ```\n\nend\n',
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
    [
      'after a quoted list and a blank quoted line',
      '> - a\n>\nb\n-\n  ```\n\nend\n',
    ],
    [
      'after a quoted item that ends in a code block',
      '> - a\n>\n>   ```\n>   x\n>   ```\nc\n-\n  ```\n\nend\n',
    ],
    [
      'after a code block that follows an unquoted line',
      '> a\nx\n> ```\nb\n-\n  ```\n\nend\n',
    ],
    [
      'after a code block in an item that follows an unindented line',
      '- a\nx\n  ```\nb\n-\n  ```\n\nend\n',
    ],
    [
      'after a quoted item with a line that is not indented',
      '> 2. q\n> x\n3) c\n   ```\n\nend\n',
    ],
    [
      'after a nested quoted item with lines indented past its text',
      '> > 1. a\n>       ```\n>   b\n2. q\n   ```\n\nend\n',
    ],
    [
      'after a nested quote that ends in a blank line',
      '> > a\n> >\n2. q\n   ```\n\nend\n',
    ],
    [
      'after a nested quote that ends in a blank line, alone',
      '> > a\n> >\n2.\n   ```\n\nend\n',
    ],
    ['under a number sign alone', '#\n-\n  ```\n\nend\n'],
  ])(
    'streams a marker in paragraph text %s to the full parse',
    (_, markdown) => {
      expectStreamsToFullParse(markdown);
    },
  );

  it.each([
    ['a table that starts like an item', '- a|b\n-|-\n  ```\n\nend\n'],
    ['a marker after a heading', '# h\n-\n   ```\n```\n\nend\n'],
    [
      'a marker after an empty item and a line that looks like a definition',
      '-\n[a]: /b\n-\n  ```\n\nend\n',
    ],
    [
      'an item that looks like the head of a table',
      '- a\n- b|c\n-|-\n  ```\n\nend\n',
    ],
    [
      'an unindented line after an item that starts with a link definition',
      '- [a]: /b\na\n  ```\n```\n\nend\n',
    ],
    [
      'an unindented line after an item that starts with an image',
      '- ![a](b.png)\na\n  ```\n```\n\nend\n',
    ],
    [
      'an unindented line after a number that starts with a link definition',
      '1. [a]: /b\na\n  ```\n```\n\nend\n',
    ],
    [
      'a marker after a link definition with its title on the next line',
      '[a]: /b\n"t"\n-\n   ```\n```\n\nend\n',
    ],
  ])('streams a fence under %s to the full parse', (_, markdown) => {
    expectStreamsToFullParse(markdown);
  });

  it.each([
    ['with a quote and a fence inside it', '$$\n> q\n```\n\n$$\n\nend\n'],
    ['with an item inside it, above a fence', '$$\n- a\n$$\n  ```\n\nend\n'],
    [
      'on one line, above empty items and a fence',
      '$$x$$\n2.\n-\n   ```\n```\n\nend\n',
    ],
    [
      'on one line, above a link definition, a marker and a fence',
      '$$x$$\n[a]: /b\n-\n   ```\n```\n\nend\n',
    ],
    [
      'with nothing in it, above a marker and a fence',
      '$$\n$$\n-\n  ```\n\nend\n',
    ],
    [
      'with an item that holds a quote, above a fence',
      '$$\n- b\n  > b\n$$\n  ```\nnpm test\n\nnpm run build\n  ```\n',
    ],
    [
      'with a quoted line above an item, above a fence',
      '$$\n> a\n- b\n$$\n  ```\nnpm test\n\nnpm run build\n  ```\n',
    ],
    [
      'that closes right below a quoted line, above a fence',
      '$$\n>\n$$\n- c\n   ```\n\n[z]\n',
    ],
    [
      'with a quoted line and a blank line, below an item',
      '- a\n\n$$\n> a\n\nb\n$$\n\nend\n',
    ],
    [
      'with a quoted line and a blank line, under text',
      'a\n$$\n> b\n\n$$\n\nend\n',
    ],
  ])('streams display math %s to the full parse', (_, markdown) => {
    expectStreamsToFullParse(markdown, true);
  });

  it.each([
    [
      'an item with display math and a fence',
      '- a\n$$x$$\n  ```\n\n[z]: /q\n\n[z]\n',
    ],
    ['an item and its fence', '- [a]: /b\na\n  ```\n\n[z]: /q\n\n[z]\n'],
    [
      'text, display math, a definition, a number and its fence',
      'a\n$$\nx\n$$\n[a]: /b\n2. q\n   ```\n\n[z]: /q\n\n[z]\n',
    ],
    [
      'display math on one line, a definition, a marker and its fence',
      '$$x$$\n[a]: /b\n-\n  ```\n\n[z]: /q\n\n[z]\n',
    ],
  ])('reads a link definition below %s', (_, markdown) => {
    expect(parseMarkdown(markdown, {math: true}).at(-1)).toMatchObject({
      type: 'paragraph',
      children: [{type: 'link', href: '/q'}],
    });
  });

  it('keeps an open fence below display math that holds an item', () => {
    const text = '$$\n- a\n$$\n  ```\n$$\nx';
    expect(trimStreamingArtifacts(text, {math: true})).toBe(text);
  });

  it('keeps an open fence below display math that holds a quoted line', () => {
    const text = '$$\n> a\n- b\n$$\n  ```\n$$\nx';
    expect(trimStreamingArtifacts(text, {math: true})).toBe(text);
  });

  it('keeps closed display math that holds a quoted line and a blank line', () => {
    const text = '$$\n> a\n\n$$\n';
    expect(trimStreamingArtifacts(text, {math: true})).toBe(text);
  });

  it('asks a plugin about quoted text above a fence only once', () => {
    let calls = 0;
    const plugin = createMarkdownPlugin({
      name: 'mention',
      apiVersion: 1,
      parseKey: 'v1',
      syntax: {
        inline: [
          {
            startsWith: ['@'],
            maxSpan: 20,
            tokenize: () => {
              calls++;
              return {status: 'no-match'} as const;
            },
          },
        ],
      },
      renderers: {token: {render: () => null, toText: () => ''}},
    });
    parseMarkdown('> # h\n> a @x\nb\n```\n```\n', {plugins: [plugin]});
    expect(calls).toBe(1);
  });

  it('streams a fence under any three of these lines to the full parse', () => {
    const lines = [
      '',
      'a',
      '- a',
      '-',
      '2. q',
      '2.',
      '> a',
      '>',
      '> > a',
      '> >',
      '> -',
      '> ```',
      '  b',
      '  -',
      '  > b',
      '  ```',
      'x|y',
      '-|-',
      '#',
      '- [a]: /b',
      '- ![a](b.png)',
    ];
    const differing: string[] = [];
    for (const first of lines) {
      for (const second of lines) {
        for (const third of lines) {
          const markdown = `${first}\n${second}\n${third}\n   \`\`\`\n\nend\n`;
          const streamed = parseMarkdownIncremental(
            markdown,
            createIncrementalState(),
          );
          if (
            JSON.stringify(streamed) !== JSON.stringify(parseMarkdown(markdown))
          ) {
            differing.push(markdown);
          }
        }
      }
    }
    expect(differing).toEqual([]);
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
