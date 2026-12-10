// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `usePlatformStatus()`: every platform object's `isAvailable()`/`version()` and every platform view's registration
 * probe, under the provider's preferences (`enabled`), for a status page (the doc site's Labs → Platform status) or an
 * app's diagnostics. Core's objects and views are read directly; the capabilities' through
 * `AstryxPlatform.capability(name)`; `linkState` says whether the app opted a capability's native code in. Read once per render of
 * the caller (the probes are cached by the platform); it is not a subscription.
 */
import React from 'react';
import {Platform} from 'react-native';
import {AstryxClientIdentity} from '../../../platform/src/identity/identity';
import {AstryxClipboard} from '../../../platform/src/clipboard/clipboard';
import {AstryxCookies} from '../../../platform/src/network/cookies';
import {AstryxFilePicker} from '../../../platform/src/filePicker/filePicker';
import {AstryxFiles} from '../../../platform/src/storage/files';
import {AstryxHaptics} from '../../../platform/src/haptics/haptics';
import {AstryxNetwork} from '../../../platform/src/network/network';
import {AstryxPermissions} from '../../../platform/src/permissions/permissions';
import {AstryxPlatform} from '../../../platform/src/platform';
import {
  AstryxSecureStorage,
  AstryxStorage,
} from '../../../platform/src/storage/storage';
import {AstryxSafeArea} from '../../../platform/src/safeArea/safeArea';
import {isNativeGlassViewAvailable} from '../../../platform/src/material/NativeGlassView';
import {isMaterialViewAvailable} from '../../../platform/src/material/MaterialView';
import {isNativeScrollEdgeViewAvailable} from '../../../platform/src/material/NativeScrollEdgeView';
import {isSafeAreaProviderAvailable} from '../../../platform/src/safeArea/SafeAreaProvider';
import {isSafeAreaViewAvailable} from '../../../platform/src/safeArea/SafeAreaView';
import {isSymbolViewAvailable} from '../../../platform/src/symbols/SymbolView';
import type {AstryxCapability} from '../../../platform/src/index';
import {isNativeGestureAvailable} from '../gestures/native';
import {
  datePickerVersion,
  isDatePickerAvailable,
  isNativeControlAvailable,
} from '../hosts/controls';
import {mediaPackage, videoViewAvailable} from '../media/native';
import {probe, useCapabilities, type CapabilitiesState} from './context';
import {
  PLATFORM_STATUS_NAMES,
  type CapabilityName,
  type CapabilityStatus,
  type PlatformStatus,
  type PlatformStatusName,
} from './types';
import {webPackage, webViewAvailable} from './useWebView';
import {nativeAuthSession} from './useAuthSession';

type Probe = {readonly available: boolean; readonly version: number | null};

/** The capability whose native code each name needs; core's names are absent. */
const STATUS_CAPABILITY: Partial<
  Record<PlatformStatusName, 'camera' | 'pdf' | 'media' | 'web' | 'controls'>
> = {
  barcode: 'camera',
  camera: 'camera',
  pdfView: 'pdf',
  audio: 'media',
  video: 'media',
  webView: 'web',
  authSession: 'web',
  nativeButton: 'controls',
  nativeTextField: 'controls',
  datePicker: 'controls',
  swipeRow: 'controls',
  dragSnap: 'controls',
  zoomPager: 'controls',
};

/** `name`'s native code in this binary (see `PlatformStatus.linkState`). */
function linkStateOf(name: PlatformStatusName): PlatformStatus['linkState'] {
  try {
    return AstryxPlatform.linkState(STATUS_CAPABILITY[name] ?? 'core');
  } catch {
    return 'no-module';
  }
}

function object(capability: AstryxCapability | null | undefined): Probe {
  if (!capability) return {available: false, version: null};
  const available = probe(() => capability.isAvailable());
  let version: number | null = null;
  try {
    version = capability.version();
  } catch {
    version = null;
  }
  return {available, version};
}

function view(
  isAvailable: () => boolean,
  version: () => number | null = () => null,
): Probe {
  const available = probe(isAvailable);
  let revision: number | null = null;
  try {
    revision = version();
  } catch {
    revision = null;
  }
  return {available, version: revision};
}

