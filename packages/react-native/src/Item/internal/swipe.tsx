// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Item swipe actions (core Item `swipeActions` / `swipeBehavior`, core useSwipeAction + ItemSwipeLayer), on React
 * Native's responder system: raw responder handlers reading page coordinates for the drag (as the doc site's back
 * swipe and Slider do; PanResponder's gesture state is not used), `Animated` (native driver: transforms only) for the
 * row and its panels. Not exported.
 * @input the row's leading/trailing entries and behavior, RTL and Reduce Motion from useAstryx, the LayerProvider's
 *   touch feed (outside taps), the gesture-owner registry (platform/gestureOwner)
 * @output useItemSwipe (the controller: gesture state, the row's accessibility actions, close) and ItemSwipeFrame
 *   (the clipping frame: both panels behind the row, the row translated by the drag)
 * @position Item.tsx only (ListItem passes its props through to Item)
 * Gesture: the axis is decided once, at the theme's touch slop (`space.s2`; core 10 px) of travel, no later than an
 *   ancestor using that slop decides; a drag more vertical than horizontal belongs to the scroller and is never claimed
 *   (a resting row closes then). The row claims a horizontal move in the bubble phase
 *   (`onMoveShouldSetResponder`), so a pan deeper in the row wins first; a capture-phase claimer above (a stack's
 *   edge band) still wins. Once claimed it refuses termination. The velocity is the last 100 ms of samples
 *   (internal/velocity). Thresholds are core's: rest past half the panel (`reveal`), commit past the panel + 48 dp or
 *   half the row, a fling of 0.6 dp/ms from 44 dp, 0.35 resistance past the commit point.
 * Inside a horizontal scroller (a strip that speaks the protocol, useScrollGestureOwner): the row is an inner owner. The
 *   scroller turns its native scroll view off for the touch when the row takes every direction it could scroll (a
 *   commit row with entries on both sides), or once the row claims; the row's grant blocks the native responder
 *   (Android: no ancestor may intercept the drag it holds). A drag the row does not take stays the scroller's (G2).
 * Inside a scrolling list: the row is a gesture owner — it takes a horizontal drag toward a side with entries (a
 *   resting row: either way) — so a navigator that speaks the protocol (the doc site's back swipe) defers such a drag on
 *   its move and scroll-capture paths alike. On iOS a vertical list's user-driven scroll event negotiates the responder
 *   (`responderIgnoreScroll` is false while the finger drags it), and the list claims it in the bubble phase; if that
 *   happens before the row's slop, the list holds the touch and the row is never asked again (React Native asks only
 *   the responder's ancestors). The row then follows the touch from its own raw touch events (`onTouchMove`, `onTouchEnd`,
 *   `onTouchCancel`) once the axis reads horizontal, unless the protocol records that a navigator took the touch. The
 *   list keeps the touch in JavaScript, which only means it keeps its own bookkeeping; the row's press was already
 *   cancelled when the list took the touch.
 * Close: a touch outside the row (LayerProvider feed), a touch that starts another swipe row, a vertical drag on the
 *   row, a tap on its content, or an entry's activation. A touch outside that closes the row does only that: the row
 *   claims it (platform/gestureOwner), so the press it started elsewhere (another row, a button) never activates. Reduce Motion: every settle jumps, no spring or slide.
 * Accessibility: every enabled entry is an accessibility action on the row's element (name `swipe-<side>-<index>`,
 *   label the entry's words), so no verb depends on the gesture; the panels are hidden from assistive technology.
 * Native path (platform/gestures): when the engine set provides a native swipe row (`useNativeSwipeRow`),
 *   the frame is that host view and the gesture runs on the UI thread — the pan, its axis gate, the release choice
 *   (the same thresholds, passed as `metrics`), the spring, the slide-out, interruption at touch-down, Reduce Motion
 *   and RTL — driving `travel` through Animated's native driver. This hook then only follows the gesture's milestones
 *   (begin, threshold, settle, commit) for phase, haptics, the one open row and firing entries, and moves the row with
 *   the host's `snapTo` command (closing, a tapped entry, an accessibility action whose entry holds the row out). The
 *   panels, entries, accessibility actions and outside-tap close are the same; the drawn handlers are not attached.
 *   The row's backGesture reaches the native row as per-side drag rules (`nativeSwipeDrags`, native revision 2; Item
 *   draws the row on an older binary when backGesture is declared).
 * Back gesture (both paths): close first — an open or moving row keeps both directions; only a closed row gives the back
 *   direction to the back gesture (`always`, `atLeadingEdge`) or keeps it without leading entries (`never`).
 */
import React from 'react';
import {Animated, Text as RNText, View} from 'react-native';
import {Pressable} from '../../platform/Pressable';
import type {
  AccessibilityActionEvent,
  AccessibilityActionInfo,
  GestureResponderEvent,
  LayoutChangeEvent,
} from 'react-native';
import {USE_NATIVE_DRIVER} from '../../internal/nativeDriver';
import {createVelocityTracker} from '../../internal/velocity';
import {useLayerContext} from '../../Layer/internal/context';
import {
  useDragOwner,
  type BackGesture,
  type DragOwnerFrameProps,
} from '../../platform/dragOwner';
import {touchKey, type GestureDirection} from '../../platform/gestureOwner';
import {
  NO_OWNS,
  ownsFrom,
  type GestureOwns,
  type OwnerViewComponent,
} from '../../platform/gestureOwnerView';
import {useHitSlopLayout} from '../../platform/hitTarget';
import {useHaptics} from '../../platform/haptics';
import {useMotion} from '../../platform/useMotion';
import {useSpring} from '../../theme/useSpring';
import {useAstryx} from '../../theme/useAstryx';
import {ITEM_SWIPE, useItemStyles} from '../Item.styles';
import type {ItemSwipeAction, ItemSwipeBehavior} from '../itemSwipe';
import {InspectSuppress} from '../../platform/inspect/InspectProvider';
import {useNativeSwipeRow} from '../../platform/gestures/useNativeSwipeRow';
import {
  ListRowGestureContext,
  ListRowRetiredContext,
} from '../../List/internal/reorderHold';
import {
  SWIPE_ROW_SNAP,
  type NativeSwipeRowHandle,
  type NativeSwipeRowProps,
  type SwipeRowDrag,
  type SwipeRowMetrics,
  type SwipeRowSide,
  type SwipeRowSnap,
} from '../../platform/gestures/swipeRow';

