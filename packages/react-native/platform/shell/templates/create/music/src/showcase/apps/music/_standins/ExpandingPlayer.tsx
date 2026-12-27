// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * HAND-BUILT STAND-IN — an expanding full-screen player panel with an interactive drag (no Astryx counterpart; the
 * navigation tier's `fullScreenModal` route cannot follow a finger, and `BottomSheet` is a Modal with detents, not a
 * full-screen surface that grows out of a docked bar).
 *
 * - `ExpansionProvider` holds one progress value (0 = collapsed into the mini player, 1 = open full screen).
 * - `useExpandDrag()` gives the mini player a pan handler: a drag up (past the touch slop, mostly vertical) takes the
 *   touch from its buttons and lifts the panel with the finger; release opens it past half way or on an upward fling,
 *   else it falls back. A tap still opens it (the caller's `open()`).
 * - `ExpandingPanel` is the full-screen panel: it follows the progress, and a mostly vertical drag down anywhere on it
 *   that no child control took (the scrubber and volume sliders keep theirs) pulls it down; release closes it past a
 *   third of the way or on a downward fling, else it springs back (the native drag holds the third as a release line:
 *   `panelDragEdges`). Android's back closes it; while open it is modal to
 *   screen readers and the escape gesture closes it.
 * - Motion: a critically damped spring that settles in about `motion.medium`; under Reduce Motion it jumps.
 * - Shape (iOS, where the mini player is an inset capsule in the tab accessory): the panel grows out of the capsule.
 *   At the mini drag's closed rest it is the capsule (its width, centred, and its half-height corners) and it widens to
 *   the full window with the page's top corners as it rises, in step with the drag position (`capsuleMorph`), all on
 *   the UI thread: the scale and the corner radius are interpolations of the native drag's value. A full-width mini row
 *   (Android) keeps the panel's shape unchanged. Reference unverified: no simulator image the capture lanes run carries
 *   Apple Music (or Podcasts), so the even interpolation over the whole rise follows UIKit's zoom transition model
 *   (the source frame interpolated with progress), not a capture of Music itself. The close mirrors it: the shape follows
 *   the panel's top edge (the sum of both native drags), and a drag down or the close button lands the panel on the
 *   capsule (`panelClosedRest`) before the mini player takes over again. The panel's frame closes onto the capsule's whole
 *   frame (its bottom edge rises too, so the tab bar under it shows in step: `capsuleClipRanges`) and it fades into the
 *   mini player and its glass over its last capsule heights of travel (`capsuleFadeRange`), so nothing appears in one
 *   frame when the spring's rest unmounts it.
 * - Gesture ownership (the library's one declaration, `useDragOwner`): the mini player's frame owns a drag up, the
 *   panel's a drag down; horizontal drags on either stay the back swipe's and the page's, and JS navigators defer only
 *   to the owned direction.
 * - Haptics (`useHaptics`, R37): while dragging, crossing the release point plays the library's `threshold` moment —
 *   armed when a release would now open (or close) it, disarmed when the finger goes back — as the library's swipe
 *   rows do at their commit point; taps (open, the grabber) play nothing.
 */
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Animated,
  PanResponder,
  Platform,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import type {
  ColorValue,
  GestureResponderEvent,
  GestureResponderHandlers,
  LayoutChangeEvent,
  PanResponderGestureState,
  ViewProps,
} from 'react-native';
import {
  useAstryx,
  useBackHandler,
  useHaptics,
  useSpring,
} from '@astryxdesign/react-native';
import type {Haptics} from '@astryxdesign/react-native';
import {
  useDragOwner,
  useMotion,
  useNativeDragSnap,
} from '@astryxdesign/react-native';
import type {
  DragSnapEdges,
  DragSnapMetrics,
  DragSnapState,
  DragSnapThresholdEvent,
  NativeDragSnapHandle,
} from '@astryxdesign/react-native';
import type {DragOwner, DragOwnerFrameProps} from '@astryxdesign/react-native';
import {useIsFocused} from '../../../../nav';

/** The mini player's drag: up only (it lifts the panel). */
const MINI_OWNS = Object.freeze({up: true});
/** The open panel's drag: down only (it pulls the panel closed). */
const PANEL_OWNS = Object.freeze({down: true});

/** Points per millisecond: a flick faster than this decides the direction regardless of distance. */
export const FLING_VELOCITY = 0.5;
const SETTLE_TIME_CONSTANTS = 6;

interface ExpansionValue {
  progress: Animated.Value;
  isOpen: boolean;
  /** Mounted while open, dragging or animating. */
  isMounted: boolean;
  /**
   * The panel grows out of an inset capsule and fades into it (iOS tab accessory, located and laid out): the mini player
   * then stays drawn under the panel while it is open (inert and hidden from screen readers), so the panel's fade lands on it.
   */
  isCapsule: boolean;
  open: () => void;
  close: () => void;
  /** Drag plumbing for the two handles. */
  begin: () => void;
  drag: (progress: number) => void;
  end: (target: 0 | 1) => void;
  /** The native path (platform DragSnap), or null without it: both drags run on the UI thread. */
  native: NativeExpansion | null;
}

/**
 * The native drags (no motion in JS). Two values in dp, each driven by its own drag view between two
 * rests: `miniY` by the mini player's drag up, between 0 (open) and the mini player's top edge in the window
 * (`miniRest`, so the panel rises from the bar and keeps the finger's grab point 1:1); `panelY` by the open panel's drag
 * down, between 0 (open) and the window height (out of sight). The panel sits at miniY + panelY, so each drag moves it
 * while the other rests; after a close the mini value is re-anchored closed (its index) and the panel's put back open,
 * out of sight.
 */
interface NativeExpansion {
  readonly miniY: Animated.Value;
  readonly panelY: Animated.Value;
  readonly height: number;
  /** The mini drag's closed rest: the bar's top edge in the window once a touch has located it, else the window height. */
  readonly miniRest: number;
  /**
   * A touch on the bar (or, on Android, its layout) located its top edge in the window (dp), or null when it could not.
   * `since` is `locateEpoch()` read when the measure started: a result that lands after a drag, a snap or a tap's open
   * began since then only updates the rest and never places the view (a late place would park the panel at the bar).
   */
  reportMiniTop(top: number | null, since?: number): void;
  /** Bumped whenever the views start moving (a drag, a snap command, a rest): stamps a measure's start. */
  locateEpoch(): number;
  /** The bar's laid-out size (the capsule the panel grows out of), or null before its first layout. */
  readonly miniSize: MiniBarSize | null;
  reportMiniSize(size: MiniBarSize): void;
  /** The open panel's drag ends: the close line a third of the way down (panelDragEdges). */
  readonly panelVertical: DragSnapEdges;
  readonly miniIndex: 0 | 1;
  readonly miniRef: React.RefObject<NativeDragSnapHandle | null>;
  readonly panelRef: React.RefObject<NativeDragSnapHandle | null>;
  readonly metrics: DragSnapMetrics;
  readonly isReduceMotion: boolean;
  readonly isRTL: boolean;
  onDragState(event: {readonly state: DragSnapState}): void;
  onSnap(event: {readonly index: number; readonly isChosen: boolean}): void;
}

/** The bar's size as laid out (dp): the accessory sizes it, so its width is the capsule's on iOS and the window's on Android. */
export interface MiniBarSize {
  readonly width: number;
  readonly height: number;
}

/**
 * The panel's shape at the mini drag's closed rest when the bar is an inset capsule: the uniform scale (about the
 * panel's top centre) that makes the full-window panel the capsule's width, and the top corner radius before that scale
 * that draws the capsule's half-height corners after it. Null when the bar spans the window (no capsule to grow out of)
 * or its size is unknown: the panel keeps its shape.
 */
export function capsuleMorph(
  bar: MiniBarSize | null,
  windowWidth: number,
): {readonly scale: number; readonly radius: number} | null {
  if (
    bar === null ||
    !(bar.width > 0) ||
    !(bar.height > 0) ||
    !(windowWidth > 0) ||
    bar.width >= windowWidth - 0.5
  ) {
    return null;
  }
  const scale = bar.width / windowWidth;
  return {scale, radius: bar.height / 2 / scale};
}

/**
 * The interpolations the panel draws from the mini drag's value (0 open, `miniRest` closed): scale 1 and the page's
 * top radius when open, the capsule's when closed, evenly in between and clamped past the rests.
 */
export function capsuleMorphRanges(
  morph: {readonly scale: number; readonly radius: number},
  miniRest: number,
  pageRadius: number,
): {
  readonly inputRange: [number, number];
  readonly scale: [number, number];
  readonly radius: [number, number];
} {
  return {
    inputRange: [0, miniRest],
    scale: [1, morph.scale],
    radius: [pageRadius, morph.radius],
  };
}

/**
 * Where the open panel's native drag closes to: the capsule's top (the mini drag's closed rest) when the panel grows
 * out of a capsule, so the close shrinks it back into the capsule; else the window's bottom edge (unchanged).
 */
export function panelClosedRest(
  morph: {readonly scale: number; readonly radius: number} | null,
  miniRest: number,
  height: number,
): number {
  return morph !== null && miniRest > 0 && miniRest < height
    ? miniRest
    : height;
}

export function capsuleClipRanges(
  morph: {readonly scale: number; readonly radius: number},
  bar: MiniBarSize,
  miniRest: number,
  height: number,
): {
  readonly inputRange: [number, number];
  readonly clipShift: [number, number];
  readonly contentShift: [number, number];
  readonly radius: [number, number];
} {
  const closedHeight = Math.min(height, bar.height / morph.scale);
  return {
    inputRange: [0, miniRest],
    clipShift: [0, closedHeight - height],
    contentShift: [0, height - closedHeight],
    radius: [0, morph.radius],
  };
}

/** How many capsule heights of travel above the capsule the panel takes to fade into the mini player (and out of it). */
export const CAPSULE_FADE_HEIGHTS = 1.5;

/**
 * The panel's opacity against its top edge: opaque until it is within `CAPSULE_FADE_HEIGHTS` capsule heights of the
 * capsule, then fading to clear on it, so it cross-fades into the mini player and its glass (both drawn under it) as it
 * arrives, rather than covering them until the spring's rest event (the critically damped spring crawls the last few
 * points for ~0.25 s). The open drag and a tap's open run the same range the other way: the panel fades in as it leaves
 * the capsule. Native driver only.
 */
export function capsuleFadeRange(
  miniRest: number,
  bar: MiniBarSize,
): {readonly inputRange: [number, number]; readonly opacity: [number, number]} {
  const distance = Math.max(
    1,
    Math.min(miniRest, bar.height * CAPSULE_FADE_HEIGHTS),
  );
  return {inputRange: [miniRest - distance, miniRest], opacity: [1, 0]};
}

export function accessoryChromeHidden(expansion: {
  readonly isMounted: boolean;
  readonly isOpen: boolean;
}): boolean {
  return expansion.isMounted && !expansion.isOpen;
}

/** Both native drags: free between the rests, held past them (no rubber band, no dismiss). */
const BETWEEN_RESTS: DragSnapEdges = {
  before: 0,
  after: 0,
  dismissBefore: Number.NaN,
  dismissAfter: Number.NaN,
};

/** The share of the window a drag down on the open panel must pass for a slow release to close it. */
export const CLOSE_FRACTION = 1 / 3;

/**
 * The open panel's native drag: the same rests, plus a release line a third of the way down. The view releases to the
 * nearest rest (half way between two); with `stepPerFling` a release past the line steps to the next rest instead
 * (dragSnapRelease: "a throw from a taller stop steps to the next stop"), and `canDismiss` false keeps the line from
 * dismissing, so a slow release past a third closes and one short of it springs back, all on the UI thread.
 */
export function panelDragEdges(height: number): DragSnapEdges {
  return {...BETWEEN_RESTS, dismissAfter: height * CLOSE_FRACTION};
}

/**
 * The mini drag's closed rest: the bar's top edge in the window when a touch has located it for this window height,
 * else the window height. With the window height the panel would rise from the screen's bottom edge and trail the
 * finger by the distance from the bar to that edge for the whole drag.
 */
export function miniClosedRest(
  located: {readonly top: number; readonly height: number} | null,
  height: number,
): number {
  return located !== null &&
    located.height === height &&
    located.top > 0 &&
    located.top < height
    ? located.top
    : height;
}

/**
 * The bar's top edge in the window from a touch on it (dp): the finger's window y, less its y in the touched view, less
 * that view's offset in the bar. Native touch coordinates, so it holds wherever the host docks the bar (a system tab
 * accessory included, whose window position a layout measure cannot see; the offset inside the bar it can). Null when
 * it is not a finite position.
 */
export function miniTopFromTouch(
  pageY: number,
  locationY: number,
  offsetInBar: number,
): number | null {
  const top = pageY - locationY - offsetInBar;
  return Number.isFinite(top) ? top : null;
}

interface MeasurableTarget {
  measureInWindow(
    callback: (x: number, y: number, width: number, height: number) => void,
  ): void;
}

interface PageMeasurableTarget {
  measure(
    callback: (
      x: number,
      y: number,
      width: number,
      height: number,
      pageX: number,
      pageY: number,
    ) => void,
  ): void;
}

const isMeasurableOnPage = (value: unknown): value is PageMeasurableTarget =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as {measure?: unknown}).measure === 'function';

const isMeasurable = (value: unknown): value is MeasurableTarget =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as {measureInWindow?: unknown}).measureInWindow === 'function';

