// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {Animated} from 'react-native';

/**
 * Whether the library's gesture animations (Item swipe, BottomSheet detents, Toast swipe) run on the native animation
 * driver. Transforms and opacity only, so they may. One constant so tests can switch it off: the test renderer has no
 * native driver, and a natively driven value never re-renders the view it moves there.
 */
export const USE_NATIVE_DRIVER = true;

/**
 * A child node on `value` held until `release()`: while a node has a child, React Native keeps it attached, so a
 * native-driven value keeps its native node (and the event mappings and listeners on it) when every view using it
 * unmounts. Animated's attach/detach are internal to React Native (no public way to hold a node); absent, nothing is held.
 */
export function keepAlive(value: Animated.Value): {release: () => void} {
  const child = value.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
  }) as unknown as {__attach?: () => void; __detach?: () => void};
  if (
    typeof child.__attach !== 'function' ||
    typeof child.__detach !== 'function'
  ) {
    return {release: () => undefined};
  }
  child.__attach();
  let held = true;
  return {
    release: () => {
      if (!held) {
        return;
      }
      held = false;
      child.__detach?.();
    },
  };
}
