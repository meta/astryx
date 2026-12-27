// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Switch/Switch.shared.tsx
 * @input Every Switch prop of both platform views, with the label layout already decided by the view
 * @output SwitchBody: a floor-tall row (label block and the system switch, in either order, hugging or spread), the
 *   status below; at large text sizes (useStackAtLargeText) the label on top across the row and the switch under it
 *   The switch is the token-drawn track and thumb (core's boxes, Switch.styles.ts) by default. The system switch (React
 *   Native `Switch`: UISwitch / Material switch) draws only where the subtree opts in through the presentation seam
 *   (platform/presentation: the theme's `native.presentation`, iOS Default's `'all'`, or the provider's
 *   `nativePresentation`, e.g. `{Switch: 'adaptive-native'}`) and the theme's radius.full is a pill at the track height
 *   (Y2K's square switch is always drawn: the system control cannot take that shape).
 *   The drawn thumb can be dragged across the track (useSwitchDrag below), as UISwitch's and the Material switch's.
 * @position The one implementation behind Switch.ios.tsx (the Apple row: label leading, spread, component API A2),
 *   Switch.android.tsx (labelPosition/labelSpacing from the caller) and the shared-view Switch.tsx (core defaults).
 */
import React from 'react';
import {
  Animated,
  Switch as RNSwitch,
  View,
  useAnimatedValue,
} from 'react-native';
import {Pressable} from '../platform/Pressable';
import type {
  AccessibilityActionEvent,
  GestureResponderEvent,
  HostInstance,
} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {fieldAccessibility} from '../Field/internal/fieldA11y';
import {useFormOptionality} from '../internal/formLayout';
import {FieldShell} from '../Field/internal/FieldShell';
import {LabelBlock} from '../Field/internal/LabelBlock';
import {useStrings} from '../i18n/strings';
import {useTargetAudit} from '../internal/a11y';
import {baseTargetProps} from '../internal/base';
import {useControlledWarning} from '../internal/controlled';
import {useFormInteraction} from '../internal/interaction';
import {useTooltipTrigger} from '../internal/tooltip';
import {createVelocityTracker} from '../internal/velocity';
import {isIOS} from '../platform/constants';
import {useDragOwner} from '../platform/dragOwner';
import {touchKey, type GestureTouchKey} from '../platform/gestureOwner';
import {useHaptics, type Haptics} from '../platform/haptics';
import {hitSlopFor, useHitSlop} from '../platform/hitTarget';
import {useMotion} from '../platform/useMotion';
import {USE_NATIVE_DRIVER} from '../internal/nativeDriver';
import {usePresentation} from '../platform/presentation/usePresentation';
import {useStackAtLargeText} from '../platform/useSystemSettings';
import {Spinner} from '../Spinner/Spinner';
import type {SwitchAndroidProps, SwitchCoreProps} from './Switch.contract';
import {
  SWITCH_DRAG,
  switchDragAxis,
  switchDragProgress,
  switchDragRelease,
  switchOwns,
  type SwitchDragAxis,
} from './internal/drag';
import {
  SWITCH_TRACK_DP,
  switchKeepsSystemControl,
  switchThumbRest,
  switchThumbTravel,
  useSwitchStyles,
} from './Switch.styles';
import {useAstryx} from '../theme/useAstryx';
import {
  dragSnapReleaseVelocity,
  useNativeDragSnap,
} from '../platform/gestures/dragSnap';
import {hasContractFeature} from '../../platform/src/revisionEpoch';
import {
  interpolate,
  interpolateColor,
  useDerivedMotion,
  useMotionDrag,
  useMotionStyle,
  useMotionTarget,
  useMotionTransitions,
  useMotionValue,
  type MotionDragSpec,
} from '../internal/motion/motion';
import {useComponentOverrides} from '../theme/componentOverrides';
import {contrastOf} from '../theme/contrast';
import {useAstryxContextValue} from '../theme/internal/state';
import {withInspectRef} from '../platform/inspect/registry';
import {activateTapProps} from '../internal/accessibility/activateTap';

export type SwitchBodyProps = SwitchCoreProps &
  Required<SwitchAndroidProps> &
  RNBaseProps;

const DECORATIVE = {
  accessibilityElementsHidden: true,
  importantForAccessibility: 'no-hide-descendants',
} as const;

/** The native drag view inside the track: the track's whole face (its inset included), the thumb laid out at its start. */
const nativeThumbLane = {
  alignSelf: 'stretch',
  flexGrow: 1,
  flexDirection: 'row',
  alignItems: 'center',
} as const;

/**
 * The drawn thumb's motion, race-free: the thumb stays laid out at the track's start (its on-state box), and one value
 * drives its translate and scale on the native driver (switchThumbRest: off scaled to core's off size at the start, on
 * full size at the end), so a toggle changes no layout and the UI thread never paints the thumb at its new end before
 * the slide. The theme's fast duration and standard easing; at once under Reduce Motion; mirrored right to left.
 * The same value follows a finger dragging the thumb (useSwitchDrag): `progress` is the value, `settle(isOn)` slides it
 * to an end from wherever it is.
 */
function useThumbMotion(
  isOn: boolean,
  size: 'sm' | 'md',
  isRTL: boolean,
  isActive: boolean,
) {
  const motion = useMotion();
  const progress = useAnimatedValue(isOn ? 1 : 0);
  const previous = React.useRef(isOn);
  const settle = React.useCallback(
    (to: boolean) => {
      progress.stopAnimation();
      if (motion.fast === 0) {
        progress.setValue(to ? 1 : 0);
        return;
      }
      Animated.timing(progress, {
        toValue: to ? 1 : 0,
        duration: motion.fast,
        easing: motion.easing,
        useNativeDriver: USE_NATIVE_DRIVER,
      }).start();
    },
    [motion, progress],
  );
  React.useEffect(() => {
    if (previous.current === isOn) {
      return;
    }
    previous.current = isOn;
    // Inactive (the native drag view moves the thumb): the value follows quietly, for a later switch back.
    if (isActive) {
      settle(isOn);
    } else {
      progress.setValue(isOn ? 1 : 0);
    }
  }, [isOn, settle, isActive, progress]);
  const transform = React.useMemo(() => {
    // Toward the end is +x in left-to-right layouts; right-to-left mirrors it.
    const towardEnd = isRTL ? -1 : 1;
    const off = switchThumbRest(size, false);
    const on = switchThumbRest(size, true);
    return [
      {
        translateX: progress.interpolate({
          inputRange: [0, 1],
          outputRange: [off.translateX * towardEnd, on.translateX * towardEnd],
        }),
      },
      {
        scale: progress.interpolate({
          inputRange: [0, 1],
          outputRange: [off.scale, on.scale],
        }),
      },
    ];
  }, [progress, size, isRTL]);
  return {progress, transform, settle};
}

/** One touch on the track: where it began, its axis once decided, and the thumb it moves. */
interface SwitchTouch {
  key: GestureTouchKey;
  x0: number;
  y0: number;
  axis: SwitchDragAxis;
  /** The thumb's rest when the touch began (0 off, 1 on): where the follow starts from. */
  base: number;
  /** The thumb's last position (0 off, 1 on); `moved` once it has left `base`. */
  last: number;
  moved: boolean;
  /** The last move's timestamp: a release later than `SWITCH_DRAG.stoppedMs` after it carries no flick. */
  movedAt: number;
}

interface SwitchDragInput {
  /** The switch can change (not disabled, not loading): the track takes touches. */
  isEnabled: boolean;
  isOn: boolean;
  isRTL: boolean;
  isBackSwipeAllowed: boolean;
  size: 'sm' | 'md';
  /** The theme's touch slop: the travel that decides a touch's axis (internal/drag switchDragAxis). */
  lock: number;
  progress: Animated.Value;
  settle: (isOn: boolean) => void;
  /** The component's toggle: a tap on the track (`row`) or a drag's commit (`drag`). */
  toggle: (next: boolean, source: 'row' | 'drag') => void;
  haptics: Haptics;
}

/**
 * The drawn thumb's drag: press and drag the thumb across the track, as UISwitch and the Material switch allow.
 * - The track (the switch element) takes the touch at its start while the switch can change, so the row's press never
 *   sees it: a release that stayed within the touch slop is the tap (the same toggle as the row's); a touch that moved
 *   past the slop decides its axis once (internal/drag `switchDragAxis`). Vertical: the list's scroll — the responder is
 *   given up on request, the touch is no tap and the thumb goes back. Horizontal: the drag — the touch is claimed in the
 *   gesture-owner registry (so a press elsewhere under the finger is cancelled, platform/pressController) and the
 *   `toggle` haptic is prepared. The thumb follows the finger from its rest from the first move, before the axis is
 *   decided (UISwitch's knob moves from the first point; deciding first would jump it most of a 12 dp travel at an 8 dp
 *   slop), clamped to the track; a touch that turns out vertical, or is cancelled, slides it back. The release commits
 *   past the midpoint or on a flick toward an end (`switchDragRelease`); a finger that stopped before lifting (no move
 *   for `SWITCH_DRAG.stoppedMs`) carries no flick, so the midpoint decides; short of that the thumb slides back and
 *   nothing is reported.
 * - A commit reports `onChange` once, with the `toggle` haptic; nothing per movement. The thumb is then where the finger
 *   left it: a parent that accepted re-renders and the value effect slides it on; one that kept its value (or a switch
 *   blocked meanwhile) gets it back in a layout effect after the commit's own re-render, as React Native's `Switch`
 *   resets its native value.
 * - The tap tolerance here is the theme's touch slop (`space.s2`); the row press's is PRESS_SLOP (10). Only a slide of
 *   a few dp back toward the resting end reads differently (a revert here, a toggle on the label): a slide on the switch
 *   is a drag.
 * - Disabled or loading, the track takes nothing: the row's press (a tap, the long press for the disabled reason) works
 *   unchanged. Under Reduce Motion the thumb still follows the finger (direct manipulation, no animation) and settles
 *   at once. Right to left, toward the on end is leftward.
 * - Ownership (platform/dragOwner): the track is the touch frame, owning both horizontal directions while enabled, so
 *   JavaScript navigators (the doc site's back swipe), the protocol's horizontal scrollers and, through a native
 *   bridge, the platform's back swipes leave a drag that starts on it alone; `isBackSwipeAllowed` gives the horizontal
 *   directions back. Not at the screen edge (no `ownsEdge`): the edge back swipe wins there, as it does over a swipe
 *   row. The grant does not block the native responder: a vertical drag that starts on the switch still scrolls the
 *   list on Android (its scroll view intercepts past the slop and the touch ends here) — except inside a horizontal
 *   scroller, where the native owner view disallows every interceptor at touch-down for a whole-axis owner (the
 *   platform's gesture-owner view; Slider has the same), so a vertical drag from such a switch does not scroll the list.
 * Responder-model facts (test/responder.ts), not device feel.
 */
function useSwitchDrag({
  isEnabled,
  isOn,
  isRTL,
  isBackSwipeAllowed,
  size,
  lock,
  progress,
  settle,
  toggle,
  haptics,
}: SwitchDragInput) {
  const owner = useDragOwner({
    owns: switchOwns({isEnabled}),
    enabled: isEnabled,
    backGesture: isBackSwipeAllowed ? 'always' : undefined,
  });
  const live = React.useRef({
    isEnabled,
    isOn,
    isRTL,
    lock,
    range: switchThumbTravel(size),
    settle,
    toggle,
    haptics,
  });
  live.current = {
    isEnabled,
    isOn,
    isRTL,
    lock,
    range: switchThumbTravel(size),
    settle,
    toggle,
    haptics,
  };
  const touch = React.useRef<SwitchTouch | null>(null);
  const velocity = React.useRef(createVelocityTracker()).current;
  // A commit re-renders this component (`commits`); the layout effect then compares the value the parent kept with the
  // one the gesture reported (`expected`) and slides the thumb back when they differ.
  const [commits, setCommits] = React.useState(0);
  const expected = React.useRef<boolean | null>(null);
  React.useLayoutEffect(() => {
    if (expected.current === null) {
      return;
    }
    const wanted = expected.current;
    expected.current = null;
    if (isOn !== wanted) {
      settle(isOn);
    }
  }, [commits, isOn, settle]);
  const {registry, owner: self} = owner;
  const handlers = React.useMemo(() => {
    const single = (event: GestureResponderEvent) =>
      (event.nativeEvent.touches?.length ?? 1) <= 1;
    // Toward the on end is +x in left-to-right layouts; right-to-left mirrors it.
    const towardEnd = () => (live.current.isRTL ? -1 : 1);
    const begin = (event: GestureResponderEvent) => {
      const {pageX, pageY, timestamp} = event.nativeEvent;
      const base = live.current.isOn ? 1 : 0;
      touch.current = {
        key: touchKey(event),
        x0: pageX,
        y0: pageY,
        axis: 'pending',
        base,
        last: base,
        moved: false,
        movedAt: timestamp,
      };
      velocity.reset();
      velocity.add(pageX, pageY, timestamp);
    };
    const startDrag = (t: SwitchTouch) => {
      registry?.claim(t.key, self);
      live.current.haptics.prepare('toggle');
    };
    const commit = (next: boolean, source: 'row' | 'drag') => {
      expected.current = next;
      live.current.toggle(next, source);
      setCommits(count => count + 1);
    };
    const end = (outcome: 'release' | 'cancel', at: number) => {
      const t = touch.current;
      touch.current = null;
      if (!t) {
        return;
      }
      const l = live.current;
      if (outcome === 'cancel') {
        if (t.moved) {
          l.settle(l.isOn);
        }
        return;
      }
      if (t.axis !== 'horizontal') {
        // Never a drag: a release that stayed within the slop is the tap (unless someone else took the touch); a vertical
        // touch is no tap. A thumb the finger wiggled goes back.
        if (
          t.axis === 'pending' &&
          (registry?.claimant(t.key) ?? null) === null
        ) {
          commit(!l.isOn, 'row');
        } else if (t.moved) {
          l.settle(l.isOn);
        }
        return;
      }
      const next = switchDragRelease({
        progress: t.last,
        velocity: dragSnapReleaseVelocity(
          velocity.velocity().vx * towardEnd(),
          at - t.movedAt,
        ),
      });
      if (next === l.isOn) {
        l.settle(l.isOn);
        return;
      }
      commit(next, 'drag');
    };
    return {
      onStartShouldSetResponder: (event: GestureResponderEvent) =>
        live.current.isEnabled && single(event),
      // False: the native responder is not blocked (a vertical scroll view above may still take the touch).
      onResponderGrant: (event: GestureResponderEvent) => {
        begin(event);
        return false;
      },
      onResponderMove: (event: GestureResponderEvent) => {
        const t = touch.current;
        if (!t) {
          return;
        }
        const {pageX, pageY, timestamp} = event.nativeEvent;
        velocity.add(pageX, pageY, timestamp);
        t.movedAt = timestamp;
        if (t.axis === 'pending') {
          t.axis = switchDragAxis(
            pageX - t.x0,
            pageY - t.y0,
            live.current.lock,
          );
          if (t.axis === 'horizontal') {
            startDrag(t);
          }
        }
        if (t.axis === 'vertical') {
          // The list's: a thumb that had followed the first few points goes back.
          if (t.moved) {
            t.moved = false;
            t.last = t.base;
            live.current.settle(live.current.isOn);
          }
          return;
        }
        // Pending or horizontal: the thumb under the finger from its rest (setValue stops a slide in flight).
        t.last = switchDragProgress(
          t.base,
          (pageX - t.x0) * towardEnd(),
          live.current.range,
        );
        if (t.last !== t.base) {
          t.moved = true;
        }
        progress.setValue(t.last);
      },
      onResponderRelease: (event: GestureResponderEvent) =>
        end('release', event.nativeEvent.timestamp),
      onResponderTerminate: () => end('cancel', 0),
      /** Given up to a scroll view or a navigator that asks, unless the drag holds the thumb. */
      onResponderTerminationRequest: () =>
        touch.current === null || touch.current.axis !== 'horizontal',
      ...owner.touchProps,
    };
  }, [registry, self, owner.touchProps, progress, velocity]);
  return {
    AnimatedFrame: owner.AnimatedFrame,
    frameProps: owner.frameProps,
    handlers,
  };
}

/**
 * The drawn thumb's drag on the native drag-and-snap view: no move reaches JavaScript.
 * - A release past the midpoint lands on that end; at the midpoint the switch turns on. So does a flick toward an end
 *   (`SWITCH_DRAG.flickVelocity`). A finger that stopped before it lifted makes no flick.
 * - The thumb lands on the theme's fast timing, as a tap moves it. Under Reduce Motion it lands at once.
 * - A release on the other end commits once. A parent that keeps its value gets the thumb back (snapTo).
 * - A value change from the parent moves the thumb natively (the view's rest index).
 * - Taps go to a layer inside the view. The view cancels that touch when it takes a drag.
 */
function useNativeSwitchDrag({
  isEnabled,
  isOn,
  isRTL,
  isBackSwipeAllowed,
  size,
  lock,
  toggle,
  haptics,
}: Omit<SwitchDragInput, 'progress' | 'settle'>) {
  const owner = useDragOwner({
    owns: switchOwns({isEnabled}),
    enabled: isEnabled,
    backGesture: isBackSwipeAllowed ? 'always' : undefined,
  });
  const transitions = useMotionTransitions();
  const travel = switchThumbTravel(size);
  // Right to left, the on end is leftward: detents ascend, so on is the first.
  const onIndex = isRTL ? 0 : 1;
  const restOf = (on: boolean) => (on ? onIndex : 1 - onIndex);
  const position = useMotionValue(isOn ? (isRTL ? -travel : travel) : 0);
  const live = React.useRef({isEnabled, isOn, lock, toggle, haptics, onIndex});
  live.current = {isEnabled, isOn, lock, toggle, haptics, onIndex};
  // A commit re-renders (`commits`); the layout effect then puts the thumb back when the parent kept its value.
  const [commits, setCommits] = React.useState(0);
  // A released drag's landing: the drag commits when the thumb lands, so a tap meanwhile waits for that value.
  const release = React.useRef({dragging: false, settling: false, taps: 0});
  const landed = React.useRef<number | null>(null);
  const expected = React.useRef<boolean | null>(null);
  const commit = React.useCallback((next: boolean, source: 'row' | 'drag') => {
    expected.current = next;
    live.current.toggle(next, source);
    setCommits(count => count + 1);
  }, []);
  const spec = React.useMemo<MotionDragSpec>(
    () => ({
      axis: 'x',
      claim: lock,
      detents: isRTL ? [-travel, 0] : [0, travel],
      rest: isOn ? onIndex : 1 - onIndex,
      x: {before: 'held', after: 'held'},
      // On is the higher detent left to right, the lower right to left: the midpoint turns the switch on both ways.
      release: {
        flick: {velocity: SWITCH_DRAG.flickVelocity},
        tie: isRTL ? 'lower' : 'higher',
      },
      isEnabled,
      settle: transitions.spring('snappy', {overshootClamping: true}),
      move: transitions.timing('fast'),
      isMoveSettle: true,
    }),
    [lock, isRTL, travel, isOn, onIndex, isEnabled, transitions],
  );
  const drag = useMotionDrag(
    spec,
    {x: position},
    {
      onStateChange: ({state}) => {
        if (state === 'dragging') {
          live.current.haptics.prepare('toggle');
          release.current = {dragging: true, settling: false, taps: 0};
        } else if (state === 'settling' && release.current.dragging) {
          release.current = {dragging: false, settling: true, taps: 0};
        }
      },
      onSnap: ({index, isChosen}) => {
        // Every landing ends a release (a cancelled drag settles back unchosen): later taps are taps again.
        const {taps} = release.current;
        release.current = {dragging: false, settling: false, taps: 0};
        if (!isChosen) {
          return;
        }
        // The view now rests on the landed end; after the commits' re-render it goes where the value says.
        landed.current = index;
        const next = index === live.current.onIndex;
        if (next !== live.current.isOn) {
          commit(next, 'drag');
        }
        // Taps (and row presses) while the released thumb was landing count from the value the drag committed.
        for (let tap = 0; tap < taps; tap++) {
          commit(!(expected.current ?? live.current.isOn), 'row');
        }
        if (expected.current === null) {
          landed.current = null;
        }
      },
    },
  );
  React.useLayoutEffect(() => {
    if (expected.current === null) {
      return;
    }
    expected.current = null;
    // A drag left the view resting on the end it landed on; the value's end may differ (a parent that kept its value, a
    // tap during the landing). Without a landing the view follows its rest prop itself.
    const viewRest = landed.current;
    landed.current = null;
    if (viewRest !== null && viewRest !== restOf(isOn)) {
      drag.snapTo({index: restOf(isOn)});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [commits, isOn, drag]);
  // The thumb: the same rest transform as the drawn thumb, from the view's position.
  const progress = useDerivedMotion(
    () =>
      interpolate(
        position,
        isRTL
          ? {inputRange: [-travel, 0], outputRange: [1, 0]}
          : {inputRange: [0, travel], outputRange: [0, 1]},
      ),
    [position, isRTL, travel],
  );
  const towardEnd = isRTL ? -1 : 1;
  const off = switchThumbRest(size, false);
  const on = switchThumbRest(size, true);
  const translateX = useDerivedMotion(
    () =>
      interpolate(progress, {
        inputRange: [0, 1],
        outputRange: [off.translateX * towardEnd, on.translateX * towardEnd],
      }),
    [progress, off.translateX, on.translateX, towardEnd],
  );
  const scale = useDerivedMotion(
    () =>
      interpolate(progress, {
        inputRange: [0, 1],
        outputRange: [off.scale, on.scale],
      }),
    [progress, off.scale, on.scale],
  );
  const thumbStyle = useMotionStyle(
    () => ({transform: [{translateX}, {scale}]}),
    [translateX, scale],
  );
  // The track's taps: a touch that stays within the slop and is not taken by anyone else (the view takes a drag and
  // cancels React Native's touch; a scroll view takes a vertical one) toggles on release. No move writes anything.
  const touch = React.useRef<{
    key: GestureTouchKey;
    x0: number;
    y0: number;
    axis: SwitchDragAxis;
  } | null>(null);
  // A tap on the track or a press on the row: while a released thumb lands it waits for the drag's value; two before a
  // re-render toggle twice.
  const press = React.useCallback(() => {
    if (release.current.settling) {
      release.current.taps += 1;
      return;
    }
    commit(!(expected.current ?? live.current.isOn), 'row');
  }, [commit]);
  const {registry} = owner;
  const handlers = React.useMemo(
    () => ({
      onStartShouldSetResponder: (event: GestureResponderEvent) =>
        live.current.isEnabled && (event.nativeEvent.touches?.length ?? 1) <= 1,
      onResponderGrant: (event: GestureResponderEvent) => {
        touch.current = {
          key: touchKey(event),
          x0: event.nativeEvent.pageX,
          y0: event.nativeEvent.pageY,
          axis: 'pending',
        };
        return false;
      },
      onResponderMove: (event: GestureResponderEvent) => {
        const t = touch.current;
        if (t !== null && t.axis === 'pending') {
          t.axis = switchDragAxis(
            event.nativeEvent.pageX - t.x0,
            event.nativeEvent.pageY - t.y0,
            live.current.lock,
          );
        }
      },
      onResponderRelease: () => {
        const t = touch.current;
        touch.current = null;
        if (
          t !== null &&
          t.axis === 'pending' &&
          (registry?.claimant(t.key) ?? null) === null
        ) {
          press();
        }
      },
      onResponderTerminate: () => {
        touch.current = null;
      },
      onResponderTerminationRequest: () => true,
    }),
    [registry, press],
  );
  return {
    Frame: owner.AnimatedFrame,
    // The track takes no JavaScript responder: on Android the responder view intercepts the touch from its children, which
    // would cancel the native view's drag. The tap layer inside the view takes it (and blocks nothing: its grant returns
    // false), so the view still claims a drag from its intercept.
    frameProps: {...owner.frameProps, ...owner.touchProps},
    tapHandlers: handlers,
    viewProps: drag.viewProps,
    thumbStyle,
    press,
  };
}

export function SwitchBody(props: SwitchBodyProps): React.JSX.Element {
  const {
    label,
    value,
    onChange,
    isLoading = false,
    isLabelHidden = false,
    description,
    isDisabled = false,
    size = 'md',
    disabledMessage,
    isOptional = false,
    isRequired = false,
    status,
    labelIcon,
    labelTooltip,
    labelPosition,
    labelSpacing,
    isBackSwipeAllowed = false,
    ...base
  } = props;
  const s = useSwitchStyles();
  const a = useAstryx();
  const strings = useStrings();
  const form = useFormInteraction();
  useControlledWarning('Switch', {
    value,
    onChange,
    valueName: 'value',
    onChangeName: 'onChange',
  });
  const ref = React.useRef<HostInstance>(null);
  const hitSlop = useHitSlop(ref);
  useTargetAudit(ref, {component: 'Switch', hitSlop});
  const trigger = useTooltipTrigger(
    isDisabled ? disabledMessage : undefined,
    ref,
  );

  // A disabled switch with a reason stays enabled for screen readers and the long press; changes are blocked.
  const isBlocked = isDisabled || isLoading;
  const haptics = useHaptics();
  // Astryx draws by default; the system switch only under a native opt-in (theme or provider, see the file comment),
  // never under the provider's isPlatformEnabled={false}, and only where the theme's corners are a pill.
  const isNativeAsked = usePresentation('Switch') === 'native';
  const keepsSystemControl = isNativeAsked && switchKeepsSystemControl(a, size);
  // The native drag needs the view's step flick, timed moves and midpoint tie; an older binary keeps the responder drag.
  const NativeDragView = useNativeDragSnap();
  const NativeDrag =
    NativeDragView !== null &&
    hasContractFeature('AstryxDragSnap', 'step-flick') &&
    hasContractFeature('AstryxDragSnap', 'timed-move') &&
    hasContractFeature('AstryxDragSnap', 'nearest-tie')
      ? NativeDragView
      : null;
  const thumb = useThumbMotion(value, size, a.isRTL, NativeDrag === null);
  // `toggle` haptic (capabilities/hapticMap): the token-drawn switch always plays it (a tap or a drag's commit); the
  // system switch plays its own when its thumb is flicked (research §4.1 [I], to confirm on a device), so here only a
  // tap on the row (which flips the system switch programmatically, silently) plays it. A screen reader's activate
  // plays nothing extra.
  const toggle = (
    next: boolean,
    source: 'row' | 'drag' | 'system' | 'assistive',
  ) => {
    if (isBlocked) {
      return;
    }
    form.markInteracted();
    if (
      source === 'row' ||
      source === 'drag' ||
      (source === 'system' && !keepsSystemControl)
    ) {
      haptics.toggle(next);
    }
    onChange?.(next);
  };
  // The drawn thumb's drag (and the tap on the track), the track being the gesture's touch frame (platform/dragOwner):
  // on the platform's drag-and-snap view when it is here (no move reaches JavaScript), else the responder drag below.
  const nativeDrag = useNativeSwitchDrag({
    isEnabled: !isBlocked && !keepsSystemControl && NativeDrag !== null,
    isOn: value,
    isRTL: a.isRTL,
    isBackSwipeAllowed,
    size,
    lock: a.tokens.space.s2,
    toggle,
    haptics,
  });
  const drag = useSwitchDrag({
    isEnabled: !isBlocked && !keepsSystemControl && NativeDrag === null,
    isOn: value,
    isRTL: a.isRTL,
    isBackSwipeAllowed,
    size,
    lock: a.tokens.space.s2,
    progress: thumb.progress,
    settle: thumb.settle,
    toggle,
    haptics,
  });
  const Track = NativeDrag !== null ? nativeDrag.Frame : drag.AnimatedFrame;
  const trackBinding =
    NativeDrag !== null
      ? nativeDrag.frameProps
      : {...drag.frameProps, ...drag.handlers};
  // FormLayout `defaultOptionality: 'required'` makes every field not marked optional required (core).
  const optionality = useFormOptionality(isRequired, isOptional);
  const a11y = fieldAccessibility(strings, {
    label,
    isRequired: optionality.isRequired,
    status,
    description,
    disabledMessage,
    isDisabled,
  });
  const baseProps = baseTargetProps(base);
  const spread = labelSpacing === 'spread';
  // At large text sizes the label takes the whole row and the switch sits under it (FormLayout's top-label fallback).
  const isStacked = useStackAtLargeText();
  // Theme component overrides (DECISIONS I13): the off track (core's `--color-background-gray`); disabled keeps its own.
  const o = useComponentOverrides('Switch', {size, disabled: isDisabled});
  const resting = useComponentOverrides('Switch', {size, disabled: false});
  // UISwitch dims itself when disabled, so the iOS system switch keeps its resting tints (muted tints would dim it twice);
  // Android and the token-drawn form draw the muted colours.
  // With a disabled reason the switch stays enabled natively (the row explains it on a long press), so it is not dimmed.
  const systemDims =
    isIOS() && keepsSystemControl && disabledMessage === undefined;
  const track =
    isDisabled && !systemDims
      ? {
          false: s.track.disabledOff.backgroundColor,
          true: s.track.disabledOn.backgroundColor,
        }
      : {
          false:
            (systemDims ? resting : o).track?.backgroundColor ??
            s.track.off.backgroundColor,
          true: s.track.on.backgroundColor,
        };
  // A theme that prefers the platform's controls (ThemeDefinition `native.presentation`, iOS Default) leaves UISwitch its
  // own colours (systemGreen on, the system fill off) rather than tinting it from tokens.
  const themePresentation =
    useAstryxContextValue().inputs.theme.native?.presentation;
  const systemTints =
    isIOS() &&
    keepsSystemControl &&
    themePresentation !== undefined &&
    themePresentation !== 'none' &&
    (!isDisabled || systemDims);
  // UISwitch's thumb is white (the theme's on-dark ink stands in for it): on an accent nearly as light (Neutral's dark accent is near-white) the on state vanished,
  // so there the on track is the system's own green (upstream-gaps: Switch on track; core draws a dark thumb instead).
  const whiteThumbVanishes =
    isIOS() &&
    keepsSystemControl &&
    !isDisabled &&
    (contrastOf(a.tokens.color.onDark, track.true) ?? Infinity) < 1.5;
  const systemTrack = whiteThumbVanishes
    ? {false: track.false, true: undefined}
    : track;
  // The drawn track's colour: a short fade between off and on when the value changes (the theme's fast duration and
  // standard easing, as core's track transition), never while a finger moves the thumb; at once under Reduce Motion.
  const transitions = useMotionTransitions();
  const checked = useMotionTarget(value ? 1 : 0, transitions.timing('fast'));
  // Colours given as strings fade (every token colour is one); any other colour value switches at once.
  const offTint = typeof track.false === 'string' ? track.false : null;
  const onTint = typeof track.true === 'string' ? track.true : null;
  const trackTint = useDerivedMotion(
    () =>
      interpolateColor(checked, {
        inputRange: [0, 1],
        // Unused unless both are strings (below); a missing one stands in from the other, then the theme's accent token.
        outputRange: [
          offTint ?? onTint ?? a.tokens.color.accent,
          onTint ?? offTint ?? a.tokens.color.accent,
        ],
      }),
    [checked, offTint, onTint],
  );
  const fadingTint = useMotionStyle(
    () => ({backgroundColor: trackTint}),
    [trackTint],
  );
  const staticTint =
    offTint !== null && onTint !== null
      ? null
      : value
        ? track.true
        : track.false;
  // One style object per input across renders: on Android a re-render puts a natively animated prop back to its stale
  // JavaScript value (the thumb's position is written by the native view only), so a value change must not rebuild it.
  const trackStyle = React.useMemo(
    () => [
      s.tokenTrack.box,
      s.tokenTrack[size],
      staticTint === null ? fadingTint : {backgroundColor: staticTint},
    ],
    [s, size, staticTint, fadingTint],
  );
  const laneStyle = React.useMemo(
    () => [nativeThumbLane, {margin: -SWITCH_TRACK_DP[size].inset}],
    [size],
  );
  const tapLayerStyle = React.useMemo(
    () => [nativeThumbLane, {padding: SWITCH_TRACK_DP[size].inset}],
    [size],
  );
  const nativeThumbStyle = React.useMemo(
    () => [
      s.tokenThumb.box,
      s.tokenThumb[size],
      s.thumb,
      nativeDrag.thumbStyle,
    ],
    [s, size, nativeDrag.thumbStyle],
  );

  return (
    <FieldShell
      label={label}
      isLabelHidden={isLabelHidden}
      isDisabled={isDisabled}
      isOptional={isOptional}
      isRequired={isRequired}
      exposure="control"
      status={status}
      statusVariant="detached"
      overlapSize={null}
      isLabelInControl
      rootProps={baseTargetProps({
        ...(base.isHidden !== undefined ? {isHidden: base.isHidden} : null),
      })}>
      <Pressable
        {...baseProps}
        ref={withInspectRef(baseProps, ref)}
        accessible={false}
        focusable={false}
        hitSlop={hitSlop}
        onPress={() =>
          NativeDrag !== null ? nativeDrag.press() : toggle(!value, 'row')
        }
        onLongPress={trigger.onLongPress}
        onPressOut={trigger.onPressOut}
        style={[
          s.row,
          labelPosition === 'start' ? s.rowReversed : null,
          spread ? s.spread : s.hug,
          s.gap[size],
          isStacked && s.stacked,
          baseProps.style,
        ]}>
        <View style={[s.controls, isStacked && s.controlsStacked]}>
          {isLoading ? (
            <View {...DECORATIVE}>
              <Spinner size="sm" shade="subtle" />
            </View>
          ) : null}
          {keepsSystemControl ? (
            // A plain wrapper (flattened away natively) so both forms have the same view depth: the token form is two views.
            <View>
              <RNSwitch
                accessible
                value={value}
                onValueChange={next => toggle(next, 'system')}
                {...(isDisabled && disabledMessage === undefined
                  ? {disabled: true}
                  : null)}
                {...(systemTints
                  ? null
                  : {
                      trackColor: systemTrack,
                      ios_backgroundColor: track.false,
                    })}
                // iOS keeps the system thumb (white in both modes, glass on iOS 26); a surface-coloured thumb went dark grey
                // in dark mode and under Gothic. Android tints it from the surface token.
                {...(isIOS() ? null : {thumbColor: s.thumb.backgroundColor})}
                accessibilityLabel={a11y.accessibilityLabel}
                {...(a11y.accessibilityHint !== undefined
                  ? {accessibilityHint: a11y.accessibilityHint}
                  : null)}
                accessibilityState={{
                  checked: value,
                  disabled: isDisabled,
                  busy: isLoading,
                }}
              />
            </View>
          ) : (
            // The default: the track and thumb drawn from tokens (Switch.styles.ts; square under Y2K's radius.full 0). This
            // view is the switch element, toggled by a screen reader's activate, and the drag's touch frame: it takes the
            // touch (a tap toggles, a drag moves the thumb; useSwitchDrag), padded to the touch floor; the rest of the row
            // keeps the row press. Disabled or loading it takes nothing and the row press handles the touch.
            <Track
              {...trackBinding}
              hitSlop={hitSlopFor(
                SWITCH_TRACK_DP[size].width,
                SWITCH_TRACK_DP[size].height,
              )}
              accessible
              accessibilityRole="switch"
              accessibilityLabel={a11y.accessibilityLabel}
              {...(a11y.accessibilityHint !== undefined
                ? {accessibilityHint: a11y.accessibilityHint}
                : null)}
              accessibilityState={{
                checked: value,
                disabled: isDisabled && disabledMessage === undefined,
                busy: isLoading,
              }}
              // A hardware keyboard's Space or Enter on the focused switch (Android): `focusable` makes the view clickable for
              // the keyboard's confirm keys, which then click it; a touch never clicks it (the tap layer takes the tap), and a
              // screen reader's activate stays the action below.
              focusable
              onClick={(event: GestureResponderEvent) => {
                // A pointer's click (pointer events) belongs to a touch the tap layer already handled.
                if ('pointerType' in (event.nativeEvent ?? {})) {
                  return;
                }
                event.stopPropagation();
                if (NativeDrag !== null) {
                  nativeDrag.press();
                } else {
                  toggle(!value, 'row');
                }
              }}
              accessibilityActions={[{name: 'activate'}]}
              onAccessibilityAction={(event: AccessibilityActionEvent) => {
                if (event.nativeEvent.actionName === 'activate') {
                  toggle(!value, 'assistive');
                }
              }}
              // VoiceOver's double-tap (iOS reaches only this; UIKit's centre tap would miss the toggle).
              {...activateTapProps(() => toggle(!value, 'assistive'))}
              {...(baseProps.testID !== undefined
                ? {testID: `${baseProps.testID}-track`}
                : null)}
              style={trackStyle}>
              {NativeDrag !== null ? (
                <NativeDrag
                  {...nativeDrag.viewProps}
                  style={laneStyle}
                  accessible={false}
                  importantForAccessibility="no-hide-descendants">
                  <View {...nativeDrag.tapHandlers} style={tapLayerStyle}>
                    <Animated.View style={nativeThumbStyle} />
                  </View>
                </NativeDrag>
              ) : (
                <Animated.View
                  style={[
                    s.tokenThumb.box,
                    s.tokenThumb[size],
                    s.thumb,
                    {transform: thumb.transform},
                  ]}
                />
              )}
            </Track>
          )}
        </View>
        <View style={[s.labelColumn, spread && s.labelColumnSpread]}>
          <LabelBlock
            label={label}
            isLabelHidden={isLabelHidden}
            isDisabled={isDisabled}
            isOptional={optionality.marker === 'optional'}
            isRequired={optionality.marker === 'required'}
            labelIcon={labelIcon}
            labelTooltip={labelTooltip}
            description={description}
            exposure="control"
            isAlone
          />
        </View>
      </Pressable>
    </FieldShell>
  );
}
