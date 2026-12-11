// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file CommentThread.tsx
 * @input Uses React, StyleX, Card, Section, VisuallyHidden, the Comments
 *   family's scope, Comment, composer, and useCommentThreadDismissal
 * @output Exports CommentThread, CommentThreadProps and useCommentThread
 * @position A first comment and its replies on a selectable Card or Section,
 *   with the reply composer. Renders its comments as Comment parts, or the
 *   comments and pieces a product places in it. With `onDismiss`, it owns its
 *   anchored host's light dismissal and guards an unsaved draft against it.
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/core/src/Comments/index.ts (exports)
 * - /packages/core/src/Comments/CommentThread.doc.mjs
 * - /packages/core/src/Comments/useCommentThreadDismissal.ts
 */

import {
  use,
  useCallback,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type ReactNode,
  type Ref,
  type RefObject,
} from 'react';
import * as stylex from '@stylexjs/stylex';
import type {BaseProps} from '../BaseProps';
import {Card} from '../Card/Card';
import {useAnnounce} from '../hooks/useAnnounce';
import {useClickableContainer} from '../hooks/useClickableContainer';
import {useContainerReveal} from '../hooks/useContainerReveal';
import {
  registerEnglishFallback,
  useComponentTranslator,
} from '../i18n/useComponentTranslator';
import english from '../i18n/generated-english/Comments/CommentThread.generated';
import {LayerDepthProvider} from '../Layer/LayerDepthContext';
import {VStack} from '../VStack/VStack';
import {Section} from '../Section/Section';
import {VisuallyHidden} from '../VisuallyHidden/VisuallyHidden';
import {
  borderVars,
  colorVars,
  focusVars,
  spacingVars,
} from '../theme/tokens.stylex';
import {mergeProps} from '../utils/mergeProps';
import {themeProps} from '../utils/themeProps';
import {Comment} from './Comment';
import {CommentComposer} from './CommentComposer';
import {partStyles} from './CommentParts';
import {CommentsDialogsOutlet, CommentsScopeBoundary} from './CommentsProvider';
import {useCommentsContext} from './CommentsScope';
import {
  CommentThreadContext,
  useOptionalCommentThreadContext,
  type CommentThreadContextValue,
} from './CommentThreadContext';
import {CommentListContext, useCommentSurface} from './commentSurface';
import {
  unsavedDraftOf,
  useCommentThreadDismissal,
} from './useCommentThreadDismissal';
import {activationSourceOf, type ActivationSource} from './utils';
import type {
  CommentThreadData,
  CommentUser,
  CommentsBehaviorProps,
} from './CommentsTypes';
import {commentThreadProps} from '../privateAttributes/commentThread.stylex';

registerEnglishFallback(english);

export type ThreadDivider = 'top' | 'bottom';

export const THREAD_DIVIDERS: ReadonlyArray<ThreadDivider> = ['top', 'bottom'];

/** The 28px avatar column (StyleX resolves only same-file constants). */
const AVATAR_SIZE = `calc(${spacingVars['--spacing-6']} + ${spacingVars['--spacing-1']})`;
// Lines a composed typing indicator's dots up with the avatars, and its label
// with the comment text.
const ROWS_STYLE: CSSProperties &
  Record<'--astryx-chat-typing-indicator-dots-column-width', string> = {
  '--astryx-chat-typing-indicator-dots-column-width': AVATAR_SIZE,
};

const styles = stylex.create({
  threadRows: {
    position: 'relative',
    isolation: 'isolate',
  },
  surface: {
    cursor: {
      default: 'pointer',
      ':is(:disabled,[aria-disabled="true"])': 'default',
    },
  },
  // The hidden toggle that names the thread has focus: the surface takes the
  // system focus ring.
  surfaceFocused: {
    outlineStyle: focusVars['--focus-outline-style'],
    outlineWidth: focusVars['--focus-outline-width'],
    outlineColor: focusVars['--focus-outline-color'],
    outlineOffset: focusVars['--focus-outline-offset'],
  },
  // Only Card's default variant draws a border, so a selected Card keeps that
  // variant and takes the muted fill rather than switching variants.
  selectedCardFill: {
    backgroundColor: colorVars['--color-background-muted'],
  },
  // Forced colors replace the muted fill with the system background, so a
  // selected thread keeps a visible outline there.
  selectedForcedColors: {
    outlineStyle: {default: null, '@media (forced-colors: active)': 'solid'},
    outlineWidth: {
      default: null,
      '@media (forced-colors: active)': `calc(${borderVars['--border-width']} * 2)`,
    },
    outlineColor: {
      default: null,
      '@media (forced-colors: active)': 'Highlight',
    },
    outlineOffset: {
      default: null,
      '@media (forced-colors: active)': `calc(${borderVars['--border-width']} * -2)`,
    },
  },
});

