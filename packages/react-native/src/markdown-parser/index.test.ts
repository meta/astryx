// Copyright (c) Meta Platforms, Inc. and affiliates.

import fs from 'node:fs';
import path from 'node:path';

import * as markdown from './index';
import {parseInlineMarkdown, parseMarkdown} from '../Markdown/internal/parse';
import {plainText} from '../Markdown/internal/inline';
import {isAcceptedHref, isAcceptedImageSource} from '../internal/href';
import type {
  MarkdownBlock,
  MarkdownInline,
  MarkdownListItem,
  MarkdownParseOptions,
  MarkdownTableAlign,
} from './index';

const manifest = JSON.parse(
  fs.readFileSync(path.join(__dirname, '../../package.json'), 'utf8'),
) as {
  exports: Record<string, Record<string, string>>;
  files: string[];
};

describe('@astryxdesign/react-native/markdown', () => {
  it("is the Markdown component's own parser and link policy, not copies, under names that are not core's", () => {
    expect(markdown.parseMarkdownDocument).toBe(parseMarkdown);
    expect(markdown.parseMarkdownInline).toBe(parseInlineMarkdown);
    expect(markdown.markdownInlineText).toBe(plainText);
    expect(markdown.isAcceptedHref).toBe(isAcceptedHref);
    expect(markdown.isAcceptedImageSource).toBe(isAcceptedImageSource);
    const names = Object.keys(markdown).sort();
    expect(names).toEqual([
      'isAcceptedHref',
      'isAcceptedImageSource',
      'markdownInlineText',
      'parseMarkdownDocument',
      'parseMarkdownInline',
    ]);
    // Core's parser entry owns these names (with another tree shape); this entry never claims them.
    for (const coreName of [
      'parseMarkdown',
      'parseInline',
      'BlockNode',
      'InlineNode',
      'ParseOptions',
    ]) {
      expect(names).not.toContain(coreName);
    }
  });

  it('is in the package exports map for every condition, and shipped', () => {
    expect(manifest.exports['./markdown']).toEqual({
      types: './src/markdown-parser/index.ts',
      'react-native': './src/markdown-parser/index.ts',
      default: './src/markdown-parser/index.ts',
    });
    expect(manifest.files).toContain('src/');
  });

  it('parses blocks with the public types (mdast words: depth, code/value, thematicBreak, header/align)', () => {
    const options: MarkdownParseOptions = {autolink: 'gfm'};
    const blocks: MarkdownBlock[] = markdown.parseMarkdownDocument(
      '# Title\n\n- [x] done\n- item\n\n| a | b |\n|:-|-:|\n| 1 | 2 |\n\n```js\nx\n```\n\n---',
      options,
    );
    expect(blocks.map(block => block.type)).toEqual([
      'heading',
      'list',
      'table',
      'code',
      'thematicBreak',
    ]);
    const heading = blocks[0] as Extract<MarkdownBlock, {type: 'heading'}>;
    expect(heading.depth).toBe(1);
    const title: readonly MarkdownInline[] = heading.children;
    expect(markdown.markdownInlineText(title)).toBe('Title');
    const list = blocks[1] as Extract<MarkdownBlock, {type: 'list'}>;
    const items: readonly MarkdownListItem[] = list.items;
    expect(items.map(item => item.checked)).toEqual([true, null]);
    const table = blocks[2] as Extract<MarkdownBlock, {type: 'table'}>;
    const align: readonly MarkdownTableAlign[] = table.align;
    expect(align).toEqual(['start', 'end']);
    const code = blocks[3] as Extract<MarkdownBlock, {type: 'code'}>;
    expect([code.language, code.value.trim()]).toEqual(['js', 'x']);
  });

  it("keeps hrefs and image sources as written; the exported checks are the component's policy", () => {
    const [paragraph] = markdown.parseMarkdownDocument(
      '[run](javascript:void) ![x](data:image/png;base64,AA) [ok](https://example.com)',
    ) as [Extract<MarkdownBlock, {type: 'paragraph'}>];
    const link = paragraph.children.find(
      node => node.type === 'link',
    ) as Extract<MarkdownInline, {type: 'link'}>;
    const image = paragraph.children.find(
      node => node.type === 'image',
    ) as Extract<MarkdownInline, {type: 'image'}>;
    expect(link.href).toBe('javascript:void');
    expect(markdown.isAcceptedHref(link.href)).toBe(false);
    expect(image.src).toBe('data:image/png;base64,AA');
    expect(markdown.isAcceptedImageSource(image.src)).toBe(false);
    expect(markdown.isAcceptedHref('https://example.com')).toBe(true);
    expect(markdown.isAcceptedImageSource('https://example.com/a.png')).toBe(
      true,
    );
    expect(markdown.isAcceptedImageSource(' \u0001 ')).toBe(false);
  });

  it('keeps all of a long document (no length limit of its own)', () => {
    const source = Array.from(
      {length: 5000},
      (_, i) => `Paragraph ${i} ${'word '.repeat(40)}`,
    ).join('\n\n');
    const blocks = markdown.parseMarkdownDocument(source);
    expect(blocks).toHaveLength(5000);
    const last = blocks[4999] as Extract<MarkdownBlock, {type: 'paragraph'}>;
    expect(markdown.markdownInlineText(last.children)).toBe(
      `Paragraph 4999 ${'word '.repeat(40)}`.trim(),
    );
  });

  it('parses one inline run', () => {
    expect(
      markdown.markdownInlineText(
        markdown.parseMarkdownInline('**bold** and `code`'),
      ),
    ).toBe('bold and code');
  });
});
