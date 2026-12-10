// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file commentSurface.ts
 * @input Uses React context, the layout container and layer depth contexts
 * @output Exports useCommentSurface and the list context that hands each
 *   thread its rules
 * @position How a thread learns where it sits: on a card or another surface,
 *   where it is a divider-bounded Section so cards never nest, or on the page,
 *   where it is an outlined Card
 */

import {use} from 'react';
import {createSharedContext} from '../utils/sharedContext';
import {LayerDepthContext} from '../Layer/LayerDepthContext';
import {LayoutContainerContext} from '../Layout/LayoutContainerContext';
import type {ThreadDivider} from './CommentThread';

/**
 * `card` on a surface that draws its own background and border: a Card, a
 * Dialog, a BottomSheet, or a Popover. `section` on the page.
 */
export function useCommentSurface(): 'card' | 'section' {
  const container = use(LayoutContainerContext);
  const layerDepth = use(LayerDepthContext);
  return container != null || layerDepth > 0 ? 'card' : 'section';
}

/** What a CommentList tells the threads inside it. */
export interface CommentListContextValue {
  /** A card-surface thread's rules; an embedded list drops its outer ones. */
  dividersFor: (threadId: string) => ReadonlyArray<ThreadDivider>;
}

export const CommentListContext =
  createSharedContext<CommentListContextValue | null>(
    'CommentListContext',
    1,
    null,
  );
CommentListContext.displayName = 'CommentListContext';
