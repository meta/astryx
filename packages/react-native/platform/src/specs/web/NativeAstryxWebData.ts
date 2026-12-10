// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for the runtime's shared web data (ios/web/AstryxWebData.mm; android/…/web/AstryxWebDataModule.kt;
 * docs/architecture/web-storage-policy.md): what the runtime's web views keep in their shared store — the app's default
 * store, or a Preview project's own — and how long it lives. `clear` empties it now: every cookie, web storage (Local
 * Storage, IndexedDB, the Cache API, service worker registrations), the HTTP cache and, for the app's runtime on
 * Android, HTTP-auth credentials, on the main thread; live views keep running over the emptied store; ephemeral views (a store of their
 * own) are not touched. `setPolicy` with `clearsWhenLastViewCloses` makes the native side count the runtime's mounted
 * shared-store web views and run the clear when the last one goes — and at the next process start, before any page
 * could show, when a pending mark says a process ended with one still open. Each runtime (namespace) has its own
 * count and policy; a project never reaches the app's store. The wrapper is `AstryxWebData` in src/web/webData.ts.
 *
 * Version 2 (web view revision 9; docs/architecture/web-storage-policy.md §2.6): the app runtime's store is its PAGE
 * store — Android the WebView profile `astryx-app-pages`, iOS 17+ a data store by identifier — apart from the runtime's
 * network cookie jar (Android the default CookieManager React Native's `fetch` and `AstryxCookies` use; iOS the shared
 * NSHTTPCookieStorage). `clear` and the policy empty the page store, and of the platform's default web store what pages
 * left there before version 2 (storage, cache, Android HTTP-auth entries) — never its cookies. Version 1 emptied the
 * default store whole, which signed a cookie-based `fetch` session out. Where the device cannot keep the stores apart
 * (Android without MULTI_PROFILE, iOS before 17; AstryxWebViewInfo's `pageProfile` constant is false) the pages run in
 * the default store with no page storage and the clear spares its cookies (the fallback, logged once). A Preview
 * project's store is the project's own, which its `fetch` shares by design.
 *
 * Version 3 (docs/architecture/http-cache-policy.md): in the app's runtime the explicit `clear` (sign-out) also empties the
 * runtime's network caches — the HTTP cache React Native's fetch, XMLHttpRequest and image downloads share (iOS the app
 * runtime's own URL cache, AstryxFiles' downloads too; Android React Native's OkHttp cache) and the image caches (iOS
 * React Native's decoded-image memory cache; Android Fresco's memory caches and its main and small-image disk caches) —
 * off the main thread, bounded at 5 s, and answers what it emptied (`isHttpCacheCleared`, `isImageCacheCleared`). The
 * policy's automatic clear stays the store's alone; a Preview project's runtime answers neither key (its caches go with
 * its data, `clearProjectData`).
 *
 * Owner: @astryxdesign/react-native. Platforms: iOS, Android. Since: 2026-11-10. Stability:
 * exploration.
 *
 * What it carries: `clear`, `setPolicy`; `clear` and the policy reach the runtime's page store (and the default
 * store's storage and cache) and never the runtime's network cookie jar (web view revision 9, feature `pageProfile`);
 * no method or result changes; `clear` in the app's runtime also empties the runtime's network HTTP cache and image
 * caches (bounded) and resolves `isHttpCacheCleared` / `isImageCacheCleared` (new optional result keys; the reasons
 * unchanged). Every method is optional (R3), takes one request object (R4) and resolves `{status: 'ok' | 'error',
 * reason, message}` (R5, R11): `unavailable` when this device has no WebView, or the module was torn down during a
 * reload.
 *
 * Version history: 1 — initial.
 */
import {TurboModuleRegistry} from 'react-native';
import type {TurboModule} from 'react-native';

export type WebDataClearRequest = {
  /** Reserved; pass `{}`. */
  detail?: boolean;
};

export type WebDataResult = {
  /** `ok` or `error` (`unavailable`: no WebView on this device, or the module is gone). */
  status: string;
  reason: string;
  message: string;
  /**
   * Version 3, `clear` in the app's runtime (absent from `setPolicy`, from a Preview project's runtime and from an older
   * binary): the runtime's network HTTP cache — what React Native's fetch, XMLHttpRequest and image downloads share; iOS
   * the app runtime's own URL cache (AstryxFiles' downloads too), Android React Native's OkHttp cache — holds nothing afterwards,
   * memory and disk. False: a step failed, or was still running at the clear's bound (5 s).
   */
  isHttpCacheCleared?: boolean;
  /**
   * Version 3, the same: the image caches emptied — iOS React Native's decoded-image memory cache (its downloads are the
   * HTTP cache above); Android Fresco's memory caches and its main and small-image disk caches.
   */
  isImageCacheCleared?: boolean;
};

export type WebDataPolicyRequest = {
  /** When the runtime's last shared-store web view closes, the store is cleared (and at the next start after a process ended with one open). */
  clearsWhenLastViewCloses: boolean;
};

export interface Spec extends TurboModule {
  /** Spec evolution rules (README): this module's behaviour revision (see the history above). */
  getConstants(): {version: number};
  clear?(request: WebDataClearRequest): Promise<WebDataResult>;
  setPolicy?(request: WebDataPolicyRequest): Promise<WebDataResult>;
}

/** This module's behaviour revision, `getConstants().version`: the latest entry of the version history above (contracts.json reads it). */
export const REVISION = 1;

export default TurboModuleRegistry.get<Spec>('AstryxWebData');
