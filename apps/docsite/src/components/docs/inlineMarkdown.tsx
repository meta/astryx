// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file inlineMarkdown.tsx
 * @input Authored docs prose containing the inline markdown subset.
 * @output React nodes: plain text, code chips via InlineCode, links
 *   carrying the shared prose-link treatment from proseLink.ts, and swatch
 *   tags via InlineSwatch, in link labels too.
 * @position Inline renderer for /docs page prose, lists, and table cells.
 */

import {Fragment, type ReactNode} from 'react';
import * as stylex from '@stylexjs/stylex';
import {Code} from '@astryxdesign/core/CodeBlock';
import {Markdown} from '@astryxdesign/core/Markdown';
import {InlineCode} from '../InlineCode';
import {MARKDOWN_COMPONENTS} from '../MarkdownText';
import {docsSwatchPlugins} from './docsSwatchPlugins';
import {InlineSwatch} from './InlineSwatch';
import {proseLinkStyles} from '../proseLink';
import {
  tokenizeInline,
  tokenizeLinkLabel,
  type InlineToken,
  type SwatchTextToken,
} from './inlineTokens';

type LinkToken = Extract<InlineToken, {type: 'link'}>;

function renderSwatchText(tokens: SwatchTextToken[]): ReactNode[] {
  return tokens.map((token, i) => (
    <Fragment key={i}>
      {token.type === 'swatch' ? (
        <InlineSwatch token={token.token} mode={token.mode} />
      ) : (
        token.value
      )}
    </Fragment>
  ));
}

function renderLink(token: LinkToken): ReactNode {
  const isExternal = /^https?:\/\//.test(token.href);
  return (
    <a
      href={token.href}
      rel={isExternal ? 'noreferrer' : undefined}
      target={isExternal ? '_blank' : undefined}
      {...stylex.props(
        proseLinkStyles.underline,
        proseLinkStyles.color,
        proseLinkStyles.focusRing,
        token.isCodeLabel && proseLinkStyles.chipOffset,
      )}>
      {token.isCodeLabel ? (
        // color="inherit" keeps the link's accent color on the code span;
        // Code's default `primary` would read as body text inside the anchor.
        <Code color="inherit">{token.label}</Code>
      ) : (
        renderSwatchText(tokenizeLinkLabel(token.label))
      )}
    </a>
  );
}

// Render a small inline markdown subset for authored docs: code spans, links,
// a code span used as a whole link label ([`Name`](href)), and swatch tags.
export function renderInlineMarkdown(text: string, rich = false) {
  if (rich) {
    return text.split('\n').map((line, i) => (
      <Fragment key={i}>
        {i > 0 ? <br /> : null}
        <Markdown
          display="inline"
          components={MARKDOWN_COMPONENTS}
          inlinePlugins={docsSwatchPlugins}>
          {line}
        </Markdown>
      </Fragment>
    ));
  }
  return tokenizeInline(text).map((token, i) => (
    <Fragment key={i}>
      {token.type === 'code' ? (
        <InlineCode>{token.value}</InlineCode>
      ) : token.type === 'link' ? (
        renderLink(token)
      ) : token.type === 'swatch' ? (
        <InlineSwatch token={token.token} mode={token.mode} />
      ) : (
        token.value
      )}
    </Fragment>
  ));
}