export type SwipeSide = 'leading' | 'trailing';
export type SwipePhase = 'idle' | 'dragging' | 'settling' | 'resting' | 'held';
export type SwipeAxis = 'pending' | 'horizontal' | 'vertical';

/**
 * The axis of a drag of (dx, dy) from its start: undecided up to `lock` (the theme's touch slop), then horizontal only
 * when |dx| > |dy|. Strictly past the slop, as an ancestor's slop rule reads it: the same move decides both, and the
 * capture phase (an edge band) still asks first.
 */
export function swipeAxis(dx: number, dy: number, lock: number): SwipeAxis {
  if (Math.max(Math.abs(dx), Math.abs(dy)) <= lock) {
    return 'pending';
  }
  return Math.abs(dx) > Math.abs(dy) ? 'horizontal' : 'vertical';
}

/** Where a release fires the outermost entry: past the panel by commitPastPanel, or half the row, whichever is more. */
export function commitPoint(panelWidth: number, rowWidth: number): number {
  return Math.max(
    panelWidth + ITEM_SWIPE.commitPastPanel,
    rowWidth * ITEM_SWIPE.commitFraction,
  );
}

/** The row's offset for a finger travel `raw` toward the side: 1:1 up to the commit point, then resisted. */
export function swipeOffset(raw: number, commitPx: number): number {
  return raw <= commitPx
    ? raw
    : commitPx + (raw - commitPx) * ITEM_SWIPE.overshootResistance;
}

/** What a release does (core useSwipeAction endGesture): fire the outermost entry, rest open (`reveal`), or close. */
export function swipeRelease(input: {
  raw: number;
  velocity: number;
  panelWidth: number;
  commitPx: number;
  behavior: ItemSwipeBehavior;
}): 'fire' | 'rest' | 'close' {
  const flung =
    input.velocity >= ITEM_SWIPE.flingVelocity &&
    input.raw >= ITEM_SWIPE.flingMin;
  if (input.raw >= input.commitPx || flung) {
    return 'fire';
  }
  if (
    input.behavior === 'reveal' &&
    input.raw >= input.panelWidth * ITEM_SWIPE.restFraction
  ) {
    return 'rest';
  }
  return 'close';
}

const signOf = (side: SwipeSide) => (side === 'trailing' ? -1 : 1);

/** The one row that rests open: a touch starting on another swipe row closes it. */
let openRow: {close(): void} | null = null;

interface Drag {
  side: SwipeSide;
  /** The row's logical travel when the drag began (a resting row starts open). */
  base: number;
  panelWidth: number;
  commitPx: number;
  raw: number;
  /** Toward the side, dp/ms (the release rule's). */
  velocity: number;
  /** The row's travel speed at the last move, dp/ms in screen x (the settle spring starts from it). */
  travelVelocity: number;
  /** Past the commit point (the outermost entry is armed): crossing either way plays the `threshold` haptic. */
  armed: boolean;
}

export interface ItemSwipeController {
  readonly enabled: boolean;
  readonly leading: ReadonlyArray<ItemSwipeAction>;
  readonly trailing: ReadonlyArray<ItemSwipeAction>;
  readonly behavior: ItemSwipeBehavior;
  readonly phase: SwipePhase;
  readonly travel: Animated.Value;
  readonly inlineSign: 1 | -1;
  /** The frame's responder and touch handlers (spread on the clipping frame). */
  readonly handlers: SwipeHandlers;
  /** True while the row rests open or is held out: a press on its content closes it instead of activating. */
  isOpen(): boolean;
  close(): void;
  activateEntry(entry: ItemSwipeAction): void;
  /** The row's accessibility actions (one per enabled entry) and their dispatcher; `null` without swipe actions. */
  readonly accessibility: {
    actions: AccessibilityActionInfo[];
    perform(name: string): boolean;
  } | null;
  onRowLayout(event: LayoutChangeEvent): void;
  onPanelLayout(side: SwipeSide): (event: LayoutChangeEvent) => void;
  readonly rowWidth: number;
  /** The frame's physical drag directions for a native gesture owner (platform/gestureOwnerView), from live state. */
  readonly owns: GestureOwns;
  /** The touch frame and its props (platform/dragOwner). */
  readonly Frame: OwnerViewComponent;
  readonly frameProps: DragOwnerFrameProps;
  /** Set when the native swipe row runs the gesture (platform/gestures): the host's props, wired to this controller. */
  readonly native: ItemNativeSwipe | null;
}

/** What ItemSwipeFrame hands the native swipe-row host (the rest of NativeSwipeRowProps is the frame's). */
export type ItemNativeSwipe = Pick<
  NativeSwipeRowProps,
  | 'leadingWidth'
  | 'trailingWidth'
  | 'behavior'
  | 'isRTL'
  | 'isReduceMotion'
  | 'isEnabled'
  | 'leadingDrag'
  | 'trailingDrag'
  | 'metrics'
  | 'offset'
  | 'onBegin'
  | 'onThreshold'
  | 'onSettle'
  | 'onCommit'
  | 'ref'
>;

/** The native swipe row's revision that honours a row's back-gesture contract (`leadingDrag` / `trailingDrag`). */
export const SWIPE_ROW_BACK_GESTURE_REVISION = 2;

