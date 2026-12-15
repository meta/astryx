// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `AstryxPhotoLibrary`: the person's photo library, read (src/specs/photos/NativeAstryxPhotoLibrary.ts; iOS PhotoKit,
 * Android MediaStore). A recent-photos grid composes it with `PhotoThumbnail`:
 *
 *   const access = await AstryxPhotoLibrary.getAccess();          // never asks
 *   if (access.ok && access.access === 'undetermined') await AstryxPhotoLibrary.requestAccess();
 *   const page = await AstryxPhotoLibrary.listAssets({pageSize: 60});   // one album's: {albumId} from listAlbums()
 *   if (page.ok) show(page.assets);                                // <PhotoThumbnail assetId={asset.id} /> per cell
 *   const sub = AstryxPhotoLibrary.addChangeListener(() => reload());
 *   const saved = await AstryxPhotoLibrary.exportAssets(selectedIds, {format: 'jpeg', onProgress, signal});
 *   const added = await AstryxPhotoLibrary.saveToLibrary(photo.uri);   // add-only; opt in with photos.saveToLibrary
 *
 * Every call resolves an `AstryxResult`, never rejects: `no-module` / `not-linked` without the photos capability's native
 * code, `unsupported` on a binary without the method, `not-allowed` in a hosted project, and the reasons of
 * `PhotoLibraryReason`. Options are checked here before anything crosses (`invalid-option`).
 */
import {Platform} from 'react-native';
import {fail, type AstryxFailure} from '../index';
import {
  callNative,
  failed,
  failureFrom,
  list,
  moduleVersion,
  num,
  str,
} from '../host';
import type {RawResult} from '../nativeCall';
import {linkFailure} from '../capabilityLink';
import {photosHandles} from './handles';
import type {Spec as PhotoLibrarySpec} from '../specs/photos/NativeAstryxPhotoLibrary';
import type {
  AstryxPhotoLibraryApi,
  ExportedPhoto,
  ExportPhotosResult,
  PhotoAccess,
  PhotoAccessResult,
  PhotoAlbum,
  PhotoAlbumsResult,
  PhotoAsset,
  PhotoAssetInfoResult,
  PhotoExportItemFailure,
  PhotoExportItemReason,
  PhotoLibraryChangeEvent,
  PhotoLibraryReason,
  PhotoMediaType,
  PhotoPageResult,
  SaveToLibraryReason,
  SaveToLibraryResult,
} from './types';

export type {
  AstryxPhotoLibraryApi,
  ExportedPhoto,
  ExportPhotosOptions,
  ExportPhotosResult,
  ListAlbumsOptions,
  ListPhotosOptions,
  PhotoAlbum,
  PhotoAlbumsResult,
  PhotoAssetInfo,
  PhotoAssetInfoResult,
  PhotoAbortSignal,
  PhotoAccess,
  PhotoAccessResult,
  PhotoAccessState,
  PhotoAsset,
  PhotoExport,
  PhotoExportItemFailure,
  PhotoExportItemReason,
  PhotoExportProgressEvent,
  PhotoLibraryChangeEvent,
  PhotoLibraryReason,
  PhotoMediaType,
  PhotoPage,
  PhotoPageResult,
  SavedToLibrary,
  SaveToLibraryOptions,
  SaveToLibraryReason,
  SaveToLibraryResult,
} from './types';

const REASONS: ReadonlySet<string> = new Set<PhotoLibraryReason>([
  'denied',
  'invalid-option',
  'stale-cursor',
  'unavailable',
  'no-space',
  'io',
  'not-found',
]);
const ITEM_REASONS: ReadonlySet<string> = new Set<PhotoExportItemReason>([
  'missing',
  'download-failed',
  'unreadable',
  'no-space',
  'io',
  'cancelled',
  'error',
]);
const ACCESS: ReadonlySet<string> = new Set<PhotoAccess>([
  'full',
  'limited',
  'denied',
  'restricted',
  'undetermined',
]);
const SAVE_REASONS: ReadonlySet<string> = new Set<SaveToLibraryReason>([
  'not-declared',
  'denied',
  'unsupported-type',
  'not-found',
  'invalid-option',
  'unavailable',
  'no-space',
  'io',
]);
const MEDIA_TYPES: ReadonlySet<string> = new Set<PhotoMediaType>([
  'image',
  'video',
]);

/** The default page: a few screens of a three-column grid. A page size, never a limit on what the library holds. */
export const DEFAULT_PHOTO_PAGE_SIZE = 60;
const DEFAULT_QUALITY = 0.85;

const module = (): PhotoLibrarySpec | null =>
  photosHandles().photoLibrary ?? null;

const invalid = (message: string): AstryxFailure<PhotoLibraryReason> =>
  fail<PhotoLibraryReason>('invalid-option', message);

