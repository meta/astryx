// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * A stack screen's live bar edge: the native bar's bottom (its maxY in the screen view's coordinates) as an Animated
 * value on the native driver, fed by the stack screen's `onBarEdge {routeKey, barBottom}` event (UIKit's own collapse,
 * snap and expand included, per frame; on Android the app bar's large-title collapse, which translates the bar by its own
 * amount, and its snap). Chrome that sits at the bar's edge (the header search row, sticky section
 * headers) anchors to it instead of computing the edge from the scroll offset, which misses the large title's real
 * travel (Dynamic Type), UIKit's snap and any screen whose content does not start at the screen's top.
 *
 * `useBarEdge(routeKey)` is null until the screen's first event arrives: a binary without the event and Jest
 * (unless a test delivers one) keep their offset-based motion. The router maps the native event onto the value with
 * `Animated.attachNativeEvent` on the screen's host view (`attachBarEdge`), and listens in JavaScript only until the
 * first event (`markBarEdgeDelivered`).
 */
import {useSyncExternalStore} from 'react';
import {Animated} from 'react-native';
import {USE_NATIVE_DRIVER, keepAlive} from '../../internal/nativeDriver';

type Entry = {
  value: Animated.Value;
  delivered: boolean;
  listeners: Set<() => void>;
  host: unknown;
  detach: (() => void) | null;
  hold: {release: () => void} | null;
};

const entries = new Map<string, Entry>();

function entryOf(routeKey: string): Entry {
  let entry = entries.get(routeKey);
  if (entry === undefined) {
    entry = {
      value: new Animated.Value(0),
      delivered: false,
      listeners: new Set(),
      host: null,
      detach: null,
      hold: null,
    };
    entries.set(routeKey, entry);
  }
  return entry;
}

function notify(entry: Entry): void {
  entry.listeners.forEach(listener => listener());
}

/** The screen's live bar bottom (screen coordinates, native driver), or null until its first `onBarEdge` event. */
export function useBarEdge(routeKey: string): Animated.Value | null {
  const entry = entryOf(routeKey);
  const delivered = useSyncExternalStore(
    listener => {
      entry.listeners.add(listener);
      return () => {
        entry.listeners.delete(listener);
      };
    },
    () => entry.delivered,
    () => entry.delivered,
  );
  return delivered ? entry.value : null;
}

/** Whether the screen's first `onBarEdge` event arrived (the router stops listening in JavaScript then). */
export function isBarEdgeDelivered(routeKey: string): boolean {
  return entries.get(routeKey)?.delivered === true;
}

/**
 * Maps the screen host's `onBarEdge` onto the route's value on the native driver (null: the host left). A host that is
 * not a native view (a test double) is recorded without a mapping.
 */
export function attachBarEdge(routeKey: string, host: unknown): void {
  const entry = entryOf(routeKey);
  if (entry.host === host) {
    return;
  }
  entry.detach?.();
  entry.detach = null;
  entry.host = host;
  if (host === null || host === undefined || !USE_NATIVE_DRIVER) {
    return;
  }
  try {
    const event = Animated.attachNativeEvent(
      host as object,
      'onBarEdge',
      [{nativeEvent: {barBottom: entry.value}}],
      undefined,
    );
    entry.detach = () => event.detach();
    // The value's native node outlives any one consumer (the row unmounting with a search option) while the screen maps it.
    if (entry.hold === null) {
      entry.hold = keepAlive(entry.value);
    }
  } catch {
    entry.detach = null;
  }
}

/** The screen's first event: the value takes it, and readers switch to it. Later calls only follow the value. */
export function markBarEdgeDelivered(
  routeKey: string,
  barBottom: number,
): void {
  const entry = entryOf(routeKey);
  if (entry.delivered) {
    return;
  }
  entry.value.setValue(barBottom);
  entry.delivered = true;
  notify(entry);
}

/** The route left: its mapping, hold and value go. */
export function forgetBarEdge(routeKey: string): void {
  const entry = entries.get(routeKey);
  if (entry === undefined) {
    return;
  }
  entry.detach?.();
  entry.hold?.release();
  entries.delete(routeKey);
  if (entry.delivered) {
    entry.delivered = false;
    notify(entry);
  }
}

/** Test seam: the screen's bar edge as a binary with `onBarEdge` would report it. */
export function deliverBarEdgeForTesting(
  routeKey: string,
  barBottom: number,
): void {
  const entry = entryOf(routeKey);
  entry.value.setValue(barBottom);
  if (!entry.delivered) {
    entry.delivered = true;
    notify(entry);
  }
}
