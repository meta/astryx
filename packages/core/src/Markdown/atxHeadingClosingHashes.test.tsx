// Copyright (c) Meta Platforms, Inc. and affiliates.

import {describe, expect, it} from 'vitest';
import {parseOutlineFromMarkdown} from '../Outline/parseOutlineFromMarkdown';
import {
  createIncrementalState,
  parseMarkdown,
  parseMarkdownAst,
  parseMarkdownIncremental,
} from './parser';

type Json = {type: string; value?: string; depth?: number; children?: Json[]};

/** The document's blocks as compact markup. */
function blocks(markdown: string): string {
  const show = (node: Json): string =>
    node.type === 'text'
      ? JSON.stringify(node.value)
      : node.children == null
        ? node.type
        : `${node.type}${node.depth ?? ''}[${node.children.map(show).join(', ')}]`;
  return (parseMarkdownAst(markdown).children as unknown as Json[])
    .map(show)
    .join(' | ');
}

describe("an ATX heading's closing `#`s are not its text (CommonMark 0.31 §4.2)", () => {
  it.each([
    ['as many as it opens with', '## Setup ##', 'heading2["Setup"]'],
    ['fewer', '### Setup #', 'heading3["Setup"]'],
    ['more', '# Setup ########', 'heading1["Setup"]'],
    ['spaces around them', '# Setup   ##  ', 'heading1["Setup"]'],
    ['a tab before them', '# Setup\t#', 'heading1["Setup"]'],
    ['a CRLF line ending', '# Setup #\r\ntext', 'heading1["Setup"]'],
    ['nothing but them', '### ###', 'heading3[]'],
    ['inline markup before them', '# *Setup* #', 'heading1[emphasis["Setup"]]'],
  ])('drops %s', (_, markdown, expected) => {
    expect(blocks(markdown).split(' | ')[0]).toBe(expected);
  });

  it.each([
    ['no space before them', '# C#', 'heading1["C#"]'],
    ['text after them', '# Setup ## b', 'heading1["Setup ## b"]'],
    ['a backslash before them', '# Setup \\#', 'heading1["Setup ", "#"]'],
  ])('keeps `#`s with %s', (_, markdown, expected) => {
    expect(blocks(markdown)).toBe(expected);
  });

  it('leaves them out of the outline', () => {
    expect(parseOutlineFromMarkdown('## Setup ##')).toEqual([
      {id: 'setup', label: 'Setup', level: 2},
    ]);
  });

  it('streams closed headings to the full parse at every character', () => {
    const markdown = '# One #\n\ntext\n\n## Two ##\n\n# C#\n\nend\n';
    const state = createIncrementalState();
    for (let end = 1; end <= markdown.length; end++) {
      const text = markdown.slice(0, end);
      const streamed = parseMarkdownIncremental(text, state);
      if (text.endsWith('\n')) {
        expect(streamed).toEqual(parseMarkdown(text));
      }
    }
  });
});
