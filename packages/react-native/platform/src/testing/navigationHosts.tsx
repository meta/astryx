// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `mockNavigationHosts()`: JavaScript stand-ins for the native navigation hosts, for Jest
 * suites of the router and of apps. The stack host renders its screens in order and, like UIKit finishing a pop at
 * once, reports `onScreenDismissed` for every `active: false` screen right after it renders; the tabs host renders its
 * tab screens. The returned controller reads the latest props each host received and fires the hosts' events (wrap
 * the calls in `act`). `restore()` puts back what these replaced: an earlier stand-in (jest-setup's defaults, an outer
 * install), else the binary's hosts.
 */
import React, {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
} from 'react';
import {View} from 'react-native';
import type {NativeSyntheticEvent} from 'react-native';
import {
  navigationHostOverrides,
  setNavigationHostViewsForTesting,
} from '../overrides/navigationHosts';
import {setViewRegisteredForTesting} from '../platform';
import {
  HEADER_SLOT_NAME,
  STACK_HOST_NAME,
  STACK_SCREEN_NAME,
  TAB_ACCESSORY_NAME,
  TAB_SCREEN_NAME,
  TABS_HOST_NAME,
} from '../navigation/names';
import type {
  ScreenInsetsEvent,
  VerticalBarEdge,
  StackHeaderSlotNativeProps,
  StackHostNativeProps,
  StackScreenNativeProps,
  TabAccessoryNativeProps,
  TabScreenNativeProps,
  TabsHostNativeProps,
} from '../navigation/types';

export type NavigationHostsMock = {
  /** The latest props of a stack host (by navigator key; the last mounted one without a key). */
  stack(navigatorKey?: string): StackHostNativeProps | undefined;
  /** The latest props of a stack screen. */
  stackScreen(routeKey: string): StackScreenNativeProps | undefined;
  /** UIKit removed these screens (back button, swipe): fires `onNativePop` once with all of them. */
  nativePop(keys: readonly string[], navigatorKey?: string): void;
  willShow(routeKey: string, navigatorKey?: string): void;
  didShow(routeKey: string, navigatorKey?: string): void;
  gestureCancel(routeKey: string, navigatorKey?: string): void;
  /** The native stack starts a pop of `routeKey` (AstryxStackHost revision 3's `onPopStart`). */
  popStart(
    routeKey: string,
    source?: 'gesture' | 'key' | 'button',
    navigatorKey?: string,
  ): void;
  backPrevented(
    routeKey: string,
    source?: 'button' | 'escape' | 'reselect',
    navigatorKey?: string,
  ): void;
  barItemPress(routeKey: string, id: string): void;
  /** A menu row chosen: of the bar item `barItemId`, or of the title menu when `barItemId` is ''. */
  menuSelect(routeKey: string, barItemId: string, menuItemId: string): void;
  screenInsets(
    routeKey: string,
    insets: ScreenInsetsEvent['insets'],
    size?: {width: number; height: number},
    extra?: {topBarBottom?: number; verticalBarEdge?: VerticalBarEdge},
  ): void;
  tabs(navigatorKey?: string): TabsHostNativeProps | undefined;
  tabScreen(routeKey: string): TabScreenNativeProps | undefined;
  /** A stack-less tab's host reports its content insets. */
  tabScreenInsets(
    routeKey: string,
    insets: ScreenInsetsEvent['insets'],
    size?: {width: number; height: number},
    extra?: {verticalBarEdge?: VerticalBarEdge},
  ): void;
  /** The user tapped a tab (reselected when it is already selected). */
  selectTab(routeKey: string, navigatorKey?: string): void;
  longPressTab(routeKey: string, navigatorKey?: string): void;
  restore(): void;
};

function event<T>(nativeEvent: T): NativeSyntheticEvent<T> {
  return {nativeEvent} as NativeSyntheticEvent<T>;
}

