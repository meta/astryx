// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for the iOS tabs host (ios/navigation/AstryxTabsHostView.mm), the navigation design §3.4 and the host contract
 * §3.6. The host owns a UITabBarController, a child view controller of the nearest view controller above it (as the
 * stack host); each `AstryxTabScreen` child is one tab (iOS 18+: a `UITab`, or a `UISearchTab` for `tabBarRole:
 * 'search'`; below 18: a view controller with a `UITabBarItem`), and at most one `AstryxTabAccessory` child is the
 * bottom accessory (iOS 26 `UITabAccessory`; a docked view below 26).
 * - `navigatorKey`: the router's navigator key, carried by every event.
 * - `selectedRouteKey`: the selected tab's route key. The host applies it when it changes (never on an unrelated prop
 *   update, so a native selection the router has not answered yet is not undone).
 * - `selectionNonce`: bumped by the router to re-assert `selectedRouteKey` when it did not follow a native selection;
 *   the host re-applies the selection whenever it changes.
 * - `tabBarMinimizeBehavior` (iOS 26: `automatic` | `never` | `onScrollDown` | `onScrollUp`, reading the selected tab's
 *   scroll target), `tabBarControllerMode` (iOS 18: `automatic` | `tabBar` | `tabSidebar`, the iPad sidebar),
 *   `tabBarHidden`, `tabBarActiveTintColor`, `tabBarInactiveTintColor`: the options of those names.
 * - `colorScheme` sets the tab bar controller's interface style (`unspecified` follows the system): the tab bar's system
 *   material, the accessory and every tab's controllers follow it. The router sets it from the theme (dark when the page
 *   fill is dark).
 *
 * Events: `onTabSelect {navigatorKey, routeKey, reselected}` — a native selection (`reselected`: the selected tab was
 * tapped again). The host owns a re-select (the router must not pop for a system tab bar): unless the tab's
 * `tabBarRepeatedPressBehavior` is `none` (which suppresses both), a tab whose stack is deeper than its root pops it to
 * the root natively when that stack host's `popToRootEnabled` allows it (reported by the stack host as `onNativePop`),
 * otherwise the stack host reports `onBackPrevented` with `source: 'reselect'`; a tab at its root (or without a stack)
 * scrolls its scroll target to the top. `onTabSelect {reselected: true}` is emitted either way. A tab with `tabBarSelectionEnabled: false` is never selected
 * natively, but its tap is still reported (`reselected: false`) so `tabPress` fires; the router must not follow it.
 * `onTabLongPress {navigatorKey, routeKey}` — a long press on a tab's button; also reported by the "Hold" VoiceOver custom
 *   action the iOS host installs on each tab button element (XCTest-covered; not yet verified with VoiceOver on a
 *   device) and by TalkBack's long-click action on the Android host's long-clickable item.
 *
 * Cross-host: a stack screen inside a tab with `hidesTabBarWhenPushed` (AstryxStackScreen revision 11) sets UIKit's
 * `hidesBottomBarWhenPushed` on its controller; the tab bar here slides away with that push and back on its pop through
 * UIKit alone — this host has no prop or revision for it.
 *
 * Cross-host (a stack screen's `appearance`, AstryxStackScreen; no prop here, an addition carried by AstryxStackScreen's
 * named contract feature `screen-appearance`): the tab bar follows the selected stack's top screen's `appearance` — while that screen
 * sets one, the bar is in it instead of `colorScheme`, switching inside the stack's push and pop transitions (and on a
 * tab selection), with a cancelled interactive back leaving it in the top screen's. iOS: the tab bar controller's
 * interface style follows the screen inside the transition (its items' colours cross-fade with it; iOS 26's Liquid
 * Glass then eases its material to the content under it), while each tab's own controllers keep the host's style.
 *
 * Owner: @astryxdesign/react-native. Platforms: iOS, Android. Since: 2026-11-10. Stability:
 * exploration.
 * Version history: 1 — initial.
 */
import {codegenNativeComponent} from 'react-native';
import type {
  CodegenTypes,
  ColorValue,
  HostComponent,
  ViewProps,
} from 'react-native';

export type TabSelectEvent = Readonly<{
  navigatorKey: string;
  routeKey: string;
  reselected: boolean;
}>;
export type TabLongPressEvent = Readonly<{
  navigatorKey: string;
  routeKey: string;
}>;

export interface NativeProps extends ViewProps {
  navigatorKey?: string;
  selectedRouteKey?: string;
  selectionNonce?: CodegenTypes.WithDefault<CodegenTypes.Int32, 0>;
  tabBarMinimizeBehavior?: CodegenTypes.WithDefault<
    'automatic' | 'never' | 'onScrollDown' | 'onScrollUp',
    'automatic'
  >;
  tabBarControllerMode?: CodegenTypes.WithDefault<
    'automatic' | 'tabBar' | 'tabSidebar',
    'automatic'
  >;
  tabBarHidden?: CodegenTypes.WithDefault<boolean, false>;
  tabBarActiveTintColor?: ColorValue;
  tabBarInactiveTintColor?: ColorValue;
  /** Revision 5 (Android): the bar's surface; iOS keeps the system material. */
  tabBarBackgroundColor?: ColorValue;
  /** Revision 5 (Android): the selected destination's indicator pill. */
  tabBarActiveIndicatorColor?: ColorValue;
  colorScheme?: CodegenTypes.WithDefault<
    'unspecified' | 'light' | 'dark',
    'unspecified'
  >;
  onTabSelect?: CodegenTypes.DirectEventHandler<TabSelectEvent>;
  onTabLongPress?: CodegenTypes.DirectEventHandler<TabLongPressEvent>;
}

/** This view's behaviour revision: the latest entry of the version history above (contracts.json reads it; the native revision tables agree). */
export const REVISION = 1;

export default codegenNativeComponent<NativeProps>(
  'AstryxTabsHost',
) as HostComponent<NativeProps>;
