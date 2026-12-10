// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `fetch(url, {redirect})` in a runtime that called `installRedirectModes()` (the Preview package does, for every
 * project; the library and the platform never rely on it): React Native's fetch ignores `redirect`
 * (its XMLHttpRequest always follows), so the installer wraps `globalThis.fetch` and hands the mode to the runtime's own
 * request handler as an internal request header, which the handler strips before anything goes on the wire.
 *
 * - `'follow'` (default): redirects are followed, at most 20 hops; a 303, and a 301/302 after a POST, become a GET
 *   without a body. A hop to another origin (scheme, host or port) keeps only safe headers (`Accept`,
 *   `Accept-Language`, `Accept-Encoding`, `User-Agent`, `Range`, `If-None-Match`, `If-Modified-Since`, and
 *   `Content-Type` when a body is sent again): `Authorization`, `Proxy-Authorization`, an explicit `Cookie` and every
 *   other header the caller set are dropped; the jar then adds the cookies that match the new URL, when credentials are
 *   included. A same-origin hop keeps every header.
 * - `'error'`: the first 3xx fails the request (`TypeError: Network request failed`).
 * - `'manual'`: resolves with the real 3xx response — status, headers (`Location` included) and its body — where a
 *   browser would give an opaque `status: 0` response. Nothing is followed.
 * - An https → http hop is refused in every mode (a network error).
 * - XMLHttpRequest has no redirect setting and follows under the same `'follow'` rule.
 * - Fails closed: where the runtime's request handler does not honour the mode — a host older than AstryxNetwork
 *   version 4, or the app's own runtime on a device, which keeps React Native's handler (`redirectModes()` false) —
 *   `'error'` and `'manual'` reject at once with a TypeError rather than being followed.
 * - `origin: 'self' | 'project'` (origin.ts): in a project runtime the request's `Origin` is the platform's — none by
 *   default (as React Native), the URL's own origin, or the project's recorded trust origin — and a
 *   hand-set `Origin` is dropped. Where the runtime has no project origin (the app's own, an older host) `'project'`
 *   has no effect and warns once per call site in development (a TypeError in 0.2).
 * - A project runtime never hands `Set-Cookie` / `Set-Cookie2` response headers to JavaScript (final responses and a
 *   `manual` 3xx alike): the jar stores them, and an HttpOnly value stays native.
 */
import {hasModuleVersion} from '../modules';
import {
  checkOriginMode,
  dropHandSetOrigin,
  ORIGIN_MODE_HEADER,
  warnProjectOriginIgnored,
} from './origin';
import {network} from './handle';

/** Whether this runtime's request handler honours redirect modes (never throws). */
/** Whether this runtime's requests go through the platform's handler (a Preview project; every engine runtime). */
export function supportsRedirectModes(): boolean {
  const module = network();
  if (
    !hasModuleVersion(module, REDIRECT_VERSION) ||
    typeof module?.redirectModes !== 'function'
  )
    return false;
  try {
    return module.redirectModes() === true;
  } catch {
    return false;
  }
}

/** The internal request header carrying the mode; the native handlers remove it before the request is sent. */
export const REDIRECT_MODE_HEADER = 'X-Astryx-Redirect';
const REDIRECT_VERSION = 4;

type FetchLike = (
  input: unknown,
  init?: Record<string, unknown>,
) => Promise<unknown>;

function modeOf(
  input: unknown,
  init: Record<string, unknown> | undefined,
): string | undefined {
  if (init && typeof init.redirect === 'string') return init.redirect;
  const fromRequest = (input as {redirect?: unknown} | null)?.redirect;
  return typeof fromRequest === 'string' ? fromRequest : undefined;
}

/** Headers as a plain object, from a Headers instance, an entry list or an object (as fetch accepts). */
function headerObject(headers: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (headers === undefined || headers === null) return out;
  if (
    typeof (headers as {forEach?: unknown}).forEach === 'function' &&
    !Array.isArray(headers)
  ) {
    (
      headers as {forEach: (fn: (value: string, name: string) => void) => void}
    ).forEach((value, name) => {
      out[name] = value;
    });
    return out;
  }
  const entries = Array.isArray(headers)
    ? (headers as [string, string][])
    : Object.entries(headers as Record<string, string>);
  for (const [name, value] of entries) out[name] = String(value);
  return out;
}

/**
 * A fetch that turns `redirect` and `origin` into the internal headers and drops a hand-set `Origin` (exported for
 * tests). Where the runtime's handler does not honour the modes (the app's own runtime, an older host) `redirect`
 * fails closed and `Origin` is left as React Native handles it.
 */
export function withRedirectModes(base: FetchLike): FetchLike {
  const wrapped: FetchLike = (input, init) => {
    const mode = modeOf(input, init);
    if (
      mode !== undefined &&
      mode !== 'follow' &&
      mode !== 'error' &&
      mode !== 'manual'
    )
      return Promise.reject(
        new TypeError(`fetch: redirect must be 'follow', 'error' or 'manual'`),
      );
    let origin;
    try {
      origin = checkOriginMode(
        (init as {origin?: unknown} | undefined)?.origin,
        'fetch',
      );
    } catch (error) {
      return Promise.reject(error);
    }
    const project = supportsRedirectModes();
    if (!project) {
      if (mode === 'error' || mode === 'manual') {
        return Promise.reject(
          new TypeError(
            `fetch: redirect '${mode}' is not supported in this runtime (an Astryx Preview project on AstryxNetwork 4)`,
          ),
        );
      }
      // No project origin here: the request goes out as React Native sends it; said once per call site in development.
      if (origin === 'project') warnProjectOriginIgnored('fetch');
      return base(input, init);
    }
    const fromRequest =
      init?.headers === undefined
        ? (input as {headers?: unknown} | null)?.headers
        : undefined;
    const given = {
      ...headerObject(fromRequest),
      ...headerObject(init?.headers),
    };
    const touched = Object.keys(given).some(name =>
      [
        'origin',
        ORIGIN_MODE_HEADER.toLowerCase(),
        REDIRECT_MODE_HEADER.toLowerCase(),
      ].includes(name.toLowerCase()),
    );
    if (
      !touched &&
      (mode === undefined || mode === 'follow') &&
      (init as {origin?: unknown} | undefined)?.origin === undefined
    )
      return base(input, init);
    const headers = dropHandSetOrigin(given, 'fetch');
    for (const name of Object.keys(headers))
      if (name.toLowerCase() === REDIRECT_MODE_HEADER.toLowerCase())
        delete headers[name];
    if (mode === 'error' || mode === 'manual')
      headers[REDIRECT_MODE_HEADER] = mode;
    if (origin !== undefined) headers[ORIGIN_MODE_HEADER] = origin;
    const rest: Record<string, unknown> = {
      ...((init ?? {}) as Record<string, unknown>),
    };
    delete rest.origin;
    return base(input, {...rest, headers});
  };
  (wrapped as {astryxRedirectModes?: true}).astryxRedirectModes = true;
  return wrapped;
}

/** Wraps `target.fetch` once (idempotent); false when there is no fetch to wrap. */
export function installRedirectModes(
  target: Record<string, unknown> = globalThis as unknown as Record<
    string,
    unknown
  >,
): boolean {
  const current = target.fetch as
    (FetchLike & {astryxRedirectModes?: true}) | undefined;
  if (typeof current !== 'function') return false;
  if (current.astryxRedirectModes) return true;
  Object.defineProperty(target, 'fetch', {
    value: withRedirectModes(current),
    writable: true,
    configurable: true,
    enumerable: true,
  });
  return true;
}
