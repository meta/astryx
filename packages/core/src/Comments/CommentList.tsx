// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file CommentList.tsx
 * @input Uses React, StyleX, ChatMessageList, Banner, Button, and the
 *   Comments family's provider, thread, event and empty-state parts
 * @output Exports CommentList and CommentListProps
 * @position The comments on one item: its threads and activity events in
 *   time order, in a labelled log region. Inside a CommentLayout it is the
 *   pane's scrolling log; alone it is a log at its content's height.
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/core/src/Comments/index.ts (exports)
 * - /packages/core/src/Comments/CommentList.doc.mjs
 * - /packages/core/src/Comments/CommentLayout.tsx (the layout context)
 * - /packages/cli/assets/templates/blocks/components/CommentList/CommentsShowcase.tsx
 */

import {
  use,
  useCallback,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type Ref,
} from 'react';
import {isRenderable} from '../utils/isRenderable';
import {flushSync} from 'react-dom';
import * as stylex from '@stylexjs/stylex';
import type {BaseProps} from '../BaseProps';
import {Banner} from '../Banner/Banner';
import {Button} from '../Button/Button';
import {ChatMessageList} from '../Chat/ChatMessageList';
import {VStack} from '../VStack/VStack';
import {spacingVars} from '../theme/tokens.stylex';
import {mergeProps} from '../utils/mergeProps';
import {themeProps} from '../utils/themeProps';
import {
  registerEnglishFallback,
  useComponentTranslator,
} from '../i18n/useComponentTranslator';
import english from '../i18n/generated-english/Comments/CommentList.generated';
import {
  CommentsEmptyState,
  CommentThreadLoadingSkeleton,
  ErrorBanner,
} from './CommentParts';
import {CommentEvent} from './CommentEvent';
import {
  CommentThread,
  THREAD_DIVIDERS,
  type ThreadDivider,
} from './CommentThread';
import {CommentsDialogsOutlet, CommentsScopeBoundary} from './CommentsProvider';
import {useCommentsContext} from './CommentsScope';
import {
  CommentLayoutContext,
  CommentListContext,
  useCommentSurface,
} from './commentSurface';
import {timelineTime} from './utils';
import type {
  CommentActivityEvent,
  CommentThreadData,
  CommentsBehaviorProps,
} from './CommentsTypes';
import {useAnnounceRenderedText} from '../hooks/useAnnounceRenderedText';

registerEnglishFallback(english);

export interface CommentListProps
  extends
    CommentsBehaviorProps,
    Omit<
      BaseProps<HTMLElement>,
      keyof CommentsBehaviorProps | 'onChange' | 'onSubmit'
    > {
  /** Ref forwarded to the root element. */
  ref?: Ref<HTMLElement>;
  /**
   * The threads, controlled: each thread's first comment, carrying its
   * replies. Shown in time order with `events`, oldest first unless the list
   * itself runs newest first.
   */
  comments?: ReadonlyArray<CommentThreadData>;
  /** Activity on the item, interleaved with the threads by time. */
  events?: ReadonlyArray<CommentActivityEvent>;
  /**
   * The list's content, in place of a `CommentThread` for each of `comments`
   * and a `CommentEvent` for each of `events`: your threads, with the pieces
   * you place in them, your activity rows, a `CommentComposer` before them,
   * and your own content when there are no threads. Keep passing `comments`
   * so a list on a card knows its first and last thread.
   */
  children?: ReactNode;
  /** Accessible name of the list's region. Defaults to the localized
   *  "Comments". */
  label?: string;
  /**
   * The selected thread's id, for hosts that sync selection with a document:
   * highlight the selected thread's passage, or select a thread from its
   * highlight. Host selection opens the body and replies and scrolls the thread
   * into view without moving focus or opening the reply composer. Omit it to
   * let the list own selection.
   */
  selectedThreadId?: string | null;
  /** Called when the viewer selects (`threadId`) or deselects (`null`) a thread. */
  onSelectedThreadChange?: (threadId: string | null) => void;
  /** Shows comment-shaped placeholders instead of the threads. */
  isLoading?: boolean;
  /** Shows an error Banner; with `onRetryLoad`, a Retry action. */
  loadError?: string;
  onRetryLoad?: () => void | Promise<void>;
  /** Adds Load earlier comments above the threads. */
  hasOlderComments?: boolean;
  isLoadingOlder?: boolean;
  /** Loads the previous page; the host prepends it to `comments`. */
  onLoadOlder?: () => void | Promise<void>;
}

