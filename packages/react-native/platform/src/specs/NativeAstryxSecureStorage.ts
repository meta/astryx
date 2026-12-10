// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for the secure storage TurboModule (ios/storage/AstryxSecureStorage.mm: Keychain generic-password
 * items; android/…/storage/AstryxSecureStorageModule.kt: AES-GCM values under an Android Keystore key, in the app's
 * no-backup files directory). For secrets (session tokens), not for data: the wrapper is `AstryxSecureStorage` in
 * src/storage/storage.ts.
 *
 * Owner: @astryxdesign/react-native. Platforms: iOS, Android. Since: 2026-11-07.
 * Stability: exploration.
 *
 * Namespaced as AstryxStorage is (the app's runtime `app`, a Preview project's runtime its own `preview-<hash>`),
 * decided natively.
 *
 * Version history: 1 — initial.
 */
import {TurboModuleRegistry} from 'react-native';
import type {TurboModule} from 'react-native';

export type SecureKeyRequest = {
  key: string;
  /** iOS: the line the system shows when reading an item stored with `requireUserPresence`. */
  prompt?: string;
};

export type SecureSetRequest = {
  key: string;
  value: string;
  /**
   * When the secret can be read: `afterFirstUnlock` (default; background work after the first unlock since boot) or
   * `whenUnlocked` (only while the device is unlocked). iOS: the Keychain's accessibility class; Android: the Keystore
   * key's unlocked-device requirement (API 28+). Any other value (or `whenUnlocked` before API 28) is
   * `unsupported-option` (version 3).
   */
  accessible?: string;
  /**
   * Never leaves this device: iOS uses the `…ThisDeviceOnly` class (not in backups or iCloud Keychain); default true
   * from version 3 (false before). Android keys are always device-bound and the values live in the no-backup
   * directory, so this is always true there.
   */
  thisDeviceOnly?: boolean;
  /**
   * iOS: every read asks for Face ID, Touch ID or the device passcode first (a Keychain access control with user
   * presence; implies `thisDeviceOnly`; needs a passcode on the device). Android: not built (`unsupported-option`).
   */
  requireUserPresence?: boolean;
};

export type SecureListRequest = {prefix?: string};

export type SecureValueResult = {
  /** `found`, `missing` or `error`. */
  status: string;
  value: string;
  /**
   * For `error`: `locked` (not readable until the device unlocks), `invalid-key`, `unavailable`, `auth-failed` (the
   * person did not pass Face ID, Touch ID or the passcode), `cancelled` (they dismissed it), `unsupported-option` or
   * `error`.
   */
  reason: string;
  message: string;
};

export type SecureWriteResult = {
  /** `ok` or `error`. */
  status: string;
  reason: string;
  message: string;
};

export type SecureKeysResult = {
  status: string;
  keys: ReadonlyArray<string>;
  reason: string;
  message: string;
};

export interface Spec extends TurboModule {
  /** Spec evolution rules (README): this module's behaviour revision (see the history above). */
  getConstants(): {
    version: number;
    /** Version 3: a read can wait for Face ID, Touch ID or the passcode on this device (iOS: a passcode is set; Android: false until it is built). */
    isUserPresenceAvailable?: boolean;
    /** Version 3: the `accessible` values this device accepts. */
    accessibleClasses?: ReadonlyArray<string>;
    /** Version 3: `faceID`, `touchID`, `opticID` or `none` (iOS); `` on Android (not reported yet). */
    biometry?: string;
  };
  getItem?(request: SecureKeyRequest): Promise<SecureValueResult>;
  setItem?(request: SecureSetRequest): Promise<SecureWriteResult>;
  removeItem?(request: SecureKeyRequest): Promise<SecureWriteResult>;
  getAllKeys?(request: SecureListRequest): Promise<SecureKeysResult>;
  clear?(request: SecureListRequest): Promise<SecureWriteResult>;
}

/** This module's behaviour revision, `getConstants().version`: the latest entry of the version history above (contracts.json reads it). */
export const REVISION = 1;

export default TurboModuleRegistry.get<Spec>('AstryxSecureStorage');
