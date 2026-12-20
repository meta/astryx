// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/TabBar/internal/hiddenOnScroll.ts
 * @input a chrome scroll source and the bar's travel (its height)
 * @output `useHiddenOnScroll`: whether `hideOnScroll` (platform/chromeScroll) has the bar wholly away, in JavaScript
 * @position Android's drawn tab bar: wholly away, the bar is inert (no keyboard focus), as Android's focus search
 *   ignores the slide.
 */
import React from 'react';
import type {ChromeScroll} from '../../platform/chromeScroll';

/** One step of hideOnScroll's clamp in JavaScript: the travel (0 shown, `distance` away) after the offset moves by `delta`. */
export function hideOnScrollTravel(
  travel: number,
  delta: number,
  distance: number,
): number {
  return Math.min(Math.max(travel + delta, 0), Math.max(1, distance));
}

/** The JavaScript reading of `hideOnScroll(source.scrollY, distance)`'s clamp, for useSyncExternalStore. */
function hiddenOnScrollStore(
  source: ChromeScroll,
  distance: number,
): {getSnapshot: () => boolean; subscribe: (notify: () => void) => () => void} {
  const d = Math.max(1, distance);
  let last = source.getViewport().offset;
  let travel = hideOnScrollTravel(0, last, d);
  return {
    getSnapshot: () => travel >= d,
    subscribe: notify =>
      source.subscribeViewport(viewport => {
        const wasAway = travel >= d;
        travel = hideOnScrollTravel(travel, viewport.offset - last, d);
        last = viewport.offset;
        if (travel >= d !== wasAway) {
          notify();
        }
      }),
  };
}

const NO_STORE = {
  getSnapshot: () => false,
  subscribe: () => () => undefined,
};

/**
 * Whether `hideOnScroll(source.scrollY, distance)` has the view wholly away, read in JavaScript (the same clamp, from
 * the offset when the reading starts). A viewport listener: while `source` is given, the offset reaches JavaScript each
 * frame of a scroll, and the result changes only when the view leaves or comes back. Null: false, with no listener.
 */
export function useHiddenOnScroll(
  source: ChromeScroll | null,
  distance: number,
): boolean {
  const store = React.useMemo(
    () => (source === null ? NO_STORE : hiddenOnScrollStore(source, distance)),
    [source, distance],
  );
  return React.useSyncExternalStore(store.subscribe, store.getSnapshot);
}