const ExpansionContext = createContext<ExpansionValue | null>(null);
ExpansionContext.displayName = 'ExpandingPlayerContext';

export function useExpansion(): ExpansionValue {
  const value = useContext(ExpansionContext);
  if (!value) {
    throw new Error('useExpansion needs ExpansionProvider');
  }
  return value;
}

export function ExpansionProvider({
  children,
  onOpenChange,
}: {
  children: React.ReactNode;
  onOpenChange?: (open: boolean) => void;
}): React.JSX.Element {
  const a = useAstryx();
  const motion = useMotion();
  const [progress] = useState(() => new Animated.Value(0));
  const [isOpen, setOpen] = useState(false);
  const [isMounted, setMounted] = useState(false);
  const current = useRef(0);
  const notify = useRef(onOpenChange);
  notify.current = onOpenChange;
  const {height, width} = useWindowDimensions();
  const NativeDrag = useNativeDragSnap();
  const isNative = NativeDrag !== null;
  const [miniY] = useState(() => new Animated.Value(height));
  const [panelY] = useState(() => new Animated.Value(0));
  const [miniIndex, setMiniIndex] = useState<0 | 1>(1);
  const [miniTop, setMiniTop] = useState<{
    readonly top: number;
    readonly height: number;
  } | null>(null);
  const miniRef = useRef<NativeDragSnapHandle>(null);
  const closedAtRest = useRef(true);
  closedAtRest.current = !isMounted && miniIndex === 1;
  // The measures that locate the bar answer asynchronously (two window measures, a UI round trip each), so a result can
  // land after the touch that started it became a drag or a tap that opened the panel; placing the view then would stop
  // its open spring or move it under the finger, parking the panel at the bar. `epoch` dates each measure; `placed` is
  // the rest the view was last placed on, so a touch on a bar already located places nothing.
  const epoch = useRef(0);
  const placed = useRef<number | null>(null);
  const locateEpoch = useCallback(() => epoch.current, []);
  const reportMiniTop = useCallback(
    (top: number | null, since?: number) => {
      const rest = miniClosedRest(top === null ? null : {top, height}, height);
      if (top === null || rest !== top) {
        return;
      }
      // The touch that located the bar may become a drag before React commits the new rest, and the view takes new
      // detents only when idle: place it on the bar now (a command, no motion), so this very drag starts from the bar.
      const isFresh = since === undefined || since === epoch.current;
      if (
        closedAtRest.current &&
        isFresh &&
        (placed.current === null || Math.abs(placed.current - top) >= 0.5)
      ) {
        miniRef.current?.placeAt({position: top, index: 1});
        placed.current = top;
      }
      setMiniTop(previous =>
        previous !== null &&
        previous.height === height &&
        Math.abs(previous.top - top) < 0.5
          ? previous
          : {top, height},
      );
    },
    [height],
  );
  const miniRest = miniClosedRest(miniTop, height);
  const [miniSize, setMiniSize] = useState<MiniBarSize | null>(null);
  const reportMiniSize = useCallback((size: MiniBarSize) => {
    setMiniSize(previous =>
      previous !== null &&
      Math.abs(previous.width - size.width) < 0.5 &&
      Math.abs(previous.height - size.height) < 0.5
        ? previous
        : {width: size.width, height: size.height},
    );
  }, []);
  const panelRef = useRef<NativeDragSnapHandle>(null);
  const spring = useSpring('smooth');

  useEffect(() => {
    const id = progress.addListener(({value}) => {
      current.current = value;
    });
    return () => progress.removeListener(id);
  }, [progress]);

  const settle = useCallback(
    (target: 0 | 1) => {
      setOpen(target === 1);
      notify.current?.(target === 1);
      if (target === 1) {
        setMounted(true);
      }
      const done = () => {
        if (target === 0) {
          setMounted(false);
        }
      };
      if (motion.reduced) {
        progress.setValue(target);
        current.current = target;
        done();
        return;
      }
      const omega =
        (SETTLE_TIME_CONSTANTS * 1000) / Math.max(1, a.tokens.motion.medium);
      Animated.spring(progress, {
        toValue: target,
        stiffness: omega * omega,
        damping: 2 * omega,
        mass: 1,
        overshootClamping: true,
        useNativeDriver: true,
        isInteraction: false,
      }).start(({finished}) => {
        if (finished) {
          done();
        }
      });
    },
    [a.tokens.motion.medium, motion.reduced, progress],
  );

  const onNativeSnap = useCallback(
    ({index}: {readonly index: number; readonly isChosen: boolean}) => {
      epoch.current += 1;
      const isNowOpen = index === 0;
      setOpen(isNowOpen);
      notify.current?.(isNowOpen);
      if (isNowOpen) {
        setMounted(true);
        setMiniIndex(0);
        return;
      }
      // Closed by the panel: the panel goes and the mini view rests closed again (its index re-anchors miniY); the panel's
      // value is put back open only after that commit (below), or for a frame the sum would draw the panel open.
      setMounted(false);
      setMiniIndex(1);
    },
    [],
  );
  useLayoutEffect(() => {
    if (!isMounted && miniIndex === 1) {
      panelY.setValue(0);
    }
  }, [isMounted, miniIndex, panelY]);
  const onNativeDragState = useCallback(
    ({state}: {readonly state: DragSnapState}) => {
      if (state === 'dragging') {
        epoch.current += 1;
        setMounted(true);
      }
    },
    [],
  );
  const native = useMemo<NativeExpansion | null>(
    () =>
      isNative
        ? {
            miniY,
            panelY,
            height,
            miniRest,
            reportMiniTop,
            locateEpoch,
            miniSize,
            reportMiniSize,
            panelVertical: panelDragEdges(height),
            miniIndex,
            miniRef,
            panelRef,
            metrics: {
              claim: a.tokens.space.s2,
              verticalIntent: 1.2,
              projectionFactor: 0,
              projectionMinTravel: 0,
              stepPerFling: true,
              flickVelocity: 0,
              flickMinTravel: 0,
              rubberDimension: 0,
              rubberCoefficient: 0,
              spring: spring.physics,
            },
            isReduceMotion: motion.reduced,
            isRTL: a.isRTL,
            onDragState: onNativeDragState,
            onSnap: onNativeSnap,
          }
        : null,
    [
      isNative,
      miniY,
      panelY,
      height,
      miniRest,
      reportMiniTop,
      locateEpoch,
      miniSize,
      reportMiniSize,
      miniIndex,
      a.tokens.space.s2,
      spring.physics,
      motion.reduced,
      a.isRTL,
      onNativeDragState,
      onNativeSnap,
    ],
  );

  const isCapsule =
    native !== null &&
    capsuleMorph(native.miniSize, width) !== null &&
    native.miniRest < native.height;
  const value = useMemo<ExpansionValue>(
    () => ({
      progress,
      isOpen,
      isMounted,
      isCapsule,
      // With the native drags, a tap and the close button are the views' own snap commands (the same spring, and the
      // views stay in step with where the panel is); without them, the drawn spring.
      open: () => {
        epoch.current += 1;
        if (native && miniRef.current) {
          setMounted(true);
          miniRef.current.snapTo({index: 0});
          return;
        }
        settle(1);
      },
      close: () => {
        epoch.current += 1;
        if (native && panelRef.current) {
          panelRef.current.snapTo({index: 1});
          return;
        }
        settle(0);
      },
      begin: () => {
        progress.stopAnimation();
        setMounted(true);
      },
      drag: next => {
        const clamped = Math.max(0, Math.min(1, next));
        current.current = clamped;
        progress.setValue(clamped);
      },
      end: settle,
      native,
    }),
    [progress, isOpen, isMounted, isCapsule, settle, native],
  );
  return (
    <ExpansionContext.Provider value={value}>
      {children}
    </ExpansionContext.Provider>
  );
}

