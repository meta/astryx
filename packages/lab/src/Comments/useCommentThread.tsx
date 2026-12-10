// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useCommentThread.tsx
 * @input Uses React context and the thread's scope
 * @output Exports useCommentThread and UseCommentThreadReturn
 * @position The thread state a piece placed inside a CommentThread reads:
 *   whether the thread is open, its replies and who is typing
 */

import {useOptionalCommentThreadContext} from './CommentThreadContext';
import type {CommentThreadData, CommentUser} from './types';

/** What a thread's pieces read, such as a typing line placed in it. */
export interface UseCommentThreadReturn {
  /** The thread: its first comment, which carries its replies. */
  thread: CommentThreadData;
  /** Whether the thread is open: its body unclamped and its replies shown. */
  isOpen: boolean;
  /** Its replies, oldest first. */
  replies: NonNullable<CommentThreadData['replies']>;
  /** Other people typing in the thread, each once, without the viewer. */
  typingUsers: readonly CommentUser[];
}

export const NO_REPLIES: NonNullable<CommentThreadData['replies']> = [];

/**
 * The thread around the caller: its open state, its replies, and the people
 * typing in it. Call it from a piece you place in a `CommentThread`.
 *
 * @example
 * ```
 * function TypingLine() {
 *   const {isOpen, typingUsers} = useCommentThread();
 *   return isOpen && typingUsers.length > 0 ? (
 *     <ChatTypingIndicator names={typingUsers.map(user => user.name)} />
 *   ) : null;
 * }
 * ```
 */
export function useCommentThread(): UseCommentThreadReturn {
  const context = useOptionalCommentThreadContext();
  if (context == null) {
    throw new Error('Call useCommentThread inside a CommentThread.');
  }
  return {
    thread: context.thread,
    isOpen: context.isOpen,
    replies: context.thread.replies ?? NO_REPLIES,
    typingUsers: context.typingUsers,
  };
}
