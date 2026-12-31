// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The chrome scroll source: one per screen, router-free. A screen's scroll view feeds it; its
 * header (collapse, scroll edge) and tab bar (minimize, hide on scroll) read it. Any ScrollView, FlatList or SectionList
 * can feed one, with any router or none:
 *
 *   const scroll = useChromeScroll();
 *   <ChromeScrollProvider source={scroll}>
 *     <Animated.FlatList {...scroll.scrollProps} … />     // or <FlatList ref={scroll.scrollViewRef} … /> (any scroll view)
 *     <AppHeader … />                                         // reads the same source from the provider
 *   </ChromeScrollProvider>
 *
 * `scrollY` follows the content offset on the native driver (no JavaScript per frame). Two ways to feed it, one per
 * scroll view:
 *   - an Animated scroll view (Animated.ScrollView / FlatList): spread `scrollProps` (its `onScroll` is an Animated
 *     native event, which a plain ScrollView cannot take);
 *   - any scroll view (a plain ScrollView, FlatList, SectionList): `ref={scroll.scrollViewRef}` maps its native scroll
 *     event onto the value (Animated.attachNativeEvent), plus `{...scroll.boundsProps}` for its size.
 * One scroll view feeds a source at a time: a second one attached replaces the first (a development warning says so), and
 * the value starts at the new scroll view's own offset when it is known, else at 0. The direction ('up' / 'down', past a slop) and whether the list is at its top are
 * JavaScript state, only while something subscribes (`useChromeScrollState`), and change only at a turn; a bounce past
 * the bottom of the content (its size from `boundsProps`) is not a turn.
 *
 * Keys: chrome a router draws outside the screen's tree (a navigator's header and tab bar) finds the screen's source
 * by the route's key, `useChromeScroll({key: route.key})`, the same key the screen's scroll view uses. The library
 * imports no router; a router passes its route key (the navigation package's ScreenScroll does).
 */
import React from 'react';
import {Animated, Platform, findNodeHandle} from 'react-native';
import type {
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollViewProps,
} from 'react-native';
import {
  AnchorSettleContext,
  composeSettleSource,
} from '../internal/anchorSettle';
import {USE_NATIVE_DRIVER, keepAlive} from '../internal/nativeDriver';
import {flushNativeAnimatedOps} from './internal/nativeAnimatedFlush';
import {nativeTagOf, scrollHostOf} from '../../platform/src/nativeEvent';
import {ChromeScrollContext} from '../internal/chromeScrollReveal';
import {REVEAL_MARGIN, REVEAL_SETTLE_MS, revealShift} from './keyboardReveal';
import {
  cancelRevealSettle,
  revealViewKey,
  readPageOffset,
  revealScrollEnded,
  revealTopOf,
  revealStillMissing,
  revealVisibleTop,
  setRevealAbove,
  setRevealRoom,
  settleOffset,
} from '../internal/revealAbove';
import {
  CHROME_SCROLL_HOLD_MAX_MS,
  CHROME_SCROLL_REST_MS,
  setChromeScrollRest,
  subscribeChromeScrollRest,
} from './internal/chromeScrollRest';

export type ChromeScrollDirection = 'up' | 'down';

/** How long a reveal waits for the content to take its added room before it scrolls anyway. */
const REVEAL_ROOM_WAIT_MS = 250;

export interface ChromeScrollState {
  /** The last direction the content moved past the slop; `up` before any scroll. */
  readonly direction: ChromeScrollDirection;
  /** The list is at (or pulled past) its top. */
  readonly isAtTop: boolean;
}

/**
 * The scroll view's size reports, for the direction's bottom bound (they fire on layout and content changes only), and
 * its touch, drag and momentum reports, for when the scroll comes to rest (the drawn tab bar's hide-on-scroll settles
 * then). The touch reports cover a drag that Android's scroll view starts without a drag report. Each handler takes
 * React Native's event, as ScrollView's own does, so a scroll view's handler can call it with its event.
 */
export interface ChromeScrollBoundsProps {
  readonly onLayout: (event: LayoutChangeEvent) => void;
  readonly onContentSizeChange: (width: number, height: number) => void;
  readonly onTouchStart?: NonNullable<ScrollViewProps['onTouchStart']>;
  readonly onTouchEnd?: NonNullable<ScrollViewProps['onTouchEnd']>;
  readonly onTouchCancel?: NonNullable<ScrollViewProps['onTouchCancel']>;
  readonly onScrollBeginDrag?: NonNullable<
    ScrollViewProps['onScrollBeginDrag']
  >;
  readonly onScrollEndDrag?: NonNullable<ScrollViewProps['onScrollEndDrag']>;
  readonly onMomentumScrollBegin?: NonNullable<
    ScrollViewProps['onMomentumScrollBegin']
  >;
  readonly onMomentumScrollEnd?: NonNullable<
    ScrollViewProps['onMomentumScrollEnd']
  >;
}

/** Props for an Animated scroll view (`onScroll` is an Animated native event: not for a plain ScrollView). */
export interface ChromeScrollProps extends ChromeScrollBoundsProps {
  readonly onScroll: (...args: unknown[]) => void;
  readonly scrollEventThrottle: number;
  readonly nativeID: string;
  /** Records the scroll view (for `scrollToTop`) and starts the value at a list's reported offset; it maps no event (the Animated `onScroll` does). */
  readonly ref: (node: unknown) => void;
}

/** The scroll view's viewport: its content offset (pt), its own height and its content's height (0 until reported). */
export interface ChromeScrollViewport {
  readonly offset: number;
  readonly height: number;
  readonly contentHeight: number;
}

export interface ChromeScroll {
  /** The route key this source is registered under, or null for a provider's or a component's own. */
  readonly key: string | null;
  /** The content's vertical offset (pt), on the native driver. */
  readonly scrollY: Animated.Value;
  /** Props for an Animated scroll view: the native-driver scroll event, a 16 ms throttle, the `nativeID`, the size reports. */
  readonly scrollProps: ChromeScrollProps;
  /** The Animated native scroll event (also in `scrollProps`): for an Animated scroll view only. */
  readonly onScroll: (...args: unknown[]) => void;
  /** The scroll view's `nativeID` (the shared AstryxScrollTarget id: a ScrollEdgeView and the native hosts find it by it). */
  readonly nativeID: string;
  /** A ref for any scroll view: maps its native scroll event onto `scrollY`; null detaches. */
  readonly scrollViewRef: (node: unknown) => void;
  /** The scroll view's size reports (in `scrollProps`; spread them on a scroll view fed through `scrollViewRef`). */
  readonly boundsProps: ChromeScrollBoundsProps;
  /**
   * Scrolls the feeding scroll view to its top (a collapsed header's search circle). `offset` is the content offset of
   * the top (default 0; under iOS's automatic inset adjustment the top rests at minus the adjusted inset, which the
   * router's chrome knows). False when none is known.
   */
  scrollToTop(animated?: boolean, offset?: number): boolean;
  /** Current direction and top state (JavaScript; tracked only while subscribed). */
  getState(): ChromeScrollState;
  /** Called on each change of direction or top state; returns the unsubscribe. */
  subscribe(listener: (state: ChromeScrollState) => void): () => void;
  /**
   * The viewport as last reported: the offset (the value's last JavaScript reading, exact while a viewport listener is
   * subscribed), the scroll view's height and its content's height (from `boundsProps`; 0 before their first report).
   */
  getViewport(): ChromeScrollViewport;
  /**
   * Called on each scroll offset and size change, with the viewport; returns the unsubscribe. A JavaScript listener on
   * the value, so the offset reaches JavaScript each frame while someone listens (content that windows itself to the
   * viewport: Markdown); nothing while nobody does.
   */
  subscribeViewport(
    listener: (viewport: ChromeScrollViewport) => void,
  ): () => void;
  /** Scrolls the feeding scroll view to a content offset; false when none is known. */
  scrollTo(offset: number, animated?: boolean): boolean;
  /**
   * A view's frame in the feeding scroll view's content coordinates (its layout relative to the scroll view, which the
   * scroll offset does not move), through `measureLayout`; `callback` is not called when there is no scroll view or the
   * measure fails. For content that places itself in the viewport (Markdown's windowing).
   */
  measureInContent(
    node: ChromeScrollMeasurable,
    callback: (frame: {
      x: number;
      y: number;
      width: number;
      height: number;
    }) => void,
  ): void;
  /**
   * Reads the scroll offset from where things are on screen: a view at content y `contentY` whose window position is
   * `measureInWindow` away from the scroll view's tells the offset (`contentY − (viewY − scrollViewY)`), however the
   * scroll view got there. The value's JavaScript reading lags a native-driven scroll until a listener is attached, so
   * content mounting into an already-scrolled screen seeds the viewport this way; the reading is kept as the offset and
   * viewport listeners are told. Nothing happens without a scroll view or a measure.
   */
  measureOffsetFrom(
    node: ChromeScrollMeasurable,
    contentY: number,
    callback?: (offset: number) => void,
  ): void;
  /** Whether a scroll view feeds this source now (gave its ref through `scrollViewRef` or `scrollProps`). */
  isFed(): boolean;
  /** Called when a scroll view joins or leaves the source; returns the unsubscribe. */
  subscribeFed(listener: (isFed: boolean) => void): () => void;
}

/** What `measureInContent` and `measureOffsetFrom` take: a host view (a View's ref) with React Native's measures. */
export interface ChromeScrollMeasurable {
  measureLayout(
    relativeToNativeNode: unknown,
    onSuccess: (
      left: number,
      top: number,
      width: number,
      height: number,
    ) => void,
    onFail?: () => void,
  ): void;
  measureInWindow?(
    callback: (x: number, y: number, width: number, height: number) => void,
  ): void;
}

/** The content travel (pt) past which the direction turns. */
export const CHROME_SCROLL_SLOP = 8;

let nextID = 0;

/**
 * Under Jest (whose scroll views and test doubles have no host view); false where `process` does not exist. Read from
 * `globalThis`, not the `process` global, so an app's TypeScript (React Native's template: no Node types) checks it.
 */
function isJest(): boolean {
  const host = globalThis as {process?: {env?: {NODE_ENV?: string}}};
  return host.process?.env?.NODE_ENV === 'test';
}

const warnedNoHost = new Set<string>();

/** One development warning per source: its scroll view gave no host view, so its offset stays at 0. */
function warnNoHost(nativeID: string): void {
  if (warnedNoHost.has(nativeID)) {
    return;
  }
  warnedNoHost.add(nativeID);
  console.warn(
    `Astryx: the scroll view given to the chrome scroll source ${nativeID} has no native scroll view (no getNativeScrollRef), so the offset stays at 0. Spread the source's scrollProps on an Animated scroll view instead.`,
  );
}

/**
 * The scroll view id for a key (a route's key): `astryx-scroll-<key>`. The one function the library and a router share:
 * a keyed chrome scroll source gives its scroll view this `nativeID`, and the router's stack and tab hosts name the same
 * id as their scroll target (`scrollViewNativeID`), so the native bars find the screen's scroll view.
 */
export function scrollTargetId(key: string): string {
  return `astryx-scroll-${key}`;
}

type ListMetrics = {offset?: unknown; visibleLength?: unknown};

/**
 * A list's own scroll metrics, which hold its last scroll offset. Null for a scroll view that is no list, or a list that
 * has not laid out. The list replaces the object on each scroll event.
 */
function listMetricsOf(node: unknown): (ListMetrics & {offset: number}) | null {
  if (node === null || typeof node !== 'object') {
    return null;
  }
  type Metrics = ListMetrics;
  type List = {_scrollMetrics?: Metrics};
  const n = node as List & {
    _listRef?: List | null;
    _wrapperListRef?: {getListRef?: () => List | null | undefined} | null;
  };
  const list = n._scrollMetrics
    ? n
    : (n._listRef ?? n._wrapperListRef?.getListRef?.() ?? null);
  const metrics = list?._scrollMetrics;
  if (
    !metrics ||
    typeof metrics.offset !== 'number' ||
    !Number.isFinite(metrics.offset) ||
    typeof metrics.visibleLength !== 'number' ||
    metrics.visibleLength <= 0
  ) {
    return null;
  }
  return metrics as ListMetrics & {offset: number};
}

/**
 * A new chrome scroll source (most code wants `useChromeScroll()`). Keyed: its scroll view's `nativeID` is
 * `scrollTargetId(key)`; unkeyed: `astryx-chrome-scroll-<n>`, unique per source.
 */
export function createChromeScroll(key: string | null = null): ChromeScroll {
  let nativeID: string;
  if (key !== null) {
    nativeID = scrollTargetId(key);
  } else {
    nextID += 1;
    nativeID = `astryx-chrome-scroll-${nextID}`;
  }
  const scrollY = new Animated.Value(0);
  const onScroll = Animated.event(
    [{nativeEvent: {contentOffset: {y: scrollY}}}],
    {useNativeDriver: USE_NATIVE_DRIVER},
  ) as (...args: unknown[]) => void;
  const listeners = new Set<(state: ChromeScrollState) => void>();
  let state: ChromeScrollState = {direction: 'up', isAtTop: true};
  let turn = 0;
  let valueListener: string | null = null;
  // The largest offset (content less the viewport); past it the list is bouncing at its bottom.
  let viewport = 0;
  let content = 0;
  // The viewport as JavaScript last saw it (the offset exact while a viewport listener reads the value each frame).
  let offset = 0;
  // Whether `offset` came from a measure (measureOffsetFrom) or the native read on a rest subscription since the scroll
  // view attached: then it beats the value's JavaScript reading for a reader that has not subscribed.
  let seeded = false;
  const viewportListeners = new Set<(viewport: ChromeScrollViewport) => void>();
  const fedListeners = new Set<(isFed: boolean) => void>();
  // Rest: a finger on the scroll view or momentum holds it off; the offset still for CHROME_SCROLL_REST_MS ends it.
  const restListeners = new Set<() => void>();
  let restValueListener: string | null = null;
  let restTimer: ReturnType<typeof setTimeout> | null = null;
  let touching = false;
  let dragging = false;
  let coasting = false;
  const cancelRest = () => {
    if (restTimer !== null) {
      clearTimeout(restTimer);
      restTimer = null;
    }
  };
  const scheduleRest = () => {
    cancelRest();
    if (restListeners.size === 0) {
      return;
    }
    // A finger on the content, a drag or momentum holds rest off for up to CHROME_SCROLL_HOLD_MAX_MS of stillness. So an
    // end report that never comes only delays rest. The flags stay: only the end reports or a new begin change them.
    const held = touching || dragging || coasting;
    restTimer = setTimeout(
      () => {
        restTimer = null;
        restListeners.forEach(listener => listener());
      },
      held ? CHROME_SCROLL_HOLD_MAX_MS : CHROME_SCROLL_REST_MS,
    );
  };
  let viewportValueListener: string | null = null;
  // The value's JavaScript reading (the last offset JavaScript saw), for a reader that has not subscribed yet.
  const readOffset = (): number => {
    const value = (
      scrollY as unknown as {__getValue?: () => number}
    ).__getValue?.();
    return typeof value === 'number' && Number.isFinite(value) ? value : offset;
  };
  const getViewport = (): ChromeScrollViewport => ({
    offset: viewportValueListener === null && !seeded ? readOffset() : offset,
    height: viewport,
    contentHeight: content,
  });
  const notifyViewport = () => {
    if (viewportListeners.size === 0) {
      return;
    }
    const snapshot = getViewport();
    viewportListeners.forEach(listener => listener(snapshot));
  };
  const maxOffset = () =>
    viewport > 0 && content > 0 ? Math.max(0, content - viewport) : Infinity;
  const update = (y: number) => {
    // A bounce past the bottom (the rubber band coming back up) is not a turn.
    if (y > maxOffset()) {
      return;
    }
    const isAtTop = y <= 0;
    let direction = state.direction;
    if (isAtTop) {
      direction = 'up';
      turn = 0;
    } else if (direction === 'down') {
      if (y > turn) {
        turn = y;
      } else if (turn - y > CHROME_SCROLL_SLOP) {
        direction = 'up';
        turn = y;
      }
    } else if (y < turn) {
      turn = y;
    } else if (y - turn > CHROME_SCROLL_SLOP) {
      direction = 'down';
      turn = y;
    }
    if (direction === state.direction && isAtTop === state.isAtTop) {
      return;
    }
    state = {direction, isAtTop};
    listeners.forEach(listener => listener(state));
  };
  // What feeds the value: the scroll view given to scrollViewRef and the host (native) scroll view the mapping is on.
  let attached: {node: unknown; host: unknown; detach: () => void} | null =
    null;
  // The feeding scroll view, however it was given (scrollViewRef, or scrollProps' ref).
  let current: unknown = null;
  // The native mapping (attachNativeEvent here, or scrollProps' Animated.event on an Animated scroll view) writes the
  // offset into the value's NATIVE node, by its tag. React Native drops that node when the value's last consumer
  // detaches (AnimatedWithChildren: no children left → __detach → dropAnimatedNode) and makes a new one, under a new tag,
  // for the next consumer: a header that unmounts and comes back (the Library's search, then Cancel) would leave the
  // mapping writing to the dropped node, and chrome would stop following the scroll with the same scroll view and the
  // same host. While a scroll view feeds the source, by either path (both record their node here), the source holds a
  // child on the value, so its node (and its listeners) outlive any one consumer; the hold goes with the scroll view.
  let hold: {release: () => void} | null = null;
  const recordRef = (node: unknown) => {
    const wasFed = current !== null;
    // A sheet reveal's pending check belongs to the scroll view it scrolled: it must not touch a view that went away.
    if (node !== current) {
      cancelRevealSettle(revealViewKey(current));
    }
    current = node ?? null;
    if (current === null) {
      hold?.release();
      hold = null;
    } else if (hold === null && USE_NATIVE_DRIVER) {
      hold = keepAlive(scrollY);
    }
    const isFed = current !== null;
    if (isFed !== wasFed) {
      fedListeners.forEach(listener => listener(isFed));
    }
  };
  const scrollTo = (to: number, animated = true): boolean => {
    const node = current as {
      scrollTo?: (to: {x?: number; y: number; animated?: boolean}) => void;
      scrollToOffset?: (to: {offset: number; animated?: boolean}) => void;
    } | null;
    if (node === null) {
      return false;
    }
    try {
      if (typeof node.scrollToOffset === 'function') {
        node.scrollToOffset({offset: to, animated});
      } else if (typeof node.scrollTo === 'function') {
        node.scrollTo({x: 0, y: to, animated});
      } else {
        return false;
      }
      return true;
    } catch {
      return false;
    }
  };
  // The page scrolls itself (the header's scroll to top, a tab re-press): a pending reveal check stands down.
  const scrollToTop = (animated = true, top = 0): boolean => {
    cancelRevealSettle(revealViewKey(current));
    return scrollTo(top, animated);
  };
  const measureInContent: ChromeScroll['measureInContent'] = (
    node,
    callback,
  ) => {
    if (current === null || typeof node?.measureLayout !== 'function') {
      return;
    }
    // The scroll view's host, or the component instance itself (the legacy renderer resolves either).
    const relativeTo = scrollHostOf(current) ?? current;
    try {
      node.measureLayout(
        relativeTo,
        (x, y, width, height) => callback({x, y, width, height}),
        () => undefined,
      );
    } catch {
      // No measure: the caller keeps what it had.
    }
  };
  const measureOffsetFrom: ChromeScroll['measureOffsetFrom'] = (
    node,
    contentY,
    callback,
  ) => {
    if (current === null || typeof node?.measureInWindow !== 'function') {
      return;
    }
    const host = (scrollHostOf(current) ?? current) as {
      measureInWindow?: (
        cb: (x: number, y: number, width: number, height: number) => void,
      ) => void;
    };
    if (typeof host.measureInWindow !== 'function') {
      return;
    }
    try {
      node.measureInWindow((_x, nodeY) => {
        host.measureInWindow?.((_hx, hostY) => {
          const reading = contentY - (nodeY - hostY);
          if (!Number.isFinite(reading)) {
            return;
          }
          seeded = true;
          if (reading !== offset) {
            offset = reading;
            notifyViewport();
          }
          callback?.(reading);
        });
      });
    } catch {
      // No measure: the caller keeps what it had.
    }
  };
  // Scroll views that left this source: their native host then, and their offset when the reading was exact (else null).
  const leftAt = new WeakMap<object, {host: unknown; offset: number | null}>();
  // A list whose native scroll view was replaced keeps the old view's offset in its metrics until the new view scrolls,
  // which replaces the metrics object. These are the objects that hold such an old offset.
  const staleMetrics = new WeakMap<object, object>();
  // A list's own last scroll offset, unless it still holds an old native view's offset.
  const reportedListOffset = (node: unknown): number | null => {
    const metrics = listMetricsOf(node);
    if (metrics === null || staleMetrics.get(node as object) === metrics) {
      return null;
    }
    return metrics.offset;
  };
  const valueIsExact = () =>
    !USE_NATIVE_DRIVER ||
    valueListener !== null ||
    viewportValueListener !== null ||
    restValueListener !== null;
  const remember = (node: unknown) => {
    if (node === null || typeof node !== 'object') {
      return;
    }
    leftAt.set(node, {
      host: scrollHostOf(node),
      offset: valueIsExact() ? readOffset() : null,
    });
  };
  // The offset a scroll view that takes over the source is at, when it is known: a list's own reported offset, else the
  // offset it left at. Null when unknown, or when its native scroll view was replaced (now, `fresh`, or while another view
  // fed the source): the new view is at its top, and the list's metrics keep the old view's offset until it scrolls.
  const takeOver = (node: unknown, fresh = false): number | null => {
    if (node === null || typeof node !== 'object') {
      return null;
    }
    const left = leftAt.get(node);
    leftAt.delete(node);
    if (fresh || (left !== undefined && left.host !== scrollHostOf(node))) {
      const metrics = listMetricsOf(node);
      if (metrics !== null) {
        staleMetrics.set(node, metrics);
      }
      return null;
    }
    return reportedListOffset(node) ?? left?.offset ?? null;
  };
  // Maps the host scroll view's native scroll event onto the value (or records the node without a mapping). `fresh`: the
  // instance replaced its native scroll view, which starts at its top; what the old view reported or left at is not its.
  const attach = (node: unknown, fresh = false) => {
    // A list that comes back is where it was. The chrome and sticky headers must match it before its next scroll event.
    // No finger is on it.
    const known = takeOver(node, fresh);
    const start = known ?? 0;
    scrollY.setValue(start);
    offset = start;
    seeded = known !== null;
    touching = false;
    dragging = false;
    coasting = false;
    if (!USE_NATIVE_DRIVER) {
      attached = {node, host: null, detach: () => undefined};
      return;
    }
    // The host scroll view (a FlatList / SectionList / ScrollView instance's native ref). Only its native tag is passed
    // on (attachNativeEvent would otherwise resolve the view with findNodeHandle, which logs React's StrictMode
    // deprecation); a node that gives no host (a test double) is recorded without the native mapping.
    const host = scrollHostOf(node);
    if (host === null) {
      // A scroll component that gives no host view (no getNativeScrollRef) would leave the offset at 0: say so (not under
      // Jest, whose scroll views and test doubles have no host).
      if (__DEV__ && !isJest()) {
        warnNoHost(nativeID);
      }
      attached = {node, host: null, detach: () => undefined};
      return;
    }
    try {
      const tag =
        nativeTagOf(host) ??
        findNodeHandle(host as Parameters<typeof findNodeHandle>[0]);
      if (tag === null || tag === undefined) {
        attached = {node, host, detach: () => undefined};
        return;
      }
      const event = Animated.attachNativeEvent(
        tag,
        'onScroll',
        [{nativeEvent: {contentOffset: {y: scrollY}}}],
        undefined,
      );
      attached = {node, host, detach: () => event.detach()};
    } catch {
      attached = {node, host, detach: () => undefined};
    }
  };
  // The same scroll component can replace its native scroll view (a FlatList re-keyed inside, or its ScrollView
  // remounted after a search's Cancel): the mapping follows the host, so a new host under the same instance is attached
  // again (the old one's mapping removed). Checked when the instance is given again and when the scroll view lays out.
  const followHost = () => {
    if (attached === null || !USE_NATIVE_DRIVER) {
      return;
    }
    const host = scrollHostOf(attached.node);
    if (host === attached.host) {
      return;
    }
    const node = attached.node;
    attached.detach();
    attached = null;
    attach(node, true);
  };
  const scrollViewRef = (node: unknown) => {
    if (attached !== null && attached.node !== node) {
      remember(attached.node);
    }
    recordRef(node);
    if (node === null || node === undefined) {
      attached?.detach();
      attached = null;
      return;
    }
    if (attached !== null && attached.node !== node) {
      if (__DEV__) {
        console.warn(
          `Astryx: a second scroll view attached to the chrome scroll source ${nativeID}; it replaces the first (one scroll view feeds a source; give the other its own source or key).`,
        );
      }
      attached.detach();
      attached = null;
    }
    if (attached !== null) {
      followHost();
      return;
    }
    attach(node);
  };
  // A scroll view that takes over starts the value at its own offset when it is known (takeOver). Otherwise the value
  // stays until its first scroll event.
  const scrollPropsRef = (node: unknown) => {
    const previous = current;
    if (previous !== null && previous !== node) {
      remember(previous);
    }
    recordRef(node);
    if (node === null || node === undefined || node === previous) {
      return;
    }
    const known = takeOver(node);
    if (known !== null) {
      scrollY.setValue(known);
      offset = known;
      seeded = true;
    }
  };
  const boundsProps: ChromeScrollBoundsProps = {
    onLayout: event => {
      viewport = event.nativeEvent.layout.height;
      followHost();
      notifyViewport();
    },
    onContentSizeChange: (_width, height) => {
      content = height;
      notifyViewport();
    },
    // A finger on the content holds rest off. Android's scroll view can scroll a drag with no drag report: when the
    // scroll starts, the JavaScript touch is cancelled, and no report says when the finger lifts. So a cancelled touch
    // still holds rest off (up to CHROME_SCROLL_HOLD_MAX_MS of stillness), until a touch ends or a drag report comes.
    // A finger on the page, or a scroll it starts, is the person's: a sheet reveal's pending check stands down.
    onTouchStart: () => {
      touching = true;
      cancelRevealSettle();
      scheduleRest();
    },
    onTouchEnd: event => {
      touching = (event.nativeEvent.touches?.length ?? 0) > 0;
      scheduleRest();
    },
    onTouchCancel: () => {
      scheduleRest();
    },
    onScrollBeginDrag: () => {
      dragging = true;
      cancelRevealSettle();
      scheduleRest();
    },
    onScrollEndDrag: () => {
      touching = false;
      dragging = false;
      scheduleRest();
    },
    onMomentumScrollBegin: () => {
      coasting = true;
      cancelRevealSettle();
      scheduleRest();
    },
    // Also the end of a programmatic animated scroll (iOS): a sheet reveal's pending check runs now.
    onMomentumScrollEnd: () => {
      coasting = false;
      revealScrollEnded();
      scheduleRest();
    },
  };
  const subscribeRest = (listener: () => void): (() => void) => {
    restListeners.add(listener);
    if (restValueListener === null) {
      restValueListener = scrollY.addListener(() => scheduleRest());
    }
    // A reading that starts while the scroll rests (part-way) gets its rest too. On the native driver, the value's
    // JavaScript reading moves only while a listener is attached. After a scroll that no listener saw, that reading is
    // stale. So read the native value once and give it to the viewport listeners first.
    scheduleRest();
    scrollY.stopAnimation(value => {
      if (!Number.isFinite(value) || restListeners.size === 0) {
        return;
      }
      if (value !== offset) {
        offset = value;
        seeded = true;
        notifyViewport();
      }
      scheduleRest();
    });
    // On Android React Native queues the read and the value listener above until an animation starts: send them now.
    flushNativeAnimatedOps();
    return () => {
      restListeners.delete(listener);
      if (restListeners.size === 0) {
        cancelRest();
        if (restValueListener !== null) {
          scrollY.removeListener(restValueListener);
          restValueListener = null;
        }
      }
    };
  };
  const source: ChromeScroll = {
    key,
    scrollY,
    onScroll,
    nativeID,
    scrollViewRef,
    boundsProps,
    scrollToTop,
    scrollTo,
    measureInContent,
    measureOffsetFrom,
    isFed: () => current !== null,
    subscribeFed: listener => {
      fedListeners.add(listener);
      return () => {
        fedListeners.delete(listener);
      };
    },
    getViewport,
    subscribeViewport: listener => {
      viewportListeners.add(listener);
      if (viewportValueListener === null) {
        // From here the listener keeps `offset`; start it from the value's reading (a scroll before anyone listened).
        if (!seeded) {
          offset = readOffset();
        }
        viewportValueListener = scrollY.addListener(({value}) => {
          if (value === offset) {
            return;
          }
          offset = value;
          notifyViewport();
        });
      }
      return () => {
        viewportListeners.delete(listener);
        if (viewportListeners.size === 0 && viewportValueListener !== null) {
          scrollY.removeListener(viewportValueListener);
          viewportValueListener = null;
        }
      };
    },
    scrollProps: {
      onScroll,
      scrollEventThrottle: 16,
      nativeID,
      ref: scrollPropsRef,
      ...boundsProps,
    },
    getState: () => state,
    subscribe: listener => {
      listeners.add(listener);
      if (valueListener === null) {
        valueListener = scrollY.addListener(({value}) => update(value));
      }
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0 && valueListener !== null) {
          scrollY.removeListener(valueListener);
          valueListener = null;
        }
      };
    },
  };
  // The rest detector stays library-internal (the drawn tab bar's hide-on-scroll settles at rest).
  setChromeScrollRest(source, subscribeRest);
  // Room under the content while a surface covers the page's bottom (internal/revealAbove): Android's scroll view stops
  // at the content's end, so a field near the end gets the missing length first. The screen's content padding draws it.
  let room = 0;
  // A newer ensure keeps the room a waiting clearWhenBack would drop.
  let roomTurn = 0;
  let roomWait: (() => void) | null = null;
  const roomListeners = new Set<() => void>();
  const setRoom = (next: number) => {
    if (next !== room) {
      room = next;
      roomListeners.forEach(listener => listener());
    }
  };
  setRevealRoom(source, {
    get: () => room,
    subscribe: listener => {
      roomListeners.add(listener);
      return () => {
        roomListeners.delete(listener);
      };
    },
    clear: () => {
      roomWait?.();
      roomWait = null;
      setRoom(0);
    },
    clearWhenBack: read => {
      roomWait?.();
      roomWait = null;
      if (room === 0) {
        return;
      }
      const turn = roomTurn;
      // The page fits without the room when its offset is within the content less the room (a gone view: drop it).
      const tryClear = (then: (cleared: boolean) => void) => {
        const decide = (at: number | null) => {
          if (turn !== roomTurn) {
            then(true);
            return;
          }
          const end =
            viewport > 0 && content > 0
              ? Math.max(0, content - room - viewport)
              : Infinity;
          if (at === null || current === null || at <= end + 0.5) {
            setRoom(0);
            then(true);
            return;
          }
          then(false);
        };
        if (read) {
          read(decide);
        } else {
          decide(readOffset());
        }
      };
      tryClear(cleared => {
        if (cleared) {
          return;
        }
        const off = subscribeRest(() =>
          tryClear(done => {
            if (done) {
              off();
              if (roomWait === off) {
                roomWait = null;
              }
            }
          }),
        );
        roomWait = off;
      });
    },
    whenEnd: (target, onReached) => {
      if (maxOffset() >= target - 0.5) {
        onReached();
        return () => undefined;
      }
      const onViewport = () => {
        if (maxOffset() >= target - 0.5) {
          viewportListeners.delete(onViewport);
          onReached();
        }
      };
      viewportListeners.add(onViewport);
      return () => {
        viewportListeners.delete(onViewport);
      };
    },
    ensure: (shift, from) =>
      new Promise<void>(resolve => {
        roomTurn += 1;
        roomWait?.();
        roomWait = null;
        // iOS scrolls past the content's end (scrollToOverflowEnabled on the screen's scroll view).
        const end = maxOffset();
        const need = Math.ceil((from ?? readOffset()) + shift - end);
        if (Platform.OS !== 'android' || !Number.isFinite(end) || need <= 0) {
          resolve();
          return;
        }
        const grown = content + need;
        let done = false;
        const finish = () => {
          if (done) {
            return;
          }
          done = true;
          clearTimeout(timer);
          viewportListeners.delete(onViewport);
          resolve();
        };
        // The content-size report can come before the native view has the new size, and a jump (no animation) would
        // stop at the old end: the scroll waits two frames after the report.
        const settle = () =>
          requestAnimationFrame(() => requestAnimationFrame(finish));
        const onViewport = (next: ChromeScrollViewport) => {
          if (next.contentHeight >= grown - 0.5) {
            viewportListeners.delete(onViewport);
            settle();
          }
        };
        viewportListeners.add(onViewport);
        const timer = setTimeout(finish, REVEAL_ROOM_WAIT_MS);
        setRoom(room + need);
      }),
  });
  // The same scroll view moves a rect above a window line (a sheet's top) and back (internal/revealAbove).
  setRevealAbove(
    source,
    (rect, line, animated, target, revealRoom, token) =>
      new Promise<(() => void) | null>(resolve => {
        const host = (
          current === null ? null : (scrollHostOf(current) ?? current)
        ) as {
          measureInWindow?: (
            callback: (x: number, y: number, w: number, h: number) => void,
          ) => void;
        } | null;
        if (typeof host?.measureInWindow !== 'function') {
          resolve(null);
          return;
        }
        const measureHost = host.measureInWindow.bind(host);
        // The page's offset is read from its own content view when the reveal starts (the value's reading lags: no
        // scroll yet on a fresh screen, where iOS rests at its negative inset offset, or a native-driven scroll), and it
        // seeds the source as measureOffsetFrom does. The page scrolls from it and comes back to exactly it.
        const frame = {measureInWindow: measureHost};
        // A missing content view warns once, at the reveal's start; the checks after it read quietly.
        const read = (callback: (at: number | null) => void, warn = false) =>
          readPageOffset(current, frame, callback, warn);
        const readStart = (callback: (at: number | null) => void) =>
          read(callback, true);
        // This reveal owns the page now: a pending check of an earlier one must not move it.
        cancelRevealSettle();
        const scroll = () =>
          measureHost((_x, y, _width, height) => {
            // The whole field stays below the screen's top chrome (a header taller at a large font size): when the
            // band between it and the sheet is too small, the field's top sits just under the chrome.
            const startTop = revealTopOf(source);
            const shift = revealShift(
              rect,
              0,
              revealVisibleTop(y, startTop),
              Math.min(y + height, line),
            );
            if (shift <= 0) {
              resolve(null);
              return;
            }
            readStart(measured => {
              const before = measured ?? readOffset();
              if (measured !== null) {
                seeded = true;
                if (measured !== offset) {
                  offset = measured;
                  notifyViewport();
                }
              }
              const settle = animated ? REVEAL_SETTLE_MS : 0;
              const to = (at: number) => {
                scrollTo(at, false);
              };
              const key = revealViewKey(current);
              void (
                revealRoom?.ensure(shift, before) ?? Promise.resolve()
              ).then(() => {
                // Nothing scrolls for an opening that has closed.
                if (token?.closed === true) {
                  revealRoom?.clearWhenBack(read);
                  resolve(null);
                  return;
                }
                if (!scrollTo(before + shift, animated)) {
                  revealRoom?.clear();
                  resolve(null);
                  return;
                }
                // iOS can move the offset on its own (a large title collapsing or expanding). Once the page is at
                // rest, a header that collapsed with the scroll has freed room: the field moves up by what is still
                // missing (the way back stays `before`).
                settleOffset(
                  key,
                  read,
                  before + shift,
                  settle,
                  to,
                  cancelled => {
                    if (cancelled || token?.closed === true) {
                      return;
                    }
                    read(at => {
                      if (at === null) {
                        return;
                      }
                      const more = revealStillMissing(
                        rect,
                        at - before,
                        {y, height},
                        line,
                        startTop,
                        revealTopOf(source),
                        REVEAL_MARGIN,
                      );
                      if (more > 0) {
                        void (
                          revealRoom?.ensure(more, at) ?? Promise.resolve()
                        ).then(() => {
                          if (token?.closed !== true) {
                            scrollTo(at + more, animated);
                          }
                        });
                      }
                    });
                  },
                  undefined,
                  token,
                );
                resolve(() => {
                  scrollTo(before, animated);
                  // The room goes only once the page is back inside its content (after the check, or later when a
                  // touch or another reveal cancelled it): it cannot cut the scroll back short.
                  settleOffset(
                    key,
                    read,
                    before,
                    settle,
                    to,
                    () => revealRoom?.clearWhenBack(read),
                    revealRoom?.whenEnd,
                  );
                });
              });
            });
          });
        if (target === undefined) {
          scroll();
          return;
        }
        try {
          target.measureLayout(host, scroll, () => resolve(null));
        } catch {
          resolve(null);
        }
      }),
  );
  return source;
}

