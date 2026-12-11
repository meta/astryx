// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file CommentsContext.tsx
 * @input Uses React state, React DOM flushSync, AlertDialog, Dialog, Markdown
 *   body, and useAnnounce
 * @output Exports the controller hook that owns the Comments family's
 *   interaction state (selection, the new-comment, reply and
 *   edit drafts, pending actions, failures, focus hand-offs, delete
 *   confirmation, and edit history), the dialogs it opens, and its announcer
 * @position Internal state layer behind CommentsProvider; every part reads it
 */

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react';
import {flushSync} from 'react-dom';
import {AlertDialog} from '../AlertDialog/AlertDialog';
import {useAnnounce} from '../hooks/useAnnounce';
import {
  registerEnglishFallback,
  useComponentTranslator,
} from '../i18n/useComponentTranslator';
import english from '../i18n/generated-english/Comments/CommentsContext.generated';
import {HistoryDialog, type HistoryState} from './CommentParts';
import {
  mergeBehavior,
  type ActionFailure,
  type CommentsBehavior,
  type CommentsContextValue,
  type EditTarget,
  type ReplyTarget,
} from './CommentsScope';
import {
  commentAnchorId,
  replyComposerId,
  shouldRestoreFocusFrom,
  type AnyComment,
} from './utils';
import {
  DEFAULT_COMMENT_REACTIONS,
  type CommentAgentCommand,
  type CommentComposerContext,
  type CommentsProviderProps,
  type CommentVersion,
} from './CommentsTypes';
import {commentHistoryControl} from '../privateAttributes/commentHistory.stylex';
import {
  commentThreadIdOf,
  commentThreadOf,
  commentThreadsIn,
} from '../privateAttributes/commentThread.stylex';
import {visibleCommentAction} from '../privateAttributes/commentAction.stylex';
import {commentMoreMenuTrigger} from '../privateAttributes/commentMoreMenu.stylex';

registerEnglishFallback(english);

function replyComposerContext(target: ReplyTarget): CommentComposerContext {
  return {
    kind: 'reply',
    parentCommentId: target.parentId,
    repliedToCommentId: target.comment.id,
  };
}

function editComposerContext(comment: AnyComment): CommentComposerContext {
  return {kind: 'edit', commentId: comment.id};
}

type FocusTarget = 'reply' | 'actions' | 'history' | 'article' | 'thread';

/** Focus the control that replaces an interaction target after its state commits. */
function focusCommentTarget(
  commentId: string | null,
  target: FocusTarget,
  rootRef: RefObject<HTMLElement | null>,
  fallback: HTMLElement | null = null,
): void {
  if (target === 'thread' || commentId == null) {
    (rootRef.current ?? fallback)?.focus();
    return;
  }
  const article = document.getElementById(commentAnchorId(commentId));
  const next =
    target === 'reply'
      ? (visibleCommentAction(article, 'reply') ??
        commentMoreMenuTrigger(article))
      : target === 'actions'
        ? commentMoreMenuTrigger(article)
        : target === 'history'
          ? commentHistoryControl(article)
          : article;
  (next ?? article ?? rootRef.current)?.focus();
}

/** Keep post-action focus in its originating handler. */
function commitAndFocus(
  update: () => void,
  commentId: string | null,
  target: FocusTarget,
  rootRef: RefObject<HTMLElement | null>,
  fallback?: HTMLElement | null,
): void {
  // eslint-disable-next-line @eslint-react/dom-no-flush-sync -- the focus target must mount before it takes focus
  flushSync(update);
  focusCommentTarget(commentId, target, rootRef, fallback);
}

/**
 * The thread that takes focus once `target` is deleted, read from the page
 * before the deletion: a reply's own thread, else the next thread in the same
 * list, else the previous one. Any arrangement of the parts gets the same
 * hand-off. `fallback` is the focusable region around the thread.
 */
function focusTargetAfterDelete(target: AnyComment): {
  commentId: string | null;
  fallback: HTMLElement | null;
} {
  const surface = commentThreadOf(
    document.getElementById(commentAnchorId(target.id)),
  );
  const fallback =
    surface?.parentElement?.closest<HTMLElement>('[tabindex="-1"]') ?? null;
  const threadId = surface == null ? null : commentThreadIdOf(surface);
  if (surface == null || threadId == null) {
    return {commentId: null, fallback};
  }
  if (threadId !== target.id) {
    return {commentId: threadId, fallback};
  }
  const scope = fallback ?? surface.ownerDocument.body;
  const threads = commentThreadsIn(scope);
  const index = threads.indexOf(surface);
  const neighbor = threads[index + 1] ?? threads[index - 1] ?? null;
  return {
    commentId: neighbor == null ? null : commentThreadIdOf(neighbor),
    fallback,
  };
}

