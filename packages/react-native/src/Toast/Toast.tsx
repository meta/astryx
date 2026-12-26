// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Toast — a brief, non-blocking notification with an optional action and a dismiss button (core Toast).
 * @input body, type, isAutoHide, autoHideDuration, endContent, uniqueID, collisionBehavior, onHide, onDismiss; id/isHidden
 * @output The card (body, end content, dismiss IconButton) in the nearest LayerProvider's toast region — at the edge
 *   its `toast.position` names (core default bottomEnd), newest nearest that edge — or in place without a LayerProvider
 * @position Rendered where the app raises it; the region floats above the app (non-modal: the page stays usable)
 * RN/system control: none fits — Android's `Toast`/Snackbar cannot carry the theme, an action or a dismiss button
 *   (and `ToastAndroid` has no iOS counterpart); iOS has no toast. Drawn on B04's layer root (rn-library.md 3.7).
 * Lifecycle: shown on mount; `isAutoHide` (default: info yes, error no) dismisses after `autoHideDuration` with
 *   reason `auto`, the timer paused while a finger is on the card (it resumes with the time left); the dismiss button
 *   and a swipe dismiss with `manual`.
 * Swipe (core useToastGesture; the native drag view, else responder handlers + Animated): a drag toward the region's edge
 *   (down at the bottom, up at the top) or sideways either way (this library's addition) past max(0.4 × the card's
 *   size, 48 dp), or a flick (48 dp, leaving at 1.2 dp/ms by the last 100 ms of samples — not the whole drag's
 *   average — read from at least two samples 16 ms or more apart, so one coarse step is never a flick), slides the card out and dismisses it; otherwise it springs back. A gesture owner. The card claims in the bubble phase, so a control inside it
 *   keeps its press until the drag passes 8 dp. Reduce Motion: it fades out instead of sliding, no spring back. A dismissal calls onDismiss, fades out (useMotion; at
 *   once under Reduce Motion), then calls onHide and leaves the region. Same-`uniqueID` toasts follow
 *   `collisionBehavior`.
 * Announcement: the type word and the body's words ("Error, Could not save", the word from the strings catalog) are
 *   announced once when the toast appears (and again if they change), politely for info and assertively for error;
 *   the card's message element is named the same way (an element body gets a hidden leading type word) — core's viewport announces each toast; a toast is an event, not page content.
 */
import React from 'react';
import {Animated, View, useAnimatedValue} from 'react-native';
import type {GestureResponderEvent, LayoutChangeEvent} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {usePresence} from '../Dialog/internal/presence';
import {IconButton} from '../IconButton/IconButton';
import {useStrings, type Strings} from '../i18n/strings';
import {composeLabel, useAnnounceOnChange} from '../internal/a11y';
import {baseTargetProps} from '../internal/base';
import {USE_NATIVE_DRIVER} from '../internal/nativeDriver';
import {createVelocityTracker} from '../internal/velocity';
import {
  useLayerContext,
  useLayerToastConfig,
  useTopmostLayer,
} from '../Layer/internal/context';
import {
  MaterialBackdrop,
  useSurfaceMaterial,
} from '../platform/capabilities/MaterialSurface';
import {resolveBackGesture, useDragOwner} from '../platform/dragOwner';
import {useNativeDragSnap} from '../platform/gestures/dragSnap';
import type {DragSnapDismissEvent} from '../../platform/src/index';
import {
  animate,
  interpolate,
  motionFromAnimated,
  multiply,
  useDerivedMotion,
  useMotionDrag,
  useMotionStyle,
  useMotionTransitions,
  useMotionValue,
  type MotionDragSpec,
} from '../internal/motion/motion';
import {useHaptics} from '../platform/haptics';
import {Text} from '../Text/Text';
import {MediaTheme} from '../theme/MediaTheme';
import {SPRING_REST_UNITLESS} from '../theme/springs';
import {useSpring} from '../theme/useSpring';
import {useAstryx} from '../theme/useAstryx';
import {VisuallyHidden} from '../VisuallyHidden/VisuallyHidden';
import {ToastBody, toastStore} from './internal/region';
import {toastCanHandle, toastLeaves, toastOwns} from './internal/swipe';
import {TOAST_CONTRACT, type ToastCoreProps} from './Toast.contract';
import {TOAST_SWIPE, useToastStyles} from './Toast.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {inspectRefFor} from '../platform/inspect/registry';
import {reportUnknownProps} from '../../platform/src/warnings';
import {screenReaderElementProps} from '../internal/screenReaderElement';