/**
 * Route-keyed sources: the screen's scroll view and the chrome a router draws outside it share one. A source is made on
 * the first render that names its key and held by every mounted user; an entry nobody came to hold (a render that never
 * committed) is swept after a second, so the map does not grow with abandoned renders.
 */
const registry = new Map<
  string,
  {source: ChromeScroll; holders: number; madeAt: number}
>();
const UNHELD_MS = 1000;

function sweep(now: number): void {
  for (const [key, entry] of registry) {
    if (entry.holders <= 0 && now - entry.madeAt > UNHELD_MS) {
      registry.delete(key);
    }
  }
}

function keyed(key: string): ChromeScroll {
  const now = Date.now();
  sweep(now);
  const entry = registry.get(key);
  if (entry !== undefined) {
    return entry.source;
  }
  const source = createChromeScroll(key);
  registry.set(key, {source, holders: 0, madeAt: now});
  return source;
}

/** Test seam: how many keyed sources exist. */
export function chromeScrollRegistrySize(): number {
  return registry.size;
}

/** Test seam: the keyed source as a render would get it, without holding it (a render that never commits). */
export function peekKeyedChromeScroll(key: string): ChromeScroll {
  return keyed(key);
}

function retain(source: ChromeScroll): () => void {
  const key = source.key;
  if (key === null) {
    return () => undefined;
  }
  const entry = registry.get(key) ?? {source, holders: 0, madeAt: Date.now()};
  entry.holders += 1;
  registry.set(key, entry);
  return () => {
    entry.holders -= 1;
    if (entry.holders <= 0 && registry.get(key) === entry) {
      registry.delete(key);
    }
  };
}

