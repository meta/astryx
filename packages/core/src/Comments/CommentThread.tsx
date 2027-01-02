// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file CommentThread.tsx
 * @input Uses React, StyleX, the component translator, theme tokens
 * @output Exports CommentThread and CommentThreadProps
 * @position Groups a first comment, its replies and an optional typing row,
 *   then a reply box. Its marker lets each Comment keep its avatar column and
 *   draw the line between rows.
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/core/src/Comments/index.ts (exports)
 * - /packages/core/src/Comments/Comments.doc.mjs
 * - /apps/storybook/stories/CommentParts.stories.tsx
 */

import type {ReactNode} from 'react';
import * as stylex from '@stylexjs/stylex';
import {borderVars, spacingVars} from '../theme/tokens.stylex';
import type {BaseProps} from '../BaseProps';
import {isRenderable} from '../utils/isRenderable';
import {mergeProps} from '../utils/mergeProps';
import {themeProps} from '../utils/themeProps';
import {
  registerEnglishFallback,
  useComponentTranslator,
} from '../i18n/useComponentTranslator';
import english from '../i18n/generated-english/Comments/CommentThread.generated';
import {commentThreadMarker} from './comments.markers.stylex';

registerEnglishFallback(english);

export interface CommentThreadProps extends Omit<
  BaseProps<HTMLDivElement>,
  'aria-label'
> {
  ref?: React.Ref<HTMLDivElement>;
  /**
   * The first comment, then its replies, then an optional typing row (Lab's
   * `ChatTypingIndicator`), as direct children.
   */
  children: ReactNode;
  /** A reply box, after the replies. It gets no thread line. */
  composer?: ReactNode;
  /** The group's accessible name. @default 'Comment thread' */
  label?: string;
}

const AVATAR_COLUMN = `calc(${spacingVars['--spacing-6']} + ${spacingVars['--spacing-1']})`;

const styles = stylex.create({
  root: {
    display: 'flex',
    flexDirection: 'column',
    gap: spacingVars['--spacing-2'],
    minWidth: 0,
    outlineOffset: borderVars['--border-width'],
    // Lab's typing indicator centres its dots in a column this wide, and
    // keeps its own gap, which equals the avatar gap.
    '--astryx-chat-typing-indicator-dots-column-width': AVATAR_COLUMN,
  },
  rows: {
    display: 'flex',
    flexDirection: 'column',
    gap: spacingVars['--spacing-2'],
    minWidth: 0,
  },
  composer: {
    display: {default: null, ':empty': 'none'},
    paddingInlineStart: `calc(${AVATAR_COLUMN} + ${spacingVars['--spacing-2']})`,
  },
});

/**
 * A comment and its replies, joined by a line, with an optional reply box. It
 * is a group the product can focus by script, for example after a delete.
 *
 * @example
 * ```
 * <CommentThread composer={<CommentComposer onSubmit={reply} />}>
 *   <Comment name="Priya Shah" time={first.createdAt}>First</Comment>
 *   <Comment name="Jo Park" time={reply.createdAt}>Reply</Comment>
 * </CommentThread>
 * ```
 */
export function CommentThread({
  children,
  composer,
  label: labelProp,
  xstyle,
  className,
  style,
  ref,
  ...rest
}: CommentThreadProps) {
  const t = useComponentTranslator();
  const label = labelProp ?? t('@astryx.commentThread.label');
  return (
    <div
      {...rest}
      ref={ref}
      role="group"
      aria-label={label}
      tabIndex={-1}
      {...mergeProps(
        themeProps('comment-thread'),
        stylex.props(styles.root, xstyle),
        className,
        style,
      )}>
      <div {...stylex.props(styles.rows, commentThreadMarker)}>{children}</div>
      {isRenderable(composer) && (
        <div {...stylex.props(styles.composer)}>{composer}</div>
      )}
    </div>
  );
}

CommentThread.displayName = 'CommentThread';