const isVertical = (g: PanResponderGestureState, slop: number) =>
  Math.abs(g.dy) > slop && Math.abs(g.dy) > Math.abs(g.dx) * 1.2;

/** Where a drag up on the mini player lands: open past half way or on an upward fling. */
export function openDragTarget(dy: number, vy: number, height: number): 0 | 1 {
  return vy < -FLING_VELOCITY || (vy <= FLING_VELOCITY && -dy / height > 0.5)
    ? 1
    : 0;
}

/** Where a drag down on the open panel lands: closed past a third of the way or on a downward fling. */
export function closeDragTarget(dy: number, vy: number, height: number): 0 | 1 {
  return vy > FLING_VELOCITY ||
    (vy >= -FLING_VELOCITY && dy / height > CLOSE_FRACTION)
    ? 0
    : 1;
}

/**
 * Plays `threshold` when the drag's resting target (distance only: where a slow release would land) changes; `armed`
 * is whether that target is the drag's goal. Returns the new target to store.
 */
export function crossThreshold(
  previous: 0 | 1,
  next: 0 | 1,
  goal: 0 | 1,
  haptics: Pick<Haptics, 'threshold'>,
): 0 | 1 {
  if (next !== previous) {
    haptics.threshold(next === goal);
  }
  return next;
}

