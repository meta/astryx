// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ChatMessageList — the scrolling transcript: message rows, density, older-message loading (core ChatMessageList).
 * @input children (ChatMessage / ChatSystemMessage rows, oldest first), emptyState, scrollToTopAction (async, loads
 *   older messages), density, gap, align ('bottom' | 'top'), isStreaming, announceOnComplete,
 *   renderScrollComponent (M4: a navigation tier's wrapper around the scroll view),
 *   keyboardDismissMode (`on-drag` default, `interactive` lets the keyboard follow the finger);
 *   id/isHidden on the frame
 * @output a plain (non-inverted) RN FlatList, one cell per child keyed by its React key, oldest at the top and newest at
 *   the bottom, resting at the end; rows separated by the density gap, a spinner at the top while older messages load;
 *   emptyState when no rows
 * @position the children of ChatLayout (which docks the composer) or any flex container; under the Astryx router the
 *   app's `renderScrollComponent` makes it the screen's scroll target (the system bar's soft edge follows its top)
 * RN/system control: `FlatList` in document order — not `inverted`. A flipped scroll view (scaleY −1) breaks UIKit's
 *   scroll-edge effect (iOS 26 drew the bar's soft edge over the whole transcript: the "white veil"), flips VoiceOver's
 *   reading order and has its own Android problems, so the list is bottom-anchored by behaviour:
 *   - Its own scroller wherever it sits: inside another vertical list (a doc page of sections, an inline transcript in
 *     a settings list) React Native would make it a nested child — its render window from the parent's scroll metrics,
 *     the parent's scroll events as its own — and a list scrolled to its own end would render its top rows for a
 *     viewport at the end (blank; the 59 device round on the doc page). The list clears the nesting itself.
 *   - Mount at the end, tail-first: one commit with the whole thread; the first render region is the newest rows
 *     (`CHAT_LIST_INITIAL_TAIL`, FlatList's `initialScrollIndex` + `initialNumToRender`), transparent until the list has
 *     scrolled to its end without animation and a scroll event shows the end on screen (or the thread is shorter than
 *     the frame), then shows on the next frame (an opacity on the native driver: no commit); the rows before the tail
 *     are a leading region of assumed height (`getItemLayout` from the measured cells, CHAT_LIST_ROW_ESTIMATE for rows
 *     never rendered) the list fills in from the reader's first drag (the window is the viewport only until then, so nothing renders
 *     above at rest), with `maintainVisibleContentPosition` keeping the visible row in place through every correction
 *     — the same path a loaded older page takes. A long thread never measures more than its tail before the first frame.
 *   - Follow: a new newest row (an append) scrolls the list to the end while the reader is at the latest (within
 *     `CHAT_LIST_LATEST_THRESHOLD` of the end); scrolled up, the place holds and the layout's "New messages" button
 *     lights (QA-5). A streaming row that grows is followed without animation, per size report. A frame that
 *     shrinks or grows under the list (the composer growing, the keyboard, a drawer) keeps the newest row visible by
 *     scrolling by the same delta, without animation, in the layout pass that reported it.
 *   - Only the reader moves the "at the latest" state: it changes on user drags and their momentum (and a status-bar
 *     tap, which scrolls to the top), and on the scrolls keyboard focus makes while it is on a view in the list (a Tab
 *     walk up the thread stops following. With the focus on an older row, only the very end is at the latest. The
 *     scroll that brought that row into view just before the focus entered the list counts.) Keyboard focus landing on
 *     the newest row turns following on, wherever its focus scroll stops (a walk back down). While the focus stays
 *     there, a scroll with no drag keeps it on only while any of that row is on screen. It never changes on the list's
 *     own scrolls (an append, a stream step, an inset delta), so following never switches itself off.
 *   - The reader's scroll is never interrupted: while a finger is on the list or the fling it let go with is moving, no
 *     follow scrolls (a size report, a frame or dock change, its settle); a follow passed over is made once the scroll
 *     rests, if the reader is still at the latest. Scrolling commits nothing in React per frame: the short thread's
 *     container minimum (the visible height) is committed only while the rows can fit it.
 *   - Prepend (`scrollToTopAction`, reached at the top: `onStartReached`): the visible row keeps its place; one load at
 *     a time, a spinner above the first row; never fired by the mount-at-end scroll (armed once the full list settled).
 *   - `align="bottom"` (default) bottom-anchors a short thread (`flexGrow: 1; justifyContent: 'flex-end'`); `"top"`
 *     leaves it at the top. Cells are keyed by the caller's keys, so a streaming update re-renders only its own row and
 *     never re-mounts earlier messages.
 * Accessibility: rows keep their own elements, read oldest → newest as laid out; `busy` is set while streaming. RN has
 *   no log role or polite region for a list, so arrivals are not announced (gap) — except the end of a stream: when
 *   `isStreaming` goes from true to false the list announces the finished reply once: iOS queues it after current speech (`announceForAccessibilityWithOptions`,
 *   queue), Android changes a visually hidden polite live region (TalkBack reads it; `announceForAccessibility` is
 *   deprecated on Android 13+). An assistant reply that arrives already complete (a new newest ChatMessage while not
 *   streaming) is announced the same way. Never at mount, so coming back to a finished chat is quiet. The loading
 *   spinner is named "Loading".
 * Composition: ChatListContext (density, streaming) to rows, ChatRowContext (newest row) per cell, and the
 *   ChatLayoutContext reports (scroll position, arrivals, scroll-to-latest handle) for the layout's scroll button.
 */
import React from 'react';
import {
  Animated,
  FlatList,
  Platform,
  View,
  type LayoutChangeEvent,
  type ListRenderItemInfo,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  useAnimatedValue,
} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {useStrings} from '../i18n/strings';
import {announcePolite} from '../internal/a11y';
import {baseTargetProps} from '../internal/base';
import {useMotion} from '../platform/useMotion';
import {isAndroid} from '../platform/constants';
import {Spinner} from '../Spinner/Spinner';
import {spaceValue} from '../Stack/Stack.styles';
import {useAstryx} from '../theme/useAstryx';
import {VisuallyHidden} from '../VisuallyHidden/VisuallyHidden';
import type {ChatMessageListCoreProps} from './ChatMessageList.contract';
import {
  CHAT_LIST_DENSITY_GAP,
  CHAT_LIST_FITS_REVEAL_CAP_MS,
  CHAT_LIST_FRAME_SETTLE_MS,
  CHAT_LIST_OWN_SCROLL_MS,
  CHAT_LIST_INITIAL_TAIL,
  CHAT_LIST_REST_QUIET_MS,
  CHAT_LIST_OPEN_WINDOW,
  CHAT_LIST_REVEAL_CAP_MS,
  CHAT_LIST_ROW_ESTIMATE,
  CHAT_LIST_SCROLL_THROTTLE,
  CHAT_LIST_START_REACHED_THRESHOLD,
  useChatMessageListStyles,
} from './ChatMessageList.styles';
import {
  ChatListContext,
  ChatRowContext,
  isRenderable,
  useChatLayout,
  type ChatListValue,
} from './internal/context';
import {classifyRows, isAtEnd} from './internal/listRules';
import {OwnScroller} from './internal/ownScroller';
import {
  MeasuredCell,
  RowMetrics,
  RowFocusContext,
  RowMetricsContext,
} from './internal/rowMetrics';
import {USE_NATIVE_DRIVER} from '../internal/nativeDriver';
import {useInsets} from '../platform/insets';
import {keyboardFrame} from '../platform/keyboard';
import {RowGap, RowGapContext} from './internal/rowGap';
import {spokenWords} from './internal/spokenWords';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {
  AnchorSettleContext,
  useAnchorSettleSource,
  type AnchorSettleSource,
} from '../internal/anchorSettle';
import {KEYBOARD_PERSIST_TAPS} from '../internal/scroll/keyboardTaps';

export type ChatMessageListProps = ChatMessageListCoreProps & RNBaseProps;

const LATEST = {isLatest: true} as const;
const EARLIER = {isLatest: false} as const;

function keyOf(item: React.ReactElement): string {
  return String(item.key);
}

export function ChatMessageList({
  children,
  emptyState,
  scrollToTopAction,
  density = 'balanced',
  gap,
  align = 'bottom',
  isStreaming = false,
  announceOnComplete = true,
  renderScrollComponent,
  keyboardDismissMode = 'on-drag',
  ...base
}: ChatMessageListProps): React.JSX.Element {
  useInspectable('ChatMessageList', base);
  const s = useChatMessageListStyles();
  const a = useAstryx();
  const strings = useStrings();
  const motion = useMotion();
  const layout = useChatLayout();
  // The composer dock laid over the list (ChatLayout, iOS with the platform's keyboard dock): the list's frame reaches
  // the dock's bottom; the native dock's content inset covers the composer and the keyboard, frame by frame, and the
  // content pads below the last row only by the gap above the dock (a constant: nothing lands after the mount's end-scroll).
  const overlayPadding = React.useMemo(() => {
    if (!layout?.overlay) {
      return null;
    }
    // On top of the density padding the rows keep (the content style's `paddingVertical`, which this bottom value replaces).
    const rowPad =
      (s.pad[density] as {paddingVertical?: number}).paddingVertical ?? 0;
    return {paddingBottom: rowPad + layout.overlay.bottomPadding};
  }, [density, layout?.overlay, s.pad]);
  const listRef = React.useRef<FlatList<React.ReactElement>>(null);
  // Android: React Native's scroll view has no interactive dismissal (it reads only `on-drag` there, in JavaScript,
  // blurring the field on any drag). `interactive` asks the ChatLayout for the transcript's drag-down rule instead: the
  // native keyboard dock hides the IME when a finger drags the transcript down, keeping the composer's focus (Google
  // Messages' rule), with no JavaScript per touch.
  const reportDragDismiss = layout?.reportDragDismiss;
  const asksDragDismiss = isAndroid() && keyboardDismissMode === 'interactive';
  React.useEffect(() => {
    if (!asksDragDismiss || !reportDragDismiss) {
      return undefined;
    }
    reportDragDismiss(true);
    return () => reportDragDismiss(false);
  }, [asksDragDismiss, reportDragDismiss]);
  // Oldest-first children are the list's data as given. toArray keys every child (caller keys kept).
  const rows = React.Children.toArray(children).filter(
    (child): child is React.ReactElement => React.isValidElement(child),
  );
  const keys = rows.map(keyOf);
  const animated = !motion.reduced;
  // ---- Row metrics -------------------------------------------------------------------------------------------------
  // FlatList's `getItemLayout` from the cells' MEASURED heights (internal/rowMetrics: every cell reports its height
  // through `CellRendererComponent`), CHAT_LIST_ROW_ESTIMATE only for rows never laid out. The mount at the end needs a
  // `getItemLayout` (FlatList's `initialScrollIndex`), and VirtualizedList measures no cell while one is set — a
  // constant guess placed every row by the guess and lost the rows on screen once the real offset passed the guessed
  // end (the window reset to the first rows). The offsets start at the content's top padding and the header above the
  // rows (the older-messages spinner, while it shows).
  const metrics = React.useRef<RowMetrics | null>(null);
  if (metrics.current === null) {
    metrics.current = new RowMetrics(CHAT_LIST_ROW_ESTIMATE);
  }
  metrics.current.setKeys(keys);
  const rowsTop =
    (s.pad[density] as {paddingVertical?: number}).paddingVertical ?? 0;
  const headerHeight = React.useRef(0);
  const recordRow = React.useCallback((key: string, length: number) => {
    metrics.current?.record(key, length);
  }, []);
  const itemLayout = React.useCallback(
    (_data: ArrayLike<React.ReactElement> | null | undefined, index: number) =>
      metrics.current!.layout(index),
    [],
  );
  const onHeaderLayout = React.useCallback(
    (event: LayoutChangeEvent) => {
      headerHeight.current = event.nativeEvent.layout.height;
      metrics.current?.setBase(rowsTop + headerHeight.current);
    },
    [rowsTop],
  );

  // ---- Mount at the end, tail-first ---------------------------------------------------------------------------------
  // One commit with the whole thread: FlatList's `initialScrollIndex` makes the first render region the tail (the newest
  // `CHAT_LIST_INITIAL_TAIL` rows), with the rows before it as an unrendered leading region whose size comes from the
  // row metrics (measured cells, the assumed height for rows never rendered), corrected as rows render above while
  // maintainVisibleContentPosition holds the first visible row in place — React Native's own non-inverted way to start a list at its end. The first content-size report
  // scrolls to the end without animation and reveals the list (hidden, and hidden from assistive technology, until
  // then: no frame shows the tail at the top). `settled`: that first report happened, so onStartReached is live (the
  // mount-at-end scroll passes the "top" by construction). A thread no longer than the tail needs no initial index.
  // Revealed on the native side (an opacity on the native animation driver): the reveal is no React commit, so the mount
  // stays one commit — the inverted list's cost (the build-56 measurement: a reveal commit was the +20 % left). It
  // happens when the end is verified on screen: the first scroll event after the mount's pin that shows the newest
  // row's bottom at the frame's bottom (the pin moved the offset there; a later report's pin no longer moves it), or
  // at once when the thread is shorter than the frame (nothing to scroll; the content rests at the bottom). A cap
  // (CHAT_LIST_REVEAL_CAP_MS) is the last resort only. Until the reader's first drag the window is the viewport only
  // (CHAT_LIST_OPEN_WINDOW), so no row renders above it at rest: a row filling in above grows the content at the top
  // and the scroll view compensates one frame late (a visible 30 pt dip per batch on the device rows); measured cells
  // keep their metrics when they unmount, so the window settling changes nothing above.
  const laidOut = React.useRef(false);
  const shown = React.useRef(false);
  const revealCap = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const revealFrame = React.useRef<number | null>(null);
  const opacity = useAnimatedValue(0);
  const settled = React.useRef(false);
  const [windowed, setWindowed] = React.useState(false);
  // ---- The visible height ------------------------------------------------------------------------------------------------
  // A short thread rests at the bottom of a container sized to the VISIBLE height: the frame less what UIKit's automatic
  // adjustment insets at the top (a system bar — `adjustedContentInset.top`, which no prop or event carries; the rest
  // offset UIKit sets, −116 under a bar, is the one native truth of it, read from the first scroll event that is not the
  // reader's). A frame-sized container (`flexGrow: 1`) ended that far below the visible bottom, behind the composer
  // (L1a's lldb: frame 708, contentSize 708, offset −116), and a presented route reports no bar to the router, so the
  // screen helpers cannot know it either. Rows fit when a size report is no taller than the container's minimum in
  // effect at that report (`judgeFit`), whatever the frame is doing in between.
  // Under an overlaid keyboard dock (ChatLayout with the platform's dock) the list keeps its frame — the screen down to
  // the window's safe bottom — and the dock writes the list's bottom content inset natively (everything of the list
  // its content covers): the visible height is the frame less the top AND that bottom (L1a's debugger: frame 874,
  // adjusted insets {116, 0, 176} at rest and {116, 0, 470} with the keyboard, before ChatLayout ended the frame at
  // the safe bottom), and a change of the dock's height is a change of the visible height, handled as a frame change is.
  // The bottom under the overlay, from the native side where it can be: the dock writes the list's `contentInset.bottom`
  // natively and every scroll event carries it (`insetFromEvent`; L1a's debugger: the dock view 142 where the dock's
  // JavaScript layout read ~82). A dock-height change invalidates the last read until the next event (the change
  // itself sends none for content that does not move); the dock's layout height stands in meanwhile and before the
  // first event.
  const insetFromEvent = React.useRef<number | null>(null);
  const adjustedTop = React.useRef(0);
  const candidateTop = React.useRef(0);
  const candidateTimer = React.useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  // Settle notices for anchored surfaces on the rows (an open message menu): one once a scroll has come to rest, so the
  // surface measures its row again and follows it. A scroll with no drag and no momentum events (a mouse wheel, a
  // focus scroll) ends when no scroll event came for a quiet interval. An outer container's notices pass through.
  const outerSettle = React.useContext(AnchorSettleContext);
  const ownSettle = useAnchorSettleSource();
  const settleTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const settleSource = React.useMemo<AnchorSettleSource>(
    () => ({
      subscribe: listener => {
        const own = ownSettle.source.subscribe(listener);
        const outer = outerSettle?.subscribe(listener);
        return () => {
          own();
          outer?.();
        };
      },
      isEntered: () => outerSettle?.isEntered() ?? true,
    }),
    [outerSettle, ownSettle.source],
  );
  const settleAfterQuiet = React.useCallback(() => {
    if (settleTimer.current !== null) {
      clearTimeout(settleTimer.current);
    }
    settleTimer.current = setTimeout(() => {
      settleTimer.current = null;
      ownSettle.notify();
    }, CHAT_LIST_REST_QUIET_MS);
  }, [ownSettle]);
  React.useEffect(
    () => () => {
      if (candidateTimer.current !== null) {
        clearTimeout(candidateTimer.current);
      }
      if (settleTimer.current !== null) {
        clearTimeout(settleTimer.current);
      }
    },
    [],
  );
  const dockHeight = layout?.overlay?.dockHeight ?? 0;
  // ChatLayout ends the overlaid list's frame at the window's safe bottom, so UIKit adds no bottom safe area of its own:
  // the adjusted bottom inset is the dock's write alone — the scroll events' `contentInset.bottom`; before the first
  // event, the dock's height above that safe bottom stands in.
  const windowBottom = useInsets().bottom;
  const adjustedBottom = React.useRef(0);
  adjustedBottom.current = layout?.overlay
    ? (insetFromEvent.current ?? Math.max(0, dockHeight - windowBottom))
    : 0;
  const [visibleHeight, setVisibleHeight] = React.useState<number | null>(null);
  const visibleHeightRef = React.useRef<number | null>(null);
  const frameHeight = React.useRef<number | null>(null);
  // The content's height as the scroll view last reported it (`onContentSizeChange`), null until the first report.
  const contentHeight = React.useRef<number | null>(null);
  // The visible height as committed: the short thread's container minimum (`visibleHeight`, the one prop that reads it).
  // The minimum shapes the layout only while the rows can fit — content no taller than the larger of the committed
  // minimum and the new one. A taller transcript lays out the same whatever the visible height is, so its changes (the
  // dock's inset on every frame of a keyboard change, which every frame's scroll event carries) stay in the ref and
  // commit nothing: a React commit per frame there was a full list render and a mount per frame (the iOS profile of an
  // interactive dismissal: 39–47 % main-thread busy, about half of it React Native's per-mount clipping walk over every
  // scroll view). A size report that shows the rows within reach of the minimum commits the current value
  // (`syncVisibleHeight`), so the container is never left at a stale minimum the rows would rest on.
  const committedVisible = React.useRef<number | null>(null);
  const commitVisibleHeight = React.useCallback((next: number) => {
    if (committedVisible.current === next) {
      return;
    }
    committedVisible.current = next;
    setVisibleHeight(next);
  }, []);
  const syncVisibleHeight = React.useCallback(() => {
    const next = visibleHeightRef.current;
    if (next === null) {
      return;
    }
    const committed = committedVisible.current;
    const content = contentHeight.current;
    if (
      committed !== null &&
      content !== null &&
      content > Math.max(committed, next) + 1
    ) {
      return;
    }
    commitVisibleHeight(next);
  }, [commitVisibleHeight]);
  const updateVisibleHeight = React.useCallback(() => {
    if (frameHeight.current === null) {
      return;
    }
    visibleHeightRef.current = Math.max(
      0,
      Math.round(
        frameHeight.current - adjustedTop.current - adjustedBottom.current,
      ),
    );
    syncVisibleHeight();
  }, [syncVisibleHeight]);
  // Whether the rows fit, decided at each size report against the container's minimum in effect then: a report equal
  // to that minimum means the rows are no taller than it. The verdict stands until the next report — through a frame
  // change, when the reported content is still the old container's height while the frame has already moved (judging
  // by the frame of the moment there pinned the rows out of a shrinking frame; L1a's keyboard-up row).
  const rowsFit = React.useRef(false);
  // The same verdict as state, for the one prop that depends on it: `maintainVisibleContentPosition` holds the first
  // visible row through content put above it (an older page, the rows above the first region) — rows that fit have
  // nothing above them, and the compensation would only move the offset when the bottom-anchored container's height
  // changes (a frame or a dock change: the rows' y moves with the container's end and the scroll view would shift the
  // offset by it, past the content's end — L1a's rest at offset 79 with a 642 content). Off while the rows fit.
  const [fits, setFits] = React.useState(false);
  const fitsCommitted = React.useRef(false);
  const judgeFit = React.useCallback((height: number) => {
    const min = visibleHeightRef.current ?? frameHeight.current;
    rowsFit.current = min !== null && height <= min + 1;
    // Set only when the verdict changes: the rows filling in as the reader scrolls report sizes every few frames.
    if (fitsCommitted.current === rowsFit.current) {
      return;
    }
    fitsCommitted.current = rowsFit.current;
    setFits(rowsFit.current);
  }, []);
  // A page of older messages loading (`scrollToTopAction`, which a fitting thread with a longer history can start —
  // its top is on screen): the compensation is on before the page lands, whatever the rows' fit, so the row the reader
  // sees keeps its place when the page is put above it.
  const [isLoadingOlder, setLoadingOlder] = React.useState(false);
  // … and on past the load: the page lands in the app's own commit, often the same one that would turn the spinner
  // off (the action resolves right after the app scheduled its data), and Fabric reads the prop in effect when the
  // commit mounts — so the hold is released only by the first size report after the load resolved (the page's), or a
  // frame later where none comes (nothing was added).
  const [holdForPrepend, setHoldForPrepend] = React.useState(false);
  const holdRelease = React.useRef<number | null>(null);
  React.useEffect(
    () => () => {
      if (holdRelease.current !== null) {
        cancelAnimationFrame(holdRelease.current);
      }
    },
    [],
  );
  const holdsFirstRow = !fits || isLoadingOlder || holdForPrepend;
  const show = React.useCallback(() => {
    revealFrame.current = null;
    if (revealCap.current !== null) {
      clearTimeout(revealCap.current);
    }
    revealCap.current = null;
    if (shown.current) {
      return;
    }
    shown.current = true;
    Animated.timing(opacity, {
      toValue: 1,
      duration: 1,
      useNativeDriver: USE_NATIVE_DRIVER,
    }).start();
  }, [opacity]);
  // The reveal lands one frame after the event that confirmed the end: the scroll event reports the offset the scroll
  // view has, but the frame on screen can still be the one drawn before the pin (iOS 27 showed the reveal's opacity a
  // frame ahead of the pinned offset: one frame ~85 pt low, L1a's rows); the frame after is the pinned one.
  const reveal = React.useCallback(() => {
    if (shown.current || revealFrame.current !== null) {
      return;
    }
    revealFrame.current = requestAnimationFrame(show);
  }, [show]);
  const armRevealCap = React.useCallback(() => {
    if (shown.current || revealCap.current !== null) {
      return;
    }
    revealCap.current = setTimeout(show, CHAT_LIST_REVEAL_CAP_MS);
  }, [show]);
  const armFitsRevealCap = React.useCallback(() => {
    if (shown.current) {
      return;
    }
    if (revealCap.current !== null) {
      clearTimeout(revealCap.current);
    }
    revealCap.current = setTimeout(show, CHAT_LIST_FITS_REVEAL_CAP_MS);
  }, [show]);
  // A frame change's settle: the keyboard curve animates the frame natively after the layout reported it, and a pin
  // past the frame's current bounds is clamped by the scroll view, so the end is pinned again once the curve is done.
  const frameSettle = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  React.useEffect(
    () => () => {
      if (revealCap.current !== null) {
        clearTimeout(revealCap.current);
      }
      if (revealFrame.current !== null) {
        cancelAnimationFrame(revealFrame.current);
      }
      if (frameSettle.current !== null) {
        clearTimeout(frameSettle.current);
      }
    },
    [],
  );
  const tail = CHAT_LIST_INITIAL_TAIL;
  // The index the list mounts at: fixed for the FlatList's lifetime (it reads it once; a later value would only warn).
  const mountIndex = React.useRef<number | undefined>(undefined);
  if (rows.length > 0 && mountIndex.current === undefined) {
    mountIndex.current = rows.length > tail ? rows.length - tail : 0;
  }
  const initialScrollIndex = mountIndex.current;
  const data = rows;

  // ---- The reader's position --------------------------------------------------------------------------------------------
  // At the latest until the reader drags away; only user-driven scroll events (a drag, its momentum, a keyboard focus
  // move between the rows) change it.
  const isAtLatest = React.useRef(true);
  const userScrolling = React.useRef(false);
  // Keyboard focus is on a view in the list. Focus events bubble from every row. The scroll view scrolls a focused row
  // into view with no drag. That scroll is the reader's, so it judges "at the latest" as a drag does. The list's own
  // follow scrolls judge nothing (`ownScrollAt`). With the focus outside the list, no scroll without a drag judges.
  const focusInside = React.useRef(false);
  // Keyboard focus on the newest row is at the latest. The focus scroll that brings that row into view can stop short
  // of the end, so the end test alone never passes.
  const focusedKey = React.useRef<string | null>(null);
  // The rows' keys as last committed (the rows Effect below writes them).
  const previousKeys = React.useRef<readonly string[]>(keys);
  const isNewestKey = React.useCallback(
    (key: string | null) =>
      key !== null &&
      key === previousKeys.current[previousKeys.current.length - 1],
    [],
  );
  // When the list last started its own scroll to the end, or null when none is in flight.
  const ownScrollAt = React.useRef<number | null>(null);
  const onBlurInside = React.useCallback(() => {
    focusInside.current = false;
    focusedKey.current = null;
  }, []);
  const reportScroll = layout?.reportScroll;
  const setAtLatest = React.useCallback(
    (next: boolean) => {
      if (next === isAtLatest.current) {
        return;
      }
      isAtLatest.current = next;
      reportScroll?.(next);
    },
    [reportScroll],
  );
  // A Tab walk back down the thread: the scroll view scrolls the newest row into view before its focus event.
  const onRowFocus = React.useCallback(
    (key: string) => {
      focusedKey.current = key;
      if (isNewestKey(key) && shown.current) {
        setAtLatest(true);
      }
    },
    [isNewestKey, setAtLatest],
  );
  // The reader's drag ended in a fling that is still moving (`momentum`), and whether a pin was passed over while the
  // reader held the scroll — the finger or its fling, `userScrolling` (made once the scroll rests at the latest:
  // `followSkipped`).
  const momentum = React.useRef(false);
  const skippedPin = React.useRef(false);
  const followSkippedRef = React.useRef<() => void>(() => undefined);
  const onScrollBeginDrag = React.useCallback(() => {
    userScrolling.current = true;
    // A finger that catches a fling ends it: UIKit sends no momentum end then, and a stale flag would keep this drag's
    // end (without momentum) from closing the reader's scroll.
    momentum.current = false;
    // A drag ends the list's own scroll to the end, if one is in flight.
    ownScrollAt.current = null;
    // The reader takes over: the rows above render as they move (FlatList's default window from here).
    setWindowed(true);
  }, []);
  const lastOffset = React.useRef<number | null>(null);
  // Whether any of the newest row is on screen: its top is above the frame's bottom. A scroll with no drag can leave the
  // focus on the row. Once the row leaves the screen, the reader has scrolled away.
  const newestRowInView = React.useCallback(
    (event: NativeScrollEvent): boolean => {
      const rowsMetrics = metrics.current;
      const count = previousKeys.current.length;
      if (rowsMetrics === null || count === 0) {
        return false;
      }
      const top = rowsMetrics.layout(count - 1).offset;
      return top < event.contentOffset.y + event.layoutMeasurement.height;
    },
    [],
  );
  // Whether a scroll event belongs to the list's own scroll to the end. An animated follow sends an event per frame
  // short of the end. The scroll is done when an event reaches the end or the time is over.
  const ownScrollInFlight = React.useCallback((event: NativeScrollEvent) => {
    const at = ownScrollAt.current;
    if (at === null) {
      return false;
    }
    if (isAtEnd(event, 1) || Date.now() - at > CHAT_LIST_OWN_SCROLL_MS) {
      ownScrollAt.current = null;
      return isAtEnd(event, 1);
    }
    return true;
  }, []);
  // A focus scroll that leaves an older row short of the end stops following. Then a later pin cannot take that row
  // back under the bars drawn over the list.
  const focusScrollAtLatest = React.useCallback(
    (event: NativeScrollEvent): boolean =>
      isNewestKey(focusedKey.current)
        ? isAtEnd(event) || newestRowInView(event)
        : isAtEnd(event, 1),
    [isNewestKey, newestRowInView],
  );
  const lastScroll = React.useRef<NativeScrollEvent | null>(null);
  // The scroll that brings the focused row into view can come just before the focus event. That scroll is judged
  // here, also on a move between rows (each blur comes first). Android's focus reveal makes such a scroll. While the
  // list's own scroll to the end is in flight, its own events close it.
  const onFocusInside = React.useCallback(() => {
    const entering = !focusInside.current;
    focusInside.current = true;
    const last = lastScroll.current;
    if (
      entering &&
      last !== null &&
      shown.current &&
      !userScrolling.current &&
      ownScrollAt.current === null
    ) {
      setAtLatest(focusScrollAtLatest(last));
    }
  }, [focusScrollAtLatest, setAtLatest]);
  const olderRowFocused = React.useCallback(
    (): boolean =>
      focusInside.current &&
      focusedKey.current !== null &&
      !isNewestKey(focusedKey.current),
    [isNewestKey],
  );
  // "At the latest" where the reader's drag or fling rests. With keyboard focus on an older row (it entered before or
  // during that scroll), only the very end counts, as for a focus scroll.
  const readerScrollAtLatest = React.useCallback(
    (event: NativeScrollEvent): boolean =>
      olderRowFocused() ? isAtEnd(event, 1) : isAtEnd(event),
    [olderRowFocused],
  );
  const lastInsetBottom = React.useRef(0);
  const onScroll = React.useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      settleAfterQuiet();
      const y = event.nativeEvent.contentOffset.y;
      lastOffset.current = y;
      lastScroll.current = event.nativeEvent;
      lastInsetBottom.current = event.nativeEvent.contentInset?.bottom ?? 0;
      if (
        layout?.overlay &&
        !userScrolling.current &&
        Math.abs(lastInsetBottom.current - (insetFromEvent.current ?? -1)) > 0.5
      ) {
        // The dock's native inset, as written: the bottom of the visible height.
        insetFromEvent.current = lastInsetBottom.current;
        adjustedBottom.current = insetFromEvent.current;
        updateVisibleHeight();
      }
      if (!userScrolling.current && y < -0.5) {
        // UIKit's rest below a system bar: the adjusted top inset, the one way it reaches JavaScript. UIKit sets the
        // rest once (one event), while a bounce back from a pull-down sends a new offset every frame: the value is
        // taken when it has stood for a frame with no other event (the bounce keeps re-arming; its final rest counts —
        // every event re-arms, the one back at the known rest included, so no mid-bounce value is left to fire).
        candidateTop.current = -y;
        if (candidateTimer.current !== null) {
          clearTimeout(candidateTimer.current);
        }
        candidateTimer.current = setTimeout(() => {
          candidateTimer.current = null;
          if (Math.abs(candidateTop.current - adjustedTop.current) <= 0.5) {
            return;
          }
          adjustedTop.current = candidateTop.current;
          updateVisibleHeight();
        }, CHAT_LIST_REST_QUIET_MS);
      }
      // The mount's pin landed: the newest row's bottom is at the frame's bottom — show the list. A thread that fits
      // shows once its rest is known (this event), on the frame after the container took the visible height.
      if (!shown.current && laidOut.current) {
        if (rowsFit.current) {
          reveal();
        } else if (isAtEnd(event.nativeEvent, 1)) {
          reveal();
        }
      }
      if (!userScrolling.current) {
        // Read first: an event at the end closes the list's own scroll whatever the focus does.
        const own = ownScrollInFlight(event.nativeEvent);
        if (focusInside.current && shown.current && !own) {
          setAtLatest(focusScrollAtLatest(event.nativeEvent));
        }
        return;
      }
      // With keyboard focus on an older row, the reader's drag or fling turns following on only where it rests, so the
      // button does not hide and show again on the way. A frame that leaves the very end turns it off at once, so a
      // message that arrives meanwhile lights "New messages".
      if (!olderRowFocused()) {
        setAtLatest(isAtEnd(event.nativeEvent));
      } else if (!isAtEnd(event.nativeEvent, 1)) {
        setAtLatest(false);
      }
    },
    [
      focusScrollAtLatest,
      layout?.overlay,
      olderRowFocused,
      ownScrollInFlight,
      reveal,
      setAtLatest,
      settleAfterQuiet,
      updateVisibleHeight,
    ],
  );
  const onScrollEnd = React.useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (!userScrolling.current) {
        return;
      }
      setAtLatest(readerScrollAtLatest(event.nativeEvent));
      userScrolling.current = false;
      followSkippedRef.current();
    },
    [readerScrollAtLatest, setAtLatest],
  );
  // A drag that ends with momentum keeps the user's scroll open until the momentum ends; one without it closes here.
  const onMomentumScrollBegin = React.useCallback(() => {
    momentum.current = true;
  }, []);
  const onScrollEndDrag = React.useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (momentum.current) {
        return;
      }
      // Momentum, when it comes, begins after this event; give it a frame before closing the user's scroll.
      setAtLatest(readerScrollAtLatest(event.nativeEvent));
      requestAnimationFrame(() => {
        if (momentum.current) {
          return;
        }
        userScrolling.current = false;
        followSkippedRef.current();
      });
    },
    [readerScrollAtLatest, setAtLatest],
  );
  const onMomentumScrollEnd = React.useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      momentum.current = false;
      onScrollEnd(event);
    },
    [onScrollEnd],
  );

  // ---- Following the end -------------------------------------------------------------------------------------------------
  // The end under an overlaid dock: the scroll view's own `scrollToEnd` (native: the live content size plus its bottom
  // content inset — the dock's, covering the composer and the keyboard — so the last row lands above the composer). Both
  // FlatList's `scrollToEnd` (JavaScript arithmetic over cell metrics) and an offset computed from the reported sizes
  // count neither the inset nor the padding, and would park the last row under the composer. In flow, FlatList's.
  const listScrollToEnd = React.useCallback(
    (options: {animated: boolean}) => {
      const list = listRef.current;
      if (!list) {
        return;
      }
      if (layout?.overlay) {
        const responder = (
          list as unknown as {
            getScrollResponder?: () => {
              scrollToEnd?: (o: {animated: boolean}) => void;
            } | null;
          }
        ).getScrollResponder?.();
        if (responder?.scrollToEnd) {
          responder.scrollToEnd(options);
          return;
        }
      }
      list.scrollToEnd(options);
    },
    [layout?.overlay],
  );
  // The end, from the sizes the scroll view reported (`onContentSizeChange`, `onLayout`): the newest row's bottom at the
  // frame's bottom. Computed from the report that caused it, never from FlatList's own cell metrics — those arrive as
  // separate layout events and lag the content size by a frame while FlatList's batches render rows above (the first
  // device round showed a 2-frame dip from `scrollToEnd` landing on the stale metrics, then correcting; the second a
  // 1.5 s walk through history from a first pin made before the frame was known). Both numbers, or no pin.
  // A pin asked for before the frame's first layout report (the two reports of one layout pass arrive in either order):
  // done when the frame comes, in the same pass.
  const pinAwaitingFrame = React.useRef(false);
  const pinAwaitingSize = React.useRef(false);
  const pinToEnd = React.useCallback(
    (withAnimation: boolean) => {
      // The reader holds the scroll — a finger on the list, or the fling it let go with: no pin, from any caller (a size
      // report, a frame or dock change and its settle). A scroll command there stops the fling and snaps the transcript
      // back (the dock's height landing ~60–80 ms after an interactive dismissal's release, while the reader flings).
      // The pin passed over is made once the scroll rests, if the reader is still at the latest (`followSkipped`).
      if (userScrolling.current) {
        skippedPin.current = true;
        return;
      }
      const withMotion = withAnimation && animated;
      // Before the first size report nothing is known: the report does the pin (a blind scrollToEnd lands at 0 for a
      // short thread, which the fits rule below would then never correct).
      if (contentHeight.current === null) {
        pinAwaitingSize.current = true;
        return;
      }
      if (frameHeight.current === null) {
        pinAwaitingFrame.current = true;
        return;
      }
      if (rowsFit.current || contentHeight.current <= frameHeight.current) {
        // Rows that fit the visible height: nothing to pin, and no scroll either, from any caller (a size report, a
        // frame change and its settle, the layout's button) — the scroll view rests where its own adjustment puts it
        // (below a system bar that is −adjustedTop, which a scroll to 0, FlatList's or the native scrollToEnd's answer
        // for short content, would undo and which no scroll command can reach back: the content under the bar and a
        // gap above the composer). Content no taller than the frame but taller than the visible
        // height has its true end at a negative offset React Native's scroll commands clamp away (the set inset, not
        // the adjusted one): left where it is too. Shown once the rest is known (the scroll event UIKit's adjustment
        // sends), or after a short cap where no adjustment applies.
        if (!shown.current && laidOut.current) {
          armFitsRevealCap();
        }
        return;
      }
      // A pin that moves the list opens the own-scroll window; a re-pin already at the end sends no scroll event, so
      // it opens none (a focus step right after it is the reader's).
      const target =
        contentHeight.current - frameHeight.current + lastInsetBottom.current;
      if (
        lastOffset.current === null ||
        Math.abs(lastOffset.current - target) > 1
      ) {
        ownScrollAt.current = Date.now();
      }
      if (layout?.overlay) {
        // Under the overlaid dock the end includes the dock's native bottom inset, which only the scroll view knows:
        // its own scrollToEnd (the live content size plus the inset, no cell metrics).
        listScrollToEnd({animated: withMotion});
      } else {
        listRef.current?.scrollToOffset({
          offset: contentHeight.current - frameHeight.current,
          animated: withMotion,
        });
      }
    },
    [animated, armFitsRevealCap, layout?.overlay, listScrollToEnd],
  );
  // A size change that may lie above the visible rows (a row filling in or measured above, an older page, an estimate
  // corrected) is the scroll view's to compensate: `maintainVisibleContentPosition` moves the offset by the same
  // amount, one frame after the change on Fabric. Pinning in the same pass would land first and be moved again by that
  // compensation — then a scroll event, a window update, another size report: a loop that kept the main thread busy
  // for 0.5–1.2 s in the scaling lab (short rows, so the first region did not fill the frame and rows kept filling in
  // above). So such a change is followed on the next frame, and only if the compensation did not already leave the
  // offset at the end (a row below growing — an image loading taller — still gets its pin).
  const deferredPin = React.useRef<number | null>(null);
  const pinToEndNextFrame = React.useCallback(() => {
    if (deferredPin.current !== null) {
      return;
    }
    deferredPin.current = requestAnimationFrame(() => {
      deferredPin.current = null;
      if (userScrolling.current) {
        skippedPin.current = true;
        return;
      }
      if (
        !isAtLatest.current ||
        contentHeight.current === null ||
        frameHeight.current === null
      ) {
        return;
      }
      // The end, with the bottom content inset the last scroll event carried (the dock's, under an overlaid dock).
      const target = Math.max(
        0,
        contentHeight.current - frameHeight.current + lastInsetBottom.current,
      );
      if (
        lastOffset.current !== null &&
        Math.abs(lastOffset.current - target) <= 1
      ) {
        return;
      }
      pinToEnd(false);
    });
  }, [pinToEnd]);
  React.useEffect(
    () => () => {
      if (deferredPin.current !== null) {
        cancelAnimationFrame(deferredPin.current);
      }
    },
    [],
  );
  // The scroll came to rest after a drag (and its fling): a pin the finger held off is made now, if the reader is at the
  // latest (the same next-frame follow, which does nothing when the offset is already at the end).
  followSkippedRef.current = () => {
    if (!skippedPin.current) {
      return;
    }
    skippedPin.current = false;
    if (isAtLatest.current) {
      pinToEndNextFrame();
    }
  };
  // The layout's button: the list's own scroll to the end, so its scroll events judge nothing.
  const scrollToLatest = React.useCallback(() => {
    ownScrollAt.current = Date.now();
    listScrollToEnd({animated});
    setAtLatest(true);
  }, [animated, listScrollToEnd, setAtLatest]);
  const registerList = layout?.registerList;
  React.useEffect(() => {
    if (!registerList) {
      return undefined;
    }
    registerList({scrollToLatest});
    return () => registerList(null);
  }, [registerList, scrollToLatest]);

  // Rows changed: an append follows (or lights the button), a prepend keeps the place, a stream step follows.
  const change = React.useRef<'append' | 'prepend' | 'same' | 'replaced'>(
    'same',
  );
  const reportAdded = layout?.reportAdded;
  React.useEffect(() => {
    const kind = classifyRows(previousKeys.current, keys);
    previousKeys.current = keys;
    change.current = kind;
    if (kind === 'append' && !isAtLatest.current) {
      reportAdded?.();
    }
    // A replaced thread starts at the end again, as a mount does.
    if (kind === 'replaced' && laidOut.current) {
      // The new thread's size report pins the end (or nothing, for one that fits) from its own sizes; until it comes
      // the previous thread's height is no measure of anything (a pin in between waits for the report).
      contentHeight.current = null;
      isAtLatest.current = true;
      reportScroll?.(true);
    }
  });
  const rowCount = rows.length;
  // Size reports while the reader is at the latest pin the end: a new row's or a streaming row's size in the same pass
  // (growth at the bottom; an append with animation; a streaming reply's several reports a frame coalesce on the native
  // side), any other change of the same rows on the next frame (it may lie above the visible rows, where the scroll
  // view's own compensation lands first — see pinToEndNextFrame); an older page joining is the scroll view's alone.
  const onContentSizeChange = React.useCallback(
    (_width: number, height: number) => {
      contentHeight.current = height;
      syncVisibleHeight();
      judgeFit(height);
      if (holdRelease.current !== null) {
        // The size report after a load of older messages: the page (if any) is in; the hold has done its work.
        cancelAnimationFrame(holdRelease.current);
        holdRelease.current = null;
        setHoldForPrepend(false);
      }
      if (pinAwaitingSize.current) {
        pinAwaitingSize.current = false;
        pinToEnd(false);
      }
      if (!laidOut.current) {
        // The tail is laid out: to the end (the list's own initial-index scroll lands at the tail's first row; this one
        // lands at the newest); the reveal follows when a scroll event shows the end. Settled at once: a short thread's
        // first append and its load-older never wait for a size change that may not come.
        laidOut.current = true;
        settled.current = true;
        pinToEnd(false);
        armRevealCap();
        return;
      }
      if (!isAtLatest.current) {
        return;
      }
      // The reader holds the scroll (the finger, or the fling it let go with): a size report pins nothing. The first drag
      // after opening widens the render window, so the rows filling in above report sizes while the drag's first scroll
      // events are still within the "at the latest" threshold (the touch slop eats most of the first move); a pin from
      // those reports put the list back at its end under the finger, which on Android ate the whole first drag (build
      // 83), and a pin during the fling stops it. The reader's own scroll events decide "at the latest" as the scroll
      // goes on; a pin passed over here is made once the scroll comes to rest at the latest (`followSkipped`).
      if (userScrolling.current) {
        skippedPin.current = true;
        return;
      }
      if (change.current === 'prepend') {
        return;
      }
      if (change.current === 'replaced') {
        // Another thread: at its end from its first report, as a mount.
        change.current = 'same';
        pinToEnd(false);
        return;
      }
      if (change.current === 'append') {
        // A new newest row: its height is the change, at the bottom — followed now, with animation.
        change.current = 'same';
        pinToEnd(true);
        return;
      }
      // The same rows: a streaming reply grows at the bottom (followed now); anything else may be above (next frame).
      if (isStreaming) {
        pinToEnd(false);
      } else {
        pinToEndNextFrame();
      }
    },
    [
      armRevealCap,
      isStreaming,
      judgeFit,
      pinToEnd,
      pinToEndNextFrame,
      syncVisibleHeight,
    ],
  );
  // The list's own scroll to the initial index could not find the row's frame (its cells not yet measured): the end
  // is where the mount goes anyway.
  const onScrollToIndexFailed = React.useCallback(
    () => pinToEnd(false),
    [pinToEnd],
  );
  // A thread emptied (rows → 0) unmounts the list; the next rows mount at the end again, tail-first.
  React.useEffect(() => {
    if (rowCount > 0) {
      return;
    }
    if (revealCap.current !== null) {
      clearTimeout(revealCap.current);
    }
    if (revealFrame.current !== null) {
      cancelAnimationFrame(revealFrame.current);
    }
    if (frameSettle.current !== null) {
      clearTimeout(frameSettle.current);
    }
    revealCap.current = null;
    revealFrame.current = null;
    frameSettle.current = null;
    if (deferredPin.current !== null) {
      cancelAnimationFrame(deferredPin.current);
    }
    deferredPin.current = null;
    pinAwaitingFrame.current = false;
    pinAwaitingSize.current = false;
    userScrolling.current = false;
    momentum.current = false;
    skippedPin.current = false;
    contentHeight.current = null;
    lastOffset.current = null;
    adjustedTop.current = 0;
    candidateTop.current = 0;
    insetFromEvent.current = null;
    if (candidateTimer.current !== null) {
      clearTimeout(candidateTimer.current);
    }
    candidateTimer.current = null;
    rowsFit.current = false;
    fitsCommitted.current = false;
    setFits(false);
    updateVisibleHeight();
    settled.current = false;
    laidOut.current = false;
    shown.current = false;
    mountIndex.current = undefined;
    opacity.setValue(0);
    setWindowed(false);
  }, [rowCount, opacity, updateVisibleHeight]);
  // A status-bar tap scrolls a scroll view to its top (iOS `scrollsToTop`): the reader left the latest.
  const onScrollToTop = React.useCallback(
    () => setAtLatest(false),
    [setAtLatest],
  );
  // The frame under the list changed (the composer grew, the keyboard rose or fell, a drawer opened): the newest row stays
  // in view by pinning the end, without animation, in the pass that reported the layout.
  // The visible region changed under the newest rows (the frame: the composer grew, the keyboard rose or fell in the
  // in-flow layout, a drawer; or the overlaid dock's height, the bottom inset it writes): the newest row stays in view.
  const followVisibleChange = React.useCallback(() => {
    if (!isAtLatest.current) {
      return;
    }
    // Rows that fit (judged at their last size report against the container's minimum then, whatever the frame is doing
    // right now): the container's minimum follows the visible height on its own and the scroll view keeps the rest —
    // nothing to scroll (a pin in this transient left a short thread's rows below the shrunken frame, L1a's keyboard-up
    // row; a scroll to 0 would undo the rest below a system bar). Taller content: the end, now and
    // again once the keyboard curve is done (the frame or the dock animates natively after the report, and a pin past
    // the current bounds is clamped; the curve's duration where the keyboard event carried one).
    if (rowsFit.current) {
      return;
    }
    pinToEnd(false);
    if (frameSettle.current !== null) {
      clearTimeout(frameSettle.current);
    }
    const curve = keyboardFrame().duration;
    frameSettle.current = setTimeout(
      () => {
        frameSettle.current = null;
        if (isAtLatest.current) {
          pinToEnd(false);
        }
      },
      (curve > 0 ? curve : CHAT_LIST_FRAME_SETTLE_MS) +
        CHAT_LIST_SCROLL_THROTTLE,
    );
  }, [pinToEnd]);
  const onLayout = React.useCallback(
    (event: LayoutChangeEvent) => {
      const height = event.nativeEvent.layout.height;
      const previous = frameHeight.current;
      frameHeight.current = height;
      updateVisibleHeight();
      if (previous === null) {
        if (pinAwaitingFrame.current) {
          pinAwaitingFrame.current = false;
          pinToEnd(false);
        }
        return;
      }
      if (previous === height) {
        return;
      }
      followVisibleChange();
    },
    [followVisibleChange, pinToEnd, updateVisibleHeight],
  );
  // The overlaid dock's height changed (the keyboard, the composer growing): the bottom inset it writes moved the
  // visible region — the same follow as a frame change (the dock's inset write is native and sends no scroll event).
  const lastDockHeight = React.useRef(dockHeight);
  React.useEffect(() => {
    if (lastDockHeight.current !== dockHeight) {
      // The dock moved: the inset a scroll event last carried is stale until the next one; the layout height stands in.
      insetFromEvent.current = null;
      adjustedBottom.current = layout?.overlay
        ? Math.max(0, dockHeight - windowBottom)
        : 0;
    }
    updateVisibleHeight();
    if (lastDockHeight.current === dockHeight) {
      return;
    }
    const first = lastDockHeight.current === 0 && frameHeight.current === null;
    lastDockHeight.current = dockHeight;
    if (first) {
      return;
    }
    followVisibleChange();
  }, [
    dockHeight,
    windowBottom,
    layout?.overlay,
    followVisibleChange,
    updateVisibleHeight,
  ]);

  // ---- scrollToTopAction ------------------------------------------------------------------------------------------------
  // Reaching the top loads older messages. One load at a time; a spinner above the first row while it runs; never from
  // the mount-at-end scroll (armed once the full list's size settled).
  const loading = React.useRef(false);
  const mounted = React.useRef(true);
  React.useEffect(
    () => () => {
      mounted.current = false;
    },
    [],
  );
  const onStartReached = React.useCallback(() => {
    if (!scrollToTopAction || loading.current || !settled.current) {
      return;
    }
    loading.current = true;
    setLoadingOlder(true);
    setHoldForPrepend(true);
    const done = () => {
      loading.current = false;
      if (!mounted.current) {
        return;
      }
      setLoadingOlder(false);
      // Released by the next size report (the page landing), or a frame later when none comes.
      if (holdRelease.current !== null) {
        cancelAnimationFrame(holdRelease.current);
      }
      holdRelease.current = requestAnimationFrame(() => {
        holdRelease.current = null;
        if (mounted.current) {
          setHoldForPrepend(false);
        }
      });
    };
    scrollToTopAction().then(done, done);
  }, [scrollToTopAction]);

  // ---- The finished reply, announced once ----------------------------------------------------------------------------------
  // (see the file comment): when a stream ends, and when an assistant reply arrives already complete (a new newest row
  // while not streaming, reported by its ChatMessage). Read through refs so each trigger uses the rows and words of the
  // render it happened in.
  const newestKey = keys.length ? keys[keys.length - 1]! : null;
  const completion = React.useRef({
    rows,
    isStreaming,
    announceOnComplete,
    fallback: strings.responseComplete,
    newestKey,
  });
  completion.current = {
    rows,
    isStreaming,
    announceOnComplete,
    fallback: strings.responseComplete,
    newestKey,
  };
  const [liveWords, setLiveWords] = React.useState('');
  const announce = React.useCallback((ownWords: string) => {
    const {announceOnComplete: words, fallback} = completion.current;
    if (words === false) {
      return;
    }
    const spoken = typeof words === 'string' ? words : ownWords || fallback;
    if (spoken === '') {
      return;
    }
    if (Platform.select({android: true, default: false})) {
      setLiveWords(spoken);
    } else {
      announcePolite(spoken);
    }
  }, []);
  const wasStreaming = React.useRef(isStreaming);
  React.useEffect(() => {
    const was = wasStreaming.current;
    wasStreaming.current = isStreaming;
    if (!was || isStreaming) {
      return;
    }
    const current = completion.current.rows;
    announce(spokenWords(current[current.length - 1]));
  }, [isStreaming, announce]);
  // The newest row's key as of the last commit: a ChatMessage reporting from a cell whose key differs is a new arrival
  // (a newest row remounted by the list's virtualization is not). Child effects run before this one in a commit.
  const committedNewest = React.useRef<string | null | undefined>(undefined);
  React.useEffect(() => {
    committedNewest.current = completion.current.newestKey;
  });
  const reportArrival = React.useCallback(
    (sender: string, words: string) => {
      const {newestKey: latest, isStreaming: streaming} = completion.current;
      const before = committedNewest.current;
      if (
        before === undefined ||
        latest === before ||
        streaming ||
        sender !== 'assistant'
      ) {
        return;
      }
      announce(words);
    },
    [announce],
  );

  const listValue = React.useMemo<ChatListValue>(
    () => ({density, isStreaming, reportArrival}),
    [density, isStreaming, reportArrival],
  );
  const rowGap = spaceValue(a, gap ?? CHAT_LIST_DENSITY_GAP[density]);
  const lastIndex = data.length - 1;
  const renderItem = React.useCallback(
    ({item, index}: ListRenderItemInfo<React.ReactElement>) => (
      <ChatRowContext.Provider value={index === lastIndex ? LATEST : EARLIER}>
        {item}
      </ChatRowContext.Provider>
    ),
    [lastIndex],
  );

  // The header shows only while older messages load; its height is the last one it reported.
  if (!isLoadingOlder) {
    headerHeight.current = 0;
  }
  metrics.current.setBase(rowsTop + headerHeight.current);
  const baseProps = baseTargetProps(base);
  return (
    <View
      {...baseProps}
      accessibilityState={{busy: isStreaming}}
      style={[s.frame, baseProps.style]}>
      {Platform.select({android: true, default: false}) ? (
        <View
          accessibilityLiveRegion="polite"
          pointerEvents="none"
          {...(base.id !== undefined ? {testID: `${base.id}-live`} : null)}>
          <VisuallyHidden>{liveWords}</VisuallyHidden>
        </View>
      ) : null}
      <ChatListContext.Provider value={listValue}>
        <AnchorSettleContext.Provider value={settleSource}>
          <RowMetricsContext.Provider value={recordRow}>
            <RowFocusContext.Provider value={onRowFocus}>
              <RowGapContext.Provider value={rowGap}>
                {rows.length === 0 ? (
                  isRenderable(emptyState) ? (
                    <View style={s.empty}>{emptyState}</View>
                  ) : null
                ) : (
                  <OwnScroller>
                    <Animated.FlatList
                      ref={listRef}
                      // Transparent until the mount's scroll to the end landed (one frame; the rows are already in place, so a
                      // screen reader that reaches them in that frame reads the right row), then shown on the native driver.
                      style={[s.list, {opacity}]}
                      data={data}
                      // The first render region is the tail: from the initial index, the newest rows. Both are read once.
                      initialNumToRender={tail}
                      // Offsets from the measured cells (MeasuredCell reports each cell's height); rows never laid out (the
                      // region above the first one at mount) are assumed CHAT_LIST_ROW_ESTIMATE tall, so the leading region
                      // has its room from the first commit, and the offsets FlatList reasons over follow the real layout.
                      getItemLayout={itemLayout}
                      CellRendererComponent={MeasuredCell}
                      {...(windowed
                        ? null
                        : {windowSize: CHAT_LIST_OPEN_WINDOW})}
                      {...(initialScrollIndex !== undefined &&
                      initialScrollIndex > 0
                        ? {initialScrollIndex}
                        : null)}
                      onScrollToIndexFailed={onScrollToIndexFailed}
                      keyboardDismissMode={keyboardDismissMode}
                      {...KEYBOARD_PERSIST_TAPS}
                      {...(renderScrollComponent
                        ? {renderScrollComponent}
                        : null)}
                      keyExtractor={keyOf}
                      renderItem={renderItem}
                      ItemSeparatorComponent={RowGap}
                      contentContainerStyle={[
                        s.content,
                        s.pad[density],
                        align === 'bottom' && [
                          s.alignBottomRows,
                          visibleHeight === null
                            ? null
                            : {minHeight: visibleHeight},
                        ],
                        overlayPadding,
                      ]}
                      // Rows put above the first visible one (older messages loaded, the tail's earlier rows at mount) keep it in
                      // place; the list's own end-following is the follow logic above, so no autoscroll threshold here. From
                      // the second child: the native scroll views anchor on the first CONTENT CHILD from this index whose bottom
                      // is past the offset, and VirtualizedList's leading spacer (the unrendered rows above the window) is the
                      // first child whenever the window does not start at the first row. A spacer anchor never moves (rows
                      // render into it, its top stays), so the rows filling in above went uncompensated: on the reader's first
                      // drag, which reveals the spacer at once, the transcript jumped by the rows' measured-minus-assumed
                      // height (iOS: 131 pt, the newest row left behind the composer after dragging back). From index 1 the
                      // anchor is the first rendered row; with no spacer (the window at the first row) it is the second row,
                      // which moves with everything put above the first.
                      {...(holdsFirstRow
                        ? {
                            maintainVisibleContentPosition: {
                              minIndexForVisible: 1,
                            },
                          }
                        : null)}
                      onLayout={onLayout}
                      onContentSizeChange={onContentSizeChange}
                      onScroll={onScroll}
                      onFocus={onFocusInside}
                      onBlur={onBlurInside}
                      onScrollBeginDrag={onScrollBeginDrag}
                      onScrollEndDrag={onScrollEndDrag}
                      onMomentumScrollBegin={onMomentumScrollBegin}
                      onMomentumScrollEnd={onMomentumScrollEnd}
                      onScrollToTop={onScrollToTop}
                      scrollEventThrottle={CHAT_LIST_SCROLL_THROTTLE}
                      onStartReached={onStartReached}
                      onStartReachedThreshold={
                        CHAT_LIST_START_REACHED_THRESHOLD
                      }
                      ListHeaderComponent={
                        isLoadingOlder ? (
                          <View style={s.loading} onLayout={onHeaderLayout}>
                            <Spinner size="sm" label={strings.loading} />
                          </View>
                        ) : undefined
                      }
                    />
                  </OwnScroller>
                )}
              </RowGapContext.Provider>
            </RowFocusContext.Provider>
          </RowMetricsContext.Provider>
        </AnchorSettleContext.Provider>
      </ChatListContext.Provider>
    </View>
  );
}

ChatMessageList.astryxPart = 'ChatMessageList';
