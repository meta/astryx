// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `@astryxdesign/react-native/navigation-legacy`: deprecated aliases. The package no longer depends on React Navigation
 * (build 59): this entry's React Navigation binding is gone, and each name it exported is now the Astryx router's
 * equivalent (`@astryxdesign/react-native/navigation`) or a thin shim with no React Navigation import. An app that still
 * runs React Navigation keeps its own binding.
 * Every name is removed in 0.2.0. See README.md for each name's replacement.
 * @packageDocumentation
 * @deprecated Use the Astryx router (`@astryxdesign/react-native/navigation`). Removed in 0.2.0.
 */
import React from 'react';
import {Platform, ScrollView} from 'react-native';
import type {ScrollViewProps} from 'react-native';
import type {Astryx, IconName} from '../index';
import {isIOS} from '../platform/constants';
import {useAstryx} from '../theme/useAstryx';
import {
  chatScreenOptions,
  DEFAULT_LARGE_TITLE_TYPE as ROUTER_DEFAULT_LARGE_TITLE_TYPE,
  largeTitleFont as routerLargeTitleFont,
  navigationTheme,
  NO_SCROLL_EDGE_EFFECTS as ROUTER_NO_SCROLL_EDGE_EFFECTS,
  SCROLL_EDGE_EFFECTS as ROUTER_SCROLL_EDGE_EFFECTS,
  searchBarOptions,
  SHEET_DETENTS as ROUTER_SHEET_DETENTS,
  sheetOptions,
  stackOptions,
  TAB_BAR_MINIMIZE_BEHAVIOR as ROUTER_TAB_BAR_MINIMIZE_BEHAVIOR,
  tabOptions,
  titleMenuOptions,
  useNavigationOptions,
} from '../navigation/chrome/options';
import type {
  NavigationOptionsSet,
  NavigationTheme,
  SearchBarOverrides,
  StackOptionsOverrides,
  TitleMenu,
} from '../navigation/chrome/options';
import {
  ScreenScroll as RouterScreenScroll,
  ScreenView,
  useScreenScrollProps as routerUseScreenScrollProps,
} from '../navigation/chrome/screen';
import type {
  ScreenRefresh as RouterScreenRefresh,
  ScreenScrollComponentProps as RouterScreenScrollComponentProps,
  ScreenScrollProps as RouterScreenScrollProps,
  ScreenViewProps,
} from '../navigation/chrome/screen';
import {useDockedBar} from '../navigation/chrome/dockedBar';
import type {
  DockedBarOptions,
  DockedBarPlacement,
} from '../navigation/chrome/dockedBar';
// The core's modules, not its deprecated index (importing this entry says only this entry's notice).
import {
  chromeAppearance as coreChromeAppearance,
  hex as coreHex,
  parseColor as coreParseColor,
  relativeLuminance as coreRelativeLuminance,
  statusBarStyleOn as coreStatusBarStyleOn,
} from './core/color';
import {navigationFonts, themeIconSource} from './core/options';
import type {
  AstryxLargeTitleType as CoreLargeTitleType,
  AstryxThemeFonts,
} from './core/options';
import {createHrefOpener, hrefTarget as coreHrefTarget} from './core/linking';
import type {
  AstryxHrefTarget as CoreHrefTarget,
  AstryxLinking as CoreLinking,
} from './core/linking';
import {
  AstryxInsetsProvider as CoreInsetsProvider,
  tabBarChrome as coreTabBarChrome,
  useAstryxInsets as coreUseAstryxInsets,
  useDockedBarClearance as coreUseDockedBarClearance,
} from './core/insets';
import type {AstryxInsets as CoreInsets} from './core/insets';
import {AstryxDockedBarBand as CoreDockedBarBand} from './core/dockedBar';
import type {AstryxDockedBarBandProps as CoreDockedBarBandProps} from './core/dockedBar';

// ── Option helpers: the router's ───────────────────────────────────────────────────────────────────────────────────

