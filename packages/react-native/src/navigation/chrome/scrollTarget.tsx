// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * The screen's scroll target on the router side, over the library's router-free chrome scroll source
 * (`useChromeScroll({key})`, library root): every stack screen and tab is keyed by its route key, sends its native host
 * that source's `nativeID` as `scrollViewNativeID`, and the screen's MAIN scroll view feeds the same keyed source
 * (`ScreenScroll` / `useScreenScrollProps`), so the native chrome finds the scroll view — large-title collapse,
 * scroll-edge effects, minimize-on-scroll and the tab bar's re-select scroll-to-top — and drawn chrome reads its offset.
 * One scroll view feeds a source (the source warns about a second).
 */
import React from 'react';
import {useChromeScroll} from '../../platform/chromeScroll';
import type {ChromeScroll} from '../../platform/chromeScroll';
import {RouteContext} from '../core/contexts';

/**
 * The current screen's keyed chrome scroll source. Outside a screen (a modal's content tree, a namespaced runtime's page, a test) it
 * is a source of the caller's own (no key).
 *
 * The keyed chrome scroll registry is module-global by route key: two NavigationRoots holding the same route keys at once (a nested
 * root restored from the same saved state twice) would share sources.
 */
export function useScreenScrollTarget(): ChromeScroll {
  const route = React.useContext(RouteContext);
  const key = route?.key;
  const source = useChromeScroll(key !== undefined ? {key} : {});
  React.useEffect(() => {
    if (key === undefined) {
      return undefined;
    }
    fed.set(key, (fed.get(key) ?? 0) + 1);
    notifyFed(key);
    return () => {
      const left = (fed.get(key) ?? 1) - 1;
      if (left > 0) {
        fed.set(key, left);
      } else {
        fed.delete(key);
      }
      notifyFed(key);
    };
  }, [key]);
  return source;
}

/** Route keys whose screen has a scroll view on its scroll target now (ScreenScroll / useScreenScrollProps). */
const fed = new Map<string, number>();
const fedListeners = new Map<string, Set<() => void>>();

function notifyFed(routeKey: string): void {
  fedListeners.get(routeKey)?.forEach(listener => listener());
}

/** Whether the screen of this route feeds its scroll target (the system tab bar scrolls only a fed one to the top). */
export function isScrollTargetFed(routeKey: string): boolean {
  return (fed.get(routeKey) ?? 0) > 0;
}

/** Called whenever a scroll view joins or leaves the route's scroll target; returns the unsubscribe. */
export function subscribeScrollTargetFed(
  routeKey: string,
  listener: () => void,
): () => void {
  const listeners = fedListeners.get(routeKey) ?? new Set<() => void>();
  listeners.add(listener);
  fedListeners.set(routeKey, listeners);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && fedListeners.get(routeKey) === listeners) {
      fedListeners.delete(routeKey);
    }
  };
}

/** Whether the route's scroll target is fed, as state (chrome the router draws reads it to know if it can follow the scroll). */
export function useScrollTargetFed(routeKey: string): boolean {
  const subscribe = React.useCallback(
    (listener: () => void) => subscribeScrollTargetFed(routeKey, listener),
    [routeKey],
  );
  const read = React.useCallback(() => isScrollTargetFed(routeKey), [routeKey]);
  return React.useSyncExternalStore(subscribe, read, read);
}

/** Renders `children` with the keyed source's `nativeID` for a route (a navigator's host screen prop). */
export function ScrollTargetId({
  routeKey,
  children,
}: {
  routeKey: string;
  children: (nativeID: string) => React.ReactNode;
}): React.JSX.Element {
  const source = useChromeScroll({key: routeKey});
  return <>{children(source.nativeID)}</>;
}
