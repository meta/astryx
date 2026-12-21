// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/platform/internal/nativeAnimatedFlush.ts
 * @input none
 * @output `flushNativeAnimatedOps()`: sends React Native's queued native-animated operations now
 * @position Library-internal. A caller that reads a native value (`stopAnimation`'s callback) or attaches a value
 *   listener outside an animation calls it right after, so the read answers and the listener hears frames.
 *
 * React Native 0.88, src/private/animated/NativeAnimatedHelper.js: on Android without the C++ native animated backend
 * (`isSingleOpBatching`: `queueAndExecuteBatchedOperations` present and `cxxNativeAnimatedEnabled()` off), every native
 * operation, `getValue` and `startListeningToAnimatedNodeValue` included, is pushed to `singleOpQueue` and nothing
 * schedules a flush for it (`shouldSignalBatch` is the C++ backend's). The queue is sent only by `flushQueue`: from an
 * animated props hook's mount effect, or from `unsetWaitingForIdentifier` → `disableQueue` → `scheduleQueueFlush` at an
 * animation's start (Libraries/Animated/animations/Animation.js `__startAnimationIfNative`). So a value read or a
 * listener added on its own waits until some unrelated animation starts. A zero-length native animation on a value of
 * our own starts that boundary: its start flushes the queue on the next tick. Elsewhere (iOS, the C++ backend) the
 * operations already run or flush on their own, and the extra animation is harmless.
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
