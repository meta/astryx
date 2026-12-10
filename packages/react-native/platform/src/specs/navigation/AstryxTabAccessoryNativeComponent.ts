// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for the tabs host's bottom accessory (ios/navigation/AstryxTabAccessoryView.mm), the navigation design §3.4
 * and the host contract §3.6: a child of `AstryxTabsHost` (at most one). iOS 26: the content of a `UITabAccessory`
 * (above the tab bar, inline beside it when the bar minimizes; UIKit's layout). Below 26: a docked view above the tab
 * bar, whose height the tabs' safe area includes. The subtree lays out at the accessory's size (root-kind shadow node,
 * size as state).
 *
 * Prop `isChromeHidden` (revision 4, iOS 26): hides UIKit's own glass around the content (the accessory's platter and
 * its press bloom) while true. UIKit has no public way to hide only that chrome, so the host removes the bottom
 * accessory and keeps the same content view instance on screen, in the tab bar controller's view at the frame it had
 * (touches and a drag in progress continue: the view never leaves the window); the tabs keep their bottom safe area.
 * false puts the same content view back in a new UITabAccessory, without animation. Below 26 and on Android (no system
 * chrome around the docked view) it changes nothing.
 *
 * Event: `onTabAccessoryPlacementChange {placement}` — `expanded` (above the bar) or `inline` (beside the minimized bar),
 * from the tab accessory environment trait; once when the accessory is first laid out, then on every change.
 *
 * Owner: @astryxdesign/react-native. Platforms: iOS, Android. Since: 2026-11-10. Stability:
 * exploration.
 * Version history: 1 — initial.
 */
import {codegenNativeComponent} from 'react-native';
import type {CodegenTypes, HostComponent, ViewProps} from 'react-native';

export type TabAccessoryPlacementEvent = Readonly<{
  placement: 'expanded' | 'inline';
}>;

export interface NativeProps extends ViewProps {
  /** Revision 4 (iOS 26): hide the accessory's system platter and press bloom, keeping the content view mounted. */
  isChromeHidden?: CodegenTypes.WithDefault<boolean, false>;
  onTabAccessoryPlacementChange?: CodegenTypes.DirectEventHandler<TabAccessoryPlacementEvent>;
}

/** This view's behaviour revision: the latest entry of the version history above (contracts.json reads it; the native revision tables agree). */
export const REVISION = 1;

export default codegenNativeComponent<NativeProps>('AstryxTabAccessory', {
  interfaceOnly: true,
}) as HostComponent<NativeProps>;
