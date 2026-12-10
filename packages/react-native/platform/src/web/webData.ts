// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `AstryxWebData`: the calling runtime's shared web data — what its web views keep in the shared store (the app's
 * default store; a Preview project's own) — and how long it lives (docs/architecture/web-storage-policy.md).
 * `clear()` empties it now (cookies, web storage, the HTTP cache, form and HTTP-auth data; live views keep running over
 * the emptied store; ephemeral views are not touched). `setPolicy({clearsWhenLastViewCloses: true})` has the platform
 * clear it on its own when the runtime's last shared-store web view closes, and at the next start if the process ended
 * with one open. Every call resolves an `AstryxResult`, never rejects. Sign-out is the app's own `clear()`.
 *
 *   await AstryxWebData.setPolicy({clearsWhenLastViewCloses: true});   // at start-up: pages leave nothing after their screen
 *   await AstryxWebData.clear();                                        // at sign-out
 *
 * In the app's runtime the explicit `clear()` also empties the runtime's network caches (module version 3: the HTTP cache
 * fetch, XMLHttpRequest and images share, and the image caches) and says so: `{ok: true, isHttpCacheCleared,
 * isImageCacheCleared}` (null where it does not cover them).
 */
import type {AstryxFailure} from '../index';
import {callNative, failed, failureFrom, moduleVersion, str} from '../host';
import {webHandles} from './handles';
import type {Spec as WebDataSpec} from '../specs/web/NativeAstryxWebData';
import {linkFailure} from '../capabilityLink';
import type {AstryxWebDataApi, WebDataReason} from './types';

export type {
  AstryxWebDataApi,
  WebDataClearResult,
  WebDataPolicy,
  WebDataPolicyResult,
  WebDataReason,
} from './types';

const REASONS: ReadonlySet<string> = new Set<WebDataReason | 'error'>([
  'unavailable',
  'error',
]);
/** A result key that is a boolean, else null (the binary does not say). */
const flag = (value: unknown): boolean | null =>
  typeof value === 'boolean' ? value : null;

let override: WebDataSpec | null | undefined;
const module = (): WebDataSpec | null =>
  override !== undefined ? override : (webHandles().webData ?? null);

/** @internal Test seam (`/testing`): replace the module (`undefined` restores it, `null` simulates its absence). */
export function setWebDataModuleForTesting(
  next: WebDataSpec | null | undefined,
): void {
  override = next;
}

export const AstryxWebData: AstryxWebDataApi = {
  isAvailable: () => module() !== null,
  version: () => moduleVersion(module()),
  async clear() {
    const raw = await callNative(module(), 'clear', {});
    if (failed(raw)) return linkFailure('web', raw as AstryxFailure<never>);
    if (str(raw?.status) !== 'ok')
      return failureFrom<WebDataReason>(raw, REASONS);
    // Version 3 (the app's runtime): what of the network caches was emptied; absent (a project's runtime, an older binary) is null.
    return {
      ok: true,
      isHttpCacheCleared: flag(raw?.isHttpCacheCleared),
      isImageCacheCleared: flag(raw?.isImageCacheCleared),
    };
  },
  async setPolicy(policy) {
    const raw = await callNative(module(), 'setPolicy', {
      clearsWhenLastViewCloses: policy.clearsWhenLastViewCloses === true,
    });
    if (failed(raw)) return linkFailure('web', raw as AstryxFailure<never>);
    return str(raw?.status) === 'ok'
      ? {ok: true}
      : failureFrom<WebDataReason>(raw, REASONS);
  },
};
