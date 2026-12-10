// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for the icon-cache TurboModule (iOS: ios/icons/AstryxIcons.mm; Android:
 * android/…/icons/AstryxIconsModule.kt), beside AstryxIconView (AstryxIconViewNativeComponent.ts). The library's
 * AstryxProvider calls `AstryxIcons.prefetch` with the active theme's mask set (src/icons/icons.ts), so every
 * AstryxIconView of that set draws in its first frame.
 *
 * `prefetch({uris, scale})` loads the http(s) masks the cache lacks (a local mask — bundle, disk, data: — decodes
 * synchronously in the view's updateProps and is never prefetched, so nothing is decoded on the main queue at
 * startup); every waiter for one URI shares one fetch. Resolves `{status: 'ok' | 'partial' | 'unavailable' |
 * 'not-allowed', loaded, failed, reason, message}`: `reason` is empty on success, `fetch-failed` when some or all masks
 * could not be fetched (`partial` / `unavailable`), `not-allowed` in a Preview project's runtime. Never rejects; the
 * JavaScript object (`AstryxIcons`, src/icons/icons.ts) answers `no-module` itself when the module is absent.
 * `cacheInfo()` answers how many masks the process-wide decoded cache holds (the doc site's capabilities page, tests).
 * Masks are cached per (URI, scale).
 *
 * Preview boundary: in a Preview project's runtime `prefetch` fetches nothing and resolves `{status: 'not-allowed',
 * reason: 'not-allowed'}` — the module never uses the app's networking on a project's behalf, and it does not route
 * through the project's own (namespace session, no Origin, public-suffix rules) yet; README § Preview boundary.
 *
 * Owner: @astryxdesign/react-native. Platforms: iOS, Android. Since: 2026-11-09.
 * Stability: exploration.
 * Version history: 1 — initial.
 */
import {TurboModuleRegistry} from 'react-native';
import type {TurboModule} from 'react-native';

export type PrefetchRequest = {
  /** Resolved asset URIs of the masks (`Image.resolveAssetSource(source).uri`). */
  uris: ReadonlyArray<string>;
  /** The assets' pixel scale (`resolveAssetSource(source).scale`). */
  scale: number;
};

export type PrefetchResult = {
  /** `ok` (every miss loaded), `partial` (some failed), `unavailable` (nothing could be loaded) or `not-allowed` (a Preview project's runtime). */
  status: string;
  /** How many masks were newly loaded into the cache (misses only; cached and in-flight masks cost nothing). */
  loaded: number;
  /** How many could not be loaded (the view reports each when asked for it). */
  failed: number;
  /** Empty on success; `fetch-failed` (some or all http(s) masks did not load) or `not-allowed` (a Preview project's runtime). */
  reason: string;
  message: string;
};

export type CacheInfo = {
  /** How many masks the process-wide decoded cache holds (the doc site's capabilities page, tests). */
  count: number;
};

export interface Spec extends TurboModule {
  getConstants(): {version: number};
  isSupported?(): boolean;
  /**
   * Loads every mask the cache lacks, so an AstryxIconView for any of them draws in its first frame. Resolves once the
   * last one has landed or failed; never rejects.
   */
  prefetch?(request: PrefetchRequest): Promise<PrefetchResult>;
  cacheInfo?(): CacheInfo;
}

/** This module's behaviour revision, `getConstants().version`: the latest entry of the version history above (contracts.json reads it). */
export const REVISION = 1;

export default TurboModuleRegistry.get<Spec>('AstryxIcons');
