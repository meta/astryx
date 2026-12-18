// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * The tabs navigator over the platform's native tab bar: one `AstryxTabScreen` per tab (only visited
 * tabs render content; visited tabs are never hidden with `<Activity>`), the focused tab's `bottomAccessory` in the
 * `AstryxTabAccessory` (which the platform sizes: its measured height reaches the content, `SystemAccessorySlot`). A native selection arrives as `onTabSelect`: `tabPress` is emitted (a notification), then the
 * router follows the selection; a re-selection lets the tab's stack pop to its root (the stack listens to `tabPress`).
 * A tab without a stack of its own provides `useScreenInsets()` from its host's `onScreenInsetsChange` (the tab bar's
 * estimated height until it arrives); a nested stack's screens report their own. A tab with `tabBarSelectionEnabled:
 * false` only notifies (`tabPress`): the router does not select it. Icons with an Astryx glyph name go native as SF
 * Symbols on iOS and as the theme's own mask on Android (`resolveIcon`). A stack tab's screen holds the stack host as its only child (the host installs its
 * navigation controller as the tab's view controller), so nothing else is rendered beside it.
 *
 * While the focused tab's top stack screen has its own `appearance` (core/topScreenAppearance), the bar's colours are
 * that appearance's: the theme-derived defaults (accent, secondary text, Android's surface, selection pill and badge
 * pair), every tab's options given as a function of the theme (`({theme}) => …`, `themed(…)`) and the accessory's
 * content are resolved in it; plain values are the app's and are kept as given. They change as the stack's push or pop
 * transition starts on screen (core/topScreenAppearance) and in the commit of a tab switch; the platform moves the bar's
 * own material with the screen's chrome.
 */
import React, {useLayoutEffect, useState} from 'react';
import {CoreSizeScope} from '../../internal/mobileSizing';
import {SystemAccessorySlot} from '../../BottomAccessory/internal/systemSlot';
import {StyleSheet} from 'react-native';
import {isIOS} from '../../platform/constants';
import type {NativeSyntheticEvent} from 'react-native';
import type {
  NavigationIcon as NativeIcon,
  ScreenInsetsEvent,
  TabsHostViews,
  VerticalBarEdge,
} from '../../../platform/src/navigation';
import type {Insets4} from '../../platform/insets';
import {resolveIcon} from '../chrome/symbols';
import type {NavigationIconSet} from '../chrome/symbols';
import {useAstryx} from '../../theme/useAstryx';
import {isAndroid} from '../../platform/constants';
import {useAstryxContextValue} from '../../theme/internal/state';
import type {IconWeight} from '../../icons/glyphs';
import {formatNumber} from '../../i18n/numbers';
import {useStrings} from '../../i18n/strings';
import {TabActions} from '../router/actions';
import type {NavigatorState} from '../router/types';
import {ScreenInsetsProvider} from '../core/insets';
import type {NavigationStore} from '../core/store';
import {findPath} from '../router/tree';
import {ScrollTargetId} from '../chrome/scrollTarget';
import {useChromeColorScheme} from '../chrome/colorScheme';
import type {Descriptor} from '../core/types';
import type {NavigatorCore} from '../core/useNavigator';
import type {TabsOptions} from './options';
import {
  ThemeValueScope,
  TopScreenAppearanceContext,
  useAppearanceTheme,
  useTopAppearanceSlots,
} from '../core/topScreenAppearance';

/**
 * The tab bar's height until a nested screen reports the real safe area: iOS's tab bar (49), Material 3's navigation
 * bar on Android (80dp; on a wide window the rail takes the side instead and the host's report corrects it).
 */
const TAB_BAR_ESTIMATE = isIOS() ? 49 : 80;

export type TabsHostViewProps = {
  views: TabsHostViews;
  store: NavigationStore;
  state: NavigatorState;
  descriptors: Readonly<Record<string, Descriptor<TabsOptions>>>;
  emit: NavigatorCore<TabsOptions>['emit'];
  dispatch: NavigatorCore<TabsOptions>['dispatch'];
};

/** Option data for the native bar; on Android a built-in glyph also carries its scene at the theme's weight, an app image its mask (chrome/symbols.ts). */
function iconData(
  icon: TabsOptions['tabBarIcon'],
  icons: NavigationIconSet | undefined,
  weight: IconWeight | undefined,
): NativeIcon | undefined {
  return icon && typeof icon === 'object'
    ? resolveIcon(icon, icons, weight)
    : undefined;
}

function sameInsets(a: Insets4 | undefined, b: Insets4): boolean {
  return (
    a !== undefined &&
    a.top === b.top &&
    a.right === b.right &&
    a.bottom === b.bottom &&
    a.left === b.left
  );
}

export function TabsHostView({
  views,
  store,
  state,
  descriptors,
  emit,
  dispatch,
}: TabsHostViewProps): React.JSX.Element {
  // The system tab bar scrolls a re-selected tab to its top itself (through the scroll target): useScrollToTop stands down.
  useLayoutEffect(() => {
    store.setSystemTabs(state.key, true);
    return () => store.setSystemTabs(state.key, false);
  }, [store, state.key]);
  const {Host, Screen, Accessory} = views;
  const icons = useAstryx().icons;
  const focusedKey = state.routes[state.index]?.key ?? '';
  // What each tab's content tells of its top screen's appearance; the bar follows the focused tab's.
  const slots = useTopAppearanceSlots();
  const appearance = slots.appearanceOf(focusedKey);
  const {value: chromeValue, astryx} = useAppearanceTheme(appearance);
  const optionsOf = (
    descriptor: Descriptor<TabsOptions> | undefined,
  ): TabsOptions => {
    if (!descriptor) {
      return {};
    }
    return appearance === undefined
      ? descriptor.options
      : (descriptor.optionsIn?.(astryx) ?? descriptor.options);
  };
  // The system bar in the app's theme: items tinted with the accent (selected) and secondary text,
  // Android's surface and selection pill the theme's (iOS keeps its own glass), Android's default badge the theme's
  // error pair (iOS keeps UIKit's systemRed, as the drawn bar). An option the app sets wins.
  const c = astryx.tokens.color;
  const android = isAndroid();
  const iconWeight = useAstryxContextValue().inputs.theme.native?.iconWeight;
  const {locale} = useStrings();
  const colorScheme = useChromeColorScheme();
  const focusedOptions = optionsOf(descriptors[focusedKey]);
  const [visited, setVisited] = useState<ReadonlySet<string>>(
    () => new Set([focusedKey]),
  );
  useLayoutEffect(() => {
    if (!visited.has(focusedKey)) {
      setVisited(previous => new Set([...previous, focusedKey]));
    }
  }, [focusedKey, visited]);
  const [placement, setPlacement] = useState<'expanded' | 'inline'>('expanded');
  // Bumped when the host selected a tab the router did not take, so the host re-applies selectedRouteKey.
  const [nonce, setNonce] = useState(0);
  // A stack-less tab's insets as its host reports them (the estimate until then).
  const [tabInsets, setTabInsets] = useState<Readonly<Record<string, Insets4>>>(
    {},
  );
  // Each tab's vertical bar edge (iOS 27.1; the host's `verticalBarEdge`, absent from an older binary = none).
  const [tabBarEdges, setTabBarEdges] = useState<
    Readonly<Record<string, VerticalBarEdge>>
  >({});
  // Each stack-less tab's reported width (a sidebar layout or a fold narrows it): the content's frame width.
  const [tabWidths, setTabWidths] = useState<Readonly<Record<string, number>>>(
    {},
  );

  return (
    <Host
      style={styles.container}
      navigatorKey={state.key}
      selectedRouteKey={focusedKey}
      selectionNonce={nonce}
      colorScheme={colorScheme}
      {...(focusedOptions.tabBarMinimizeBehavior !== undefined
        ? {tabBarMinimizeBehavior: focusedOptions.tabBarMinimizeBehavior}
        : null)}
      {...(focusedOptions.tabBarControllerMode !== undefined
        ? {tabBarControllerMode: focusedOptions.tabBarControllerMode}
        : null)}
      {...(focusedOptions.tabBarHidden !== undefined
        ? {tabBarHidden: focusedOptions.tabBarHidden}
        : null)}
      tabBarActiveTintColor={focusedOptions.tabBarActiveTintColor ?? c.accent}
      tabBarInactiveTintColor={
        focusedOptions.tabBarInactiveTintColor ?? c.textSecondary
      }
      {...(android
        ? {
            tabBarBackgroundColor: c.backgroundSurface,
            tabBarActiveIndicatorColor: c.overlayPressed,
          }
        : null)}
      onTabSelect={event => {
        const {routeKey, reselected} = event.nativeEvent;
        const route = state.routes.find(r => r.key === routeKey);
        emit(routeKey, 'tabPress');
        // A tab that refuses selection (a compose button) only notifies; the host keeps its own selection.
        if (descriptors[routeKey]?.options.tabBarSelectionEnabled === false) {
          return;
        }
        if (route && !reselected) {
          dispatch(TabActions.jumpTo(route.name));
        }
        // The router did not follow the native selection (unknown route, or it kept the tab): re-assert ours.
        const now = store.getTree();
        const self = now ? findPath(now, state.key)?.at(-1) : undefined;
        if (!reselected && self?.routes[self.index]?.key !== routeKey) {
          setNonce(value => value + 1);
        }
      }}
      onTabLongPress={event =>
        emit(event.nativeEvent.routeKey, 'tabLongPress')
      }>
      {state.routes.map(route => {
        const descriptor = descriptors[route.key];
        if (!descriptor) {
          return null;
        }
        const options = optionsOf(descriptor);
        const icon = iconData(options.tabBarIcon, icons, iconWeight);
        const show =
          route.key === focusedKey ||
          visited.has(route.key) ||
          options.lazy === false;
        return (
          <ScrollTargetId key={route.key} routeKey={route.key}>
            {scrollViewNativeID => (
              <Screen
                style={StyleSheet.absoluteFill}
                routeKey={route.key}
                title={options.tabBarLabel ?? options.title ?? route.name}
                {...(icon ? {tabBarIcon: icon} : null)}
                {...(options.tabBarBadge !== undefined
                  ? {
                      tabBarBadge:
                        typeof options.tabBarBadge === 'number'
                          ? formatNumber(locale, options.tabBarBadge)
                          : options.tabBarBadge,
                    }
                  : null)}
                {...(options.tabBarBadgeColor !== undefined
                  ? {tabBarBadgeColor: options.tabBarBadgeColor}
                  : android
                    ? {tabBarBadgeColor: c.error}
                    : null)}
                {...(options.tabBarBadgeTextColor !== undefined
                  ? {tabBarBadgeTextColor: options.tabBarBadgeTextColor}
                  : android
                    ? {tabBarBadgeTextColor: c.onError}
                    : null)}
                {...(options.tabBarAccessibilityLabel !== undefined
                  ? {tabBarAccessibilityLabel: options.tabBarAccessibilityLabel}
                  : null)}
                {...(options.tabBarButtonTestID !== undefined
                  ? {tabBarButtonTestID: options.tabBarButtonTestID}
                  : null)}
                {...(options.tabBarRole !== undefined
                  ? {tabBarRole: options.tabBarRole}
                  : null)}
                {...(options.tabBarSelectionEnabled !== undefined
                  ? {tabBarSelectionEnabled: options.tabBarSelectionEnabled}
                  : null)}
                {...(options.tabBarRepeatedPressBehavior !== undefined
                  ? {
                      tabBarRepeatedPressBehavior:
                        options.tabBarRepeatedPressBehavior,
                    }
                  : null)}
                {...(options.verticalBarBehavior !== undefined
                  ? {verticalBarBehavior: options.verticalBarBehavior}
                  : null)}
                onScreenInsetsChange={(
                  event: NativeSyntheticEvent<ScreenInsetsEvent>,
                ) => {
                  const next = event.nativeEvent.insets;
                  const reportedWidth = event.nativeEvent.width;
                  const barEdge: VerticalBarEdge =
                    event.nativeEvent.verticalBarEdge ?? 'none';
                  setTabWidths(previous =>
                    previous[route.key] === reportedWidth
                      ? previous
                      : {...previous, [route.key]: reportedWidth},
                  );
                  setTabBarEdges(previous =>
                    previous[route.key] === barEdge
                      ? previous
                      : {...previous, [route.key]: barEdge},
                  );
                  setTabInsets(previous =>
                    sameInsets(previous[route.key], next)
                      ? previous
                      : {...previous, [route.key]: next},
                  );
                }}
                scrollViewNativeID={scrollViewNativeID}>
                {show ? (
                  <ScreenInsetsProvider
                    base={tabInsets[route.key]}
                    extra={
                      tabInsets[route.key] || options.tabBarHidden
                        ? undefined
                        : {bottom: TAB_BAR_ESTIMATE}
                    }
                    width={
                      tabInsets[route.key] ? tabWidths[route.key] : undefined
                    }
                    verticalBarEdge={tabBarEdges[route.key]}
                    nativeBars
                    isFocused={route.key === focusedKey}>
                    <TopScreenAppearanceContext.Provider
                      value={slots.publisherFor(route.key)}>
                      {descriptor.render()}
                    </TopScreenAppearanceContext.Provider>
                  </ScreenInsetsProvider>
                ) : null}
              </Screen>
            )}
          </ScrollTargetId>
        );
      })}
      {focusedOptions.bottomAccessory ? (
        <Accessory
          {...(focusedOptions.bottomAccessoryChromeHidden
            ? {isChromeHidden: true}
            : null)}
          onTabAccessoryPlacementChange={event =>
            setPlacement(event.nativeEvent.placement)
          }>
          <ThemeValueScope value={chromeValue}>
            {/* The platform sizes this slot; its measured height lets content report when it does not fit. */}
            <SystemAccessorySlot>
              {/* What the bar holds keeps the theme's sizes and type without the platform layers (internal/mobileSizing). */}
              <CoreSizeScope>
                {focusedOptions.bottomAccessory({placement})}
              </CoreSizeScope>
            </SystemAccessorySlot>
          </ThemeValueScope>
        </Accessory>
      ) : null}
    </Host>
  );
}

const styles = StyleSheet.create({container: {flex: 1}});
