// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file docsSwatchPlugins.tsx
 * @input Text nodes of Markdown a doc page reads with its swatch tags kept.
 * @output Core Markdown inline plugins: each swatch tag draws through
 *   InlineSwatch, and each escaped tag shows with one `@` fewer.
 * @position Lets MarkdownText draw swatch tags in docs-page guidance rows,
 *   with the same tag parse as inlineTokens.ts.
 *
 * Inline plugins match text nodes only, link labels included, so a tag in a
 * code span stays as written.
 */

import type {MarkdownInlinePlugin} from '@astryxdesign/core/Markdown';
import {InlineSwatch} from './InlineSwatch';
import {swatchPatterns, unescapedSwatch} from './inlineTokens';

const {tag, escaped} = swatchPatterns();

export const docsSwatchPlugins: MarkdownInlinePlugin[] = [
  {
    pattern: tag,
    render: (match, key) => (
      <InlineSwatch
        key={key}
        token={match[1]}
        mode={match[2] as 'light' | 'dark'}
      />
    ),
  },
  {
    pattern: escaped,
    render: match => unescapedSwatch(match[1]),
  },
];