type TimelineEntry =
  | {kind: 'comment'; value: CommentThreadData}
  | {kind: 'event'; value: CommentActivityEvent};

const NO_COMMENTS: ReadonlyArray<CommentThreadData> = [];
const NO_EVENTS: ReadonlyArray<CommentActivityEvent> = [];

/** Empty children, as ChatLayout reads them: nothing, or an empty array. */
function hasContent(children: ReactNode): boolean {
  if (!isRenderable(children)) {
    return false;
  }
  return !(Array.isArray(children) && children.length === 0);
}
const styles = stylex.create({
  // Inside a CommentLayout the list fills the scrolling area, so its empty
  // state centers there.
  pane: {
    flexGrow: 1,
  },
  // In a pane the log scrolls to its newest comment, so the load failure
  // stays at the top of the scroll area, where the viewer can see it.
  paneLoadError: {
    position: 'sticky',
    insetBlockStart: 0,
    zIndex: 1,
  },
  timeline: {
    position: 'relative',
    zIndex: 0,
    isolation: 'isolate',
  },
  // A card parent's Sections bleed to the panel's edges through the message
  // list's padding.
  bleedCompact: {
    width: `calc(100% + (${spacingVars['--spacing-3']} * 2))`,
    marginInline: `calc(-1 * ${spacingVars['--spacing-3']})`,
    marginBlockStart: `calc(-1 * ${spacingVars['--spacing-2']})`,
  },
  bleedBalanced: {
    width: `calc(100% + (${spacingVars['--spacing-4']} * 2))`,
    marginInline: `calc(-1 * ${spacingVars['--spacing-4']})`,
    marginBlockStart: `calc(-1 * ${spacingVars['--spacing-4']})`,
  },
});

