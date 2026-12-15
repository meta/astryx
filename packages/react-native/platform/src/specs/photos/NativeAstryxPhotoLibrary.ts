// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for the photo library module (the photos capability's TurboModule): ios/photos/AstryxPhotoLibrary.mm
 * (PhotoKit) and android/…/photos/AstryxPhotoLibraryModule.kt (MediaStore). The wrapper is `AstryxPhotoLibrary` in
 * src/photos/photoLibrary.ts; the grid's thumbnails are the `AstryxPhotoThumbnailView` component
 * (AstryxPhotoThumbnailViewNativeComponent.ts beside this file).
 *
 * - `getAccess()` reads the app's photo access and never asks: `access` is `full`, `limited` (the person chose which
 *   photos the app sees: iOS 14+ limited library, Android 14+ selected photos), `denied`, `restricted` (iOS: a device
 *   policy) or `undetermined` (never asked); `canAsk` says whether `requestAccess` would show the system prompt.
 * - `requestAccess()` shows the system prompt when access is undetermined (Android: also after one refusal, while the
 *   system still shows it), then answers as `getAccess`. It never opens Settings.
 * - `presentLimitedPicker()` lets the person change which photos a `limited` app sees: iOS 15+
 *   `presentLimitedLibraryPicker` over the top view controller, Android 14+ the system's selected-photos prompt again.
 *   It resolves when the picker closes, with the access then. `unsupported` elsewhere; `invalid-option` unless access is
 *   `limited`.
 * - `listAssets({cursor, pageSize, mediaTypes})` lists the photos and videos the app can see, newest first (creation
 *   date; Android: date taken, else date added), `pageSize` at a time (≥ 1; no ceiling of ours) from `cursor` ('' = the
 *   newest). `nextCursor` is '' after the last page. A cursor is opaque: Android's names the last row (a keyset, so an
 *   asset added or removed between pages shifts nothing); iOS's a position in the list as it was, so after a library
 *   change it answers `stale-cursor` (start again from ''). Each asset: `id` (iOS a PhotoKit local identifier, Android a MediaStore
 *   content URI), `mediaType` (`image` or `video`), the pixel `width` and `height` (0 when unknown), `creationDate`
 *   (milliseconds since 1970; -1 when unknown) and `duration` (seconds; 0 for an image). `denied` without access.
 * - `listAlbums({mediaTypes})` (named feature `albums`) lists the albums the app can see that hold at least one photo or
 *   video of those types, each with its `id`, `title`, `kind` (`smart`: the system's own albums — iOS Favorites,
 *   Videos, Screenshots, … but not the whole library, which is `listAssets` without an album; `user`: an album the person
 *   made, and every Android bucket, a folder of media) and `count` (of those types, as the app sees them: with
 *   `limited` access only the selected items count). iOS: smart albums in PhotoKit's order, then the person's albums in
 *   their order; Android: buckets newest first by their newest item. `listAssets({albumId})` (same feature) lists one
 *   album's items with the same order and cursor rules; an id this module did not answer is `not-found`.
 * - `getAssetInfo({id})` (named feature `asset-info`) reads one asset's stored file: its `name` (the original file name,
 *   `IMG_0042.HEIC`), `mimeType` ('' when unknown) and `size` in bytes (-1 when the platform does not say without
 *   reading the file: iOS). `not-found` for an id that is not visible to the app. No location or other metadata.
 * - `exportAssets({requestId, ids, format, maxPixels, quality, allowNetwork})` writes each asset to a file in the
 *   calling runtime's AstryxFiles cache (`<caches>/AstryxFiles/<namespace>/photo-<sha256 hex>.<ext>`), in the order
 *   asked. `format` `original`: the stored bytes (an iOS HEIC stays HEIC; a video its own container); `jpeg`: an image as
 *   a JPEG upright (orientation applied), its longest side at most `maxPixels` (0 = full size) at `quality` (0–1), and
 *   a video as an MP4 (iOS re-encodes a QuickTime movie; Android copies the stored file and reports its own type when it
 *   is not MP4). `allowNetwork` lets iOS download an iCloud-only original first (progress counts it). One asset's
 *   failure never fails the rest: `files` lists what was written, `failures` the ids that were not, each with its
 *   reason: `missing` (no such asset, or not visible to this app), `download-failed` (iCloud), `unreadable`, `no-space`,
 *   `io`, `cancelled`. Progress arrives as `onExportProgress` (at most about ten times a second per asset).
 * - `cancelExport({requestId})` stops that export: queued assets never start, the one in flight stops and deletes what
 *   it wrote; the export resolves `cancelled`, keeping the files already written in `files`. `not-found` when nothing
 *   of that id runs.
 * - `saveToLibrary({uri, mediaType})` (named feature `save-to-library`) adds one image or video file the app holds to the
 *   person's photo library with the narrowest access each platform has, never read access: iOS asks PHPhotoLibrary for
 *   `PHAccessLevelAddOnly` (the add-only prompt, once) and writes a PHAssetCreationRequest from the file (copied, never
 *   moved); Android inserts a MediaStore row (API 29+: `IS_PENDING` while the bytes are written into Pictures or Movies,
 *   no permission; API 24–28: WRITE_EXTERNAL_STORAGE, asked through the engine's prompter, the file written into the
 *   public Pictures or Movies folder and its row inserted). `uri` is a `file://` URI (Android also a `content://` URI the
 *   app can read); `mediaType` is `image`, `video` or '' (from the file's type). It answers `id` (iOS the new asset's
 *   PhotoKit local identifier, Android its MediaStore content URI; '' when the platform gives none) and the `mediaType`
 *   written. Reasons: `not-declared` (the app did not opt the save in: iOS Info.plist has no
 *   NSPhotoLibraryAddUsageDescription; Android the `<application>` meta-data `org.astryx.platform.photos.saveToLibrary`
 *   is absent, or on API 28 and below the merged manifest lacks WRITE_EXTERNAL_STORAGE — the config plugin writes them
 *   with `photos.saveToLibrary`), `denied` (the person refused, or a device policy forbids it), `unsupported-type`
 *   (neither an image nor a video, or a file the library refuses), `not-found` (no readable file at `uri`),
 *   `invalid-option`, `no-space`, `io`, `not-allowed` (a hosted project's runtime), `unavailable` (the module was torn
 *   down, or on Android no activity to show the write prompt over) and `error` (the platform failed otherwise). Saves
 *   asked while Android's write prompt shows wait for its one answer. Nothing is left behind on a failure (Android
 *   deletes its pending row).
 * - `onLibraryChange` fires when the visible library changes (an asset added, removed or edited; a new limited selection;
 *   access turned on or off in Settings), at most about once a second, after the first `getAccess`, `requestAccess` or
 *   `listAssets` of the runtime.
 *
 * A hosted project's runtime gets `not-allowed` from every method: the person's photo library is the app's alone (the
 * module and the thumbnail view are not served to projects).
 *
 * Owner: @astryxdesign/react-native. Platforms: iOS, Android. Since: 2026-11-13.
 * Stability: lab.
 *
 * What it carries: The first release: `getAccess`, `requestAccess`, `presentLimitedPicker`, `listAssets`,
 * `exportAssets`, `cancelExport`, `onLibraryChange`, `onExportProgress`. Every method is optional (R3), takes at most
 * one request object (R4) and resolves `{status: 'ok' | 'cancelled' | 'error', reason, message}` (R5, R11). Reasons
 * beside the per-asset ones above: `denied` (no access), `invalid-option`, `not-found` (`listAssets` with an album id, `getAssetInfo`: no such album or asset visible to the app), `stale-cursor` (`listAssets`: the library
 * changed since that cursor's page; start again from ''), `unsupported`, `unavailable` (the module was torn down
 * during a reload), `no-space`, `io`, and the common `not-allowed`. An iCloud download that makes no progress for ten
 * minutes fails that asset `download-failed`.
 *
 * Version history: 1 — initial. Named features since (platform/contracts/features.json): `albums`, `asset-info`,
 * `save-to-library`.
 */
