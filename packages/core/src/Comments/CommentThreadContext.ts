// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file CommentThreadContext.ts
 * @input Uses React context and the Comments family's data types
 * @output Exports CommentThreadContext, its value type, and the hooks that
 *   read it
 * @position What a CommentThread tells the Comment parts and pieces inside
 *   it: which thread they belong to, whether it is open, and which replies
 *   show
 */

import {use, type MouseEvent} from 'react';
import {createSharedContext} from '../utils/sharedContext';
import type {CommentThreadData, CommentUser} from './CommentsTypes';

export interface CommentThreadContextValue {
  thread: CommentThreadData;
  /** The thread is selected: its body unclamped and its replies shown. */
  isOpen: boolean;
  isResolved: boolean;
  /** Replies show: the thread is open, or it reveals unread replies. */
  areRepliesVisible: boolean;
  /** Unread replies show while the thread stays closed. */
  isUnreadReplyReveal: boolean;
  /** The View replies link shows under the first comment. */
  showReplyDisclosure: boolean;
  /** Pressing the link is refused while a post or an upload runs. */
  isReplyDisclosureBusy: boolean;
  toggleReplies: (event: MouseEvent<HTMLElement>) => void;
  /** Other people typing in the thread, each once, without the viewer. */
  typingUsers: ReadonlyArray<CommentUser>;
}

export const CommentThreadContext =
  createSharedContext<CommentThreadContextValue | null>(
    'CommentThreadContext',
    1,
    null,
  );
CommentThreadContext.displayName = 'CommentThreadContext';

/** The CommentThread around the caller, or null outside every thread. */
export function useOptionalCommentThreadContext(): CommentThreadContextValue | null {
  return use(CommentThreadContext);
}
