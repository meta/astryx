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
 * Before W1 this component was the platform package's `AstryxNativeProvider`; that name stays there as a deprecated
 * pass-through for one build.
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

export interface NativeHostsProviderProps {
  /** `false`: every component takes its JavaScript fallback as if the platform were absent. Default: true. */
  isPlatformEnabled?: boolean;
  /** `false` turns every haptic moment off. */
  isHapticsEnabled?: boolean;
  /** @deprecated Use `isHapticsEnabled`. Removed in 0.8.0. */
  haptics?: boolean;
  /** Icon glyph source (`theme` masks or `platform` symbols). */
  iconSource?: IconSourcePreference;
  /** Paint of the library's floating surfaces. */
  surfaceMaterial?: SurfaceMaterial;
  /** Inline controls' presentation when they omit it: `'all'`, `'none'` or a map (`{Button: 'adaptive-native'}`). */
  nativePresentation?: NativePresentationPreference;
  /** Called with each haptic event the library sends to the platform (a call log). */
  onHaptic?: (event: HapticEvent) => void;
  /** @deprecated The first build's engine set: `null` is `isPlatformEnabled={false}`; an object is ignored (one development warning). Removed in 0.8.0. */
  capabilities?: object | null;
  /** Presentation host. Default: the platform's; `null`: the library draws every surface. */
  presentationHost?: PresentationHost | null;
  /** System menu host. Default: the platform's with the Astryx icon table; `null`: the library draws every menu. */
  systemMenuHost?: SystemMenuHost | null;
  /** Action sheet host. Default: the platform's; `null`: ActionSheet always draws. */
  actionSheetHost?: ActionSheetHost | null;
  /** @deprecated Use `systemMenuHost`. Removed in 0.8.0. */
  systemMenu?: SystemMenuHost | null;
  /** @deprecated Use `actionSheetHost`. Removed in 0.8.0. */
  actionSheet?: ActionSheetHost | null;
  children?: React.ReactNode;
}

export function NativeHostsProvider({
  isPlatformEnabled,
  isHapticsEnabled,
  haptics,
  iconSource,
  surfaceMaterial,
  nativePresentation,
  onHaptic,
  capabilities,
  presentationHost = nativePresentationHost,
  systemMenuHost,
  actionSheetHost,
  systemMenu,
  actionSheet,
  children,
}: NativeHostsProviderProps): React.JSX.Element {
  // The first build's names map onto the current ones for one build; a current name given wins.
  const menuHost =
    systemMenuHost !== undefined
      ? systemMenuHost
      : systemMenu !== undefined
        ? systemMenu
        : astryxSystemMenuHost;
  const sheetHost =
    actionSheetHost !== undefined
      ? actionSheetHost
      : actionSheet !== undefined
        ? actionSheet
        : nativeActionSheet;
  const hapticsEnabled = isHapticsEnabled ?? haptics;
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
        {...(onHaptic !== undefined ? {onHaptic} : null)}
        {...(capabilities !== undefined ? {capabilities} : null)}>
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

/** @deprecated The first build's name; use `NativeHostsProvider` (or let `AstryxAppRoot` render it) — keep this import: the platform layer's `AstryxNativeProvider` renders its children only. Removed in 0.8.0. */
export const AstryxNativeProvider = NativeHostsProvider;
/** @deprecated The first build's props name; use `NativeHostsProviderProps`. Removed in 0.8.0. */
export type AstryxNativeProviderProps = NativeHostsProviderProps;

/** @deprecated `AstryxAppRoot` renders the hosts itself; this slot renders them for an older app root. Removed in 0.8.0. */
export function AstryxNativeRoot({
  children,
}: {
  children?: React.ReactNode;
}): React.JSX.Element {
  return <NativeHostsProvider>{children}</NativeHostsProvider>;
}

/** @deprecated Pass the options to `AstryxAppRoot` (`nativeHosts`) instead. Removed in 0.8.0. */
export function createAstryxNativeRoot(
  options: Omit<NativeHostsProviderProps, 'children'>,
): React.ComponentType<{children?: React.ReactNode}> {
  function AstryxNativeRootWithOptions({
    children,
  }: {
    children?: React.ReactNode;
  }): React.JSX.Element {
    return <NativeHostsProvider {...options}>{children}</NativeHostsProvider>;
  }
  return AstryxNativeRootWithOptions;
}
