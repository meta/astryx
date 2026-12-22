// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The platform's native hosts under the library's seams, in one provider: the gesture owner (library drags keep their
 * touches against the iOS 26+ content pop), the library's platform preferences (`AstryxCapabilitiesProvider`: the
 * platform switch, haptics, icon source, surface material, native presentation, the haptic call log), the
 * presentation host (UIKit sheets and popovers), the system menu (UIMenu with the Astryx icon table) and the action
 * sheet. `AstryxAppRoot` renders it by default; a tree that mounts `AstryxProvider` itself adds it where the native
 * hosts should take over. Every host is replaceable or removable (`null`: the library draws), and where the native
 * views are absent each reports unavailable and the library draws anyway, so this is safe in Jest, on the web and in
 * an app without the pod. The components call the platform's objects and views themselves (`AstryxHaptics`,
 * `SymbolView`, the controls package, …); `isPlatformEnabled={false}` makes every one of them take its fallback.
 *
 */
import React from 'react';
import {nativeActionSheet} from '../../../platform/src/actionSheet/NativeActionSheet';
import {nativePresentationHost} from '../../../platform/src/presentation/NativePresentationHost';
import type {
  ActionSheetHost,
  PresentationHost,
  SystemMenuHost,
} from '../../../platform/src/index';
import {ActionSheetProvider} from '../actionSheet';
import {AstryxCapabilitiesProvider} from '../capabilities/context';
import type {
  HapticEvent,
  IconSourcePreference,
  SurfaceMaterial,
} from '../capabilities/types';
import type {NativePresentationPreference} from '../presentation/controls';
import {PresentationHostProvider} from '../presentationHost';
import {SystemMenuProvider} from '../systemMenu';
import {NativeGestureOwnerProvider} from './NativeGestureOwnerProvider';
import {astryxSystemMenuHost} from './systemMenuHost';
import {reportUnknownProps} from '../../../platform/src/warnings';

export interface NativeHostsProviderProps {
  /** `false`: every component takes its JavaScript fallback as if the platform were absent. Default: true. */
  isPlatformEnabled?: boolean;
  /** `false` turns every haptic moment off. */
  isHapticsEnabled?: boolean;
  /** Icon glyph source (`theme` masks or `platform` symbols). */
  iconSource?: IconSourcePreference;
  /** Paint of the library's floating surfaces. */
  surfaceMaterial?: SurfaceMaterial;
  /** Inline controls' presentation when they omit it: `'all'`, `'none'` or a map (`{Button: 'adaptive-native'}`). */
  nativePresentation?: NativePresentationPreference;
  /** Called with each haptic event the library sends to the platform (a call log). */
  onHaptic?: (event: HapticEvent) => void;
  /** Presentation host. Default: the platform's; `null`: the library draws every surface. */
  presentationHost?: PresentationHost | null;
  /** System menu host. Default: the platform's with the Astryx icon table; `null`: the library draws every menu. */
  systemMenuHost?: SystemMenuHost | null;
  /** Action sheet host. Default: the platform's; `null`: ActionSheet always draws. */
  actionSheetHost?: ActionSheetHost | null;
  children?: React.ReactNode;
}

export function NativeHostsProvider(
  props: NativeHostsProviderProps,
): React.JSX.Element {
  if (__DEV__) {
    reportUnknownProps('NativeHostsProvider', props);
  }
  return NativeHostsProviderContent(props);
}

/**
 * @internal NativeHostsProvider without the unknown-props check: for AstryxAppRoot, which checks its `nativeHosts`
 * under its own name first.
 */
export function NativeHostsProviderContent(
  props: NativeHostsProviderProps,
): React.JSX.Element {
  const {
    isPlatformEnabled,
    isHapticsEnabled,
    iconSource,
    surfaceMaterial,
    nativePresentation,
    onHaptic,
    presentationHost = nativePresentationHost,
    systemMenuHost,
    actionSheetHost,
    children,
  } = props;
  let menuHost = systemMenuHost;
  let sheetHost = actionSheetHost;
  let hapticsEnabled = isHapticsEnabled;
  if (menuHost === undefined) {
    menuHost = astryxSystemMenuHost;
  }
  if (sheetHost === undefined) {
    sheetHost = nativeActionSheet;
  }
  return (
    <NativeGestureOwnerProvider>
      <AstryxCapabilitiesProvider
        {...(isPlatformEnabled !== undefined ? {isPlatformEnabled} : null)}
        {...(hapticsEnabled !== undefined
          ? {isHapticsEnabled: hapticsEnabled}
          : null)}
        {...(iconSource !== undefined ? {iconSource} : null)}
        {...(surfaceMaterial !== undefined ? {surfaceMaterial} : null)}
        {...(nativePresentation !== undefined ? {nativePresentation} : null)}
        {...(onHaptic !== undefined ? {onHaptic} : null)}>
        <PresentationHostProvider host={presentationHost}>
          <SystemMenuProvider host={menuHost}>
            <ActionSheetProvider host={sheetHost}>
              {children}
            </ActionSheetProvider>
          </SystemMenuProvider>
        </PresentationHostProvider>
      </AstryxCapabilitiesProvider>
    </NativeGestureOwnerProvider>
  );
}