/** A no-argument method's call, guarded as `callNative` guards one with a request (absent module, missing method, a throw). */
async function callBare(
  current: PhotoLibrarySpec | null,
  method: 'getAccess' | 'requestAccess' | 'presentLimitedPicker',
): Promise<RawResult | AstryxFailure<never>> {
  if (current === null) {
    return fail<never>('no-module');
  }
  const fn = current[method];
  if (typeof fn !== 'function') {
    return fail<never>('unsupported', `This binary has no ${method}`);
  }
  try {
    return ((await fn.call(current)) ?? null) as RawResult;
  } catch (error) {
    return fail<never>(
      'error',
      error instanceof Error ? error.message : String(error),
    );
  }
}

/** The access answer a native result describes (rule 4: read defensively). Exported for tests. */
export function accessResult(
  raw: RawResult | AstryxFailure<never>,
): PhotoAccessResult {
  if (failed(raw)) {
    return linkFailure('photos', raw);
  }
  if (str(raw?.status) !== 'ok') {
    return failureFrom<PhotoLibraryReason>(raw as RawResult, REASONS);
  }
  const access = str(raw?.access);
  if (!ACCESS.has(access)) {
    return fail<PhotoLibraryReason>('error', `Unknown access: ${access}`);
  }
  return {
    ok: true,
    access: access as PhotoAccess,
    canAsk: raw?.canAsk === true,
  };
}

/** One asset record read defensively: null for a record without an id or with an unknown media type. Exported for tests. */
export function assetFrom(raw: unknown): PhotoAsset | null {
  const record = (
    typeof raw === 'object' && raw !== null ? raw : {}
  ) as Readonly<Record<string, unknown>>;
  const id = str(record.id);
  const mediaType = str(record.mediaType);
  if (id === '' || !MEDIA_TYPES.has(mediaType)) {
    return null;
  }
  const created = num(record.creationDate, -1);
  return {
    id,
    mediaType: mediaType as PhotoMediaType,
    width: Math.max(0, num(record.width)),
    height: Math.max(0, num(record.height)),
    creationDate: created >= 0 ? created : null,
    duration: Math.max(0, num(record.duration)),
  };
}

/** One album record read defensively: null without an id or with an unknown kind. Exported for tests. */
export function albumFrom(raw: unknown): PhotoAlbum | null {
  const record = (
    typeof raw === 'object' && raw !== null ? raw : {}
  ) as Readonly<Record<string, unknown>>;
  const id = str(record.id);
  const kind = str(record.kind);
  if (id === '' || (kind !== 'smart' && kind !== 'user')) {
    return null;
  }
  return {
    id,
    title: str(record.title),
    kind,
    count: Math.max(0, num(record.count)),
  };
}

function exportedFrom(raw: unknown): ExportedPhoto | null {
  const record = (
    typeof raw === 'object' && raw !== null ? raw : {}
  ) as Readonly<Record<string, unknown>>;
  const id = str(record.id);
  const file = str(record.uri);
  const mediaType = str(record.mediaType);
  if (id === '' || file === '' || !MEDIA_TYPES.has(mediaType)) {
    return null;
  }
  return {
    id,
    file,
    name: str(record.name),
    mimeType: str(record.mimeType),
    mediaType: mediaType as PhotoMediaType,
    width: Math.max(0, num(record.width)),
    height: Math.max(0, num(record.height)),
    size: Math.max(0, num(record.size)),
  };
}

function itemFailureFrom(raw: unknown): PhotoExportItemFailure | null {
  const record = (
    typeof raw === 'object' && raw !== null ? raw : {}
  ) as Readonly<Record<string, unknown>>;
  const id = str(record.id);
  if (id === '') {
    return null;
  }
  const reason = str(record.reason);
  const message = str(record.message);
  return {
    id,
    reason: (ITEM_REASONS.has(reason)
      ? reason
      : 'error') as PhotoExportItemReason,
    ...(message !== '' ? {message} : null),
  };
}

let nextRequest = 0;
/** This runtime's own prefix: two runtimes' exports never share an id even when their clocks and counters agree. */
const RUNTIME = Math.floor(Math.random() * 0x7fffffff).toString(36);
/** An export id unique in this runtime (the native side keys `cancelExport` and progress by it). */
function requestId(): string {
  nextRequest += 1;
  return `photos-${RUNTIME}-${Date.now().toString(36)}-${nextRequest}`;
}

/** Whether this OS has a picker of the limited selection: iOS 15+, Android 14 (API 34)+. */
function osHasLimitedPicker(): boolean {
  const version =
    typeof Platform.Version === 'number'
      ? Platform.Version
      : parseFloat(String(Platform.Version));
  if (Platform.OS === 'ios') {
    return version >= 15;
  }
  if (Platform.OS === 'android') {
    return version >= 34;
  }
  return false;
}