/**
 * The native swipe row's per-side drag rules for a row's `backGesture` (the drawn rule, platform/dragOwner): the back
 * direction uncovers the leading side, so `always` and `atLeadingEdge` (a row is no scroller) give it to the back
 * gesture (`none`: a closed row does not take it; the leading entries stay reachable through the accessibility
 * actions, which snap the row), `never` keeps it (`hold` without leading entries, which only rubber-bands; a row with
 * them opens as usual), and undeclared keeps revision 1's rule. The forward (trailing) side has no back gesture to give.
 * An open row closes first under every value.
 */
export function nativeSwipeDrags(
  backGesture: BackGesture | undefined,
  hasLeading: boolean,
): {leadingDrag: SwipeRowDrag; trailingDrag: SwipeRowDrag} {
  const leadingDrag: SwipeRowDrag =
    backGesture === 'always' || backGesture === 'atLeadingEdge'
      ? 'none'
      : backGesture === 'never' && !hasLeading
        ? 'hold'
        : 'panel';
  return {leadingDrag, trailingDrag: 'panel'};
}

/**
 * The row's `owns` (platform/gestureOwnerView): a closed row owns the drag toward each side that has entries (in LTR
 * leading entries are revealed by a drag to the right); a row that is not idle (dragging, settling, resting open,
 * held out) owns both horizontal directions, so closing an open row is the row's drag. Disabled: nothing.
 */
export function swipeOwns({
  enabled,
  phase,
  leading,
  trailing,
  inlineSign,
}: {
  enabled: boolean;
  phase: SwipePhase;
  leading: ReadonlyArray<ItemSwipeAction>;
  trailing: ReadonlyArray<ItemSwipeAction>;
  inlineSign: 1 | -1;
}): GestureOwns {
  if (!enabled || (leading.length === 0 && trailing.length === 0)) {
    return NO_OWNS;
  }
  if (phase !== 'idle') {
    return {left: true, right: true};
  }
  return ownsFrom(direction => {
    if (direction !== 'left' && direction !== 'right') {
      return false;
    }
    const towardInlineEnd = (direction === 'right' ? 1 : -1) * inlineSign > 0;
    return (towardInlineEnd ? leading : trailing).length > 0;
  });
}

type Handler = (event: GestureResponderEvent) => void;
export interface SwipeHandlers {
  onStartShouldSetResponderCapture: (event: GestureResponderEvent) => boolean;
  onStartShouldSetResponder: () => boolean;
  onMoveShouldSetResponder: (event: GestureResponderEvent) => boolean;
  onResponderGrant: () => boolean;
  onResponderMove: Handler;
  onResponderRelease: () => void;
  onResponderTerminate: () => void;
  onResponderTerminationRequest: () => boolean;
  onTouchStart: Handler;
  onTouchMove: Handler;
  onTouchEnd: Handler;
  onTouchCancel: Handler;
}

const EMPTY: ReadonlyArray<ItemSwipeAction> = [];

