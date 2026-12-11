// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Comments barrel export
 * @input Imports the Comments family's parts, hooks, and types
 * @output Exports the Comments family
 * @position Comments entry point; re-exported by packages/core/src/index.ts
 *
 * SYNC: When modified, update:
 * - /packages/core/src/Comments/index.ts
 */

export {CommentsProvider} from './CommentsProvider';
export {CommentList} from './CommentList';
export type {CommentListProps} from './CommentList';
export {CommentLayout} from './CommentLayout';
export type {CommentLayoutProps} from './CommentLayout';
export {CommentThread, useCommentThread} from './CommentThread';
export type {CommentThreadProps, UseCommentThreadReturn} from './CommentThread';
export {Comment} from './Comment';
export type {CommentProps} from './Comment';
export {CommentActions} from './CommentActions';
export type {CommentActionsProps} from './CommentActions';
export {CommentAvatarColumn} from './CommentAvatarColumn';
export type {CommentAvatarColumnProps} from './CommentAvatarColumn';
export {CommentEvent} from './CommentEvent';
export type {CommentEventProps} from './CommentEvent';
export {CommentHistoryVersion} from './CommentHistoryVersion';
export type {CommentHistoryVersionProps} from './CommentHistoryVersion';
export {CommentQuote} from './CommentQuote';
export type {CommentQuoteProps} from './CommentQuote';
export {CommentComposer} from './CommentComposer';
export type {CommentComposerProps} from './CommentComposer';
export {CommentComposerEmojiButton} from './CommentComposerEmojiButton';
export type {CommentComposerEmojiButtonProps} from './CommentComposerEmojiButton';
export {CommentComposerFooter} from './CommentComposerFooter';
export type {CommentComposerFooterProps} from './CommentComposerFooter';
export {useCommentComposer} from './useCommentComposer';
export type {UseCommentComposerReturn} from './useCommentComposer';
export {useCommentHistory} from './useCommentHistory';
export type {UseCommentHistoryReturn} from './useCommentHistory';
export {COMMENT_ICON_KEYS} from './icons';
export {DEFAULT_COMMENT_REACTIONS} from './CommentsTypes';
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
} from './CommentsTypes';
