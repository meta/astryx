// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `@astryxdesign/react-native/storage`: key-value storage (`AstryxStorage`), secure storage (`AstryxSecureStorage`) and
 * cache files (`AstryxFiles`), all core (always linked). Also on the `./native` entry until the root fold.
 */
export type {StorageCapabilityModule} from '../capabilities';
export {AstryxSecureStorage, AstryxStorage} from './storage';
export type {
  AstryxSecureStorageApi,
  AstryxStorageApi,
  SecureSetOptions,
  SecureStorageCapabilities,
  SecureStorageReason,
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
  DownloadOptions,
  DownloadResult,
  ExportOptions,
  ExportResult,
  FileHandoffOptions,
  FilesReason,
  ListCacheResult,
  ListResult,
  ReadCacheResult,
  ReadResult,
  RemoveCacheResult,
  RemoveResult,
  SaveAsOptions,
  SaveAsResult,
  ShareOptions,
  ShareResult,
  TrimCacheResult,
  TrimOptions,
  TrimResult,
  WriteCacheResult,
  WriteResult,
} from './files';
export {BundledAssetError, readBundledAsset} from './bundledAsset';
export type {
  BundledAsset,
  BundledAssetErrorCode,
  ReadBundledAssetOptions,
} from './bundledAsset';
