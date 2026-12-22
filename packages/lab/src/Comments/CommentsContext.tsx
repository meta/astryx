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
  useSyncExternalStore,
  type ReactNode,
  type RefObject,
} from 'react';
import {flushSync} from 'react-dom';
import {AlertDialog} from '@astryxdesign/core/AlertDialog';
import {useAnnounce} from '@astryxdesign/core/hooks';
import {useTranslator} from '@astryxdesign/core/i18n';
import {commentMoreMenuTrigger, visibleCommentAction} from './CommentActions';
import type {HistoryState} from './CommentHistoryDialog';
import {createModuleLoader} from '@astryxdesign/core/internal/module-loader';
import type {
  ActionFailure,
  CommentsContextValue,
  EditTarget,
  ReplyTarget,
} from './CommentsScope';
import {
  commentAnchorId,
  replyComposerId,
  shouldRestoreFocusFrom,
  threadSurfaceOf,
  type AnyComment,
} from './utils';
import {
  DEFAULT_COMMENT_REACTIONS,
  type CommentAgentCommand,
  type CommentComposerContext,
  type CommentHighlightColor,
  type CommentMode,
  type CommentReactionOption,
  type CommentsProviderProps,
  type CommentVersion,
} from './types';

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
          ? article?.querySelector<HTMLElement>(
              '[data-metadata-action="history"]',
            )
          : article;
  (next ?? article ?? rootRef.current)?.focus();
}

/** Keep post-action focus in its originating handler (runtime INV2). */
function commitAndFocus(
  update: () => void,
  commentId: string | null,
  target: FocusTarget,
  rootRef: RefObject<HTMLElement | null>,
  fallback?: HTMLElement | null,
): void {
  flushSync(update);
  focusCommentTarget(commentId, target, rootRef, fallback);
}

/**
 * The thread that takes focus once `target` is deleted, read from the page
 * before the deletion: a reply's own thread, else the next thread in the same
 * list, else the previous one. Any arrangement of the parts gets the same
 * hand-off. `fallback` is the focusable region around the thread.
 */
function focusTargetAfterDelete(
  target: AnyComment,
  threadRoots: ReadonlySet<HTMLElement>,
): {
  commentId: string | null;
  fallback: HTMLElement | null;
} {
  const surface = threadSurfaceOf(
    document.getElementById(commentAnchorId(target.id)),
  );
  // The thread's own root leaves with the thread; the list region around it
  // stays, so the neighbor search and the fallback start there.
  const threadRoot =
    surface?.parentElement?.closest<HTMLElement>('[tabindex="-1"]') ?? null;
  const listRegion =
    threadRoot?.parentElement?.closest<HTMLElement>('[tabindex="-1"]') ?? null;
  const fallback = listRegion ?? threadRoot;
  const threadId = surface?.getAttribute('data-thread-id') ?? null;
  if (surface == null || threadId == null) {
    return {commentId: null, fallback};
  }
  if (threadId !== target.id) {
    return {commentId: threadId, fallback};
  }
  // In a list, its threads; with no list, the threads of this scope, in
  // document order.
  const threads =
    listRegion != null
      ? Array.from(listRegion.querySelectorAll<HTMLElement>('[data-thread-id]'))
      : Array.from(threadRoots)
          .filter(root => root.isConnected)
          .sort((first, second) =>
            first.compareDocumentPosition(second) &
            Node.DOCUMENT_POSITION_FOLLOWING
              ? -1
              : 1,
          )
          .map(root => root.querySelector<HTMLElement>('[data-thread-id]'))
          .filter(thread => thread != null);
  const index = threads.indexOf(surface);
  const neighbor = threads[index + 1] ?? threads[index - 1] ?? null;
  return {
    commentId: neighbor?.getAttribute('data-thread-id') ?? null,
    fallback,
  };
}

type MaybePromise = void | Promise<void>;

// The history dialog loads when a history opens, so a page that opens no
// history loads none of its code.
const historyDialog = createModuleLoader(
  async () => import('./CommentHistoryDialog'),
);
const loadedHistoryDialog = () => historyDialog.loaded()?.HistoryDialog ?? null;
const noHistoryDialog = () => null;

const NO_AGENT_COMMANDS: readonly CommentAgentCommand[] = [];

export interface CommentsControllerOptions extends Omit<
  CommentsProviderProps,
  'children'
> {
  /** Takes focus when nothing nearer can, such as after the last deletion. */
  rootRef?: RefObject<HTMLElement | null>;
}

export type SubmitResult = 'posted' | 'failed' | 'skipped';

