// Copyright (c) Meta Platforms, Inc. and affiliates.

// iOS and Android: the storage, secure storage and files TurboModules (ios/storage, ios/files;
// android/…/storage), or null where the native side is not linked. The one place their handles are read (spec rule R6).
import files from '../specs/NativeAstryxFiles';
import type {Spec as FilesSpec} from '../specs/NativeAstryxFiles';
import secureStorage from '../specs/NativeAstryxSecureStorage';
import type {Spec as SecureStorageSpec} from '../specs/NativeAstryxSecureStorage';
import storage from '../specs/NativeAstryxStorage';
import type {Spec as StorageSpec} from '../specs/NativeAstryxStorage';

export const storageModule: StorageSpec | null = storage ?? null;
export const secureStorageModule: SecureStorageSpec | null =
  secureStorage ?? null;
export const filesModule: FilesSpec | null = files ?? null;
