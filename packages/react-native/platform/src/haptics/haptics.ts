// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `AstryxHaptics`: the device's haptic feedback, for direct use and for the library's moment table (`useHaptics`).
 * `play(kind)` plays one of UIKit's nine feedback kinds; on Android the kind maps to a chain of
 * `HapticFeedbackConstants`, preferred first, the first one the device's API level has (the chain is this package's
 * table below; a caller with a richer context passes its own with `options.android`). Fire and forget: nothing to
 * await, nothing thrown; where the module is absent (`no-module`) or linked but `isSupported()` false (no haptic
 * hardware: `unavailable` in the result vocabulary) the call is a no-op and `isAvailable()` is false — the void
 * first-release methods cannot say which; Haptics 2 adds request-object methods that answer it.
 *
 * Engine behaviour (the contract builders see): the module is present with version 1 and every kind plays as a
 * logged no-op; the simulator and a device play UIKit generators; the emulator plays its constants.
 */
import type {AstryxCapability} from '../capability';
import {moduleVersion} from '../modules';
import {handles} from '../nativeHandles';

/** UIKit's feedback kinds; Android plays the chain `ANDROID_HAPTIC_CHAIN[kind]`. */
export type HapticKind =
  | 'selection'
  | 'impactLight'
  | 'impactMedium'
  | 'impactHeavy'
  | 'impactSoft'
  | 'impactRigid'
  | 'notificationSuccess'
  | 'notificationWarning'
  | 'notificationError';

export const HAPTIC_KINDS: readonly HapticKind[] = [
  'selection',
  'impactLight',
  'impactMedium',
  'impactHeavy',
  'impactSoft',
  'impactRigid',
  'notificationSuccess',
  'notificationWarning',
  'notificationError',
];

/** `android.view.HapticFeedbackConstants` names the Android side knows, with the API level each needs. */
export type AndroidHapticConstantName =
  | 'LONG_PRESS'
  | 'VIRTUAL_KEY'
  | 'CLOCK_TICK'
  | 'CONTEXT_CLICK'
  | 'CONFIRM'
  | 'REJECT'
  | 'TOGGLE_ON'
  | 'TOGGLE_OFF'
  | 'GESTURE_THRESHOLD_ACTIVATE'
  | 'GESTURE_THRESHOLD_DEACTIVATE'
  | 'SEGMENT_TICK';

export interface AndroidHapticConstant {
  readonly name: AndroidHapticConstantName;
  /** The first Android API level that has the constant (older levels fall through to the next in the chain). */
  readonly minApi: number;
}

export const ANDROID_HAPTIC_CONSTANTS: Readonly<
  Record<AndroidHapticConstantName, AndroidHapticConstant>
> = {
  LONG_PRESS: {name: 'LONG_PRESS', minApi: 3},
  VIRTUAL_KEY: {name: 'VIRTUAL_KEY', minApi: 5},
  CLOCK_TICK: {name: 'CLOCK_TICK', minApi: 21},
  CONTEXT_CLICK: {name: 'CONTEXT_CLICK', minApi: 23},
  CONFIRM: {name: 'CONFIRM', minApi: 30},
  REJECT: {name: 'REJECT', minApi: 30},
  TOGGLE_ON: {name: 'TOGGLE_ON', minApi: 34},
  TOGGLE_OFF: {name: 'TOGGLE_OFF', minApi: 34},
  GESTURE_THRESHOLD_ACTIVATE: {name: 'GESTURE_THRESHOLD_ACTIVATE', minApi: 34},
  GESTURE_THRESHOLD_DEACTIVATE: {
    name: 'GESTURE_THRESHOLD_DEACTIVATE',
    minApi: 34,
  },
  SEGMENT_TICK: {name: 'SEGMENT_TICK', minApi: 34},
};

/** The Android chain each kind plays by default, preferred constant first. */
export const ANDROID_HAPTIC_CHAIN: Readonly<
  Record<HapticKind, readonly AndroidHapticConstantName[]>
> = {
  selection: ['SEGMENT_TICK', 'CLOCK_TICK'],
  impactLight: ['CONTEXT_CLICK'],
  impactSoft: ['CONTEXT_CLICK'],
  impactMedium: ['VIRTUAL_KEY'],
  impactRigid: ['VIRTUAL_KEY'],
  impactHeavy: ['LONG_PRESS'],
  notificationSuccess: ['CONFIRM'],
  notificationWarning: ['REJECT'],
  notificationError: ['REJECT', 'LONG_PRESS'],
};

export interface PlayHapticOptions {
  /** The Android chain to play instead of the kind's default (preferred first). iOS ignores it. */
  readonly android?: readonly AndroidHapticConstantName[];
}

export interface AstryxHapticsApi extends AstryxCapability {
  /** Plays `kind` now (a no-op where unavailable). */
  play(kind: HapticKind, options?: PlayHapticOptions): void;
  /** Warms the generator for `kind` so the next `play` lands without latency (iOS; a no-op elsewhere). */
  prepare(kind: HapticKind): void;
}

let supported: boolean | undefined;

export const AstryxHaptics: AstryxHapticsApi = {
  isAvailable: () => {
    const module = handles().haptics;
    if (module === null) return false;
    supported ??= module.isSupported() === true;
    return supported;
  },
  version: () => moduleVersion(handles().haptics),
  play: (kind, options) => {
    if (!AstryxHaptics.isAvailable()) return;
    handles().haptics?.play(kind, [
      ...(options?.android ?? ANDROID_HAPTIC_CHAIN[kind]),
    ]);
  },
  prepare: kind => {
    if (!AstryxHaptics.isAvailable()) return;
    handles().haptics?.prepare(kind);
  },
};

/** @internal Forgets the remembered `isSupported` answer (tests swap the module). */
export function resetHapticsForTesting(): void {
  supported = undefined;
}
