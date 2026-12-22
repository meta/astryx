// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file Comment.tsx
 * @input Uses React, StyleX, Astryx Badge/Link/Text/Timestamp, the Comments
 *   family's scope, thread context, actions, parts, and composer
 * @output Exports Comment and CommentProps
 * @position One comment: its author, avatar, time, edited, unread and
 *   resolved state, quoted passage, body, reactions and actions. Stands on
 *   its own, or renders inside a CommentThread, which shows and hides its
 *   replies and draws the reply rail.
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/lab/src/Comments/index.ts (exports)
 * - /packages/lab/src/Comments/Comment.doc.mjs
 */

import {
  useCallback,
  useId,
  useRef,
  useState,
  type ReactNode,
  type Ref,
} from 'react';
import * as stylex from '@stylexjs/stylex';
import type {BaseProps} from '@astryxdesign/core';
import {Badge} from '@astryxdesign/core/Badge';
import {ChatMessageMetadata} from '@astryxdesign/core/Chat';
import type {DropdownMenuOption} from '@astryxdesign/core/DropdownMenu';
import {useContainerReveal} from '@astryxdesign/core/hooks';
import {useFocusAcrossSwap} from '@astryxdesign/core/internal/touch';
import {HStack, StackItem, VStack} from '@astryxdesign/core/Layout';
import {Link} from '@astryxdesign/core/Link';
import {Text} from '@astryxdesign/core/Text';
import {Timestamp} from '@astryxdesign/core/Timestamp';
import {useTranslator} from '@astryxdesign/core/i18n';
import {mergeProps, themeProps} from '@astryxdesign/core/utils';
import {spacingVars} from '@astryxdesign/core/theme/tokens.stylex';
import {
  CommentActions,
  ReactionSummary,
  commentMoreMenuTrigger,
  visibleCommentAction,
  type ResolveAction,
} from './CommentActions';
import {CommentComposerBase} from './CommentComposer';
import {CommentMarkdown} from './CommentMarkdown';
import {CommentPartContext} from './CommentPartContext';
import {
  AuthorName,
  AvatarSpacer,
  ClampedBody,
  CollapsedThreadRail,
  CommentAvatarFrame,
  CommentProgressStatus,
  ErrorBanner,
  MetadataActionLink,
  MetadataSeparator,
  partStyles,
  RESOLVED_TEXT_STYLE,
  ResolvedLabel,
  ThreadRailSegment,
} from './CommentParts';
import {CommentsDialogsOutlet, CommentsScopeBoundary} from './CommentsProvider';
import {useCommentsContext} from './CommentsScope';
import {useOptionalCommentThreadContext} from './CommentThreadContext';
import {CommentIcon} from './icons';
import {commentAnchorId, hasContent, type AnyComment} from './utils';
import type {
  CommentComposerContext,
  CommentData,
  CommentThreadData,
  CommentsBehaviorProps,
} from './types';
import {CommentQuote} from './CommentQuote';

/** One avatar tall (StyleX resolves only same-file constants). */
const HEADER_HEIGHT = `calc(${spacingVars['--spacing-6']} + ${spacingVars['--spacing-1']})`;

const styles = stylex.create({
  // The author line, the header actions and the content share one wrapping
  // row: the actions end the author line, and the content starts under it.
  content: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: spacingVars['--spacing-1'],
    rowGap: spacingVars['--spacing-1'],
    width: '100%',
  },
  fullLine: {
    flexBasis: '100%',
    minWidth: 0,
  },
  // The author line is one avatar tall. Its bottom margin cancels the gap the
  // line break below it adds.
  metadata: {
    flexGrow: 0,
    flexShrink: 1,
    flexBasis: 'auto',
    minWidth: 0,
    height: HEADER_HEIGHT,
    marginBlockEnd: `calc(-1 * ${spacingVars['--spacing-1']})`,
  },
  // Leaves the more menu its button however long the name.
  metadataBesideActions: {
    maxWidth: `calc(100% - ${spacingVars['--spacing-6']} - ${spacingVars['--spacing-1']})`,
  },
  // The name gives way when the header is short, so the time, an agent's
  // badge and the actions keep their room.
  authorName: {
    flexShrink: 1,
    minWidth: 0,
  },
  agentBadge: {
    flexShrink: 0,
  },
  // Row controls carry one spacing step of inline padding. Pulling the row
  // back by that step puts their glyphs on the body text line, so only their
  // hover and pressed fills cross it.
  controlRowBleed: {
    marginInlineStart: `calc(-1 * ${spacingVars['--spacing-2']})`,
  },
});