export function useItemSwipe({
  leading = EMPTY,
  trailing = EMPTY,
  behavior,
  enabled,
  isNative = false,
  backGesture,
  isFullSwipeAllowed = true,
}: {
  leading?: ReadonlyArray<ItemSwipeAction>;
  trailing?: ReadonlyArray<ItemSwipeAction>;
  behavior: ItemSwipeBehavior;
  enabled: boolean;
  isNative?: boolean;
  backGesture?: BackGesture | undefined;
  isFullSwipeAllowed?: boolean;
}): ItemSwipeController {
  const a = useAstryx();
  const motion = useMotion();
  const layer = useLayerContext();
  const inlineSign: 1 | -1 = a.isRTL ? -1 : 1;
  const travel = React.useRef(new Animated.Value(0)).current;
  const styles = useItemStyles();
  const [phase, setPhaseState] = React.useState<SwipePhase>('idle');
  // The row's List holds a reorder while this row is dragged (List/internal/reorderHold): from the drag's begin to where it rests.
  const listGestures = React.useContext(ListRowGestureContext);
  // A row its List still draws during a hold although it left the data: its actions would act on an index that may now
  // name another row, so none fires (List/internal/reorderHold).
  const retired = React.useContext(ListRowRetiredContext);
  const retiredRef = React.useRef(retired);
  retiredRef.current = retired;
  const listHold = React.useRef<{
    gestures: typeof listGestures;
    end: (() => void) | null;
  }>({gestures: listGestures, end: null});
  listHold.current.gestures = listGestures;
  const [rowWidth, setRowWidth] = React.useState(0);

  const lockDistance = styles.swipe.axisLock.width;
  // Haptics (capabilities/hapticMap): `threshold` when a drag crosses the commit point (armed) and back, `commit` when
  // a release fires the outermost entry. Tapping a revealed entry and accessibility actions play nothing.
  const haptics = useHaptics();
  // The settle spring (theme/springs `quick`, as the theme tunes it); a release continues at the finger's speed.
  const rowSpring = useSpring(ITEM_SWIPE.spring);
  const live = React.useRef({
    leading,
    trailing,
    behavior,
    enabled,
    inlineSign,
    reduced: a.isReduceMotion,
    easing: motion.easing,
    lockDistance,
    haptics,
    isNative,
    isFullSwipeAllowed,
    spring: rowSpring,
  });
  live.current = {
    leading,
    trailing,
    behavior,
    enabled,
    inlineSign,
    reduced: a.isReduceMotion,
    easing: motion.easing,
    lockDistance,
    haptics,
    isNative,
    isFullSwipeAllowed,
    spring: rowSpring,
  };
  // Native path: the host's command handle, the panels' widths it snaps to, and a snap that will leave the row held out.
  const nativeHandle = React.useRef<NativeSwipeRowHandle>(null);
  const [panelWidths, setPanelWidths] = React.useState({
    leading: 0,
    trailing: 0,
  });
  const holdAfterSnap = React.useRef(false);
  const phaseRef = React.useRef<SwipePhase>('idle');
  const restingSide = React.useRef<SwipeSide>('leading');
  /** The physical travel the row sits at (kept beside the Animated value, which a native animation owns). */
  const current = React.useRef(0);
  const widths = React.useRef({row: 0, leading: 0, trailing: 0});
  const lock = React.useRef<{axis: SwipeAxis | 'refused'; side: SwipeSide}>({
    axis: 'pending',
    side: 'leading',
  });
  const gesture = React.useRef<{
    key: number;
    x0: number;
    y0: number;
    asked: boolean;
    owned: boolean;
    following: boolean;
  }>({key: 0, x0: 0, y0: 0, asked: false, owned: false, following: false});
  const velocity = React.useRef(createVelocityTracker()).current;
  // The row is a drag owner (platform/dragOwner): a navigator above (JavaScript or the platform's content-wide back
  // swipe) defers a drag the row takes; the screen-edge back swipe still goes back (no `ownsEdge`, as in Mail).
  const canHandleRef = React.useRef<(direction: GestureDirection) => boolean>(
    () => false,
  );
  // a11y-alternative: `accessibility.actions` below (one custom action per swipe entry) run the same entry actions; Item.tsx puts them on the row.
  // Close first: an open or moving row keeps both directions whatever the back-gesture contract (a back-direction drag
  // closes it, as in Mail); only a closed row gives the back direction away (or keeps it, `never`). An open row says
  // `never` rather than nothing — also when the row declares nothing — so no enclosing declaration (a BackGestureView,
  // a Pager at its first page) lets the back gesture begin over it.
  const frameBackGesture = phase === 'idle' ? backGesture : 'never';
  const dragOwner = useDragOwner({
    owns: swipeOwns({enabled, phase, leading, trailing, inlineSign}),
    canHandle: direction => canHandleRef.current(direction),
    enabled,
    backGesture: frameBackGesture,
    isRTL: a.isRTL,
  });
  const ownerBinding = dragOwner;
  const owner = React.useRef(ownerBinding);
  owner.current = ownerBinding;
  const drag = React.useRef<Drag | null>(null);
  const inside = React.useRef(false);

  const api = React.useMemo(() => {
    const setPhase = (next: SwipePhase) => {
      phaseRef.current = next;
      const hold = listHold.current;
      if (next === 'dragging' && hold.end === null && hold.gestures !== null) {
        hold.end = hold.gestures.begin();
      } else if (next !== 'dragging' && hold.end !== null) {
        const end = hold.end;
        hold.end = null;
        end();
      }
      setPhaseState(next);
    };
    const self = {close: () => close()};
    // `velocity`: the travel's speed now (dp/s), so a release continues without a jump.
    const move = (
      target: number,
      onDone: () => void,
      kind: 'spring' | 'slide',
      velocity = 0,
    ) => {
      travel.stopAnimation();
      if (live.current.reduced) {
        travel.setValue(target);
        current.current = target;
        onDone();
        return;
      }
      const animation =
        kind === 'spring'
          ? Animated.spring(travel, {
              toValue: target,
              useNativeDriver: USE_NATIVE_DRIVER,
              isInteraction: false,
              ...live.current.spring.config({
                velocity,
                overshootClamping: true,
              }),
            })
          : Animated.timing(travel, {
              toValue: target,
              duration: ITEM_SWIPE.slideOutMs,
              easing: live.current.easing,
              useNativeDriver: USE_NATIVE_DRIVER,
              isInteraction: false,
            });
      animation.start(({finished}) => {
        if (!finished) {
          return;
        }
        current.current = target;
        onDone();
      });
    };
    const settle = (
      target: number,
      landing: 'idle' | 'resting',
      velocity = 0,
    ) => {
      setPhase('settling');
      move(
        target,
        () => {
          setPhase(landing);
          if (landing === 'resting') {
            if (openRow && openRow !== self) {
              openRow.close();
            }
            openRow = self;
          } else if (openRow === self) {
            openRow = null;
          }
        },
        'spring',
        velocity,
      );
    };
    const outer = (side: SwipeSide) => {
      const entries =
        side === 'leading' ? live.current.leading : live.current.trailing;
      return entries[entries.length - 1];
    };
    /** Fires an entry; true when the row holds out afterwards (`hasRemoval`). */
    const fire = (entry: ItemSwipeAction | undefined): boolean => {
      if (!entry || entry.isDisabled === true || retiredRef.current) {
        return false;
      }
      entry.onActivate();
      return entry.hasRemoval === true;
    };
    const slideOut = (side: SwipeSide, then: () => void) => {
      if (openRow === self) {
        openRow = null;
      }
      setPhase('settling');
      move(
        signOf(side) *
          live.current.inlineSign *
          (widths.current.row + ITEM_SWIPE.slideOutOvershoot),
        then,
        'slide',
      );
    };
    const slideOutAndFire = (side: SwipeSide) => {
      live.current.haptics.commit();
      slideOut(side, () => {
        if (fire(outer(side))) {
          setPhase('held');
        } else {
          settle(0, 'idle');
        }
      });
    };
    // Native path: the host moves the row (snapTo) and reports where it came to rest (onSettle).
    const snap = (index: SwipeRowSnap) => {
      setPhase('settling');
      nativeHandle.current?.snapTo({index});
    };
    const outIndex = (side: SwipeSide): SwipeRowSnap =>
      side === 'leading'
        ? SWIPE_ROW_SNAP.leadingOut
        : SWIPE_ROW_SNAP.trailingOut;
    const close = () => {
      if (phaseRef.current !== 'resting') {
        return;
      }
      if (live.current.isNative) {
        snap(SWIPE_ROW_SNAP.closed);
      } else {
        settle(0, 'idle');
      }
    };
    /** Fires an entry from a resting row (a tap on it) or from anywhere (`always`: an accessibility action, native path). */
    const activateEntry = (entry: ItemSwipeAction) => {
      if (phaseRef.current !== 'resting' || entry.isDisabled === true) {
        return;
      }
      const side = restingSide.current;
      if (live.current.isNative) {
        holdAfterSnap.current = fire(entry);
        snap(holdAfterSnap.current ? outIndex(side) : SWIPE_ROW_SNAP.closed);
        return;
      }
      if (fire(entry)) {
        slideOut(side, () => setPhase('held'));
      } else {
        settle(0, 'idle');
      }
    };
    /** An accessibility action on the native path: fire, and an entry that holds the row out moves it out (snapTo). */
    const performNative = (entry: ItemSwipeAction, side: SwipeSide) => {
      if (fire(entry)) {
        holdAfterSnap.current = true;
        if (openRow === self) {
          openRow = null;
        }
        snap(outIndex(side));
      }
    };
    // The host's events come as one object each (principle 9; `isArmed` per D8).
    const nativeEvents = {
      onBegin: ({side}: {side: SwipeRowSide}) => {
        if (openRow && openRow !== self) {
          openRow.close();
        }
        live.current.haptics.prepare('threshold');
        restingSide.current = side;
        setPhase('dragging');
      },
      onThreshold: ({isArmed}: {isArmed: boolean}) =>
        live.current.haptics.threshold(isArmed),
      onSettle: ({index}: {index: SwipeRowSnap}) => {
        if (
          index === SWIPE_ROW_SNAP.leading ||
          index === SWIPE_ROW_SNAP.trailing
        ) {
          restingSide.current =
            index === SWIPE_ROW_SNAP.leading ? 'leading' : 'trailing';
          setPhase('resting');
          if (openRow && openRow !== self) {
            openRow.close();
          }
          openRow = self;
          return;
        }
        if (openRow === self) {
          openRow = null;
        }
        if (index === SWIPE_ROW_SNAP.closed) {
          holdAfterSnap.current = false;
          setPhase('idle');
          return;
        }
        // Out past an edge: only a fired entry that holds the row out sends it there.
        holdAfterSnap.current = false;
        setPhase('held');
      },
      onCommit: ({side}: {side: SwipeRowSide}) => {
        live.current.haptics.commit();
        if (openRow === self) {
          openRow = null;
        }
        if (fire(outer(side))) {
          setPhase('held');
        } else {
          snap(SWIPE_ROW_SNAP.closed);
        }
      },
    };
    const startDrag = (side: SwipeSide) => {
      const panelWidth = widths.current[side];
      drag.current = {
        side,
        base: current.current * live.current.inlineSign,
        panelWidth,
        commitPx: live.current.isFullSwipeAllowed
          ? commitPoint(panelWidth, widths.current.row)
          : panelWidth,
        raw: 0,
        velocity: 0,
        travelVelocity: 0,
        armed: false,
      };
      live.current.haptics.prepare('threshold');
      setPhase('dragging');
    };
    /** Decides the touch's axis from its travel; claims (true) only a horizontal drag toward a side with entries. */
    const decide = (dx: number, dy: number): boolean => {
      const state = lock.current;
      if (state.axis !== 'pending') {
        return state.axis === 'horizontal';
      }
      const axis = swipeAxis(dx, dy, live.current.lockDistance);
      if (axis === 'pending') {
        return false;
      }
      const resting = phaseRef.current === 'resting';
      if (axis === 'vertical') {
        state.axis = 'vertical';
        if (resting) {
          close();
        }
        return false;
      }
      const side: SwipeSide = resting
        ? restingSide.current
        : dx * live.current.inlineSign > 0
          ? 'leading'
          : 'trailing';
      const entries =
        side === 'leading' ? live.current.leading : live.current.trailing;
      if (entries.length === 0) {
        state.axis = 'refused';
        return false;
      }
      state.axis = 'horizontal';
      state.side = side;
      return true;
    };
    const follow = (dx: number, vx: number) => {
      const active = drag.current;
      if (!active) {
        return;
      }
      const sign = signOf(active.side);
      const raw = Math.max(
        0,
        dx * live.current.inlineSign * sign + active.base * sign,
      );
      const offset = swipeOffset(raw, active.commitPx);
      current.current = sign * live.current.inlineSign * offset;
      travel.setValue(current.current);
      active.raw = raw;
      active.velocity = vx * live.current.inlineSign * sign;
      active.travelVelocity = vx;
      // Without a full swipe nothing arms: past the panel the row only resists.
      const armed = live.current.isFullSwipeAllowed && raw >= active.commitPx;
      if (armed !== active.armed) {
        active.armed = armed;
        live.current.haptics.threshold(armed);
      }
    };
    const end = (cancelled: boolean) => {
      const active = drag.current;
      drag.current = null;
      if (!active) {
        // A touch the row took at its start (a resting row's content) that never became a drag: a tap closes it.
        if (lock.current.axis !== 'horizontal') {
          close();
        }
        return;
      }
      if (cancelled) {
        settle(0, 'idle');
        return;
      }
      const outcome = live.current.isFullSwipeAllowed
        ? swipeRelease({
            raw: active.raw,
            velocity: active.velocity,
            panelWidth: active.panelWidth,
            commitPx: active.commitPx,
            behavior: live.current.behavior,
          })
        : swipeRelease({
            raw: Math.min(active.raw, active.panelWidth),
            velocity: 0,
            panelWidth: active.panelWidth,
            commitPx: Number.POSITIVE_INFINITY,
            behavior: 'reveal',
          });
      // The settle starts at the finger's speed (dp/ms; Animated's spring takes units per second). Past the commit point
      // the row moves slower than the finger (the overshoot resistance), so this overstates its speed there; harmless:
      // the settle is clamped and the row lands on its stop.
      const releaseVelocity = active.travelVelocity * 1000;
      if (outcome === 'fire') {
        slideOutAndFire(active.side);
      } else if (outcome === 'rest') {
        restingSide.current = active.side;
        settle(
          signOf(active.side) * live.current.inlineSign * active.panelWidth,
          'resting',
          releaseVelocity,
        );
      } else {
        settle(0, 'idle', releaseVelocity);
      }
    };
    const busy = () =>
      phaseRef.current === 'settling' || phaseRef.current === 'held';

    // The touch, in page coordinates from its start (the doc site's back swipe and Slider read the same; PanResponder's
    // gesture state is not used). `asked`: the row took part in this move's responder negotiation; `owned`: it holds the
    // touch as the responder; `following`: shut out of the negotiation (a scroll view above it took the touch on a
    // user-driven scroll event before the row's slop), it follows the touch from its raw touch events instead.
    // A touch start reaches the start-capture handler first (when no capture handler above claims the start) and then
    // `onTouchStart`: the first of the two begins the touch.
    let captured = false;
    const begin = (event: GestureResponderEvent) => {
      const key = touchKey(event);
      const {pageX, pageY} = event.nativeEvent;
      gesture.current = {
        key,
        x0: pageX,
        y0: pageY,
        asked: false,
        owned: false,
        following: false,
      };
      velocity.reset();
      velocity.add(pageX, pageY, event.nativeEvent.timestamp);
      lock.current = {axis: 'pending', side: 'leading'};
      if (openRow && openRow !== self) {
        // A touch on another row closes the open one and does nothing else: claimed, its press never activates (the
        // row's own swipe still may: this row is the claimant).
        openRow.close();
        owner.current.registry?.claim(key, owner.current.owner);
      }
    };
    const travelOf = (event: GestureResponderEvent) => ({
      dx: event.nativeEvent.pageX - gesture.current.x0,
      dy: event.nativeEvent.pageY - gesture.current.y0,
    });
    const track = (event: GestureResponderEvent) => {
      velocity.add(
        event.nativeEvent.pageX,
        event.nativeEvent.pageY,
        event.nativeEvent.timestamp,
      );
      return velocity.velocity().vx;
    };
    const claim = () =>
      owner.current.registry?.claim(gesture.current.key, owner.current.owner);
    const single = (event: GestureResponderEvent) =>
      (event.nativeEvent.touches?.length ?? 1) <= 1;
    const handlers = {
      onStartShouldSetResponderCapture: (event: GestureResponderEvent) => {
        if (single(event)) {
          begin(event);
          captured = true;
        }
        return false;
      },
      // A resting row takes a touch on its content (the entries, deeper, take theirs first): a tap closes it.
      onStartShouldSetResponder: () =>
        live.current.enabled && phaseRef.current === 'resting',
      onMoveShouldSetResponder: (event: GestureResponderEvent) => {
        gesture.current.asked = true;
        if (!live.current.enabled || busy() || !single(event)) {
          return false;
        }
        const {dx, dy} = travelOf(event);
        return decide(dx, dy);
      },
      // True blocks the native responder (React Native reads the grant's return value, as PanResponder's default
      // does): on Android the row's parent asks its ancestors not to intercept, so an enclosing native scroll view (a
      // horizontal strip) cannot take a drag the row already holds. On iOS it changes nothing.
      onResponderGrant: () => {
        gesture.current.owned = true;
        claim();
        travel.stopAnimation(value => {
          current.current = value;
        });
        if (lock.current.axis === 'horizontal') {
          startDrag(lock.current.side);
        }
        return true;
      },
      onResponderMove: (event: GestureResponderEvent) => {
        const vx = track(event);
        const {dx, dy} = travelOf(event);
        if (!drag.current) {
          if (lock.current.axis === 'pending' && decide(dx, dy)) {
            startDrag(lock.current.side);
          } else {
            return;
          }
        }
        follow(dx, vx);
      },
      onResponderRelease: () => {
        gesture.current.owned = false;
        end(false);
      },
      onResponderTerminate: () => {
        gesture.current.owned = false;
        end(true);
      },
      onResponderTerminationRequest: () => false,
      onTouchStart: (event: GestureResponderEvent) => {
        inside.current = true;
        if (!single(event)) {
          return;
        }
        if (!captured) {
          begin(event);
        }
        captured = false;
        owner.current.touchProps.onTouchStart(event);
      },
      onTouchMove: (event: GestureResponderEvent) => {
        const state = gesture.current;
        const wasAsked = state.asked;
        state.asked = false;
        if (state.owned || !live.current.enabled || !single(event)) {
          return;
        }
        if (!state.following) {
          // Not asked this move and not the responder: something above the row holds the touch. Follow it only when
          // no navigator took it (the protocol records a navigator's claim); a scroll view's hold is harmless here.
          const registry = owner.current.registry;
          if (wasAsked || !registry || busy()) {
            return;
          }
          const holder = registry.claimant(state.key);
          if (holder !== null && holder !== owner.current.owner) {
            return;
          }
          const {dx, dy} = travelOf(event);
          if (lock.current.axis === 'pending' && !decide(dx, dy)) {
            return;
          }
          if (lock.current.axis !== 'horizontal') {
            return;
          }
          state.following = true;
          claim();
          travel.stopAnimation(value => {
            current.current = value;
          });
          startDrag(lock.current.side);
        }
        follow(travelOf(event).dx, track(event));
      },
      onTouchEnd: (event: GestureResponderEvent) => {
        if ((event.nativeEvent.touches?.length ?? 0) > 0) {
          return;
        }
        owner.current.touchProps.onTouchEnd(event);
        if (!gesture.current.following) {
          return;
        }
        gesture.current.following = false;
        end(false);
      },
      onTouchCancel: (event: GestureResponderEvent) => {
        owner.current.touchProps.onTouchCancel(event);
        if (!gesture.current.following) {
          return;
        }
        gesture.current.following = false;
        end(true);
      },
    };
    /** Whether a drag in a physical direction is this row's (gesture-ownership protocol): toward a side with entries. */
    const canHandle = (direction: GestureDirection) => {
      if (
        !live.current.enabled ||
        busy() ||
        (direction !== 'left' && direction !== 'right')
      ) {
        return false;
      }
      if (phaseRef.current === 'resting') {
        return true;
      }
      const towardInlineEnd =
        (direction === 'right' ? 1 : -1) * live.current.inlineSign > 0;
      return (
        (towardInlineEnd ? live.current.leading : live.current.trailing)
          .length > 0
      );
    };
    return {
      handlers,
      close,
      activateEntry,
      self,
      canHandle,
      performNative,
      nativeEvents,
    };
  }, [travel, velocity]);
  canHandleRef.current = api.canHandle;

  // A resting row closes on a touch anywhere outside it (LayerProvider's touch feed; the row marks its own touches),
  // and that touch does nothing else: the row claims it in the gesture-owner registry, so a press it started (another
  // row, a button) is cancelled at once and never activates, as a UITableView's open row swallows the tap that closes
  // it (Mail, Messages). A scroll still scrolls (the claim cancels presses, not the scroll view); screen-reader actions
  // (the rows' accessibility actions) are not touches and pass.
  React.useEffect(() => {
    if (phase !== 'resting' || !layer) {
      return undefined;
    }
    inside.current = false;
    return layer.subscribeTouch(event => {
      if (inside.current) {
        inside.current = false;
        return;
      }
      api.close();
      owner.current.registry?.claim(touchKey(event), owner.current.owner);
    });
  }, [phase, layer, api]);
  React.useEffect(
    () => () => {
      if (openRow === api.self) {
        openRow = null;
      }
      // A row that unmounts mid-drag ends its List's hold.
      const end = listHold.current.end;
      listHold.current.end = null;
      end?.();
    },
    [api],
  );

  const accessibility = React.useMemo(() => {
    if (!enabled) {
      return null;
    }
    const entries = [
      ...leading.map((entry, index) => ({
        entry,
        side: 'leading' as const,
        name: `swipe-leading-${index}`,
      })),
      ...trailing.map((entry, index) => ({
        entry,
        side: 'trailing' as const,
        name: `swipe-trailing-${index}`,
      })),
    ].filter(item => item.entry.isDisabled !== true);
    if (entries.length === 0) {
      return null;
    }
    return {
      actions: entries.map(item => ({
        name: item.name,
        label: item.entry.label,
      })),
      perform(name: string): boolean {
        const hit = entries.find(item => item.name === name);
        if (!hit) {
          return false;
        }
        // Native path: the row also moves out when the entry holds it there (the host's snapTo, as keyboard and switch
        // control reach the verbs through these actions). Drawn: the verb alone.
        if (isNative) {
          api.performNative(hit.entry, hit.side);
        } else if (!retiredRef.current) {
          hit.entry.onActivate();
        }
        return true;
      },
    };
  }, [enabled, leading, trailing, isNative, api]);

  const owns = dragOwner.frameProps.owns;

  const native = React.useMemo<ItemNativeSwipe | null>(() => {
    if (!isNative || !enabled) {
      return null;
    }
    return {
      leadingWidth: leading.length > 0 ? panelWidths.leading : 0,
      trailingWidth: trailing.length > 0 ? panelWidths.trailing : 0,
      behavior,
      isRTL: a.isRTL,
      isReduceMotion: a.isReduceMotion,
      isEnabled: enabled,
      ...nativeSwipeDrags(backGesture, leading.length > 0),
      metrics: nativeMetrics(
        lockDistance,
        isFullSwipeAllowed,
        rowSpring.physics,
      ),
      offset: travel,
      ...api.nativeEvents,
      ref: nativeHandle,
    };
  }, [
    isNative,
    enabled,
    leading.length,
    trailing.length,
    panelWidths,
    behavior,
    a.isRTL,
    a.isReduceMotion,
    lockDistance,
    travel,
    api,
    isFullSwipeAllowed,
    rowSpring.physics,
    backGesture,
  ]);

  return {
    enabled,
    leading,
    trailing,
    behavior,
    phase,
    owns,
    Frame: dragOwner.Frame,
    frameProps: dragOwner.frameProps,
    travel,
    inlineSign,
    handlers: api.handlers,
    isOpen: () => phaseRef.current === 'resting' || phaseRef.current === 'held',
    close: api.close,
    activateEntry: api.activateEntry,
    accessibility,
    onRowLayout: (event: LayoutChangeEvent) => {
      const width = event.nativeEvent.layout.width;
      widths.current.row = width;
      setRowWidth(previous => (previous === width ? previous : width));
    },
    onPanelLayout: (side: SwipeSide) => (event: LayoutChangeEvent) => {
      const width = event.nativeEvent.layout.width;
      widths.current[side] = width;
      // The native host snaps to the panels' widths, so they are props (state) as well as the drawn path's ref.
      setPanelWidths(previous =>
        previous[side] === width ? previous : {...previous, [side]: width},
      );
    },
    rowWidth,
    native,
  };
}

