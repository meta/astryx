// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `@astryxdesign/react-native/photos`: the person's photo library, read — `AstryxPhotoLibrary` (access, newest-first
 * pages, export to files, change events, and an add-only save; iOS PhotoKit, Android MediaStore) and `PhotoThumbnail` (a
 * natively decoded, cached thumbnail per asset). Opting its native code in (the config plugin's `capabilities`, or the
 * Podfile helper and the Gradle property) adds the photo library usage string (iOS) and the media read permissions
 * (Android); the add-only save's declarations come with the photos option `saveToLibrary`. Its types live
 * in core (`@astryxdesign/react-native`), and the library reaches it through `AstryxPlatform.capability('photos')`.
 */
export {isPhotoThumbnailAvailable, PhotoThumbnail} from './PhotoThumbnail';
export {AstryxPhotoLibrary} from './photoLibrary';
export type {PhotosCapabilityModule} from '../index';
export type {
  AstryxPhotoLibraryApi,
  ExportedPhoto,
  ExportPhotosOptions,
  ExportPhotosResult,
  ListAlbumsOptions,
  ListPhotosOptions,
  PhotoAbortSignal,
  PhotoAccess,
  PhotoAccessResult,
  PhotoAccessState,
  PhotoAlbum,
  PhotoAlbumsResult,
  PhotoAsset,
  PhotoAssetInfo,
  PhotoAssetInfoResult,
  PhotoExport,
  PhotoExportItemFailure,
  PhotoExportItemReason,
  PhotoExportProgressEvent,
  PhotoLibraryChangeEvent,
  PhotoLibraryReason,
  PhotoMediaType,
  PhotoPage,
  PhotoPageResult,
  PhotoThumbnailProps,
  PhotoThumbnailReason,
  SavedToLibrary,
  SaveToLibraryOptions,
  SaveToLibraryReason,
  SaveToLibraryResult,
} from '../index';

// The whole entry, checked against core's `PhotosCapabilityModule` (what `AstryxPlatform.capability('photos')` answers).
import {isPhotoThumbnailAvailable, PhotoThumbnail} from './PhotoThumbnail';
import {AstryxPhotoLibrary} from './photoLibrary';
import type {PhotosCapabilityModule} from '../index';

export default {
  PhotoThumbnail,
  isPhotoThumbnailAvailable,
  AstryxPhotoLibrary,
} satisfies PhotosCapabilityModule;
