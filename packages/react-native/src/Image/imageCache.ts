// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The image caches from app code: `prefetchImages` loads pictures before an Image shows them, `clearImageCache` empties
 * the caches. Both go to the platform image view's caches (AstryxImages); where that module is absent or refuses (the
 * web, an older binary, a namespaced runtime) `prefetchImages` uses React Native's `Image.prefetch` and `clearImageCache`
 * does nothing.
 */
import {Image as RNImage} from 'react-native';
import {AstryxImages} from '../../platform/src/images/images';

export interface PrefetchImagesOptions {
  /** `memory-disk` (default): keep the pictures in memory too; `disk`: download them to the disk cache only. */
  readonly cachePolicy?: 'memory-disk' | 'disk';
}

/** How many of the pictures are now in the caches, and how many could not be loaded. */
export interface PrefetchImagesResult {
  readonly loaded: number;
  readonly failed: number;
}

/** Loads `urls` into the image caches, so an Image showing one later draws from them. Resolves when all have settled; never rejects. */
export async function prefetchImages(
  urls: readonly string[],
  options: PrefetchImagesOptions = {},
): Promise<PrefetchImagesResult> {
  const uris = [
    ...new Set(
      urls.filter(url => typeof url === 'string' && url.trim() !== ''),
    ),
  ];
  if (uris.length === 0) {
    return {loaded: 0, failed: 0};
  }
  const result = await AstryxImages.prefetch({
    uris,
    cachePolicy: options.cachePolicy === 'disk' ? 'disk' : 'memoryDisk',
  });
  if (result.ok) {
    return {loaded: result.loaded, failed: result.failed};
  }
  if (result.reason === 'fetch-failed') {
    return {loaded: 0, failed: uris.length};
  }
  // No module, an older binary, or a namespaced runtime: React Native's own loader (the project's, in a project).
  const settled = await Promise.all(
    uris.map(uri =>
      RNImage.prefetch(uri).then(
        done => done !== false,
        () => false,
      ),
    ),
  );
  const loaded = settled.filter(Boolean).length;
  return {loaded, failed: uris.length - loaded};
}

/** Empties the image caches: decoded pictures in memory and/or downloaded bytes on disk (both by default). */
export async function clearImageCache(
  options: {readonly memory?: boolean; readonly disk?: boolean} = {},
): Promise<void> {
  await AstryxImages.clearCache({
    memory: options.memory ?? true,
    disk: options.disk ?? true,
  });
}
