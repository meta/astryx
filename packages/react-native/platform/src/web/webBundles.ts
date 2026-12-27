// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `AstryxWebBundles`: bundled web folders a web view shows from a private origin (`source={{bundle: {name, path}}}`,
 * web view revision 8), and the byte route the page reads the app's own data over (docs/architecture/web-bundled-origin.md).
 * `register({name, folder: {resource}})` declares a folder of the app bundle under `astryx-bundle://<name>/`;
 * `subscribe` hands the page's `GET /_app/<path>` requests to the app, which answers each with `respond` (a
 * text, one base64 body, an AstryxFiles cache file streamed from disk, or a stream fed by `write` and closed by `end`).
 * Every call resolves an `AstryxResult`, never rejects; a bad name or body is refused here as `invalid-config` before
 * anything crosses.
 *
 *   await AstryxWebBundles.register({name: 'viewer', folder: {resource: 'ViewerHost'}});
 *   const unsubscribe = AstryxWebBundles.subscribe(request => AstryxWebBundles.respond({requestId: request.requestId, contentType: 'application/json', body: {text: '{}'}}));
 *   <NativeWebView source={{bundle: {name: 'viewer'}}} externalNavigation="report" />
 */
import {Platform} from 'react-native';
import type {AstryxFailure} from '../index';
import {
  callNative,
  failed,
  failureFrom,
  hasModuleVersion,
  moduleVersion,
  num,
  str,
} from '../host';
import {webHandles} from './handles';
import type {
  Spec as WebBundlesSpec,
  WebBundleRequestEvent,
  WebBundleRespondRequest,
} from '../specs/web/NativeAstryxWebBundles';
import {linkFailure} from '../capabilityLink';
import type {
  AstryxWebBundlesApi,
  WebBundleBody,
  WebBundleRequest,
  WebBundlesReason,
} from './types';

export type {
  AstryxWebBundlesApi,
  WebBundleBody,
  WebBundleFolder,
  WebBundlePrewarmOptions,
  WebBundleRegisterOptions,
  WebBundleRegisterResult,
  WebBundleRemoveResult,
  WebBundleRequest,
  WebBundleRespondResult,
  WebBundleResponse,
  WebBundleSource,
  WebBundlesReason,
} from './types';

const REASONS: ReadonlySet<string> = new Set<WebBundlesReason | 'error'>([
  'invalid-config',
  'not-found',
  'no-request',
  'error',
]);

/** The scheme of every bundle's origin; the host is the bundle's name. */
export const WEB_BUNDLE_SCHEME = 'astryx-bundle';

/** A bundle name is a DNS label: lower-case letters, digits and hyphens, 1–63 characters, no hyphen at either end. */
const NAME = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

/** Whether `name` can be a bundle's name (the host of its origin). */
export function isWebBundleName(name: unknown): name is string {
  return typeof name === 'string' && NAME.test(name);
}

/** The origin a bundle's pages load from, or null for a name that is not one. */
export function webBundleOrigin(name: string): string | null {
  return isWebBundleName(name) ? `${WEB_BUNDLE_SCHEME}://${name}` : null;
}

/**
 * The seam's check of a bundle page's path (`source.bundle.path`, default `/index.html`): it starts with `/` and has no
 * `..`, `.` or empty segment, backslash or control character before the query, so the host never sees a path its
 * handler would refuse (a refusal here is `invalid-config` before anything crosses). The handler re-checks natively.
 */
