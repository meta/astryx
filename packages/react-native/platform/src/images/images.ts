// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `AstryxImages`: the platform image view's caches (spec src/specs/NativeAstryxImages.ts; iOS ios/images/AstryxImages.mm,
 * Android android/…/images/AstryxImagesModule.kt). The library's `prefetchImages` and `clearImageCache` call it.
 *
 * - `prefetch({uris, cachePolicy})`: loads each picture into the caches a NativeImageView reads (`memoryDisk`, default:
 *   also kept in memory; `disk`: the downloaded bytes only). Resolves `{loaded, failed}` once the last one has landed or
 *   failed (`fetch-failed` when none loaded); `not-allowed` in a Preview project's runtime.
 * - `clearCache({memory, disk})`: empties the caches named.
 * Never rejects; `no-module` where the binary has no module (the web, Jest, an older binary).
 */
import type {AstryxCapability} from '../capability';
import {moduleVersion} from '../modules';
import {handles} from '../nativeHandles';
import {fail, ok, type AstryxResult} from '../result';
import type {
  ImagesClearResult,
  ImagesPrefetchResult,
} from '../specs/NativeAstryxImages';

/** The reasons `AstryxImages.prefetch` answers besides the common ones. */
export type ImagesReason = 'fetch-failed';

export interface PrefetchImagesRequest {
  readonly uris: readonly string[];
  /** `memoryDisk` (default) or `disk`. */
  readonly cachePolicy?: 'memoryDisk' | 'disk';
}

export type PrefetchImagesResult = AstryxResult<
  {readonly loaded: number; readonly failed: number},
  ImagesReason
>;

export interface AstryxImagesApi extends AstryxCapability {
  /** Loads every picture into the image view's caches; resolves once the last one has landed or failed. Never rejects. */
  prefetch(request: PrefetchImagesRequest): Promise<PrefetchImagesResult>;
  /** Empties the image view's memory and/or disk cache. Never rejects. */
  clearCache(request: {
    readonly memory: boolean;
    readonly disk: boolean;
  }): Promise<AstryxResult>;
}

function fromNative(
  result: ImagesPrefetchResult | null | undefined,
): PrefetchImagesResult {
  if (result === null || result === undefined || typeof result !== 'object') {
    return fail('error', 'The image cache answered nothing');
  }
  const loaded = typeof result.loaded === 'number' ? result.loaded : 0;
  const failed = typeof result.failed === 'number' ? result.failed : 0;
  switch (result.status) {
    case 'ok':
    case 'partial':
      return ok({loaded, failed});
    case 'not-allowed':
      return fail('not-allowed', result.message);
    case 'unavailable':
      return fail<ImagesReason>('fetch-failed', result.message);
    default:
      return fail('error', result.message);
  }
}

export const AstryxImages: AstryxImagesApi = {
  isAvailable: () => {
    const module = handles().images;
    return module !== null && typeof module.prefetch === 'function';
  },
  async prefetch({uris, cachePolicy = 'memoryDisk'}) {
    const module = handles().images;
    if (module === null) {
      return fail('no-module');
    }
    if (typeof module.prefetch !== 'function') {
      return fail('unsupported', 'This binary has no image prefetch');
    }
    if (uris.length === 0) {
      return ok({loaded: 0, failed: 0});
    }
    try {
      return fromNative(await module.prefetch({uris: [...uris], cachePolicy}));
    } catch (error) {
      return fail(
        'error',
        error instanceof Error ? error.message : String(error),
      );
    }
  },
  async clearCache({memory, disk}) {
    const module = handles().images;
    if (module === null) {
      return fail('no-module');
    }
    if (typeof module.clearCache !== 'function') {
      return fail('unsupported', 'This binary cannot clear the image cache');
    }
    try {
      const result: ImagesClearResult | null | undefined =
        await module.clearCache({memory, disk});
      if (result?.status === 'ok') {
        return ok();
      }
      return result?.status === 'not-allowed'
        ? fail('not-allowed', result.message)
        : fail('error', result?.message ?? '');
    } catch (error) {
      return fail(
        'error',
        error instanceof Error ? error.message : String(error),
      );
    }
  },
};
