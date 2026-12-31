// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * Screen helpers (ported from packages/react-native-navigation's AstryxScreen /
 * ScreenScroll / ScreenFill, which stay there until the apps migrate):
 * - `ScreenView`: sets the screen's options from inside the screen (before paint and on change — an inline object of
 *   equal values, shallow, sets nothing) and fills it with the page colour; it draws no header.
 * - `ScreenScroll` / `useScreenScrollProps(refresh?)`: a scroll view that lets the native bar collapse its large title
 *   and clear the bars (`contentInsetAdjustmentBehavior="automatic"` on iOS), keyboard handling, pull to refresh with a
 *   token-tinted indicator, and drawn chrome beyond the system's (a drawn tab bar or docked band) cleared at the bottom.
 * - `ScreenFill`: the page colour, keeping its children inside it (a large title collapses only then).
 * - `ScreenScroll` hands the keyboard reveal the part of its top the bars cover (the screen's top inset).
 * Insets come from `useScreenInsets()` (the host's numbers), never from a safe-area dependency.
 */
import React, {
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
} from 'react';
import {RefreshControl, ScrollView, StyleSheet, View} from 'react-native';
import type {ScrollViewProps, StyleProp, ViewStyle} from 'react-native';
import {isIOS} from '../../platform/constants';
import {useInsets} from '../../platform/insets';
import {useScrollContentBottomInset} from '../../platform/internal/scrollContentBottom';
import {setRevealTop, useRevealRoom} from '../../internal/revealAbove';
import {TopChromeAwayContext} from '../../internal/headerCollapse';
import {
  RevealScrollerProvider,
  useRevealScroller,
} from '../../platform/keyboardReveal';
import type {ChromeScrollBoundsProps} from '../../platform/chromeScroll';
import {useProvidedChromeScroll} from '../../platform/chromeScroll';
import {useScreenScrollTarget} from './scrollTarget';
import {RouteContext} from '../core/contexts';
import {useAstryx} from '../../theme/useAstryx';
import {useNavigation} from '../core/hooks';
import {
  useScreenBaseInsets,
  useScreenDrawnBottomUncovered,
  useScreenInFlowBottom,
  useScreenInsets,
  useScreenNativeBottomOverContent,
  useScreenNativeInsets,
} from '../core/insets';
import {useHeaderSearchInset} from '../stack/HeaderSearchField';
import type {StackOptions} from '../stack/options';
import {hex} from './color';
import {ScreenStickyHeader} from './stickyHeader';

/**
 * How a screen scroll view's content container fills it. `none` (the default): as given (a `flexGrow: 1` container is
 * as tall as the scroll view's frame). `visible`: at least as tall as the part of the frame the bars leave visible, and no
 * taller when the content is shorter — so bottom-anchored or centred content (a short chat thread, an empty state) sits
 * in what the person sees. iOS only: UIKit's automatic adjustment insets the scroll view by the safe area and the native
 * bars, so a frame-sized container ends that far below the visible bottom (and starts below the top bar); there the
 * container gets `flexGrow: 0` and `minHeight` = the frame less the top the bars cover (the system and native bars, not
 * drawn chrome, which is padding inside the container) less the bottom they cover (the home indicator, a native toolbar or
 * tab bar, a drawn tab bar or docked band; nothing when in-flow chrome sits below the scroll view, whose frame then ends
 * above the window's bottom). The keyboard is not counted: a
 * list follows it by its end. Android pads every inset inside the container, so `flexGrow: 1` already fills the visible
 * part: nothing changes there. These two keys win over yours (a larger `minHeight` of yours is kept); every other key
 * is yours. useScreenContentStyle reads the frame its screen's useScreenScrollProps reported, so it fills only inside a
 * stack screen. One screen scroll view per screen reports it (the last layout wins), as with the screen's scroll target.
 */
export type ScreenScrollFill = 'none' | 'visible';

export type ScreenScrollOptions = {
  /** Default `none`. */
  fill?: ScreenScrollFill;
};

/**
 * Each screen scroll view's frame height as it last laid out (for `fill: 'visible'`), by its screen's route key — so a
 * screen's useScreenScrollProps (which reports it) and useScreenContentStyle (a FlatList of your own) share it — or,
 * outside a screen, by the scroll target object of the one hook call that both reports and reads it.
 */
type FrameStore = {
  height: number | null;
  top: number | null;
  listeners: Set<() => void>;
  reporters: number;
};
type FrameKey = string | object;
const routeFrames = new Map<string, FrameStore>();
const targetFrames = new WeakMap<object, FrameStore>();
function frameStore(key: FrameKey): FrameStore {
  const existing =
    typeof key === 'string' ? routeFrames.get(key) : targetFrames.get(key);
  if (existing !== undefined) {
    return existing;
  }
  const store: FrameStore = {
    height: null,
    top: null,
    listeners: new Set(),
    reporters: 0,
  };
  if (typeof key === 'string') {
    routeFrames.set(key, store);
  } else {
    targetFrames.set(key, store);
  }
  return store;
}
const NO_FRAME: FrameStore = {
  height: null,
  top: null,
  listeners: new Set(),
  reporters: 0,
};
/** A route's entry goes once neither a reporter nor a reader holds it (route keys are unique per push). */
function releaseRouteFrame(key: FrameKey): void {
  if (typeof key !== 'string') {
    return;
  }
  const store = routeFrames.get(key);
  if (
    store !== undefined &&
    store.reporters === 0 &&
    store.listeners.size === 0
  ) {
    routeFrames.delete(key);
  }
}
/** Internal (tests): whether a route still has a frame entry. */
export function hasRouteFrameForTesting(routeKey: string): boolean {
  return routeFrames.has(routeKey);
}
function reportScreenFrame(key: FrameKey, height: number): void {
  const store = frameStore(key);
  if (store.height === height) {
    return;
  }
  store.height = height;
  store.listeners.forEach(listener => listener());
}

/** Android: the screen scroll view's top edge in its window as last measured (`windowTop`). */
function reportScreenScrollTop(key: FrameKey, top: number): void {
  const store = frameStore(key);
  if (store.top === top) {
    return;
  }
  store.top = top;
  store.listeners.forEach(listener => listener());
}

/** The screen scroll view's measured window top (Android; null before its first measurement or with no key). */
function useScreenScrollWindowTop(key: FrameKey | null): number | null {
  const subscribe = useCallback(
    (listener: () => void) => {
      const store = key === null ? NO_FRAME : frameStore(key);
      store.listeners.add(listener);
      return () => {
        store.listeners.delete(listener);
        if (key !== null) {
          releaseRouteFrame(key);
        }
      };
    },
    [key],
  );
  const read = useCallback(
    () => (key === null ? null : frameStore(key).top),
    [key],
  );
  return useSyncExternalStore(subscribe, read, read);
}

/**
 * Internal, pure (tests): Android's padding for the status bar over a screen with no native bar on top (`baseTop`, the
 * screen's base top: the window's status bar, edge to edge). As UIKit's automatic adjustment, only the part the scroll
 * view lies under: a scroll view below the app's own header (which cleared the status bar itself) takes none, one at the
 * screen top the whole. Before the scroll view is measured (`windowTop` null) the whole, as a screen's first scroll view
 * usually starts at its top.
 */
export function uncoveredStatusPadding(
  baseTop: number,
  windowTop: number | null,
): number {
  if (baseTop <= 0) {
    return 0;
  }
  if (windowTop === null) {
    return baseTop;
  }
  return Math.min(baseTop, Math.max(0, baseTop - windowTop));
}

type MeasurableView = {
  measureInWindow: (callback: (x: number, y: number) => void) => void;
};

/**
 * What a screen scroll view's ref gave, as a view that measures: the view itself (a ScrollView), else the scroll view
 * under a list (FlatList, SectionList: `getNativeScrollRef`, or its scroll responder's), else null.
 */
function measurableScrollView(node: unknown): MeasurableView | null {
  const measures = (value: unknown): value is MeasurableView =>
    value !== null &&
    typeof value === 'object' &&
    typeof (value as Partial<MeasurableView>).measureInWindow === 'function';
  if (measures(node)) {
    return node;
  }
  const list = node as {
    getNativeScrollRef?: () => unknown;
    getScrollResponder?: () =>
      {getNativeScrollRef?: () => unknown} | null | undefined;
  } | null;
  const inner =
    list?.getNativeScrollRef?.() ??
    list?.getScrollResponder?.()?.getNativeScrollRef?.();
  return measures(inner) ? inner : null;
}

/** The frame store key a reader shares: its screen's route key, or none outside a screen. */
function useRouteFrameKey(): FrameKey | null {
  return React.useContext(RouteContext)?.key ?? null;
}

/**
 * The container style `fill: 'visible'` adds on iOS (`{flexGrow: 0, minHeight}`), or undefined (Android, `none`, or
 * before the scroll view's first layout). The frame comes from the screen scroll view's own layout report.
 */
function useScreenVisibleFill(
  fill: ScreenScrollFill | undefined,
  key: FrameKey | null,
): ViewStyle | undefined {
  const subscribe = useCallback(
    (listener: () => void) => {
      const store = key === null ? NO_FRAME : frameStore(key);
      store.listeners.add(listener);
      return () => {
        store.listeners.delete(listener);
        if (key !== null) {
          releaseRouteFrame(key);
        }
      };
    },
    [key],
  );
  const read = useCallback(
    () => (key === null ? null : frameStore(key).height),
    [key],
  );
  const frame = useSyncExternalStore(subscribe, read, read);
  const screen = useScreenInsets();
  const baseTop = useScreenBaseInsets().top;
  const searchRow = useHeaderSearchInset();
  const inFlowBottom = useScreenInFlowBottom();
  const ios = isIOS();
  const minHeight =
    ios && fill === 'visible' && frame !== null
      ? visibleFillHeight({
          frame,
          screenTop: screen.top,
          baseTop,
          searchRow,
          screenBottom: screen.bottom,
          inFlowBottom,
        })
      : null;
  return useMemo(
    () => (minHeight === null ? undefined : {flexGrow: 0, minHeight}),
    [minHeight],
  );
}

/**
 * Internal, pure (tests): the visible height of a screen scroll view on iOS. The top UIKit covers is the screen's top
 * inset less the drawn top chrome (the larger of the search row and what lies beyond the host's base, as
 * useScreenScrollProps pads it). The bottom covered is the screen's bottom inset (UIKit's adjustment plus the drawn
 * bottom content inset), or nothing when in-flow chrome sits below the scroll view (a keyboard dock reported with
 * `ridesKeyboard`): its frame then ends above the window's bottom, and UIKit adds no bottom safe area (L1a's lldb:
 * adjustedContentInset.bottom 0 under ChatLayout's dock).
 */
export function visibleFillHeight(input: {
  frame: number;
  screenTop: number;
  baseTop: number;
  searchRow: number;
  screenBottom: number;
  inFlowBottom: number;
}): number {
  const drawnTop = Math.max(
    input.searchRow,
    Math.max(0, input.screenTop - input.baseTop),
  );
  const coveredTop = Math.max(0, input.screenTop - drawnTop);
  const coveredBottom =
    input.inFlowBottom > 0 ? 0 : Math.max(0, input.screenBottom);
  return Math.max(0, Math.round(input.frame - coveredTop - coveredBottom));
}

/**
 * Internal, pure (tests): the bottom content inset a screen scroll view adds on iOS, over UIKit's automatic adjustment
 * (`contentInsetAdjustmentBehavior: 'automatic'`), which already clears the window's safe area and a native bottom bar
 * (the system tab bar, its accessory): only what lies beyond both counts — a drawn tab bar, a docked band. The native
 * bar's part (`nativeBottom`) is never added again: the Labs › Performance list ended 49 pt (the iPhone tab bar above
 * the home indicator) short of its own padding when it was (cloud-Mac, iOS 26.2). The adjustment holds while the iOS 26
 * tab bar minimizes on scroll, so the minimized bar is cleared too. Chrome laid out in flow below the scroll view (a
 * keyboard accessory) is not added: the frame already ends above it. A drawn tab bar over a frame that ends above the home
 * indicator: UIKit adds no safe area there, so the whole bar (`drawnUncovered`).
 */
export function iosDrawnBottomInset(input: {
  screenBottom: number;
  windowBottom: number;
  nativeBottom: number;
  inFlowBottom: number;
  drawnUncovered: number;
}): number {
  return Math.max(
    0,
    input.screenBottom -
      input.windowBottom -
      input.nativeBottom -
      input.inFlowBottom,
    input.drawnUncovered - input.inFlowBottom,
  );
}

/** Internal: `fill: 'visible'`'s two keys over a merged content style (a larger numeric `minHeight` of the caller's stays). */
/**
 * `room`: the reveal room the style's bottom padding carries (internal/revealAbove). The fill's minimum height grows by
 * it too, so a page shorter than its frame still gets longer by the room.
 */
function withFill(
  style: ViewStyle,
  fill: ViewStyle | undefined,
  room = 0,
): ViewStyle {
  if (fill === undefined) {
    return style;
  }
  const theirs = typeof style.minHeight === 'number' ? style.minHeight : 0;
  return {
    ...style,
    flexGrow: 0,
    minHeight: Math.max(theirs, fill.minHeight as number) + room,
  };
}

/**
 * The room a sheet over the page asks for under the screen's scroll content while it is open (internal/revealAbove),
 * in dp: Android only (iOS scrolls past the content's end). The screen's content padding carries it.
 */
function useScreenRevealRoom(): number {
  const room = useRevealRoom(useProvidedChromeScroll());
  return isIOS() ? 0 : room;
}

export type ScreenRefresh = {
  /** Whether a refresh is running (the indicator shows). */
  isRefreshing: boolean;
  /** Called when the person pulls to refresh. */
  onRefresh: () => void;
};

/**
 * Includes the screen's scroll target (`nativeID`, the feeding `ref`, the size reports of its keyed chrome scroll
 * source): spread these on the screen's MAIN scroll view so the native bar collapses its large title, draws scroll-edge
 * effects and the tab bar minimizes / scrolls to top with it. An `onLayout` / `onContentSizeChange` of your own composes
 * with these (call both), never replaces them: the size reports feed the chrome and `fill: 'visible'`'s frame. The
 * same holds for a touch, drag or momentum handler of your own: the source's reports tell when the scroll rests.
 */
export type ScreenScrollProps = {
  nativeID: string;
  ref: (node: unknown) => void;
  onLayout: ChromeScrollBoundsProps['onLayout'];
  onContentSizeChange: ChromeScrollBoundsProps['onContentSizeChange'];
} & Pick<
  ChromeScrollBoundsProps,
  | 'onTouchStart'
  | 'onTouchEnd'
  | 'onTouchCancel'
  | 'onScrollBeginDrag'
  | 'onScrollEndDrag'
  | 'onMomentumScrollBegin'
  | 'onMomentumScrollEnd'
> &
  Pick<
    ScrollViewProps,
    | 'contentInsetAdjustmentBehavior'
    | 'automaticallyAdjustKeyboardInsets'
    | 'scrollToOverflowEnabled'
    | 'keyboardDismissMode'
    | 'keyboardShouldPersistTaps'
    | 'refreshControl'
    | 'contentInset'
    | 'scrollIndicatorInsets'
    | 'StickyHeaderComponent'
  > & {
    style?: StyleProp<ViewStyle>;
    contentContainerStyle?: StyleProp<ViewStyle>;
  };

/**
 * Scroll-view props for a stack screen. On iOS UIKit's automatic adjustment clears the system and native bars; all
 * chrome reported beyond the host's insets, which UIKit cannot see, is added: at the top a drawn header (the default drawn
 * header included), the header search row or an app-reported band under a native bar, as the content container's
 * padding (on both platforms; see below); at the bottom a drawn tab bar or a docked band (the screen's bottom inset beyond
 * the window's and the native bars'), as a content inset on iOS. A scroll view of your own that sets its own `contentContainerStyle` passes it
 * through `useScreenContentStyle(yours)` (the screen's padding adds to yours), or its content starts under the chrome
 * (`npm run check:source` rule S1). Not for an inverted list (a chat transcript): it flips its content, so the top
 * padding lands at its visual bottom; give such a list the scroll target alone (`nativeID`, `ref`, the size reports).
 * On Android, with no automatic adjustment, the content container pads what covers it: the status bar it lies under, a
 * native bar it lies under (a large title, a transparent bar), drawn chrome, and at the bottom the navigation bar and any
 * bar over it (not an in-flow accessory, which the scroll view ends above). The side insets (a landscape notch, a vertical bar column at the trailing edge) are
 * content-container padding on both platforms: UIKit's adjustment only shifts a vertical scroll view's offsets and never
 * narrows its content, so content clears them by width.
 *
 * Under drawn top chrome: sticky section headers (`stickySectionHeadersEnabled`, `stickyHeaderIndices`) pin at the bottom
 * of what covers the content — the native bar's edge as a large title collapses, the header search row while it shows, a
 * drawn header — through `StickyHeaderComponent` (React Native's own pins at the scroll view's frame top, under the bars);
 * a `StickyHeaderComponent` of your own after the spread wins. The pull-to-refresh spinner is offset by drawn top chrome
 * that stays put on a pull (`progressViewOffset`): a drawn header on both platforms, and on Android the search row too.
 * On iOS the search row moves down with the pull and UIKit draws the spinner above the large title (simulator, iOS
 * 26.2), so the row adds nothing there.
 */
export function useScreenScrollProps(
  refresh?: ScreenRefresh,
  options?: ScreenScrollOptions,
): ScreenScrollProps {
  return useScreenScrollPropsWithFill(refresh, options).props;
}

/** Internal: the props and the fill style, which ScreenScroll re-applies after the caller's content style. */
function useScreenScrollPropsWithFill(
  refresh?: ScreenRefresh,
  options?: ScreenScrollOptions,
): {props: ScreenScrollProps; fill: ViewStyle | undefined} {
  const a = useAstryx();
  const screen = useScreenInsets();
  const window = useInsets();
  const ios = isIOS();
  const target = useScreenScrollTarget();
  const isRefreshing = refresh?.isRefreshing;
  const onRefresh = refresh?.onRefresh;
  const c = a.tokens.color;
  // iOS: UIKit's adjustment already includes the window and native bars; only what lies beyond them is added (see
  // iosDrawnBottomInset).
  const inFlow = useScreenInFlowBottom();
  const nativeBottom = useScreenNativeBottomOverContent();
  const drawnBottom = iosDrawnBottomInset({
    screenBottom: screen.bottom,
    windowBottom: window.bottom,
    nativeBottom,
    inFlowBottom: inFlow,
    drawnUncovered: useScreenDrawnBottomUncovered(),
  });
  // Top: drawn chrome beyond the host's base (a drawn header, the header search row): UIKit's adjustment clears only the
  // safe area and a native bar, and under drawn chrome the native bar is hidden. Under a native bar the search row is the
  // only chrome reported above the base, so the larger of the two counts nothing twice.
  const baseTop = useScreenBaseInsets().top;
  const searchRow = useHeaderSearchInset();
  const drawnTop = Math.max(searchRow, Math.max(0, screen.top - baseTop));
  // The spinner clears drawn chrome that stays put on a pull. On iOS the search row moves with the pull and the spinner
  // shows above the large title, so only a drawn header counts there.
  const spinnerOffset = ios ? drawnTop - searchRow : drawnTop;
  // The route key inside a screen (shared with useScreenContentStyle), else this call's own target.
  const frameKey: FrameKey = React.useContext(RouteContext)?.key ?? target;
  const contentPadding = useScreenContentPadding(frameKey);
  const revealRoom = useScreenRevealRoom();
  // Android: where the scroll view sits in its window, for the status bar padding (only the part over it). Measured as it
  // mounts (before paint: the layout is synchronous) and whenever it lays out again (an app header above it resizing).
  const scrollNode = useRef<unknown>(null);
  const feedTarget = target.scrollViewRef;
  const scrollRef = useCallback(
    (node: unknown) => {
      scrollNode.current = node;
      feedTarget(node);
    },
    [feedTarget],
  );
  const measureTop = useCallback(() => {
    if (ios) {
      return;
    }
    const node = measurableScrollView(scrollNode.current);
    node?.measureInWindow((_x, y) => {
      if (Number.isFinite(y)) {
        reportScreenScrollTop(frameKey, y);
      }
    });
  }, [ios, frameKey]);
  useLayoutEffect(() => {
    measureTop();
  }, [measureTop]);
  const fill = useScreenVisibleFill(options?.fill, frameKey);
  // This scroll view reports the screen's frame while mounted; its route's entry goes with the last holder.
  React.useEffect(() => {
    const store = frameStore(frameKey);
    store.reporters += 1;
    return () => {
      store.reporters -= 1;
      releaseRouteFrame(frameKey);
    };
  }, [frameKey]);
  const isRTL = a.isRTL;
  // Where the screen's top chrome ends over the scroll view, for a reveal above a sheet (internal/revealAbove): the same
  // top a ScreenScroll's reveal keeps clear.
  const chromeTop = useRef(0);
  chromeTop.current = useRevealTopLine();
  setRevealTop(target, () => chromeTop.current);
  const props = useMemo<ScreenScrollProps>(() => {
    const refreshControl = onRefresh ? (
      <RefreshControl
        refreshing={isRefreshing === true}
        onRefresh={onRefresh}
        tintColor={hex(c.accent)}
        colors={[hex(c.accent)]}
        progressBackgroundColor={hex(c.backgroundSurface)}
        // Below drawn top chrome that stays put on a pull, not behind it: iOS moves the spinner by its bounds, Android
        // starts it there.
        {...(spinnerOffset > 0 ? {progressViewOffset: spinnerOffset} : null)}
      />
    ) : undefined;
    return {
      nativeID: target.nativeID,
      ref: scrollRef,
      ...target.boundsProps,
      // The frame, for `fill: 'visible'` (this screen's useScreenContentStyle reads it too), and on Android its window top.
      onLayout: event => {
        target.boundsProps.onLayout(event);
        reportScreenFrame(
          frameKey,
          Math.round(event.nativeEvent.layout.height),
        );
        measureTop();
      },
      contentInsetAdjustmentBehavior: 'automatic',
      automaticallyAdjustKeyboardInsets: true,
      ...(ios ? {scrollToOverflowEnabled: true} : null),
      keyboardDismissMode: 'on-drag',
      // A tap on a control acts while the keyboard is up (UIKit's); a list of your own that sets its own value keeps it.
      keyboardShouldPersistTaps: 'handled',
      StickyHeaderComponent: ScreenStickyHeader,
      ...(refreshControl ? {refreshControl} : null),
      // iOS: drawn top chrome is content padding, never contentInset.top: UIKit seats a screen's scroll view at
      // −adjustedContentInset.top when it first appears (and adjusts it as a large title expands), and a top inset React
      // applies around that moment left the first frame overscrolled by its height (the large title stretched and clipped)
      // until the user scrolled. With padding the adjusted inset is the safe area and the bar only, as on any screen.
      // The bottom (a drawn tab bar, a docked band) stays a content inset; the indicator keeps clear of both.
      ...(ios && (drawnBottom > 0 || drawnTop > 0)
        ? {
            ...(drawnBottom > 0 ? {contentInset: {bottom: drawnBottom}} : null),
            scrollIndicatorInsets: {
              ...(drawnTop > 0 ? {top: drawnTop} : null),
              ...(drawnBottom > 0 ? {bottom: drawnBottom} : null),
            },
          }
        : null),
      ...(fill
        ? {
            // The merged style still carries the screen's reveal room (ListGroupedPage adds it, never compares it).
            contentContainerStyle: withFill(
              mergeScreenContentStyle(contentPadding, undefined, isRTL),
              fill,
              revealRoom,
            ),
          }
        : contentPadding
          ? {contentContainerStyle: contentPadding}
          : null),
    };
  }, [
    target,
    scrollRef,
    measureTop,
    ios,
    isRefreshing,
    onRefresh,
    c.accent,
    c.backgroundSurface,
    drawnBottom,
    drawnTop,
    spinnerOffset,
    contentPadding,
    fill,
    isRTL,
    frameKey,
    revealRoom,
  ]);
  return {props, fill};
}

/**
 * Android's part of the content's top padding below the host's base, which the content lies under (0 on iOS, whose
 * automatic adjustment clears it): a native bar over the content (a large title, a transparent bar: its height and the
 * status bar it covers; nothing below an opaque small bar, which is outside the screen), or with no native bar the part
 * of the status bar over the scroll view (`key`: its measured window top).
 */
function useAndroidTopUnderBars(key: FrameKey | null): number {
  const window = useInsets();
  const ios = isIOS();
  const baseTop = useScreenBaseInsets().top;
  const nativeTop = useScreenNativeInsets().top;
  const coveredTop = !ios && nativeTop > 0 ? nativeTop + window.top : 0;
  // Android has no automatic adjustment (iOS's `contentInsetAdjustmentBehavior`): where no native bar covers the top
  // (no stack bar, a stack screen with headerShown false, a stack-less tab, no host at all), the screen's base top — the
  // status bar, edge to edge — is padded too, or the first line sits under the status bar. Only the part over the scroll
  // view, as UIKit's adjustment: under the app's own header that cleared it (a full-screen route's feed) none.
  const windowTop = useScreenScrollWindowTop(key);
  const uncoveredTop =
    !ios && nativeTop <= 0 ? uncoveredStatusPadding(baseTop, windowTop) : 0;
  return coveredTop + uncoveredTop;
}

/**
 * The same part for the screen's own scroll view (the route's frame), for a sticky header inside it: its pin line is the
 * content's top padding at rest, so on Android the bars the content lies under count too (stickyHeader.tsx).
 */
export function useScreenAndroidTopUnderBars(): number {
  return useAndroidTopUnderBars(React.useContext(RouteContext)?.key ?? null);
}

/**
 * The screen's content padding (what `useScreenScrollProps().contentContainerStyle` carries), or undefined when there is
 * none: drawn top chrome (a drawn header, the header search row, an app-reported band under a native bar) on both
 * platforms; on Android also a native bar the content lies under (a large title, a transparent bar: its height and the
 * status bar it covers; nothing below an opaque small bar, which is outside the screen), or with no bar the part of the
 * status bar over the scroll view (`key`: its measured window top); at the bottom on Android the navigation bar and any
 * bar over it (a native or drawn tab bar, a docked band; iOS's automatic adjustment clears the window and native bars and
 * takes drawn ones as a content inset); the side insets.
 */
function useScreenContentPadding(key: FrameKey | null): ViewStyle | undefined {
  const screen = useScreenInsets();
  const baseTop = useScreenBaseInsets().top;
  const top =
    Math.max(useHeaderSearchInset(), Math.max(0, screen.top - baseTop)) +
    useAndroidTopUnderBars(key);
  const ios = isIOS();
  // Android has no automatic adjustment, and the content runs edge to edge. So the content pads the bottom room its
  // screen provides, plus the room a sheet over the page asks for while it is open (internal/revealAbove: Android's
  // scroll view stops at the content's end).
  const scrollBottom = useScrollContentBottomInset();
  const revealRoom = useScreenRevealRoom();
  const bottom = ios ? 0 : scrollBottom + revealRoom;
  const left = Math.max(0, screen.left);
  const right = Math.max(0, screen.right);
  return useMemo<ViewStyle | undefined>(
    () =>
      top > 0 || bottom > 0 || left > 0 || right > 0
        ? {
            ...(top > 0 ? {paddingTop: top} : null),
            ...(bottom > 0 ? {paddingBottom: bottom} : null),
            ...(left > 0 ? {paddingLeft: left} : null),
            ...(right > 0 ? {paddingRight: right} : null),
          }
        : undefined,
    [top, bottom, left, right],
  );
}

/**
 * Your scroll view's `contentContainerStyle` with the screen's padding added: for a FlatList, SectionList or ScrollView
 * of your own that spreads `useScreenScrollProps()` and has a content style of its own (a plain `contentContainerStyle`
 * after the spread replaces the screen's, and the content slides under drawn chrome or a landscape notch). The screen's
 * top, bottom and side padding ADD to yours (a gutter stays a gutter inside the cleared area), mapped onto your
 * `paddingStart`/`paddingEnd` by the theme's direction; every other key is yours. Only numbers add: a percentage padding
 * on a side the screen pads is replaced by the screen's number (pad an inner view instead); other sides keep yours. A
 * plain object, the same one while the inputs and the direction stay the same. ScreenScroll does this itself.
 *
 * ```tsx
 * const scroll = useScreenScrollProps();
 * const contentStyle = useScreenContentStyle(styles.list);
 * return <FlatList {...scroll} contentContainerStyle={contentStyle} … />;
 * ```
 */
export function useScreenContentStyle(
  yours?: StyleProp<ViewStyle>,
  options?: ScreenScrollOptions,
): ViewStyle {
  // Inside a stack screen: the frame (and Android window top) its useScreenScrollProps reported (outside one there is
  // none to share).
  const frameKey = useRouteFrameKey();
  const padding = useScreenContentPadding(frameKey);
  const revealRoom = useScreenRevealRoom();
  const isRTL = useAstryx().isRTL;
  const fill = useScreenVisibleFill(options?.fill, frameKey);
  return useMemo(
    () =>
      withFill(
        mergeScreenContentStyle(padding, yours, isRTL),
        fill,
        revealRoom,
      ),
    [padding, yours, isRTL, fill, revealRoom],
  );
}

/**
 * For the keyboard reveal (`useRevealScroller`'s `topInset`): the part of a screen scroll view's top the bars cover —
 * the screen's top inset (status bar, native bar, drawn header).
 */
function useRevealTopInset(): number {
  return useRevealTopLine();
}

/**
 * Where the screen's top chrome ends now, as a window y (dp): its top inset less the part of a drawn header that is
 * collapsed away (the header's report stays at its expanded height while it collapses with the scroll).
 */
function useRevealTopLine(): number {
  const top = useScreenInsets().top;
  const away = React.useContext(TopChromeAwayContext);
  return Math.max(0, top - away);
}

export type ScreenScrollComponentProps = ScrollViewProps & {
  refresh?: ScreenRefresh;
  /** How the content container fills the scroll view (`ScreenScrollFill`); default `none`. */
  fill?: ScreenScrollFill;
};

/**
 * A ScrollView with a stack screen's insets (large-title collapse, bars, drawn chrome) and optional refresh. Not for an
 * inverted list: its top padding would land at the list's visual bottom (see useScreenScrollProps).
 */
export function ScreenScroll({
  refresh,
  fill,
  style,
  contentContainerStyle,
  onScroll,
  onLayout,
  onContentSizeChange,
  onTouchStart,
  onTouchEnd,
  onTouchCancel,
  onScrollBeginDrag,
  onScrollEndDrag,
  onMomentumScrollBegin,
  onMomentumScrollEnd,
  ...props
}: ScreenScrollComponentProps): React.JSX.Element {
  const {props: screenProps, fill: visibleFill} = useScreenScrollPropsWithFill(
    refresh,
    fill !== undefined ? {fill} : undefined,
  );
  const {ref: feed, ...screen} = screenProps;
  // The theme's direction (a theme-forced right-to-left subtree included), as the layout resolves start/end.
  const isRTL = useAstryx().isRTL;
  // The reveal composes the chrome source's ref (which feeds it the native scroll event) with its own.
  const reveal = useRevealScroller({
    topInset: useRevealTopInset(),
    onScroll,
    ownRef: feed as React.RefCallback<unknown>,
  });
  return (
    <RevealScrollerProvider value={reveal.scroller}>
      <ScrollView
        {...screen}
        {...props}
        {...reveal.scrollProps}
        style={[screen.style, style]}
        // Composed, never replaced: the screen's report feeds the chrome scroll source and `fill`'s frame.
        onLayout={event => {
          screen.onLayout(event);
          onLayout?.(event);
        }}
        onContentSizeChange={(width: number, height: number) => {
          screen.onContentSizeChange(width, height);
          onContentSizeChange?.(width, height);
        }}
        // The source's touch, drag and momentum reports (when the scroll rests), with the caller's own.
        onTouchStart={event => {
          screen.onTouchStart?.(event);
          onTouchStart?.(event);
        }}
        onTouchEnd={event => {
          screen.onTouchEnd?.(event);
          onTouchEnd?.(event);
        }}
        onTouchCancel={event => {
          screen.onTouchCancel?.(event);
          onTouchCancel?.(event);
        }}
        onScrollBeginDrag={event => {
          screen.onScrollBeginDrag?.(event);
          onScrollBeginDrag?.(event);
        }}
        onScrollEndDrag={event => {
          screen.onScrollEndDrag?.(event);
          onScrollEndDrag?.(event);
        }}
        onMomentumScrollBegin={event => {
          screen.onMomentumScrollBegin?.(event);
          onMomentumScrollBegin?.(event);
        }}
        onMomentumScrollEnd={event => {
          screen.onMomentumScrollEnd?.(event);
          onMomentumScrollEnd?.(event);
        }}
        {...(screen.contentContainerStyle !== undefined ||
        contentContainerStyle !== undefined ||
        visibleFill !== undefined
          ? {
              contentContainerStyle: withFill(
                mergeScreenContentStyle(
                  screen.contentContainerStyle,
                  contentContainerStyle,
                  isRTL,
                ),
                visibleFill,
              ),
            }
          : null)}
      />
    </RevealScrollerProvider>
  );
}

/**
 * Internal (useScreenContentStyle, ScreenScroll): the caller's content style, flattened, with the screen's padding ADDED
 * — its top and bottom to the caller's own (`paddingTop`/`paddingBottom`, else `paddingVertical`, else `padding`), its
 * sides to the caller's horizontal padding (`paddingLeft`/`paddingRight`, else `paddingHorizontal`, else `padding`), so
 * the content keeps its gutter inside the cleared area. A logical `paddingStart`/`paddingEnd` wins over the physical side
 * in layout, so when the caller gives one for a side (start is the left in left-to-right, the right in right-to-left, by
 * the theme's direction) the sum is emitted under that logical key too. Every other key is the caller's. Only numbers
 * add: a side the screen pads takes the screen's number plus the caller's number there (a percentage or other string
 * padding on that side counts 0, so it is replaced: put it on an inner view); a side the screen does not pad keeps
 * whatever the caller set.
 */
export function mergeScreenContentStyle(
  screen: StyleProp<ViewStyle> | undefined,
  caller: StyleProp<ViewStyle> | undefined,
  isRTL: boolean,
): ViewStyle {
  const theirs = (StyleSheet.flatten(caller) ?? {}) as ViewStyle;
  const own = StyleSheet.flatten(screen) as ViewStyle | undefined;
  if (!own) {
    return theirs;
  }
  const amount = (value: ViewStyle['padding']) =>
    typeof value === 'number' ? value : 0;
  const out: {-readonly [K in keyof ViewStyle]: ViewStyle[K]} = {...theirs};
  if (typeof own.paddingTop === 'number') {
    out.paddingTop =
      own.paddingTop +
      amount(theirs.paddingTop ?? theirs.paddingVertical ?? theirs.padding);
  }
  if (typeof own.paddingBottom === 'number') {
    out.paddingBottom =
      own.paddingBottom +
      amount(theirs.paddingBottom ?? theirs.paddingVertical ?? theirs.padding);
  }
  for (const physical of ['paddingLeft', 'paddingRight'] as const) {
    const inset = own[physical];
    if (typeof inset !== 'number') {
      continue;
    }
    const logical =
      (physical === 'paddingLeft') !== isRTL ? 'paddingStart' : 'paddingEnd';
    out[physical] =
      inset +
      amount(theirs[physical] ?? theirs.paddingHorizontal ?? theirs.padding);
    if (theirs[logical] !== undefined) {
      out[logical] = inset + amount(theirs[logical]);
    }
  }
  return out;
}

/** Fills a screen with the page colour; keeps its children inside it (`collapsable` false) so a large title collapses. */
export function ScreenFill({
  children,
  testID,
  collapsable = false,
}: {
  children?: React.ReactNode;
  testID?: string;
  collapsable?: boolean;
}): React.JSX.Element {
  const a = useAstryx();
  return (
    <View
      testID={testID}
      collapsable={collapsable}
      style={[
        styles.fill,
        {backgroundColor: hex(a.tokens.color.backgroundBody)},
      ]}>
      {children}
    </View>
  );
}

export type ScreenViewProps = {
  /** Stack options for this screen (title, search bar, header items …), applied before paint and on change. */
  options?: StackOptions;
  children?: React.ReactNode;
  testID?: string;
};

/**
 * Sets the screen's options from the screen itself and fills it with the page colour. Draws no header. Options are set
 * when they change: a new object whose values equal the last one set (shallow, `Object.is` per key) sets nothing, so an
 * inline `options={{…}}` re-rendering with the screen does not reach the navigator.
 */
export function ScreenView({
  options,
  children,
  testID,
}: ScreenViewProps): React.JSX.Element {
  const navigation = useNavigation();
  // What this ScreenView last set, and on which screen (commit-phase only: written in the layout effect).
  const applied = useRef<
    {navigation: unknown; options: StackOptions} | undefined
  >(undefined);
  useLayoutEffect(() => {
    if (!options) {
      return;
    }
    const last = applied.current;
    if (
      last &&
      last.navigation === navigation &&
      shallowEqual(last.options, options)
    ) {
      return;
    }
    applied.current = {navigation, options};
    navigation.setOptions(options);
  }, [navigation, options]);
  return (
    <ScreenFill {...(testID !== undefined ? {testID} : null)}>
      {children}
    </ScreenFill>
  );
}

function shallowEqual(a: object, b: object): boolean {
  if (a === b) {
    return true;
  }
  const keys = Object.keys(a);
  if (keys.length !== Object.keys(b).length) {
    return false;
  }
  return keys.every(
    key =>
      Object.prototype.hasOwnProperty.call(b, key) &&
      Object.is(
        (a as Record<string, unknown>)[key],
        (b as Record<string, unknown>)[key],
      ),
  );
}

const styles = StyleSheet.create({fill: {flex: 1}});