/** Every platform object's and view's probe, before the provider's preferences. */
export function probePlatform(): Readonly<Record<PlatformStatusName, Probe>> {
  const media = mediaPackage();
  const web = webPackage();
  return {
    haptics: object(AstryxHaptics),
    clipboard: object(AstryxClipboard),
    symbols: view(isSymbolViewAvailable),
    material: view(isMaterialViewAvailable),
    scrollEdge: view(isNativeScrollEdgeViewAvailable),
    // The glass view: content inside the glass, where it draws (iOS; Android registers a plain view group).
    glass: view(() => Platform.OS === 'ios' && isNativeGlassViewAvailable()),
    filePicker: object(AstryxFilePicker),
    storage: object(AstryxStorage),
    secureStorage: object(AstryxSecureStorage),
    files: object(AstryxFiles),
    network: object(AstryxNetwork),
    cookies: object(AstryxCookies),
    permissions: object(AstryxPermissions),
    clientIdentity: object(AstryxClientIdentity),
    // The module's constants and both views: what SafeAreaProvider / SafeAreaView need to measure natively.
    safeArea: view(
      () =>
        AstryxSafeArea.isAvailable() &&
        isSafeAreaProviderAvailable() &&
        isSafeAreaViewAvailable(),
      () => AstryxSafeArea.version(),
    ),
    barcode: object(AstryxPlatform.capability('camera')?.AstryxBarcode),
    camera: view(
      () =>
        AstryxPlatform.capability('camera')?.isCameraViewAvailable() === true,
    ),
    pdfView: view(
      () => AstryxPlatform.capability('pdf')?.isPdfViewAvailable() === true,
    ),
    audio: object(media?.AstryxAudio),
    video: view(videoViewAvailable),
    webView: view(
      webViewAvailable,
      () => web?.AstryxWebViewInfo.version() ?? null,
    ),
    authSession: object(nativeAuthSession()),
    nativeButton: view(() => isNativeControlAvailable('Button')),
    nativeTextField: view(() => isNativeControlAvailable('TextInput')),
    datePicker: view(isDatePickerAvailable, datePickerVersion),
    swipeRow: view(() => isNativeGestureAvailable('SwipeRow')),
    dragSnap: view(() => isNativeGestureAvailable('DragSnap')),
    zoomPager: view(() => isNativeGestureAvailable('ZoomPager')),
  };
}

/** Whether the provider's preferences turn `name` on (see `PlatformStatus.enabled`). */
export function isPlatformStatusEnabled(
  name: PlatformStatusName,
  state: Pick<
    CapabilitiesState,
    'isPlatformEnabled' | 'isHapticsEnabled' | 'iconSource' | 'surfaceMaterial'
  >,
): boolean {
  if (!state.isPlatformEnabled) return false;
  if (name === 'haptics') return state.isHapticsEnabled;
  if (name === 'symbols') return state.iconSource !== 'theme';
  if (name === 'material' || name === 'glass')
    return state.surfaceMaterial === 'material';
  return true;
}

/** The platform status under a preferences state (the pure form behind `usePlatformStatus`). */
export function platformStatus(
  state: Pick<
    CapabilitiesState,
    'isPlatformEnabled' | 'isHapticsEnabled' | 'iconSource' | 'surfaceMaterial'
  >,
): Readonly<Record<PlatformStatusName, PlatformStatus>> {
  const probes = probePlatform();
  // Usable now means linked; otherwise the binary says why (not opted in, or no platform native code).
  const entries = PLATFORM_STATUS_NAMES.map(
    name =>
      [
        name,
        {
          ...probes[name],
          linkState: probes[name].available ? 'linked' : linkStateOf(name),
          enabled: isPlatformStatusEnabled(name, state),
        },
      ] as const,
  );
  return Object.fromEntries(entries) as Record<
    PlatformStatusName,
    PlatformStatus
  >;
}

/** Every platform object's and view's state in this subtree (see the file comment). */
export function usePlatformStatus(): Readonly<
  Record<PlatformStatusName, PlatformStatus>
> {
  const state = useCapabilities();
  return React.useMemo(() => platformStatus(state), [state]);
}

const CAPABILITY_TO_STATUS: Readonly<
  Record<CapabilityName, PlatformStatusName>
> = {
  haptics: 'haptics',
  symbols: 'symbols',
  material: 'material',
  clipboard: 'clipboard',
  filePicker: 'filePicker',
  webContent: 'webView',
  authSession: 'authSession',
};

/** @deprecated Use `usePlatformStatus()`; `engine` is `'Astryx platform'` where available, else `'default'`. Removed in 0.2.0. */
export function useCapabilityStatus(): Readonly<
  Record<CapabilityName, CapabilityStatus>
> {
  const status = usePlatformStatus();
  return React.useMemo(() => {
    const entries = (Object.keys(CAPABILITY_TO_STATUS) as CapabilityName[]).map(
      name => {
        const entry = status[CAPABILITY_TO_STATUS[name]];
        return [
          name,
          {
            engine: entry.available ? 'Astryx platform' : 'default',
            available: entry.available,
            enabled: entry.enabled,
          },
        ] as const;
      },
    );
    return Object.fromEntries(entries) as Record<
      CapabilityName,
      CapabilityStatus
    >;
  }, [status]);
}
