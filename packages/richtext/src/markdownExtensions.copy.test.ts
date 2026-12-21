// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file markdownExtensions.copy.test.ts
 * @input Two loads of markdownExtensions.ts, as the package and a swizzled
 *   RichTextEditor or RichTextView copy each carry one
 * @output Proves a copy reads an extension the package made, and the reverse
 * @position Plain-object extension test for markdownExtensions.ts
 *   (spec:AST-064 FR1; spec:AST-110 FR3)
 */

import {describe, expect, it, vi} from 'vitest';
import {
  createMarkdownPlugin,
  type MarkdownExtensionNode,
} from '@astryxdesign/core/Markdown/plugins';

type MentionNode = MarkdownExtensionNode<
  'mentions',
  'mention',
  {readonly label: string},
  'inline'
>;

const mentions = createMarkdownPlugin<'mentions', MentionNode>({
  name: 'mentions',
  apiVersion: 1,
  parseKey: 'v1',
  syntax: {
    inline: [
      {
        startsWith: ['@{'],
        maxSpan: 80,
        tokenize({source, offset, end}) {
          const close = source.indexOf('}', offset + 2);
          if (close < 0 || close >= end) {
            return {status: 'no-match'};
          }
          return {
            status: 'match',
            end: close + 1,
            node: {
              type: 'extension',
              plugin: 'mentions',
              name: 'mention',
              display: 'inline',
              data: {label: source.slice(offset + 2, close)},
            },
          };
        },
      },
    ],
  },
  renderers: {
    mention: {
      render: () => null,
      toText: node => `@${node.data.label}`,
    },
  },
});

/** One load of the module, as the package or a copy has. */
async function load() {
  vi.resetModules();
  return import('./markdownExtensions');
}

describe('markdown extensions in the package and a swizzled copy', () => {
  it('reads an extension the other made, in both directions', async () => {
    const pkg = await load();
    const copy = await load();
    expect(copy.pluginsOf([pkg.createRichTextExtension(mentions)], [])).toEqual(
      [mentions],
    );
    expect(pkg.pluginsOf([copy.createRichTextExtension(mentions)], [])).toEqual(
      [mentions],
    );
  });
});
