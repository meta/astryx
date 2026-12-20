// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * The drawn tabs view (`render="drawn"`): visited tabs as full-size layers, the focused one shown, and the app's
 * `tabBar` floating over their bottom edge (its height reaches each tab's `useScreenInsets()`). Unfocused visited tabs stay mounted, laid out and unhidden by
 * `<Activity>`, so they keep their state. They are transparent and inert (platform/src/focus/InertView.tsx), as the
 * web hides an inactive tab panel: no touch, no screen reader and no keyboard focus.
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
 *
 * Android: while an on-screen keyboard (IME) is docked, the bar and the docked accessory are hidden, as on iOS, where
 * the keyboard covers them. Under edge-to-edge the window keeps its full height with the IME up (`adjustResize` no longer
 * shrinks it), so the bar stays at the window's bottom under the IME, which draws over it and takes its taps. The bar
 * leaves the screen (`display: 'none'`: its React state kept, no touch, no screen reader, no keyboard focus) once the
 * IME's show has settled, and comes back as its hide starts, so the IME covers it through both animations
 * (`imeCoversBarAfter`); the screens' bottom insets drop the bar while it is gone. A hardware keyboard with no on-screen
 * IME, or a floating IME, leaves the bar as it is.
 */
import React, {useCallback, useLayoutEffect, useMemo, useState} from 'react';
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
import {DrawnTabAccessory} from './DrawnTabAccessory';
import {screenContentLaidOut} from '../core/performance';
import {LAUNCH_CONTENT_NATIVE_ID} from '../../../platform/src/performance/launchHold';
import {InertView} from '../../../platform/src/focus/InertView';
import {
  InternalKeyboardDockView,
  isKeyboardDockFollowingAvailable,
  type KeyboardDockChange,
} from '../../../platform/src/keyboard/KeyboardDockView';
import {useKeyboardInset} from '../../platform/keyboard';
import {isAndroid} from '../../platform/constants';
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

/**
 * Whether a docked on-screen IME covers the drawn bar after an Android keyboard dock's report (`change`). The bar goes
 * once a show has SETTLED (the IME has risen over it) and comes back at a hide's START (before the IME uncovers it), so
 * its own change is never seen. A report with no IME height (hidden, a hardware keyboard with no on-screen IME, a
 * floating IME) uncovers it; the start of a show keeps the current state.
 */
export function imeCoversBarAfter(
  current: boolean,
  change: Pick<KeyboardDockChange, 'height' | 'settled'>,
): boolean {
  if (change.height <= 0) {
    return false;
  }
  return change.settled ? true : current;
}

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
  // Android: a docked on-screen IME covers the bar. With the platform's keyboard dock, a zero-size dock reports each IME
  // animation's start and end (WindowInsetsAnimationCompat) and the bar follows them (`imeCoversBarAfter`); without it
  // (an older binary) the shared keyboard frame (React Native's keyboard events) decides.
  const android = isAndroid();
  const watchesIme = android && isKeyboardDockFollowingAvailable();
  const [imeSettledOverBar, setImeSettledOverBar] = useState(false);
  const imeOverBarByFrame = useKeyboardInset(android && !watchesIme) > 0;
  const imeCoversBar = watchesIme ? imeSettledOverBar : imeOverBarByFrame;
  const onImeChange = useCallback((change: KeyboardDockChange) => {
    setImeSettledOverBar(current => imeCoversBarAfter(current, change));
  }, []);
  const barOnScreen = showBar && !imeCoversBar;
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
  // While the IME covers the bar, neither the bar nor the docked accessory covers a screen.
  const covered = imeCoversBar
    ? 0
    : (showBar ? measured : 0) + (docked ? accessoryHeight : 0);
  const drawnBars = useMemo(
    () => (covered > 0 ? {bottom: covered} : undefined),
    [covered],
  );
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
            <InertView
              key={route.key}
              inert={!focused}
              style={[StyleSheet.absoluteFill, !focused && styles.unfocused]}
              nativeID={LAUNCH_CONTENT_NATIVE_ID}
              onLayout={() => screenContentLaidOut(store, route, 'tabs')}>
              <ScreenInsetsProvider drawnBars={drawnBars} isFocused={focused}>
                <TopScreenAppearanceContext.Provider
                  value={slots.publisherFor(route.key)}>
                  {descriptor.render()}
                </TopScreenAppearanceContext.Provider>
              </ScreenInsetsProvider>
            </InertView>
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
              imeCoversBar && styles.imeHidden,
              // The theme's `s4` space from the edges on both platforms (16 in most themes; 24 in Matcha and Y2K).
              {
                paddingHorizontal: a.tokens.space.s4,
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
            style={[styles.bar, !barOnScreen && styles.imeHidden]}
            onLayout={event => setBarHeight(event.nativeEvent.layout.height)}>
            <BottomAccessoryClaimContext.Provider value={setClaimed}>
              <FootBarReportContext.Provider value={setFootReport}>
                {tabBar({state, descriptors, navigation})}
              </FootBarReportContext.Provider>
            </BottomAccessoryClaimContext.Provider>
          </View>
        ) : null}
      </ThemeValueScope>
      {watchesIme ? (
        <InternalKeyboardDockView
          pointerEvents="none"
          style={styles.imeWatch}
          onKeyboardDockChange={onImeChange}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1},
  content: {flex: 1},
  unfocused: {opacity: 0},
  // The bar (and a docked accessory) while a docked IME covers it: still mounted in React (its state kept), with no
  // native view (no touch, no screen reader, no keyboard focus). A wrapping native view would not do: a floating bar
  // positions itself outside its zero-height wrapper, and Android leaves a child outside its parent's bounds out of the
  // accessibility tree.
  imeHidden: {display: 'none'},
  // The zero-size keyboard dock that reports the IME's animations (it has no children to move).
  imeWatch: {position: 'absolute', left: 0, bottom: 0, width: 0, height: 0},
  // The bar floats over the screens' bottom edge; screens clear it through their insets.
  bar: {position: 'absolute', left: 0, right: 0, bottom: 0},
});
