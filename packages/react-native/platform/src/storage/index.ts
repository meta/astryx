// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `@astryxdesign/react-native/storage`: key-value storage (`AstryxStorage`) and cache files (`AstryxFiles`), all core (always linked).
 */
export type {StorageCapabilityModule} from '../capabilities';
export {AstryxStorage} from './storage';
export type {
  AstryxStorageApi,
  StorageDoneResult,
  StorageGetResult,
  StorageInfo,
  StorageInfoResult,
  StorageJSONResult,
  StorageKeysResult,
  StoragePrefixOptions,
  StorageReason,
} from './storage';
export {AstryxFiles} from './files';
export type {
  AstryxFilesApi,
  CacheEntry,
  FileHandoffOptions,
  FilesReason,
  ListResult,
  ReadResult,
  RemoveResult,
  SaveAsOptions,
  SaveAsResult,
  ShareOptions,
  ShareResult,
  TrimOptions,
  TrimResult,
  WriteResult,
} from './files';
export {BundledAssetError, readBundledAsset} from './bundledAsset';
export type {
  BundledAsset,
  BundledAssetErrorCode,
  ReadBundledAssetOptions,
} from './bundledAsset';
