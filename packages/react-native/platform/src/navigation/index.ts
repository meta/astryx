// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The navigation capability's entry (`platform/src/navigation`; re-exported from `@astryxdesign/react-native/host`, as the
 * `./navigation` subpath is the library's router) — the native navigation hosts' JavaScript faces (the navigation
 * design §3.6 host contract, rev 7.1): `AstryxStackHost`/`AstryxStackScreen`, `AstryxTabsHost`/`AstryxTabScreen`/
 * `AstryxTabAccessory`. For router authors (the library's `/navigation` navigators); never an app import. Experimental.
 *
 * The stack and tabs hosts' views are the codegen components of src/specs/navigation (native code in ios/navigation
 * and android/src/navigation, linked with core in every app), each returned only when the binary registers it (a
 * binary built before the package linked them with core does not). Names and the capability
 * hint are in `/host`, the test seam in `/testing`. The props below are the contract the codegen specs
 * implement (the specs carry the same names and defaults).
 *
 * Contract rules (§3.6): props use the option names where the concept is identical, booleans are positive, events are
 * `on*`. A route the router removed stays mounted with `active: false` until the host reports `onScreenDismissed`.
 * The back button and the VoiceOver escape show iff host depth > 1; they pop iff `canPop`, otherwise they report
 * `onBackPrevented`. The pop recognizers run iff depth > 1 AND `swipeEnabled` AND the top screen's `gestureEnabled`;
 * Android's native back iff depth > 1 AND `backEnabled`.
 */
export {
  isHeaderSlotHosted,
  isStackHostAvailable,
  isTabsHostAvailable,
  stackHostViews,
  tabsHostViews,
} from './hostViews';
export type {
  AstryxMenuSpec,
  AstryxMenuSpecRow,
  NavigationHostsApi,
  StackHeaderSlotNativeProps,
  NavigationIcon,
  NativeBarItem,
  NativeSearchBarOptions,
  NativeTitleStyle,
  ScrollEdgeEffect,
  ScreenInsetsEvent,
  VerticalBarEdge,
  NativeEvent,
  StackHostNativeProps,
  StackScreenNativeProps,
  TabsHostNativeProps,
  TabScreenNativeProps,
  TabAccessoryNativeProps,
  StackHostViews,
  TabsHostViews,
} from './types';
