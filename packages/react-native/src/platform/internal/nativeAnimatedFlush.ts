// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/platform/internal/nativeAnimatedFlush.ts
 * @input none
 * @output `flushNativeAnimatedOps()`: sends React Native's queued native-animated operations now
 * @position Library-internal. Call it right after a native value read or a value listener added outside an animation.
 *
 * On Android without the C++ native animated backend, React Native 0.88 queues native operations, a value read
 * included (src/private/animated/NativeAnimatedHelper.js). It sends the queue when an animated view renders, when a
 * native animation starts or stops, or when code sets a native value. A value read or a listener alone sends nothing.
 * So the helper starts a zero-length native animation on a kept value. Elsewhere React Native sends the queue itself,
 * and the extra animation has no visible effect.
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