/**
 * A thread surface (a basic Card or Section) made selectable with
 * `useClickableContainer`: surface clicks toggle selection while inner
 * controls keep their own clicks, and a visually hidden toggle button carries
 * the accessible name and pressed state. Selection paints the container's own
 * muted fill, so no selectable component is restyled.
 */
function ThreadSurface({
  children,
  dividers,
  isFilled,
  isSelectable,
  isSelected,
  label,
  onChange,
  revealProps,
  surface,
  threadId,
}: {
  children: ReactNode;
  dividers: ReadonlyArray<ThreadDivider>;
  /** Selected, or called out by the host. */
  isFilled: boolean;
  isSelectable: boolean;
  isSelected: boolean;
  label: string;
  onChange: (isSelected: boolean, source: ActivationSource) => void;
  revealProps: {className?: string; style?: CSSProperties};
  surface: 'card' | 'section';
  threadId: string;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const controlRef = useRef<HTMLButtonElement | null>(null);
  const [isFocused, setIsFocused] = useState(false);
  // A focused toggle that unmounts fires no blur, so its focus state clears
  // when it detaches. Otherwise a remounted toggle shows the ring while focus
  // is on the page.
  const attachControl = useCallback((node: HTMLButtonElement | null) => {
    controlRef.current = node;
    if (node == null) {
      setIsFocused(false);
    }
  }, []);
  const toggle = useCallback(
    (event?: {detail?: number}) =>
      onChange(!isSelected, activationSourceOf(event)),
    [isSelected, onChange],
  );
  const {onClick, onMouseUp} = useClickableContainer({
    containerRef,
    interactiveRef: controlRef,
    onClick: toggle,
  });
  const control = isSelectable ? (
    <VisuallyHidden>
      <button
        ref={attachControl}
        type="button"
        aria-label={label}
        aria-pressed={isSelected}
        onClick={toggle}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
      />
    </VisuallyHidden>
  ) : null;
  const interactionProps = isSelectable ? {onClick, onMouseUp} : {};
  // The focus ring comes last. The forced-colors selection outline unsets
  // the outline outside forced colors, so it must not override the ring.
  const sharedXstyle = [
    isSelectable && styles.surface,
    isFilled && styles.selectedForcedColors,
    isSelectable && isFocused && styles.surfaceFocused,
  ];

  if (surface === 'section') {
    return (
      <Section
        ref={containerRef}
        variant={isFilled ? 'muted' : 'transparent'}
        dividers={[...dividers]}
        padding={3}
        width="100%"
        xstyle={[partStyles.sectionDividerOverlap, ...sharedXstyle]}
        className={revealProps.className}
        style={revealProps.style}
        {...commentThreadProps(threadId)}
        {...interactionProps}>
        {control}
        {children}
      </Section>
    );
  }

  return (
    <Card
      ref={containerRef}
      variant="default"
      elevation="none"
      padding={3}
      width="100%"
      xstyle={[isFilled && styles.selectedCardFill, ...sharedXstyle]}
      className={revealProps.className}
      style={revealProps.style}
      {...commentThreadProps(threadId)}
      {...interactionProps}>
      {control}
      {children}
    </Card>
  );
}

function uniqueCommentUsers(users: ReadonlyArray<CommentUser>): CommentUser[] {
  const ids = new Set<string>();
  return users.filter(user => {
    if (ids.has(user.id)) {
      return false;
    }
    ids.add(user.id);
    return true;
  });
}

export interface CommentThreadProps
  extends
    CommentsBehaviorProps,
    Omit<
      BaseProps<HTMLElement>,
      keyof CommentsBehaviorProps | 'onChange' | 'onSubmit'
    > {
  /** Ref forwarded to the root element. */
  ref?: Ref<HTMLElement>;
  /** The thread: its first comment, which carries its replies. */
  comment: CommentThreadData;
  /**
   * The thread's comments and pieces, in place of its default `Comment` for
   * the first comment and each reply and its reply `CommentComposer`. Place
   * a `Comment` for each, your own pieces, such as a typing line from
   * `useCommentThread`, then a `CommentComposer` for replies.
   */
  children?: ReactNode;
  /**
   * Whether the thread is open: its body unclamped and its replies shown. Omit
   * it to let the thread own selection; set it to open a thread from elsewhere,
   * such as its highlight in a document. Host selection does not move focus or
   * open the reply composer; a viewer Reply action does. Inside a
   * `CommentList` or `CommentsProvider`, which owns selection and drafts, it
   * is ignored, with a development warning: use their `selectedThreadId`.
   */
  isSelected?: boolean;
  /** Called when the viewer opens or closes the thread. */
  onSelectedChange?: (isSelected: boolean) => void;
  /**
   * Hands the thread its anchored host's light dismissal, such as a Popover
   * opened from a highlight. A press outside the thread, or an Escape no layer
   * inside it handled, calls this, except that while a reply or edit holds
   * unsaved text the first request shakes the thread and returns focus to the
   * draft instead; the next consecutive request dismisses. Pair it with
   * `hasLightDismiss={false}` and `hasEscapeDismiss={false}` on the host
   * Popover. Omit it and the thread never dismisses anything.
   */
  onDismiss?: () => void;
}

/** What a thread's pieces read, such as a typing line placed in it. */
export interface UseCommentThreadReturn {
  /** The thread: its first comment, which carries its replies. */
  thread: CommentThreadData;
  /** Whether the thread is open: its body unclamped and its replies shown. */
  isOpen: boolean;
  /** Its replies, oldest first. */
  replies: NonNullable<CommentThreadData['replies']>;
  /** Other people typing in the thread, each once, without the viewer. */
  typingUsers: ReadonlyArray<CommentUser>;
}

const NO_REPLIES: NonNullable<CommentThreadData['replies']> = [];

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

function CommentThreadView({
  comment,
  children,
  rootRef,
  setRootRef,
  onDismiss,
  rootProps,
}: {
  comment: CommentThreadData;
  children?: ReactNode;
  rootRef: RefObject<HTMLElement | null>;
  setRootRef: (element: HTMLElement | null) => void;
  onDismiss?: () => void;
  rootProps: Omit<BaseProps<HTMLElement>, 'onChange' | 'onSubmit'>;
}) {
  const t = useComponentTranslator();
  const scope = useCommentsContext();
  const announce = useAnnounce();
  const surface = useCommentSurface();
  const list = use(CommentListContext);
  // A lone thread on a card parent sits inside the host's border, so it
  // draws no rules of its own.
  const dividers = list?.dividersFor(comment.id) ?? [];
  const {getContainerProps} = useContainerReveal();
  const {
    currentUser,
    can,
    editTarget,
    isComposerActionPending,
    isSubmitting,
    mode,
    replyTarget,
    selectedThreadId,
  } = scope;
  const dismissal = useCommentThreadDismissal({
    onDismiss,
    rootRef,
    draft: unsavedDraftOf(scope),
    announce,
  });
  const replies = comment.replies ?? NO_REPLIES;
  const isOpen = selectedThreadId === comment.id;
  const hasUnreadReplies = replies.some(reply => reply.isUnread === true);
  const isUnreadReplyReveal = !isOpen && hasUnreadReplies;
  // Selection is the open state. Derive reply visibility from it during render
  // instead of repairing a second expansion state in an Effect.
  const areRepliesVisible = isUnreadReplyReveal || isOpen;
  // An unread reveal is content, not a selected disclosure: it neither opens a
  // composer nor presents a Hide control that cannot clear host-owned unread
  // state. Once the host clears `isUnread`, the ordinary disclosure returns.
  const showReplyDisclosure =
    replies.length > 0 && editTarget == null && !isUnreadReplyReveal;
  const isReplyDisclosureBusy = isComposerActionPending || isSubmitting;
  const status = comment.status ?? 'sent';
  const canReply =
    mode !== 'read-only' &&
    status === 'sent' &&
    comment.progress == null &&
    can.submit &&
    (comment.canReply ?? true);
  const isRootReplyComposerOpen =
    replyTarget?.parentId === comment.id &&
    replyTarget.comment.id === comment.id;
  const canOpenRootReplyFromCard = canReply && !isRootReplyComposerOpen;
  const canSelectThread =
    editTarget == null && !isComposerActionPending && !isSubmitting;
  // Opening a thread puts the viewer in its reply composer, every time; a
  // composer already open for a reply in it keeps its target and draft.
  const focusThreadReply = () => {
    if (!canReply) {
      return;
    }
    scope.startReply(
      comment.id,
      replyTarget?.parentId === comment.id ? replyTarget.comment : comment,
      {focus: true},
    );
  };
  const activateThread = (source: ActivationSource) => {
    scope.selectThread(comment.id);
    if (source === 'pointer') {
      focusThreadReply();
    } else if (canOpenRootReplyFromCard) {
      scope.startReply(comment.id, comment);
    }
  };
  const changeThreadSelection = (
    isSelected: boolean,
    source: ActivationSource = 'pointer',
  ) => {
    if (isSelected) {
      activateThread(source);
      return;
    }
    if (isOpen) {
      scope.selectThread(null);
    }
    if (replyTarget?.parentId === comment.id) {
      scope.cancelReply();
    }
  };
  // eslint-disable-next-line @eslint-react/no-unstable-context-value -- the parts inside read this render's state
  const threadContext: CommentThreadContextValue = {
    thread: comment,
    isOpen,
    isResolved: comment.isResolved === true,
    areRepliesVisible,
    isUnreadReplyReveal,
    showReplyDisclosure,
    isReplyDisclosureBusy,
    toggleReplies: (event: MouseEvent<HTMLElement>) => {
      event.preventDefault();
      if (!isReplyDisclosureBusy) {
        changeThreadSelection(!areRepliesVisible, activationSourceOf(event));
      }
    },
    typingUsers: uniqueCommentUsers(comment.typingUsers ?? []).filter(
      user => user.id !== currentUser?.id,
    ),
  };
  const rows = (
    <VStack
      gap={2}
      width="100%"
      xstyle={replies.length > 0 ? styles.threadRows : undefined}
      style={ROWS_STYLE}>
      {children ?? (
        <>
          <Comment comment={comment} />
          {replies.map(reply => (
            <Comment key={reply.id} comment={reply} />
          ))}
          <CommentComposer />
        </>
      )}
    </VStack>
  );

  const {xstyle, className, style, onPointerDownCapture, ...restRootProps} =
    rootProps;
  const content = (
    <CommentThreadContext value={threadContext}>
      <ThreadSurface
        surface={surface === 'card' ? 'section' : 'card'}
        dividers={surface === 'card' ? dividers : []}
        label={t('@astryx.comments.threadLabel', {name: comment.author.name})}
        isSelectable={canSelectThread}
        isSelected={isOpen}
        isFilled={isOpen || comment.isHighlighted === true}
        onChange={changeThreadSelection}
        threadId={comment.id}
        // The whole surface drives the reveal, so actions stay visible while
        // the pointer is anywhere on the thread, its replies and composer too.
        revealProps={getContainerProps()}>
        {rows}
      </ThreadSurface>
      <CommentsDialogsOutlet />
    </CommentThreadContext>
  );

  return (
    <VStack
      ref={setRootRef}
      tabIndex={-1}
      width="100%"
      {...restRootProps}
      onPointerDownCapture={event => {
        dismissal.onRootPointerDownCapture(event);
        onPointerDownCapture?.(event);
      }}
      {...mergeProps(
        themeProps('comment-thread', {container: surface}),
        stylex.props(
          surface === 'card' && partStyles.sectionDividerOverlap,
          xstyle,
        ),
        className,
        style,
      )}>
      {/* Layers the thread opens sit above it on the dismissal stack. */}
      {dismissal.isEnabled ? (
        <LayerDepthProvider>{content}</LayerDepthProvider>
      ) : (
        content
      )}
    </VStack>
  );
}

const THREAD_SELECTION_PROPS = {
  component: 'CommentThread',
  names: '`isSelected` and `onSelectedChange`',
};

/**
 * One comment thread: its first comment, one level of replies, reactions,
 * edit history, and a reply composer, on a selectable Card, or a Section on a
 * card. It renders its comments as `Comment` parts; place your own `Comment`
 * parts and pieces as its children to arrange it yourself. Controlled: the
 * host owns the data and every mutation; the thread owns presentation,
 * selection, and focus.
 *
 * @example
 * ```
 * <CommentThread
 *   comment={thread}
 *   currentUser={viewer}
 *   onSubmit={(body, parentId) => postReply(parentId, body)}
 *   onReact={toggleReaction}
 * />
 * ```
 */
export function CommentThread({
  comment,
  children,
  isSelected,
  onSelectedChange,
  onDismiss,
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
  xstyle,
  className,
  style,
  ...rest
}: CommentThreadProps) {
  const rootProps = {...rest, xstyle, className, style};
  const rootRef = useRef<HTMLElement | null>(null);
  const setRootRef = useCallback(
    (element: HTMLElement | null) => {
      rootRef.current = element;
      if (typeof ref === 'function') {
        ref(element);
      } else if (ref != null) {
        ref.current = element;
      }
    },
    [ref],
  );
  return (
    <CommentsScopeBoundary
      rootRef={rootRef}
      selectionProps={THREAD_SELECTION_PROPS}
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
        selectedThreadId:
          isSelected === undefined ? undefined : isSelected ? comment.id : null,
        onSelectedThreadChange:
          onSelectedChange == null
            ? undefined
            : threadId => onSelectedChange(threadId === comment.id),
      }}>
      <CommentThreadView
        comment={comment}
        rootRef={rootRef}
        setRootRef={setRootRef}
        onDismiss={onDismiss}
        rootProps={rootProps}>
        {children}
      </CommentThreadView>
    </CommentsScopeBoundary>
  );
}

CommentThread.displayName = 'CommentThread';