/** The mini player's drag up: render `Frame` as its container and spread `props` on it. */
export interface ExpandDrag {
  readonly Frame: DragOwner['Frame'];
  readonly props: GestureResponderHandlers &
    DragOwnerFrameProps &
    Pick<
      ViewProps,
      'onTouchStart' | 'onTouchEnd' | 'onTouchCancel' | 'onLayout'
    >;
  /** Wraps the mini player's content in the platform's drag view when it has one (the drag then runs on the UI thread). */
  readonly wrap: (
    children: React.ReactNode,
    style?: ViewProps['style'],
  ) => React.ReactNode;
  /** Whether the native drag view carries the drag (the content's layout style then goes on it, `wrap`'s style). */
  readonly isNative: boolean;
}

export function useExpandDrag(): ExpandDrag {
  const expansion = useExpansion();
  const {height} = useWindowDimensions();
  const slop = useAstryx().tokens.space.s2;
  const haptics = useHaptics();
  const live = useRef({expansion, height, slop, haptics});
  live.current = {expansion, height, slop, haptics};
  const target = useRef<0 | 1>(0);
  const [responder] = useState(() =>
    PanResponder.create({
      // Capture, so a drag that starts on the bar's buttons still lifts the panel; a tap stays the button's.
      onMoveShouldSetPanResponderCapture: (_, g) =>
        g.dy < 0 && isVertical(g, live.current.slop),
      onPanResponderGrant: () => {
        target.current = 0;
        live.current.haptics.prepare('threshold');
        live.current.expansion.begin();
      },
      onPanResponderMove: (_, g) => {
        target.current = crossThreshold(
          target.current,
          openDragTarget(g.dy, 0, live.current.height),
          1,
          live.current.haptics,
        );
        live.current.expansion.drag(-g.dy / live.current.height);
      },
      onPanResponderTerminationRequest: () => false,
      onPanResponderRelease: (_, g) =>
        live.current.expansion.end(
          openDragTarget(g.dy, g.vy, live.current.height),
        ),
      onPanResponderTerminate: () => live.current.expansion.end(0),
    }),
  );
  const owner = useDragOwner({owns: MINI_OWNS});
  const NativeDrag = useNativeDragSnap();
  const native = expansion.native;
  // The native drag up: the threshold haptic as a release would now open (the target the open rest) or fall back.
  const onThresholdCross = useCallback(
    ({target: next}: DragSnapThresholdEvent) =>
      live.current.haptics.threshold(next === 0),
    [],
  );
  // Every touch on the bar locates its top edge in the window (one measure at touch down, never per frame), so the
  // mini drag's closed rest is the bar and the panel keeps the grab point under the finger.
  const ownerTouchStart = owner.touchProps.onTouchStart;
  const onTouchStart = useCallback(
    (event: GestureResponderEvent) => {
      ownerTouchStart?.(event);
      const reportTop = native?.reportMiniTop;
      if (!reportTop || !native) {
        return;
      }
      const since = native.locateEpoch();
      const report = (top: number | null) => reportTop(top, since);
      const {pageY, locationY} = event.nativeEvent;
      const {target, currentTarget} = event as unknown as {
        readonly target: unknown;
        readonly currentTarget: unknown;
      };
      if (target === currentTarget) {
        report(miniTopFromTouch(pageY, locationY, 0));
        return;
      }
      // The touched view's offset in the bar: the difference of two layout measures, which share whatever origin the
      // host's docking hides from layout (measureLayout between them refuses across the accessory's root).
      if (isMeasurable(target) && isMeasurable(currentTarget)) {
        target.measureInWindow((_tx, targetY) =>
          currentTarget.measureInWindow((_bx, barY) =>
            report(miniTopFromTouch(pageY, locationY, targetY - barY)),
          ),
        );
      }
    },
    [ownerTouchStart, native],
  );
  // The bar's size from layout (once, and on a resize; never per frame): the capsule the panel grows out of. On Android
  // the bar is in the app's own view tree, so the same layout also locates its top edge (`measure`'s page y, the touch's
  // coordinate space) before any touch: the session's first drag then starts from the bar, not the window's bottom edge.
  // iOS keeps the touch path (a system tab accessory hides its window position from a layout measure).
  const reportSize = native?.reportMiniSize;
  const onLayout = useCallback(
    (event: LayoutChangeEvent) => {
      const {width, height} = event.nativeEvent.layout;
      reportSize?.({width, height});
      const target = (event as unknown as {readonly currentTarget: unknown})
        .currentTarget;
      if (Platform.OS !== 'android' || !native || !isMeasurableOnPage(target)) {
        return;
      }
      const since = native.locateEpoch();
      target.measure((_x, _y, _w, _h, _pageX, pageY) =>
        native.reportMiniTop(Number.isFinite(pageY) ? pageY : null, since),
      );
    },
    [reportSize, native],
  );
  const wrap = useCallback(
    (children: React.ReactNode, style?: ViewProps['style']): React.ReactNode =>
      native && NativeDrag ? (
        <NativeDrag
          ref={native.miniRef}
          axis="vertical"
          detents={[0, native.miniRest]}
          index={native.miniIndex}
          vertical={BETWEEN_RESTS}
          canDismiss={false}
          isReduceMotion={native.isReduceMotion}
          isEnabled={native.miniIndex === 1}
          isRTL={native.isRTL}
          isScrollHandoff={false}
          metrics={native.metrics}
          y={native.miniY}
          onDragStateChange={native.onDragState}
          onThresholdCross={onThresholdCross}
          onSnap={native.onSnap}
          style={style}
          testID="music-mini-drag">
          {children}
        </NativeDrag>
      ) : (
        children
      ),
    [native, NativeDrag, onThresholdCross],
  );
  return useMemo(
    () => ({
      Frame: owner.Frame,
      props: native
        ? {...owner.frameProps, ...owner.touchProps, onTouchStart, onLayout}
        : {...owner.frameProps, ...responder.panHandlers, ...owner.touchProps},
      wrap,
      isNative: native !== null && NativeDrag !== null,
    }),
    [owner, responder, native, wrap, NativeDrag, onTouchStart, onLayout],
  );
}