type MaybePromise = void | Promise<void>;

const NO_AGENT_COMMANDS: ReadonlyArray<CommentAgentCommand> = [];

export interface CommentsControllerOptions extends Omit<
  CommentsProviderProps,
  'children'
> {
  /** Takes focus when nothing nearer can, such as after the last deletion. */
  rootRef?: RefObject<HTMLElement | null>;
}

export type SubmitResult = 'posted' | 'failed' | 'skipped';

const NO_ROOT: RefObject<HTMLElement | null> = {current: null};

/** A delete the viewer asked for, with the callback that runs it. */
type DeleteRequest = {
  comment: AnyComment;
  onDelete?: (commentId: string) => MaybePromise;
};

/**
 * The interaction state behind a CommentsProvider. The host owns the data and
 * every mutation; this owns what the viewer is doing with it. The state is
 * one for the scope. Each part reads it with its own behavior props merged
 * over the provider's (`withBehavior`), so a part's prop changes only how that
 * part behaves.
 */
export function useCommentsController({
  rootRef = NO_ROOT,
  ...providerBehavior
}: CommentsControllerOptions) {
  const [uncontrolledSelectedThreadId, setUncontrolledSelectedThreadId] =
    useState<string | null>(null);
  const providerSelectedThreadId =
    providerBehavior.selectedThreadId !== undefined
      ? providerBehavior.selectedThreadId
      : uncontrolledSelectedThreadId;
  // The last selection made by this surface. A different controlled value came
  // from the host and may need to synchronize the browser scroll position.
  const viewerSelectionRef = useRef<string | null>(
    providerSelectedThreadId ?? null,
  );
  const [commentDraft, setCommentDraft] = useState('');
  // The draft as the viewer last typed it, read when a post settles: text
  // typed while the post was in flight stays in the draft.
  const commentDraftRef = useRef('');
  const [commentError, setCommentError] = useState<string>();
  const [replyTarget, setReplyTarget] = useState<ReplyTarget | null>(null);
  const [replyDraft, setReplyDraft] = useState('');
  const [replyError, setReplyError] = useState<string>();
  const [editTarget, setEditTarget] = useState<EditTarget | null>(null);
  const [pendingActionIds, setPendingActionIds] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const [localSubmitPending, setLocalSubmitPending] = useState(false);
  const [pendingComposerActionCount, setPendingComposerActionCount] =
    useState(0);
  const [actionErrors, setActionErrors] = useState<
    Record<string, ActionFailure>
  >({});
  const [deleteRequest, setDeleteRequest] = useState<DeleteRequest | null>(
    null,
  );
  const [deleteError, setDeleteError] = useState<string>();
  const [history, setHistory] = useState<HistoryState | null>(null);
  const replyFocusRequestRef = useRef(0);
  const announce = useAnnounce();
  const t = useComponentTranslator();

  // Synchronize a host-driven selection with the browser's scroll position.
  // Selection/open rendering is derived directly from selectedThreadId; this
  // Effect performs only the idempotent external DOM operation.
  useEffect(() => {
    if (viewerSelectionRef.current === providerSelectedThreadId) {
      return;
    }
    viewerSelectionRef.current = providerSelectedThreadId;
    if (providerSelectedThreadId != null) {
      document
        .getElementById(commentAnchorId(providerSelectedThreadId))
        ?.scrollIntoView?.({block: 'nearest'});
    }
  }, [providerSelectedThreadId]);

  const composerActionPendingChange = useCallback((isPending: boolean) => {
    setPendingComposerActionCount(count =>
      Math.max(0, count + (isPending ? 1 : -1)),
    );
  }, []);

  const clearActionError = (commentId: string) =>
    setActionErrors(previous => {
      if (!(commentId in previous)) {
        return previous;
      }
      const {[commentId]: _cleared, ...next} = previous;
      return next;
    });

  const runCommentAction = async (
    commentId: string,
    action: () => MaybePromise,
    failureMessage: string,
    retry?: () => void,
    /** True when another owner announces this failure, so the row's banner
     *  stays silent from its first render. */
    isAnnounced?: boolean,
  ): Promise<boolean> => {
    setPendingActionIds(previous => new Set(previous).add(commentId));
    clearActionError(commentId);
    try {
      await action();
      return true;
    } catch {
      setActionErrors(previous => ({
        ...previous,
        [commentId]: {
          message: failureMessage,
          retry:
            retry ??
            (() => void runCommentAction(commentId, action, failureMessage)),
          isAnnounced,
        },
      }));
      return false;
    } finally {
      setPendingActionIds(previous => {
        const next = new Set(previous);
        next.delete(commentId);
        return next;
      });
    }
  };

  const confirmDelete = async () => {
    const onDelete = deleteRequest?.onDelete;
    if (deleteRequest == null || onDelete == null) {
      return;
    }
    const target = deleteRequest.comment;
    const neighbor = focusTargetAfterDelete(target);
    setDeleteError(undefined);
    const succeeded = await runCommentAction(
      target.id,
      async () => onDelete(target.id),
      t('@astryx.comments.deleteFailed'),
      // Retrying a delete asks for confirmation again.
      () => setDeleteRequest(deleteRequest),
      // The dialog announces a failed delete, so the stored
      // failure the row shows is marked before it first renders.
      true,
    );
    if (succeeded) {
      commitAndFocus(
        () => setDeleteRequest(null),
        neighbor.commentId,
        neighbor.commentId == null ? 'thread' : 'article',
        rootRef,
        neighbor.fallback,
      );
    } else {
      // Announced from the failure itself, once, as the dialog's text changes.
      const message = t('@astryx.comments.deleteFailedRetry');
      setDeleteError(message);
      announce(message, 'assertive');
    }
  };

  const closeHistory = () => {
    const commentId = history?.comment.id;
    if (commentId != null) {
      commitAndFocus(() => setHistory(null), commentId, 'history', rootRef);
    } else {
      setHistory(null);
    }
  };

  /** The scope as a part with `behavior` reads it. */
  const valueFor = (behavior: CommentsBehavior): CommentsContextValue => {
    const {
      currentUser,
      mode = 'interactive',
      composerPlaceholder,
      highlightColor = 'yellow',
      reactionOptions = DEFAULT_COMMENT_REACTIONS,
      agentCommands = NO_AGENT_COMMANDS,
      composerTriggers,
      markdownPlugins,
      markdownInlinePlugins,
      getReplyMention,
      isSubmitting = false,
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
      selectedThreadId: selectedThreadIdProp,
      onSelectedThreadChange,
    } = behavior;
    const isSelectionControlled = selectedThreadIdProp !== undefined;
    const selectedThreadId = isSelectionControlled
      ? selectedThreadIdProp
      : uncontrolledSelectedThreadId;
    // A part that controls its own selection is a separate source of truth;
    // only the provider's selection syncs the scroll position.
    const sharesProviderSelection =
      selectedThreadIdProp === providerBehavior.selectedThreadId;

    const reportDraftChange = (
      value: string,
      context: CommentComposerContext,
    ) => {
      onComposerDraftChange?.(value, context);
    };
    const clearReplyDraft = (target: ReplyTarget | null = replyTarget) => {
      if (target != null) {
        reportDraftChange('', replyComposerContext(target));
      }
      setReplyTarget(null);
      setReplyDraft('');
      setReplyError(undefined);
    };
    const clearEditDraft = (target: EditTarget | null = editTarget) => {
      if (target != null) {
        reportDraftChange('', editComposerContext(target.comment));
      }
      setEditTarget(null);
    };

    const setSelectedThreadId = (threadId: string | null) => {
      if (sharesProviderSelection) {
        viewerSelectionRef.current = threadId;
      }
      if (!isSelectionControlled) {
        setUncontrolledSelectedThreadId(threadId);
      }
      if (threadId !== selectedThreadId) {
        onSelectedThreadChange?.(threadId);
      }
    };

    /** Posts a comment, or a reply when `parentId` names its thread. */
    const submit = async (
      content: string,
      parentId?: string,
    ): Promise<SubmitResult> => {
      if (onSubmit == null || content.trim() === '') {
        return 'skipped';
      }
      const submitted = content.trim();
      const submittedReplyTarget = parentId != null ? replyTarget : null;
      setLocalSubmitPending(true);
      if (parentId != null) {
        setReplyError(undefined);
      }
      try {
        await onSubmit(submitted, parentId);
        if (parentId != null) {
          const restoreFocus = shouldRestoreFocusFrom(
            document.getElementById(replyComposerId(parentId)),
          );
          if (restoreFocus) {
            commitAndFocus(
              () => clearReplyDraft(submittedReplyTarget),
              parentId,
              'reply',
              rootRef,
            );
          } else {
            clearReplyDraft(submittedReplyTarget);
          }
        }
        return 'posted';
      } catch {
        if (parentId != null) {
          setReplyDraft(submitted);
          if (submittedReplyTarget != null) {
            reportDraftChange(
              submitted,
              replyComposerContext(submittedReplyTarget),
            );
          }
          setReplyError(t('@astryx.comments.replyFailed'));
        }
        return 'failed';
      } finally {
        setLocalSubmitPending(false);
      }
    };

    const saveEdit = async (comment: AnyComment, content: string) => {
      if (onSaveEdit == null || content.trim() === '') {
        return;
      }
      const saved = content.trim();
      const succeeded = await runCommentAction(
        comment.id,
        async () => onSaveEdit(comment.id, saved),
        t('@astryx.comments.editFailed'),
        () => void saveEdit(comment, saved),
      );
      if (succeeded) {
        const restoreFocus = shouldRestoreFocusFrom(
          document.getElementById(commentAnchorId(comment.id)),
        );
        if (restoreFocus) {
          commitAndFocus(
            () => clearEditDraft({comment, value: saved}),
            comment.id,
            'actions',
            rootRef,
          );
        } else {
          clearEditDraft({comment, value: saved});
        }
      } else {
        setEditTarget({comment, value: saved});
        reportDraftChange(saved, editComposerContext(comment));
      }
    };

    const openHistory = async (comment: AnyComment) => {
      if (loadVersions == null) {
        return;
      }
      const failed = () =>
        setHistory(current =>
          current?.comment.id === comment.id
            ? {
                ...current,
                isLoading: false,
                error: t('@astryx.comments.historyLoadFailed'),
              }
            : current,
        );
      let loaded:
        ReadonlyArray<CommentVersion> | Promise<ReadonlyArray<CommentVersion>>;
      try {
        loaded = loadVersions(comment.id);
      } catch {
        setHistory({comment, versions: [], isLoading: true});
        failed();
        return;
      }
      // A host that already holds the versions returns them at once, so the
      // dialog opens with them and shows no loading state.
      if (!('then' in loaded)) {
        setHistory({comment, versions: loaded, isLoading: false});
        return;
      }
      setHistory({comment, versions: [], isLoading: true});
      try {
        const versions = await loaded;
        setHistory(current =>
          current?.comment.id === comment.id
            ? {...current, versions, isLoading: false}
            : current,
        );
      } catch {
        failed();
      }
    };

    const submitComment = async (
      content: string,
      context: CommentComposerContext,
    ) => {
      const submitted = content.trim();
      setCommentError(undefined);
      const result = await submit(content);
      if (result === 'posted') {
        if (commentDraftRef.current.trim() === submitted) {
          commentDraftRef.current = '';
          setCommentDraft('');
          reportDraftChange('', context);
        }
      } else if (result === 'failed') {
        commentDraftRef.current = submitted;
        setCommentDraft(submitted);
        reportDraftChange(submitted, context);
        setCommentError(t('@astryx.comments.postFailed'));
      }
    };

    const selectThread = (threadId: string | null) => {
      setSelectedThreadId(threadId);
      if (replyTarget != null && replyTarget.parentId !== threadId) {
        clearReplyDraft();
      }
    };

    return {
      currentUser,
      mode,
      composerPlaceholder,
      reactionOptions,
      highlightColor,
      agentCommands,
      composerTriggers,
      markdownPlugins,
      markdownInlinePlugins,
      onUploadImages,
      can: {
        submit: onSubmit != null,
        saveEdit: onSaveEdit != null,
        delete: onDelete != null,
        react: onReact != null,
        retry: onRetryComment != null,
        loadVersions: loadVersions != null,
        resolve: onResolveThread != null,
        reopen: onReopenThread != null,
      },
      selectedThreadId,
      commentDraft,
      commentError,
      replyTarget,
      replyDraft,
      replyError,
      editTarget,
      history,
      pendingActionIds,
      actionErrors,
      isSubmitting: isSubmitting || localSubmitPending,
      isComposerActionPending: pendingComposerActionCount > 0,
      selectThread,
      changeCommentDraft: (value, context) => {
        commentDraftRef.current = value;
        setCommentDraft(value);
        setCommentError(undefined);
        reportDraftChange(value, context);
      },
      submitComment: (value, context) => void submitComment(value, context),
      startReply: (parentId, target, options) => {
        setSelectedThreadId(parentId);
        if (editTarget != null) {
          clearEditDraft();
        }
        const isNewTarget =
          replyTarget?.parentId !== parentId ||
          replyTarget.comment.id !== target.id;
        const seededMention =
          parentId === target.id || target.author.kind === 'agent'
            ? ''
            : (getReplyMention?.(target.author) ?? '');
        const nextTarget: ReplyTarget = {
          parentId,
          comment: target,
          focusRequestId:
            options?.focus === true
              ? ++replyFocusRequestRef.current
              : undefined,
          seed: isNewTarget ? seededMention : replyTarget?.seed,
        };
        if (isNewTarget) {
          if (replyTarget != null) {
            clearReplyDraft();
          }
          setReplyDraft(seededMention);
          if (seededMention !== '') {
            reportDraftChange(seededMention, replyComposerContext(nextTarget));
          }
        }
        setReplyError(undefined);
        setReplyTarget(nextTarget);
      },
      changeReplyDraft: value => {
        setReplyDraft(value);
        setReplyError(undefined);
        if (replyTarget != null) {
          reportDraftChange(value, replyComposerContext(replyTarget));
        }
      },
      submitReply: (parentId, value) => void submit(value, parentId),
      cancelReply: restoreFocus => {
        const parentId = replyTarget?.parentId;
        if (restoreFocus === true && parentId != null) {
          commitAndFocus(clearReplyDraft, parentId, 'reply', rootRef);
        } else {
          clearReplyDraft();
        }
      },
      startEdit: comment => {
        if (replyTarget != null) {
          clearReplyDraft();
        }
        if (editTarget != null && editTarget.comment.id !== comment.id) {
          clearEditDraft();
        }
        clearActionError(comment.id);
        setEditTarget({comment, value: comment.body});
        if (editTarget?.comment.id !== comment.id) {
          reportDraftChange(comment.body, editComposerContext(comment));
        }
      },
      changeEdit: (comment, value) => {
        setEditTarget({comment, value});
        clearActionError(comment.id);
        reportDraftChange(value, editComposerContext(comment));
      },
      saveEdit: (comment, value) => void saveEdit(comment, value),
      cancelEdit: restoreFocus => {
        const editedId = editTarget?.comment.id;
        if (restoreFocus === true && editedId != null) {
          commitAndFocus(clearEditDraft, editedId, 'actions', rootRef);
        } else {
          clearEditDraft();
        }
      },
      react: (comment, key, option) => {
        if (onReact == null) {
          return;
        }
        void runCommentAction(
          comment.id,
          async () => onReact(comment.id, key, option),
          t('@astryx.comments.reactionFailed'),
        );
      },
      resolve: comment => {
        if (onResolveThread == null) {
          return;
        }
        void runCommentAction(
          comment.id,
          async () => onResolveThread(comment.id),
          t('@astryx.comments.resolveFailed'),
        );
      },
      reopen: comment => {
        if (onReopenThread == null) {
          return;
        }
        void runCommentAction(
          comment.id,
          async () => onReopenThread(comment.id),
          t('@astryx.comments.reopenFailed'),
        );
      },
      retry: comment => {
        if (onRetryComment == null) {
          return;
        }
        void runCommentAction(
          comment.id,
          async () => onRetryComment(comment.id),
          t('@astryx.comments.retryFailed'),
        );
      },
      requestDelete: comment => setDeleteRequest({comment, onDelete}),
      withBehavior: overrides => valueFor(mergeBehavior(behavior, overrides)),
      openHistory: comment => void openHistory(comment),
      closeHistory,
      composerActionPendingChange,
    };
  };

  const dialogs: ReactNode = (
    <>
      {deleteRequest != null && (
        <AlertDialog
          isOpen
          onOpenChange={open => {
            if (!open && !pendingActionIds.has(deleteRequest.comment.id)) {
              const commentId = deleteRequest.comment.id;
              // The dialog unmounts rather than closing, so commit that state
              // and restore focus from this originating handler.
              commitAndFocus(
                () => {
                  setDeleteRequest(null);
                  setDeleteError(undefined);
                },
                commentId,
                'actions',
                rootRef,
              );
            }
          }}
          title={t('@astryx.comments.deleteTitle')}
          description={
            deleteError ??
            t('@astryx.comments.deleteDescription', {
              name: deleteRequest.comment.author.name,
            })
          }
          actionLabel={t('@astryx.comments.delete')}
          isActionLoading={pendingActionIds.has(deleteRequest.comment.id)}
          onAction={() => void confirmDelete()}
        />
      )}
      <HistoryDialog history={history} onClose={closeHistory} />
    </>
  );

  return {value: valueFor(providerBehavior), dialogs, announce};
}