/** @deprecated Use `stackOptions` from `@astryxdesign/react-native/navigation`. Removed in 0.2.0. */
export const astryxStackOptions = stackOptions;
/** @deprecated Use `chatScreenOptions` from `@astryxdesign/react-native/navigation`. Removed in 0.2.0. */
export const astryxChatScreenOptions = chatScreenOptions;
/** @deprecated Use `sheetOptions` from `@astryxdesign/react-native/navigation`. Removed in 0.2.0. */
export const astryxSheetOptions = sheetOptions;
/** @deprecated Use `searchBarOptions` from `@astryxdesign/react-native/navigation`. Removed in 0.2.0. */
export const astryxSearchBarOptions = searchBarOptions;
/** @deprecated Use `tabOptions` from `@astryxdesign/react-native/navigation`. Removed in 0.2.0. */
export const astryxTabOptions = tabOptions;
/** @deprecated Use `titleMenuOptions` from `@astryxdesign/react-native/navigation`. Removed in 0.2.0. */
export const astryxTitleMenuOptions = titleMenuOptions;
/**
 * The theme, stack, tab and sheet options for the current Astryx value, memoized on it. The theme is a whole React
 * Navigation theme (`astryxNavigationTheme`: colors and fonts; React Navigation 7+ reads `theme.fonts`), as this entry's
 * hook gave before build 59; the router's `useNavigationOptions().theme` carries colors only.
 * @deprecated Use `useNavigationOptions` from `@astryxdesign/react-native/navigation`. Removed in 0.2.0.
 */
export function useAstryxNavigationOptions(): NavigationOptionsSet & {
  theme: ReturnType<typeof astryxNavigationTheme>;
} {
  const set = useNavigationOptions();
  const a = useAstryx();
  return React.useMemo(
    () => ({...set, theme: astryxNavigationTheme(a)}),
    [set, a],
  );
}
/** @deprecated Use `DEFAULT_LARGE_TITLE_TYPE` from `@astryxdesign/react-native/navigation`. Removed in 0.2.0. */
export const DEFAULT_LARGE_TITLE_TYPE = ROUTER_DEFAULT_LARGE_TITLE_TYPE;
/** @deprecated Use `largeTitleFont` from `@astryxdesign/react-native/navigation`. Removed in 0.2.0. */
export const largeTitleFont = routerLargeTitleFont;
/** @deprecated Use `NO_SCROLL_EDGE_EFFECTS` from `@astryxdesign/react-native/navigation`. Removed in 0.2.0. */
export const NO_SCROLL_EDGE_EFFECTS = ROUTER_NO_SCROLL_EDGE_EFFECTS;
/** @deprecated Use `SCROLL_EDGE_EFFECTS` from `@astryxdesign/react-native/navigation`. Removed in 0.2.0. */
export const SCROLL_EDGE_EFFECTS = ROUTER_SCROLL_EDGE_EFFECTS;
/** @deprecated Use `SHEET_DETENTS` from `@astryxdesign/react-native/navigation`. Removed in 0.2.0. */
export const SHEET_DETENTS = ROUTER_SHEET_DETENTS;
/** @deprecated Use `TAB_BAR_MINIMIZE_BEHAVIOR` from `@astryxdesign/react-native/navigation`. Removed in 0.2.0. */
export const TAB_BAR_MINIMIZE_BEHAVIOR = ROUTER_TAB_BAR_MINIMIZE_BEHAVIOR;

/** The four font slots a navigation theme carries, as React Navigation's default theme names them. */
const SYSTEM_FONTS: AstryxThemeFonts = {
  regular: {fontFamily: 'System', fontWeight: '400'},
  medium: {fontFamily: 'System', fontWeight: '500'},
  bold: {fontFamily: 'System', fontWeight: '600'},
  heavy: {fontFamily: 'System', fontWeight: '700'},
};

/**
 * A navigation theme from the Astryx value: the router's colours and `dark` flag plus the four font slots from the body
 * family (a plain object in React Navigation's theme shape; no React Navigation import).
 * @deprecated Use `useNavigationOptions().theme` from `@astryxdesign/react-native/navigation`. Removed in 0.2.0.
 */
export function astryxNavigationTheme(
  a: Astryx,
  mode?: 'light' | 'dark',
): NavigationTheme & {fonts: AstryxThemeFonts} {
  return {...navigationTheme(a, mode), fonts: navigationFonts(a, SYSTEM_FONTS)};
}

/**
 * An app-registered image icon, tinted by the bar; undefined for a name with no image.
 * @deprecated Use the router's icons (`{glyph}` / `{image}`, e.g. `tabIcon`). Removed in 0.2.0.
 */
export function astryxImageIcon(
  a: Astryx,
  name: IconName,
):
  | {
      type: 'image';
      source: NonNullable<ReturnType<typeof themeIconSource>>;
      tinted: true;
    }
  | undefined {
  const source = themeIconSource(a, name);
  return source ? {type: 'image', source, tinted: true} : undefined;
}

