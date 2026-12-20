// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The library's Pressable: React Native's Pressable driven by the shared press controller (platform/pressController,
 * rules.md R1–R7). Every library press target renders this one, never React Native's directly (a library test fails
 * on a raw import), so a moving press, a press that slid off and back, a touch a scroll or a gesture owner took, or a
 * hold a long-press affordance consumed never activates — and its highlight goes with it.
 * - Same props as React Native's Pressable, plus `onPressCancel(reason)`: the press was cancelled (the row press model
 *   hides its fill at once). The caller's `onPressOut` runs once for each press-in it saw, at the cancel or at the
 *   release, never twice; a re-armed press-in after a cancel is not delivered.
 * - Pressed state: `children` and `style` functions see `pressed: false` from the cancel until the touch is over, and
 *   the Android ripple is withdrawn for that time (React Native keeps its own press state until its own press-out).
 * - `pressRetentionOffset` is PRESS_RETENTION_OFFSET (0): the press rect is the frame + hitSlop, so leaving the element
 *   is an exit, which the controller turns into a cancel.
 * - With `onLongPress`, the long-press delay makes the whole hold LONG_PRESS_MS whatever `unstable_pressDelay` is (R4).
 * - iOS: VoiceOver double-tap and Full Keyboard Access Space run `onPress`. A caller's `onAccessibilityTap` replaces
 *   it. A disabled target gets none. Inside a wrapper that opens from its child's touches, UIKit's centre tap stays.
 *   The event has no position, so an `onPress` that reads the press position sets its own `onAccessibilityTap`.
 * Responder-model facts only; nothing here is device feel.
 */
import React from 'react';
import {Animated, Platform, Pressable as RNPressable} from 'react-native';
import type {GestureResponderEvent} from 'react-native';
import type {PressableStateCallbackType} from 'react-native';
import {
  longPressDelay,
  usePressControl,
  type PressCancelReason,
} from './pressController';
import {CentreTapContext} from '../internal/accessibility/activateTap';

type RNPressableProps = React.ComponentProps<typeof RNPressable>;

export type PressableProps = RNPressableProps & {
  /** The shared controller cancelled the press (travel, exit, claim or hold); called before the owed press-out. */
  onPressCancel?: ((reason: PressCancelReason) => void) | undefined;
};

export function Pressable({
  onTouchStart,
  onTouchEnd,
  onTouchCancel,
  onPressIn,
  onPressMove,
  onPressOut,
  onPress,
  onLongPress,
  onPressCancel,
  delayLongPress,
  unstable_pressDelay,
  android_ripple,
  children,
  style,
  ...rest
}: PressableProps): React.JSX.Element {
  const control = usePressControl({
    onTouchStart,
    onTouchEnd,
    onTouchCancel,
    onPressIn,
    onPressMove,
    onPressOut,
    onPress,
    onLongPress,
    onPressCancel,
  });
  const {isCancelled} = control;
  const settle = React.useCallback(
    (state: PressableStateCallbackType): PressableStateCallbackType =>
      isCancelled && state.pressed ? {...state, pressed: false} : state,
    [isCancelled],
  );
  const content =
    typeof children === 'function'
      ? (state: PressableStateCallbackType) => children(settle(state))
      : children;
  const look =
    typeof style === 'function'
      ? (state: PressableStateCallbackType) => style(settle(state))
      : style;
  // React Native's new architecture answers `accessibilityActivate` only through `onAccessibilityTap`.
  const keepsCentreTap = React.useContext(CentreTapContext);
  const activate =
    Platform.OS === 'ios' &&
    !keepsCentreTap &&
    onPress != null &&
    rest.onAccessibilityTap === undefined &&
    rest.disabled !== true
      ? {onAccessibilityTap: () => onPress(accessibilityTapEvent())}
      : null;
  return (
    <RNPressable
      {...rest}
      {...activate}
      {...control.props}
      {...(unstable_pressDelay !== undefined ? {unstable_pressDelay} : null)}
      {...(control.props.onLongPress
        ? {
            delayLongPress:
              delayLongPress ?? longPressDelay(unstable_pressDelay),
          }
        : null)}
      {...(android_ripple !== undefined && !isCancelled
        ? {android_ripple}
        : null)}
      style={look}>
      {content}
    </RNPressable>
  );
}

/**
 * The press event an assistive activation passes to `onPress`. It has no position and no touches. A handler that reads
 * a position sets its own `onAccessibilityTap`. A source rule (check:source) checks inline handlers.
 */
function accessibilityTapEvent(): GestureResponderEvent {
  const timestamp = Date.now();
  return {
    nativeEvent: {timestamp, touches: [], changedTouches: []},
    timeStamp: timestamp,
    persist: () => undefined,
    preventDefault: () => undefined,
    stopPropagation: () => undefined,
    isDefaultPrevented: () => false,
    isPropagationStopped: () => false,
  } as unknown as GestureResponderEvent;
}

/** The library Pressable as an Animated component (the press shrink's transform, platform/usePressScale). */
export const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