/**
 * Windowed content that anchors its own part while it lies wholly above the visible rows (Markdown's groups): it moves
 * the offset for any height change inside it, so an inner windower (CodeBlock's lines) must not compensate the same
 * change again. Library-internal (not in public.ts).
 */
export interface ChromeScrollAnchor {
  /**
   * True while the enclosing part lies wholly above the visible rows (by the heights before any pending report) and the
   * scroll view is not at its top: the part's owner will move the offset for a height change inside it.
   */
  isAnchoring(): boolean;
}
export const ChromeScrollAnchorContext =
  React.createContext<ChromeScrollAnchor | null>(null);
ChromeScrollAnchorContext.displayName = 'AstryxChromeScrollAnchor';

export interface UseChromeScrollOptions {
  /** A route's key: the source registered under it (shared with every user of that key). */
  readonly key?: string;
}

/**
 * The chrome scroll source here: the keyed one when `key` is given, else the nearest ChromeScrollProvider's, else one
 * this component owns (stable for its life).
 */
export function useChromeScroll({
  key,
}: UseChromeScrollOptions = {}): ChromeScroll {
  const provided = React.useContext(ChromeScrollContext);
  const own = React.useRef<ChromeScroll | null>(null);
  let source: ChromeScroll;
  if (key !== undefined) {
    source = keyed(key);
  } else if (provided !== null) {
    source = provided;
  } else {
    own.current ??= createChromeScroll();
    source = own.current;
  }
  React.useEffect(() => retain(source), [source]);
  return source;
}