/** The native host's gesture numbers: ITEM_SWIPE and the theme's touch slop (the drawn path reads the same). */
function nativeMetrics(
  axisLock: number,
  isFullSwipeAllowed: boolean,
  spring: {stiffness: number; damping: number; mass: number},
): SwipeRowMetrics {
  const {restFraction, overshootResistance, slideOutOvershoot, slideOutMs} =
    ITEM_SWIPE;
  // No full swipe: a commit point no drag reaches and no fling that commits (the native row only rests open or closes).
  const commitPastPanel = isFullSwipeAllowed ? ITEM_SWIPE.commitPastPanel : 1e6;
  const commitFraction = isFullSwipeAllowed ? ITEM_SWIPE.commitFraction : 0;
  const flingVelocity = isFullSwipeAllowed ? ITEM_SWIPE.flingVelocity : 1e6;
  const flingMin = isFullSwipeAllowed ? ITEM_SWIPE.flingMin : 1e6;
  return {
    axisLock,
    commitPastPanel,
    commitFraction,
    restFraction,
    overshootResistance,
    flingVelocity,
    flingMin,
    slideOutOvershoot,
    slideOutMs,
    spring: {
      stiffness: spring.stiffness,
      damping: spring.damping,
      mass: spring.mass,
    },
  };
}

