// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file Comment.tsx
 * @input Uses React, StyleX, Text, Timestamp, theme tokens
 * @output Exports Comment and CommentProps
 * @position One comment in a discussion: an avatar column, a name line (name,
 *   time, actions) and the body. Inside a CommentThread it keeps an empty
 *   avatar column and draws the thread line down to the next row.
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/core/src/Comments/index.ts (exports)
 * - /packages/core/src/Comments/Comments.doc.mjs
 * - /apps/storybook/stories/CommentParts.stories.tsx
 */

import {type ReactNode, useId} from 'react';
import * as stylex from '@stylexjs/stylex';
import {borderVars, colorVars, spacingVars} from '../theme/tokens.stylex';
import type {BaseProps} from '../BaseProps';
import {isRenderable} from '../utils/isRenderable';
import {mergeProps} from '../utils/mergeProps';
import {themeProps} from '../utils/themeProps';
import {Text} from '../Text/Text';
import {Timestamp} from '../Timestamp/Timestamp';
import {commentThreadMarker} from './comments.markers.stylex';

export interface CommentProps extends Omit<
  BaseProps<HTMLElement>,
  'aria-labelledby'
> {
  ref?: React.Ref<HTMLElement>;
  /**
   * Who wrote the comment: text, a `Link` with `type="inherit"`, a
   * `HoverCard` trigger, or text with a badge. It names the comment, with the
   * time.
   */
  name: ReactNode;
  /**
   * The author's picture, usually an `Avatar` with `size={28}` and
   * `tooltip={false}`. Without one there is no column, except inside a
   * `CommentThread`, where the empty column stays so the line lines up.
   */
  avatar?: ReactNode;
  /** When the comment was written: an ISO 8601 string or epoch milliseconds. */
  time: string | number;
  /** The body: text, a `Blockquote`, an edit box, or any other node. */
  children: ReactNode;
  /** Your buttons, at the end of the name line. */
  actions?: ReactNode;
}

// The avatar column: a 28px avatar.
const AVATAR_COLUMN = `calc(${spacingVars['--spacing-6']} + ${spacingVars['--spacing-1']})`;
// Where comment text starts: the column and its gap.
const TEXT_START = `calc(${AVATAR_COLUMN} + ${spacingVars['--spacing-2']})`;
// The thread line stops this far from every avatar it meets.
const LINE_AVATAR_GAP = spacingVars['--spacing-1'];
// The gap between rows in a thread; the line crosses it.
const ROW_GAP = spacingVars['--spacing-2'];

// The next row has no avatar, or is not a comment (a typing row).
const NEXT_ROW_WITHOUT_AVATAR =
  ':has(+ [data-avatar="false"], + :not(article))';

const styles = stylex.create({
  root: {
    position: 'relative',
    display: 'flex',
    alignItems: 'flex-start',
    gap: spacingVars['--spacing-2'],
    minWidth: 0,
    outlineOffset: borderVars['--border-width'],
  },
  // Inside a thread a comment without an avatar keeps the empty column.
  emptyColumnInThread: {
    paddingInlineStart: {
      default: null,
      [stylex.when.ancestor(':is(*)', commentThreadMarker)]: TEXT_START,
    },
  },
  // The thread line runs from under this row's avatar, or from its top
  // without one, to the next row: it stops short of the next avatar, and
  // crosses the whole gap into a row without one. The last row has none.
  line: {
    '::before': {
      content: {
        default: null,
        [stylex.when.ancestor(':is(*)', commentThreadMarker)]: {
          default: null,
          ':has(+ *)': '""',
        },
      },
      position: 'absolute',
      pointerEvents: 'none',
      insetInlineStart: `calc(${spacingVars['--spacing-3']} + ${borderVars['--border-width']})`,
      width: spacingVars['--spacing-0-5'],
      backgroundColor: colorVars['--color-border-emphasized'],
      insetBlockEnd: {
        default: `calc(${LINE_AVATAR_GAP} - ${ROW_GAP})`,
        [NEXT_ROW_WITHOUT_AVATAR]: `calc(-1 * ${ROW_GAP})`,
      },
    },
  },
  lineFromAvatar: {
    '::before': {
      insetBlockStart: `calc(${AVATAR_COLUMN} + ${LINE_AVATAR_GAP})`,
    },
  },
  lineFromTop: {
    '::before': {
      insetBlockStart: 0,
    },
  },
  avatar: {
    display: {default: 'flex', ':empty': 'none'},
    flexShrink: 0,
    justifyContent: 'center',
    width: AVATAR_COLUMN,
  },
  main: {
    display: 'flex',
    flexDirection: 'column',
    flexGrow: 1,
    gap: spacingVars['--spacing-0-5'],
    minWidth: 0,
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: spacingVars['--spacing-1'],
    minHeight: AVATAR_COLUMN,
    minWidth: 0,
  },
  name: {
    minWidth: 0,
    overflowWrap: 'anywhere',
  },
  time: {
    flexShrink: 0,
  },
  actions: {
    display: {default: 'flex', ':empty': 'none'},
    flexShrink: 0,
    flexWrap: 'wrap',
    gap: spacingVars['--spacing-0-5'],
    marginInlineStart: 'auto',
    marginInlineEnd: `calc(-1 * ${spacingVars['--spacing-2']})`,
  },
  body: {
    display: 'flex',
    flexDirection: 'column',
    gap: spacingVars['--spacing-2'],
    minWidth: 0,
    overflowWrap: 'anywhere',
  },
});

/**
 * One comment: the author's avatar, name and time, the product's actions, and
 * the body. It holds no data; the product passes each part and owns what
 * replying, editing, deleting and resolving do. The article is named by the
 * name and the time.
 *
 * @example
 * ```
 * <Comment
 *   name="Priya Shah"
 *   avatar={<Avatar name="Priya Shah" size={28} tooltip={false} />}
 *   time={comment.createdAt}>
 *   Looks good to me.
 * </Comment>
 * ```
 */
export function Comment({
  name,
  avatar,
  time,
  children,
  actions,
  xstyle,
  className,
  style,
  ref,
  ...rest
}: CommentProps) {
  const nameId = useId();
  const timeId = useId();
  const hasAvatar = isRenderable(avatar);
  return (
    <article
      {...rest}
      ref={ref}
      tabIndex={-1}
      aria-labelledby={`${nameId} ${timeId}`}
      data-avatar={hasAvatar ? 'true' : 'false'}
      {...mergeProps(
        themeProps('comment'),
        stylex.props(
          styles.root,
          styles.line,
          hasAvatar ? styles.lineFromAvatar : styles.lineFromTop,
          !hasAvatar && styles.emptyColumnInThread,
          xstyle,
        ),
        className,
        style,
      )}>
      {hasAvatar && <div {...stylex.props(styles.avatar)}>{avatar}</div>}
      <div {...stylex.props(styles.main)}>
        <div {...stylex.props(styles.header)}>
          {isRenderable(name) && (
            <Text
              id={nameId}
              type="body"
              weight="semibold"
              xstyle={styles.name}>
              {name}
            </Text>
          )}
          <Text type="body" color="secondary" aria-hidden="true">
            ·
          </Text>
          <span id={timeId} {...stylex.props(styles.time)}>
            <Timestamp
              value={typeof time === 'number' ? time / 1000 : time}
              format="relative_short"
              type="body"
              color="secondary"
            />
          </span>
          {isRenderable(actions) && (
            <div {...stylex.props(styles.actions)}>{actions}</div>
          )}
        </div>
        <div {...stylex.props(styles.body)}>{children}</div>
      </div>
    </article>
  );
}

Comment.displayName = 'Comment';
