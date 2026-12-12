// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The navigation capability's entry (`platform/src/navigation`; re-exported from `@astryxdesign/react-native/host`, as the
 * `./navigation` subpath is the library's router) — the native navigation hosts' JavaScript faces (the navigation
 * design §3.6 host contract, rev 7.1): `AstryxStackHost`/`AstryxStackScreen`, `AstryxTabsHost`/`AstryxTabScreen`/
 * `AstryxTabAccessory`. For router authors (the library's `/navigation` navigators); never an app import. Experimental.
 *
 * Lanes L1a/L2: the stack and tabs hosts' views are the codegen components of src/specs/navigation (native code in
 * ios/navigation, the `AstryxPlatform/Navigation` subspec; iOS only so far), each returned only when the binary
 * registers it (the `navigation` capability is linked). Names and the capability
 * hint are in `/host`, the test seam in `/testing`. The props below are the contract the codegen specs
 * implement (the specs carry the same names and defaults).
 *
 * Contract rules (§3.6): props use the option names where the concept is identical, booleans are positive, events are
 * `on*`. A route the router removed stays mounted with `active: false` until the host reports `onScreenDismissed`.
 * The back button and the VoiceOver escape show iff host depth > 1; they pop iff `canPop`, otherwise they report
 * `onBackPrevented`. The pop recognizers run iff depth > 1 AND `swipeEnabled` AND the top screen's `gestureEnabled`;
 * Android's native back iff depth > 1 AND `backEnabled`.
 */
import React from 'react';
import type {HostComponent} from 'react-native';
import {AstryxPlatform} from '../platform';
import {AstryxPlatformInfo} from '../platformInfo/platformInfo';
import NativeStackHost from '../specs/navigation/AstryxStackHostNativeComponent';
import NativeStackScreen from '../specs/navigation/AstryxStackScreenNativeComponent';
import NativeHeaderSlot from '../specs/navigation/AstryxHeaderSlotNativeComponent';
import NativeTabsHost from '../specs/navigation/AstryxTabsHostNativeComponent';
import NativeTabScreen from '../specs/navigation/AstryxTabScreenNativeComponent';
import NativeTabAccessory from '../specs/navigation/AstryxTabAccessoryNativeComponent';

import {
  HEADER_SLOT_NAME,
  STACK_HOST_NAME,
  STACK_SCREEN_NAME,
  TAB_ACCESSORY_NAME,
  TAB_SCREEN_NAME,
  TABS_HOST_NAME,
} from './names';
import {navigationHostOverrides} from '../overrides/navigationHosts';
import type {
  StackHeaderSlotNativeProps,
  StackHostNativeProps,
  StackHostViews,
  StackScreenNativeProps,
  TabAccessoryNativeProps,
  TabScreenNativeProps,
  TabsHostNativeProps,
  TabsHostViews,
} from './types';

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

const NativeScreen = NativeStackScreen as unknown as React.ComponentType<
  StackScreenNativeProps & {hasHeaderBackTitle?: boolean}
>;

/**
 * The stack screen: the codegen view, plus `hasHeaderBackTitle` — codegen strings cannot be null, so "no back title
 * (UIKit's default)" and "'' (the chevron only)" are told apart here.
 */
function StackScreen(props: StackScreenNativeProps): React.JSX.Element {
  return React.createElement(NativeScreen, {
    ...props,
    hasHeaderBackTitle:
      props.headerBackTitle !== undefined && props.headerBackTitle !== null,
  });
}

/** Whether this binary has the native stack host (the `navigation` capability is linked). */
export function isStackHostAvailable(): boolean {
  return (
    AstryxPlatform.isRegistered(STACK_HOST_NAME) &&
    AstryxPlatform.isRegistered(STACK_SCREEN_NAME)
  );
}

export function isTabsHostAvailable(): boolean {
  return (
    AstryxPlatform.isRegistered(TABS_HOST_NAME) &&
    AstryxPlatform.isRegistered(TAB_SCREEN_NAME)
  );
}

/** Whether this binary's navigation bar hosts header slots (AstryxHeaderSlot revision 2). */
export function isHeaderSlotHosted(): boolean {
  return (
    AstryxPlatform.isRegistered(HEADER_SLOT_NAME) &&
    AstryxPlatformInfo.hasComponentRevision(HEADER_SLOT_NAME, 2)
  );
}

/** The stack host's views, or null when the binary lacks them. */
export function stackHostViews(): StackHostViews | null {
  if (navigationHostOverrides.stack !== undefined)
    return navigationHostOverrides.stack;
  if (!isStackHostAvailable()) return null;
  // The codegen components under the contract's prop types (the specs' NativeProps carry the same names; the contract
  // types are narrower — enums, required keys — for the router).
  return {
    Host: NativeStackHost as unknown as HostComponent<StackHostNativeProps>,
    Screen: StackScreen,
    // Revision 2 hosts the slots in the bar; a revision-1 binary registers the view but shows nothing.
    HeaderSlot: isHeaderSlotHosted()
      ? (NativeHeaderSlot as unknown as HostComponent<StackHeaderSlotNativeProps>)
      : null,
  };
}

/** A binary with the tabs host but without the accessory view: the accessory shows nothing. */
function AbsentAccessory(_props: TabAccessoryNativeProps): null {
  return null;
}

/** The tabs host's views, or null when the binary lacks them. */
export function tabsHostViews(): TabsHostViews | null {
  if (navigationHostOverrides.tabs !== undefined)
    return navigationHostOverrides.tabs;
  if (!isTabsHostAvailable()) return null;
  // The accessory is part of the same binary as the tabs host (one subspec); it is checked anyway, and a binary without
  // it renders the accessory's subtree nowhere rather than failing.
  return {
    Host: NativeTabsHost as unknown as HostComponent<TabsHostNativeProps>,
    Screen: NativeTabScreen as unknown as HostComponent<TabScreenNativeProps>,
    Accessory: AstryxPlatform.isRegistered(TAB_ACCESSORY_NAME)
      ? (NativeTabAccessory as unknown as HostComponent<TabAccessoryNativeProps>)
      : AbsentAccessory,
  };
}
