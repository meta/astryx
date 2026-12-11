// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file CommentLayout.tsx
 * @input Uses React, StyleX, ChatLayout, VStack, and the Comments family's
 *   scope, empty state and layout context
 * @output Exports CommentLayout and CommentLayoutProps
 * @position The shell of a comments pane, slot for slot as ChatLayout: it
 *   fills its container, scrolls the log it holds as children, docks the
 *   composer after the log, and shows the empty state while the log is empty.
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/lab/src/Comments/index.ts (exports)
 * - /packages/lab/src/Comments/CommentLayout.doc.mjs
 * - /packages/lab/src/Comments/CommentList.tsx (the layout context)
 */

import {useMemo, type ReactNode, type Ref} from 'react';
import * as stylex from '@stylexjs/stylex';
import type {BaseProps} from '@astryxdesign/core';
import {ChatLayout} from '@astryxdesign/core/Chat';
import {VStack} from '@astryxdesign/core/Layout';
import {spacingVars} from '@astryxdesign/core/theme/tokens.stylex';
import {mergeProps, themeProps} from '@astryxdesign/core/utils';
import {CommentsEmptyState} from './CommentParts';
import {useOptionalCommentsContext} from './CommentsScope';
import {
  CommentLayoutContext,
  type CommentDensity,
  type CommentLayoutContextValue,
} from './commentSurface';

export interface CommentLayoutProps extends BaseProps<HTMLDivElement> {
  /** Ref forwarded to the root element. */
  ref?: Ref<HTMLDivElement>;
  /**
   * The log, usually a `CommentList`. It scrolls inside the layout. When it
   * is empty, the layout shows `emptyState` in its place.
   */
  children: ReactNode;
  /**
   * The composer for new comments, usually a `CommentComposer`, docked after
   * the log. It shares the list's behavior when a `CommentsProvider`
   * surrounds both. Omit it for a pane with no composer.
   */
  composer?: ReactNode;
  /**
   * Shown in place of the log while it holds no comments. Defaults to the
   * localized "No comments yet"; `null` shows nothing.
   */
  emptyState?: ReactNode;
  /** @default 'balanced' */
  density?: CommentDensity;
}

const styles = stylex.create({
  root: {
    minHeight: 0,
    overflow: 'hidden',
  },
  // ChatLayout's dock pads one spacing step less than the log, so a docked
  // composer would stick out past the threads' edge. One step of inset
  // restores it.
  composerDock: {
    paddingInline: spacingVars['--spacing-1'],
  },
});

/**
 * The shell of a comments pane, slot for slot as `ChatLayout`: it fills its
 * container, scrolls the `CommentList` it holds, docks `composer` after it,
 * and shows `emptyState` while the list holds no comments. Without it, a
 * `CommentList` takes its content's height, as inside a card or popover.
 *
 * @example
 * ```
 * <CommentsProvider currentUser={viewer} onSubmit={post} onReact={react}>
 *   <CommentLayout composer={<CommentComposer />}>
 *     <CommentList comments={comments} />
 *   </CommentLayout>
 * </CommentsProvider>
 * ```
 */
export function CommentLayout({
  children,
  composer,
  emptyState,
  density = 'balanced',
  xstyle,
  className,
  style,
  ref,
  ...rest
}: CommentLayoutProps) {
  const scope = useOptionalCommentsContext();
  const hasComposer = composer != null;
  const layout = useMemo<CommentLayoutContextValue>(
    () => ({density, emptyState, hasComposer}),
    [density, emptyState, hasComposer],
  );
  // The list resolves the default empty state from its own scope. This one
  // shows only when the layout holds no list at all.
  const canCompose =
    hasComposer &&
    (scope == null || (scope.mode !== 'read-only' && scope.can.submit));
  const shownEmptyState =
    emptyState === undefined ? (
      <CommentsEmptyState canCompose={canCompose} />
    ) : (
      emptyState
    );

  return (
    <CommentLayoutContext value={layout}>
      <VStack
        ref={ref}
        width="100%"
        height="100%"
        {...rest}
        {...mergeProps(
          themeProps('comment-layout', {density}),
          stylex.props(styles.root, xstyle),
          className,
          style,
        )}>
        <ChatLayout
          density={density}
          emptyState={shownEmptyState}
          composer={
            hasComposer ? (
              <VStack width="100%" xstyle={styles.composerDock}>
                {composer}
              </VStack>
            ) : null
          }>
          {children}
        </ChatLayout>
      </VStack>
    </CommentLayoutContext>
  );
}

CommentLayout.displayName = 'CommentLayout';
