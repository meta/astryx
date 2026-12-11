// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `AstryxFiles`: files in the app's cache, and saving or sharing a file through the system. Exploration-only; no
 * third-party dependency.
 *
 * The verb table (the `*Cache` names and `exportFile` stay as deprecated aliases until 0.8.0):
 *
 * - `write(name, data, {encoding?})` writes `<caches>/AstryxFiles/<namespace>/<name>` and resolves its `file://` URI
 *   (namespaced natively as AstryxStorage is); `read(name, {encoding?})` (`data: null` when missing), `remove(name)`.
 *   The system may clear the cache when space runs low; keep data that must last in AstryxStorage.
 * - The cache as a directory (module version 2): `download(url, {name?, headers?, …})` fetches a URL into the cache
 *   natively (the body never crosses the bridge); `list({prefix?})` (most recently used first), `trim({maxBytes?,
 *   maxAgeMs?})` (least recently used out first; the budget is the app's), `clear({prefix?})`. Reads and downloads
 *   count as use. A download followed by a trim is two calls (`download`, then `trim`); the `trimTo` option that chained
 *   them is deprecated.
 * - `saveAs(uri, {name?, mimeType?, rootTag?})` → `{ok: true, uri}`: iOS opens the document picker in export mode (the
 *   person picks a folder in Files); Android opens the Storage Access Framework's create-document picker and copies
 *   the file there. `share(uri, {name?, mimeType?, rootTag?})` → `{ok: true, isCompleted}`: the share sheet (Android
 *   through the package's FileProvider; files in the app's cache or files directory). `isCompleted` is `true` where
 *   the platform saw an activity complete (iOS), `null` where it cannot say — Android reports only that the sheet
 *   opened, and a binary before the field says nothing — so a "Shared" confirmation hangs on `true`, not on `ok`. Both
 *   present over the calling surface when `rootTag` is given
 *   (`useSurfaceRootTag()` in the library); the person backing out is `{ok: false, reason: 'cancelled'}` (src/result.ts:
 *   the one failure that is not an error).
 * - Bounded, cancellable downloads (module version 3): `redirect` (`follow` by default: a cross-origin hop drops
 *   credentials and every header outside the safe list; https → http refused; at most 20 hops), `credentials` (`omit` by
 *   default on both platforms), `timeoutMs` (inactivity, 60 s by default), `signal` (an AbortSignal: aborting resolves
 *   `cancelled`) and `onProgress`. On an older binary a `signal`, `onProgress`, `timeoutMs` or non-default `redirect`
 *   answers `unsupported` — the binary predates the option (src/result.ts) — never a quietly weaker download.
 * - Every call resolves an `AstryxResult`, never rejects. `isAvailable()` is true only from a Files 2 binary (every
 *   method of the object runs there; src/capability.ts — revision 3 adds download options, which an older binary answers
 *   `unsupported`, not methods); `version()` says which revision this binary has.
 */
import type {AstryxCapability} from '../capability';
import {
  callNative,
  failed,
  failureFrom,
  list,
  num,
  str,
  type RawResult,
} from '../nativeCall';
import {hasModuleVersion, moduleVersion} from '../modules';
import {fail, type AstryxFailure, type AstryxResult} from '../result';
import type {Spec as FilesSpec} from '../specs/NativeAstryxFiles';
import {filesModule} from './module';
import {prefixOf, type StoragePrefixOptions} from './prefix';
import {meetsRevision} from '../revisionEpoch';

/** The reasons `AstryxFiles` answers besides the common ones (src/result.ts). */
export type FilesReason =
  | 'invalid-name'
  | 'invalid-data'
  | 'invalid-mode'
  | 'missing-file'
  | 'no-space'
  | 'no-window'
  | 'busy'
  | 'invalid-url'
  | 'invalid-option'
  /** @deprecated Never answered: an option this binary predates is the common `unsupported` (src/result.ts). Removed in 0.8.0. */
  | 'unsupported-option'
  | 'http'
  | 'redirect'
  | 'timeout'
  | 'network'
  | 'io'
  /** Android: a runtime that is neither the app's nor a registered Preview project's (AstryxPlatform.registerAppRuntime). */
  | 'no-namespace';

export type WriteResult = AstryxResult<
  {uri: string; size: number},
  FilesReason
>;
export type ReadResult = AstryxResult<
  {data: string | null; uri: string | null},
  FilesReason
>;
export type RemoveResult = AstryxResult<Record<never, never>, FilesReason>;
/** `httpStatus` on a failure is the one documented detail (src/result.ts: `reason` stays what an app branches on). */
export type DownloadResult =
  | AstryxResult<
      {
        uri: string;
        name: string;
        size: number;
        mimeType: string | null;
        httpStatus: number;
      },
      FilesReason
    >
  | (AstryxFailure<FilesReason> & {httpStatus?: number});
export type ListResult = AstryxResult<
  {directory: string; entries: CacheEntry[]; totalBytes: number},
  FilesReason
>;
export type TrimResult = AstryxResult<
  {removedCount: number; removedBytes: number; remainingBytes: number},
  FilesReason
>;
/**
 * `ok`: the share sheet ran. `isCompleted` is `true` when the platform saw an activity complete (iOS; the person backing
 * out is `cancelled` there), `null` when it cannot say: Android reports that the sheet opened and nothing after it, and
 * a binary before the field (0.1) says nothing. Confirm a share on `isCompleted === true`, never on `ok` alone.
 */
export type ShareResult = AstryxResult<
  {isCompleted: boolean | null},
  FilesReason
>;
/** The copy's URI where the person saved it, or the person backed out (`cancelled`). */
export type SaveAsResult = AstryxResult<{uri: string}, FilesReason>;

/** @deprecated Use `WriteResult`. Removed in 0.8.0. */
export type WriteCacheResult = WriteResult;
/** @deprecated Use `ReadResult`. Removed in 0.8.0. */
export type ReadCacheResult = ReadResult;
/** @deprecated Use `RemoveResult`. Removed in 0.8.0. */
export type RemoveCacheResult = RemoveResult;
/** @deprecated Use `ListResult`. Removed in 0.8.0. */
export type ListCacheResult = ListResult;
/** @deprecated Use `TrimResult`. Removed in 0.8.0. */
export type TrimCacheResult = TrimResult;
/**
 * `exportFile`'s result: `outcome` says which happened, `saved` (with the copy's URI) or `shared` (`uri` null).
 * @deprecated Use `saveAs` (`SaveAsResult`) or `share` (`ShareResult`): the caller chose the mode. Removed in 0.8.0.
 */
export type ExportResult = AstryxResult<
  {outcome: 'saved' | 'shared'; uri: string | null},
  FilesReason
>;

/** @deprecated Use `AstryxFailure<FilesReason>`. Removed in 0.8.0. */
export type FilesFailure = AstryxFailure<FilesReason>;
/** @deprecated Use `WriteResult`. Removed in 0.8.0. */
export type CacheFile = WriteResult;
/** @deprecated Use `ReadResult`. Removed in 0.8.0. */
export type CacheRead = ReadResult;
/** @deprecated Use `SaveAsResult` or `ShareResult`; a cancelled export is now `{ok: false, reason: 'cancelled'}`. Removed in 0.8.0. */
export type ExportOutcome = ExportResult;
/** @deprecated Use `DownloadResult`. Removed in 0.8.0. */
export type Download = DownloadResult;
/** @deprecated Use `ListResult`. Removed in 0.8.0. */
export type CacheList = ListResult;
/** @deprecated Use `TrimResult`. Removed in 0.8.0. */
export type CacheTrim = TrimResult;

/** The part of an AbortSignal `download` uses (React Native's AbortController provides one). */
export interface DownloadAbortSignal {
  readonly aborted: boolean;
  addEventListener(type: 'abort', listener: () => void): void;
  removeEventListener(type: 'abort', listener: () => void): void;
}

export interface DownloadProgress {
  receivedBytes: number;
  /** The response's length; null when the server did not say. */
  totalBytes: number | null;
}

export interface DownloadOptions {
  /** The cache file name; default: a hash of the URL plus its extension (the same URL lands on the same file). */
  name?: string;
  /**
   * Request headers, e.g. `{Authorization: 'Bearer …'}`. A followed cross-origin redirect keeps only `Accept*`,
   * `User-Agent`, `Range` and `If-*` (module version 3).
   */
  headers?: Readonly<Record<string, string>>;
  /** `follow` (default), `same-origin` (a cross-origin redirect fails with `redirect`) or `error` (any redirect fails). */
  redirect?: 'follow' | 'same-origin' | 'error';
  /** `omit` (default: no cookies sent or stored) or `include` (the runtime's cookie jar, per hop). */
  credentials?: 'omit' | 'include';
  /** Fail with `timeout` when no byte arrives for this long; default 60 000. */
  timeoutMs?: number;
  /** Aborting it cancels the download: `{ok: false, reason: 'cancelled'}`. */
  signal?: DownloadAbortSignal;
  /** Called as bytes arrive (at most about ten times a second). */
  onProgress?: (progress: DownloadProgress) => void;
  /** @deprecated Call `trim({maxBytes})` after the download. Removed in 0.8.0. */
  trimTo?: number;
}

/** How a file is handed to the system (`share`, `saveAs`). */
export interface FileHandoffOptions {
  /** The suggested file name; default: the source's own. */
  name?: string;
  /** The media type; default: from the name's extension. */
  mimeType?: string;
  /** The calling surface's root tag, so the picker or sheet presents over it. */
  rootTag?: number;
}
export type ShareOptions = FileHandoffOptions;
export type SaveAsOptions = FileHandoffOptions;

export interface CacheEntry {
  name: string;
  uri: string;
  size: number;
  /** Last write, read or download (ms since 1970). */
  usedAt: number;
}

/** @deprecated Use `saveAs(uri, options)` or `share(uri, options)` (`FileHandoffOptions`). Removed in 0.8.0. */
export interface ExportOptions extends FileHandoffOptions {
  mode: 'save' | 'share';
}

const REASONS: ReadonlySet<string> = new Set<
  FilesReason | 'cancelled' | 'error'
>([
  'invalid-name',
  'invalid-data',
  'invalid-mode',
  'missing-file',
  'no-space',
  'no-window',
  'busy',
  'invalid-url',
  'invalid-option',
  'unsupported-option',
  'http',
  'redirect',
  'timeout',
  'network',
  'io',
  'no-namespace',
  'cancelled',
  'error',
]);

let nextDownload = 0;
/** A download id unique in this runtime (the native side keys cancel and progress by it). */
function downloadId(): string {
  nextDownload += 1;
  return `dl-${Date.now().toString(36)}-${nextDownload}`;
}

type ProgressSubscription = {remove(): void};
type ProgressEmitter = (
  listener: (event: {
    downloadId?: unknown;
    receivedBytes?: unknown;
    totalBytes?: unknown;
  }) => void,
) => ProgressSubscription;

let override: FilesSpec | null | undefined;
const files = (): FilesSpec | null =>
  override !== undefined ? override : filesModule;

/** @internal The files module every AstryxFiles call uses (the test seam's override when set): readBundledAsset reads through it too. */
export function filesModuleForCalls(): FilesSpec | null {
  return files();
}

/** @internal Test seam (`/testing`): replace the files module (`undefined` restores it, `null` simulates its absence). */
export function setFilesModuleForTesting(
  next: FilesSpec | null | undefined,
): void {
  override = next;
}

const call = (method: keyof FilesSpec, request: object) =>
  callNative(files(), method, request);
const failure = (raw: RawResult) => failureFrom<FilesReason>(raw, REASONS);

function trimOutcome(raw: RawResult | AstryxFailure<never>): TrimResult {
  if (failed(raw)) return raw;
  if (str(raw?.status) !== 'ok') return failure(raw);
  return {
    ok: true,
    removedCount: num(raw?.removedCount),
    removedBytes: num(raw?.removedBytes),
    remainingBytes: num(raw?.remainingBytes),
  };
}

/** What the native `exportFile` answered, read for `saveAs`, `share` and the deprecated `exportFile`. */
type NativeExportOutcome = AstryxResult<
  {
    outcome: 'saved' | 'shared';
    uri: string | null;
    isCompleted: boolean | null;
  },
  FilesReason
>;

/** The native `exportFile` call behind `saveAs`, `share` and the deprecated `exportFile`. */
async function exportThrough(
  uri: string,
  mode: 'save' | 'share',
  options: FileHandoffOptions,
): Promise<NativeExportOutcome> {
  const raw = await call('exportFile', {
    uri,
    mode,
    ...(options.name ? {name: options.name} : null),
    ...(options.mimeType ? {mimeType: options.mimeType} : null),
    ...(options.rootTag !== undefined ? {rootTag: options.rootTag} : null),
  });
  if (failed(raw)) return raw;
  const status = str(raw?.status);
  // `isCompleted` (0.1, an optional result key): iOS says true once an activity completed; Android and older binaries say nothing.
  if (status === 'saved' || status === 'shared')
    return {
      ok: true,
      outcome: status,
      uri: str(raw?.uri) || null,
      isCompleted:
        typeof raw?.isCompleted === 'boolean' ? raw.isCompleted : null,
    };
  // The native side reports the person's Cancel as its own status (the first release's shape); the one reason here.
  if (status === 'cancelled') return {ok: false, reason: 'cancelled'};
  return failure(raw);
}

export interface TrimOptions {
  /** Evict least recently used files until the cache is at most this many bytes. */
  maxBytes?: number;
  /** Evict files not used for longer than this. */
  maxAgeMs?: number;
}

/** The shape of `AstryxFiles` (what apps program against; `/testing` ships `mockFiles()` for it). */
export interface AstryxFilesApi extends AstryxCapability {
  /** Writes `data` (`utf8` by default, or `base64`) to the cache file `name`; resolves its `file://` URI and size. */
  write(
    name: string,
    data: string,
    options?: {encoding?: 'utf8' | 'base64'},
  ): Promise<WriteResult>;
  /** The cache file's contents (`data: null` when there is none), in the encoding asked for. */
  read(
    name: string,
    options?: {encoding?: 'utf8' | 'base64'},
  ): Promise<ReadResult>;
  /** Removes the cache file `name`; `ok` whether or not it was there (`invalid-name`, `io`). */
  remove(name: string): Promise<RemoveResult>;
  /**
   * Fetches `url` into the cache natively (the body never crosses the bridge) and resolves the file's URI, name, size,
   * media type and HTTP status. `http` (a status outside 2xx, with `httpStatus`), `redirect` (refused by the rule or the
   * mode), `timeout`, `network`, `cancelled` (the `signal` aborted), `invalid-url`, `invalid-name`, `invalid-option`,
   * `no-space`, `io`; `unsupported` for a Files 3 option (`signal`, `onProgress`, `timeoutMs`, `credentials`, a
   * non-default `redirect`) on an older binary.
   */
  download(url: string, options?: DownloadOptions): Promise<DownloadResult>;
  /** The cache's files, most recently used first, or only those whose name starts with `prefix`. */
  list(options?: StoragePrefixOptions): Promise<ListResult>;
  /** Evicts least recently used files first until the cache fits `maxBytes` and nothing is older than `maxAgeMs`. */
  trim(options: TrimOptions): Promise<TrimResult>;
  /** Removes every cached file, or only those whose name starts with `prefix`. */
  clear(options?: StoragePrefixOptions): Promise<TrimResult>;
  /**
   * The system share sheet for the file at `uri`. `ok` once the sheet ran; `isCompleted` is `true` where the platform
   * saw an activity complete (iOS) and `null` where it cannot say (Android: the sheet opened; a binary before the
   * field) — confirm on `isCompleted === true`. The person backing out is `cancelled`.
   */
  share(uri: string, options?: ShareOptions): Promise<ShareResult>;
  /** The system's save-to picker for the file at `uri`; `ok` with the copy's URI. */
  saveAs(uri: string, options?: SaveAsOptions): Promise<SaveAsResult>;
  /** @deprecated Use `write`. Removed in 0.8.0. */
  writeCache(
    name: string,
    data: string,
    options?: {encoding?: 'utf8' | 'base64'},
  ): Promise<WriteResult>;
  /** @deprecated Use `read`. Removed in 0.8.0. */
  readCache(
    name: string,
    options?: {encoding?: 'utf8' | 'base64'},
  ): Promise<ReadResult>;
  /** @deprecated Use `remove`. Removed in 0.8.0. */
  removeCache(name: string): Promise<RemoveResult>;
  /** @deprecated Use `list({prefix})`. Removed in 0.8.0. */
  listCache(options?: StoragePrefixOptions): Promise<ListResult>;
  /** @deprecated Use `list({prefix})`. Removed in 0.8.0. */
  listCache(prefix: string): Promise<ListResult>;
  /** @deprecated Use `trim`. Removed in 0.8.0. */
  trimCache(options: TrimOptions): Promise<TrimResult>;
  /** @deprecated Use `clear({prefix})`. Removed in 0.8.0. */
  clearCache(options?: StoragePrefixOptions): Promise<TrimResult>;
  /** @deprecated Use `clear({prefix})`. Removed in 0.8.0. */
  clearCache(prefix: string): Promise<TrimResult>;
  /** @deprecated Use `saveAs(uri, options)` or `share(uri, options)`. Removed in 0.8.0. */
  exportFile(uri: string, options: ExportOptions): Promise<ExportResult>;
}

export const AstryxFiles: AstryxFilesApi = {
  /** Linked and every method runs: the cache-directory methods are Files 2, so a Files 1 binary answers false (they would answer `unsupported`). */
  isAvailable(): boolean {
    return hasModuleVersion(files(), 2);
  },
  version(): number | null {
    return moduleVersion(files());
  },
  async write(name, data, options = {}) {
    const raw = await call('writeCache', {
      name,
      data,
      ...(options.encoding ? {encoding: options.encoding} : null),
    });
    if (failed(raw)) return raw;
    if (str(raw?.status) !== 'ok') return failure(raw);
    return {ok: true, uri: str(raw?.uri), size: num(raw?.size)};
  },
  async read(name, options = {}) {
    const raw = await call('readCache', {
      name,
      ...(options.encoding ? {encoding: options.encoding} : null),
    });
    if (failed(raw)) return raw;
    const status = str(raw?.status);
    if (status === 'found')
      return {ok: true, data: str(raw?.data), uri: str(raw?.uri) || null};
    if (status === 'missing') return {ok: true, data: null, uri: null};
    return failure(raw);
  },
  async remove(name) {
    const raw = await call('removeCache', {name});
    if (failed(raw)) return raw;
    return str(raw?.status) === 'ok' ? {ok: true} : failure(raw);
  },
  async download(url, options = {}) {
    const module = files();
    // A hand-set Origin never goes (any case; the native side drops it too, for a caller that skips this wrapper), and
    // neither does the platform's internal Origin-mode header (src/network/origin.ts): a download takes no mode.
    const headers = Object.entries(options.headers ?? {})
      .filter(
        ([name]) =>
          !['origin', 'x-astryx-origin'].includes(name.trim().toLowerCase()),
      )
      .map(([name, value]) => ({name, value}));
    const isCurrent = meetsRevision(moduleVersion(module), 3);
    // Any explicit Files 3 option on an older binary is refused, never dropped (a quietly weaker download). Without one,
    // an older binary's own rule applies (its redirects; on iOS cookies may travel by default).
    const needsCurrent =
      options.signal !== undefined ||
      options.onProgress !== undefined ||
      options.timeoutMs !== undefined ||
      options.credentials !== undefined ||
      (options.redirect !== undefined && options.redirect !== 'follow');
    if (module !== null && !isCurrent && needsCurrent)
      return fail<FilesReason>(
        'unsupported',
        'This binary predates bounded downloads (AstryxFiles 3)',
      );
    if (options.signal?.aborted) return {ok: false, reason: 'cancelled'};
    const id = downloadId();
    let subscription: ProgressSubscription | null = null;
    const emitter = (module as {onDownloadProgress?: unknown} | null)
      ?.onDownloadProgress;
    if (options.onProgress && typeof emitter === 'function') {
      const onProgress = options.onProgress;
      subscription = (emitter as ProgressEmitter).call(module, event => {
        if (event?.downloadId !== id) return;
        const total = num(event.totalBytes);
        onProgress({
          receivedBytes: num(event.receivedBytes),
          totalBytes: total >= 0 ? total : null,
        });
      });
    }
    const abort = () => {
      callNative(files(), 'cancelDownload', {downloadId: id}).catch(
        () => undefined,
      );
    };
    options.signal?.addEventListener('abort', abort);
    let raw: RawResult | AstryxFailure<never>;
    try {
      raw = await call('downloadToCache', {
        url,
        ...(options.name ? {name: options.name} : null),
        ...(headers.length > 0 ? {headers} : null),
        ...(isCurrent
          ? {
              downloadId: id,
              ...(options.redirect !== undefined
                ? {redirect: options.redirect}
                : null),
              ...(options.credentials !== undefined
                ? {credentials: options.credentials}
                : null),
              ...(options.timeoutMs !== undefined
                ? {timeoutMs: options.timeoutMs}
                : null),
              ...(subscription !== null ? {reportsProgress: true} : null),
            }
          : null),
      });
    } finally {
      options.signal?.removeEventListener('abort', abort);
      subscription?.remove();
    }
    if (failed(raw)) return raw;
    if (str(raw?.status) !== 'ok') {
      if (str(raw?.reason) === 'cancelled')
        return {ok: false, reason: 'cancelled'};
      return {...failure(raw), httpStatus: num(raw?.httpStatus)};
    }
    const result: DownloadResult = {
      ok: true,
      uri: str(raw?.uri),
      name: str(raw?.name),
      size: num(raw?.size),
      mimeType: str(raw?.mimeType) || null,
      httpStatus: num(raw?.httpStatus),
    };
    if (options.trimTo !== undefined)
      await AstryxFiles.trim({maxBytes: options.trimTo});
    return result;
  },
  async list(options) {
    const prefix = prefixOf(options);
    const raw = await call('listCache', prefix ? {prefix} : {});
    if (failed(raw)) return raw;
    if (str(raw?.status) !== 'ok') return failure(raw);
    const entries = (
      list(raw?.entries) as ReadonlyArray<Readonly<Record<string, unknown>>>
    ).map(entry => ({
      name: str(entry?.name),
      uri: str(entry?.uri),
      size: num(entry?.size),
      usedAt: num(entry?.usedAt),
    }));
    return {
      ok: true,
      directory: str(raw?.directory),
      entries,
      totalBytes: num(raw?.totalBytes),
    };
  },
  async trim(options) {
    return trimOutcome(
      await call('trimCache', {
        ...(options.maxBytes !== undefined
          ? {maxBytes: options.maxBytes}
          : null),
        ...(options.maxAgeMs !== undefined
          ? {maxAgeMs: options.maxAgeMs}
          : null),
      }),
    );
  },
  async clear(options) {
    const prefix = prefixOf(options);
    return trimOutcome(await call('clearCache', prefix ? {prefix} : {}));
  },
  async share(uri, options = {}) {
    const result = await exportThrough(uri, 'share', options);
    return result.ok ? {ok: true, isCompleted: result.isCompleted} : result;
  },
  async saveAs(uri, options = {}) {
    const result = await exportThrough(uri, 'save', options);
    if (!result.ok) return result;
    // The picker always answers a location; a binary that did not say which is `error` (never a success without its URI).
    return result.uri !== null
      ? {ok: true, uri: result.uri}
      : {
          ok: false,
          reason: 'error',
          message: 'The save finished without a location',
        };
  },
  // The deprecated names (until 0.8.0) over the verbs.
  writeCache(name, data, options) {
    return AstryxFiles.write(name, data, options);
  },
  readCache(name, options) {
    return AstryxFiles.read(name, options);
  },
  removeCache(name) {
    return AstryxFiles.remove(name);
  },
  listCache(options?: StoragePrefixOptions | string) {
    return AstryxFiles.list(
      typeof options === 'string' ? {prefix: options} : options,
    );
  },
  trimCache(options) {
    return AstryxFiles.trim(options);
  },
  clearCache(options?: StoragePrefixOptions | string) {
    return AstryxFiles.clear(
      typeof options === 'string' ? {prefix: options} : options,
    );
  },
  async exportFile(uri, options) {
    const result = await exportThrough(uri, options.mode, options);
    return result.ok
      ? {ok: true, outcome: result.outcome, uri: result.uri}
      : result;
  },
};
