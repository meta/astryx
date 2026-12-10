// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file Comments barrel export
 * @input Imports the Comments family's parts, hooks, and types
 * @output Exports the lab Comments family
 * @position Lab Comments entry point; re-exported by packages/lab/src/index.ts
 */

export {CommentsProvider} from './CommentsProvider';
export {CommentList} from './CommentList';
export type {CommentListProps} from './CommentList';
export {CommentThread, useCommentThread} from './CommentThread';
export type {CommentThreadProps, UseCommentThreadReturn} from './CommentThread';
export {Comment} from './Comment';
export type {CommentProps} from './Comment';
export {CommentActions} from './CommentActions';
export type {CommentActionsProps} from './CommentActions';
export {
  CommentAvatarColumn,
  CommentEvent,
  CommentHistoryVersion,
  CommentQuote,
} from './CommentParts';
export type {
  CommentAvatarColumnProps,
  CommentEventProps,
  CommentHistoryVersionProps,
  CommentQuoteProps,
} from './CommentParts';
export {
  CommentComposer,
  CommentComposerEmojiButton,
  CommentComposerFooter,
  useCommentComposer,
} from './CommentComposer';
export type {
  CommentComposerEmojiButtonProps,
  CommentComposerFooterProps,
  CommentComposerProps,
  UseCommentComposerReturn,
} from './CommentComposer';
export {useCommentHistory} from './useCommentHistory';
export type {UseCommentHistoryReturn} from './useCommentHistory';
export {COMMENT_ICON_KEYS} from './icons';
export {DEFAULT_COMMENT_REACTIONS} from './types';
export type {
  CommentAgentCommand,
  CommentAnchor,
  CommentComposerContext,
  CommentData,
  CommentStatus,
  CommentHighlightColor,
  CommentImageUploader,
  CommentMode,
  CommentProgress,
  CommentReaction,
  CommentReactionOption,
  CommentThreadData,
  CommentsProviderProps,
  CommentUploadedImage,
  CommentUser,
  CommentVersion,
  CommentActivityEvent,
} from './types';