import {TurboModuleRegistry} from 'react-native';
import type {CodegenTypes, TurboModule} from 'react-native';

export type PhotoAccessResult = {
  /** `ok` or `error`. */
  status: string;
  reason: string;
  message: string;
  /** `full`, `limited`, `denied`, `restricted` or `undetermined`. */
  access: string;
  /** Whether `requestAccess` would show the system prompt now. */
  canAsk: boolean;
};

export type PhotoListRequest = {
  /** '' = the newest; else a `nextCursor` this module answered. */
  cursor: string;
  /** Assets in this page (≥ 1). */
  pageSize: number;
  /** `image`, `video`; empty = both. */
  mediaTypes: ReadonlyArray<string>;
  /** Feature `albums`: one album's items (an id `listAlbums` answered); absent or '' = the whole library. */
  albumId?: string;
};

export type PhotoAlbumRequest = {
  /** `image`, `video`; empty = both. An album counts and is listed by these types only. */
  mediaTypes: ReadonlyArray<string>;
};

export type PhotoAlbumRecord = {
  id: string;
  title: string;
  /** `smart` (the system's own album) or `user` (one the person made; every Android bucket). */
  kind: string;
  /** Items of the asked types the app can see in it (≥ 1). */
  count: number;
};

export type PhotoAlbumResult = {
  /** `ok` or `error`. */
  status: string;
  reason: string;
  message: string;
  albums: ReadonlyArray<PhotoAlbumRecord>;
};

