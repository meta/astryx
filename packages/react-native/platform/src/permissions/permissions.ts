// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `AstryxPermissions`: read and ask for a runtime permission explicitly (mounting a view
 * never prompts). `useCameraPermission()` gives a component the camera permission and a stable `request`.
 *
 * ```ts
 * const camera = useCameraPermission();
 * if (camera.state === 'undetermined') await camera.request();
 * if (camera.state === 'blocked') Linking.openSettings();
 * ```
 *
 * - **Names:** a closed set: `camera`, and `microphone` (named feature `AstryxPermissions.microphone`: the camera's
 *   video with sound needs it; a namespaced runtime is answered `not-allowed`, the microphone being the app's).
 * - **States:** `granted`; `undetermined` (never asked); `denied` (refused, may ask again: Android after one refusal);
 *   `blocked` (refused for good: iOS after the one prompt, or `restricted` by Screen Time / device management; Android
 *   after "don't ask again"; only Settings changes it — `Linking.openSettings()`).
 * - **`get(name)`** never prompts. **`request(name)`** shows the system prompt where the system allows one
 *   (`undetermined`, and Android `denied`) and resolves the state after it; otherwise it resolves the current state at
 *   once. Both resolve `AstryxResult<{state, hasHardware}, PermissionsReason>`: `hasHardware` is false where the device
 *   has no camera (the iOS Simulator, an emulator without one) and null where the platform did not say.
 * - **`subscribe(listener)`** delivers each change the package learns of (a `get` or `request` that finds a different
 *   state than the last one), never the current state; the hook re-reads when the app returns to the foreground (the
 *   person may have changed it in Settings).
 * - **Where it runs:** the native module (iOS `AVCaptureDevice` authorization; Android the runtime permission with its
 *   "don't ask again" state) and a simulation engine (`undetermined` until `request`, as the Simulator;
 *   `--permissions camera=granted` to start granted; `hasHardware: false`). A binary without the module: on Android the wrapper reads React Native's `PermissionsAndroid` instead
 *   (`get` cannot tell `denied` from `undetermined` there: it answers `undetermined` until a `request` in this run learns of a refusal); on iOS it answers `no-module`
 *   (the camera view then keeps its older behaviour: the native view asks when it first has a camera).
 * - Reasons: `unknown-permission`, `busy` (a prompt is already up), `no-activity` (Android, no foreground activity to
 *   ask from), and the common ones (src/result.ts) — `not-allowed` is the common reason for a namespaced runtime the app
 *   did not let use the camera (the host's camera consent was declined or the capability is blocked).
 */
import {useCallback, useEffect, useRef, useState} from 'react';
import {AppState, PermissionsAndroid, Platform} from 'react-native';
import type {AstryxCapability} from '../capability';
import {callNative, failed, failureFrom, str} from '../nativeCall';
import {moduleVersion} from '../modules';
import {fail, type AstryxCommonReason, type AstryxResult} from '../result';
import type {Spec} from '../specs/NativeAstryxPermissions';
import {permissionsModule} from './module';

/** The permissions this package reads and asks for (a closed set). */
export type PermissionName = 'camera' | 'microphone';
export type PermissionStatus =
  'granted' | 'undetermined' | 'denied' | 'blocked';
/**
 * The reasons `AstryxPermissions` answers besides the common ones (src/result.ts). `not-declared`: the app never
 * declared the permission (iOS `NSCameraUsageDescription`, Android `android.permission.CAMERA` in the merged manifest —
 * the config plugin writes both when `camera` is opted in); nothing is asked, and the message names the entry.
 */
export type PermissionsReason =
  'unknown-permission' | 'busy' | 'no-activity' | 'not-declared';
export interface PermissionInfo {
  state: PermissionStatus;
  /**
   * Whether the device has the hardware the permission is for (a camera); null where the platform did not say.
   * A device fact on a permission result: it stays here in 0.1 and moves to the camera's capabilities in 0.2
   * (`isCameraViewAvailable()` / `CameraCapabilities`).
   */
  hasHardware: boolean | null;
}
export type PermissionResult = AstryxResult<PermissionInfo, PermissionsReason>;
/** One change `subscribe` delivers. */
export interface PermissionChange {
  name: PermissionName;
  state: PermissionStatus;
}

export const PERMISSION_NAMES: readonly PermissionName[] = [
  'camera',
  'microphone',
];
const STATES: ReadonlySet<string> = new Set<PermissionStatus>([
  'granted',
  'undetermined',
  'denied',
  'blocked',
]);
const REASONS: ReadonlySet<string> = new Set<PermissionsReason>([
  'unknown-permission',
  'busy',
  'no-activity',
  'not-declared',
]);

let override: Spec | null | undefined;
let androidFallback = true;
const permissions = (): Spec | null =>
  override !== undefined ? override : permissionsModule;

/**
 * @internal Test seam (`/testing`): replace the permissions module (`undefined` restores it, `null` simulates its
 * absence); `useAndroidFallback: false` turns the `PermissionsAndroid` fallback off.
 */
export function setPermissionsModuleForTesting(
  next: Spec | null | undefined,
  options: {useAndroidFallback?: boolean} = {},
): void {
  override = next;
  androidFallback = options.useAndroidFallback ?? true;
  known.clear();
}

const known = new Map<PermissionName, PermissionStatus>();
const listeners = new Set<(change: PermissionChange) => void>();

/**
 * Remembers what a read found and tells the listeners when it changed. A `request`'s answer is news even when nothing
 * was known before (a view waiting on a read that failed learns of the grant).
 */
function learned(
  name: PermissionName,
  result: PermissionResult,
  isRequest: boolean,
): PermissionResult {
  if (!result.ok) {
    return result;
  }
  const before = known.get(name);
  known.set(name, result.state);
  if (before !== result.state && (before !== undefined || isRequest)) {
    listeners.forEach(listener => listener({name, state: result.state}));
  }
  return result;
}

function fromNative(
  raw: Readonly<Record<string, unknown>> | null | undefined,
): PermissionResult {
  if (str(raw?.status) !== 'ok') {
    return failureFrom<PermissionsReason>(raw, REASONS);
  }
  const state = str(raw?.state);
  if (!STATES.has(state)) {
    return fail<PermissionsReason>('error', 'Unknown permission state');
  }
  return {
    ok: true,
    state: state as PermissionStatus,
    hasHardware: typeof raw?.hasHardware === 'boolean' ? raw.hasHardware : null,
  };
}

/** Android without the module: React Native's PermissionsAndroid (no "don't ask again" on a read). */
async function android(
  name: PermissionName,
  ask: boolean,
): Promise<PermissionResult> {
  const permission =
    name === 'camera'
      ? PermissionsAndroid.PERMISSIONS.CAMERA
      : name === 'microphone'
        ? PermissionsAndroid.PERMISSIONS.RECORD_AUDIO
        : undefined;
  if (permission === undefined) {
    return fail<PermissionsReason>('unknown-permission');
  }
  try {
    if (!ask) {
      if (await PermissionsAndroid.check(permission)) {
        return {ok: true, state: 'granted', hasHardware: null};
      }
      // A read cannot tell a refusal from never asked; a refusal this run already learned of stays known.
      const before = known.get(name);
      return {
        ok: true,
        state:
          before === 'denied' || before === 'blocked' ? before : 'undetermined',
        hasHardware: null,
      };
    }
    const answer = await PermissionsAndroid.request(permission);
    const state: PermissionStatus =
      answer === PermissionsAndroid.RESULTS.GRANTED
        ? 'granted'
        : answer === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN
          ? 'blocked'
          : 'denied';
    return {ok: true, state, hasHardware: null};
  } catch (error) {
    return fail<PermissionsReason>(
      'error',
      error instanceof Error ? error.message : String(error),
    );
  }
}

/**
 * @internal Whether a permission can be read here (the module, or Android's `PermissionsAndroid` fallback): the camera
 * view keeps its older behaviour (the native view asks) where it cannot.
 */
export function canReadPermissions(): boolean {
  return (
    permissions() !== null || (androidFallback && Platform.OS === 'android')
  );
}

async function read(
  name: PermissionName,
  method: 'get' | 'request',
): Promise<PermissionResult> {
  if (!PERMISSION_NAMES.includes(name)) {
    return fail<PermissionsReason>(
      'unknown-permission',
      `Not a permission this package knows: ${String(name)}`,
    );
  }
  const module = permissions();
  if (module === null && androidFallback && Platform.OS === 'android') {
    return learned(
      name,
      await android(name, method === 'request'),
      method === 'request',
    );
  }
  const raw = await callNative(module, method, {name});
  if (failed(raw)) {
    return raw;
  }
  return learned(name, fromNative(raw), method === 'request');
}

/** The shape of `AstryxPermissions` (what apps program against; `/testing` ships `mockPermissions()` for it). */
export interface AstryxPermissionsApi extends AstryxCapability {
  /** The permission's current state; never prompts. */
  get(name: PermissionName): Promise<PermissionResult>;
  /** Asks where the system allows it, then resolves the state (no prompt for `granted` or `blocked`). */
  request(name: PermissionName): Promise<PermissionResult>;
  /** Each change the package learns of (not the current state); returns the unsubscribe function. */
  subscribe(listener: (change: PermissionChange) => void): () => void;
}

export const AstryxPermissions: AstryxPermissionsApi = {
  /** Whether the permissions module is linked (Android without it still answers through `PermissionsAndroid`). */
  isAvailable(): boolean {
    return permissions() !== null;
  },
  get(name) {
    return read(name, 'get');
  },
  request(name) {
    return read(name, 'request');
  },
  subscribe(listener) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};

/** What `usePermission(name)` returns (`status` and the state). */
export interface PermissionHook {
  /** `loading` until the first read; `ready` with a state; `unavailable` where the permission cannot be read here. */
  status: 'loading' | 'ready' | 'unavailable';
  state: PermissionStatus | null;
  /**
   * Why the last read or request failed (null after a success): `not-allowed` (a namespaced runtime without the
   * consent: `status: 'ready'`, `state: 'blocked'`), else the failure's reason with `status: 'unavailable'`.
   */
  reason: PermissionsReason | AstryxCommonReason | null;
  /**
   * Whether the device has the hardware the permission is for (null until read, or where the platform did not say).
   * Stays here in 0.1; moves to the camera's capabilities in 0.2.
   */
  hasHardware: boolean | null;
  /** Asks for the permission (see `AstryxPermissions.request`); stable across renders. */
  request(): Promise<PermissionResult>;
}

/** What `useCameraPermission()` returns: `usePermission('camera')`'s shape. */
export type CameraPermissionHook = PermissionHook;

/**
 * One permission for a component (the `createPermissionHook` pattern, one hook for every `PermissionName`): read on
 * mount and whenever the app returns to the foreground, updated by any `request` anywhere in the app (the object's
 * `subscribe`); `request` is stable. Never prompts by itself.
 */
const LOADING: Omit<PermissionHook, 'request'> = {
  status: 'loading',
  state: null,
  hasHardware: null,
  reason: null,
};

export function usePermission(name: PermissionName): PermissionHook {
  const [value, setValue] = useState<Omit<PermissionHook, 'request'>>(LOADING);
  const mounted = useRef(true);
  // The name the component currently asks about: a read that settles after `name` changed is dropped (the new
  // effect's read answers instead), as `useNetworkState` drops a stale read.
  const current = useRef(name);
  const apply = useCallback(
    (forName: PermissionName, result: PermissionResult) => {
      if (!mounted.current || current.current !== forName) {
        return;
      }
      if (result.ok) {
        setValue({
          status: 'ready',
          state: result.state,
          hasHardware: result.hasHardware,
          reason: null,
        });
      } else if (result.reason === 'not-allowed') {
        setValue({
          status: 'ready',
          state: 'blocked',
          hasHardware: null,
          reason: 'not-allowed',
        });
      } else {
        setValue({
          status: 'unavailable',
          state: null,
          hasHardware: null,
          reason: result.reason,
        });
      }
    },
    [],
  );
  useEffect(() => {
    mounted.current = true;
    if (current.current !== name) {
      current.current = name;
      setValue(LOADING);
    }
    const refresh = () => {
      AstryxPermissions.get(name).then(result => apply(name, result));
    };
    refresh();
    const unsubscribe = AstryxPermissions.subscribe(change => {
      if (mounted.current && change.name === name) {
        setValue(previous => ({
          ...previous,
          status: 'ready',
          state: change.state,
          reason: null,
        }));
      }
    });
    const foreground = AppState.addEventListener?.('change', next => {
      if (next === 'active') {
        refresh();
      }
    });
    return () => {
      mounted.current = false;
      unsubscribe();
      foreground?.remove();
    };
  }, [apply, name]);
  const request = useCallback(async () => {
    const result = await AstryxPermissions.request(name);
    apply(name, result);
    return result;
  }, [apply, name]);
  return {...value, request};
}

/** The camera permission for a component: `usePermission('camera')`. */
export function useCameraPermission(): CameraPermissionHook {
  return usePermission('camera');
}

/** What `useMicrophonePermission()` returns: `usePermission('microphone')`'s shape. */
export type MicrophonePermissionHook = PermissionHook;

/** The microphone permission for a component (a camera recording video with sound): `usePermission('microphone')`. */
export function useMicrophonePermission(): MicrophonePermissionHook {
  return usePermission('microphone');
}

/**
 * @internal Test seam (`/testing`'s `emitPermissionChange`): a change the package learned of outside a read (the
 * person changed it in Settings) — remembered, and delivered to every `subscribe` listener.
 */
export function emitPermissionChangeForTesting(
  name: PermissionName,
  state: PermissionStatus,
): void {
  known.set(name, state);
  listeners.forEach(listener => listener({name, state}));
}
