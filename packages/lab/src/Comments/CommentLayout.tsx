// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file CommentLayout.tsx
 * @input Uses React and Core's shared context
 * @output Exports CommentLayout, CommentLayoutProps, and the internal context
 *   a CommentList inside it reads
 * @position The comments shell, slot for slot as ChatLayout: the log as
 *   `children`, a docked `composer`, an `emptyState` and `density`. The
 *   CommentList inside it draws the pane.
 */

import type {ReactNode} from 'react';
import {createSharedContext} from '@astryxdesign/core/internal/shared-context';

export interface CommentLayoutProps {
  /** The log: a `CommentList`. */
  children?: ReactNode;
  /**
   * The composer for new comments, usually a `CommentComposer`. It docks below
   * the scrolling threads.
   */
  composer?: ReactNode;
  /**
   * Shown when the list holds no comment or activity, is not loading, and has
   * no older comments to load. A list's own `emptyState` wins.
   */
  emptyState?: ReactNode;
  /** @default 'balanced' */
  density?: 'compact' | 'balanced';
}

/** The slots a `CommentList` inside a `CommentLayout` fills its pane with. */
export interface CommentLayoutSlots {
  composer: ReactNode;
  emptyState: ReactNode;
  density: 'compact' | 'balanced';
}

// A shared context, so a swizzled list reads the package's layout.
export const CommentLayoutContext =
  createSharedContext<CommentLayoutSlots | null>(
    'LabCommentLayoutContext',
    1,
    null,
  );

/**
 * The shell for a comments panel, as `ChatLayout` is for a chat: the
 * `CommentList` inside it fills its container and scrolls, with the
 * `composer` docked below the threads. A `CommentList` with no layout around
 * it is an embedded list that takes its content's height.
 *
 * @example
 * ```
 * <CommentLayout composer={<CommentComposer />}>
 *   <CommentList comments={comments} currentUser={viewer} onSubmit={post} />
 * </CommentLayout>
 * ```
 */
export function CommentLayout({
  children,
  composer,
  emptyState,
  density = 'balanced',
}: CommentLayoutProps) {
  return (
    <CommentLayoutContext value={{composer, emptyState, density}}>
      {children}
    </CommentLayoutContext>
  );
}

CommentLayout.displayName = 'CommentLayout';
