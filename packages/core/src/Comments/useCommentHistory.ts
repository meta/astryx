// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useCommentHistory.ts
 * @input Uses the Comments family's scope
 * @output Exports useCommentHistory and UseCommentHistoryReturn
 * @position Opens a comment's edit history from the provider's
 *   `loadVersions`, for a control you place yourself
 */

import {useCommentsContext} from './CommentsScope';
import type {CommentData, CommentVersion} from './CommentsTypes';

/** What `useCommentHistory` gives a control that opens edit history. */
export interface UseCommentHistoryReturn {
  /** Whether the provider can load history: it has `loadVersions`. */
  canOpen: boolean;
  /**
   * Opens the comment's edit history, loaded from the provider's
   * `loadVersions`, in the history dialog.
   */
  open: (comment: CommentData) => void;
  /** The comment whose history is open, or null. */
  comment: CommentData | null;
  /** The open history's versions, newest first, once loaded. */
  versions: ReadonlyArray<CommentVersion>;
  /** Whether the open history is still loading. */
  isLoading: boolean;
}

/**
 * Opens a comment's edit history from the versions your `loadVersions`
 * returns, at once or as a Promise. Call it inside a `CommentsProvider`,
 * `CommentList` or `CommentThread`.
 *
 * @example
 * ```
 * const {canOpen, open} = useCommentHistory();
 * ```
 */
export function useCommentHistory(): UseCommentHistoryReturn {
  const scope = useCommentsContext();
  return {
    canOpen: scope.can.loadVersions,
    open: scope.openHistory,
    comment: scope.history?.comment ?? null,
    versions: scope.history?.versions ?? [],
    isLoading: scope.history?.isLoading ?? false,
  };
}
