// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for the files TurboModule (ios/files/AstryxFiles.mm; android/…/storage/AstryxFilesModule.kt): files in
 * the app's cache, and saving or sharing a file through the system (iOS: the document picker in export mode, or the
 * share sheet; Android: the Storage Access Framework's create-document picker, or the share chooser through the
 * package's FileProvider). The wrapper is `AstryxFiles` in src/storage/files.ts.
 *
 * Owner: @astryxdesign/react-native. Platforms: iOS, Android. Since: 2026-11-07.
 * Stability: exploration.
 *
 * Cache files are namespaced as AstryxStorage is (`<caches>/AstryxFiles/<namespace>/<name>`), decided natively. The
 * system may clear the cache when space runs low; keep data that must last in AstryxStorage.
 *
 * What it carries: The first release; the cache as a directory with eviction (`downloadToCache`, `listCache`,
 * `trimCache`, `clearCache`; reads and downloads mark a file used, so `trimCache` evicts the least recently used
 * first); bounded, cancellable downloads with the redirect rule: `downloadToCache` takes `redirect` (`follow` |
 * `same-origin` | `error`), `credentials` (`omit`, the default on both platforms, or `include`), `timeoutMs`
 * (inactivity; default 60 000) and a caller-chosen `downloadId` that `cancelDownload` and the `onDownloadProgress`
 * event name; a followed cross-origin hop drops `Authorization`, `Proxy-Authorization`, an explicit `Cookie` and every
 * header outside the safe list, https → http is refused in every mode, at most 20 hops; the reasons `redirect`,
 * `timeout`, `cancelled` and `invalid-option`; `readBundledAsset`: a file the running bundle ships, read natively and
 * streamed (no size limit) as `utf8` or `base64`; the app's runtime reads only its package / packaged assets /
 * `res/raw` and the running file bundle's own folder, a Preview project only files it may read (its own cache; iOS
 * also its encrypted in-memory files), never the host app's (`not-allowed`). Every method is optional (R3), takes one
 * request object (R4) and resolves an object with `reason` and `message` (R5); methods new since version 3 resolve
 * `status: 'ok' | 'cancelled' | 'error'` (R11).
 *
 * Version history: 1 — initial.
 */
import {TurboModuleRegistry} from 'react-native';
import type {CodegenTypes, TurboModule} from 'react-native';

export type CacheWriteRequest = {
  /** A file name (no path separators, not starting with a dot). */
  name: string;
  data: string;
  /** `utf8` (default) or `base64`. */
  encoding?: string;
};

export type CacheNameRequest = {
  name: string;
  /** For a read: `utf8` (default) or `base64`. */
  encoding?: string;
};

export type CacheWriteResult = {
  /** `ok` or `error`. */
  status: string;
  /** The written file as a `file://` URL. */
  uri: string;
  size: number;
  /** For `error`: `invalid-name`, `invalid-data`, `no-space`, `io` or `error`. */
  reason: string;
  message: string;
};

export type CacheReadResult = {
  /** `found`, `missing` or `error`. */
  status: string;
  data: string;
  uri: string;
  reason: string;
  message: string;
};

export type ExportRequest = {
  /** The file to save or share: a `file://` URL (Android also a `content://` URI). */
  uri: string;
  /** `save` (choose where to keep a copy) or `share` (the share sheet / chooser). */
  mode: string;
  /** The suggested file name; default: the source's last path component. */
  name?: string;
  /** The media type (`application/pdf`); default: from the name's extension. */
  mimeType?: string;
  /** The calling surface's root tag (RootTagContext): present over that surface; absent: the top-most. */
  rootTag?: number;
};

export type ExportResult = {
  /** `saved`, `shared`, `cancelled` or `unavailable`. */
  status: string;
  /** For `saved`: where the copy went (a `file://` URL on iOS, the created `content://` URI on Android), when known. */
  uri: string;
  /**
   * For `shared` (0.1, an optional result key): true where the platform saw an activity complete (iOS; backing out is
   * `cancelled` there). Android leaves it out — its chooser reports nothing after opening — as does a binary built
   * before it; JavaScript reads an absent key as "cannot say" (`isCompleted: null`), never as a completion.
   */
  isCompleted?: boolean;
  /** For `unavailable`: `missing-file`, `not-allowed` (a Preview project's source outside its cache), `invalid-mode`, `no-window`, `busy` or `error`. */
  reason: string;
  message: string;
};

export type DownloadHeader = {name: string; value: string};

export type DownloadRequest = {
  /** An `https://` (or `http://`, where the app's transport security allows it) URL. */
  url: string;
  /** The cache file name; default: a hash of the URL plus the URL path's extension. */
  name?: string;
  /** Request headers (an `Authorization` token, say). A followed cross-origin redirect drops every header outside the safe list (version 3). */
  headers?: ReadonlyArray<DownloadHeader>;
  /** Version 3: `follow` (default: the redirect rule above), `same-origin` (a cross-origin hop fails) or `error` (any redirect fails). */
  redirect?: string;
  /** Version 3: `omit` (default: no cookies sent or stored) or `include` (the runtime's jar, re-applied per hop). */
  credentials?: string;
  /** Version 3: fail with `timeout` when no byte arrives for this long (milliseconds; default 60 000). */
  timeoutMs?: number;
  /** Version 3: the caller's id for this download (unique among its runs), named by `cancelDownload` and `onDownloadProgress`. */
  downloadId?: string;
  /** Version 3: emit `onDownloadProgress` for this download (at most about ten times a second). */
  reportsProgress?: boolean;
};