export interface CommentProps
  extends
    CommentsBehaviorProps,
    Omit<
      BaseProps<HTMLElement>,
      keyof CommentsBehaviorProps | 'onChange' | 'onSubmit'
    > {
  /** Ref forwarded to the comment's `article` element. */
  ref?: Ref<HTMLElement>;
  /** The comment: a thread's first comment or one of its replies. */
  comment: CommentData | CommentThreadData;
  /**
   * The comment's content under its author line, in place of the default
   * actions, quoted passage and Markdown body. Start with `CommentActions` to
   * keep the actions, add `CommentQuote` for a passage, then a body you draw
   * yourself.
   */
  children?: ReactNode;
}

// The resolve control's focus swap includes the comment's more menu, whose
// focus target is its trigger button.
function resolveFocusTarget(node: HTMLElement): HTMLElement | null {
  return node.matches('[data-comment-more-menu]')
    ? node.querySelector<HTMLElement>('button')
    : node;
}

function CommentView({
  comment,
  children,
  articleRef: articleRefProp,
  rootProps,
}: {
  comment: AnyComment;
  children?: ReactNode;
  articleRef?: Ref<HTMLElement>;
  rootProps: Omit<BaseProps<HTMLElement>, 'onChange' | 'onSubmit'>;
}) {
  const t = useTranslator();
  const scope = useCommentsContext();
  const threadScope = useOptionalCommentThreadContext();
  const timeId = useId();
  const {
    actionErrors,
    agentCommands,
    can,
    composerTriggers,
    currentUser,
    editTarget,
    highlightColor,
    isComposerActionPending,
    isSubmitting,
    markdownInlinePlugins,
    markdownPlugins,
    mode,
    onUploadImages,
    pendingActionIds,
  } = scope;
  const [isMetadataMenuOpen, setIsMetadataMenuOpen] = useState(false);
  const {getContainerProps, getContentRevealProps} = useContainerReveal();
  const articleRef = useRef<HTMLElement | null>(null);
  const setArticleRef = useCallback(
    (element: HTMLElement | null) => {
      articleRef.current = element;
      if (typeof articleRefProp === 'function') {
        articleRefProp(element);
      } else if (articleRefProp != null) {
        articleRefProp.current = element;
      }
    },
    [articleRefProp],
  );
  const thread = threadScope?.thread ?? null;
  const isRoot = thread != null && thread.id === comment.id;
  const replies = thread?.replies ?? [];
  const replyIndex = isRoot
    ? -1
    : replies.findIndex(reply => reply.id === comment.id);
  const isReply = thread != null && replyIndex !== -1;
  const areRepliesVisible = threadScope?.areRepliesVisible === true;
  const status = comment.status ?? 'sent';
  const isReady = status === 'sent';
  const isInProgress = comment.progress != null;
  const isOwn = currentUser?.id === comment.author.id;
  const canMutate = mode !== 'read-only' && isReady && !isInProgress;
  const canReply =
    thread != null && canMutate && can.submit && (comment.canReply ?? true);
  const canReact = canMutate && can.react && (comment.canReact ?? true);
  const canEdit =
    canMutate &&
    can.saveEdit &&
    mode === 'interactive' &&
    (comment.canEdit ?? isOwn);
  const canDelete =
    status !== 'sending' &&
    !isInProgress &&
    can.delete &&
    mode === 'interactive' &&
    (comment.canDelete ?? isOwn);
  const isBusy = pendingActionIds.has(comment.id);
  const rowActionsBusy = isBusy || isSubmitting || isComposerActionPending;
  const isResolved = isRoot && threadScope?.isResolved === true;
  const isMuted = threadScope?.isResolved === true;
  // The host's update replaces Mark as resolved with Reopen, and back. The
  // replacement takes focus if the pressed control had it. A replacement can
  // render into a more menu already in the header, and the emptied menu can
  // leave after the replacing button attached. In both cases no node
  // attaches, so the header's control that holds the action takes focus.
  const getResolveFallback = useCallback(() => {
    const header =
      articleRef.current?.querySelector<HTMLElement>(
        '[data-comment-actions="header"]',
      ) ?? null;
    return (
      visibleCommentAction(header, 'resolve') ??
      visibleCommentAction(header, 'reopen') ??
      commentMoreMenuTrigger(header)
    );
  }, []);
  const resolveControlRef = useFocusAcrossSwap<HTMLElement>(undefined, {
    getFocusTarget: resolveFocusTarget,
    getFallbackTarget: getResolveFallback,
  });
  const threadData = isRoot ? (comment as CommentThreadData) : null;
  const resolveAction: ResolveAction | undefined =
    threadData == null || threadData.canResolve === false || !canMutate
      ? undefined
      : isResolved
        ? can.reopen
          ? {
              kind: 'reopen',
              onClick: () => scope.reopen(comment),
              controlRef: resolveControlRef,
            }
          : undefined
        : can.resolve
          ? {
              kind: 'resolve',
              onClick: () => scope.resolve(comment),
              controlRef: resolveControlRef,
            }
          : undefined;
  const hasHistory = comment.isEdited === true && can.loadVersions;
  const actionFailure = actionErrors[comment.id];
  const actionError = actionFailure?.message;
  const editorIsOpen = editTarget?.comment.id === comment.id;
  const anchorId = commentAnchorId(comment.id);
  const authorNameId = `${anchorId}-author`;
  const isBodyExpanded = thread == null || threadScope?.isOpen === true;

  const menuItems: DropdownMenuOption[] = [];
  if (canEdit) {
    menuItems.push({
      id: 'edit',
      label: t('@astryx.comments.edit'),
      icon: <CommentIcon name="edit" />,
      onClick: () => scope.startEdit(comment),
    });
  }
  if (canDelete) {
    menuItems.push({
      id: 'delete',
      label: t('@astryx.comments.delete'),
      icon: <CommentIcon name="delete" />,
      onClick: () => scope.requestDelete(comment),
    });
  }

  const metadataStatus = status === 'sending' ? 'sending' : undefined;
  const hasReactions = (comment.reactions?.length ?? 0) > 0;
  const hasActions = !editorIsOpen && (isReady || menuItems.length > 0);
  const hasControlRow = metadataStatus != null || hasReactions;

  const uploaderFor = (context: CommentComposerContext) =>
    onUploadImages == null
      ? undefined
      : (files: readonly File[]) => onUploadImages(files, context);

  // A failed comment's Banner keeps a retry failure as its description, so one
  // Banner carries the whole story.
  const footer =
    status === 'error' ? (
      <ErrorBanner
        content={{
          title: comment.errorMessage ?? t('@astryx.comments.sendFailed'),
          description: actionError,
          actionLabel: can.retry ? t('@astryx.comments.retry') : undefined,
          onAction: can.retry ? () => scope.retry(comment) : undefined,
          isActionDisabled: rowActionsBusy,
          isRetrying: isBusy,
          isAnnounced: actionFailure?.isAnnounced,
        }}
        // The Banner unmounts once the retry starts; keep focus on the comment.
        onBeforeAction={() => articleRef.current?.focus()}
        data-comment-delivery-error="banner"
      />
    ) : hasControlRow || (actionFailure != null && !editorIsOpen) ? (
      <VStack gap={1} align="start" width="100%">
        {hasControlRow && (
          <HStack
            gap={1}
            align="center"
            xstyle={isReady ? styles.controlRowBleed : undefined}>
            {metadataStatus != null && (
              <ChatMessageMetadata status={metadataStatus} />
            )}
            {hasReactions && (
              <ReactionSummary
                comment={comment}
                canReact={canReact}
                isBusy={rowActionsBusy}
                onReact={scope.react}
              />
            )}
          </HStack>
        )}
        {actionFailure != null && !editorIsOpen && (
          <ErrorBanner
            content={{
              title: actionFailure.message,
              actionLabel:
                actionFailure.retry != null
                  ? t('@astryx.comments.retry')
                  : undefined,
              onAction: actionFailure.retry,
              isAnnounced: actionFailure.isAnnounced,
            }}
            onBeforeAction={() => articleRef.current?.focus()}
            data-comment-action-error="banner"
          />
        )}
      </VStack>
    ) : null;

  const defaultContent = (
    <>
      <CommentActions />
      {threadData?.anchor != null && (
        <StackItem xstyle={styles.fullLine}>
          <CommentQuote anchor={threadData.anchor} />
        </StackItem>
      )}
      <StackItem xstyle={styles.fullLine}>
        <ClampedBody isExpanded={isBodyExpanded} isMuted={isMuted}>
          {comment.progress != null ? (
            <CommentProgressStatus progress={comment.progress} />
          ) : (
            <CommentMarkdown
              body={comment.body}
              agentCommands={agentCommands}
              plugins={markdownPlugins}
              inlinePlugins={markdownInlinePlugins}
            />
          )}
        </ClampedBody>
      </StackItem>
    </>
  );

  const visibleReplyCount = areRepliesVisible ? replies.length : 0;
  const isLastVisibleReply = isReply && replyIndex === replies.length - 1;
  const {xstyle, className, style, ...restRootProps} = rootProps;

  const article = (
    <VStack
      as="article"
      ref={setArticleRef}
      id={anchorId}
      tabIndex={-1}
      aria-labelledby={`${authorNameId} ${timeId}`}
      width="100%"
      data-comment-id={comment.id}
      data-comment-depth={isReply ? '1' : '0'}
      data-author-kind={comment.author.kind ?? 'person'}
      data-comment-resolved={isResolved ? 'true' : undefined}
      {...restRootProps}
      {...mergeProps(
        themeProps('comment'),
        stylex.props(
          isRoot && visibleReplyCount > 0 && partStyles.railRow,
          xstyle,
        ),
        className,
        style,
      )}
      {...(thread == null ? getContainerProps() : {})}>
      {isRoot && visibleReplyCount > 0 && (
        <ThreadRailSegment
          from="avatar"
          to={threadScope?.showReplyDisclosure === true ? 'row' : 'avatar'}
        />
      )}
      <span id={timeId} hidden>
        <Timestamp value={comment.createdAt} format="date_time" />
      </span>
      <HStack gap={2} align="start" width="100%">
        <CommentAvatarFrame user={comment.author} />
        <StackItem size="fill">
          <CommentPartContext
            value={{
              comment,
              hasActions,
              canReact,
              canReply,
              canCopyLink: isReady && !isInProgress,
              resolveAction,
              isBusy: rowActionsBusy,
              menuItems,
              onReply: () =>
                scope.startReply(thread?.id ?? comment.id, comment, {
                  focus: true,
                }),
              onMenuOpenChange: setIsMetadataMenuOpen,
              revealProps: getContentRevealProps({
                isLayoutPreserved: true,
                forceVisibility: isMetadataMenuOpen ? 'shown' : undefined,
              }),
              isUnread: comment.isUnread === true,
            }}>
            <div {...stylex.props(styles.content)}>
              <HStack
                gap={1}
                align="center"
                xstyle={[
                  styles.metadata,
                  hasActions && styles.metadataBesideActions,
                ]}
                style={isMuted ? RESOLVED_TEXT_STYLE : undefined}>
                <AuthorName
                  author={comment.author}
                  id={authorNameId}
                  xstyle={styles.authorName}
                />
                {comment.author.kind === 'agent' && (
                  <HStack align="center" xstyle={styles.agentBadge}>
                    <Badge
                      variant="neutral"
                      label={t('@astryx.comments.agentBadge')}
                    />
                  </HStack>
                )}
                <MetadataSeparator />
                <Timestamp
                  value={comment.createdAt}
                  format="relative_short"
                  type="body"
                  color="secondary"
                  isLive
                />
                {comment.isEdited === true && (
                  <>
                    <MetadataSeparator />
                    {hasHistory ? (
                      <MetadataActionLink
                        label={t('@astryx.comments.edited')}
                        accessibleLabel={t('@astryx.comments.viewHistory')}
                        actionRole="history"
                        textType="body"
                        onClick={() => scope.openHistory(comment)}
                      />
                    ) : (
                      <Text
                        type="body"
                        color="secondary"
                        xstyle={partStyles.noWrap}>
                        {t('@astryx.comments.edited')}
                      </Text>
                    )}
                  </>
                )}
                {isResolved && (
                  <>
                    <MetadataSeparator />
                    <ResolvedLabel resolvedBy={threadData?.resolvedBy} />
                  </>
                )}
              </HStack>
              {editorIsOpen && editTarget != null ? (
                <>
                  <CommentActions />
                  <StackItem xstyle={styles.fullLine}>
                    <CommentComposerBase
                      context={{kind: 'edit', commentId: comment.id}}
                      value={editTarget.value}
                      onChange={value => scope.changeEdit(comment, value)}
                      onSubmit={value => scope.saveEdit(comment, value)}
                      placeholder={t('@astryx.comments.editPlaceholder')}
                      contextLabel={t('@astryx.comments.editingContext')}
                      onCancel={() => scope.cancelEdit(true)}
                      focusKey={`edit-${comment.id}`}
                      isSubmitting={isBusy}
                      error={actionError}
                      onRetryError={actionFailure?.retry}
                      highlightColor={highlightColor}
                      triggers={composerTriggers ?? []}
                      agentCommands={agentCommands}
                      onActionPendingChange={scope.composerActionPendingChange}
                      onUploadImages={uploaderFor({
                        kind: 'edit',
                        commentId: comment.id,
                      })}
                    />
                  </StackItem>
                </>
              ) : hasContent(children) ? (
                children
              ) : (
                defaultContent
              )}
              {footer != null && (
                <StackItem xstyle={styles.fullLine}>{footer}</StackItem>
              )}
            </div>
          </CommentPartContext>
        </StackItem>
      </HStack>
    </VStack>
  );

  if (isReply) {
    if (!areRepliesVisible) {
      return null;
    }
    return (
      <VStack
        gap={2}
        width="100%"
        xstyle={isLastVisibleReply ? undefined : partStyles.railRow}>
        {!isLastVisibleReply && <ThreadRailSegment from="avatar" to="avatar" />}
        {article}
      </VStack>
    );
  }

  if (!isRoot || threadScope == null) {
    return article;
  }

  return (
    <>
      {replies.length > 0 && !areRepliesVisible && <CollapsedThreadRail />}
      {article}
      {threadScope.showReplyDisclosure ? (
        <HStack
          gap={2}
          align="center"
          width="100%"
          xstyle={visibleReplyCount > 0 ? partStyles.railRow : undefined}>
          {visibleReplyCount > 0 && (
            <ThreadRailSegment from="row" to="avatar" />
          )}
          <AvatarSpacer />
          <Link
            type="body"
            color="secondary"
            xstyle={partStyles.noWrap}
            aria-expanded={areRepliesVisible}
            aria-controls={
              areRepliesVisible
                ? replies.map(reply => commentAnchorId(reply.id)).join(' ')
                : undefined
            }
            aria-disabled={threadScope.isReplyDisclosureBusy || undefined}
            data-reply-disclosure="true"
            onClick={threadScope.toggleReplies}>
            {areRepliesVisible
              ? t('@astryx.comments.hideReplies')
              : t('@astryx.comments.viewReplies', {count: replies.length})}
          </Link>
        </HStack>
      ) : replies.length > 0 && visibleReplyCount === 0 ? (
        <VStack aria-hidden="true">{null}</VStack>
      ) : null}
    </>
  );
}