export type ToastProps = ToastCoreProps & RNBaseProps;

/** The catalog word each type leads its message with (strings.ts, A11Y-LIB block). */
const TYPE_WORD = {
  info: 'statusInfo',
  error: 'statusError',
} as const satisfies Record<NonNullable<ToastCoreProps['type']>, keyof Strings>;

type Reason = 'auto' | 'manual';
// The doc's default (5000 ms), read from the generated contract rather than restated.
/** The native drag's one rest position (the card in place). */
const NATIVE_DETENTS = [0];
const DEFAULT_DURATION = Number(
  TOAST_CONTRACT.core.autoHideDuration?.default ?? 0,
);

export function Toast({
  body,
  type = 'info',
  isAutoHide,
  autoHideDuration = DEFAULT_DURATION,
  endContent,
  uniqueID,
  collisionBehavior = 'overwrite',
  onHide,
  onDismiss,
  id,
  isHidden,
  backGesture,
  ...unread
}: ToastProps): React.JSX.Element | null {
  const inspectBase = {
    ...(id !== undefined ? {id} : null),
    ...(isHidden !== undefined ? {isHidden} : null),
  };
  useInspectable('Toast', inspectBase);
  if (__DEV__) {
    reportUnknownProps('Toast', unread);
  }
  const styles = useToastStyles();
  const a = useAstryx();
  const strings = useStrings();
  // A toast raised under a presented modal route or modal sheet shows in that surface's layer (the page is covered).
  // It is still only announced there (a toast never takes VoiceOver focus), so a covered page's toast moves no focus.
  const layer = useTopmostLayer(useLayerContext());
  const ownId = React.useId();
  const owner = React.useRef(Symbol('toast')).current;
  const slot = uniqueID !== undefined ? `id:${uniqueID}` : `own:${ownId}`;

  const [dismissed, setDismissed] = React.useState<Reason | null>(null);
  const [appeared, setAppeared] = React.useState(false);
  React.useEffect(() => setAppeared(true), []);
  const shown = dismissed === null && isHidden !== true;
  const {presented, progress} = usePresence(shown);

  const handlers = React.useRef({onDismiss, onHide});
  handlers.current = {onDismiss, onHide};
  // The first dismissal wins (a timer and a press can race). onDismiss runs here, in the event or timer that
  // dismissed, never inside a state updater: an updater runs while the Toast renders, so a parent that cleared its
  // own state in onDismiss would update another component during render (React warns).
  const dismissedRef = React.useRef<Reason | null>(null);
  const dismiss = React.useCallback((reason: Reason) => {
    if (dismissedRef.current !== null) {
      return;
    }
    dismissedRef.current = reason;
    setDismissed(reason);
    handlers.current.onDismiss(reason);
  }, []);

  // onHide once the exit has finished and the card has left.
  React.useEffect(() => {
    if (dismissed !== null && !presented) {
      handlers.current.onHide?.(dismissed);
    }
  }, [dismissed, presented]);

  // An `ignore` duplicate (another toast holds its uniqueID) is never shown, so it neither auto-hides nor announces.
  const [ignored, setIgnored] = React.useState(false);
  const autoHide = isAutoHide ?? type === 'info';
  // The auto-hide clock, paused while a finger is on the card (core pauses on hover, focus and touch).
  const clock = React.useRef<{
    timer: ReturnType<typeof setTimeout> | null;
    remaining: number;
    startedAt: number;
    paused: boolean;
  }>({timer: null, remaining: autoHideDuration, startedAt: 0, paused: false});
  const clockActive = autoHide && shown && !ignored;
  const runClock = React.useCallback(() => {
    const state = clock.current;
    if (state.timer !== null) {
      clearTimeout(state.timer);
    }
    state.startedAt = Date.now();
    state.timer = setTimeout(
      () => dismiss('auto'),
      Math.max(0, state.remaining),
    );
  }, [dismiss]);
  React.useEffect(() => {
    const state = clock.current;
    if (!clockActive) {
      return undefined;
    }
    state.remaining = autoHideDuration;
    if (!state.paused) {
      runClock();
    }
    return () => {
      if (state.timer !== null) {
        clearTimeout(state.timer);
      }
      state.timer = null;
    };
  }, [clockActive, autoHideDuration, runClock]);
  const pauseClock = React.useCallback(() => {
    const state = clock.current;
    if (state.paused) {
      return;
    }
    state.paused = true;
    if (state.timer !== null) {
      clearTimeout(state.timer);
      state.timer = null;
      state.remaining -= Date.now() - state.startedAt;
    }
  }, []);
  const resumeClock = React.useCallback(() => {
    const state = clock.current;
    if (!state.paused) {
      return;
    }
    state.paused = false;
    if (clockActive) {
      runClock();
    }
  }, [clockActive, runClock]);

  // Swipe to dismiss (core useToastGesture).
  // a11y-alternative: the card's dismiss IconButton runs the same dismiss('manual').
  const config = useLayerToastConfig();
  const edgeSign =
    layer && (config.position === 'topEnd' || config.position === 'topStart')
      ? -1
      : 1;
  const swipeX = useAnimatedValue(0);
  const swipeY = useAnimatedValue(0);
  const swipeProgress = useAnimatedValue(0);
  const swipeFade = useAnimatedValue(1);
  const size = React.useRef({width: 0, height: 0});
  // The drag, in page coordinates from the touch start (no PanResponder gesture state), with the velocity of the last
  // 100 ms (internal/velocity): a flick is how the finger left, not the drag's average.
  const swipe = React.useRef<{
    axis: 'pending' | 'x' | 'y' | 'none';
    x0: number;
    y0: number;
  }>({axis: 'pending', x0: 0, y0: 0});
  const velocity = React.useRef(createVelocityTracker()).current;
  // The swipe-back spring (theme/springs `quick`, as the theme tunes it): it starts at the finger's speed.
  const backSpring = useSpring(TOAST_SWIPE.spring);
  const swipeLive = React.useRef({
    edgeSign,
    reduced: a.isReduceMotion,
    fast: a.tokens.motion.fast,
    dismiss,
    pauseClock,
    resumeClock,
    spring: backSpring,
  });
  swipeLive.current = {
    edgeSign,
    reduced: a.isReduceMotion,
    fast: a.tokens.motion.fast,
    dismiss,
    pauseClock,
    resumeClock,
    spring: backSpring,
  };
  // A drag owner (platform/dragOwner): sideways either way, and toward the region's edge. The card is the touch frame:
  // the gesture-owner view (a plain View unless a bridge provides one).
  const gestureOwner = useDragOwner({
    owns: toastOwns({shown, edgeSign}),
    canHandle: direction => toastCanHandle(edgeSign, direction),
    enabled: shown,
    backGesture: resolveBackGesture('Toast', backGesture),
    isRTL: a.isRTL,
  });
  const OwnerFrame = gestureOwner.AnimatedFrame;
  const owns = gestureOwner.frameProps;
  const responder = React.useMemo(() => {
    const travelOf = (dx: number, dy: number) =>
      swipe.current.axis === 'x'
        ? Math.abs(dx)
        : Math.max(0, dy * swipeLive.current.edgeSign);
    const sizeOf = () =>
      Math.max(
        1,
        swipe.current.axis === 'x' ? size.current.width : size.current.height,
      );
    // `release`: how fast the card was moving when the finger let go (dp/ms): along its axis (`along`) and toward where it
    // would leave (`travel`, the progress's measure), carried into the spring (Animated's spring takes units per second);
    // a cancelled drag springs back from rest. A value already at its target or held at a clamp (the vertical travel at 0
    // when dragged away from the edge, the progress at 1) starts from rest, so it never springs out past its clamp. The
    // progress is unitless (0…1): its spring rests at unitless thresholds.
    const springBack = (release?: {along: number; travel: number}) => {
      const {reduced, spring} = swipeLive.current;
      const axis = swipe.current.axis;
      const valueOf = (value: Animated.Value) =>
        (value as unknown as {__getValue(): number}).__getValue();
      const speedFor = (value: Animated.Value): number => {
        if (release === undefined) {
          return 0;
        }
        const at = valueOf(value);
        if (value === swipeProgress) {
          return at <= 0 || at >= 1 ? 0 : release.travel / sizeOf();
        }
        if (at === 0) {
          return 0;
        }
        return (value === swipeX) === (axis === 'x') ? release.along : 0;
      };
      for (const value of [swipeX, swipeY, swipeProgress]) {
        const velocity = speedFor(value) * 1000;
        value.stopAnimation();
        if (reduced) {
          value.setValue(0);
        } else {
          Animated.spring(value, {
            toValue: 0,
            useNativeDriver: USE_NATIVE_DRIVER,
            isInteraction: false,
            ...spring.config({
              velocity,
              overshootClamping: true,
              ...(value === swipeProgress
                ? {rest: SPRING_REST_UNITLESS}
                : null),
            }),
          }).start();
        }
      }
      swipeLive.current.resumeClock();
    };
    const leave = (dx: number) => {
      const {reduced, fast, edgeSign: sign} = swipeLive.current;
      const timing = (value: Animated.Value, toValue: number) =>
        Animated.timing(value, {
          toValue,
          duration: fast,
          useNativeDriver: USE_NATIVE_DRIVER,
          isInteraction: false,
        });
      const done = () => swipeLive.current.dismiss('manual');
      if (reduced) {
        // Reduce Motion: no slide; the card goes back in place and fades out.
        swipeX.setValue(0);
        swipeY.setValue(0);
        swipeProgress.setValue(0);
        timing(swipeFade, 0).start(done);
        return;
      }
      const animation =
        swipe.current.axis === 'x'
          ? timing(
              swipeX,
              Math.sign(dx || 1) * size.current.width * TOAST_SWIPE.exitRatio,
            )
          : timing(swipeY, sign * size.current.height * TOAST_SWIPE.exitRatio);
      Animated.parallel([animation, timing(swipeFade, 0)]).start(done);
    };
    const offsetOf = (event: GestureResponderEvent) => ({
      dx: event.nativeEvent.pageX - swipe.current.x0,
      dy: event.nativeEvent.pageY - swipe.current.y0,
    });
    return {
      onStartShouldSetResponderCapture: (event: GestureResponderEvent) => {
        const {pageX, pageY, timestamp} = event.nativeEvent;
        swipe.current = {axis: 'pending', x0: pageX, y0: pageY};
        velocity.reset();
        velocity.add(pageX, pageY, timestamp);
        return false;
      },
      onMoveShouldSetResponder: (event: GestureResponderEvent) => {
        const state = swipe.current;
        if (state.axis !== 'pending') {
          return state.axis === 'x' || state.axis === 'y';
        }
        const {dx, dy} = offsetOf(event);
        const absX = Math.abs(dx);
        const absY = Math.abs(dy);
        if (absX > TOAST_SWIPE.slop && absX > absY) {
          state.axis = 'x';
        } else if (
          absY > TOAST_SWIPE.slop &&
          absY > absX * TOAST_SWIPE.verticalIntent
        ) {
          state.axis = dy * swipeLive.current.edgeSign > 0 ? 'y' : 'none';
        }
        return state.axis === 'x' || state.axis === 'y';
      },
      onResponderGrant: () => undefined,
      onResponderMove: (event: GestureResponderEvent) => {
        velocity.add(
          event.nativeEvent.pageX,
          event.nativeEvent.pageY,
          event.nativeEvent.timestamp,
        );
        const {dx, dy} = offsetOf(event);
        const travel = travelOf(dx, dy);
        if (swipe.current.axis === 'x') {
          swipeX.setValue(dx);
        } else {
          swipeY.setValue(travel * swipeLive.current.edgeSign);
        }
        swipeProgress.setValue(Math.min(1, travel / sizeOf()));
      },
      onResponderRelease: (event: GestureResponderEvent) => {
        const {dx, dy} = offsetOf(event);
        const travel = travelOf(dx, dy);
        const {vx, vy} = velocity.velocity();
        // The recent speed toward where the card would leave: along the drag sideways, toward the edge vertically.
        const speed =
          swipe.current.axis === 'x'
            ? vx * Math.sign(dx || 1)
            : vy * swipeLive.current.edgeSign;
        if (toastLeaves({travel, speed, size: sizeOf()})) {
          leave(dx);
        } else {
          springBack({
            along: swipe.current.axis === 'x' ? vx : vy,
            travel: speed,
          });
        }
      },
      onResponderTerminate: () => springBack(),
      onResponderTerminationRequest: () => false,
    };
  }, [swipeX, swipeY, swipeProgress, swipeFade, velocity]);
  const [cardSize, setCardSize] = React.useState({width: 0, height: 0});
  const onCardLayout = React.useCallback((event: LayoutChangeEvent) => {
    const {width, height} = event.nativeEvent.layout;
    size.current = {width, height};
    setCardSize(previous =>
      previous.width === width && previous.height === height
        ? previous
        : {width, height},
    );
  }, []);

  // The native view runs the swipe on the UI thread and writes the card's x, y and travel. It releases by the same
  // rule as the responder swipe (toastLeaves). A short release settles back on the theme's quick spring. A release past
  // the line runs the exit below, at the finger's speed. Without the view, the responder swipe above runs.
  const NativeDrag = useNativeDragSnap();
  const transitions = useMotionTransitions();
  const dragX = useMotionValue(0);
  const dragY = useMotionValue(0);
  const dragTravel = useMotionValue(0);
  const dragLeaving = useMotionValue(1);
  const nativeLine = (extent: number) =>
    Math.max(extent * TOAST_SWIPE.dismissRatio, TOAST_SWIPE.flickMin);
  const dragSpec = React.useMemo<MotionDragSpec>(
    () => ({
      axis: 'either',
      verticalIntent: TOAST_SWIPE.verticalIntent,
      claim: TOAST_SWIPE.slop,
      detents: NATIVE_DETENTS,
      rest: 0,
      x: {
        before: 'free',
        after: 'free',
        dismissBefore: -nativeLine(cardSize.width),
        dismissAfter: nativeLine(cardSize.width),
      },
      // Vertically only toward the region's edge (down at the bottom, up at the top); held the other way.
      y:
        edgeSign > 0
          ? {
              before: 'held',
              after: 'free',
              dismissAfter: nativeLine(cardSize.height),
            }
          : {
              before: 'free',
              after: 'held',
              dismissBefore: -nativeLine(cardSize.height),
            },
      dismissFlick: {
        velocity: TOAST_SWIPE.flickVelocity,
        minTravel: TOAST_SWIPE.flickMin,
      },
      isEnabled: shown,
      settle: transitions.spring(TOAST_SWIPE.spring, {
        overshootClamping: true,
      }),
    }),
    [cardSize.width, cardSize.height, edgeSign, shown, transitions],
  );
  const nativeExit = React.useCallback(
    ({axis, direction, velocity}: DragSnapDismissEvent) => {
      const done = () => swipeLive.current.dismiss('manual');
      // Reduce Motion: no slide; the card goes back in place (the transitions' jump) and fades out.
      if (transitions.reduced) {
        const back = transitions.spring(TOAST_SWIPE.spring);
        animate(dragX, 0, back);
        animate(dragY, 0, back);
        animate(dragTravel, 0, back);
        animate(
          dragLeaving,
          0,
          transitions.timing('fast', {reduceMotion: 'crossfade'}),
          done,
        );
        return;
      }
      // The card leaves the way it was thrown, from where it was let go, at the finger's speed (dp/ms → dp/s).
      const extent = axis === 'x' ? size.current.width : size.current.height;
      animate(
        axis === 'x' ? dragX : dragY,
        direction * extent * TOAST_SWIPE.exitRatio,
        transitions.spring(TOAST_SWIPE.spring, {velocity: velocity * 1000}),
      );
      animate(dragLeaving, 0, transitions.timing('fast'), done);
    },
    [transitions, dragX, dragY, dragTravel, dragLeaving],
  );
  // The auto-hide clock holds for the whole native drag: the view cancels the card's touch on its first move, so the
  // touch end must not resume it. It resumes when a short release settles back, and never after a dismissal.
  const nativeDragging = React.useRef(false);
  const onNativeState = React.useCallback(({state}: {state: string}) => {
    if (state === 'dragging') {
      nativeDragging.current = true;
      swipeLive.current.pauseClock();
    }
  }, []);
  const onNativeSnap = React.useCallback(() => {
    nativeDragging.current = false;
    swipeLive.current.resumeClock();
  }, []);
  const onNativeDismiss = React.useCallback(
    (event: DragSnapDismissEvent) => {
      nativeDragging.current = false;
      nativeExit(event);
    },
    [nativeExit],
  );
  const drag = useMotionDrag(
    dragSpec,
    {x: dragX, y: dragY, progress: dragTravel},
    {
      onStateChange: onNativeState,
      onSnap: onNativeSnap,
      onDismiss: onNativeDismiss,
    },
  );
  const present = useDerivedMotion(
    () => motionFromAnimated(progress),
    [progress],
  );
  const dragOpacity = useDerivedMotion(
    () =>
      multiply(
        multiply(present, dragLeaving),
        interpolate(dragTravel, {
          inputRange: [0, 1],
          outputRange: [1, 1 - TOAST_SWIPE.fadeMax],
        }),
      ),
    [present, dragLeaving, dragTravel],
  );
  const dragScale = useDerivedMotion(
    () =>
      interpolate(dragTravel, {
        inputRange: [0, 1],
        outputRange: [1, 1 - TOAST_SWIPE.scaleMax],
      }),
    [dragTravel],
  );
  // One style object across renders (a re-render mid-exit hands React Native the same animated props).
  const nativeSwipeStyle = useMotionStyle(
    () => ({
      opacity: dragOpacity,
      transform: [{translateX: dragX}, {translateY: dragY}, {scale: dragScale}],
    }),
    [dragOpacity, dragX, dragY, dragScale],
  );
  const swipeStyle = React.useMemo(
    () => ({
      opacity: Animated.multiply(
        Animated.multiply(progress, swipeFade),
        swipeProgress.interpolate({
          inputRange: [0, 1],
          outputRange: [1, 1 - TOAST_SWIPE.fadeMax],
          extrapolate: 'clamp',
        }),
      ),
      transform: [
        {translateX: swipeX},
        {translateY: swipeY},
        {
          scale: swipeProgress.interpolate({
            inputRange: [0, 1],
            outputRange: [1, 1 - TOAST_SWIPE.scaleMax],
            extrapolate: 'clamp',
          }),
        },
      ],
    }),
    [progress, swipeFade, swipeProgress, swipeX, swipeY],
  );

  const words =
    typeof body === 'string' || typeof body === 'number'
      ? String(body)
      : undefined;
  // The type word leads what is read and announced: the card's colour carries it to sight only.
  const typeWord = strings[TYPE_WORD[type]];
  const spoken =
    words !== undefined ? composeLabel(strings, [typeWord, words]) : undefined;
  useAnnounceOnChange(appeared && shown && !ignored ? spoken : undefined, {
    priority: type === 'error' ? 'assertive' : 'polite',
  });
  // `outcome` haptic (capabilities/hapticMap) once when an error toast appears, beside its assertive announcement.
  // Info is not an outcome (core Toast has no success or warning type), so it plays nothing; dismissal plays nothing.
  const haptics = useHaptics();
  const hapticsRef = React.useRef(haptics);
  hapticsRef.current = haptics;
  const playsOutcome = appeared && shown && !ignored && type === 'error';
  React.useEffect(() => {
    if (playsOutcome) {
      hapticsRef.current.outcome('error');
    }
  }, [playsOutcome]);

  // Info sits on the inverted surface (the opposite side of the mode); error on the inverted error red (dark side).
  // Under a capabilities provider's `surfaceMaterial` (translucent or material) an info card is a material surface in
  // the page's own mode instead (the controls layer: research §2 row 7); an error card stays solid red.
  const paint = useSurfaceMaterial();
  const isMaterial = type === 'info' && paint !== 'opaque';
  const side =
    type === 'error'
      ? 'dark'
      : isMaterial
        ? a.mode
        : a.mode === 'light'
          ? 'dark'
          : 'light';
  const inspectRef = inspectRefFor(inspectBase);
  const cardElement = React.useMemo(
    () => {
      const base = baseTargetProps(inspectBase);
      return (
        <OwnerFrame
          {...owns}
          {...base}
          {...(NativeDrag !== null ? null : responder)}
          onLayout={onCardLayout}
          onTouchStart={event => {
            pauseClock();
            gestureOwner.touchProps.onTouchStart(event);
          }}
          onTouchEnd={event => {
            if (!nativeDragging.current) {
              resumeClock();
            }
            gestureOwner.touchProps.onTouchEnd(event);
          }}
          onTouchCancel={event => {
            if (!nativeDragging.current) {
              resumeClock();
            }
            gestureOwner.touchProps.onTouchCancel(event);
          }}
          style={[
            styles.card.box,
            NativeDrag !== null ? styles.card.boxNative : null,
            isMaterial ? null : styles.card[type],
            NativeDrag !== null ? nativeSwipeStyle : swipeStyle,
            base.style,
          ]}>
          {isMaterial ? (
            <MaterialBackdrop
              paint={paint}
              fill={styles.card.materialFill.backgroundColor}
              cornerRadius={styles.card.box.borderRadius}
              {...(id !== undefined ? {testID: `${id}-material`} : null)}
            />
          ) : null}
          {NativeDrag !== null ? (
            <NativeDrag
              {...drag.viewProps}
              style={styles.card.drag}
              {...(id !== undefined ? {testID: `${id}-drag`} : null)}>
              <MediaTheme mode={side}>
                <ToastBody>
                  {words !== undefined ? (
                    <View
                      {...screenReaderElementProps()}
                      accessibilityRole="text"
                      accessibilityLabel={spoken}
                      {...(id !== undefined
                        ? {testID: `${id}-message`}
                        : null)}>
                      <Text>{words}</Text>
                    </View>
                  ) : (
                    <>
                      <VisuallyHidden
                        {...(id !== undefined ? {id: `${id}-type`} : null)}>
                        {typeWord}
                      </VisuallyHidden>
                      {body}
                    </>
                  )}
                </ToastBody>
                <View style={styles.card.end}>
                  {endContent}
                  <IconButton
                    label={strings.dismiss}
                    icon="close"
                    variant="ghost"
                    size="sm"
                    onClick={() => dismiss('manual')}
                    {...(id !== undefined ? {id: `${id}-dismiss`} : null)}
                  />
                </View>
              </MediaTheme>
            </NativeDrag>
          ) : (
            <MediaTheme mode={side}>
              <ToastBody>
                {words !== undefined ? (
                  <View
                    {...screenReaderElementProps()}
                    accessibilityRole="text"
                    accessibilityLabel={spoken}
                    {...(id !== undefined ? {testID: `${id}-message`} : null)}>
                    <Text>{words}</Text>
                  </View>
                ) : (
                  <>
                    <VisuallyHidden
                      {...(id !== undefined ? {id: `${id}-type`} : null)}>
                      {typeWord}
                    </VisuallyHidden>
                    {body}
                  </>
                )}
              </ToastBody>
              <View style={styles.card.end}>
                {endContent}
                <IconButton
                  label={strings.dismiss}
                  icon="close"
                  variant="ghost"
                  size="sm"
                  onClick={() => dismiss('manual')}
                  {...(id !== undefined ? {id: `${id}-dismiss`} : null)}
                />
              </View>
            </MediaTheme>
          )}
        </OwnerFrame>
      );
      // `inspectBase` is rebuilt each render; what it carries is `id`, `isHidden` and the inspector's ref (`inspectRef`).
    }, // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      id,
      isHidden,
      inspectRef,
      styles,
      type,
      swipeStyle,
      nativeSwipeStyle,
      side,
      isMaterial,
      paint,
      words,
      spoken,
      typeWord,
      body,
      endContent,
      strings.dismiss,
      dismiss,
      responder,
      onCardLayout,
      pauseClock,
      resumeClock,
      gestureOwner,
      OwnerFrame,
      owns,
      NativeDrag,
      drag.viewProps,
    ],
  );

  // In a LayerProvider: claim the region slot while presented (dedup by uniqueID), release it after.
  React.useEffect(() => {
    if (!layer) {
      return;
    }
    const store = toastStore(layer);
    if (presented && isHidden !== true) {
      setIgnored(
        !store.claim(slot, owner, () => cardElement, collisionBehavior),
      );
    } else {
      store.release(slot, owner);
    }
  }, [layer, presented, isHidden, slot, owner, collisionBehavior, cardElement]);
  React.useEffect(
    () => () => {
      if (layer) {
        toastStore(layer).release(slot, owner);
      }
    },
    [layer, slot, owner],
  );
  if (layer) {
    return null;
  }
  if (isHidden === true) {
    return cardElement;
  }
  return presented ? cardElement : null;
}
