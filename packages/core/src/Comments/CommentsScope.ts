// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file CommentsScope.ts
 * @input Uses React context and the Comments family's data types
 * @output Exports the Comments family's scope context, its value type, the
 *   draft and failure types it holds, the hooks that read it, and how a
 *   part's behavior props merge over its provider's
 * @position The context every part of the family reads; CommentsProvider
 *   provides it
 */

import {use} from 'react';
import {createSharedContext} from '../utils/sharedContext';
import type {ChatComposerTrigger} from '../Chat/ChatComposerInput';
import type {MarkdownInlinePlugin} from '../Markdown/Markdown';
import type {MarkdownPluginEntry} from '../Markdown/plugins/protocol';
import type {HistoryState} from './CommentParts';
import type {AnyComment} from './utils';
import type {
  CommentAgentCommand,
  CommentComposerContext,
  CommentHighlightColor,
  CommentImageUploader,
  CommentMode,
  CommentReactionOption,
  CommentsProviderProps,
  CommentUser,
} from './CommentsTypes';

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
  reactionOptions: ReadonlyArray<CommentReactionOption>;
  highlightColor: CommentHighlightColor;
  agentCommands: ReadonlyArray<CommentAgentCommand>;
  composerTriggers?: ReadonlyArray<ChatComposerTrigger>;
  markdownPlugins?: ReadonlyArray<MarkdownPluginEntry>;
  markdownInlinePlugins?: ReadonlyArray<MarkdownInlinePlugin>;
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
  /**
   * This scope as a part reads it when the part passes its own behavior
   * props: each prop the part defines wins over the scope's value, and the
   * state stays the scope's.
   */
  withBehavior: (overrides: CommentsBehavior) => CommentsContextValue;
}

/** The behavior props a provider or a part takes. */
export type CommentsBehavior = Omit<CommentsProviderProps, 'children'>;

/**
 * `base` with each prop that `overrides` defines put in its place. A part's
 * own prop wins over its provider's value one prop at a time.
 */
export function mergeBehavior(
  base: CommentsBehavior,
  overrides: CommentsBehavior,
): CommentsBehavior {
  const merged: Record<string, unknown> = {...base};
  for (const [key, value] of Object.entries(overrides)) {
    if (value !== undefined) {
      merged[key] = value;
    }
  }
  return merged;
}

/** Whether `behavior` defines at least one prop. */
export function hasBehavior(behavior: CommentsBehavior): boolean {
  return Object.values(behavior).some(value => value !== undefined);
}

const CommentsContext = createSharedContext<CommentsContextValue | null>(
  'CommentsContext',
  1,
  null,
);
CommentsContext.displayName = 'CommentsContext';

export const CommentsContextProvider = CommentsContext.Provider;

/** The nearest CommentsProvider scope, or null outside every one. */
export function useOptionalCommentsContext(): CommentsContextValue | null {
  return use(CommentsContext);
}

/** The nearest CommentsProvider scope. */
export function useCommentsContext(): CommentsContextValue {
  const context = use(CommentsContext);
  if (context == null) {
    throw new Error(
      'Render this part inside a CommentsProvider, a CommentList, a CommentThread or a Comment.',
    );
  }
  return context;
}