type Emitter<E> = (listener: (event: E) => void) => {remove(): void};

export const AstryxPhotoLibrary: AstryxPhotoLibraryApi = {
  isAvailable: () => {
    const current = module();
    return (
      current !== null &&
      (moduleVersion(current) ?? 0) >= 1 &&
      typeof current.listAssets === 'function'
    );
  },
  getAccess: async () => accessResult(await callBare(module(), 'getAccess')),
  requestAccess: async () =>
    accessResult(await callBare(module(), 'requestAccess')),
  canPresentLimitedPicker() {
    const current = module();
    return (
      current !== null &&
      typeof current.presentLimitedPicker === 'function' &&
      osHasLimitedPicker()
    );
  },
  presentLimitedPicker: async () =>
    accessResult(await callBare(module(), 'presentLimitedPicker')),
  async listAssets(options = {}) {
    const pageSize = options.pageSize ?? DEFAULT_PHOTO_PAGE_SIZE;
    if (
      typeof pageSize !== 'number' ||
      !Number.isInteger(pageSize) ||
      pageSize < 1
    ) {
      return invalid(`pageSize: ${String(pageSize)}`);
    }
    const cursor = options.cursor ?? '';
    if (typeof cursor !== 'string') {
      return invalid('cursor: a nextCursor this library answered');
    }
    const mediaTypes = options.mediaTypes ?? ['image', 'video'];
    if (
      !Array.isArray(mediaTypes) ||
      mediaTypes.length === 0 ||
      mediaTypes.some(type => !MEDIA_TYPES.has(type))
    ) {
      return invalid(`mediaTypes: ${JSON.stringify(mediaTypes)}`);
    }
    const albumId = options.albumId ?? '';
    if (typeof albumId !== 'string') {
      return invalid('albumId: an id listAlbums answered');
    }
    const raw = await callNative(module(), 'listAssets', {
      cursor,
      pageSize,
      mediaTypes: [...new Set(mediaTypes)],
      ...(albumId !== '' ? {albumId} : null),
    });
    if (failed(raw)) {
      return linkFailure('photos', raw);
    }
    if (str(raw?.status) !== 'ok') {
      return failureFrom<PhotoLibraryReason>(raw, REASONS);
    }
    const assets = list(raw?.assets)
      .map(assetFrom)
      .filter((asset): asset is PhotoAsset => asset !== null);
    const next = str(raw?.nextCursor);
    const result: PhotoPageResult = {
      ok: true,
      assets,
      nextCursor: next === '' ? null : next,
    };
    return result;
  },
  async listAlbums(options = {}): Promise<PhotoAlbumsResult> {
    const mediaTypes = options.mediaTypes ?? ['image', 'video'];
    if (
      !Array.isArray(mediaTypes) ||
      mediaTypes.length === 0 ||
      mediaTypes.some(type => !MEDIA_TYPES.has(type))
    ) {
      return invalid(`mediaTypes: ${JSON.stringify(mediaTypes)}`);
    }
    const raw = await callNative(module(), 'listAlbums', {
      mediaTypes: [...new Set(mediaTypes)],
    });
    if (failed(raw)) {
      return linkFailure('photos', raw);
    }
    if (str(raw?.status) !== 'ok') {
      return failureFrom<PhotoLibraryReason>(raw, REASONS);
    }
    return {
      ok: true,
      albums: list(raw?.albums)
        .map(albumFrom)
        .filter((album): album is PhotoAlbum => album !== null),
    };
  },
  async getAssetInfo(id): Promise<PhotoAssetInfoResult> {
    if (typeof id !== 'string' || id === '') {
      return invalid('id: an asset id listAssets answered');
    }
    const raw = await callNative(module(), 'getAssetInfo', {id});
    if (failed(raw)) {
      return linkFailure('photos', raw);
    }
    if (str(raw?.status) !== 'ok') {
      return failureFrom<PhotoLibraryReason>(raw, REASONS);
    }
    const mimeType = str(raw?.mimeType);
    const size = num(raw?.size, -1);
    return {
      ok: true,
      id: str(raw?.id) || id,
      name: str(raw?.name),
      mimeType: mimeType === '' ? null : mimeType,
      size: size >= 0 ? size : null,
    };
  },
  async exportAssets(ids, options = {}): Promise<ExportPhotosResult> {
    if (
      !Array.isArray(ids) ||
      ids.length === 0 ||
      ids.some(id => typeof id !== 'string' || id === '')
    ) {
      return invalid('ids: one or more asset ids');
    }
    const format = options.format ?? 'jpeg';
    if (format !== 'jpeg' && format !== 'original') {
      return invalid(`format: ${String(format)}`);
    }
    const maxPixels = options.maxPixels;
    if (
      maxPixels !== undefined &&
      (typeof maxPixels !== 'number' ||
        !Number.isInteger(maxPixels) ||
        maxPixels < 1)
    ) {
      return invalid(`maxPixels: ${String(maxPixels)}`);
    }
    const quality = options.quality ?? DEFAULT_QUALITY;
    if (typeof quality !== 'number' || !(quality >= 0 && quality <= 1)) {
      return invalid(`quality: ${String(quality)}`);
    }
    const signal = options.signal;
    if (signal?.aborted) {
      return {ok: false, reason: 'cancelled', files: [], failures: []};
    }
    const current = module();
    const id = requestId();
    let subscription: {remove(): void} | null = null;
    const emitter = (current as {onExportProgress?: unknown} | null)
      ?.onExportProgress;
    if (options.onProgress && typeof emitter === 'function') {
      const onProgress = options.onProgress;
      subscription = (
        emitter as Emitter<Readonly<Record<string, unknown>>>
      ).call(current, event => {
        if (event?.requestId !== id) {
          return;
        }
        onProgress({
          id: str(event.id),
          index: num(event.index),
          count: num(event.count),
          fraction: Math.min(1, Math.max(0, num(event.fraction))),
        });
      });
    }
    const abort = () => {
      callNative(module(), 'cancelExport', {requestId: id}).catch(
        () => undefined,
      );
    };
    signal?.addEventListener('abort', abort);
    let raw: RawResult | AstryxFailure<never>;
    try {
      raw = await callNative(current, 'exportAssets', {
        requestId: id,
        ids: [...ids],
        format,
        maxPixels: maxPixels ?? 0,
        quality,
        allowNetwork: options.allowNetwork ?? true,
      });
    } finally {
      signal?.removeEventListener('abort', abort);
      subscription?.remove();
    }
    if (failed(raw)) {
      return linkFailure('photos', raw);
    }
    const files = list(raw?.files)
      .map(exportedFrom)
      .filter((file): file is ExportedPhoto => file !== null);
    const failures = list(raw?.failures)
      .map(itemFailureFrom)
      .filter((item): item is PhotoExportItemFailure => item !== null);
    const status = str(raw?.status);
    if (status === 'ok') {
      return {ok: true, files, failures};
    }
    if (status === 'cancelled' || str(raw?.reason) === 'cancelled') {
      return {ok: false, reason: 'cancelled', files, failures};
    }
    return {...failureFrom<PhotoLibraryReason>(raw, REASONS), files, failures};
  },
  async saveToLibrary(uri, options = {}): Promise<SaveToLibraryResult> {
    if (typeof uri !== 'string' || uri === '') {
      return fail<SaveToLibraryReason>(
        'invalid-option',
        'uri: the file:// URI of an image or a video',
      );
    }
    const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(uri)?.[1]?.toLowerCase();
    const schemes = Platform.OS === 'android' ? ['file', 'content'] : ['file'];
    if (scheme === undefined || !schemes.includes(scheme)) {
      return fail<SaveToLibraryReason>(
        'invalid-option',
        `uri: a ${schemes.map(name => `${name}://`).join(' or ')} URI, not ${scheme === undefined ? 'a path' : `${scheme}://`}`,
      );
    }
    const mediaType = options.mediaType;
    if (mediaType !== undefined && !MEDIA_TYPES.has(mediaType)) {
      return fail<SaveToLibraryReason>(
        'invalid-option',
        `mediaType: ${String(mediaType)}`,
      );
    }
    const raw = await callNative(module(), 'saveToLibrary', {
      uri,
      mediaType: mediaType ?? '',
    });
    if (failed(raw)) {
      return linkFailure('photos', raw);
    }
    if (str(raw?.status) !== 'ok') {
      return failureFrom<SaveToLibraryReason>(raw, SAVE_REASONS);
    }
    const written = str(raw?.mediaType);
    if (!MEDIA_TYPES.has(written)) {
      return fail<SaveToLibraryReason>(
        'error',
        `Unknown media type: ${written}`,
      );
    }
    const id = str(raw?.id);
    return {
      ok: true,
      id: id === '' ? null : id,
      mediaType: written as PhotoMediaType,
    };
  },
  addChangeListener(listener) {
    const current = module();
    const emitter = (current as {onLibraryChange?: unknown} | null)
      ?.onLibraryChange;
    if (typeof emitter !== 'function') {
      return {remove: () => undefined};
    }
    const subscription = (
      emitter as Emitter<Readonly<Record<string, unknown>>>
    ).call(current, event => {
      const change: PhotoLibraryChangeEvent = {
        reason: event?.reason === 'access' ? 'access' : 'library',
      };
      listener(change);
    });
    return {remove: () => subscription.remove()};
  },
};
