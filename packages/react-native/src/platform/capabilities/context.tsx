// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * AstryxCapabilitiesProvider: the library's platform preferences, read by the hooks the components use. The components
 * call the platform package's objects and views directly (`AstryxHaptics`, `AstryxClipboard`, `SymbolView`, …); what
 * the provider holds is what an app chooses about them:
 *
 *   <AstryxCapabilitiesProvider iconSource="platform" surfaceMaterial="material" nativePresentation="all">
 *
 * - `isPlatformEnabled` (default true): `false` makes every component take its JavaScript fallback as if the platform
 *   were absent — drawn haptics-free controls, mask icons, token fills, no copy affordances, no native controls,
 *   pickers, gestures, media or web view (PasteButton's fallback still reads the clipboard on the person's tap). The doc site's Labs "Off" choice; also a kill switch for a release.
 * - `haptics` (default true): `false` turns every haptic moment off (kiosks, policies).
 * - `iconSource`, `surfaceMaterial`: how Icon and the floating surfaces draw (types.ts).
 * - `nativePresentation`: the subtree's default for an omitted `presentation` on inline controls (platform/presentation):
 *   `'all'`, `'none'` or a map such as `{Button: 'adaptive-native', TextInput: 'native'}`; a nested map adds to its parent's.
 * - `onHaptic`: called with each haptic event the library sends to the platform (a call log; a simulator plays nothing).
 *
 * Nestable: a nested provider inherits every prop it does not set, so a screen can turn haptics off or switch the icon
 * source for its subtree. Without a provider: platform on, haptics on, theme icons, opaque surfaces, each control's own
 * presentation default.
 *
 * `capabilities` (the engine set of the first build) is accepted for one build: `null` means `isPlatformEnabled={false}`;
 * an object is ignored with one development warning (the library calls the platform's objects itself now).
 */
import React from 'react';
import {
  DEFAULT_NATIVE_PRESENTATION,
  mergeNativePresentation,
  type NativePresentationState,
} from '../presentation/state';
import type {NativePresentationPreference} from '../presentation/controls';
import type {
  HapticEvent,
  IconSource,
  IconSourcePreference,
  SurfaceMaterial,
} from './types';
import {reportUnsupportedNames} from '../../../platform/src/unsupportedNames';

export interface CapabilitiesState {
  /** `false`: every component takes its JavaScript fallback; the platform's objects are not called. */
  readonly isPlatformEnabled: boolean;
  /** Global haptics switch (`isHapticsEnabled={false}` turns every moment off). */
  readonly isHapticsEnabled: boolean;
  readonly iconSource: IconSourcePreference;
  readonly surfaceMaterial: SurfaceMaterial;
  /**
   * Whether an app set `surfaceMaterial` on this provider or a parent: the overlay surfaces (menus, popovers, sheets,
   * dialogs) take the platform's glass on iOS 26+ unless an app said `surfaceMaterial="opaque"` (useOverlayMaterial).
   */
  readonly isSurfaceMaterialSet?: boolean;
  /** Inline controls' default for an omitted `presentation`, after nesting (platform/presentation/state.ts). */
  readonly nativePresentation: NativePresentationState;
  /** Each haptic event the library sends to the platform (undefined: nobody listens). */
  readonly onHaptic: ((event: HapticEvent) => void) | undefined;
}

export const DEFAULT_CAPABILITIES_STATE: CapabilitiesState = Object.freeze({
  isPlatformEnabled: true,
  isHapticsEnabled: true,
  iconSource: 'theme',
  surfaceMaterial: 'opaque',
  nativePresentation: DEFAULT_NATIVE_PRESENTATION,
  onHaptic: undefined,
});

export const CapabilitiesContext = React.createContext<CapabilitiesState>(
  DEFAULT_CAPABILITIES_STATE,
);
CapabilitiesContext.displayName = 'AstryxCapabilitiesContext';

export interface AstryxCapabilitiesProviderProps {
  /** `false`: every component takes its JavaScript fallback (the Labs "Off" choice). Default: true. */
  isPlatformEnabled?: boolean;
  /** `false` turns every haptic moment off (kiosks, policies). Default: on (the system setting still governs). */
  isHapticsEnabled?: boolean;
  /** Glyph source for Icon: `theme` (PNG masks, default) or `platform`; a function picks per theme name. */
  iconSource?: IconSourcePreference;
  /** Paint of the library's floating surfaces: `opaque` (default), `translucent` or `material`. */
  surfaceMaterial?: SurfaceMaterial;
  /**
   * The presentation of inline controls that omit `presentation`: `'all'` (every control `adaptive-native`: the OS
   * control where a host exists), `'none'` (every control `default`), or a map (`{Button: 'adaptive-native', TextInput:
   * 'native', DateInput: 'adaptive-native'}`). Default: each component's own default (`default` for Button and TextInput).
   */
  nativePresentation?: NativePresentationPreference;
  /** Called with each haptic event the library sends to the platform (the doc site's call log). */
  onHaptic?: (event: HapticEvent) => void;
  children?: React.ReactNode;
}

let warnedCapabilities = false;

/** Test seam: let the `capabilities` prop warn again. */
export function resetCapabilitiesWarning(): void {
  warnedCapabilities = false;
}

export function AstryxCapabilitiesProvider(
  props: AstryxCapabilitiesProviderProps,
): React.JSX.Element {
  reportUnsupportedNames('AstryxCapabilitiesProviderProps', props);
  const {
    isPlatformEnabled,
    isHapticsEnabled,
    iconSource,
    surfaceMaterial,
    nativePresentation,
    onHaptic,
    children,
  } = props;
  const parent = React.useContext(CapabilitiesContext);
  let hapticsEnabled = isHapticsEnabled;
  // A map literal is a new object each render; its content is what matters.
  const presentationKey =
    typeof nativePresentation === 'object'
      ? JSON.stringify(nativePresentation)
      : nativePresentation;
  const merged = React.useMemo(
    () =>
      mergeNativePresentation(
        parent.nativePresentation,
        presentationKey === undefined ||
          presentationKey === 'all' ||
          presentationKey === 'none'
          ? presentationKey
          : (JSON.parse(presentationKey) as NativePresentationPreference),
      ),
    [parent.nativePresentation, presentationKey],
  );
  let platformEnabled = isPlatformEnabled;
  const value = React.useMemo<CapabilitiesState>(() => {
    const nextHaptics = hapticsEnabled ?? parent.isHapticsEnabled;
    return {
      isPlatformEnabled: platformEnabled ?? parent.isPlatformEnabled,
      isHapticsEnabled: nextHaptics,
      iconSource: iconSource ?? parent.iconSource,
      surfaceMaterial: surfaceMaterial ?? parent.surfaceMaterial,
      isSurfaceMaterialSet:
        surfaceMaterial !== undefined || parent.isSurfaceMaterialSet === true,
      nativePresentation: merged,
      onHaptic: onHaptic ?? parent.onHaptic,
    };
  }, [
    platformEnabled,
    hapticsEnabled,
    iconSource,
    surfaceMaterial,
    merged,
    onHaptic,
    parent,
  ]);
  return (
    <CapabilitiesContext.Provider value={value}>
      {children}
    </CapabilitiesContext.Provider>
  );
}

export function useCapabilities(): CapabilitiesState {
  return React.useContext(CapabilitiesContext);
}

/** Whether the components in this subtree call the platform at all (the provider's `isPlatformEnabled`). */
export function usePlatformEnabled(): boolean {
  return React.useContext(CapabilitiesContext).isPlatformEnabled;
}

/** Calls a platform probe; a probe that throws counts as unavailable (the platform must never take the app down). */
export function probe(isAvailable: () => boolean): boolean {
  try {
    return isAvailable();
  } catch {
    return false;
  }
}

/** The icon source for a theme under a preference. */
export function iconSourceFor(
  preference: IconSourcePreference,
  themeName: string,
): IconSource {
  return typeof preference === 'function' ? preference(themeName) : preference;
}