export interface ExpandingPanelProps {
  children: React.ReactNode;
  /** The panel's fill (a token). */
  background: ColorValue;
  testID?: string;
}

/** The full-screen panel. Renders nothing while collapsed and at rest. */
export function ExpandingPanel({
  children,
  background,
  testID,
}: ExpandingPanelProps): React.JSX.Element | null {
  const expansion = useExpansion();
  const {height, width} = useWindowDimensions();
  const a = useAstryx();
  const slop = a.tokens.space.s2;
  const haptics = useHaptics();
  const live = useRef({expansion, height, slop, haptics});
  live.current = {expansion, height, slop, haptics};
  const target = useRef<0 | 1>(1);
  const [responder] = useState(() =>
    PanResponder.create({
      // Bubble phase: a child that took the touch (a slider, a button, a scrolling list) keeps it.
      onMoveShouldSetPanResponder: (_, g) =>
        g.dy > 0 && isVertical(g, live.current.slop),
      onPanResponderGrant: () => {
        target.current = 1;
        live.current.haptics.prepare('threshold');
        live.current.expansion.begin();
      },
      onPanResponderMove: (_, g) => {
        target.current = crossThreshold(
          target.current,
          closeDragTarget(g.dy, 0, live.current.height),
          0,
          live.current.haptics,
        );
        live.current.expansion.drag(
          1 - Math.max(0, g.dy) / live.current.height,
        );
      },
      onPanResponderTerminationRequest: () => false,
      onPanResponderRelease: (_, g) =>
        live.current.expansion.end(
          closeDragTarget(g.dy, g.vy, live.current.height),
        ),
      onPanResponderTerminate: () => live.current.expansion.end(1),
    }),
  );
  const owner = useDragOwner({owns: PANEL_OWNS, enabled: expansion.isOpen});
  const PanelFrame = owner.AnimatedFrame;
  const NativePanelDrag = useNativeDragSnap();
  // The native drag down: the threshold haptic as a release would now close it (the target the closed rest) or spring back.
  const onPanelThreshold = useCallback(
    ({target: next}: DragSnapThresholdEvent) =>
      live.current.haptics.threshold(next === 1),
    [],
  );

  // Android back closes the open panel to the mini row (the grabber's close: the panel view's own snap); the next back
  // leaves. Registered with the library's back registry (useBackHandler), not BackHandler directly: a registered
  // consumer is what turns the stack's native back off, else the stack pops Music before the press reaches JavaScript.
  // Only while open, so at rest the stack keeps the system's back gesture and animation; and only while Music's main
  // screen is focused, so with the Queue sheet over Now Playing back closes the sheet first. iOS has no back press.
  const isFocused = useIsFocused();
  useBackHandler(
    () => {
      live.current.expansion.close();
      return true;
    },
    Platform.OS === 'android' && expansion.isOpen && isFocused,
  );

  if (!expansion.isMounted) {
    return null;
  }
  const native = expansion.native;
  const panelTop = native ? Animated.add(native.miniY, native.panelY) : null;
  const translateY = panelTop
    ? panelTop
    : expansion.progress.interpolate({
        inputRange: [0, 1],
        outputRange: [height, 0],
      });
  // Grows out of the capsule and shrinks back into it: the scale and the top radius follow the panel's top edge (both
  // native drags' sum, so the open drag and the close drag alike) on the UI thread (native driver).
  const pageRadius = a.tokens.radius.page;
  const morph = native ? capsuleMorph(native.miniSize, width) : null;
  const ranges =
    native && morph
      ? capsuleMorphRanges(morph, native.miniRest, pageRadius)
      : null;
  const scale =
    panelTop && ranges
      ? panelTop.interpolate({
          inputRange: ranges.inputRange,
          outputRange: ranges.scale,
          extrapolate: 'clamp',
        })
      : null;
  const topRadius =
    panelTop && ranges
      ? panelTop.interpolate({
          inputRange: ranges.inputRange,
          outputRange: ranges.radius,
          extrapolate: 'clamp',
        })
      : pageRadius;
  const closedRest = native
    ? panelClosedRest(morph, native.miniRest, native.height)
    : height;
  // The capsule's frame (its height too) and the fade into the mini player, both read off the panel top.
  const bar = native?.miniSize ?? null;
  const clip =
    panelTop && morph && bar && native && closedRest === native.miniRest
      ? capsuleClipRanges(morph, bar, native.miniRest, height)
      : null;
  const fade =
    clip && bar && native ? capsuleFadeRange(native.miniRest, bar) : null;
  const along = (output: [number, number], input: [number, number]) =>
    panelTop!.interpolate({
      inputRange: input,
      outputRange: output,
      extrapolate: 'clamp',
    });
  const body = (
    <Animated.View
      style={[
        styles.body,
        {
          backgroundColor: background,
          borderTopLeftRadius: topRadius,
          borderTopRightRadius: topRadius,
        },
      ]}>
      {native && NativePanelDrag ? (
        <NativePanelDrag
          ref={native.panelRef}
          axis="vertical"
          detents={[0, closedRest]}
          index={0}
          vertical={native.panelVertical}
          canDismiss={false}
          isReduceMotion={native.isReduceMotion}
          isEnabled={expansion.isOpen}
          isRTL={native.isRTL}
          isScrollHandoff
          metrics={native.metrics}
          y={native.panelY}
          onThresholdCross={onPanelThreshold}
          onSnap={native.onSnap}
          style={styles.fill}
          testID="music-np-drag">
          {children}
        </NativePanelDrag>
      ) : (
        children
      )}
    </Animated.View>
  );
  return (
    <PanelFrame
      {...owner.frameProps}
      testID={testID}
      accessibilityViewIsModal={expansion.isOpen}
      onAccessibilityEscape={expansion.close}
      pointerEvents={expansion.isOpen ? 'auto' : 'box-none'}
      style={[
        styles.panel,
        {
          top: a.tokens.space.s0,
          left: a.tokens.space.s0,
          right: a.tokens.space.s0,
          height,
          transform: scale ? [{translateY}, {scale}] : [{translateY}],
          transformOrigin: 'top',
        },
        fade ? {opacity: along(fade.opacity, fade.inputRange)} : null,
      ]}
      {...(native ? null : responder.panHandlers)}
      {...owner.touchProps}>
      {clip ? (
        <Animated.View
          testID="music-np-capsule-clip"
          style={[
            styles.clip,
            {
              height,
              borderRadius: along(clip.radius, clip.inputRange),
              transform: [{translateY: along(clip.clipShift, clip.inputRange)}],
            },
          ]}>
          <Animated.View
            style={[
              styles.fill,
              {
                transform: [
                  {translateY: along(clip.contentShift, clip.inputRange)},
                ],
              },
            ]}>
            {body}
          </Animated.View>
        </Animated.View>
      ) : (
        body
      )}
    </PanelFrame>
  );
}

const styles = StyleSheet.create({
  panel: {position: 'absolute'},
  clip: {overflow: 'hidden'},
  body: {flex: 1, overflow: 'hidden'},
  fill: {flex: 1},
});
