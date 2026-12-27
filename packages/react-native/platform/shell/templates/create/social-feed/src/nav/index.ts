// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The app's navigation surface on both platforms: the Astryx router (`@astryxdesign/react-native/navigation`) and the
 * library's own safe-area insets (root entry). Screens import navigation hooks, actions, types, screen helpers and
 * insets from here only (`src/nav`), never from a navigation package, so the bundle reaches no React Navigation,
 * react-native-screens or react-native-safe-area-context module. Every option here is a public option of the router:
 * a screen's large title, subtitle, search field, title menu and bar items come from the composed header (an
 * `<AppHeader>` in the screen's content, or `largeTitleOptions` / `stackHeaderOptions` below).
 *
 * Titles: a stack's first screen (a tab's root page, the app's first page) has a large title, and a screen pushed over it
 * has an inline title (`useNavigationOptions().stack`), as iOS apps do. A screen that sets its own title style keeps it
 * (`largeTitleOptions`, `inlineTitleOptions`, an `<AppHeader>`).
 */
import React, {useMemo} from 'react';
import {Platform} from 'react-native';
import {
  StackHeaderLargeTitle,
  StackHeaderTitle,
  stackHeaderOptions,
  stackOptions as libraryStackOptions,
  titleMenuOptions as libraryTitleMenuOptions,
  useNavigationOptions as useLibraryNavigationOptions,
} from '@astryxdesign/react-native/navigation';
import {useAstryx} from '@astryxdesign/react-native';
import type {Astryx} from '@astryxdesign/react-native';
import type {
  NavigationOptionsSet,
  NavigatorRender,
  ParamListBase,
  StackOptions as LibraryStackOptions,
  StackScreenProps as RouterStackScreenProps,
  RouteProp as RouterRouteProp,
} from '@astryxdesign/react-native/navigation';

export {
  CommonActions,
  DockedBarBand,
  LinkingContext,
  ScreenScroll,
  ScreenView,
  StackActions,
  StackHeader,
  StackHeaderButton,
  StackHeaderLargeTitle,
  StackHeaderSearch,
  StackHeaderTitle,
  TabActions,
  chatScreenOptions,
  getActionFromState,
  getPathFromState,
  getStateFromPath,
  searchBarOptions,
  sheetOptions,
  stackHeaderOptions,
  stackOptions,
  themed,
  useDockedBar,
  useFocusEffect,
  useHeaderHeight,
  useIsFocused,
  useLinkTo,
  useNavigation,
  useNavigationState,
  useOptionalNavigation,
  useOptionalRoute,
  usePreventRemove,
  useReportChromeInset,
  useRoute,
  useScreenContentStyle,
  useScreenInsets,
  useScreenScrollProps,
  useScrollToTop,
  useTabBarHeight,
} from '@astryxdesign/react-native/navigation';
export type {
  BarItem,
  DockedBarOptions,
  DockedBarPlacement,
  LinkingOptions,
  NavigationAction,
  NavigationIcon,
  NavigationMenu,
  NavigationProp,
  NavigatorScreenParams,
  NavigatorState,
  ParamListBase,
  PartialNavigatorState,
  ScreenRefresh,
  ScreenScrollProps,
  SearchBarOptions,
  StackHeaderButtonProps,
  StackHeaderSearchProps,
  StackNavigationProp,
  TabsNavigationProp,
  TabsOptions,
} from '@astryxdesign/react-native/navigation';
export {
  SafeAreaProvider,
  SafeAreaView,
  initialWindowMetrics,
  useSafeAreaFrame,
  useSafeAreaInsets,
} from '@astryxdesign/react-native';
export type {EdgeInsets, Metrics} from '@astryxdesign/react-native';

/** A screen's stack options: the router's public `StackOptions`. */
export type StackOptions = LibraryStackOptions;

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

/** `options` without its title: a default title style that leaves the title to the screen. */
function titleStyle({title: _title, ...style}: StackOptions): StackOptions {
  return style;
}

/** The large title's style (the composed header's `StackHeaderLargeTitle`, under the bar), without a title. */
export const LARGE_TITLE = titleStyle(largeTitleOptions(''));
/** The inline title's style (the composed header's `StackHeaderTitle`, in the bar), without a title. */
export const INLINE_TITLE = titleStyle(inlineTitleOptions(''));

/** A screen whose title opens a menu (the package's `titleMenuOptions`): an inline title, so the menu sits in the bar. */
export function titleMenuOptions(
  menu: Parameters<typeof libraryTitleMenuOptions>[0],
): StackOptions {
  return {...libraryTitleMenuOptions(menu), ...INLINE_TITLE};
}

/** What the router calls a stack's options input with (its route, the route's navigation, the scope's theme). */
type StackOptionsArgs = {
  route: {key: string};
  navigation: {getState(): {routes: ReadonlyArray<{key: string}>}};
  theme: Astryx;
};

/**
 * A stack's `screenOptions`: the theme's stack options (read in the scope they resolve in, as the package's option sets
 * are), a large title on the stack's first screen and an inline title on a screen pushed over it, then `changes` on top.
 * Read as a value (`nav.stack.statusBarStyle`, a spread copy) it is the theme's stack options with `changes`; `.with(…)`
 * adds changes and keeps the titles.
 */
type StackOptionSet = ((args: StackOptionsArgs) => StackOptions) &
  StackOptions & {
    readonly with: (changes: StackOptions) => StackOptionSet;
  };

function stackOptionSet(
  fromTheme: (theme: Astryx) => StackOptions,
  theme: Astryx,
  changes: StackOptions = {},
): StackOptionSet {
  const set = ({route, navigation, theme: scope}: StackOptionsArgs) => ({
    ...fromTheme(scope),
    ...(navigation.getState().routes[0]?.key === route.key
      ? LARGE_TITLE
      : INLINE_TITLE),
    ...changes,
  });
  Object.assign(set, fromTheme(theme), changes);
  Object.defineProperty(set, 'with', {
    value: (more: StackOptions) =>
      stackOptionSet(fromTheme, theme, {...changes, ...more}),
  });
  return set as StackOptionSet;
}

/**
 * The theme's navigator options (the package's `useNavigationOptions`), with `stack` giving a stack's first screen a
 * large title and a pushed screen an inline title (`StackOptionSet`); `tabs` and `sheet` are the package's.
 */
export function useNavigationOptions(): Omit<NavigationOptionsSet, 'stack'> & {
  stack: StackOptionSet;
} {
  const nav = useLibraryNavigationOptions();
  const a = useAstryx();
  return useMemo(
    () => ({
      ...nav,
      stack: stackOptionSet(scope => libraryStackOptions(scope), a),
    }),
    [nav, a],
  );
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
