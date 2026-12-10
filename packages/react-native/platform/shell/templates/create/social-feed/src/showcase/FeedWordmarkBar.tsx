// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The top bar of a feed's home (Photo feed, Social feed), the way a social app's home bar works: a leading
 * wordmark-style title in a display face with the action buttons trailing, drawn by the screen itself (the route hides
 * the native header, `headerShown: false`), and scrolling away as the feed scrolls down and coming back as it scrolls
 * up. A large or centred inline native title stayed fixed while the feed scrolled under it (header fix, simulator).
 *
 * The bar's offset is a clamped diff of the scroll offset (`Animated.diffClamp`, native driver): it follows the finger
 * and never animates on its own, so Reduce Motion needs no other path. A body fill under the status bar keeps the
 * clock legible over the feed. With a screen reader on, the bar stays put: a bar scrolled away is still in the
 * accessibility tree, so VoiceOver would focus (and activate) buttons nobody can see. Exploration code, not a support claim.
 */
import React, {useCallback, useMemo, useState} from 'react';
import {Animated, View} from 'react-native';
import type {
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
} from 'react-native';
import {Heading, useAstryx} from '@astryxdesign/react-native';
import {useScreenReaderEnabled} from '@astryxdesign/react-native';
import {useScreenInsets} from '../nav';
import {createStyles} from '@astryxdesign/react-native/styles';

/** The bar's height before its first layout (a 44-point bar at default text size). */
export const INITIAL_BAR_DP = 44;

/**
 * The bar's offset for a scroll offset: 0 (shown) to -height (hidden), following the scroll's direction — every point
 * scrolled down moves it up, every point back up brings it back, clamped to its height. Offsets above `-top` (the
 * automatic inset under the status bar, pull to refresh) count as the top.
 */
export function useHideOnScrollBar(
  top: number,
  height: number,
): {
  scrollY: Animated.Value;
  translateY: Animated.AnimatedInterpolation<number>;
} {
  const scrollY = React.useRef(new Animated.Value(-top)).current;
  const translateY = useMemo(() => {
    const span = Math.max(height, 1);
    const fromTop = scrollY.interpolate({
      inputRange: [-top, -top + 1],
      outputRange: [0, 1],
      extrapolateLeft: 'clamp',
      extrapolateRight: 'extend',
    });
    return Animated.diffClamp(fromTop, 0, span).interpolate({
      inputRange: [0, span],
      outputRange: [0, -span],
    });
  }, [scrollY, top, height]);
  return {scrollY, translateY};
}

export interface FeedBar {
  /** The feed's top padding: the bar's height (the list's automatic inset already clears the status bar). */
  barHeight: number;
  /** The list's `onScroll` (an `Animated.FlatList`; native driver). */
  onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
  /**
   * Whether the bar sits in normal flow above the list (a screen reader is running): rendered before the list, so its
   * heading and actions are read first, and pinned. Otherwise it floats over the list (rendered after it, absolute).
   */
  inFlow: boolean;
  /** What `FeedWordmarkBar` takes. */
  bar: {
    top: number;
    translateY: Animated.AnimatedInterpolation<number> | Animated.Value;
    onLayout: (event: LayoutChangeEvent) => void;
    inFlow: boolean;
  };
}

/** The scroll wiring of a feed under a `FeedWordmarkBar`. */
export function useFeedBar(): FeedBar {
  const a = useAstryx();
  // The screen's insets, not the window's: the list pads from the screen's top (useScreenContentStyle), so the bar starts
  // there too. Inside a sheet (Android presents full-screen routes as the drawn sheet) that top is 0; at full screen it
  // is the status bar (iOS: the window's, unchanged). With the window's, the bar sat a status bar lower than the list's
  // padding, covered its first row and left a band above itself.
  const insets = useScreenInsets();
  const [barHeight, setBarHeight] = useState(a.scaled(INITIAL_BAR_DP));
  const onLayout = useCallback(
    (event: LayoutChangeEvent) => setBarHeight(event.nativeEvent.layout.height),
    [],
  );
  const {scrollY, translateY: following} = useHideOnScrollBar(
    insets.top,
    barHeight,
  );
  // A screen reader keeps the bar in place (header review): hidden, it stayed focusable off-screen.
  const isScreenReader = useScreenReaderEnabled();
  const pinned = React.useRef(new Animated.Value(0)).current;
  const translateY = isScreenReader ? pinned : following;
  const onScroll = useMemo(
    () =>
      Animated.event([{nativeEvent: {contentOffset: {y: scrollY}}}], {
        useNativeDriver: true,
      }),
    [scrollY],
  );
  // In flow (screen reader) the list starts under the bar, so it needs no top padding for it.
  return useMemo(
    () => ({
      barHeight: isScreenReader ? 0 : barHeight,
      onScroll,
      inFlow: isScreenReader,
      bar: {top: insets.top, translateY, onLayout, inFlow: isScreenReader},
    }),
    [barHeight, onScroll, insets.top, translateY, onLayout, isScreenReader],
  );
}

const useStyles = createStyles(a => {
  const {space, color} = a.tokens;
  return {
    // The trailing glass bar buttons sit 16 pt from the edge, as the title does (iOS 26 bar buttons; mirrors under RTL).
    bar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: space.s2,
      paddingHorizontal: space.s4,
      paddingVertical: space.s1,
      backgroundColor: color.backgroundBody,
    },
    title: {flexShrink: 1},
    floating: {position: 'absolute', left: 0, right: 0},
    statusFill: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      backgroundColor: color.backgroundBody,
    },
  };
});

/**
 * The bar itself: the wordmark leading, `trailing` (the action buttons) trailing. Place it with `FeedWithBar`, which
 * puts it before the list in normal flow while a screen reader runs (read first) and over the list otherwise.
 */
export function FeedWordmarkBar({
  title,
  trailing,
  bar,
  testID,
}: {
  title: string;
  trailing?: React.ReactNode;
  bar: FeedBar['bar'];
  testID?: string;
}): React.JSX.Element {
  const s = useStyles();
  const onLayout = useCallback(
    (event: LayoutChangeEvent) => bar.onLayout(event),
    [bar],
  );
  const wordmark = (
    <View style={s.title}>
      <Heading level={1} type="display-3" maxLines={1}>
        {title}
      </Heading>
    </View>
  );
  if (bar.inFlow) {
    return (
      <View
        testID={testID}
        onLayout={onLayout}
        style={[s.bar, {paddingTop: bar.top + s.bar.paddingVertical}]}>
        {wordmark}
        {trailing}
      </View>
    );
  }
  return (
    <>
      <Animated.View
        testID={testID}
        onLayout={onLayout}
        style={[
          s.bar,
          s.floating,
          {top: bar.top, transform: [{translateY: bar.translateY}]},
        ]}>
        {wordmark}
        {trailing}
      </Animated.View>
      <View pointerEvents="none" style={[s.statusFill, {height: bar.top}]} />
    </>
  );
}

/**
 * A feed under its wordmark bar, in reading order: with a screen reader the bar comes first in the tree (in normal
 * flow, pinned), so VoiceOver and TalkBack read the heading and the actions before the posts; otherwise the list comes
 * first (the page's first scroll view, which the native tab bar observes) and the bar floats over it.
 */
export function FeedWithBar({
  bar,
  header,
  children,
}: {
  bar: FeedBar;
  header: React.ReactElement;
  children: React.ReactElement;
}): React.JSX.Element {
  return (
    <>
      {bar.inFlow ? header : null}
      {children}
      {bar.inFlow ? null : header}
    </>
  );
}