/** The behavior a part may pass to override its provider's. */
export type ScopeBehavior = Omit<
  Pick<
    CommentsControllerOptions,
    | 'currentUser'
    | 'mode'
    | 'composerPlaceholder'
    | 'highlightColor'
    | 'reactionOptions'
    | 'agentCommands'
    | 'composerTriggers'
    | 'markdownPlugins'
    | 'markdownInlinePlugins'
    | 'getReplyMention'
    | 'onSubmit'
    | 'onSaveEdit'
    | 'onDelete'
    | 'onReact'
    | 'onRetryComment'
    | 'onResolveThread'
    | 'onReopenThread'
    | 'loadVersions'
    | 'onUploadImages'
    | 'isSubmitting'
  >,
  'mode' | 'reactionOptions' | 'highlightColor' | 'agentCommands'
> & {
  mode: CommentMode;
  reactionOptions: readonly CommentReactionOption[];
  highlightColor: CommentHighlightColor;
  agentCommands: readonly CommentAgentCommand[];
};

/** Only the behavior a part actually passed, so the provider's fills the rest. */
export function definedBehavior(
  part: Partial<ScopeBehavior>,
): Partial<ScopeBehavior> {
  return Object.fromEntries(
    Object.entries(part).filter(([, value]) => value !== undefined),
  ) as Partial<ScopeBehavior>;
}

const NO_ROOT: RefObject<HTMLElement | null> = {current: null};

/**
 * The interaction state behind a CommentsProvider. The host owns the data and
 * every mutation; this owns what the viewer is doing with it.
 */