export type CancelDownloadRequest = {downloadId: string};

export type CancelDownloadResult = {
  /** `ok` (a running download was cancelled: it resolves `cancelled`) or `error` (`not-found`: none with that id). */
  status: string;
  reason: string;
  message: string;
};

export type DownloadProgress = {
  downloadId: string;
  /** Bytes written to the cache so far. */
  receivedBytes: number;
  /** The response's length, or -1 when the server did not say. */
  totalBytes: number;
};

export type DownloadResult = {
  /** `ok` or `error`. */
  status: string;
  /** The cached file as a `file://` URL. */
  uri: string;
  name: string;
  size: number;
  /** The response's media type, when it named one. */
  mimeType: string;
  /** The HTTP status (0 when no response arrived). */
  httpStatus: number;
  /**
   * For `error`: `invalid-url`, `invalid-name`, `invalid-option`, `http` (a status outside 2xx), `redirect` (refused by
   * the rule or the mode), `timeout`, `cancelled` (cancelDownload), `network`, `no-space`, `io` or `error`.
   */
  reason: string;
  message: string;
};

export type CacheListRequest = {
  /** Only names starting with this. */
  prefix?: string;
};

export type CacheEntry = {
  name: string;
  uri: string;
  size: number;
  /** Last use (a write, read or download), milliseconds since 1970. */
  usedAt: number;
};

export type CacheListResult = {
  /** `ok` or `error`. */
  status: string;
  /** The namespace's cache directory as a `file://` URL. */
  directory: string;
  /** Most recently used first. */
  entries: ReadonlyArray<CacheEntry>;
  totalBytes: number;
  reason: string;
  message: string;
};

export type CacheTrimRequest = {
  /** Evict least recently used files until the total is at most this many bytes (the app's own budget). */
  maxBytes?: number;
  /** Evict files unused for longer than this many milliseconds. */
  maxAgeMs?: number;
};

export type CacheTrimResult = {
  /** `ok` or `error`. */
  status: string;
  removedCount: number;
  removedBytes: number;
  remainingBytes: number;
  reason: string;
  message: string;
};

export type BundledAssetRequest = {
  /**
   * The asset's URI as `Image.resolveAssetSource` gave it: iOS `file://…` (or a name in the app package), Android a bare
   * resource name (`res/raw`, else `drawable`), `file:///android_asset/…` or `asset://…`, `file://…` beside the running
   * file bundle; in a Preview project `file://…` it may read, or iOS `astryx-sealed://project/<path>`.
   */
  uri: string;
  /** `utf8` (default) or `base64`. */
  encoding?: string;
};

export type BundledAssetResult = {
  /** `ok` or `error`. */
  status: string;
  data: string;
  /** Bytes read. */
  size: number;
  /** For `error`: `not-allowed`, `missing-file`, `invalid-uri`, `invalid-option`, `invalid-data`, `io`, `no-namespace` or `error`. */
  reason: string;
  message: string;
};

export type CacheClearRequest = {
  /** Only names starting with this; default: everything in the namespace's cache. */
  prefix?: string;
};

export interface Spec extends TurboModule {
  /** Spec evolution rules (README): this module's behaviour revision (see the history above). */
  getConstants(): {version: number};
  writeCache?(request: CacheWriteRequest): Promise<CacheWriteResult>;
  readCache?(request: CacheNameRequest): Promise<CacheReadResult>;
  removeCache?(request: CacheNameRequest): Promise<CacheWriteResult>;
  exportFile?(request: ExportRequest): Promise<ExportResult>;
  downloadToCache?(request: DownloadRequest): Promise<DownloadResult>;
  listCache?(request: CacheListRequest): Promise<CacheListResult>;
  trimCache?(request: CacheTrimRequest): Promise<CacheTrimResult>;
  clearCache?(request: CacheClearRequest): Promise<CacheTrimResult>;
  /** Version 3: cancels the running download with that id (it resolves `cancelled`). */
  cancelDownload?(
    request: CancelDownloadRequest,
  ): Promise<CancelDownloadResult>;
  /** Version 4: a file the running bundle ships (the bundle's own assets only; see the version history). */
  readBundledAsset?(request: BundledAssetRequest): Promise<BundledAssetResult>;
  /** Version 3: a download's progress (only for a download started with `reportsProgress`); undefined on an older binary (the wrapper checks). */
  readonly onDownloadProgress: CodegenTypes.EventEmitter<DownloadProgress>;
}

/** This module's behaviour revision, `getConstants().version`: the latest entry of the version history above (contracts.json reads it). */
export const REVISION = 1;

export default TurboModuleRegistry.get<Spec>('AstryxFiles');