/**
 * One comment: its author, avatar, time, edited, unread and resolved state,
 * quoted passage, body, reactions and actions, as an `article` named by its
 * author and creation time. On its own it offers only the actions whose
 * callbacks it receives; inside a `CommentThread` or `CommentList` it takes
 * them from there.
 *
 * @example
 * ```
 * <Comment comment={comment} currentUser={viewer} onReact={toggleReaction} />
 * ```
 */
export function Comment({
  comment,
  children,
  ref,
  currentUser,
  mode,
  composerPlaceholder,
  highlightColor,
  reactionOptions,
  agentCommands,
  composerTriggers,
  markdownPlugins,
  markdownInlinePlugins,
  getReplyMention,
  isSubmitting,
  onComposerDraftChange,
  onSubmit,
  onSaveEdit,
  onDelete,
  onReact,
  onRetryComment,
  onResolveThread,
  onReopenThread,
  loadVersions,
  onUploadImages,
  ...rootProps
}: CommentProps) {
  return (
    <CommentsScopeBoundary
      behavior={{
        currentUser,
        mode,
        composerPlaceholder,
        highlightColor,
        reactionOptions,
        agentCommands,
        composerTriggers,
        markdownPlugins,
        markdownInlinePlugins,
        getReplyMention,
        isSubmitting,
        onComposerDraftChange,
        onSubmit,
        onSaveEdit,
        onDelete,
        onReact,
        onRetryComment,
        onResolveThread,
        onReopenThread,
        loadVersions,
        onUploadImages,
      }}>
      <CommentView comment={comment} articleRef={ref} rootProps={rootProps}>
        {children}
      </CommentView>
      <CommentsDialogsOutlet />
    </CommentsScopeBoundary>
  );
}

Comment.displayName = 'Comment';