export function isWebBundlePath(path: unknown): path is string {
  if (typeof path !== 'string' || !path.startsWith('/')) {
    return false;
  }
  const end = path.search(/[?#]/);
  let pathname = end === -1 ? path : path.slice(0, end);
  // The handler decodes the whole path before it looks at the segments (`%2e%2e` is `..`, `%2F` a separator): so does the seam.
  try {
    pathname = decodeURIComponent(pathname);
  } catch {
    return false;
  }
  if (/[\\\u0000-\u001f\u007f]/.test(pathname)) {
    return false;
  }
  const segments = pathname.split('/').slice(1);
  return segments.every(
    (segment, index) =>
      (segment !== '' || index === segments.length - 1) &&
      segment !== '.' &&
      segment !== '..' &&
      !segment.startsWith('.'),
  );
}

/**
 * Whether `resource` can name a folder of the app bundle's resources: a relative path (no leading `/`) whose segments
 * are not empty, `.` or `..`, do not start with a dot and hold no backslash or control character. The native side
 * re-checks it and resolves it strictly inside the resources folder.
 */
export function isWebBundleResource(resource: unknown): resource is string {
  if (
    typeof resource !== 'string' ||
    resource === '' ||
    resource.startsWith('/') ||
    /[\\\u0000-\u001f\u007f]/.test(resource)
  ) {
    return false;
  }
  return resource
    .split('/')
    .every(
      segment =>
        segment !== '' &&
        segment !== '.' &&
        segment !== '..' &&
        !segment.startsWith('.'),
    );
}

let override: WebBundlesSpec | null | undefined;
const module = (): WebBundlesSpec | null =>
  override !== undefined ? override : (webHandles().webBundles ?? null);

/** @internal Test seam (`/testing`): replace the module (`undefined` restores it, `null` simulates its absence). */
export function setWebBundlesModuleForTesting(
  next: WebBundlesSpec | null | undefined,
): void {
  override = next;
}

function invalid(message: string): AstryxFailure<WebBundlesReason> {
  return {ok: false, reason: 'invalid-config', message};
}

/** The host's keys for a body, or null when the body is not exactly one of the four kinds. */
export function bodyRequest(
  body: WebBundleBody,
): Partial<WebBundleRespondRequest> | null {
  if (typeof body !== 'object' || body === null) {
    return null;
  }
  const present = (['text', 'base64', 'file', 'isStream'] as const).filter(
    key => key in body,
  );
  const kind = present.length === 1 ? present[0] : undefined;
  if (kind === undefined) {
    return null;
  }
  if (kind === 'isStream') {
    return (body as {isStream: unknown}).isStream === true
      ? {isStream: true}
      : null;
  }
  const value = (body as Record<string, unknown>)[kind];
  if (typeof value !== 'string') {
    return null;
  }
  return kind === 'text'
    ? {text: value}
    : kind === 'base64'
      ? {base64: value}
      : {file: value};
}

type RequestEmitter = (listener: (event: WebBundleRequestEvent) => void) => {
  remove(): void;
};

/** The AstryxWebBundles version whose iOS entry keeps warm pages (`prewarm`, `releaseWarm`). */
export const WARM_BUNDLES_SINCE = 3;

const NO_POOL = (): void => undefined;

function warnPrewarm(message: string): void {
  if (typeof __DEV__ !== 'undefined' && __DEV__) {
    console.warn(`AstryxWebBundles.prewarm: ${message}`);
  }
}

export const AstryxWebBundles: AstryxWebBundlesApi = {
  isAvailable: () => module() !== null,
  async register(options) {
    if (!isWebBundleName(options?.name)) {
      return invalid(
        'A bundle name is a DNS label: lower-case letters, digits and hyphens, 1–63 characters.',
      );
    }
    const resource = options.folder?.resource;
    if (!isWebBundleResource(resource)) {
      return invalid(
        "folder.resource is a relative path inside the app bundle's resources: no empty, '.' or '..' segment.",
      );
    }
    const raw = await callNative(module(), 'register', {
      name: options.name,
      resource,
    });
    if (failed(raw)) {
      return linkFailure('web', raw as AstryxFailure<never>);
    }
    return str(raw?.status) === 'ok'
      ? {
          ok: true,
          origin: str(raw?.origin) || `${WEB_BUNDLE_SCHEME}://${options.name}`,
          isReplaced: raw?.isReplaced === true,
        }
      : failureFrom<WebBundlesReason>(raw, REASONS);
  },
  async remove(name) {
    if (!isWebBundleName(name)) {
      return invalid(
        'A bundle name is a DNS label: lower-case letters, digits and hyphens, 1–63 characters.',
      );
    }
    const raw = await callNative(module(), 'remove', {name});
    if (failed(raw)) {
      return linkFailure('web', raw as AstryxFailure<never>);
    }
    return str(raw?.status) === 'ok'
      ? {ok: true}
      : failureFrom<WebBundlesReason>(raw, REASONS);
  },
  async respond(response) {
    if (typeof response?.requestId !== 'string' || response.requestId === '') {
      return invalid(
        'respond needs the request id the onRequest event carried.',
      );
    }
    const body = bodyRequest(response.body);
    if (body === null) {
      return invalid(
        'body is exactly one of {text}, {base64}, {file} or {isStream: true}.',
      );
    }
    if (
      typeof response.contentType !== 'string' ||
      !/^[!-~]+\/[!-~]+$/.test(response.contentType.split(';')[0] ?? '')
    ) {
      return invalid('contentType is a media type (type/subtype).');
    }
    const status = response.status === undefined ? 200 : response.status;
    if (!Number.isInteger(status) || status < 200 || status > 599) {
      return invalid('status is an HTTP status from 200 to 599.');
    }
    const range = response.contentRange;
    if (
      range !== undefined &&
      !(
        Number.isInteger(range.start) &&
        Number.isInteger(range.end) &&
        Number.isInteger(range.total) &&
        range.start >= 0 &&
        range.end >= range.start &&
        range.total > range.end
      )
    ) {
      return invalid(
        'contentRange is {start, end, total} with 0 ≤ start ≤ end < total.',
      );
    }
    const raw = await callNative(module(), 'respond', {
      requestId: response.requestId,
      status,
      contentType: response.contentType,
      ...body,
      ...(range !== undefined
        ? {
            contentRangeStart: range.start,
            contentRangeEnd: range.end,
            contentRangeTotal: range.total,
          }
        : null),
      ...(response.errorCode !== undefined
        ? {errorCode: response.errorCode}
        : null),
    });
    if (failed(raw)) {
      return linkFailure('web', raw as AstryxFailure<never>);
    }
    return str(raw?.status) === 'ok'
      ? {ok: true}
      : failureFrom<WebBundlesReason>(raw, REASONS);
  },
  async write(chunk) {
    if (
      typeof chunk?.requestId !== 'string' ||
      chunk.requestId === '' ||
      typeof chunk.base64 !== 'string'
    ) {
      return invalid('write takes the request id and a base64 chunk.');
    }
    const raw = await callNative(module(), 'write', {
      requestId: chunk.requestId,
      base64: chunk.base64,
    });
    if (failed(raw)) {
      return linkFailure('web', raw as AstryxFailure<never>);
    }
    return str(raw?.status) === 'ok'
      ? {ok: true}
      : failureFrom<WebBundlesReason>(raw, REASONS);
  },
  async end(request) {
    if (typeof request?.requestId !== 'string' || request.requestId === '') {
      return invalid('end takes the request id.');
    }
    const raw = await callNative(module(), 'end', {
      requestId: request.requestId,
    });
    if (failed(raw)) {
      return linkFailure('web', raw as AstryxFailure<never>);
    }
    return str(raw?.status) === 'ok'
      ? {ok: true}
      : failureFrom<WebBundlesReason>(raw, REASONS);
  },
  subscribe(listener) {
    const current = module();
    const emitter = (current as {onRequest?: unknown} | null)?.onRequest;
    if (typeof emitter !== 'function') {
      return () => undefined;
    }
    const subscription = (emitter as RequestEmitter).call(current, event => {
      if (typeof event?.requestId !== 'string' || event.requestId === '') {
        return;
      }
      const request: WebBundleRequest = {
        requestId: event.requestId,
        name: str(event.name),
        path: str(event.path),
        query: str(event.query),
        hasRange: event.hasRange === true,
        rangeStart: num(event.rangeStart),
        rangeEnd: event.hasRange === true ? num(event.rangeEnd, -1) : -1,
      };
      listener(request);
    });
    return () => subscription.remove();
  },
  prewarm(options) {
    if (!isWebBundleName(options?.name)) {
      warnPrewarm(
        'name is a bundle name (a DNS label) registered with AstryxWebBundles.register; nothing is kept warm.',
      );
      return NO_POOL;
    }
    const path = options.path ?? '/index.html';
    if (!isWebBundlePath(path)) {
      warnPrewarm(
        "path starts with '/' and has no '..', '.', hidden or empty segment; nothing is kept warm.",
      );
      return NO_POOL;
    }
    const count = options.count ?? 1;
    if (!Number.isInteger(count) || count < 1) {
      warnPrewarm(
        'count is a whole number of pages, 1 or more; nothing is kept warm.',
      );
      return NO_POOL;
    }
    // iOS from version 3; Android reports 2 and has no warm pages (feature `warmBundle` false): a mount loads its own page.
    const current = module();
    if (
      Platform.OS !== 'ios' ||
      !hasModuleVersion(current, WARM_BUNDLES_SINCE) ||
      typeof (current as {prewarm?: unknown} | null)?.prewarm !== 'function'
    ) {
      return NO_POOL;
    }
    let isReleased = false;
    let poolId: string | null = null;
    const release = (id: string) =>
      void callNative(current, 'releaseWarm', {poolId: id});
    void callNative(current, 'prewarm', {name: options.name, path, count}).then(
      raw => {
        // No such bundle, not the app's runtime (or a failure): nothing is kept, and every mount loads its own page — the
        // documented fallback, said once in development so "prewarm did nothing" is diagnosable.
        if (failed(raw) || str(raw?.status) !== 'ok') {
          warnPrewarm(
            `nothing is kept warm (${str(raw?.reason) || 'error'}${str(raw?.message) ? `: ${str(raw?.message)}` : ''}).`,
          );
          return;
        }
        poolId = str(raw?.poolId) || null;
        // Released before the pool existed: release it now.
        if (isReleased && poolId !== null) {
          release(poolId);
        }
      },
    );
    return () => {
      if (isReleased) {
        return;
      }
      isReleased = true;
      if (poolId !== null) {
        release(poolId);
      }
    };
  },
};
