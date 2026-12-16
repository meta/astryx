// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `AstryxIcons`: the icon view's process-wide mask cache (spec src/specs/NativeAstryxIcons.ts). `prefetch({uris,
 * scale})` loads the http(s) masks the cache lacks (Metro's assets in a development bundle), so every `NativeIconView`
 * of the set draws in its first frame; local masks (bundle, disk, `data:`) decode in the view and are never prefetched.
 * The library's AstryxProvider calls it with the active theme's set.
 *
 * Resolves `{ok: true, loaded, failed}` — `failed` counts the masks that did not load when some did — and never rejects:
 * `no-module` (web, Jest), `unsupported` (a binary without `prefetch`), `unavailable` (linked, but `isSupported()` is
 * false), `fetch-failed` (none of the missing masks loaded), `not-allowed` (a Preview project's runtime: the module
 * never fetches with the app's networking on a project's behalf, README § Preview boundary) and `error`.
 */
import type {AstryxCapability} from '../capability';
import {moduleVersion} from '../modules';
import {handles} from '../nativeHandles';
import {fail, ok, type AstryxResult} from '../result';
import type {PrefetchResult} from '../specs/NativeAstryxIcons';

/** The reasons `AstryxIcons.prefetch` answers besides the common ones. */
export type IconsReason = 'unavailable' | 'fetch-failed';

export interface PrefetchIconsRequest {
  /** Resolved asset URIs of the masks (`Image.resolveAssetSource(source).uri`). */
  readonly uris: readonly string[];
  /** The assets' pixel scale (`resolveAssetSource(source).scale`). */
  readonly scale: number;
}

/** `loaded`: masks newly in the cache (misses only); `failed`: masks that did not load while others did. */
export type PrefetchIconsResult = AstryxResult<
  {readonly loaded: number; readonly failed: number},
  IconsReason
>;

export interface AstryxIconsApi extends AstryxCapability {
  /** Loads every remote mask the cache lacks; resolves once the last one has landed or failed. Never rejects. */
  prefetch(request: PrefetchIconsRequest): Promise<PrefetchIconsResult>;
}

let supported: boolean | undefined;

function fromNative(
  result: PrefetchResult | null | undefined,
): PrefetchIconsResult {
  if (result === null || result === undefined || typeof result !== 'object') {
    return fail('error', 'The icon cache answered nothing');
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
      return fail<IconsReason>(
        result.reason === 'fetch-failed' ? 'fetch-failed' : 'unavailable',
        result.message,
      );
    default:
      return fail('error', result.message);
  }
}

export const AstryxIcons: AstryxIconsApi = {
  isAvailable: () => {
    const module = handles().icons;
    if (module === null || typeof module.prefetch !== 'function') {
      return false;
    }
    supported ??=
      typeof module.isSupported !== 'function' || module.isSupported() === true;
    return supported;
  },
  async prefetch({uris, scale}) {
    const module = handles().icons;
    if (module === null) {
      return fail('no-module');
    }
    if (typeof module.prefetch !== 'function') {
      return fail('unsupported', 'This binary has no icon prefetch');
    }
    if (!AstryxIcons.isAvailable()) {
      return fail<IconsReason>(
        'unavailable',
        'The icon cache is not supported on this device',
      );
    }
    if (uris.length === 0) {
      return ok({loaded: 0, failed: 0});
    }
    try {
      return fromNative(await module.prefetch({uris: [...uris], scale}));
    } catch (error) {
      if (
        typeof error === 'object' &&
        error !== null &&
        (error as {code?: unknown}).code === 'not-allowed'
      ) {
        return fail('not-allowed', (error as {message?: string}).message);
      }
      return fail(
        'error',
        error instanceof Error ? error.message : String(error),
      );
    }
  },
};

/** @internal Forgets the remembered `isSupported` answer (tests swap the module). */
export function resetIconsForTesting(): void {
  supported = undefined;
}
