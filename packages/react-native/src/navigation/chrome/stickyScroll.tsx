// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * Where a stack screen's sticky section headers pin. React Native's sticky header pins when the raw content offset
 * reaches the header's layout y (offset only by a `contentInset.top` prop), so its pin line is the scroll view's frame
 * top. A stack screen's content scrolls under the bars (iOS `contentInsetAdjustmentBehavior="automatic"`) and under drawn
 * top chrome (the header search row, a drawn header: the content's top padding), so that line is hidden. The screen's
 * sticky header (ScreenStickyHeader) reads a virtual scroll value instead, whose pin line is the bottom of what covers the
 * content:
 *
 *   value = (travel − clamp(travel, 0, largeTravel)) + rowPin + band
 *
 * - travel: the content's travel from rest (the content offset plus the resting adjusted inset on iOS; the offset on
 *   Android), on the native driver, from the screen's keyed chrome scroll source;
 * - the first term: the native bar's edge follows the content over a large title's collapse (`largeTravel`), so a pinned
 *   header follows it there, and stays at the bar once it has collapsed;
 * - rowPin: the band the header search row covers below the bar's edge (HeaderSearchField publishes it from the travel
 *   that moves the row: its height, less what has risen under the bar while hiding);
 * - band: other drawn top chrome beyond the host's base (a drawn header), constant.
 * At rest the value is the content's top padding, so a header at the content's top pins where the content starts.
 */
import React from 'react';
import {Animated, useWindowDimensions} from 'react-native';
import {useChromeScroll} from '../../platform/chromeScroll';
import {subscribeChromeScrollRest} from '../../platform/internal/chromeScrollRest';
import {isCoverRowViewAvailable} from '../../../platform/src/coverRow/CoverRowView';
import {isIOS} from '../../platform/constants';
import {useScreenBaseInsets} from '../core/insets';
import {useScrollTargetFed} from './scrollTarget';
import {StickyCoverContext, createStickyCover} from './stickyCover';
import type {StickyCover} from './stickyCover';

export type StickyScroll =
  Animated.AnimatedInterpolation<number> | Animated.AnimatedAddition;

/** The screen's virtual sticky scroll value without the constant band (null: not a fed stack screen; React Native's own pin line). */
export const StickyScrollContext = React.createContext<StickyScroll | null>(
  null,
);
StickyScrollContext.displayName = 'AstryxStickyScrollContext';

/** The virtual sticky scroll value for a travel (pure: what the Animated graph computes; tested without a renderer). */
export function stickyScrollValue(
  travel: number,
  largeTravel: number,
  rowPin: number,
  band: number,
): number {
  const collapse = Math.min(Math.max(travel, 0), largeTravel);
  return travel - collapse + rowPin + band;
}

/** The first term on the native driver: travel less the large title's collapse (slope 1 outside [0, largeTravel], 0 inside). */
export function stickyBaseNode(
  travel: Animated.Value | Animated.AnimatedAddition,
  largeTravel: number,
): Animated.AnimatedInterpolation<number> {
  // Both node kinds interpolate the same way; TypeScript cannot call a union of their generic signatures.
  const node = travel as Animated.Value;
  return largeTravel > 0
    ? node.interpolate({
        inputRange: [-1, 0, largeTravel, largeTravel + 1],
        outputRange: [-1, 0, 0, 1],
        extrapolate: 'extend',
      })
    : node.interpolate({
        inputRange: [-1, 0, 1],
        outputRange: [-1, 0, 1],
        extrapolate: 'extend',
      });
}

/** The resting-inset state useRestTop keeps: `stale` is the inset seen when the title mode changed. */
export type RestTop = {
  top: number;
  width: number;
  large: boolean;
  stale: number | null;
};

/**
 * The next resting inset (pure): the largest the host reported since the width or the title mode last changed (an
 * expanded large title reports more than a collapsed one), except that after a title-mode change the first report that
 * differs from the inset seen at the change is taken as it is, smaller or not. The mode change reaches JavaScript before
 * the host's new report: the inset seen then is the old mode's (a composed header turning the default large title into a
 * small one kept the large bar's inset, and the drawn search row floated one large bar below the small one). A width
 * change keeps reset-then-max: its own report comes after it, and a later smaller report is a collapse, not a rest.
 */
export function nextRestTop(
  rest: RestTop | null,
  baseTop: number,
  width: number,
  hasLargeTitle: boolean,
): RestTop {
  if (rest === null) {
    return {top: baseTop, width, large: hasLargeTitle, stale: null};
  }
  if (rest.large !== hasLargeTitle) {
    return {top: baseTop, width, large: hasLargeTitle, stale: baseTop};
  }
  if (rest.width !== width) {
    return {top: baseTop, width, large: hasLargeTitle, stale: null};
  }
  if (rest.stale !== null) {
    return baseTop === rest.stale ? rest : {...rest, top: baseTop, stale: null};
  }
  return baseTop > rest.top ? {...rest, top: baseTop} : rest;
}

