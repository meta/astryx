// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * useDragOwner: the one declaration a component makes for a drag that starts on it (the Resizable handle, Slider,
 * Calendar's month swipe, a swipe row, a pager, a sheet…). It feeds both arbiters from the same answer:
 * - the JS gesture-ownership protocol (platform/gestureOwner): navigators in JavaScript (the doc site's back swipe, a
 *   JS pager) ask, once a touch has a direction, whether an owner under its start takes it, and defer;
 * - the native touch frame (platform/gestureOwnerView): where a native bridge provides one (the platform package's
 *   AstryxGestureOwnerView), the platform's own gestures — iOS's back swipes, an enclosing scroll view's pan, UIKit's
 *   sheet drag; Android's back gesture at an edge — leave the frame the drags it owns.
 *
 * The component renders its touch frame with `Frame` (a plain View without a bridge), spreads `frameProps` on it, and
 * spreads `touchProps` on the view the drag starts on (usually the frame itself; call them from that view's own touch
 * handlers when it has some).
 *
 * Back gestures (iOS's rule, which the platform package follows): the content-wide back
 * swipe (iOS 26+) always yields to an owner of the drag's direction; the screen-edge back swipe yields only to an owner
 * with `ownsEdge` (a control that can be dragged right at the screen edge, e.g. a Resizable handle or a Slider's thumb);
 * otherwise the edge swipe wins, as in Mail's swipe rows. On Android an `ownsEdge` owner excludes its own bounds from the
 * system back gesture (View.setSystemGestureExclusionRects; the system honours at most 200 dp per edge).
 * `backGesture` (the platform's BackGesture) says when the back gesture may begin on a drag that starts on the component:
 * `always` gives the back direction (trailing: right, left under right-to-left) to the back gestures and JavaScript
 * navigators; `atLeadingEdge` does so only while a scroller shows its leading edge (`owns` then names what it can still
 * scroll; a component that does not scroll acts as `always`); `never` keeps the back direction too. Undeclared: the
 * component's own rule (`owns`). The frame carries the value to the native side, where the iOS stack's per-screen gate
 * reads it. `isBackSwipeAllowed` is its deprecated boolean (true = `always`).
 *
 * Directions are physical (`right` is the finger moving toward larger x). Responder- and render-model facts only; what a
 * native provider does on a device is the provider's evidence.
 */
import React from 'react';
import {I18nManager} from 'react-native';
import type {Animated} from 'react-native';
import type {GestureResponderEvent} from 'react-native';
import {
  touchKey,
  useGestureOwner,
  type GestureDirection,
  type GestureOwner,
  type GestureOwnerBinding,
  type GestureOwnerRegistry,
  type GestureTouchKey,
} from './gestureOwner';
import {
  NO_OWNS,
  ownsFrom,
  useAnimatedOwnerViewComponent,
  useOwnerFrameComponent,
  useStableOwns,
  type GestureOwns,
  type OwnerViewComponent,
  type OwnerViewProps,
} from './gestureOwnerView';
import type {BackGesture} from '../../platform/src/gestureOwner/types';

export type {BackGesture};

export interface DragOwnerOptions {
  /** The physical directions a drag starting on the frame is its owner's, from the component's state at render. */
  readonly owns: GestureOwns;
  /**
   * The live answer the JS protocol reads when a touch has a direction (keep it current through refs or state; the
   * latest function is used). Default: `owns`.
   */
  readonly canHandle?: (direction: GestureDirection) => boolean;
  /** False: the component owns nothing (disabled, hidden). Default true. */
  readonly enabled?: boolean;
  /** The frame wraps a horizontal scroller; `owns` are the directions it can still scroll (platform/gestureOwnerView). */
  readonly releasesScroll?: boolean;
  /** The screen-edge back swipe yields to this owner too (a control that can be dragged at the screen edge). */
  readonly ownsEdge?: boolean;
  /** When the back gesture may begin on a drag starting on the component (the file comment). Undeclared: `owns` alone. */
  readonly backGesture?: BackGesture | undefined;
  /** @deprecated `backGesture: 'always'` (true); false = undeclared. Removed in 0.8.0. */
  readonly isBackSwipeAllowed?: boolean | undefined;
  /** Right-to-left layout (the back direction is then left). Default: the app's (I18nManager). */
  readonly isRTL?: boolean;
}

/** What the component spreads on its touch frame. */
export interface DragOwnerFrameProps {
  readonly owns: GestureOwns;
  readonly releasesScroll: boolean;
  readonly ownsEdge?: boolean;
  readonly backGesture?: BackGesture;
}

export interface DragOwner {
  /** The touch-frame component (the provided native frame, with its nesting depth; a plain View without a bridge). */
  readonly Frame: OwnerViewComponent;
  /** The same frame as an Animated component (a frame whose style carries Animated values). */
  readonly AnimatedFrame: React.ComponentType<
    Animated.AnimatedProps<OwnerViewProps>
  >;
  readonly frameProps: DragOwnerFrameProps;
  /** Spread on the view the drag starts on (the JS protocol's touch bookkeeping). */
  readonly touchProps: GestureOwnerBinding['touchProps'];
  /** The JS registry this owner noted itself with (null outside every provider), and the owner as it knows it. */
  readonly registry: GestureOwnerRegistry | null;
  readonly owner: GestureOwner;
}

const warnedAlias = new Set<string>();

/**
 * A component's `backGesture`, with its deprecated `isBackSwipeAllowed` (true = `always`, false = undeclared) read when
 * `backGesture` is absent; development says once per component that the boolean is deprecated.
 */
export function resolveBackGesture(
  component: string,
  backGesture: BackGesture | undefined,
  isBackSwipeAllowed: boolean | undefined,
): BackGesture | undefined {
  if (
    isBackSwipeAllowed !== undefined &&
    __DEV__ &&
    !warnedAlias.has(component)
  ) {
    warnedAlias.add(component);
    console.warn(
      `${component}: isBackSwipeAllowed is deprecated and removed in 0.8.0; use backGesture ('always' for true).`,
    );
  }
  return backGesture ?? (isBackSwipeAllowed === true ? 'always' : undefined);
}

// a11y-alternative: none of its own — this declares who owns a drag (arbitration with navigators and scroll views); each
// owner component declares the alternative for what its drag does (docs/architecture/gesture-accessibility.md).
/** Whether the back direction (trailing) goes to the back gestures under `gesture`; undefined = the component's `owns`. */
function backDirectionYields(
  gesture: BackGesture | undefined,
  releasesScroll: boolean,
): boolean | undefined {
  if (gesture === 'always') return true;
  if (gesture === 'never') return false;
  // A scroller at its leading edge no longer owns the back direction (`owns`); anything else is always at its edge.
  if (gesture === 'atLeadingEdge') return releasesScroll ? undefined : true;
  return undefined;
}

export function useDragOwner({
  owns,
  canHandle,
  enabled = true,
  releasesScroll = false,
  ownsEdge = false,
  backGesture,
  isBackSwipeAllowed,
  isRTL = I18nManager.isRTL,
}: DragOwnerOptions): DragOwner {
  const gesture =
    backGesture ?? (isBackSwipeAllowed === true ? 'always' : undefined);
  const back: GestureDirection = isRTL ? 'left' : 'right';
  const yields = backDirectionYields(gesture, releasesScroll);
  const declared = !enabled
    ? NO_OWNS
    : yields === undefined
      ? owns
      : ownsFrom(direction =>
          direction === back ? !yields : owns[direction] === true,
        );
  const stable = useStableOwns(declared);
  const live = React.useRef({canHandle, owns: stable, back, yields});
  live.current = {canHandle, owns: stable, back, yields};
  const binding = useGestureOwner({
    enabled,
    canHandle: direction => {
      const l = live.current;
      if (direction === l.back && l.yields !== undefined) return !l.yields;
      return l.canHandle ? l.canHandle(direction) : l.owns[direction] === true;
    },
  });
  const Plain = useOwnerFrameComponent();
  const Animatable = useAnimatedOwnerViewComponent();
  // The screen-edge swipe stays with an `ownsEdge` component unless the back direction is given back.
  const edge = ownsEdge && yields !== true;
  const frameProps = React.useMemo<DragOwnerFrameProps>(
    () => ({
      owns: stable,
      releasesScroll,
      ...(edge ? {ownsEdge: true} : null),
      ...(gesture !== undefined && enabled ? {backGesture: gesture} : null),
    }),
    [stable, releasesScroll, edge, gesture, enabled],
  );
  return React.useMemo(
    () => ({
      Frame: Plain,
      AnimatedFrame: Animatable,
      frameProps,
      touchProps: binding.touchProps,
      registry: binding.registry,
      owner: binding.owner,
    }),
    [Animatable, Plain, frameProps, binding],
  );
}

/** Within this of a scroll edge counts as at the edge (sub-pixel rounding). */
const EDGE_EPSILON = 0.5;

export interface ScrollGestureOwner {
  /** Spread on the horizontal ScrollView; pass its own handlers (and `scrollEnabled`) through the hook's options. */
  readonly scrollProps: {
    onTouchStart: (event: GestureResponderEvent) => void;
    onTouchMove: (event: GestureResponderEvent) => void;
    onTouchEnd: (event: GestureResponderEvent) => void;
    onTouchCancel: (event: GestureResponderEvent) => void;
    onScroll: (event: {nativeEvent: {contentOffset?: {x?: number}}}) => void;
    onLayout: (event: {nativeEvent: {layout: {width: number}}}) => void;
    onContentSizeChange: (width: number, height: number) => void;
    /** The caller's `scrollEnabled`, off while the scroller defers to an inner owner for the current touch. */
    scrollEnabled: boolean;
    /** True while it defers: ScrollView's own JS responder no longer claims the touch from a scroll event. */
    disableScrollViewPanResponder: boolean;
  };
}

/**
 * A horizontal ScrollView as a gesture owner: it takes a drag in a direction it can still scroll. React Native reports a
 * horizontal ScrollView's `contentOffset.x` from the content's left edge in both directions, so under RTL a list at its
 * leading (right) edge reports the largest offset and the leading distance is `range − x` (the model of the library's
 * internal/horizontalScrollOffset, which cites the iOS and Android sources). Before the first scroll event the list is at its leading edge. `own` handlers are
 * called after the owner's bookkeeping.
 *
 * It defers to inner owners (G2: a commit swipe row in the doc site's States strip never moved, the strip took the
 * drag). A JS responder claim cannot take a touch back from a native scroll view — on Android an enabled one
 * intercepts past its slop and React Native cancels the JS touch; on iOS its pan scrolls alongside — so deferring
 * means turning the scroll view off for that touch (`scrollProps.scrollEnabled`), and ScrollView's own scroll-event
 * claim with it (`disableScrollViewPanResponder`):
 * - at the touch start, when the owners noted inside it (they hear the touch start first) take every horizontal
 *   direction it could scroll: the native scroll view is off before the finger has moved (race-free);
 * - otherwise once an inner owner claims the touch (an owner that takes only one direction: the other way stays the
 *   scroller's). That comes at the inner owner's slop, about when the native scroll view reaches its own: on Android
 *   the inner owner's grant also blocks the native responder (Item swipe), on iOS a native touch-frame provider can
 *   prefer the innermost frame (platform/gestureOwnerView `depth`); without those it is a race the JS side cannot
 *   settle.
 * A drag that starts elsewhere in the scroller, with no inner owner under it, is the scroller's as before. The scroll
 * view is on again when the touch ends.
 */
export function useScrollGestureOwner({
  isRTL,
  enabled = true,
  scrollEnabled = true,
  disableScrollViewPanResponder = false,
  own = {},
}: {
  isRTL: boolean;
  enabled?: boolean;
  /** The caller's own `scrollEnabled` (default true). */
  scrollEnabled?: boolean;
  /** The caller's own `disableScrollViewPanResponder` (default false). */
  disableScrollViewPanResponder?: boolean;
  own?: {
    onTouchStart?: (event: GestureResponderEvent) => void;
    onTouchMove?: (event: GestureResponderEvent) => void;
    onTouchEnd?: (event: GestureResponderEvent) => void;
    onTouchCancel?: (event: GestureResponderEvent) => void;
    onScroll?: (event: never) => void;
    onLayout?: (event: never) => void;
    onContentSizeChange?: (width: number, height: number) => void;
  };
}): ScrollGestureOwner {
  // `offset`: the last scroll event's raw `contentOffset.x` (null before the first: at the leading edge).
  const extent = React.useRef<{
    offset: number | null;
    viewport: number;
    content: number;
  }>({offset: null, viewport: 0, content: 0});
  const live = React.useRef({isRTL, enabled, scrollEnabled});
  live.current = {isRTL, enabled, scrollEnabled};
  /** Whether the scroll view can still scroll for a drag in `direction` (the finger moving that way). */
  const scrollable = React.useCallback((direction: GestureDirection) => {
    if (direction !== 'left' && direction !== 'right') return false;
    const {offset, viewport, content} = extent.current;
    const range = content - viewport;
    if (!(range > EDGE_EPSILON)) return false;
    // How far the list is from its leading edge (logical): RTL counts the raw offset from the left.
    const fromLeading =
      offset === null ? 0 : live.current.isRTL ? range - offset : offset;
    const towardLeading = direction === (live.current.isRTL ? 'left' : 'right');
    return towardLeading
      ? fromLeading > EDGE_EPSILON
      : fromLeading < range - EDGE_EPSILON;
  }, []);
  // The scroller's declaration goes through useDragOwner too (it renders no frame of its own: a horizontal UIScrollView's
  // pan already precedes iOS's content-wide back swipe, which react-native-screens makes wait for it).
  const binding = useDragOwner({
    owns: NO_OWNS,
    enabled,
    canHandle: direction => live.current.scrollEnabled && scrollable(direction),
  });
  const ownRef = React.useRef(own);
  ownRef.current = own;
  const [deferring, setDeferring] = React.useState(false);
  /** The current touch: its key, whether owners inside the scroller heard it, whether the scroller defers. */
  const touch = React.useRef<{
    key: GestureTouchKey | null;
    inner: boolean;
    deferred: boolean;
  }>({key: null, inner: false, deferred: false});
  const {registry, owner} = binding;
  const {onTouchStart, onTouchEnd, onTouchCancel} = binding.touchProps;
  const scrollHandlers = React.useMemo(() => {
    const defer = () => {
      if (touch.current.deferred) return;
      touch.current.deferred = true;
      setDeferring(true);
    };
    const finish = () => {
      touch.current = {key: null, inner: false, deferred: false};
      setDeferring(false);
    };
    return {
      onTouchStart: (event: GestureResponderEvent) => {
        const key = touchKey(event);
        touch.current = {key, inner: false, deferred: false};
        // Before noting itself: the owners already noted under this touch are the ones inside the scroller.
        if (
          registry &&
          live.current.enabled &&
          live.current.scrollEnabled &&
          (event.nativeEvent.touches?.length ?? 1) <= 1
        ) {
          const horizontal: readonly GestureDirection[] = ['left', 'right'];
          const inner = horizontal.filter(direction =>
            registry.wants(key, direction, owner),
          );
          touch.current.inner = inner.length > 0;
          const reachable = horizontal.filter(scrollable);
          if (
            reachable.length > 0 &&
            reachable.every(direction => inner.includes(direction))
          )
            defer();
        }
        onTouchStart(event);
        ownRef.current.onTouchStart?.(event);
      },
      onTouchMove: (event: GestureResponderEvent) => {
        const {key, inner, deferred} = touch.current;
        if (inner && !deferred && key !== null && registry) {
          const holder = registry.claimant(key);
          if (holder !== null && holder !== 'navigator' && holder !== owner)
            defer();
        }
        ownRef.current.onTouchMove?.(event);
      },
      onTouchEnd: (event: GestureResponderEvent) => {
        onTouchEnd(event);
        if ((event.nativeEvent.touches?.length ?? 0) === 0) finish();
        ownRef.current.onTouchEnd?.(event);
      },
      onTouchCancel: (event: GestureResponderEvent) => {
        onTouchCancel(event);
        finish();
        ownRef.current.onTouchCancel?.(event);
      },
    };
  }, [registry, owner, onTouchStart, onTouchEnd, onTouchCancel, scrollable]);
  return React.useMemo(
    () => ({
      scrollProps: {
        ...scrollHandlers,
        scrollEnabled: scrollEnabled && !deferring,
        disableScrollViewPanResponder:
          disableScrollViewPanResponder || deferring,
        onScroll: event => {
          extent.current.offset = event.nativeEvent.contentOffset?.x ?? 0;
          ownRef.current.onScroll?.(event as never);
        },
        onLayout: event => {
          extent.current.viewport = event.nativeEvent.layout.width;
          ownRef.current.onLayout?.(event as never);
        },
        onContentSizeChange: (width: number, height: number) => {
          extent.current.content = width;
          ownRef.current.onContentSizeChange?.(width, height);
        },
      },
    }),
    [scrollHandlers, scrollEnabled, deferring, disableScrollViewPanResponder],
  );
}
