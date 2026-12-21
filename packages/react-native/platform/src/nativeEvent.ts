// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * A host view's native event mapped into Animated values by the native driver, with no JavaScript per event: the
 * core mechanism under the controls' frame events (controls/nativeFrameEvent.ts) and the library's motion sources
 * (src/internal/motion). Attached with Animated.attachNativeEvent on the host view, never as an `Animated.event` prop
 * (an animated component adds a JavaScript listener to every value an event prop maps, which wakes JavaScript per frame).
 */
import {Animated} from 'react-native';

/**
 * The host view's native tag (Fabric's public instance `__nativeTag`, the legacy renderer's `_nativeTag`; React Native's
 * private fields, as src/platform/chromeScroll reads them): attachNativeEvent given the number never resolves the
 * instance through findNodeHandle (React's StrictMode deprecation log). Null: pass the instance.
 */
export function nativeTagOf(value: unknown): number | null {
  if (value === null || typeof value !== 'object') {
    return null;
  }
  const v = value as Record<string, unknown>;
  if (typeof v.__nativeTag === 'number') {
    return v.__nativeTag;
  }
  return typeof v._nativeTag === 'number' ? v._nativeTag : null;
}

/**
 * A native event's mapping below `nativeEvent`: each field is the value it drives or a nested object of fields (a scroll
 * view's `{contentOffset: {y}}`). A frame mapping is the flat case.
 */
export interface NativeEventMapping {
  readonly [field: string]: Animated.Value | NativeEventMapping;
}

/**
 * Attaches [mapping] to [target]'s native [eventName] with the native driver (no JavaScript per event) and returns its
 * detach, or null when nothing was attached (no target, an empty mapping, or a host that refused it). [target] is the
 * host view's instance; its native tag is passed when it has one (no findNodeHandle).
 */
export function attachNativeEventMapping(
  target: unknown,
  eventName: string,
  mapping: NativeEventMapping,
): {detach: () => void} | null {
  if (target === null || target === undefined) {
    return null;
  }
  if (Object.keys(mapping).length === 0) {
    return null;
  }
  try {
    return Animated.attachNativeEvent(
      nativeTagOf(target) ?? (target as never),
      eventName,
      [{nativeEvent: {...mapping}}],
      undefined,
    );
  } catch {
    return null;
  }
}