/** @deprecated Use `tabIcon` from `@astryxdesign/react-native/navigation`. Removed in 0.2.0. */
export const astryxTabIcon = astryxImageIcon;

// ── Colour helpers ─────────────────────────────────────────────────────────────────────────────────────────────────

/** @deprecated The router's options read colours from tokens. Removed in 0.2.0. */
export const chromeAppearance = coreChromeAppearance;
/** @deprecated Removed in 0.2.0. */
export const hex = coreHex;
/** @deprecated Removed in 0.2.0. */
export const parseColor = coreParseColor;
/** @deprecated Removed in 0.2.0. */
export const relativeLuminance = coreRelativeLuminance;
/** @deprecated The router's `stackOptions` sets the status bar style. Removed in 0.2.0. */
export const statusBarStyleOn = coreStatusBarStyleOn;

// ── Linking ────────────────────────────────────────────────────────────────────────────────────────────────────────

/** @deprecated The router's `NavigationRoot` routes hrefs (`linking`). Removed in 0.2.0. */
export const hrefTarget = coreHrefTarget;

/**
 * An href opener with no in-app routing: every href goes to the system.
 * @deprecated The router's `NavigationRoot` routes the library's hrefs (`linking`). Removed in 0.2.0.
 */
export function useAstryxLinking(): CoreLinking {
  return React.useMemo(
    () =>
      createHrefOpener({prefixes: [], enabled: false, navigate: () => false}),
    [],
  );
}

/**
 * Renders its children (the router's `NavigationRoot` provides the library's link handling).
 * @deprecated Remove it; `NavigationRoot` routes hrefs. Removed in 0.2.0.
 */
