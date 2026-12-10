// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Insets bridge shared by every router entry: react-native-safe-area-context → the library's app-fed insets
 * (DECISIONS B3), plus the native tab bar's height as the library's `chrome` inset, so root-layer surfaces (the toast
 * region) clear the tab bar while modal surfaces (sheets, dialogs) keep covering it.
 *
 * Native tab bars report no height to JavaScript (React Navigation's `BottomTabBarHeightContext` says 0; another router's
 * native tabs document "cannot measure the tab bar height"), so a reporter inside each tab measures it: an invisible,
 * untouchable safe-area listener filling the tab's content reports that view's own safe area and frame. On iOS the tab
 * bar sits over the content, so the content's bottom safe area includes it; on Android a bar below the content would be
 * the gap between the content's bottom and the window's, but react-native-screens' native bar draws over content that
 * runs to the window's bottom (measured on the emulator, M4), so there the Material 3 bar height stands in. The listener sits inside a core View with `pointerEvents="none"`
 * rather than relying on the third-party listener view to honour the prop (Android's does not). Either way the chrome
 * is what lies beyond the window's own bottom safe area. Not verified on a device.
 *
 * A docked bar drawn by the library above the tab bar (`AstryxDockedBarBand`, gap wave 3) reports its clearance here
 * too: it joins the `chrome` inset (toasts clear it) and `useDockedBarClearance()` (ScreenScroll pads for it). The
 * system's iOS 26 tab accessory reports nothing: UIKit puts it in the tab content's bottom safe area itself, so the tab
 * listener's measurement already includes it.
 */
import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react';
import {Platform, StyleSheet, View} from 'react-native';
import {
  SafeAreaListener,
  useSafeAreaFrame,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import type {EdgeInsets, Rect} from 'react-native-safe-area-context';
import type {Insets4} from '../../index';

interface ChromeState {
  /** The tab bar beyond the window's bottom safe area. */
  bottom: number;
  report: (bottom: number) => void;
  /** A library-drawn docked bar's clearance above the tab bar (its height and gap), 0 when there is none. */
  accessory: number;
  reportAccessory: (clearance: number) => void;
}

const ChromeContext = createContext<ChromeState | null>(null);
ChromeContext.displayName = 'AstryxNavigationChromeContext';

/** Holds the tab bar chrome measured inside the navigator for the root, which feeds the library's InsetsProvider. */
export function AstryxInsetsProvider({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  const [bottom, setBottom] = useState(0);
  const [accessory, setAccessory] = useState(0);
  const report = useCallback(
    (next: number) => setBottom(current => (current === next ? current : next)),
    [],
  );
  const reportAccessory = useCallback(
    (next: number) =>
      setAccessory(current => (current === next ? current : next)),
    [],
  );
  const value = useMemo(
    () => ({bottom, report, accessory, reportAccessory}),
    [bottom, report, accessory, reportAccessory],
  );
  return (
    <ChromeContext.Provider value={value}>{children}</ChromeContext.Provider>
  );
}

export interface AstryxInsets {
  /** The window's safe-area insets (InsetsProvider `insets`). */
  insets: Insets4;
  /** The tab bar beyond the bottom safe area, plus a library-drawn docked bar above it (InsetsProvider `chrome`). */
  chrome: Partial<Insets4>;
}

/** Window insets and tab bar chrome for the library's InsetsProvider. Call under SafeAreaProvider and AstryxInsetsProvider. */
export function useAstryxInsets(): AstryxInsets {
  const safe = useSafeAreaInsets();
  const chrome = useContext(ChromeContext);
  const chromeBottom = (chrome?.bottom ?? 0) + (chrome?.accessory ?? 0);
  return useMemo(
    () => ({
      insets: {
        top: safe.top,
        right: safe.right,
        bottom: safe.bottom,
        left: safe.left,
      },
      chrome: {bottom: chromeBottom},
    }),
    [safe.top, safe.right, safe.bottom, safe.left, chromeBottom],
  );
}

/** The tab bar alone beyond the window's bottom safe area (what a docked bar sits on), 0 outside the provider. */
export function useTabBarChrome(): number {
  return useContext(ChromeContext)?.bottom ?? 0;
}

/** A library-drawn docked bar's clearance (its height and gap above the tab bar): what scroll content pads for. */
export function useDockedBarClearance(): number {
  return useContext(ChromeContext)?.accessory ?? 0;
}

/** The docked bar's report: its clearance, or 0 when it goes away. Undefined outside `AstryxInsetsProvider`. */
export function useReportDockedBarClearance():
  ((clearance: number) => void) | undefined {
  return useContext(ChromeContext)?.reportAccessory;
}

/** Material 3's navigation bar container height (dp): Android's native tab bar, measured 80.4 dp on the emulator. */
export const ANDROID_NAVIGATION_BAR_HEIGHT = 80;

/**
 * The bottom chrome a tab screen implies: the navigator's bar height when it reports one (it includes the bottom safe
 * area), else what the screen's own safe area and frame say lies beyond the window's bottom safe area. M4: on Android
 * the native tab bar (react-native-screens' bottom navigation) draws over the tab's content, which runs to the window's
 * bottom with no inset for it, so nothing there measures the bar: a tab screen that reaches the window's bottom on
 * Android implies Material 3's navigation bar (`ANDROID_NAVIGATION_BAR_HEIGHT`). (The listing sheet's peek sat under it.)
 */
export function tabBarChrome(input: {
  navigatorHeight: number | undefined;
  screenInsets: EdgeInsets;
  screenFrame: Rect;
  windowFrame: Rect;
  windowInsets: EdgeInsets;
  isAndroid?: boolean;
}): number {
  const {
    navigatorHeight,
    screenInsets,
    screenFrame,
    windowFrame,
    windowInsets,
    isAndroid = false,
  } = input;
  if (navigatorHeight !== undefined && navigatorHeight > 0)
    return Math.max(0, navigatorHeight - windowInsets.bottom);
  const below = Math.max(
    0,
    windowFrame.y + windowFrame.height - (screenFrame.y + screenFrame.height),
  );
  const measured = Math.max(
    0,
    below + screenInsets.bottom - windowInsets.bottom,
  );
  if (isAndroid && measured === 0 && below === 0)
    return ANDROID_NAVIGATION_BAR_HEIGHT;
  return measured;
}

/**
 * Measures the tab bar from inside a tab and reports it to `AstryxInsetsProvider`. Draws nothing visible.
 * `navigatorHeight` is the navigator's own report when it has one (React Navigation's custom tab bar).
 */
export function TabBarChromeListener({
  navigatorHeight,
}: {
  navigatorHeight?: number | undefined;
}): React.JSX.Element | null {
  const chrome = useContext(ChromeContext);
  const windowInsets = useSafeAreaInsets();
  const windowFrame = useSafeAreaFrame();
  const report = chrome?.report;
  React.useEffect(() => {
    if (report && navigatorHeight !== undefined && navigatorHeight > 0)
      report(
        tabBarChrome({
          navigatorHeight,
          screenInsets: windowInsets,
          screenFrame: windowFrame,
          windowFrame,
          windowInsets,
          isAndroid: Platform.OS === 'android',
        }),
      );
  }, [report, navigatorHeight, windowInsets, windowFrame]);
  const onChange = useCallback(
    ({insets, frame}: {insets: EdgeInsets; frame: Rect}) =>
      report?.(
        tabBarChrome({
          navigatorHeight,
          screenInsets: insets,
          screenFrame: frame,
          windowFrame,
          windowInsets,
          isAndroid: Platform.OS === 'android',
        }),
      ),
    [report, navigatorHeight, windowFrame, windowInsets],
  );
  if (!report) return null;
  // The listener is a third-party native view (RNCSafeAreaProvider). On Android its view manager does not take
  // `pointerEvents`, so the full-screen listener stayed a touch target over the whole tab screen: React Native's touch
  // hit test picked it for every content tap (no JS press fired) and it consumed the native touch too (the native
  // toolbar's search item). A core View, which does honour `pointerEvents="none"`, holds it instead, so neither the
  // wrapper nor anything inside it can take a touch on either platform. `collapsable={false}` keeps Fabric from
  // flattening the wrapper away (M1).
  return (
    <View
      testID="astryx-tab-chrome"
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
      collapsable={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      <SafeAreaListener
        testID="astryx-tab-chrome-listener"
        style={StyleSheet.absoluteFill}
        onChange={onChange}
      />
    </View>
  );
}
