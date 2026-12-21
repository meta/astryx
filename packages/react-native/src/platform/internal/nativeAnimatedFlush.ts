// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/platform/internal/nativeAnimatedFlush.ts
 * @input none
 * @output `flushNativeAnimatedOps()`: sends React Native's queued native-animated operations now
 * @position Library-internal. Call it right after a native value read or a value listener added outside an animation.
 *
 * On Android without the C++ native animated backend, React Native 0.88 queues each native operation, a value read
 * included (src/private/animated/NativeAnimatedHelper.js). It sends the queue only when an animation starts or an
 * animated view renders. A zero-length native animation on a kept value starts that boundary. Elsewhere the queue goes
 * on its own, and the extra animation does nothing.
 */
import {Animated} from 'react-native';
import {USE_NATIVE_DRIVER} from '../../internal/nativeDriver';

let kick: Animated.Value | null = null;

/** Sends React Native's queued native-animated operations (a value read, a listener) on the next tick. */
export function flushNativeAnimatedOps(): void {
  if (!USE_NATIVE_DRIVER) {
    return;
  }
  if (kick === null) {
    kick = new Animated.Value(0);
  }
  Animated.timing(kick, {
    toValue: 0,
    duration: 0,
    useNativeDriver: true,
    isInteraction: false,
  }).start();
}
