// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * The drawn tabs view (`render="drawn"`): visited tabs as full-size layers, the focused one shown, and the app's
 * `tabBar` floating over their bottom edge (its height reaches each tab's `useScreenInsets()`). Unfocused visited tabs stay mounted, laid out and unhidden by
 * `<Activity>`, but are transparent, not touchable and out of the accessibility tree.
 *
 * The focused tab's `bottomAccessory` has one owner. A tab bar that draws it (the default drawn bar, or a custom `tabBar`
 * that renders the library's `TabBar` with a `bottomAccessory`) lays it out with the bar, above it as the system tab
 * view does; the bar's reported height includes it, so each tab screen's bottom inset counts it once. A custom `tabBar`
 * that draws no accessory gets it docked above the bar by this view, on the same drawn accessory chrome, and the
 * screens' inset adds its height.
 *
 * While the focused tab's top stack screen has its own `appearance` (core/topScreenAppearance), the bar and the docked
 * accessory draw in that appearance: they render in its theme, and the descriptors the bar is given carry the tabs'
 * options resolved in it (an options function of the theme, `themed(…)`, the option sets of `useNavigationOptions()`;
 * plain values are kept as given). They change as the stack's push or pop transition starts on screen
 * (core/topScreenAppearance) and in the commit of a tab switch.
 */
import React, {useLayoutEffect, useMemo, useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {TabActions} from '../router/actions';
import type {
  NavigationAction,
  NavigatorState,
  RouteParams,
} from '../router/types';
import type {NavigatorCore} from '../core/useNavigator';
import type {Descriptor} from '../core/types';
import type {TabsOptions} from './options';
import {ScreenInsetsProvider} from '../core/insets';
import {FootBarReportContext} from '../../TabBar/internal/footBarReport';
import {BottomAccessoryClaimContext} from '../../TabBar/internal/bottomAccessoryClaim';
import {useAstryx} from '../../theme/useAstryx';
import {isIOS} from '../../platform/constants';
import {DrawnTabAccessory} from './DrawnTabAccessory';
import {screenContentLaidOut} from '../core/performance';
import {LAUNCH_CONTENT_NATIVE_ID} from '../../../platform/src/performance/launchHold';
import {useRootContext} from '../core/useNavigator';
import {
  ThemeValueScope,
  TopScreenAppearanceContext,
  useAppearanceTheme,
  useTopAppearanceSlots,
} from '../core/topScreenAppearance';

/** What the drawn tab bar gets (the shape tab bars written for the familiar tab navigator expect). */
export type TabBarProps = {
  state: NavigatorState;
  descriptors: Readonly<Record<string, Descriptor<TabsOptions>>>;
  navigation: TabBarNavigation;
};

export type TabBarNavigation = {
  /** Emits a notification to a tab's listeners (`tabPress`, `tabLongPress`; not vetoable). */
  emit(event: {type: 'tabPress' | 'tabLongPress'; target: string}): void;
  navigate(name: string, params?: RouteParams): void;
  jumpTo(name: string, params?: RouteParams): void;
  dispatch(action: NavigationAction): void;
  /**
   * The default tab press: emits `tabPress`, then jumps to the tab unless it is focused or its
   * `tabBarSelectionEnabled` option is false (a re-press of the focused tab pops its stack, handled by the stack).
   */
  pressTab(routeKey: string): void;
  /** The default long press: emits `tabLongPress`. */
  longPressTab(routeKey: string): void;
};

export type TabsViewProps = {
  render: 'system' | 'drawn';
  state: NavigatorState;
  descriptors: Readonly<Record<string, Descriptor<TabsOptions>>>;
  emit: NavigatorCore<TabsOptions>['emit'];
  dispatch: NavigatorCore<TabsOptions>['dispatch'];
  tabBar: ((props: TabBarProps) => React.ReactNode) | undefined;
  /** The tab bar draws the focused tab's `bottomAccessory` itself from its first frame (the default drawn bar). */
  barDrawsAccessory?: boolean;
};

export function TabsView({
  state,
  descriptors: navigatorDescriptors,
  emit,
  dispatch,
  tabBar,
  barDrawsAccessory = false,
}: TabsViewProps): React.JSX.Element {
  const a = useAstryx();
  const focusedKey = state.routes[state.index]?.key;
  // What each tab's content tells of its top screen's appearance; the bar follows the focused tab's.
  const slots = useTopAppearanceSlots();
  const appearance = slots.appearanceOf(focusedKey);
  const {value: chromeValue, astryx: chromeTheme} =
    useAppearanceTheme(appearance);
  // The descriptors the bar reads: the tabs' options resolved in the bar's theme (the navigator's own without an appearance).
  const descriptors = useMemo((): Readonly<
    Record<string, Descriptor<TabsOptions>>
  > => {
    if (appearance === undefined) {
      return navigatorDescriptors;
    }
    return Object.fromEntries(
      Object.entries(navigatorDescriptors).map(([key, descriptor]) => [
        key,
        {
          ...descriptor,
          options: descriptor.optionsIn?.(chromeTheme) ?? descriptor.options,
        },
      ]),
    );
  }, [appearance, navigatorDescriptors, chromeTheme]);
  // Performance marks (core/performance): a tab's content view's first layout ends its first-content measure.
  const {store} = useRootContext();
  // Visited tabs, remembered for the navigator's lifetime (history alone forgets them with `backBehavior: 'none'`).
  const [visited, setVisited] = useState<ReadonlySet<string>>(
    () => new Set(focusedKey !== undefined ? [focusedKey] : []),
  );
  useLayoutEffect(() => {
    const seen = [
      focusedKey,
      ...(state.history ?? []).map(entry => entry.key),
    ].filter((key): key is string => key !== undefined);
    if (seen.every(key => visited.has(key))) {
      return;
    }
    setVisited(previous => new Set([...previous, ...seen]));
  }, [focusedKey, state.history, visited]);

  const navigation = useMemo<TabBarNavigation>(
    () => ({
      emit: ({type, target}) => emit(target, type),
      navigate: (name, params) => {
        dispatch({
          type: 'NAVIGATE',
          payload: {name, ...(params !== undefined ? {params} : null)},
        });
      },
      jumpTo: (name, params) => {
        dispatch(TabActions.jumpTo(name, params));
      },
      dispatch: action => {
        dispatch(action);
      },
      pressTab: routeKey => {
        const route = state.routes.find(r => r.key === routeKey);
        if (!route) {
          return;
        }
        emit(routeKey, 'tabPress');
        const isFocused = state.routes[state.index]?.key === routeKey;
        if (
          !isFocused &&
          descriptors[routeKey]?.options.tabBarSelectionEnabled !== false
        ) {
          dispatch(TabActions.jumpTo(route.name));
        }
      },
      longPressTab: routeKey => emit(routeKey, 'tabLongPress'),
    }),
    [state, descriptors, emit, dispatch],
  );

  const options =
    focusedKey !== undefined ? descriptors[focusedKey]?.options : undefined;
  // The drawn bar's height reaches each tab screen's `useScreenInsets().bottom` (and `useTabBarHeight()`), and the
  // screens of a stack nested in it. A bar floating over the screens (`TabBar placement="screen"`, the default bar)
  // reports its own height: positioned absolutely, its wrapper measures 0. A bar in flow is measured by its wrapper.
  const [barHeight, setBarHeight] = useState(0);
  const [footReport, setFootReport] = useState<number | null>(null);
  const measured = footReport ?? barHeight;
  const showBar = tabBar !== undefined && options?.tabBarHidden !== true;
  // The focused tab's bottom accessory: a bar that draws it claims it (BottomAccessoryClaimContext); otherwise this view
  // docks it above the bar (the system host docks it natively).
  const accessory = options?.bottomAccessory;
  const [claimed, setClaimed] = useState(false);
  const docked =
    accessory !== undefined && !(showBar && (barDrawsAccessory || claimed));
  const [accessoryHeight, setAccessoryHeight] = useState(0);
  // The bar covers the screens' frames by its full height from the bottom edge (its foot over the home indicator
  // included; a bar that draws the accessory measures it too), a docked accessory above it: each tab screen's bottom
  // inset is at least that (a floor over its own).
  const covered = (showBar ? measured : 0) + (docked ? accessoryHeight : 0);
  const drawnBars = useMemo(
    () => (covered > 0 ? {bottom: covered} : undefined),
    [covered],
  );
  const ios = isIOS();
  const accessoryPosition = useMemo(
    () => ({bottom: showBar ? measured : 0}),
    [showBar, measured],
  );
  return (
    <View style={styles.container}>
      <View style={styles.content}>
        {state.routes.map(route => {
          const descriptor = descriptors[route.key];
          if (!descriptor) {
            return null;
          }
          const focused = route.key === focusedKey;
          if (
            !focused &&
            !visited.has(route.key) &&
            descriptor.options.lazy !== false
          ) {
            return null;
          }
          return (
            <View
              key={route.key}
              style={[StyleSheet.absoluteFill, !focused && styles.unfocused]}
              pointerEvents={focused ? 'auto' : 'none'}
              accessibilityElementsHidden={!focused}
              importantForAccessibility={
                focused ? 'auto' : 'no-hide-descendants'
              }
              nativeID={LAUNCH_CONTENT_NATIVE_ID}
              onLayout={() => screenContentLaidOut(store, route, 'tabs')}>
              <ScreenInsetsProvider drawnBars={drawnBars} isFocused={focused}>
                <TopScreenAppearanceContext.Provider
                  value={slots.publisherFor(route.key)}>
                  {descriptor.render()}
                </TopScreenAppearanceContext.Provider>
              </ScreenInsetsProvider>
            </View>
          );
        })}
      </View>
      <ThemeValueScope value={chromeValue}>
        {docked ? (
          <View
            pointerEvents="box-none"
            style={[
              styles.bar,
              accessoryPosition,
              ios
                ? {
                    paddingHorizontal: a.tokens.space.s4,
                    paddingBottom: a.tokens.space.s2,
                  }
                : {
                    paddingHorizontal: a.tokens.space.s3,
                    paddingBottom: a.tokens.space.s2,
                  },
            ]}
            onLayout={event =>
              setAccessoryHeight(event.nativeEvent.layout.height)
            }>
            <DrawnTabAccessory
              render={accessory}
              chromeHidden={options?.bottomAccessoryChromeHidden}
            />
          </View>
        ) : null}
        {showBar && tabBar ? (
          <View
            style={styles.bar}
            onLayout={event => setBarHeight(event.nativeEvent.layout.height)}>
            <BottomAccessoryClaimContext.Provider value={setClaimed}>
              <FootBarReportContext.Provider value={setFootReport}>
                {tabBar({state, descriptors, navigation})}
              </FootBarReportContext.Provider>
            </BottomAccessoryClaimContext.Provider>
          </View>
        ) : null}
      </ThemeValueScope>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1},
  content: {flex: 1},
  unfocused: {opacity: 0},
  // The bar floats over the screens' bottom edge; screens clear it through their insets.
  bar: {position: 'absolute', left: 0, right: 0, bottom: 0},
});
