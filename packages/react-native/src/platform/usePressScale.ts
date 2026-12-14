// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Press shrink (core Button `pressable`; the Selector-family trigger `transform`). A pressed control draws at
 * PRESS_SCALE (constants.ts) and returns to 1 on release, over the theme's `motion.fast` duration with its standard
 * easing (useMotion; core `--duration-fast`, `--ease-standard`): on the native driver on iOS, on the JS driver on Android.
 * - Android driver (A2/themes round: the ripple showed, the scale never did): the press controls are Pressables whose
 *   children are a render function, so Pressable re-renders and commits its host view at press-in and press-out — the
 *   same moments the animation starts. With the native driver the JS side of the value stays at its start until the
 *   animation ends, so those commits carry the resting transform; on Android, where React Native 0.88 sends a
 *   committed view its props as committed (no props diff against what the native animation set, and the C++ animated
 *   backend that reconciles them is off), that is the likely reason the shrink never drew. On the JS driver every
 *   frame re-renders the animated component with the current value, so a commit can only carry the current scale. It
 *   is 150 ms of JS frames per press; the ripple (android_ripple) is untouched. Not seen on a device.
 * - Touch model: press-in shrinks; press-out restores. The library Pressable (platform/Pressable, the shared press
 *   controller) delivers press-out on release, when the finger leaves the element, when the responder is terminated (a
 *   scroll takes the touch) and when the controller cancels the press (travel past PRESS_SLOP, a gesture owner's claim,
 *   a consumed hold), and never re-delivers press-in for a press it cancelled. Core paints a finger's press after a short onset delay; here the shrink starts with the same press-in that
 *   shows the press overlay or ripple (usePressFeedback).
 * - Reduce Motion: no scale at all (core keeps the scale and sets its transition to 0s). The overlay or ripple still shows.
 * - Inactive (`isInactive`: disabled, busy, read-only, or a member whose group owns the press): no transform, as core's
 *   `inactive` style. A control that turns inactive while pressed snaps back to 1.
 * - Hit area: render the control with AnimatedPressable (platform/Pressable) and put `style` last. The transform changes neither the layout
 *   box nor the hitSlop value, and the hook never re-renders its owner, so useHitSlop and useTargetAudit measure the
 *   resting frame. The shrink starts after the touch owns the responder; the press rect is the resting frame + hitSlop
 *   (PRESS_RETENTION_OFFSET 0), which the 1% inset does not change.
 * Group tracking: no RN group tracks a press across its members (core AlertDialog's tracker is not built), so each
 * control scales on its own press; ButtonGroup members do not scale (core: no `pressable` inside a ButtonGroup).
 */
import {useCallback, useEffect, useMemo, useState} from 'react';
import {Animated, Platform} from 'react-native';
import {PRESS_SCALE} from './constants';
import {useMotion} from './useMotion';

const REST_SCALE = 1;

export interface PressScaleOptions {
  /** Disabled, busy, read-only, or a member whose group owns the press: the control never shrinks. */
  readonly isInactive: boolean;
}

export interface PressScale {
  readonly onPressIn: () => void;
  readonly onPressOut: () => void;
  /** The animated transform for the AnimatedPressable's style (put it last); null when the control does not shrink. */
  readonly style: {transform: [{scale: Animated.Value}]} | null;
}

export function usePressScale({isInactive}: PressScaleOptions): PressScale {
  const motion = useMotion();
  const [scale] = useState(() => new Animated.Value(REST_SCALE));
  const isStill = isInactive || motion.reduced;
  const {fast, easing} = motion;

  const animateTo = useCallback(
    (toValue: number) => {
      if (isStill) {
        return;
      }
      Animated.timing(scale, {
        toValue,
        duration: fast,
        easing,
        useNativeDriver: Platform.select({ios: true, default: false}),
        isInteraction: false,
      }).start();
    },
    [isStill, scale, fast, easing],
  );

  useEffect(() => {
    if (!isStill) {
      return;
    }
    scale.stopAnimation();
    scale.setValue(REST_SCALE);
  }, [isStill, scale]);

  const onPressIn = useCallback(() => animateTo(PRESS_SCALE), [animateTo]);
  const onPressOut = useCallback(() => animateTo(REST_SCALE), [animateTo]);
  return useMemo(
    () => ({
      onPressIn,
      onPressOut,
      style: isStill ? null : {transform: [{scale}]},
    }),
    [onPressIn, onPressOut, isStill, scale],
  );
}
