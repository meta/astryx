// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The photos capability's types (`@astryxdesign/react-native/photos`: `AstryxPhotoLibrary` and `PhotoThumbnail`): core
 * holds every capability's types.
 */
import type {StyleProp, ViewStyle} from 'react-native';
import type {AbsentViewProps} from '../absentView';
import type {AstryxCapability} from '../capability';
import type {AstryxFailure, AstryxResult} from '../result';

/** The photo thumbnail view's registered native name (the photos package's Fabric component). */
export const PHOTO_THUMBNAIL_VIEW_COMPONENT_NAME = 'AstryxPhotoThumbnailView';

/**
 * The app's photo access: `full`; `limited` (the person chose which photos the app sees: iOS 14+, Android 14+);
 * `denied`; `restricted` (iOS: a device policy stops the person from granting it); `undetermined` (never asked).
 */
export type PhotoAccess =
  'full' | 'limited' | 'denied' | 'restricted' | 'undetermined';

/** What `getAccess`, `requestAccess` and `presentLimitedPicker` answer. */
export interface PhotoAccessState {
  readonly access: PhotoAccess;
  /** Whether `requestAccess()` would show the system prompt now (false: only Settings can change it). */
  readonly canAsk: boolean;
}

export type PhotoMediaType = 'image' | 'video';

/** One photo or video the app can see. */
export interface PhotoAsset {
  /** Opaque: iOS a PhotoKit local identifier, Android a MediaStore content URI. `PhotoThumbnail` and `exportAssets` take it. */
  readonly id: string;
  readonly mediaType: PhotoMediaType;
  /** The stored pixel size (0 when the library does not know it). */
  readonly width: number;
  readonly height: number;
  /** When it was taken (Android: else added), milliseconds since 1970; null when unknown. */
  readonly creationDate: number | null;
  /** Seconds; 0 for an image. */
  readonly duration: number;
}

/** `listAssets`'s options. */
export interface ListPhotosOptions {
  /** Where to continue: a page's `nextCursor`; absent or null = the newest. `stale-cursor` after a library change (iOS): start again. */
  readonly cursor?: string | null;
  /** Assets per page (a whole number ≥ 1). Default 60. A grid's page, not a limit on the library. */
  readonly pageSize?: number;
  /** Default both. */
  readonly mediaTypes?: readonly PhotoMediaType[];
  /** One album's items (an id `listAlbums` answered); absent or null = the whole library. Contract feature `albums`. */
  readonly albumId?: string | null;
}

/**
 * One album the app can see: `smart` is the system's own (iOS Favorites, Videos, Screenshots, …; the whole library is
 * `listAssets` without an album), `user` one the person made (and every Android bucket: a folder of media). `count`
 * counts the asked media types as the app sees them (with `limited` access only the selected items).
 */
export interface PhotoAlbum {
  readonly id: string;
  readonly title: string;
  readonly kind: 'smart' | 'user';
  readonly count: number;
}

/** `listAlbums`'s options. */
export interface ListAlbumsOptions {
  /** Which items count (and which albums show: one with none of them is left out). Default both. */
  readonly mediaTypes?: readonly PhotoMediaType[];
}

/** One asset's stored file (`getAssetInfo`): never its location or other metadata. */
export interface PhotoAssetInfo {
  readonly id: string;
  /** The original file name (`IMG_0042.HEIC`). */
  readonly name: string;
  /** The stored file's media type; null when unknown. */
  readonly mimeType: string | null;
  /** Bytes; null when the platform does not say without reading the file (iOS). */
  readonly size: number | null;
}

/** One page, newest first. */
export interface PhotoPage {
  readonly assets: readonly PhotoAsset[];
  /** The next page's cursor; null after the last page. */
  readonly nextCursor: string | null;
}

/** The part of an AbortSignal `exportAssets` uses (React Native's AbortController provides one). */
export interface PhotoAbortSignal {
  readonly aborted: boolean;
  addEventListener(type: 'abort', listener: () => void): void;
  removeEventListener(type: 'abort', listener: () => void): void;
}

/** One asset's export progress. */
export interface PhotoExportProgressEvent {
  /** The asset being written, its place in the request (0-based) and the request's count. */
  readonly id: string;
  readonly index: number;
  readonly count: number;
  /** That asset's progress, 0–1 (an iCloud download, then the write). */
  readonly fraction: number;
}

