// Copyright (c) Meta Platforms, Inc. and affiliates.

// The storage, secure storage and files TurboModule handles, resolved per platform by file suffix (spec imports live
// only in `.ios.ts` / `.android.ts`, as native.ts explains). Everywhere else (web, Jest) there are none: every call
// resolves `no-module`.
import type {Spec as FilesSpec} from '../specs/NativeAstryxFiles';
import type {Spec as SecureStorageSpec} from '../specs/NativeAstryxSecureStorage';
import type {Spec as StorageSpec} from '../specs/NativeAstryxStorage';

export const storageModule: StorageSpec | null = null;
export const secureStorageModule: SecureStorageSpec | null = null;
export const filesModule: FilesSpec | null = null;
