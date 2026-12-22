// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/motion/nativeAnimatedRoute.ts
 * @input none
 * @output `nativeAnimationsReadFabricEvents()`: whether React Native's C++ Animated backend runs
 *   (`cxxNativeAnimatedEnabled`), read once
 * @position Part of the internal motion module (motion.ts re-exports it). A native event mapping reads a different event on each route: on iOS a scroll view posts
 *   its own UIScrollView offset to the legacy native-animated route, and with the C++ backend the mapping reads the
 *   Fabric scroll event, whose offset is converted to the content's left edge right to left (React Native 0.88
 *   RCTScrollViewComponentView). A right-to-left consumer of a mapped horizontal offset (TopNav/internal/useEdgeFades)
 *   picks its ranges by route. The flag is React Native's own feature flag, read through React's private interface to
 *   React Native (its `ReactNativeFeatureFlags` getter), a deep import of the pinned version (its package exports
 *   `./Libraries/*`, as internal/modalWindow reads the Modal host view): React Native exports no public reading of it.
 *   When the module or the getter is missing, the default route (off) is assumed.
 */

type FeatureFlags = {readonly cxxNativeAnimatedEnabled?: () => boolean};

let readsFabricEvents: boolean | null = null;

/** True when React Native's C++ Animated backend runs, so native event mappings read Fabric's events. */
export function nativeAnimationsReadFabricEvents(): boolean {
  if (readsFabricEvents === null) {
    readsFabricEvents = false;
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const entry =
        require('react-native/Libraries/ReactPrivate/ReactNativePrivateInterface') as {
          readonly default?: {readonly ReactNativeFeatureFlags?: FeatureFlags};
          readonly ReactNativeFeatureFlags?: FeatureFlags;
        };
      const flags =
        entry.ReactNativeFeatureFlags ?? entry.default?.ReactNativeFeatureFlags;
      readsFabricEvents = flags?.cxxNativeAnimatedEnabled?.() === true;
    } catch {
      readsFabricEvents = false;
    }
  }
  return readsFabricEvents;
}
