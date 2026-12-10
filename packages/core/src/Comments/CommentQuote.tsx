// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file CommentQuote.tsx
 * @input Uses React, StyleX, Blockquote, Badge, Text and the family's quote
 *   styles
 * @output Exports CommentQuote and CommentQuoteProps
 * @position The quoted passage an inline comment discusses, in Markdown's blockquote
 *   style; a Comment's child
 */

import type {Ref} from 'react';
import * as stylex from '@stylexjs/stylex';
import type {BaseProps} from '../BaseProps';
import {Badge} from '../Badge/Badge';
import {HStack} from '../HStack/HStack';
import {StackItem} from '../Stack/StackItem';
import {
  registerEnglishFallback,
  useComponentTranslator,
} from '../i18n/useComponentTranslator';
import {mergeProps} from '../utils/mergeProps';
import {themeProps} from '../utils/themeProps';
import {useOptionalCommentsContext} from './CommentsScope';
import {useOptionalCommentThreadContext} from './CommentThreadContext';
import type {CommentAnchor} from './CommentsTypes';
import english from '../i18n/generated-english/Comments/CommentQuote.generated';
import {QuotedPassage, RESOLVED_TEXT_STYLE, partStyles} from './CommentParts';

registerEnglishFallback(english);

export interface CommentQuoteProps extends BaseProps<HTMLElement> {
  /** The root element. */
  ref?: Ref<HTMLDivElement>;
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
  ref,
  anchor,
  xstyle,
  className,
  style,
  ...rest
}: CommentQuoteProps) {
  const t = useComponentTranslator();
  const scope = useOptionalCommentsContext();
  const thread = useOptionalCommentThreadContext();
  const isResolved = thread?.isResolved === true;
  const isOrphaned = anchor.status === 'orphaned';
  return (
    <HStack
      ref={ref}
      gap={2}
      align="center"
      width="100%"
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
