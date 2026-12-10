// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for the image cache TurboModule (iOS: ios/images/AstryxImages.mm over AstryxImagePipeline; Android:
 * android/…/images/AstryxImagesModule.kt over the app's Fresco pipeline), beside AstryxImageView
 * (AstryxImageViewNativeComponent.ts). The library's `prefetchImages` and `clearImageCache` call it.
 *
 * `prefetch({uris, cachePolicy})` loads each picture into the caches an AstryxImageView reads, so a view that shows it
 * later draws from them: `disk` downloads the bytes to the disk cache only; `memoryDisk` also decodes the picture at its
 * own size into the memory cache. Each URL is loaded once whatever the number of waiters. Resolves `{status: 'ok' |
 * 'partial' | 'unavailable' | 'not-allowed', loaded, failed, reason, message}`: `reason` is empty when every picture
 * loaded, `fetch-failed` when some or all did not (`partial` / `unavailable`), `not-allowed` in a Preview project's
 * runtime. `clearCache({memory, disk})` empties the image view's memory cache and/or disk cache and resolves
 * `{status: 'ok', reason, message}`. Neither rejects; the JavaScript object answers `no-module` when the module is absent.
 *
 * Preview boundary: in a Preview project's runtime both answer `not-allowed` and touch nothing — the image view's caches
 * are the app's.
 *
 * Owner: @astryxdesign/react-native. Platforms: iOS, Android. Since: 2026-11-18.
 * Stability: exploration.
 * Version history: 1 — initial.
 */
import {TurboModuleRegistry} from 'react-native';
import type {TurboModule} from 'react-native';

export type ImagesPrefetchRequest = {
  /** The pictures' URLs, as Image's `src`. */
  uris: ReadonlyArray<string>;
  /** `memoryDisk` (default) or `disk`. */
  cachePolicy: string;
};

export type ImagesPrefetchResult = {
  /** `ok`, `partial`, `unavailable` or `not-allowed`. */
  status: string;
  /** How many pictures are now in the caches asked for. */
  loaded: number;
  /** How many could not be loaded. */
  failed: number;
  /** Empty when every picture loaded; `fetch-failed` or `not-allowed`. */
  reason: string;
  message: string;
};

export type ImagesClearRequest = {
  memory: boolean;
  disk: boolean;
};

export type ImagesClearResult = {
  /** `ok` or `not-allowed`. */
  status: string;
  reason: string;
  message: string;
};

export interface Spec extends TurboModule {
  getConstants(): {version: number};
  /** Loads every picture into the caches; resolves once the last one has landed or failed. Never rejects. */
  prefetch?(request: ImagesPrefetchRequest): Promise<ImagesPrefetchResult>;
  /** Empties the image view's memory and/or disk cache. Never rejects. */
  clearCache?(request: ImagesClearRequest): Promise<ImagesClearResult>;
}

/** This module's behaviour revision, `getConstants().version`: the latest entry of the version history above (contracts.json reads it). */
export const REVISION = 1;

export default TurboModuleRegistry.get<Spec>('AstryxImages');