function CommentListView({
  comments,
  events,
  children,
  label: labelProp,
  isLoading,
  loadError,
  onRetryLoad,
  hasOlderComments,
  isLoadingOlder,
  onLoadOlder,
  rootRef,
  setRootRef,
  rootProps,
}: {
  comments: ReadonlyArray<CommentThreadData>;
  events: ReadonlyArray<CommentActivityEvent>;
  children?: ReactNode;
  label?: string;
  isLoading: boolean;
  loadError?: string;
  onRetryLoad?: () => void | Promise<void>;
  hasOlderComments: boolean;
  isLoadingOlder: boolean;
  onLoadOlder?: () => void | Promise<void>;
  rootRef: React.RefObject<HTMLElement | null>;
  setRootRef: (element: HTMLElement | null) => void;
  rootProps: Omit<BaseProps<HTMLElement>, 'onChange' | 'onSubmit'>;
}) {
  const t = useComponentTranslator();
  const scope = useCommentsContext();
  const surface = useCommentSurface();
  const layout = use(CommentLayoutContext);
  const density = layout?.density ?? 'balanced';
  const label = labelProp ?? t('@astryx.comments.label');
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [olderError, setOlderError] = useState<string>();
  const [olderFailureCount, setOlderFailureCount] = useState(0);
  const loadingOlderRef = useRef(false);
  const loadOlderButtonRef = useRef<HTMLButtonElement>(null);
  const olderRetryRef = useRef<HTMLButtonElement>(null);
  // The load-failure Banner carries no live role: it mounts already holding
  // its text. Its title and description are announced once, assertively.
  const loadErrorRef = useRef<HTMLDivElement>(null);
  useAnnounceRenderedText(loadErrorRef, loadError != null, '', {
    skipFirstRender: true,
    politeness: 'assertive',
    exclude: 'button',
  });

  const timelineEntries = useMemo<TimelineEntry[]>(() => {
    const direction =
      comments.length > 1 &&
      timelineTime(comments[0].createdAt) >
        timelineTime(comments[comments.length - 1].createdAt)
        ? -1
        : 1;
    return [
      ...comments.map(value => ({kind: 'comment' as const, value})),
      ...events.map(value => ({kind: 'event' as const, value})),
    ].sort(
      (first, second) =>
        direction *
        (timelineTime(first.value.createdAt) -
          timelineTime(second.value.createdAt)),
    );
  }, [comments, events]);

  const loadOlder = async () => {
    if (onLoadOlder == null || loadingOlderRef.current) {
      return;
    }
    // The button and the failure Banner's Retry swap places; focus follows
    // whichever is showing so it never drops to <body>.
    const active = document.activeElement;
    const hadFocus =
      active != null &&
      (active === loadOlderButtonRef.current ||
        active === olderRetryRef.current);
    loadingOlderRef.current = true;
    setLoadingOlder(true);
    let focusTarget: 'load' | 'retry' = 'load';
    try {
      await onLoadOlder();
      // Commit now, so the control that replaced the old one can take focus.
      // eslint-disable-next-line @eslint-react/dom-no-flush-sync -- the replacing control must mount before it takes focus
      flushSync(() => {
        setOlderError(undefined);
        setLoadingOlder(false);
      });
    } catch {
      focusTarget = 'retry';
      // eslint-disable-next-line @eslint-react/dom-no-flush-sync -- Retry must mount before it takes focus
      flushSync(() => {
        setOlderError(t('@astryx.comments.olderFailed'));
        // A new Banner per failure, so a failed retry announces again.
        setOlderFailureCount(count => count + 1);
        setLoadingOlder(false);
      });
    } finally {
      loadingOlderRef.current = false;
    }
    if (hadFocus) {
      const control =
        focusTarget === 'retry'
          ? olderRetryRef.current
          : loadOlderButtonRef.current;
      // With no earlier page left the button is gone; the region keeps focus.
      (control ?? rootRef.current)?.focus();
    }
  };

  // Alone, the list cannot see a composer the product places apart, so it
  // invites a first comment whenever the viewer can post one.
  const canCompose =
    scope.mode !== 'read-only' &&
    scope.can.submit &&
    (layout?.hasComposer ?? true);

  const isEmbedded = layout == null;
  const isCardSurface = surface === 'card';
  // A pane bleeds a card's Sections to the panel edge through the message
  // list's padding; an embedded list has no list padding to cross.
  const bleedsToPanelEdge = isCardSurface && !isEmbedded;
  const threadIndex = useMemo(
    () =>
      new Map(
        timelineEntries.flatMap((entry, index) =>
          entry.kind === 'comment' ? [[entry.value.id, index] as const] : [],
        ),
      ),
    [timelineEntries],
  );
  // Inside a host's Card or Popover, its border bounds the list, so the first
  // and last threads drop their outer rules.
  const dividersFor = (threadId: string): ReadonlyArray<ThreadDivider> => {
    if (!isCardSurface) {
      return [];
    }
    const index = threadIndex.get(threadId);
    if (!isEmbedded || index == null) {
      return THREAD_DIVIDERS;
    }
    return THREAD_DIVIDERS.filter(
      divider =>
        !(divider === 'top' && index === 0 && !hasOlderComments) &&
        !(divider === 'bottom' && index === timelineEntries.length - 1),
    );
  };
  const content =
    children !== undefined
      ? children
      : timelineEntries.map(entry =>
          entry.kind === 'event' ? (
            <CommentEvent key={`event-${entry.value.id}`} event={entry.value} />
          ) : (
            <CommentThread
              key={`comment-${entry.value.id}`}
              comment={entry.value}
            />
          ),
        );
  const emptyState =
    layout == null || layout.emptyState === undefined ? (
      <CommentsEmptyState canCompose={canCompose} />
    ) : (
      layout.emptyState
    );
  const timelineXstyle = [
    styles.timeline,
    bleedsToPanelEdge &&
      (density === 'compact' ? styles.bleedCompact : styles.bleedBalanced),
  ];

  const loadingStack = (
    <VStack
      width={bleedsToPanelEdge ? undefined : '100%'}
      xstyle={timelineXstyle}>
      <CommentThreadLoadingSkeleton container={surface} />
    </VStack>
  );
  const timelineStack = (
    <VStack
      width={bleedsToPanelEdge ? undefined : '100%'}
      gap={isCardSurface ? 0 : density === 'compact' ? 2 : 4}
      xstyle={timelineXstyle}>
      {hasOlderComments && (
        <VStack gap={1} align="center" width="100%">
          {olderError != null ? (
            <ErrorBanner
              key={olderFailureCount}
              actionRef={olderRetryRef}
              content={{
                title: olderError,
                actionLabel: t('@astryx.comments.retry'),
                onAction: () => void loadOlder(),
              }}
            />
          ) : (
            <Button
              ref={loadOlderButtonRef}
              label={t('@astryx.comments.loadOlder')}
              variant="ghost"
              size="sm"
              isLoading={isLoadingOlder || loadingOlder}
              isDisabled={onLoadOlder == null}
              onClick={() => void loadOlder()}
            />
          )}
        </VStack>
      )}
      {content}
    </VStack>
  );
  const isEmpty = !hasContent(content) && !hasOlderComments;
  const {xstyle, className, style, ...restRootProps} = rootProps;

  return (
    <CommentListContext
      // eslint-disable-next-line @eslint-react/no-unstable-context-value -- the parts inside read this render's state
      value={{dividersFor}}>
      <VStack
        as="section"
        ref={setRootRef}
        tabIndex={-1}
        aria-label={label}
        aria-busy={isLoading || undefined}
        gap={3}
        width="100%"
        {...restRootProps}
        {...mergeProps(
          themeProps('comment-list', {
            layout: isEmbedded ? 'embedded' : 'pane',
            density,
            container: surface,
          }),
          stylex.props(!isEmbedded && styles.pane, xstyle),
          className,
          style,
        )}>
        {loadError != null && (
          <Banner
            ref={loadErrorRef}
            status="error"
            title={t('@astryx.comments.loadFailed')}
            description={loadError}
            container="section"
            xstyle={!isEmbedded && styles.paneLoadError}
            endContent={
              onRetryLoad != null ? (
                <Button
                  label={t('@astryx.comments.retry')}
                  variant="ghost"
                  size="sm"
                  clickAction={onRetryLoad}
                />
              ) : undefined
            }
          />
        )}

        {isEmbedded ? (
          // The log stays mounted while empty, so it announces the first
          // comment that arrives.
          <VStack
            role="log"
            aria-live="polite"
            aria-busy={isLoading || undefined}
            aria-label={t('@astryx.comments.commentsLabel', {label})}
            width="100%">
            {isLoading
              ? loadingStack
              : isEmpty
                ? loadError != null
                  ? null
                  : emptyState
                : timelineStack}
          </VStack>
        ) : (
          // The log stays mounted while empty, so it announces the first
          // comment that arrives.
          <ChatMessageList
            align="top"
            density={density}
            gap={0}
            isStreaming={isLoading}
            emptyState={loadError != null ? undefined : emptyState}
            aria-label={t('@astryx.comments.commentsLabel', {label})}>
            {isLoading ? loadingStack : isEmpty ? null : timelineStack}
          </ChatMessageList>
        )}

        <CommentsDialogsOutlet />
      </VStack>
    </CommentListContext>
  );
}

