// Copyright (c) Meta Platforms, Inc. and affiliates.

// Its own module (re-exported by internal/nativeDriver), so a test that replaces nativeDriver's USE_NATIVE_DRIVER keeps
// the real hold: the motion values (internal/motion) rely on it.
import type {Animated} from 'react-native';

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
