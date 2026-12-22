// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file CommentList.tsx
 * @input Uses React, StyleX, ChatLayout, ChatMessageList, Banner, Button,
 *   EmptyState, and the Comments family's provider, thread and event parts
 * @output Exports CommentList and CommentListProps
 * @position The comments on one item: its threads and activity events in
 *   time order. Inside a CommentLayout, a pane in a labelled log region that
 *   fills its container and scrolls, with the layout's composer docked; on
 *   its own, an embedded block at its content's height.
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/lab/src/Comments/index.ts (exports)
 * - /packages/lab/src/Comments/CommentList.doc.mjs
 * - /packages/lab/blocks/CommentsShowcase.tsx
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
import {flushSync} from 'react-dom';
import * as stylex from '@stylexjs/stylex';
import type {BaseProps} from '@astryxdesign/core';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {ChatLayout, ChatMessageList} from '@astryxdesign/core/Chat';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {VStack} from '@astryxdesign/core/Layout';
import {spacingVars} from '@astryxdesign/core/theme/tokens.stylex';
import {mergeProps, themeProps} from '@astryxdesign/core/utils';
import {useTranslator} from '@astryxdesign/core/i18n';
import {
  CommentComposerLoadingSkeleton,
  CommentThreadLoadingSkeleton,
  ErrorBanner,
} from './CommentParts';
import {
  CommentThread,
  THREAD_DIVIDERS,
  type ThreadDivider,
} from './CommentThread';
import {CommentsDialogsOutlet, CommentsScopeBoundary} from './CommentsProvider';
import {useCommentsContext} from './CommentsScope';
import {CommentListContext, useCommentSurface} from './commentSurface';
import {CommentLayoutContext} from './CommentLayout';
import {useStatusAnnouncement} from '../useStatusAnnouncement';
import {timelineTime} from './utils';
import type {
  CommentActivityEvent,
  CommentThreadData,
  CommentsBehaviorProps,
} from './types';
import {CommentEvent} from './CommentEvent';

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
  comments?: readonly CommentThreadData[];
  /** Activity on the item, interleaved with the threads by time. */
  events?: readonly CommentActivityEvent[];
  /**
   * The list's content, in place of a `CommentThread` for each of `comments`
   * and a `CommentEvent` for each of `events`: your threads, with the pieces
   * you place in them, your activity rows, and your own content when there
   * are no threads. Keep passing `comments` so an embedded list on a card
   * knows its first and last thread.
   */
  children?: ReactNode;
  /**
   * Shown when the list holds no comment or activity, is not loading, and has
   * no older comments to load. Wins over a surrounding `CommentLayout`'s.
   * Defaults to the family's empty state.
   */
  emptyState?: ReactNode;
  /** Accessible name of the list's region. Defaults to the localized
   *  "Comments". */
  label?: string;
  /**
   * Spacing between threads. Inside a `CommentLayout`, defaults to the
   * layout's.
   * @default 'balanced'
   */
  density?: 'compact' | 'balanced';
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

const NO_COMMENTS: readonly CommentThreadData[] = [];
const NO_EVENTS: readonly CommentActivityEvent[] = [];