export function AstryxLinkingProvider({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  return React.createElement(React.Fragment, null, children);
}

// ── Screens ────────────────────────────────────────────────────────────────────────────────────────────────────────

/** @deprecated Use `ScreenScroll` from `@astryxdesign/react-native/navigation`. Removed in 0.2.0. */
export const ScreenScroll = RouterScreenScroll;
/** @deprecated Use `useScreenScrollProps` from `@astryxdesign/react-native/navigation`. Removed in 0.2.0. */
export const useScreenScrollProps = routerUseScreenScrollProps;
/** @deprecated Use `ScreenView` from `@astryxdesign/react-native/navigation`. Removed in 0.2.0. */
export const AstryxScreen = ScreenView;

/**
 * A plain ScrollView (the transcript's scroll component).
 * @deprecated ChatMessageList's own scroll view needs no wrapper under the router. Removed in 0.2.0.
 */
export function astryxChatScrollComponent(
  props: ScrollViewProps,
): React.ReactElement {
  return React.createElement(ScrollView, props);
}

/**
 * Renders its child (the router's screen scroll props carry the scroll target).
 * @deprecated Spread `useScreenScrollProps()` on the scroll view. Removed in 0.2.0.
 */
export function ScreenScrollTarget({
  children,
}: {
  children: React.ReactElement;
  expandOnMount?: boolean;
}): React.JSX.Element {
  return children;
}

/** @deprecated The router keys chrome scroll by route itself. Removed in 0.2.0. */
export function useChromeScrollRouteKey(explicit?: string): string | undefined {
  return explicit;
}

/** @deprecated The router's native tab bar expands itself. Does nothing. Removed in 0.2.0. */
export function expandTabBar(_navigation?: unknown, _resting?: unknown): void {}

/** @deprecated The router's native tab bar expands itself. Does nothing. Removed in 0.2.0. */
export function useExpandTabBarOnReturn(): void {}

// ── Insets ─────────────────────────────────────────────────────────────────────────────────────────────────────────

/** @deprecated Use the router's `useScreenInsets`. Removed in 0.2.0. */
export const AstryxInsetsProvider = CoreInsetsProvider;
/** @deprecated Use the router's `useScreenInsets`. Removed in 0.2.0. */
export const useAstryxInsets = coreUseAstryxInsets;
/** @deprecated Use the router's `useScreenInsets`. Removed in 0.2.0. */
export const useDockedBarClearance = coreUseDockedBarClearance;
/** @deprecated Use the router's `useTabBarHeight`. Removed in 0.2.0. */
export const tabBarChrome = coreTabBarChrome;

/**
 * Renders its children (the router's screens report the tab bar themselves).
 * @deprecated Remove it. Removed in 0.2.0.
 */
export function AstryxTabScreenLayout({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  return React.createElement(React.Fragment, null, children);
}

/** @deprecated The router's screens report the tab bar themselves. Renders nothing. Removed in 0.2.0. */
export function TabBarChromeReporter(): null {
  return null;
}

// ── Docked bar ─────────────────────────────────────────────────────────────────────────────────────────────────────

/** @deprecated Use `DockedBarBand` from `@astryxdesign/react-native/navigation`. Removed in 0.2.0. */
export const AstryxDockedBarBand = CoreDockedBarBand;

/** @deprecated Whether the host has UIKit's tab accessory (iOS 26 and later). Removed in 0.2.0. */
export function supportsBottomAccessory(): boolean {
  return isIOS() && Number.parseInt(String(Platform.Version), 10) >= 26;
}

/**
 * The router's docked bar (`useDockedBar`): tab options for a `createTabs` navigator's `screenOptions`.
 * @deprecated Use `useDockedBar` from `@astryxdesign/react-native/navigation`. Removed in 0.2.0.
 */
export function useAstryxDockedBar({
  useSystemAccessory: _useSystemAccessory,
  ...options
}: AstryxDockedBarOptions): AstryxDockedBar {
  return useDockedBar(options);
}

// ── Types ──────────────────────────────────────────────────────────────────────────────────────────────────────────

/** @deprecated Use `LargeTitleType` from `@astryxdesign/react-native/navigation`. Removed in 0.2.0. */
export type AstryxLargeTitleType = CoreLargeTitleType;
/** @deprecated Use `NavigationOptionsSet`. Removed in 0.2.0. */
export type AstryxNavigationOptions = NavigationOptionsSet;
/** @deprecated Use `SearchBarOverrides`. Removed in 0.2.0. */
export type AstryxSearchBarOverrides = SearchBarOverrides;
/** @deprecated Use `StackOptionsOverrides`. Removed in 0.2.0. */
export type AstryxStackOverrides = StackOptionsOverrides;
/** @deprecated Use `StackOptionsOverrides` (`largeTitleType`). Removed in 0.2.0. */
export type AstryxStackChoices = Pick<StackOptionsOverrides, 'largeTitleType'>;
/** @deprecated Removed in 0.2.0. */
export type AstryxHrefTarget = CoreHrefTarget;
/** @deprecated Removed in 0.2.0. */
export type AstryxLinking = CoreLinking;
/** @deprecated Use `ScreenViewProps`. Removed in 0.2.0. */
export type AstryxScreenProps = ScreenViewProps;
/** @deprecated Use the router's `ScreenRefresh`. Removed in 0.2.0. */
export type ScreenRefresh = RouterScreenRefresh;
/** @deprecated Use the router's `ScreenScrollComponentProps`. Removed in 0.2.0. */
export type ScreenScrollComponentProps = RouterScreenScrollComponentProps;
/** @deprecated Use the router's `ScreenScrollProps`. Removed in 0.2.0. */
export type ScreenScrollProps = RouterScreenScrollProps;
/** @deprecated Use the router's `useScreenInsets`. Removed in 0.2.0. */
export type AstryxInsets = CoreInsets;
/** @deprecated Use `TitleMenu`. Removed in 0.2.0. */
export type AstryxTitleMenu = TitleMenu;
/** @deprecated Use `titleMenuOptions`' result. Removed in 0.2.0. */
export type AstryxTitleMenuOptions = ReturnType<typeof titleMenuOptions>;
/** @deprecated Use `DockedBarPlacement`. Removed in 0.2.0. */
export type AstryxDockedBarPlacement = DockedBarPlacement;
/** @deprecated Use `DockedBarOptions`. Removed in 0.2.0. */
export type AstryxDockedBarOptions = DockedBarOptions & {
  useSystemAccessory?: boolean;
};
/** @deprecated Use `useDockedBar`'s result. Removed in 0.2.0. */
export type AstryxDockedBar = ReturnType<typeof useDockedBar>;
/** @deprecated Use `DockedBarBandProps`. Removed in 0.2.0. */
export type AstryxDockedBarBandProps = CoreDockedBarBandProps;

// The entry-level tag above is invisible to editors; say it once where the entry is imported.
if (__DEV__)
  console.warn(
    '[astryx] @astryxdesign/react-native/navigation-legacy is deprecated: it holds aliases only; migrate to the Astryx router (@astryxdesign/react-native/navigation). Removed in 0.2.0.',
  );
