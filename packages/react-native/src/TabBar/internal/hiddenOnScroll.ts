// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/TabBar/internal/hiddenOnScroll.ts
 * @input a chrome scroll source, the bar's travel (its height) and the motion setting
 * @output `useHideOnScroll`: the hide-on-scroll value (0 shown, 1 away; native driver) that settles at rest, and
 *   whether the bar is wholly away, in JavaScript
 * @position Android's drawn tab bar: wholly away, the bar is inert (no keyboard focus), as Android's focus search
 *   ignores the slide.
 */
import React from 'react';
import {Animated} from 'react-native';
import type {EasingFunction} from 'react-native';
import {CHROME_SCROLL_SLOP} from '../../platform/chromeScroll';
import {subscribeChromeScrollRest} from '../../platform/internal/chromeScrollRest';
import type {ChromeScroll} from '../../platform/chromeScroll';
import {USE_NATIVE_DRIVER} from '../../internal/nativeDriver';

/** One step of hideOnScroll's clamp in JavaScript: the travel (0 shown, `distance` away) after the offset moves by `delta`. */
export function hideOnScrollTravel(
  travel: number,
  delta: number,
  distance: number,
): number {
  return Math.min(Math.max(travel + delta, 0), Math.max(1, distance));
}

/**
 * Where a part-way travel settles when the scroll comes to rest: wholly away (`distance`) or shown (0). It follows the
 * last movement, the offset's change since the previous rest (down hides, up shows), when that is past the slop;
 * otherwise the nearer end. A travel already at an end stays.
 */
export function settledTravel(
  travel: number,
  distance: number,
  moved: number,
): number {
  const d = Math.max(1, distance);
  if (travel <= 0 || travel >= d) {
    return travel <= 0 ? 0 : d;
  }
  if (Math.abs(moved) > CHROME_SCROLL_SLOP) {
    return moved > 0 ? d : 0;
  }
  return travel >= d / 2 ? d : 0;
}

export interface HideOnScrollMotion {
  readonly duration: number;
  readonly easing: EasingFunction;
}

interface HideOnScrollStore {
  /** 0 shown → 1 away, on the native driver. */
  readonly value: Animated.AnimatedInterpolation<number>;
  readonly getSnapshot: () => boolean;
  readonly subscribe: (notify: () => void) => () => void;
}

/**
 * The offset's diffClamp, plus a settle value added to the offset before the clamp: moving the settle value by the
 * travel left to an end moves the clamp to that end (and its later travel starts there), all on the native driver.
 * JavaScript keeps the same clamp from the offset's frames (a viewport listener) and settles it when the scroll rests.
 */
function hideOnScrollStore(
  source: ChromeScroll,
  distance: number,
  motion: HideOnScrollMotion,
): HideOnScrollStore {
  const d = Math.max(1, distance);
  const settle = new Animated.Value(0);
  let settleAt = 0;
  const clamped = Animated.diffClamp(
    Animated.add(source.scrollY, settle),
    0,
    d,
  );
  const value = clamped.interpolate({
    inputRange: [0, d],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });
  let last = source.getViewport().offset;
  let travel = hideOnScrollTravel(0, last, d);
  let restedAt = last;
  return {
    value,
    getSnapshot: () => travel >= d,
    subscribe: notify => {
      const stopViewport = source.subscribeViewport(viewport => {
        const wasAway = travel >= d;
        travel = hideOnScrollTravel(travel, viewport.offset - last, d);
        last = viewport.offset;
        if (travel >= d !== wasAway) {
          notify();
        }
      });
      const stopRest = subscribeChromeScrollRest(source, () => {
        const target = settledTravel(travel, d, last - restedAt);
        restedAt = last;
        if (target === travel) {
          return;
        }
        const wasAway = travel >= d;
        settleAt += target - travel;
        travel = target;
        Animated.timing(settle, {
          toValue: settleAt,
          duration: motion.duration,
          easing: motion.easing,
          useNativeDriver: USE_NATIVE_DRIVER,
          isInteraction: false,
        }).start();
        if (travel >= d !== wasAway) {
          notify();
        }
      });
      return () => {
        stopViewport();
        stopRest();
      };
    },
  };
}

const NO_STORE = {
  value: null,
  getSnapshot: () => false,
  subscribe: () => () => undefined,
};

/**
 * Hide on scroll for `source` over `distance` pt: `value` (0 shown → 1 away, on the native driver; null without a
 * source) follows the offset's diffClamp as the content moves, and when the scroll comes to rest part-way (a scroll
 * that is not a drag, such as a focus reveal, or a drag let go mid-travel) it settles to shown or away (settledTravel)
 * over `motion`. `isAway`: the same travel read in JavaScript, true only while wholly away (a viewport listener while
 * a source is given; it changes only when the view leaves or comes back).
 */
export function useHideOnScroll(
  source: ChromeScroll | null,
  distance: number,
  motion: HideOnScrollMotion,
): {value: Animated.AnimatedInterpolation<number> | null; isAway: boolean} {
  const {duration, easing} = motion;
  const store = React.useMemo(
    () =>
      source === null
        ? NO_STORE
        : hideOnScrollStore(source, distance, {duration, easing}),
    [source, distance, duration, easing],
  );
  const isAway = React.useSyncExternalStore(store.subscribe, store.getSnapshot);
  return {value: store.value, isAway};
}
