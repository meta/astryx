// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The thread's two drags, both on the library's gesture-ownership protocol so the platform back swipe keeps working:
 *
 * - **Timestamps on drag** (`TimestampDragFrame`): a drag toward the inline start anywhere on the transcript pulls
 *   every row toward the start and slides each message's time in at the trailing edge; release springs back. The frame
 *   is an owner of that one physical direction (left in LTR), claimed in the capture phase once the axis reads
 *   horizontal, and its touch frame is the library's owner view (the native bridge's GestureOwnerView under the doc
 *   site's provider) with `owns` = that direction only — so the back swipe, which travels the other way, is never
 *   blocked on the transcript. iOS only: Android's Messages shows a message's time on a tap instead (Material), so
 *   there the frame is off and a bubble tap toggles its time (MessageRow).
 * - **Swipe to reply** (`useReplySwipe`): a short drag on a bubble toward the inline end follows the finger with
 *   resistance, shows the library `reply` icon at the bubble's leading side, arms past a threshold (the `threshold`
 *   haptic moment, as the library's Item swipe; again when it disarms) and on release puts the message in the composer
 *   as a quoted reply (the `commit` moment). Each bubble's frame owns only that
 *   direction and only the bubble's own area, claimed in the bubble phase; a back swipe that starts outside a bubble
 *   (the row's margins, the gaps between runs, the screen edge) still pops.
 *
 * Both follow the library's Item swipe recipe: the axis is decided once at the touch slop; a drag the other way or
 * mostly vertical is never claimed (the list scrolls); once claimed, termination is refused and the grant blocks the
 * native responder (Android: no ancestor may intercept). If a scroll view took the touch before the slop, the drag
 * follows the raw touch events unless the protocol records that a navigator took it.
 * Responder-model facts in tests; feel and the native owner frame are not measured on a device here.
 */
import React from 'react';
import {Animated, Platform} from 'react-native';
import type {GestureResponderEvent} from 'react-native';
import {useAstryx, useSpring, touchKey} from '@astryxdesign/react-native';
import {
  DRAG_SNAP_FREE,
  useDragOwner,
  useHaptics,
  useMotion,
  useNativeDragSnap,
  type DragOwnerFrameProps,
} from '@astryxdesign/react-native';
import type {
  DragSnapEdges,
  DragSnapMetrics,
  DragSnapThresholdEvent,
  NativeDragSnapHandle,
} from '@astryxdesign/react-native';
import type {GestureDirection} from '@astryxdesign/react-native';
import {createVelocityTracker} from '@astryxdesign/react-native';
import {chatGestureMetrics} from '../styles';

/**
 * The springs back to rest run on the native driver (transform and opacity only; no JS per frame while they settle).
 * Where the platform's drag view is present (every app build with the controls capability) the drags themselves run on
 * the UI thread and these springs are never started; they serve the drawn fallback, whose finger follow sets the value
 * per touch move, which the touch already runs in JS (a natively driven value accepts that). History: this was false
 * from the thread's first commit (946f28eef), borrowed from the nub's JS driver; no chat bug was ever filed against a
 * native driver.
 */
const NATIVE_DRIVER = true;
/** Travel past the end of a drag's range moves at this fraction (rubber band). */
const RESISTANCE = 0.3;

type Axis = 'pending' | 'mine' | 'other';

/**
 * The native drag's numbers for both chat drags (platform DragSnap): claimed past the touch slop, released by distance
 * alone (no projection, flick or rubber band: they always come back to rest), settled on the theme's quick spring.
 */
function useChatDragMetrics(slop: number): DragSnapMetrics {
  const spring = useSpring('quick');
  return React.useMemo<DragSnapMetrics>(
    () => ({
      claim: slop,
      verticalIntent: 1,
      projectionFactor: 0,
      projectionMinTravel: 0,
      stepPerFling: false,
      flickVelocity: 0,
      flickMinTravel: 0,
      rubberDimension: 0,
      rubberCoefficient: 0,
      spring: spring.physics,
    }),
    [slop, spring.physics],
  );
}
/** One rest, at 0. */
const AT_REST = [0] as const;
/** The transcript's drag in inline terms (the view mirrors them in RTL): free toward the start, held at the end. */
const TOWARD_START: DragSnapEdges = {
  before: DRAG_SNAP_FREE,
  after: 0,
  dismissBefore: Number.NaN,
  dismissAfter: Number.NaN,
};

interface DragCallbacks {
  /** The physical direction this drag takes. */
  readonly direction: GestureDirection;
  readonly enabled: boolean;
  /** Claim in the capture phase (an ancestor frame) or the bubble phase (an inner frame). */
  readonly phase: 'capture' | 'bubble';
  readonly slop: number;
  onStart(): void;
  /** `travel`: dp moved in `direction` from the start (never negative). */
  onMove(travel: number): void;
  /** `velocity`: dp/ms in `direction`. */
  onEnd(cancelled: boolean, velocity: number): void;
}

/** The axis of a drag of (dx, dy): pending up to the slop, then this drag's own only when horizontal and its way. */
export function dragAxis(
  dx: number,
  dy: number,
  slop: number,
  direction: GestureDirection,
): Axis {
  if (Math.max(Math.abs(dx), Math.abs(dy)) <= slop) {
    return 'pending';
  }
  if (Math.abs(dx) <= Math.abs(dy)) {
    return 'other';
  }
  return (dx < 0 ? 'left' : 'right') === direction ? 'mine' : 'other';
}

/** Responder and touch handlers for an owned one-direction drag (spread on its owner frame). */
export function useOwnedDrag(callbacks: DragCallbacks) {
  const live = React.useRef(callbacks);
  live.current = callbacks;
  // One declaration (useDragOwner): the frame owns this direction only, for the JS protocol and the platform alike.
  const owner = useDragOwner({
    owns: callbacks.enabled ? {[callbacks.direction]: true} : {},
    enabled: callbacks.enabled,
    canHandle: direction =>
      live.current.enabled && direction === live.current.direction,
  });
  const [tracker] = React.useState(createVelocityTracker);
  const g = React.useRef({
    key: 0,
    x0: 0,
    y0: 0,
    axis: 'pending' as Axis,
    owned: false,
    following: false,
    asked: false,
    active: false,
  });
  return React.useMemo(() => {
    const sign = () => (live.current.direction === 'left' ? -1 : 1);
    const travelOf = (event: GestureResponderEvent) => ({
      dx: event.nativeEvent.pageX - g.current.x0,
      dy: event.nativeEvent.pageY - g.current.y0,
    });
    const decide = (event: GestureResponderEvent) => {
      const state = g.current;
      if (state.axis === 'pending') {
        const {dx, dy} = travelOf(event);
        state.axis = dragAxis(
          dx,
          dy,
          live.current.slop,
          live.current.direction,
        );
      }
      return state.axis === 'mine';
    };
    const track = (event: GestureResponderEvent) => {
      tracker.add(
        event.nativeEvent.pageX,
        event.nativeEvent.pageY,
        event.nativeEvent.timestamp,
      );
      return tracker.velocity().vx * sign();
    };
    const move = (event: GestureResponderEvent) => {
      track(event);
      live.current.onMove(Math.max(0, travelOf(event).dx * sign()));
    };
    const start = () => {
      g.current.active = true;
      owner.registry?.claim(g.current.key, owner.owner);
      live.current.onStart();
    };
    const end = (cancelled: boolean) => {
      if (!g.current.active) {
        return;
      }
      g.current.active = false;
      live.current.onEnd(cancelled, tracker.velocity().vx * sign());
    };
    const single = (event: GestureResponderEvent) =>
      (event.nativeEvent.touches?.length ?? 1) <= 1;
    const shouldClaim = (event: GestureResponderEvent) => {
      g.current.asked = true;
      return live.current.enabled && single(event) && decide(event);
    };
    return {
      owner,
      Frame: owner.AnimatedFrame,
      frameProps: owner.frameProps,
      handlers: {
        onTouchStart: (event: GestureResponderEvent) => {
          owner.touchProps.onTouchStart(event);
          if (!single(event)) {
            return;
          }
          g.current = {
            key: touchKey(event),
            x0: event.nativeEvent.pageX,
            y0: event.nativeEvent.pageY,
            axis: 'pending',
            owned: false,
            following: false,
            asked: false,
            active: false,
          };
          tracker.reset();
          tracker.add(
            event.nativeEvent.pageX,
            event.nativeEvent.pageY,
            event.nativeEvent.timestamp,
          );
        },
        ...(callbacks.phase === 'capture'
          ? {onMoveShouldSetResponderCapture: shouldClaim}
          : {onMoveShouldSetResponder: shouldClaim}),
        // True blocks the native responder (as the library's Item swipe does): no ancestor may intercept on Android.
        onResponderGrant: () => {
          g.current.owned = true;
          start();
          return true;
        },
        onResponderMove: move,
        onResponderRelease: () => {
          g.current.owned = false;
          end(false);
        },
        onResponderTerminate: () => {
          g.current.owned = false;
          end(true);
        },
        onResponderTerminationRequest: () => false,
        onTouchMove: (event: GestureResponderEvent) => {
          const state = g.current;
          const wasAsked = state.asked;
          state.asked = false;
          if (state.owned || !live.current.enabled || !single(event)) {
            return;
          }
          if (!state.following) {
            // Shut out of the negotiation (a scroll view took the touch first): follow unless a navigator holds it.
            const registry = owner.registry;
            if (wasAsked || !registry) {
              return;
            }
            const holder = registry.claimant(state.key);
            if (holder !== null && holder !== owner.owner) {
              return;
            }
            if (!decide(event)) {
              return;
            }
            state.following = true;
            start();
          }
          move(event);
        },
        onTouchEnd: (event: GestureResponderEvent) => {
          if ((event.nativeEvent.touches?.length ?? 0) > 0) {
            return;
          }
          owner.touchProps.onTouchEnd(event);
          if (!g.current.following) {
            return;
          }
          g.current.following = false;
          end(false);
        },
        onTouchCancel: (event: GestureResponderEvent) => {
          owner.touchProps.onTouchCancel(event);
          if (!g.current.following) {
            return;
          }
          g.current.following = false;
          end(true);
        },
      },
    };
  }, [owner, tracker, callbacks.phase]);
}

/** Rubber-banded travel: 1:1 up to `range`, then at RESISTANCE. */
export function banded(travel: number, range: number): number {
  return travel <= range ? travel : range + (travel - range) * RESISTANCE;
}

export interface RevealValue {
  /** Signed physical x offset of every row (toward the inline start while revealing). */
  readonly reveal: Animated.Value;
  /** The time column's width (dp). */
  readonly column: number;
  /** -1 in LTR (rows move left), +1 in RTL. */
  readonly sign: number;
  /** Whether the drag is on (iOS); off, a bubble tap shows its time instead. */
  readonly isDragEnabled: boolean;
}

const RevealContext = React.createContext<RevealValue | null>(null);
export function useReveal(): RevealValue | null {
  return React.useContext(RevealContext);
}

/** Whether this platform reveals times by dragging the transcript (iOS) rather than by tapping a bubble (Android). */
export const REVEAL_BY_DRAG = Platform.OS === 'ios';

export function TimestampDragFrame({
  children,
  isEnabled = REVEAL_BY_DRAG,
  testID,
}: {
  children: React.ReactNode;
  isEnabled?: boolean;
  testID?: string;
}): React.JSX.Element {
  const a = useAstryx();
  const motion = useMotion();
  const metrics = chatGestureMetrics(a);
  const sign = a.isRTL ? 1 : -1;
  const direction: GestureDirection = a.isRTL ? 'right' : 'left';
  const [reveal] = React.useState(() => new Animated.Value(0));
  const drag = useOwnedDrag({
    direction,
    enabled: isEnabled,
    phase: 'capture',
    slop: metrics.slop,
    onStart: () => reveal.stopAnimation(),
    onMove: travel =>
      reveal.setValue(sign * banded(travel, metrics.timeColumn)),
    onEnd: () => {
      if (motion.reduced) {
        reveal.setValue(0);
      } else {
        Animated.spring(reveal, {
          toValue: 0,
          useNativeDriver: NATIVE_DRIVER,
          isInteraction: false,
          overshootClamping: true,
        }).start();
      }
    },
  });
  const Frame = drag.Frame;
  // With the platform's drag view the drag runs on the UI thread and drives `reveal` on the native driver (no
  // motion in JS); the frame then keeps only its ownership (no responder). It sits inside the owner frame, as an owner
  // frame inside a drag view would keep the drag for itself.
  const NativeDrag = useNativeDragSnap();
  const nativeMetrics = useChatDragMetrics(metrics.slop);
  const isNative = NativeDrag !== null && isEnabled;
  const value = React.useMemo<RevealValue>(
    () => ({
      reveal,
      column: metrics.timeColumn,
      sign,
      isDragEnabled: isEnabled,
    }),
    [reveal, metrics.timeColumn, sign, isEnabled],
  );
  return (
    <RevealContext.Provider value={value}>
      <Frame
        {...drag.frameProps}
        testID={testID}
        style={FRAME_STYLE}
        {...(isEnabled && !isNative ? drag.handlers : null)}>
        {isNative && NativeDrag ? (
          <NativeDrag
            axis="horizontal"
            detents={AT_REST}
            index={0}
            horizontal={TOWARD_START}
            canDismiss={false}
            isReduceMotion={motion.reduced}
            isEnabled
            isRTL={a.isRTL}
            isScrollHandoff={false}
            metrics={nativeMetrics}
            x={reveal}
            style={FRAME_STYLE}
            testID="messages-thread-drag">
            {children}
          </NativeDrag>
        ) : (
          children
        )}
      </Frame>
    </RevealContext.Provider>
  );
}

const FRAME_STYLE = {flex: 1, overflow: 'hidden' as const};

/** A row's shift and its time's slide/fade, from the frame's reveal value. */
export function useRevealStyles(): {row: object; time: object} | null {
  const value = useReveal();
  return React.useMemo(() => {
    if (!value || !value.isDragEnabled) {
      return null;
    }
    const {reveal, column, sign} = value;
    const inputRange = sign < 0 ? [-column, 0] : [0, column];
    return {
      row: {transform: [{translateX: reveal}]},
      time: {
        opacity: reveal.interpolate({
          inputRange,
          outputRange: sign < 0 ? [1, 0] : [0, 1],
          extrapolate: 'clamp',
        }),
        transform: [{translateX: Animated.add(reveal, -sign * column)}],
      },
    };
  }, [value]);
}

export interface ReplySwipe {
  readonly handlers: ReturnType<typeof useOwnedDrag>['handlers'];
  readonly frameProps: DragOwnerFrameProps;
  readonly Frame: ReturnType<typeof useOwnedDrag>['Frame'];
  readonly translate: Animated.Value;
  readonly progress: Animated.AnimatedInterpolation<number>;
  readonly isArmed: boolean;
  /** Wraps the bubble in the platform's drag view when it has one (the swipe then runs on the UI thread); else as is. */
  readonly wrap: (children: React.ReactNode, testID: string) => React.ReactNode;
  /** Whether the native drag view carries the swipe (the frame's responder handlers are then not attached). */
  readonly isNative: boolean;
}

export function useReplySwipe(
  onReply: () => void,
  isEnabled = true,
): ReplySwipe {
  const a = useAstryx();
  const motion = useMotion();
  const haptics = useHaptics();
  const metrics = chatGestureMetrics(a);
  const direction: GestureDirection = a.isRTL ? 'left' : 'right';
  const sign = a.isRTL ? -1 : 1;
  const [translate] = React.useState(() => new Animated.Value(0));
  const [isArmed, setArmed] = React.useState(false);
  const armed = React.useRef(false);
  const onReplyRef = React.useRef(onReply);
  onReplyRef.current = onReply;
  const drag = useOwnedDrag({
    direction,
    enabled: isEnabled,
    phase: 'bubble',
    slop: metrics.slop,
    onStart: () => translate.stopAnimation(),
    onMove: travel => {
      translate.setValue(sign * banded(travel, metrics.replyMax));
      const next = travel >= metrics.replyThreshold;
      if (next !== armed.current) {
        armed.current = next;
        haptics.threshold(next);
        setArmed(next);
      }
    },
    onEnd: cancelled => {
      const fire = armed.current && !cancelled;
      armed.current = false;
      setArmed(false);
      if (motion.reduced) {
        translate.setValue(0);
      } else {
        Animated.spring(translate, {
          toValue: 0,
          useNativeDriver: NATIVE_DRIVER,
          isInteraction: false,
          overshootClamping: true,
        }).start();
      }
      if (fire) {
        haptics.commit();
        onReplyRef.current();
      }
    },
  });
  const progress = React.useMemo(
    () =>
      translate.interpolate({
        inputRange:
          sign > 0 ? [0, metrics.replyThreshold] : [-metrics.replyThreshold, 0],
        outputRange: sign > 0 ? [0, 1] : [1, 0],
        extrapolate: 'clamp',
      }),
    [translate, sign, metrics.replyThreshold],
  );
  // The native path: the swipe toward the inline end runs on the UI thread and drives `translate`; its dismiss line is the
  // reply threshold, so crossing it is the release target changing (onThresholdCross: arm or disarm, the haptic) and a
  // release past it is a dismiss (the reply; the bubble then springs back to rest). Held at the other end (A1: a drag
  // that way is not taken, so the transcript's timestamps drag has it).
  const NativeDrag = useNativeDragSnap();
  const nativeMetrics = useChatDragMetrics(metrics.slop);
  const nativeRef = React.useRef<NativeDragSnapHandle>(null);
  const towardEnd = React.useMemo<DragSnapEdges>(
    () => ({
      before: 0,
      after: DRAG_SNAP_FREE,
      dismissBefore: Number.NaN,
      dismissAfter: metrics.replyThreshold,
    }),
    [metrics.replyThreshold],
  );
  const onThresholdCross = React.useCallback(
    ({target}: DragSnapThresholdEvent) => {
      const next = target === 'dismiss';
      if (next === armed.current) {
        return;
      }
      armed.current = next;
      haptics.threshold(next);
      setArmed(next);
    },
    [haptics],
  );
  const onNativeDismiss = React.useCallback(() => {
    armed.current = false;
    setArmed(false);
    haptics.commit();
    onReplyRef.current();
    nativeRef.current?.snapTo({index: 0});
  }, [haptics]);
  const isNative = NativeDrag !== null && isEnabled;
  const wrap = React.useCallback(
    (children: React.ReactNode, testID: string): React.ReactNode =>
      isNative && NativeDrag ? (
        <NativeDrag
          ref={nativeRef}
          axis="horizontal"
          detents={AT_REST}
          index={0}
          horizontal={towardEnd}
          canDismiss
          isReduceMotion={motion.reduced}
          isEnabled
          isRTL={a.isRTL}
          isScrollHandoff={false}
          metrics={nativeMetrics}
          x={translate}
          onThresholdCross={onThresholdCross}
          onDismiss={onNativeDismiss}
          testID={testID}>
          {children}
        </NativeDrag>
      ) : (
        children
      ),
    [
      isNative,
      NativeDrag,
      towardEnd,
      motion.reduced,
      a.isRTL,
      nativeMetrics,
      translate,
      onThresholdCross,
      onNativeDismiss,
    ],
  );
  return {
    handlers: drag.handlers,
    frameProps: drag.frameProps,
    Frame: drag.Frame,
    translate,
    progress,
    isArmed,
    wrap,
    isNative,
  };
}