/** Empty children, as ChatLayout reads them: nothing, or an empty array. */
function hasContent(children: ReactNode): boolean {
  if (children == null || typeof children === 'boolean') {
    return false;
  }
  return !Array.isArray(children) || children.some(hasContent);
}
const styles = stylex.create({
  root: {
    minHeight: 0,
    overflow: 'hidden',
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
  // ChatLayout's dock pads one spacing step less than ChatMessageList, so a
  // docked composer would stick out past the threads' edge. One step of
  // inset restores it.
  composerDock: {
    paddingInline: spacingVars['--spacing-1'],
  },
});

function CommentListView({
  comments,
  events,
  children,
  emptyState: emptyStateProp,
  label: labelProp,
  density: densityProp,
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
  comments: readonly CommentThreadData[];
  events: readonly CommentActivityEvent[];
  children?: ReactNode;
  emptyState?: ReactNode;
  label?: string;
  density?: 'compact' | 'balanced';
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
  const t = useTranslator();
  const scope = useCommentsContext();
  const surface = useCommentSurface();
  // Inside a CommentLayout the list is a pane; on its own, an embedded list
  // that takes its content's height, with no live log or dock.
  const layoutSlots = use(CommentLayoutContext);
  const isEmbedded = layoutSlots == null;
  const composer = layoutSlots?.composer;
  const density = densityProp ?? layoutSlots?.density ?? 'balanced';
  const layout = isEmbedded ? 'embedded' : 'pane';
  const label = labelProp ?? t('@astryx.comments.label');
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [olderError, setOlderError] = useState<string>();
  const [olderFailureCount, setOlderFailureCount] = useState(0);
  const loadingOlderRef = useRef(false);
  const loadOlderButtonRef = useRef<HTMLButtonElement>(null);
  const olderRetryRef = useRef<HTMLButtonElement>(null);
  // The load-failure Banner carries no live role: it mounts already holding
  // its text. It is announced once, assertively, through the shared channel.
  const loadErrorRef = useRef<HTMLDivElement>(null);
  useStatusAnnouncement(
    loadError != null
      ? t('@astryx.comments.errorAnnouncement', {
          title: t('@astryx.comments.loadFailed'),
          description: loadError,
        })
      : null,
    'assertive',
    {ref: loadErrorRef},
  );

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
      flushSync(() => {
        setOlderError(undefined);
        setLoadingOlder(false);
      });
    } catch {
      focusTarget = 'retry';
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

  const canCompose =
    scope.mode !== 'read-only' && composer != null && scope.can.submit;
  const loadingComposer =
    isLoading && scope.mode !== 'read-only' && composer != null ? (
      <CommentComposerLoadingSkeleton
        actionCount={(scope.onUploadImages == null ? 0 : 1) + 1}
      />
    ) : null;
  const visibleComposer = isLoading
    ? loadingComposer
    : canCompose
      ? composer
      : null;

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
  const dividersFor = (threadId: string): readonly ThreadDivider[] => {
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
  // Children that render nothing, such as `{isEmpty && <Empty />}` with
  // comments present, keep the default timeline.
  const content = hasContent(children)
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
  const emptyState = emptyStateProp ?? layoutSlots?.emptyState ?? (
    <EmptyState
      title={t('@astryx.comments.emptyTitle')}
      description={
        canCompose
          ? t('@astryx.comments.emptyDescription')
          : t('@astryx.comments.emptyReadOnlyDescription')
      }
      isCompact
    />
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
              data-comments-older-error="banner"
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
    <CommentListContext value={{dividersFor}}>
      <VStack
        as="section"
        ref={setRootRef}
        tabIndex={-1}
        aria-label={label}
        aria-busy={isLoading || undefined}
        gap={3}
        width="100%"
        height={isEmbedded ? undefined : '100%'}
        {...restRootProps}
        {...mergeProps(
          themeProps('comment-list', {layout, density, container: surface}),
          stylex.props(!isEmbedded && styles.root, xstyle),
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
          <>
            {isLoading
              ? loadingStack
              : isEmpty
                ? loadError != null
                  ? null
                  : emptyState
                : timelineStack}
            {visibleComposer}
          </>
        ) : (
          <ChatLayout
            composer={
              visibleComposer != null ? (
                <VStack width="100%" xstyle={styles.composerDock}>
                  {visibleComposer}
                </VStack>
              ) : null
            }
            density={density}
            emptyState={loadError != null ? null : emptyState}>
            {isLoading ? (
              <ChatMessageList
                align="top"
                density={density}
                gap={0}
                isStreaming
                aria-label={t('@astryx.comments.commentsLabel', {label})}>
                {loadingStack}
              </ChatMessageList>
            ) : isEmpty ? null : (
              <ChatMessageList
                align="top"
                density={density}
                gap={0}
                aria-label={t('@astryx.comments.commentsLabel', {label})}>
                {timelineStack}
              </ChatMessageList>
            )}
          </ChatLayout>
        )}

        <CommentsDialogsOutlet />
      </VStack>
    </CommentListContext>
  );
}

/**
 * The comments on one item: comment threads with one level of replies,
 * reactions, edit history, inline-comment quotes, and activity events in
 * time order, in a labelled log region, with the composer for new comments.
 * It renders a `CommentThread` for each thread and a `CommentEvent` for each
 * event; place your own parts as its children to arrange it yourself.
 * Controlled: the host owns the data and every mutation; the list owns
 * presentation, selection, and focus.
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
  emptyState,
  label,
  density,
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
  ...rootProps
}: CommentListProps) {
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
        emptyState={emptyState}
        label={label}
        density={density}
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
