// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file CommentLayout.tsx
 * @input Uses React, StyleX, ChatLayout
 * @output Exports CommentLayout and CommentLayoutProps
 * @position A comment panel: a scrolling CommentList with a CommentComposer
 *   docked below it, through ChatLayout.
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/core/src/Comments/index.ts (exports)
 * - /packages/core/src/Comments/Comments.doc.mjs
 * - /apps/storybook/stories/CommentParts.stories.tsx
 */

import type {ReactNode} from 'react';
import type {BaseProps} from '../BaseProps';
import {ChatLayout} from '../Chat/ChatLayout';
import {commentLayoutMarker} from './comments.markers.stylex';

export interface CommentLayoutProps extends BaseProps<HTMLDivElement> {
  ref?: React.Ref<HTMLDivElement>;
  /** A CommentList. */
  children?: ReactNode;
  /** A CommentComposer, docked below the list. */
  composer: ReactNode;
  /** The scrolling element, when the page scrolls instead of the panel. */
  scrollRef?: React.RefObject<HTMLElement | null>;
  /** Spacing step. @default 'compact' */
  density?: 'compact' | 'balanced';
}

/**
 * A comment panel: the list scrolls, and the composer stays docked below it.
 * The panel opens at the newest comment.
 *
 * @example
 * ```
 * <CommentLayout composer={<CommentComposer onSubmit={post} />}>
 *   <CommentList>{threads}</CommentList>
 * </CommentLayout>
 * ```
 */
export function CommentLayout({
  children,
  composer,
  density = 'compact',
  xstyle,
  ref,
  ...rest
}: CommentLayoutProps) {
  return (
    <ChatLayout
      {...rest}
      ref={ref}
      composer={composer}
      density={density}
      xstyle={[commentLayoutMarker, xstyle]}>
      {children}
    </ChatLayout>
  );
}

CommentLayout.displayName = 'CommentLayout';