/** The nearest ChromeScrollProvider's source, or null (a scroll view that feeds chrome only when there is some). */
export function useProvidedChromeScroll(): ChromeScroll | null {
  return React.useContext(ChromeScrollContext);
}

/** Props for any scroll view (ScrollView, FlatList, SectionList) that feeds a source through its ref: the ref and the size reports. */
export interface ChromeScrollSourceProps extends ChromeScrollBoundsProps {
  readonly ref: (node: unknown) => void;
}

/**
 * A scroll source of this component's own for a scroll view that is not the screen's (an app's own list under a
 * screen, a sheet's body): spread `scrollProps` on the scroll view and wrap what it scrolls in
 * `<ChromeScrollProvider source={source}>`, and the content inside that windows itself to a viewport (Markdown's
 * `isWindowed`, CodeBlock's rows) follows this scroll view. `scrollProps` take the ref path, which fits any scroll
 * view; an Animated scroll view may spread `source.scrollProps` instead. Stable for the component's life; inside a
 * ChromeScrollProvider it is still its own (that is the point: a nested scroller).
 */
export function useChromeScrollSource(): {
  source: ChromeScroll;
  scrollProps: ChromeScrollSourceProps;
} {
  const own = React.useRef<ChromeScroll | null>(null);
  own.current ??= createChromeScroll();
  const source = own.current;
  return React.useMemo(
    () => ({
      source,
      scrollProps: {ref: source.scrollViewRef, ...source.boundsProps},
    }),
    [source],
  );
}

