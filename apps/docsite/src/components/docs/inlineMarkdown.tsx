// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file inlineMarkdown.tsx
 * @input Authored docs prose containing the inline markdown subset.
 * @output React nodes: plain text, code chips via InlineCode, links
 *   carrying the shared prose-link treatment from proseLink.ts, and swatch
 *   tags via InlineSwatch, in link labels too.
 * @position Inline renderer for /docs page prose, lists, and table cells;
 *   table cells use renderTableCellMarkdown.
 */

import {Fragment, type ReactNode} from 'react';
import * as stylex from '@stylexjs/stylex';
import {Code} from '@astryxdesign/core/CodeBlock';
import {InlineCode} from '../InlineCode';
import {CodePieces} from './codePieces';
import type {StyleXStyles} from '@stylexjs/stylex';
import {InlineSwatch} from './InlineSwatch';
import {proseLinkStyles} from '../proseLink';
import {
  tokenizeInline,
  tokenizeLinkLabel,
  type InlineToken,
  type SwatchTextToken,
} from './inlineTokens';

type LinkToken = Extract<InlineToken, {type: 'link'}>;

function renderSwatchText(
  tokens: SwatchTextToken[],
  swatchXstyle?: StyleXStyles,
): ReactNode[] {
  return tokens.map((token, i) => (
    <Fragment key={i}>
      {token.type === 'swatch' ? (
        <InlineSwatch
          token={token.token}
          mode={token.mode}
          xstyle={swatchXstyle}
        />
      ) : (
        token.value
      )}
    </Fragment>
  ));
}

function renderLink(
  token: LinkToken,
  swatchXstyle: StyleXStyles | undefined,
  isTableCell: boolean,
): ReactNode {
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
        <Code color="inherit">
          {isTableCell ? <CodePieces text={token.label} /> : token.label}
        </Code>
      ) : (
        renderSwatchText(tokenizeLinkLabel(token.label), swatchXstyle)
      )}
    </a>
  );
}

function renderInline(
  text: string,
  swatchXstyle: StyleXStyles | undefined,
  isTableCell: boolean,
) {
  return tokenizeInline(text).map((token, i) => (
    <Fragment key={i}>
      {token.type === 'code' ? (
        <InlineCode breaksBetweenPieces={isTableCell}>{token.value}</InlineCode>
      ) : token.type === 'strong' ? (
        <strong>{token.value}</strong>
      ) : token.type === 'link' ? (
        renderLink(token, swatchXstyle, isTableCell)
      ) : token.type === 'swatch' ? (
        <InlineSwatch
          token={token.token}
          mode={token.mode}
          xstyle={swatchXstyle}
        />
      ) : (
        token.value
      )}
    </Fragment>
  ));
}

// Render a small subset for authored docs: code spans, bold text, links,
// a code span used as a whole link label ([`Name`](href)), and swatch tags.
// `swatchXstyle` styles each swatch tag, in a link label too.
export function renderInlineMarkdown(
  text: string,
  swatchXstyle?: StyleXStyles,
) {
  return renderInline(text, swatchXstyle, false);
}

// The same subset for a doc table cell, where code breaks only between
// words (codeBreaks.ts).
export function renderTableCellMarkdown(
  text: string,
  swatchXstyle?: StyleXStyles,
) {
  return renderInline(text, swatchXstyle, true);
}
