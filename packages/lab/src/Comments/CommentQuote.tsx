// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file CommentQuote.tsx
 * @input Uses React, StyleX, Blockquote, Badge, Text and the family's quote
 *   styles
 * @output Exports CommentQuote and CommentQuoteProps
 * @position The quoted passage an inline comment discusses, in Markdown's
 *   blockquote style; a Comment's child
 */

import * as stylex from '@stylexjs/stylex';
import type {BaseProps} from '@astryxdesign/core';
import {Badge} from '@astryxdesign/core/Badge';
import {HStack, StackItem} from '@astryxdesign/core/Layout';
import {useTranslator} from '@astryxdesign/core/i18n';
import {mergeProps, themeProps} from '@astryxdesign/core/utils';
import {useOptionalCommentsContext} from './CommentsScope';
import {useOptionalCommentThreadContext} from './CommentThreadContext';
import type {CommentAnchor} from './types';
import {partStyles, QuotedPassage, RESOLVED_TEXT_STYLE} from './CommentParts';

export interface CommentQuoteProps extends BaseProps<HTMLElement> {
  /** The passage, and whether edits removed it. */
  anchor: CommentAnchor;
}

/**
 * The passage an inline comment discusses, quoted under its author's name. Its
 * rule takes the provider's highlight color; a resolved thread's quote and an
 * orphaned one, marked Outdated, take a neutral rule.
 *
 * @example
 * ```
 * <CommentQuote anchor={{quote: 'The final cohort completes rollout in two days.'}} />
 * ```
 */
export function CommentQuote({
  anchor,
  xstyle,
  className,
  style,
  ...rest
}: CommentQuoteProps) {
  const t = useTranslator();
  const scope = useOptionalCommentsContext();
  const thread = useOptionalCommentThreadContext();
  const isResolved = thread?.isResolved === true;
  const isOrphaned = anchor.status === 'orphaned';
  return (
    <HStack
      gap={2}
      align="center"
      width="100%"
      data-comment-anchor={isOrphaned ? 'orphaned' : 'anchored'}
      {...rest}
      {...mergeProps(
        themeProps('comment-quote'),
        stylex.props(partStyles.threadQuote, xstyle),
        className,
        isResolved ? {...RESOLVED_TEXT_STYLE, ...style} : style,
      )}>
      <StackItem size={isOrphaned ? undefined : 'fill'}>
        <QuotedPassage
          quote={anchor.quote}
          highlightColor={
            !isOrphaned && !isResolved
              ? (scope?.highlightColor ?? 'yellow')
              : undefined
          }
        />
      </StackItem>
      {/* The passage was edited away; the quote is what the comment saw. */}
      {isOrphaned && (
        <StackItem size="static">
          <Badge variant="neutral" label={t('@astryx.comments.outdated')} />
        </StackItem>
      )}
    </HStack>
  );
}

CommentQuote.displayName = 'CommentQuote';