/** The source's direction and top state, re-rendering only when either changes. */
export function useChromeScrollState(
  source: ChromeScroll | null,
): ChromeScrollState {
  const [state, setState] = React.useState<ChromeScrollState>(
    () => source?.getState() ?? {direction: 'up', isAtTop: true},
  );
  React.useEffect(() => {
    if (source === null) {
      return undefined;
    }
    setState(source.getState());
    return source.subscribe(setState);
  }, [source]);
  return state;
}

export interface ChromeScrollProviderProps {
  /** The source to provide (a `useChromeScroll()` result); else the keyed one for `scrollKey`, else a new one. */
  readonly source?: ChromeScroll;
  /** A route's key: provide the source registered under it. */
  readonly scrollKey?: string;
  readonly children?: React.ReactNode;
}

/**
 * Provides a screen's chrome scroll source to the scroll view and the chrome inside it (a new one unless given one or a
 * key). Inside a router screen it wins over the route key: the screen's ScreenScroll feeds this source, so a header or
 * tab bar the navigator draws outside the screen (reading by the route's key) does not see it. For those, give the
 * provider the route's key (`scrollKey`), or leave the provider out.
 */
export function ChromeScrollProvider({
  source,
  scrollKey,
  children,
}: ChromeScrollProviderProps): React.JSX.Element {
  const keyedSource =
    source === undefined && scrollKey !== undefined ? keyed(scrollKey) : null;
  // Its own source only when given neither (made once, never when a source is given).
  const own = React.useRef<ChromeScroll | null>(null);
  if (source === undefined && keyedSource === null) {
    own.current ??= createChromeScroll();
  }
  const value = source ?? keyedSource ?? own.current!;
  React.useEffect(() => retain(value), [value]);
  // An anchored surface in the scrolled content (an open Popover or menu) measures its trigger again each time the
  // scroll comes to rest (the source's rest detector, which a mouse wheel's scroll also reaches).
  const outerSettle = React.useContext(AnchorSettleContext);
  const settle = React.useMemo(
    () =>
      composeSettleSource(outerSettle, listener =>
        subscribeChromeScrollRest(value, listener),
      ),
    [outerSettle, value],
  );
  return (
    <ChromeScrollContext.Provider value={value}>
      <AnchorSettleContext.Provider value={settle}>
        {children}
      </AnchorSettleContext.Provider>
    </ChromeScrollContext.Provider>
  );
}