export function mockNavigationHosts(
  options: {autoDismiss?: boolean} = {},
): NavigationHostsMock {
  const autoDismiss = options.autoDismiss ?? true;
  const stacks = new Map<string, StackHostNativeProps>();
  const stackScreens = new Map<string, StackScreenNativeProps>();
  const tabsHosts = new Map<string, TabsHostNativeProps>();
  const tabScreens = new Map<string, TabScreenNativeProps>();
  let lastStack: string | undefined;
  let lastTabs: string | undefined;
  const HostKey = createContext<string>('');

  function StackHost(props: StackHostNativeProps) {
    useLayoutEffect(() => {
      stacks.set(props.navigatorKey, props);
      lastStack = props.navigatorKey;
    });
    useEffect(
      () => () => {
        stacks.delete(props.navigatorKey);
      },
      [props.navigatorKey],
    );
    return (
      <HostKey.Provider value={props.navigatorKey}>
        <View
          testID={`astryx-stack-host:${props.navigatorKey}`}
          style={props.style}>
          {props.children}
        </View>
      </HostKey.Provider>
    );
  }
  function StackScreen(props: StackScreenNativeProps) {
    const navigatorKey = useContext(HostKey);
    useLayoutEffect(() => {
      stackScreens.set(props.routeKey, props);
    });
    useEffect(() => {
      if (props.active || !autoDismiss) {
        return;
      }
      stacks
        .get(navigatorKey)
        ?.onScreenDismissed?.(event({navigatorKey, routeKey: props.routeKey}));
    }, [props.active, props.routeKey, navigatorKey]);
    return (
      <View
        testID={`astryx-stack-screen:${props.routeKey}`}
        style={props.style}>
        {props.children}
      </View>
    );
  }
  function HeaderSlot(props: StackHeaderSlotNativeProps) {
    return (
      <View testID={`astryx-header-slot:${props.slot}`}>{props.children}</View>
    );
  }
  function TabsHost(props: TabsHostNativeProps) {
    useLayoutEffect(() => {
      tabsHosts.set(props.navigatorKey, props);
      lastTabs = props.navigatorKey;
    });
    return (
      <View
        testID={`astryx-tabs-host:${props.navigatorKey}`}
        style={props.style}>
        {props.children}
      </View>
    );
  }
  function TabScreen(props: TabScreenNativeProps) {
    useLayoutEffect(() => {
      tabScreens.set(props.routeKey, props);
    });
    return (
      <View testID={`astryx-tab-screen:${props.routeKey}`} style={props.style}>
        {props.children}
      </View>
    );
  }
  function TabAccessory(props: TabAccessoryNativeProps) {
    return <View testID="astryx-tab-accessory">{props.children}</View>;
  }

  // What these stand-ins replace (another stand-in, e.g. jest-setup's defaults; or none): restore() puts it back.
  const replaced =
    'stack' in navigationHostOverrides || 'tabs' in navigationHostOverrides
      ? {...navigationHostOverrides}
      : undefined;
  setNavigationHostViewsForTesting({
    stack: {Host: StackHost, Screen: StackScreen, HeaderSlot},
    tabs: {Host: TabsHost, Screen: TabScreen, Accessory: TabAccessory},
  });
  // The probes (`isStackHostAvailable`, `isTabsHostAvailable`) agree with the stand-ins: a binary with the hosts.
  const HOST_NAMES = [
    STACK_HOST_NAME,
    STACK_SCREEN_NAME,
    HEADER_SLOT_NAME,
    TABS_HOST_NAME,
    TAB_SCREEN_NAME,
    TAB_ACCESSORY_NAME,
  ];
  HOST_NAMES.forEach(name => setViewRegisteredForTesting(name, true));

  const stack = (navigatorKey?: string) =>
    stacks.get(navigatorKey ?? lastStack ?? '');
  const tabs = (navigatorKey?: string) =>
    tabsHosts.get(navigatorKey ?? lastTabs ?? '');
  const hostOf = (routeKey: string, navigatorKey?: string) => {
    if (navigatorKey !== undefined) {
      return stacks.get(navigatorKey);
    }
    return (
      [...stacks.values()]
        .reverse()
        .find(props =>
          React.Children.toArray(props.children).some(
            child =>
              React.isValidElement(child) &&
              (child.props as {routeKey?: string}).routeKey === routeKey,
          ),
        ) ?? stack()
    );
  };
  return {
    stack,
    stackScreen: routeKey => stackScreens.get(routeKey),
    nativePop: (keys, navigatorKey) => {
      const host = hostOf(keys[0] ?? '', navigatorKey);
      host?.onNativePop?.(
        event({navigatorKey: host.navigatorKey, keys: [...keys]}),
      );
    },
    willShow: (routeKey, navigatorKey) => {
      const host = hostOf(routeKey, navigatorKey);
      host?.onWillShow?.(
        event({navigatorKey: host.navigatorKey, routeKey, animated: true}),
      );
    },
    didShow: (routeKey, navigatorKey) => {
      const host = hostOf(routeKey, navigatorKey);
      host?.onDidShow?.(
        event({navigatorKey: host.navigatorKey, routeKey, animated: true}),
      );
    },
    gestureCancel: (routeKey, navigatorKey) => {
      const host = hostOf(routeKey, navigatorKey);
      host?.onGestureCancel?.(
        event({navigatorKey: host.navigatorKey, routeKey}),
      );
    },
    popStart: (routeKey, source = 'gesture', navigatorKey) => {
      const host = hostOf(routeKey, navigatorKey);
      host?.onPopStart?.(
        event({navigatorKey: host.navigatorKey, routeKey, source}),
      );
    },
    backPrevented: (routeKey, source = 'button', navigatorKey) => {
      const host = hostOf(routeKey, navigatorKey);
      host?.onBackPrevented?.(
        event({navigatorKey: host.navigatorKey, routeKey, source}),
      );
    },
    barItemPress: (routeKey, id) =>
      stackScreens.get(routeKey)?.onBarItemPress?.(event({routeKey, id})),
    menuSelect: (routeKey, barItemId, menuItemId) =>
      stackScreens
        .get(routeKey)
        ?.onMenuSelect?.(event({routeKey, barItemId, menuItemId})),
    screenInsets: (
      routeKey,
      insets,
      size = {width: 390, height: 844},
      extra = {},
    ) =>
      stackScreens
        .get(routeKey)
        ?.onScreenInsetsChange?.(event({routeKey, ...size, insets, ...extra})),
    tabs,
    tabScreen: routeKey => tabScreens.get(routeKey),
    tabScreenInsets: (
      routeKey,
      insets,
      size = {width: 390, height: 844},
      extra = {},
    ) =>
      tabScreens
        .get(routeKey)
        ?.onScreenInsetsChange?.(event({routeKey, ...size, insets, ...extra})),
    selectTab: (routeKey, navigatorKey) => {
      const host = tabs(navigatorKey);
      host?.onTabSelect?.(
        event({
          navigatorKey: host.navigatorKey,
          routeKey,
          reselected: host.selectedRouteKey === routeKey,
        }),
      );
    },
    longPressTab: (routeKey, navigatorKey) => {
      const host = tabs(navigatorKey);
      host?.onTabLongPress?.(
        event({navigatorKey: host.navigatorKey, routeKey}),
      );
    },
    restore: () => {
      // The stand-ins these replaced come back (nested installs, jest-setup's defaults under a suite's own); with none,
      // the binary's hosts.
      setNavigationHostViewsForTesting(replaced);
      if (replaced === undefined) {
        HOST_NAMES.forEach(name =>
          setViewRegisteredForTesting(name, undefined),
        );
      }
    },
  };
}
