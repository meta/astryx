// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Screen helpers shared by every router entry. A native stack screen's content insets come from the platform, not from
 * padding the app computes:
 *
 * - iOS: the header is transparent (theme bridge), so the screen's scroll view must adjust its own content inset
 *   (`contentInsetAdjustmentBehavior="automatic"`) for the large title to collapse as it scrolls, the native search bar
 *   to sit under it, and the content to clear the tab bar and home indicator.
 * - Android: the header and the tab bar are laid out outside the screen, so only the sides (display cutouts in
 *   landscape) come from safe-area-context; the bottom edge is the tab bar's, already outside the screen.
 *
 * `useScreenScrollProps()` returns those props for any scroll view (ScrollView, FlatList, SectionList), plus pull to
 * refresh through React Native core's `RefreshControl` with a token-tinted indicator. `ScreenScroll` is a ScrollView
 * that applies them; `ScreenFill` fills a screen with the page colour. Each entry's `AstryxScreen` sets options through
 * its own router. Exploration code; nothing here is checked on a device.
 *
 * Chrome scroll: `ScreenScroll` (and `ScreenScrollTarget` in the React Navigation binding) feeds
 * the screen's chrome scroll source from the library (`useChromeScroll`), router-free: the content offset on the native
 * driver and the scroll direction, which an Astryx AppHeader and TabBar read (keyed by the route when a router draws them).
 *
 * Keyboard reveal: `ScreenScroll` (and `ScreenScrollTarget` in the React Navigation binding) installs the library's
 * RevealScroller (`useRevealScroller`), so a field whose suggestions panel opens with the software keyboard up scrolls
 * itself and the panel above the keyboard before the panel is placed. `useRevealTopInset()` is the part of the scroll
 * view's top the transparent iOS header covers (the safe-area top plus the compact navigation bar, an estimate: the
 * large title has collapsed once the page scrolls); 0 on Android, where the header sits outside the screen.
 *
 * A library-drawn docked bar above the tab bar (`AstryxDockedBarBand`, gap wave 3) covers the screen's bottom edge, so
 * while one is up the props clear it: on iOS a bottom `contentInset` and scroll-indicator inset on top of the automatic
 * adjustment (UIKit adds them), on Android bottom padding in `contentContainerStyle` (merge it with your own when you
 * pass one to a list). The system's iOS 26 tab accessory needs none: UIKit's automatic adjustment includes it.
 */
import React, {useMemo} from 'react';
import {
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import type {ScrollViewProps, StyleProp, ViewStyle} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useAstryx} from '../../index';
// The module, not the deprecated `./platform` entry's index (which warns where it is imported).
import {
  RevealScrollerProvider,
  useRevealScroller,
} from '../../platform/keyboardReveal';
import {useChromeScroll} from '../../index';
import {hex} from './color';
import {useDockedBarClearance} from './insets';

export interface ScreenRefresh {
  /** Whether a refresh is running (the indicator shows). */
  isRefreshing: boolean;
  /** Called when the person pulls to refresh. */
  onRefresh: () => void;
}

export type ScreenScrollProps = Pick<
  ScrollViewProps,
  | 'contentInsetAdjustmentBehavior'
  | 'automaticallyAdjustKeyboardInsets'
  | 'scrollToOverflowEnabled'
  | 'keyboardDismissMode'
  | 'refreshControl'
  | 'contentInset'
  | 'scrollIndicatorInsets'
> & {
  style?: StyleProp<ViewStyle>;
  /** Android: bottom padding that clears a library-drawn docked bar (only while one is up). */
  contentContainerStyle?: StyleProp<ViewStyle>;
};

/** Scroll-view props for a native stack screen: platform content insets, keyboard handling, optional pull to refresh. */
export function useScreenScrollProps(
  refresh?: ScreenRefresh,
): ScreenScrollProps {
  const a = useAstryx();
  const insets = useSafeAreaInsets();
  const clearance = useDockedBarClearance();
  const isRefreshing = refresh?.isRefreshing;
  const onRefresh = refresh?.onRefresh;
  const c = a.tokens.color;
  return useMemo<ScreenScrollProps>(() => {
    const refreshControl = onRefresh ? (
      <RefreshControl
        refreshing={isRefreshing === true}
        onRefresh={onRefresh}
        tintColor={hex(c.accent)}
        colors={[hex(c.accent)]}
        progressBackgroundColor={hex(c.backgroundSurface)}
      />
    ) : undefined;
    return {
      contentInsetAdjustmentBehavior: 'automatic',
      automaticallyAdjustKeyboardInsets: true,
      // M3: React Native's keyboard handling (automaticallyAdjustKeyboardInsets) re-applies the scroll offset on every
      // keyboard frame notification and clamps it to the raw contentInset, not the inset UIKit adds for the large title
      // and search bar; a system context menu posts one while it suppresses the keyboard, so a list at its top jumped
      // under the large title (offset -168 → 0, simulator: Messages). Without the clamp the offset is kept.
      ...(Platform.OS === 'ios' ? {scrollToOverflowEnabled: true} : null),
      keyboardDismissMode: 'on-drag',
      ...(Platform.OS === 'android'
        ? {style: {paddingLeft: insets.left, paddingRight: insets.right}}
        : null),
      ...(refreshControl ? {refreshControl} : null),
      ...(clearance > 0
        ? Platform.OS === 'ios'
          ? {
              contentInset: {bottom: clearance},
              scrollIndicatorInsets: {bottom: clearance},
            }
          : {contentContainerStyle: {paddingBottom: clearance}}
        : null),
    };
  }, [
    insets.left,
    insets.right,
    isRefreshing,
    onRefresh,
    c.accent,
    c.backgroundSurface,
    clearance,
  ]);
}

