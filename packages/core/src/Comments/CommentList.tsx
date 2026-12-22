// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file CommentList.tsx
 * @input Uses React, StyleX, ChatMessageList, the component translator
 * @output Exports CommentList and CommentListProps
 * @position The list of comment threads: a polite log through
 *   ChatMessageList, with an empty state and a load-older sentinel. Inside a
 *   CommentLayout it pads its edges.
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/core/src/Comments/index.ts (exports)
 * - /packages/core/src/Comments/Comments.doc.mjs
 * - /apps/storybook/stories/CommentParts.stories.tsx
 */

import type {ReactNode} from 'react';
import * as stylex from '@stylexjs/stylex';
import {spacingVars} from '../theme/tokens.stylex';
import type {BaseProps} from '../BaseProps';
import {ChatMessageList} from '../Chat/ChatMessageList';
import {
  registerEnglishFallback,
  useComponentTranslator,
} from '../i18n/useComponentTranslator';
import english from '../i18n/generated-english/Comments/CommentList.generated';
import {commentLayoutMarker} from './comments.markers.stylex';

registerEnglishFallback(english);

export interface CommentListProps extends Omit<
  BaseProps<HTMLDivElement>,
  'aria-label'
> {
  ref?: React.Ref<HTMLDivElement>;
  /** CommentThreads, and an optional typing row. */
  children?: ReactNode;
  /** Shown only when no child renders. */
  emptyState?: ReactNode;
  /** Runs when the reader scrolls to the top, to load older comments. */
  onLoadOlder?: () => Promise<void>;
  /** The log's accessible name. @default 'Comments' */
  label?: string;
  /** Spacing step. @default 'compact' */
  density?: 'compact' | 'balanced';
}

const styles = stylex.create({
  inLayout: {
    paddingInline: {
      default: null,
      [stylex.when.ancestor(':is(*)', commentLayoutMarker)]:
        spacingVars['--spacing-3'],
    },
    paddingBlockStart: {
      default: null,
      [stylex.when.ancestor(':is(*)', commentLayoutMarker)]:
        spacingVars['--spacing-3'],
    },
  },
});

/**
 * The list of comment threads: a polite log that announces new comments, an
 * empty state when nothing renders, and `onLoadOlder` at the top.
 *
 * @example
 * ```
 * <CommentList emptyState={<Text>No comments yet</Text>}>
 *   {threads.map(thread => <CommentThread key={thread.id}>…</CommentThread>)}
 * </CommentList>
 * ```
 */
export function CommentList({
  children,
  emptyState,
  onLoadOlder,
  label: labelProp,
  density = 'compact',
  xstyle,
  ref,
  ...rest
}: CommentListProps) {
  const t = useComponentTranslator();
  const label = labelProp ?? t('@astryx.commentList.label');
  return (
    <ChatMessageList
      {...rest}
      ref={ref}
      aria-label={label}
      emptyState={emptyState}
      scrollToTopAction={onLoadOlder}
      density={density}
      gap={5}
      xstyle={[styles.inLayout, xstyle]}>
      {children}
    </ChatMessageList>
  );
}

CommentList.displayName = 'CommentList';