/** Reads an accessibility action event for the row: true when it was one of the row's swipe entries. */
export function performSwipeAction(
  controller: ItemSwipeController,
  event: AccessibilityActionEvent,
): boolean {
  return (
    controller.accessibility?.perform(event.nativeEvent.actionName) ?? false
  );
}

/** The clipping frame: both panels behind the row, the row translated by the drag. */
export function ItemSwipeFrame({
  controller,
  isSquare = false,
  testID,
  children,
}: {
  controller: ItemSwipeController;
  isSquare?: boolean;
  testID?: string;
  children: React.ReactNode;
}): React.JSX.Element {
  const s = useItemStyles();
  const {travel, inlineSign, rowWidth, leading, trailing} = controller;
  // The touch frame is the gesture-owner view (a plain View unless a native bridge provides one), or — when the engine
  // set runs the swipe natively — the native swipe row, which owns the gesture itself.
  const OwnerView = controller.Frame;
  const NativeSwipeRow = useNativeSwipeRow();
  const content = (
    <>
      {rowWidth > 0 && leading.length > 0 ? (
        <SwipePanel
          side="leading"
          entries={leading}
          controller={controller}
          offset={-inlineSign * rowWidth}
          {...(testID !== undefined ? {testID: `${testID}-leading`} : null)}
        />
      ) : null}
      {rowWidth > 0 && trailing.length > 0 ? (
        <SwipePanel
          side="trailing"
          entries={trailing}
          controller={controller}
          offset={inlineSign * rowWidth}
          {...(testID !== undefined ? {testID: `${testID}-trailing`} : null)}
        />
      ) : null}
      <Animated.View
        style={{transform: [{translateX: travel}]}}
        {...(testID !== undefined ? {testID: `${testID}-row`} : null)}>
        {children}
      </Animated.View>
    </>
  );
  if (controller.native !== null && NativeSwipeRow !== null) {
    return (
      <NativeSwipeRow
        {...controller.native}
        style={[s.swipe.frame, isSquare && s.swipe.squareFrame]}
        onLayout={controller.onRowLayout}
        onTouchStart={controller.handlers.onTouchStart}
        {...(testID !== undefined ? {testID} : null)}>
        {content}
      </NativeSwipeRow>
    );
  }
  return (
    <OwnerView
      {...controller.frameProps}
      style={[s.swipe.frame, isSquare && s.swipe.squareFrame]}
      onLayout={controller.onRowLayout}
      {...controller.handlers}
      {...(testID !== undefined ? {testID} : null)}>
      {content}
    </OwnerView>
  );
}