/** `exportAssets`'s options. */
export interface ExportPhotosOptions {
  /**
   * `jpeg` (default): an image as a JPEG, upright, a video as an MP4 (iOS re-encodes a QuickTime movie; Android copies
   * the stored file and reports its own type when it is not MP4). `original`: the stored bytes (a HEIC stays HEIC).
   */
  readonly format?: 'jpeg' | 'original';
  /** `jpeg` images: the longest side's bound in pixels (a whole number ≥ 1); absent = full size. */
  readonly maxPixels?: number;
  /** `jpeg`: 0–1. Default 0.85. */
  readonly quality?: number;
  /** iOS: download an iCloud-only original first (default true; false fails those assets `download-failed`). */
  readonly allowNetwork?: boolean;
  /** Aborting it stops the export: `{ok: false, reason: 'cancelled', files}` keeps what was already written. */
  readonly signal?: PhotoAbortSignal;
  readonly onProgress?: (event: PhotoExportProgressEvent) => void;
}

/** One written file, in the runtime's AstryxFiles cache. */
export interface ExportedPhoto {
  readonly id: string;
  /** The file's `file://` URI. */
  readonly file: string;
  /** Its AstryxFiles cache name (`photo-<sha256 hex>.<ext>`): `AstryxFiles.remove(name)` deletes it. */
  readonly name: string;
  readonly mimeType: string;
  readonly mediaType: PhotoMediaType;
  readonly width: number;
  readonly height: number;
  /** Bytes. */
  readonly size: number;
}

/** Why one asset was not written. */
export type PhotoExportItemReason =
  | 'missing'
  | 'download-failed'
  | 'unreadable'
  | 'no-space'
  | 'io'
  | 'cancelled'
  | 'error';

export interface PhotoExportItemFailure {
  readonly id: string;
  readonly reason: PhotoExportItemReason;
  readonly message?: string;
}

/** `saveToLibrary`'s options. */
export interface SaveToLibraryOptions {
  /** What the file holds; absent = from the file's type (its extension, or an Android content URI's type). */
  readonly mediaType?: PhotoMediaType;
}

/** What `saveToLibrary` wrote. */
export interface SavedToLibrary {
  /**
   * The new asset's id: iOS a PhotoKit local identifier, Android a MediaStore content URI — the id `listAssets` answers
   * for it (reading it back needs read access). null when the platform gives none.
   */
  readonly id: string | null;
  readonly mediaType: PhotoMediaType;
}

/**
 * `saveToLibrary`'s reasons besides the common ones (src/result.ts): `not-declared` (the app did not opt the save in:
 * the config plugin's `photos.saveToLibrary`), `denied` (the person refused the add prompt, or a device policy forbids
 * it), `unsupported-type` (neither an image nor a video, or a file the library refuses), `not-found` (no readable file at
 * the URI), `invalid-option` (a URI or option the platform does not take, caught before anything is written where it
 * can be), `unavailable` (the module was torn down during a reload, or on Android no activity to show the write prompt
 * over), `no-space`, `io`; and of the common ones `not-allowed` (a hosted project's runtime) and `error`.
 */
export type SaveToLibraryReason =
  | 'not-declared'
  | 'denied'
  | 'unsupported-type'
  | 'not-found'
  | 'invalid-option'
  | 'unavailable'
  | 'no-space'
  | 'io';

export type SaveToLibraryResult = AstryxResult<
  SavedToLibrary,
  SaveToLibraryReason
>;

/**
 * The library's reasons besides the common ones (src/result.ts): `denied` (no photo access), `invalid-option` (a bad
 * option, caught before anything crosses), `stale-cursor` (`listAssets`: the library changed since that cursor's page —
 * start again from the newest; iOS, whose cursor is a position, while Android's names the last row and stays valid),
 * `unavailable` (the module was torn down during a reload), `no-space`, `io`, `not-found` (`listAssets` with an album id,
 * `getAssetInfo`: no such album or asset the app can see).
 */
export type PhotoLibraryReason =
  | 'denied'
  | 'invalid-option'
  | 'stale-cursor'
  | 'unavailable'
  | 'no-space'
  | 'io'
  | 'not-found';

export type PhotoAccessResult = AstryxResult<
  PhotoAccessState,
  PhotoLibraryReason