export type PhotoAssetInfoRequest = {
  id: string;
};

export type PhotoAssetInfoResult = {
  /** `ok` or `error` (`not-found`, `denied`). */
  status: string;
  reason: string;
  message: string;
  id: string;
  /** The stored file's original name. */
  name: string;
  /** '' when unknown. */
  mimeType: string;
  /** Bytes; -1 when unknown. */
  size: number;
};

export type PhotoAssetRecord = {
  id: string;
  /** `image` or `video`. */
  mediaType: string;
  width: number;
  height: number;
  /** Milliseconds since 1970, or -1 when unknown. */
  creationDate: number;
  /** Seconds (0 for an image). */
  duration: number;
};

export type PhotoListResult = {
  /** `ok` or `error`. */
  status: string;
  reason: string;
  message: string;
  assets: ReadonlyArray<PhotoAssetRecord>;
  /** '' after the last page. */
  nextCursor: string;
};

export type PhotoExportRequest = {
  /** The caller's id for this export (unique in the runtime): `cancelExport` and `onExportProgress` name it. */
  requestId: string;
  ids: ReadonlyArray<string>;
  /** `original` or `jpeg`. */
  format: string;
  /** `jpeg` images: the longest side's bound in pixels; 0 = full size. */
  maxPixels: number;
  /** `jpeg`: 0–1. */
  quality: number;
  /** iOS: download an iCloud-only original first. */
  allowNetwork: boolean;
};

export type PhotoExportedFile = {
  id: string;
  /** The file's `file://` URI in the runtime's AstryxFiles cache. */
  uri: string;
  /** Its AstryxFiles cache name (`photo-<sha256 hex>.<ext>`). */
  name: string;
  mimeType: string;
  /** `image` or `video`. */
  mediaType: string;
  width: number;
  height: number;
  /** Bytes. */
  size: number;
};

export type PhotoExportFailure = {
  id: string;
  reason: string;
  message: string;
};

export type PhotoExportResult = {
  /** `ok`, `cancelled` or `error`. */
  status: string;
  reason: string;
  message: string;
  files: ReadonlyArray<PhotoExportedFile>;
  failures: ReadonlyArray<PhotoExportFailure>;
};

export type PhotoCancelExportRequest = {
  requestId: string;
};

export type PhotoCancelExportResult = {
  /** `ok` or `error` (`not-found`). */
  status: string;
  reason: string;
  message: string;
};

export type PhotoSaveRequest = {
  /** A `file://` URI (Android: also a `content://` URI the app can read). */
  uri: string;
  /** `image`, `video`, or '' (from the file's type). */
  mediaType: string;
};

export type PhotoSaveResult = {
  /** `ok` or `error` (`not-declared`, `denied`, `unsupported-type`, `not-found`, `invalid-option`, `no-space`, `io`). */
  status: string;
  reason: string;
  message: string;
  /** The new asset's id (iOS a PhotoKit local identifier, Android a MediaStore content URI); '' when none. */
  id: string;
  /** `image` or `video`: what was written. */
  mediaType: string;
};

export type PhotoLibraryChange = {
  /** `library` (assets changed) or `access` (the access changed). */
  reason: string;
};

export type PhotoExportProgress = {
  requestId: string;
  /** The asset being written. */
  id: string;
  /** Its place in the request, 0-based, and the request's count. */
  index: number;
  count: number;
  /** That asset's progress, 0–1 (an iCloud download, then the write). */
  fraction: number;
};

export interface Spec extends TurboModule {
  /** Spec evolution rules (README): this module's behaviour revision (see the history above). */
  getConstants(): {version: number};
  getAccess?(): Promise<PhotoAccessResult>;
  requestAccess?(): Promise<PhotoAccessResult>;
  presentLimitedPicker?(): Promise<PhotoAccessResult>;
  listAssets?(request: PhotoListRequest): Promise<PhotoListResult>;
  listAlbums?(request: PhotoAlbumRequest): Promise<PhotoAlbumResult>;
  getAssetInfo?(request: PhotoAssetInfoRequest): Promise<PhotoAssetInfoResult>;
  exportAssets?(request: PhotoExportRequest): Promise<PhotoExportResult>;
  cancelExport?(
    request: PhotoCancelExportRequest,
  ): Promise<PhotoCancelExportResult>;
  saveToLibrary?(request: PhotoSaveRequest): Promise<PhotoSaveResult>;
  readonly onLibraryChange: CodegenTypes.EventEmitter<PhotoLibraryChange>;
  readonly onExportProgress: CodegenTypes.EventEmitter<PhotoExportProgress>;
}

/** This module's behaviour revision, `getConstants().version`: the latest entry of the version history above (contracts.json reads it). */
export const REVISION = 1;

export default TurboModuleRegistry.get<Spec>('AstryxPhotoLibrary');