const warned = new Set<string>();

/**
 * A development warning, once per component, for chrome that follows the screen's scroll but has nothing feeding it:
 * no offset or source of its own and no ChromeScrollProvider around it (it would never collapse or minimize).
 */
export function useWarnUnfedChromeScroll(
  component: string,
  isFed: boolean,
): void {
  const provided = React.useContext(ChromeScrollContext);
  if (!__DEV__ || isFed || provided !== null || warned.has(component)) {
    return;
  }
  warned.add(component);
  console.warn(
    `Astryx: ${component} follows the screen's scroll, but has no scroll offset or source and no ChromeScrollProvider around it, so it never moves. Wrap the screen in a ChromeScrollProvider (its scroll view spreads the source's scrollProps), or pass ${component === 'FloatingHeader' ? 'scrollY' : 'scrollSource'}.`,
  );
}

/** Test seam: let the unfed warning speak again. */
export function resetChromeScrollWarnings(): void {
  warned.clear();
}

/**
 * A value for hide-on-scroll chrome, on the native driver: 0 shown → 1 hidden over `distance` pt of downward travel,
 * back to 0 over the same upward travel from anywhere in the list (Animated.diffClamp of the offset). The input is the
 * offset, or a value built from it: the drawn tab bar adds a settle shift to end a travel that rests part-way.
 */
export function hideOnScroll(
  scrollY: Parameters<typeof Animated.diffClamp>[0],
  distance: number,
): Animated.AnimatedInterpolation<number> {
  const d = Math.max(1, distance);
  // Pulling past the top (a negative offset) stays shown: diffClamp keeps the value at 0 there.
  const clamped = Animated.diffClamp(scrollY, 0, d);
  return clamped.interpolate({
    inputRange: [0, d],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });
}

/** Composes a scroll view's own scroll handler with the source's JavaScript-side event (an Animated event's listener). */
export function chromeScrollEvent(
  source: ChromeScroll,
  own?: (event: NativeSyntheticEvent<NativeScrollEvent>) => void,
): (...args: unknown[]) => void {
  if (own === undefined) {
    return source.onScroll;
  }
  return Animated.event([{nativeEvent: {contentOffset: {y: source.scrollY}}}], {
    useNativeDriver: USE_NATIVE_DRIVER,
    listener: own as (event: unknown) => void,
  }) as (...args: unknown[]) => void;
}
