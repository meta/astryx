// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file CommentsScope.ts
 * @input Uses React context and the Comments family's data types
 * @output Exports the Comments family's scope context, its value type, the
 *   draft and failure types it holds, and the hooks that read it
 * @position The context every part of the family reads; CommentsProvider
 *   provides it
 */

import {useContext} from 'react';
import {createSharedContext} from '@astryxdesign/core/internal/shared-context';
import type {ChatComposerTrigger} from '@astryxdesign/core/Chat';
import type {MarkdownInlinePlugin} from '@astryxdesign/core/Markdown';
import type {MarkdownPluginEntry} from '@astryxdesign/core/Markdown/plugins';
import type {HistoryState} from './CommentHistoryDialog';
import type {ScopeBehavior} from './CommentsContext';
import type {AnyComment} from './utils';
import type {
  CommentAgentCommand,
  CommentComposerContext,
  CommentHighlightColor,
  CommentImageUploader,
  CommentMode,
  CommentReactionOption,
  CommentUser,
} from './types';

/** The thread a reply composer is open in, and the comment it answers. */
export type ReplyTarget = {
  parentId: string;
  comment: AnyComment;
  /** Set when the composer should take focus; each request has its own. */
  focusRequestId?: number;
  /** The mention the draft was seeded with, which the viewer did not type. */
  seed?: string;
};

export type EditTarget = {comment: AnyComment; value: string};

/** A failed comment action and how to run it again. */
export type ActionFailure = {
  message: string;
  retry?: () => void;
  /** Already spoken by whoever raised it, so the row's Banner stays silent. */
  isAnnounced?: boolean;
};

export interface CommentsContextValue {
  currentUser?: CommentUser;
  mode: CommentMode;
  /** The host's placeholder, or nothing for the localized defaults. */
  composerPlaceholder: string | undefined;
  reactionOptions: readonly CommentReactionOption[];
  highlightColor: CommentHighlightColor;
  agentCommands: readonly CommentAgentCommand[];
  composerTriggers?: readonly ChatComposerTrigger[];
  markdownPlugins?: readonly MarkdownPluginEntry[];
  markdownInlinePlugins?: readonly MarkdownInlinePlugin[];
  onUploadImages?: CommentImageUploader;
  /** Which actions the host handles. */
  can: {
    submit: boolean;
    saveEdit: boolean;
    delete: boolean;
    react: boolean;
    retry: boolean;
    loadVersions: boolean;
    resolve: boolean;
    reopen: boolean;
  };
  selectedThreadId: string | null;
  /** The new-comment draft. */
  commentDraft: string;
  /** Why the last new comment did not post. */
  commentError?: string;
  replyTarget: ReplyTarget | null;
  replyDraft: string;
  replyError?: string;
  editTarget: EditTarget | null;
  history: HistoryState | null;
  pendingActionIds: ReadonlySet<string>;
  actionErrors: Readonly<Record<string, ActionFailure>>;
  isSubmitting: boolean;
  isComposerActionPending: boolean;
  selectThread: (threadId: string | null) => void;
  changeCommentDraft: (value: string, context: CommentComposerContext) => void;
  submitComment: (value: string, context: CommentComposerContext) => void;
  startReply: (
    parentId: string,
    target: AnyComment,
    options?: {focus?: boolean},
  ) => void;
  changeReplyDraft: (value: string) => void;
  submitReply: (parentId: string, value: string) => void;
  cancelReply: (restoreFocus?: boolean) => void;
  startEdit: (comment: AnyComment) => void;
  changeEdit: (comment: AnyComment, value: string) => void;
  saveEdit: (comment: AnyComment, value: string) => void;
  cancelEdit: (restoreFocus?: boolean) => void;
  react: (
    comment: AnyComment,
    key: string,
    option?: CommentReactionOption,
  ) => void;
  resolve: (comment: AnyComment) => void;
  reopen: (comment: AnyComment) => void;
  retry: (comment: AnyComment) => void;
  requestDelete: (comment: AnyComment) => void;
  openHistory: (comment: AnyComment) => void;
  closeHistory: () => void;
  composerActionPendingChange: (isPending: boolean) => void;
  /** Adds a thread's root to the scope until the returned function runs. */
  registerThreadRoot: (element: HTMLElement) => () => void;
  /**
   * This scope with a part's own behavior props over its own: the scope a
   * part inside the provider passes to its children. Selection and drafts
   * stay shared.
   */
  withPartBehavior: (part: Partial<ScopeBehavior>) => CommentsContextValue;
}

const CommentsContext = createSharedContext<CommentsContextValue | null>(
  'LabCommentsContext',
  1,
  null,
);

export const CommentsContextProvider = CommentsContext.Provider;

/** The nearest CommentsProvider scope, or null outside every one. */
export function useOptionalCommentsContext(): CommentsContextValue | null {
  return useContext(CommentsContext);
}

/** The nearest CommentsProvider scope. */
export function useCommentsContext(): CommentsContextValue {
  const context = useContext(CommentsContext);
  if (context == null) {
    throw new Error(
      'Render this part inside a CommentsProvider, a CommentList, a CommentThread or a Comment.',
    );
  }
  return context;
}