/** The compact iOS navigation bar's height under the status bar (an estimate for the reveal's visible top). */
const COMPACT_NAVIGATION_BAR = 56;

/** The part of a screen scroll view's top the transparent iOS header covers; 0 on Android. */
export function useRevealTopInset(): number {
  const insets = useSafeAreaInsets();
  return Platform.OS === 'ios' ? insets.top + COMPACT_NAVIGATION_BAR : 0;
}

export type ScreenScrollComponentProps = ScrollViewProps & {
  /** Pull to refresh: the indicator in the accent, its Android disc on the surface fill. */
  refresh?: ScreenRefresh;
  /**
   * The route key whose chrome scroll source this scroll view feeds (a router's header and tab bar drawn outside the
   * screen read it by the same key). Default: the nearest ChromeScrollProvider's source, else the scroll view's own.
   */
  chromeScrollKey?: string;
  ref?: React.Ref<ScrollView>;
};

/** One ref callback that sets every ref given (a scroll view's own ref and the chrome scroll source's). */
export function useComposedRef<T>(
  ...refs: (React.Ref<T> | undefined)[]
): React.RefCallback<T> {
  const latest = React.useRef(refs);
  latest.current = refs;
  return React.useCallback((node: T | null) => {
    for (const ref of latest.current) {
      if (typeof ref === 'function') ref(node);
      else if (ref !== null && ref !== undefined)
        (ref as React.RefObject<T | null>).current = node;
    }
  }, []);
}

/**
 * A ScrollView with a native stack screen's insets (large-title collapse, search bar, tab bar) and optional refresh. It
 * feeds the screen's chrome scroll source (the library's `useChromeScroll`: offset on the native driver, direction) so
 * an Astryx header collapses and a tab bar minimizes with it, whatever router draws them.
 */
export function ScreenScroll({
  refresh,
  style,
  contentContainerStyle,
  onScroll,
  chromeScrollKey,
  ref,
  nativeID,
  onLayout,
  onContentSizeChange,
  ...props
}: ScreenScrollComponentProps): React.JSX.Element {
  const screen = useScreenScrollProps(refresh);
  const chrome = useChromeScroll(
    chromeScrollKey !== undefined ? {key: chromeScrollKey} : {},
  );
  const ownRef = useComposedRef<ScrollView>(
    ref,
    chrome.scrollViewRef as React.RefCallback<ScrollView>,
  );
  const reveal = useRevealScroller({
    topInset: useRevealTopInset(),
    onScroll,
    ownRef: ownRef as React.Ref<never>,
  });
  return (
    <RevealScrollerProvider value={reveal.scroller}>
      <ScrollView
        {...screen}
        {...props}
        nativeID={nativeID ?? chrome.nativeID}
        // The source's size reports (the direction's bottom bound), with the caller's own.
        onLayout={event => {
          chrome.boundsProps.onLayout(event);
          onLayout?.(event);
        }}
        onContentSizeChange={(width, height) => {
          chrome.boundsProps.onContentSizeChange(width, height);
          onContentSizeChange?.(width, height);
        }}
        {...reveal.scrollProps}
        style={[screen.style, style]}
        {...(screen.contentContainerStyle !== undefined ||
        contentContainerStyle !== undefined
          ? {
              contentContainerStyle: [
                contentContainerStyle,
                screen.contentContainerStyle,
              ],
            }
          : null)}
      />
    </RevealScrollerProvider>
  );
}

/**
 * Fills a screen with the page colour (the body fill). Draws no header. The view keeps its children inside it
 * (`collapsable` defaults to false, so it forms a stacking context in the native hierarchy): a large title collapses
 * with the scroll view under it only then. Measured on the iOS 27 simulator (Release, header fix): a Showcase tab page
 * whose root view did not keep its children inside it kept its large title expanded while the page scrolled under it,
 * and the tab bar never minimized; the same page with `collapsable={false}` collapsed both. Another router asks the same
 * of a wrapper around the scroll view. Pass `collapsable` only to opt out.
 */
export function ScreenFill({
  children,
  testID,
  collapsable = false,
}: {
  children?: React.ReactNode;
  testID?: string;
  collapsable?: boolean;
}): React.JSX.Element {
  const a = useAstryx();
  return (
    <View
      testID={testID}
      collapsable={collapsable}
      style={[
        styles.fill,
        {backgroundColor: hex(a.tokens.color.backgroundBody)},
      ]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({fill: {flex: 1}});