>;
export type PhotoPageResult = AstryxResult<PhotoPage, PhotoLibraryReason>;
export type PhotoAlbumsResult = AstryxResult<
  {readonly albums: readonly PhotoAlbum[]},
  PhotoLibraryReason
>;
export type PhotoAssetInfoResult = AstryxResult<
  PhotoAssetInfo,
  PhotoLibraryReason
>;

/** The written files and the ids that were not; one asset's failure never fails the rest. */
export interface PhotoExport {
  readonly files: readonly ExportedPhoto[];
  readonly failures: readonly PhotoExportItemFailure[];
}

/** `exportAssets`'s result; a cancelled export keeps the files already written. */
export type ExportPhotosResult =
  | ({readonly ok: true} & PhotoExport)
  | (AstryxFailure<PhotoLibraryReason> & Partial<PhotoExport>);

/** What a change listener hears: `library` (assets changed) or `access` (the access changed). */
export interface PhotoLibraryChangeEvent {
  readonly reason: 'library' | 'access';
}

/**
 * `AstryxPhotoLibrary` (`@astryxdesign/react-native/photos`): the person's photo library, read, and an add-only save
 * (`saveToLibrary`). Every call resolves an
 * `AstryxResult`, never rejects: `no-module` / `not-linked` without the photos capability's native code, `unsupported`
 * on a binary without the method, `not-allowed` in a hosted project, and the reasons of `PhotoLibraryReason`.
 */
export interface AstryxPhotoLibraryApi extends AstryxCapability {
  /** The app's photo access; never asks. */
  getAccess(): Promise<PhotoAccessResult>;
  /** Shows the system prompt when access is undetermined, then answers the access. Never opens Settings. */
  requestAccess(): Promise<PhotoAccessResult>;
  /** Whether `presentLimitedPicker` runs on this device (iOS 15+, Android 14+); it also needs `limited` access. */
  canPresentLimitedPicker(): boolean;
  /** With `limited` access: the system's picker of which photos the app sees; resolves when it closes. */
  presentLimitedPicker(): Promise<PhotoAccessResult>;
  /** The photos and videos the app can see, newest first, one page at a time (one album's with `albumId`). */
  listAssets(options?: ListPhotosOptions): Promise<PhotoPageResult>;
  /** The albums the app can see that hold the asked media, with their counts (contract feature `albums`). */
  listAlbums(options?: ListAlbumsOptions): Promise<PhotoAlbumsResult>;
  /** One asset's stored file name, media type and size (contract feature `asset-info`). */
  getAssetInfo(id: string): Promise<PhotoAssetInfoResult>;
  /**
   * Writes each asset to a file in the runtime's AstryxFiles cache, in the order given. The files are the caller's:
   * remove them with `AstryxFiles.remove(name)` when done (a cancelled export keeps the ones already written; the
   * cache's `clear` removes them all).
   */
  exportAssets(
    ids: readonly string[],
    options?: ExportPhotosOptions,
  ): Promise<ExportPhotosResult>;
  /**
   * Adds one image or video file the app holds (a `file://` URI — a captured photo or video, an exported or downloaded
   * file; on Android also a `content://` URI the app can read) to the person's photo library with add-only access: iOS
   * asks for add-only photo access (its own prompt, once) and never for read access; Android writes through MediaStore
   * (no permission from Android 10; WRITE_EXTERNAL_STORAGE, asked here, on Android 7–9). The app opts in with the config
   * plugin's `photos.saveToLibrary`; without it the call answers `not-declared` and writes nothing (contract feature
   * `save-to-library`).
   */
  saveToLibrary(
    uri: string,
    options?: SaveToLibraryOptions,
  ): Promise<SaveToLibraryResult>;
  /** Called when the visible library or the access changes; restart paging from the newest. */
  addChangeListener(listener: (event: PhotoLibraryChangeEvent) => void): {
    remove(): void;
  };
}

/** `PhotoThumbnail`'s failure reasons besides the absent view's. */
export type PhotoThumbnailReason = 'missing' | 'denied' | 'unreadable';

export interface PhotoThumbnailProps extends AbsentViewProps<PhotoThumbnailReason> {
  /** An asset id `listAssets` answered. */
  assetId: string;
  /** `cover` (default): fill and crop; `contain`: fit the whole picture. */
  contentMode?: 'cover' | 'contain';
  /** The decoded picture's pixel size. */
  onLoad?: (event: {readonly width: number; readonly height: number}) => void;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  accessibilityLabel?: string;
}