const LIST_SELECTION_PROPS = {
  component: 'CommentList',
  names: '`selectedThreadId` and `onSelectedThreadChange`',
};

/**
 * The comments on one item: comment threads with one level of replies,
 * reactions, edit history, inline-comment quotes, and activity events in
 * time order, in a labelled log region. It renders a `CommentThread` for
 * each thread and a `CommentEvent` for each event; place your own parts as
 * its children to arrange it yourself. Inside a `CommentLayout` it is a
 * pane's scrolling log; alone it takes its content's height, as inside a
 * card or popover. Controlled: the host owns the data and every mutation;
 * the list owns presentation, selection, and focus.
 *
 * @example
 * ```
 * <CommentList
 *   comments={comments}
 *   events={events}
 *   currentUser={viewer}
 *   onSubmit={post}
 *   onReact={toggleReaction}
 * />
 * ```
 */
export function CommentList({
  comments = NO_COMMENTS,
  events = NO_EVENTS,
  children,
  label,
  selectedThreadId,
  onSelectedThreadChange,
  isLoading = false,
  loadError,
  onRetryLoad,
  hasOlderComments = false,
  isLoadingOlder = false,
  onLoadOlder,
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
  ref,
  xstyle,
  className,
  style,
  ...rest
}: CommentListProps) {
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
      selectionProps={LIST_SELECTION_PROPS}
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
        selectedThreadId,
        onSelectedThreadChange,
      }}>
      <CommentListView
        comments={comments}
        events={events}
        label={label}
        isLoading={isLoading}
        loadError={loadError}
        onRetryLoad={onRetryLoad}
        hasOlderComments={hasOlderComments}
        isLoadingOlder={isLoadingOlder}
        onLoadOlder={onLoadOlder}
        rootRef={rootRef}
        setRootRef={setRootRef}
        rootProps={rootProps}>
        {children}
      </CommentListView>
    </CommentsScopeBoundary>
  );
}

CommentList.displayName = 'CommentList';
