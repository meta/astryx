// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The navigation hosts' views (`platform/src/navigation`'s runtime half): each one is returned only when the binary
 * registers it (the `navigation` capability is linked), or the test override when one is set.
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
  if (navigationHostOverrides.stack !== undefined) {
    return navigationHostOverrides.stack;
  }
  if (!isStackHostAvailable()) {
    return null;
  }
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
  if (navigationHostOverrides.tabs !== undefined) {
    return navigationHostOverrides.tabs;
  }
  if (!isTabsHostAvailable()) {
    return null;
  }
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
