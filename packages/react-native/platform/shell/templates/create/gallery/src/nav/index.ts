// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The app's navigation surface on both platforms: the Astryx router (`@astryxdesign/react-native/navigation`) and the
 * library's own safe-area insets (root entry). Screens import navigation hooks, actions, types, screen helpers and
 * insets from here only (`src/nav`), never from a navigation package, so the bundle reaches no React Navigation,
 * react-native-screens or react-native-safe-area-context module (`__tests__/ios-navigation-graph.test.ts`).
 */
import React from 'react';
import {Platform} from 'react-native';
import {
  StackHeaderLargeTitle,
  StackHeaderTitle,
  stackHeaderOptions,
} from '@astryxdesign/react-native/unstable/navigation';
import type {
  NavigatorRender,
  ParamListBase,
  RouteProp as RouterRouteProp,
} from '@astryxdesign/react-native/navigation';
import type {
  StackOptions,
  StackScreenProps as RouterStackScreenProps,
} from '@astryxdesign/react-native/unstable/navigation';

export {
  CommonActions,
  DockedBarBand,
  LinkingContext,
  TabActions,
  getActionFromState,
  getPathFromState,
  getStateFromPath,
  themed,
  useDockedBar,
  useFocusEffect,
  useHeaderHeight,
  useIsFocused,
  useLinkTo,
  useNavigation,
  useNavigationOptions,
  useNavigationState,
  useOptionalNavigation,
  useOptionalRoute,
  usePreventRemove,
  useReportChromeInset,
  useRoute,
  useScreenInsets,
  useScrollToTop,
  useTabBarHeight,
} from '@astryxdesign/react-native/navigation';
export {
  ScreenScroll,
  ScreenView,
  StackActions,
  StackHeader,
  StackHeaderButton,
  StackHeaderLargeTitle,
  StackHeaderSearch,
  StackHeaderTitle,
  chatScreenOptions,
  searchBarOptions,
  sheetOptions,
  stackHeaderOptions,
  stackOptions,
  titleMenuOptions,
  useScreenContentStyle,
  useScreenScrollProps,
} from '@astryxdesign/react-native/unstable/navigation';
export type {
  DockedBarOptions,
  DockedBarPlacement,
  LinkingOptions,
  NavigationAction,
  NavigationIcon,
  NavigationProp,
  NavigatorScreenParams,
  NavigatorState,
  ParamListBase,
  PartialNavigatorState,
  TabsNavigationProp,
  TabsOptions,
} from '@astryxdesign/react-native/navigation';
export type {
  BarItem,
  NavigationMenu,
  ScreenRefresh,
  ScreenScrollProps,
  SearchBarOptions,
  StackHeaderButtonProps,
  StackHeaderSearchProps,
  StackNavigationProp,
  StackOptions,
} from '@astryxdesign/react-native/unstable/navigation';
export {
  SafeAreaProvider,
  SafeAreaView,
  initialWindowMetrics,
  useSafeAreaFrame,
  useSafeAreaInsets,
} from '@astryxdesign/react-native';
export type {EdgeInsets, Metrics} from '@astryxdesign/react-native';

/**
 * A route of `ParamList[Name]`: `params` is required when the screen's params are (React Navigation's typing; the
 * router's `Route` keeps `params` optional everywhere).
 */
export type RouteProp<
  ParamList extends ParamListBase = ParamListBase,
  Name extends keyof ParamList = keyof ParamList,
> = Omit<RouterRouteProp<ParamList, Name>, 'params'> &
  (undefined extends ParamList[Name]
    ? {readonly params?: ParamList[Name]}
    : {readonly params: ParamList[Name]});

/** A stack screen's props with the stack's options type bound (what `setOptions` accepts) and typed params. */
export type StackScreenProps<
  ParamList extends ParamListBase,
  Name extends keyof ParamList = keyof ParamList,
> = Omit<RouterStackScreenProps<ParamList, Name, StackOptions>, 'route'> & {
  route: RouteProp<ParamList, Name>;
};

/**
 * A screen's title with no large title: the composed header's small title (`StackHeaderTitle`) as stack options, for a
 * navigator's `options` or `setOptions`.
 */
export function inlineTitleOptions(title: string): StackOptions {
  return stackHeaderOptions({
    heading: React.createElement(StackHeaderTitle, {title}),
  });
}

/** A screen's large title under the bar, collapsing on scroll: the composed header's `StackHeaderLargeTitle` as stack options. */
export function largeTitleOptions(title: string): StackOptions {
  return stackHeaderOptions({
    title: React.createElement(StackHeaderLargeTitle, {title}),
  });
}

/** Which navigation implementation this build runs (tests and dev readouts). */
export const NAVIGATION_IMPLEMENTATION = 'astryx' as const;

/**
 * Which bars a navigator shows: on iOS the system's (UINavigationBar, UITabBar), elsewhere the library's drawn header and
 * tab bar (`render` unset: the router draws AppHeader.ForNavigation / TabBar.ForNavigation from the options). Navigators
 * with a header or tab bar pass `render={APP_CHROME_RENDER}`.
 */
export const APP_CHROME_RENDER: NavigatorRender | undefined =
  Platform.OS === 'ios' ? 'system' : undefined;

/**
 * Stack options the library's drawn header does not draw when a screen sets its own (the system bar's styling, bar views,
 * toolbar; the theme's defaults pass silently). The drawn chrome's screens leave them out.
 */
export const SYSTEM_BAR_STACK_KEYS = [
  'headerLargeSubtitle',
  'headerTitleStyle',
  'headerLargeTitleStyle',
  'headerStyle',
  'headerTransparent',
  'headerBackTitle',
  'headerBackButtonMenuEnabled',
  'headerLeft',
  'headerRight',
  'toolbarItems',
  'toolbarShown',
  'toolbarHidesOnScroll',
  'hidesTabBarWhenPushed',
  'scrollEdgeEffects',
  'backPreview',
] as const satisfies ReadonlyArray<keyof StackOptions>;

/**
 * A screen's own stack options for an APP_CHROME_RENDER navigator, without the system bar's keys it names in `drop`
 * when the chrome is drawn (Android): an explicit list, so no screen loses an option it means to show. Under the system
 * bar (iOS) the options are returned as they are. A key the drawn header does draw is never dropped.
 */
export function chromeStackOptions<T extends StackOptions>(
  options: T,
  drop: ReadonlyArray<(typeof SYSTEM_BAR_STACK_KEYS)[number]>,
): T {
  if (APP_CHROME_RENDER !== undefined || drop.length === 0) {
    return options;
  }
  const out = {...options} as Record<string, unknown>;
  for (const key of drop) {
    delete out[key];
  }
  return out as T;
}