/**
 * A side's panel: as wide as the row, its edge glued to the row's edge (travel ∓ the row's width), clipped; the entries
 * inside are counter-translated, so they stay put at the frame's edge while the row uncovers them.
 */
function SwipePanel({
  side,
  entries,
  controller,
  offset,
  testID,
}: {
  side: SwipeSide;
  entries: ReadonlyArray<ItemSwipeAction>;
  controller: ItemSwipeController;
  offset: number;
  testID?: string;
}): React.JSX.Element {
  const s = useItemStyles();
  const {travel} = controller;
  const shift = React.useMemo(
    () => Animated.add(travel, offset),
    [travel, offset],
  );
  const counter = React.useMemo(() => Animated.multiply(shift, -1), [shift]);
  const outer = entries[entries.length - 1]!;
  const isLive =
    controller.phase === 'resting' && controller.behavior === 'reveal';
  return (
    <Animated.View
      pointerEvents={isLive ? 'box-none' : 'none'}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        s.swipe.panel,
        s.swipe.fill[outer.variant ?? 'accent'],
        {transform: [{translateX: shift}]},
      ]}
      {...(testID !== undefined ? {testID} : null)}>
      <Animated.View
        pointerEvents="box-none"
        style={[
          s.swipe.entries,
          side === 'leading' ? s.swipe.entriesLeading : s.swipe.entriesTrailing,
          {transform: [{translateX: counter}]},
        ]}>
        <View
          style={[
            s.swipe.entriesRow,
            side === 'leading' && s.swipe.entriesRowLeading,
          ]}
          onLayout={controller.onPanelLayout(side)}>
          {/* The component inspector skips the entries: at rest they sit behind the row (an animated offset the measured
              layout does not include), so their icons would be outlined where nothing of them is drawn. */}
          <InspectSuppress>
            {entries.map((entry, index) => (
              <SwipeEntry
                key={entry.id ?? entry.label}
                entry={entry}
                controller={controller}
                isLive={isLive}
                {...(testID !== undefined
                  ? {testID: `${testID}-${index}`}
                  : null)}
              />
            ))}
          </InspectSuppress>
        </View>
      </Animated.View>
    </Animated.View>
  );
}

