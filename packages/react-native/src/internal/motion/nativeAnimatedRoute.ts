// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/motion/nativeAnimatedRoute.ts
 * @input none
 * @output `nativeAnimationsReadFabricEvents()`: whether React Native's C++ Animated backend runs
 *   (`cxxNativeAnimatedEnabled`), read once
 * @position Part of the internal motion module (motion.ts re-exports it). A native event mapping reads a different
 *   event on each route. On iOS's legacy route the scroll view posts its own UIScrollView offset. With the C++ backend
 *   the mapping reads the Fabric scroll event, whose offset counts from the content's left edge right to left (React
 *   Native 0.88 RCTScrollViewComponentView). A right-to-left consumer of a mapped horizontal offset
 *   (TopNav/internal/useEdgeFades) picks its ranges by route. React Native exports no public reading of the flag. This
 *   module reads the flag through `react-native/react-private-interface`, the entry React Native exports for React.
 *   That entry lists no types, so tsconfig `paths` points TypeScript at React Native's own declaration of it. When the
 *   module or the getter is missing, the default route (off) is assumed.
 */

import type * as PrivateInterface from 'react-native/react-private-interface';

type Entry = Partial<Pick<typeof PrivateInterface, 'ReactNativeFeatureFlags'>>;

let readsFabricEvents: boolean | null = null;

/** True when React Native's C++ Animated backend runs, so native event mappings read Fabric's events. */
export function nativeAnimationsReadFabricEvents(): boolean {
  if (readsFabricEvents === null) {
    readsFabricEvents = false;
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const entry = require('react-native/react-private-interface') as Entry;
      const read = entry.ReactNativeFeatureFlags?.cxxNativeAnimatedEnabled;
      readsFabricEvents = typeof read === 'function' && read() === true;
    } catch {
      readsFabricEvents = false;
    }
  }
  return readsFabricEvents;
}