export function useCommentsController({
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
  rootRef = NO_ROOT,
}: CommentsControllerOptions) {
  const [uncontrolledSelectedThreadId, setUncontrolledSelectedThreadId] =
    useState<string | null>(null);
  const isSelectionControlled = selectedThreadIdProp !== undefined;
  const selectedThreadId = isSelectionControlled
    ? selectedThreadIdProp
    : uncontrolledSelectedThreadId;
  // The last selection made by this surface. A different controlled value came
  // from the host and may need to synchronize the browser scroll position.
  const viewerSelectionRef = useRef<string | null>(selectedThreadId ?? null);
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
  const [deleteTarget, setDeleteTarget] = useState<AnyComment | null>(null);
  // The delete action of the part that asked to delete, read when the
  // viewer confirms.
  const deleteHandlerRef = useRef<ScopeBehavior['onDelete']>(undefined);
  const threadRootsRef = useRef(new Set<HTMLElement>());
  const registerThreadRoot = useCallback((element: HTMLElement) => {
    threadRootsRef.current.add(element);
    return () => {
      threadRootsRef.current.delete(element);
    };
  }, []);
  const [deleteError, setDeleteError] = useState<string>();
  const [history, setHistory] = useState<HistoryState | null>(null);
  const HistoryDialog = useSyncExternalStore(
    historyDialog.subscribe,
    loadedHistoryDialog,
    noHistoryDialog,
  );
  const replyFocusRequestRef = useRef(0);
  const announce = useAnnounce();
  const t = useTranslator();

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
    viewerSelectionRef.current = threadId;
    if (!isSelectionControlled) {
      setUncontrolledSelectedThreadId(threadId);
    }
    if (threadId !== selectedThreadId) {
      onSelectedThreadChange?.(threadId);
    }
  };

  // Synchronize a host-driven selection with the browser's scroll position.
  // Selection/open rendering is derived directly from selectedThreadId; this
  // Effect performs only the idempotent external DOM operation (runtime INV3).
  useEffect(() => {
    if (viewerSelectionRef.current === selectedThreadId) {
      return;
    }
    viewerSelectionRef.current = selectedThreadId;
    if (selectedThreadId != null) {
      document
        .getElementById(commentAnchorId(selectedThreadId))
        ?.scrollIntoView?.({block: 'nearest'});
    }
  }, [selectedThreadId]);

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
      const next = {...previous};
      delete next[commentId];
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

  const ownBehavior: ScopeBehavior = {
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
    onSubmit,
    onSaveEdit,
    onDelete,
    onReact,
    onRetryComment,
    onResolveThread,
    onReopenThread,
    loadVersions,
    onUploadImages,
    isSubmitting,
  };
  // The scope a part inside the provider sees: the provider's shared state,
  // with the part's own behavior props over the provider's.
  const valueFor = (b: ScopeBehavior): CommentsContextValue => {
    /** Posts a comment, or a reply when `parentId` names its thread. */
    const submit = async (
      content: string,
      parentId?: string,
    ): Promise<SubmitResult> => {
      const onSubmit = b.onSubmit;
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
      const onSaveEdit = b.onSaveEdit;
      if (onSaveEdit == null || content.trim() === '') {
        return;
      }
      const saved = content.trim();
      const succeeded = await runCommentAction(
        comment.id,
        () => onSaveEdit(comment.id, saved),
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
      const loadVersions = b.loadVersions;
      if (loadVersions == null) {
        return;
      }
      // The dialog's code loads beside the versions. A failed load closes the
      // history and says so; the next open asks again.
      void historyDialog.tryLoad().then(isLoaded => {
        if (!isLoaded) {
          setHistory(current =>
            current?.comment.id === comment.id ? null : current,
          );
          announce(t('@astryx.comments.historyLoadFailed'), 'assertive');
        }
      });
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
        readonly CommentVersion[] | Promise<readonly CommentVersion[]>;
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
      currentUser: b.currentUser,
      mode: b.mode,
      composerPlaceholder: b.composerPlaceholder,
      reactionOptions: b.reactionOptions,
      highlightColor: b.highlightColor,
      agentCommands: b.agentCommands,
      composerTriggers: b.composerTriggers,
      markdownPlugins: b.markdownPlugins,
      markdownInlinePlugins: b.markdownInlinePlugins,
      onUploadImages: b.onUploadImages,
      can: {
        submit: b.onSubmit != null,
        saveEdit: b.onSaveEdit != null,
        delete: b.onDelete != null,
        react: b.onReact != null,
        retry: b.onRetryComment != null,
        loadVersions: b.loadVersions != null,
        resolve: b.onResolveThread != null,
        reopen: b.onReopenThread != null,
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
      isSubmitting: b.isSubmitting === true || localSubmitPending,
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
            : (b.getReplyMention?.(target.author) ?? '');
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
        const onReact = b.onReact;
        if (onReact == null) {
          return;
        }
        void runCommentAction(
          comment.id,
          () => onReact(comment.id, key, option),
          t('@astryx.comments.reactionFailed'),
        );
      },
      resolve: comment => {
        const onResolveThread = b.onResolveThread;
        if (onResolveThread == null) {
          return;
        }
        void runCommentAction(
          comment.id,
          () => onResolveThread(comment.id),
          t('@astryx.comments.resolveFailed'),
        );
      },
      reopen: comment => {
        const onReopenThread = b.onReopenThread;
        if (onReopenThread == null) {
          return;
        }
        void runCommentAction(
          comment.id,
          () => onReopenThread(comment.id),
          t('@astryx.comments.reopenFailed'),
        );
      },
      retry: comment => {
        const onRetryComment = b.onRetryComment;
        if (onRetryComment == null) {
          return;
        }
        void runCommentAction(
          comment.id,
          () => onRetryComment(comment.id),
          t('@astryx.comments.retryFailed'),
        );
      },
      requestDelete: comment => {
        deleteHandlerRef.current = b.onDelete;
        setDeleteTarget(comment);
      },
      withPartBehavior: part => valueFor({...b, ...definedBehavior(part)}),
      openHistory: comment => void openHistory(comment),
      closeHistory,
      composerActionPendingChange,
      registerThreadRoot,
    };
  };

  const confirmDelete = async () => {
    const deleteHandler = deleteHandlerRef.current ?? onDelete;
    if (deleteTarget == null || deleteHandler == null) {
      return;
    }
    const target = deleteTarget;
    const neighbor = focusTargetAfterDelete(target, threadRootsRef.current);
    setDeleteError(undefined);
    const succeeded = await runCommentAction(
      target.id,
      () => deleteHandler(target.id),
      t('@astryx.comments.deleteFailed'),
      // Retrying a delete asks for confirmation again.
      () => setDeleteTarget(target),
      // The dialog announces a failed delete (AST-086 FR1, FR6), so the stored
      // failure the row shows is marked before it first renders.
      true,
    );
    if (succeeded) {
      commitAndFocus(
        () => setDeleteTarget(null),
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

  const value = valueFor(ownBehavior);

  const dialogs: ReactNode = (
    <>
      {deleteTarget != null && (
        <AlertDialog
          isOpen
          onOpenChange={open => {
            if (!open && !pendingActionIds.has(deleteTarget.id)) {
              const commentId = deleteTarget.id;
              // The dialog unmounts rather than closing, so commit that state
              // and restore focus from this originating handler (runtime INV2).
              commitAndFocus(
                () => {
                  setDeleteTarget(null);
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
              name: deleteTarget.author.name,
            })
          }
          actionLabel={t('@astryx.comments.delete')}
          isActionLoading={pendingActionIds.has(deleteTarget.id)}
          onAction={() => void confirmDelete()}
        />
      )}
      {HistoryDialog != null && (
        <HistoryDialog history={history} onClose={closeHistory} />
      )}
    </>
  );

  return {value, dialogs, announce};
}