/** The bar's inset at rest for a screen (nextRestTop). The same rule HeaderSearchField places its row by. */
export function useRestTop(
  baseTop: number,
  width: number,
  hasLargeTitle: boolean,
): number {
  const rest = React.useRef<RestTop | null>(null);
  rest.current = nextRestTop(rest.current, baseTop, width, hasLargeTitle);
  return rest.current.top;
}

/**
 * The travel from rest on the native driver for a route's keyed chrome scroll source, once the source has delivered an
 * offset (before that the value is 0, which would read as a travel of the whole inset), or null while nothing feeds it.
 */
export function useScreenTravel(
  routeKey: string,
  hasLargeTitle: boolean,
): Animated.AnimatedAddition | null {
  const ios = isIOS();
  const base = useScreenBaseInsets();
  const {width} = useWindowDimensions();
  const fed = useScrollTargetFed(routeKey);
  const scroll = useChromeScroll({key: routeKey});
  const restTop = useRestTop(base.top, width, hasLargeTitle);
  const [restOffset] = React.useState(() => new Animated.Value(0));
  const [armed, setArmed] = React.useState(false);
  const scrollY = scroll.scrollY;
  React.useEffect(() => {
    if (!fed) {
      setArmed(false);
      return undefined;
    }
    const listener = scrollY.addListener(({value}) => {
      if (value !== 0) {
        setArmed(true);
        scrollY.removeListener(listener);
      }
    });
    return () => scrollY.removeListener(listener);
  }, [scrollY, fed]);
  const restValue = armed && fed && ios ? restTop : 0;
  React.useEffect(() => {
    restOffset.setValue(restValue);
  }, [restOffset, restValue]);
  return React.useMemo(
    () => (fed ? Animated.add(scrollY, restOffset) : null),
    [fed, scrollY, restOffset],
  );
}

/**
 * Keeps the cover's rest state (stickyCover.tsx): at rest after the screen's keyed chrome scroll source rests, not at
 * rest from its first move after that (a drag, momentum, a programmatic or an accessibility scroll: anything that moves
 * the offset), and never while the screen is not focused. Syncs with the source's rest notices and its value, and only
 * where the state is read: a binary with the native row (Android) while a header is pinned. Elsewhere the screen keeps
 * no listener on the scroll value, so no value update crosses to JavaScript on a scroll frame.
 */
function useCoverRest(
  cover: StickyCover,
  routeKey: string,
  focused: boolean,
): void {
  const source = useChromeScroll({key: routeKey});
  const pinned = React.useSyncExternalStore(
    cover.subscribe,
    () => cover.pinned() !== null,
    () => cover.pinned() !== null,
  );
  const watched = focused && pinned && isCoverRowViewAvailable();
  React.useEffect(() => cover.setFocused(focused), [cover, focused]);
  React.useEffect(() => {
    if (!watched) {
      cover.setAtRest(false);
      return undefined;
    }
    const offRest = subscribeChromeScrollRest(source, () =>
      cover.setAtRest(true),
    );
    const moved = source.scrollY.addListener(() => cover.setAtRest(false));
    return () => {
      offRest();
      source.scrollY.removeListener(moved);
      cover.setAtRest(false);
    };
  }, [cover, source, watched]);
}

/**
 * Provides a stack screen's sticky scroll value (no header search row: the bar's edge alone). The header search field,
 * inside it, provides its own (the bar's edge plus its row). `largeTravel`: how far the native bar collapses with a large
 * title (0 without one, or without a native bar).
 */
export function ScreenStickyProvider({
  routeKey,
  largeTravel,
  focused = true,
  children,
}: {
  routeKey: string;
  largeTravel: number;
  /** Whether the screen is the focused one: an unfocused screen covers nothing inside its rows. */
  focused?: boolean;
  children: React.ReactNode;
}): React.JSX.Element {
  const travel = useScreenTravel(routeKey, largeTravel > 0);
  const value = React.useMemo(
    () => (travel ? stickyBaseNode(travel, largeTravel) : null),
    [travel, largeTravel],
  );
  const [cover] = React.useState(createStickyCover);
  useCoverRest(cover, routeKey, focused);
  return (
    <StickyScrollContext.Provider value={value}>
      <StickyCoverContext.Provider value={cover}>
        {children}
      </StickyCoverContext.Provider>
    </StickyScrollContext.Provider>
  );
}
