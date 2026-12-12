// Copyright (c) Meta Platforms, Inc. and affiliates.

// The storage and secure storage TurboModules as the wrappers read them (`AstryxStorage`, `AstryxSecureStorage`,
// the Preview package's `AstryxPreviewHost.clearProjectData`): the platform's handles (module.ts) unless a test replaced them through
// `/testing`. One place, so every object sees the same module.
import type {Spec as SecureStorageSpec} from '../specs/NativeAstryxSecureStorage';
import type {Spec as StorageSpec} from '../specs/NativeAstryxStorage';
import {secureStorageModule, storageModule} from './module';

let storageOverride: StorageSpec | null | undefined;
let secureOverride: SecureStorageSpec | null | undefined;

/** The storage module (null where it is not linked). */
export const storage = (): StorageSpec | null =>
  storageOverride !== undefined ? storageOverride : storageModule;
/** The secure storage module (null where it is not linked). */
export const secure = (): SecureStorageSpec | null =>
  secureOverride !== undefined ? secureOverride : secureStorageModule;

/** @internal Test seam (`/testing`): replace the storage module (`undefined` restores it, `null` simulates its absence). */
export function setStorageModuleForTesting(
  next: StorageSpec | null | undefined,
): void {
  storageOverride = next;
}

/** @internal Test seam (`/testing`): replace the secure storage module. */
export function setSecureStorageModuleForTesting(
  next: SecureStorageSpec | null | undefined,
): void {
  secureOverride = next;
}
