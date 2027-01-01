// Copyright (c) Meta Platforms, Inc. and affiliates.

import {describe, expect, it} from 'vitest';
import {
  createIncrementalState,
  parseMarkdown,
  parseMarkdownAst,
  parseMarkdownIncremental,
} from './parser';

type Json = {
  type: string;
  lang?: string | null;
  meta?: string;
  value?: string;
  children?: Json[];
};

/** The first block's language, meta, and code. */
function code(markdown: string): {
  lang: string | null;
  meta: string | null;
  value: string;
} {
  const [block] = parseMarkdownAst(markdown).children as unknown as Json[];
  return {
    lang: block.lang ?? null,
    meta: block.meta ?? null,
    value: block.value ?? '',
  };
}

describe("a fence's info string (CommonMark 0.31 §4.5)", () => {
  it.each([
    ['~~~ js\nx\n~~~\n', {lang: 'js', meta: null, value: 'x'}],
    ['``` js\nx\n```\n', {lang: 'js', meta: null, value: 'x'}],
    [
      '~~~   python title="a.py"\nx\n~~~\n',
      {lang: 'python', meta: 'title="a.py"', value: 'x'},
    ],
    [
      '``` {.haskell .numberLines}\nx\n```\n',
      {lang: '{.haskell', meta: '.numberLines}', value: 'x'},
    ],
    [
      '~~~python title="a.py"\nx\n~~~\n',
      {lang: 'python', meta: 'title="a.py"', value: 'x'},
    ],
    ['~~~c++ \nx\n~~~\n', {lang: 'c++', meta: null, value: 'x'}],
    ['~~~\nx\n~~~\n', {lang: null, meta: null, value: 'x'}],
    ['~~~   \nx\n~~~\n', {lang: null, meta: null, value: 'x'}],
  ])(
    'reads the language of %j from its first word, after any spaces',
    (markdown, expected) => {
      expect(code(markdown)).toEqual(expected);
    },
  );
});

/** The document's blocks as compact markup. */
function blocks(markdown: string): string {
  const show = (node: Json): string =>
    node.children != null
      ? `${node.type}[${node.children.map(show).join(', ')}]`
      : node.type === 'text'
        ? JSON.stringify(node.value)
        : node.value == null
          ? node.type
          : `${node.type}${JSON.stringify(node.value)}`;
  return (parseMarkdownAst(markdown).children as unknown as Json[])
    .map(show)
    .join(' | ');
}

describe("a backtick fence's info string holds no backtick (CommonMark 0.31 §4.5)", () => {
  it.each([
    [
      'on a line of its own',
      '```npm install```\n\nThen start the app.',
      'paragraph[inlineCode"npm install"] | paragraph["Then start the app."]',
    ],
    [
      'inside a paragraph',
      'Run\n```npm install```\nfirst.',
      'paragraph["Run\\n", inlineCode"npm install", "\\nfirst."]',
    ],
    [
      'in a list item',
      '- ```npm install```\n- ```npm start```',
      'list[listItem[paragraph[inlineCode"npm install"]], listItem[paragraph[inlineCode"npm start"]]]',
    ],
    [
      'in a blockquote',
      '> ```npm install```\n>\n> Done.',
      'blockquote[paragraph[inlineCode"npm install"], paragraph["Done."]]',
    ],
    [
      'before a link definition',
      '```npm install```\n\n[docs]: /docs\n\n[docs]',
      'paragraph[inlineCode"npm install"] | paragraph[link["docs"]]',
    ],
  ])('reads ```npm install``` %s as a code span', (_, markdown, expected) => {
    expect(blocks(markdown)).toBe(expected);
  });

  it('opens a tilde fence whose info string holds backticks, unchanged', () => {
    expect(blocks('~~~ `js`\nx\n~~~\nafter')).toBe(
      'code"x" | paragraph["after"]',
    );
  });

  it('streams one-line backticks to the full parse at every character', () => {
    const markdown =
      'Run:\n\n```npm install```\n\nThen:\n\n- ```npm start```\n\n```js\nx\n\ny\n```\n\nDone.\n';
    for (const sourceRanges of [false, true]) {
      const state = createIncrementalState();
      for (let end = 1; end <= markdown.length; end++) {
        const text = markdown.slice(0, end);
        const streamed = parseMarkdownIncremental(text, state, {sourceRanges});
        if (text.endsWith('\n')) {
          expect(streamed).toEqual(parseMarkdown(text, {sourceRanges}));
        }
      }
    }
  });
});