function SwipeEntry({
  entry,
  controller,
  isLive,
  testID,
}: {
  entry: ItemSwipeAction;
  controller: ItemSwipeController;
  isLive: boolean;
  testID?: string;
}): React.JSX.Element {
  const s = useItemStyles();
  const variant = entry.variant ?? 'accent';
  const isDisabled = entry.isDisabled === true;
  const {hitSlop, onLayout} = useHitSlopLayout();
  const fill = isDisabled ? s.swipe.disabledFill : s.swipe.fill[variant];
  const ink = isDisabled ? s.swipe.disabledInk : s.swipe.ink[variant];
  const content = (
    <>
      {entry.icon}
      <RNText style={[s.swipe.entryLabel, ink]} numberOfLines={1}>
        {entry.label}
      </RNText>
    </>
  );
  // `commit`, or a row not resting open: a presentational block (the release fires the outermost entry).
  if (!isLive || controller.behavior === 'commit') {
    return (
      <View
        style={[s.swipe.entry, fill]}
        {...(testID !== undefined ? {testID} : null)}>
        {content}
      </View>
    );
  }
  return (
    <Pressable
      onLayout={onLayout}
      hitSlop={hitSlop}
      disabled={isDisabled}
      onPress={() => controller.activateEntry(entry)}
      style={[s.swipe.entry, fill]}
      {...(testID !== undefined ? {testID} : null)}>
      {content}
    </Pressable>
  );
}
