// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `AstryxCookies`: the calling runtime's own cookie jar — the app's shared jar in the app, the project's own in an
 * Astryx Preview project (README "Auth in Preview projects"). Every method resolves an `AstryxResult` (src/result.ts),
 * never rejects.
 *
 * ```ts
 * await AstryxCookies.set({url: 'https://app.example.com/', name: 'session', value: token}); // httpOnly, secure, lax
 * const got = await AstryxCookies.get('https://app.example.com/api'); // {ok, cookies: [{name, value: null, …}], namespace}
 * await AstryxCookies.remove({url: 'https://app.example.com/', name: 'session'});
 * await AstryxCookies.clear();                                         // sign-out: the whole jar
 * ```
 *
 * - **Which jar:** the one the runtime's `fetch`, `XMLHttpRequest`, remote images and WebSocket handshakes use (iOS: the
 *   runtime's `NSHTTPCookieStorage`; Android: its web profile's `CookieManager`; the preview engine: its per-namespace
 *   jar file). JavaScript cannot pick another runtime's jar.
 * - **`get(url)`** lists the cookies the jar would send to `url` (an http or https URL; anything else is `invalid-url`).
 *   Values stay native: `value` is null. With the Network module's versions 2 and 3 (today's binaries; 3 added
 *   `getDomainInfo`, nothing for cookies) only the names cross, so `domain`, `path`, `isSecure`, `isHttpOnly` and
 *   `expiresAt` are null ("the binary does not say"); **Network 4** adds them, and a cookie's
 *   value where it is not `httpOnly`, together with `set` and `remove`.
 * - **`set(cookie)`** (version 4) stores a cookie in this runtime's jar, so a credentialed request (`credentials` not
 *   `'omit'`) to a matching URL carries it like a browser would. Defaults are the safe ones: `isHttpOnly: true` (its
 *   value never comes back to JavaScript), `isSecure` for an https URL, `sameSite: 'lax'`, `path: '/'`, host-only (no
 *   `domain`) and a session cookie (no `expiresAt` / `maxAgeSeconds`). `domain` may name the URL's host or a parent of
 *   it, never a public suffix (the platform's one public-suffix table) or an IP host; anything else is a malformed
 *   cookie, `invalid-cookie`, as every other rule it breaks. Reasons: `invalid-cookie`, `unavailable` and the common
 *   ones. Needs `supports('write')` (Network 4). On Android the project's web views share the jar; on iOS they keep their own
 *   website data store.
 * - **`remove({url, name})`** (version 4) removes the cookies named `name` the jar would send to `url`.
 * - Only this runtime's jar: a Preview project's calls reach its namespace's jar and nothing else (native routing by the
 *   calling runtime, not by anything JavaScript passes). No size limits of this package's own.
 * - **`clear()`** empties the jar (sign-out); `removed` is how many went, or -1 where the platform does not count
 *   (Android's `CookieManager`).
 * - Reasons: `invalid-url`, `unavailable` (the runtime has no cookie store right now, or the platform's store failed:
 *   linked and current, but the device cannot do it now — src/result.ts) and the common ones
 *   (`no-module` without the Network module, `unsupported` on a binary older than version 2).
 *
 * Native: the `AstryxNetwork` TurboModule (`getCookies`, `clearCookies`: version 2; `listCookies` with values and flags,
 * `setCookie`, `removeCookie`: version 4).
 */
import type {AstryxCapability} from '../capability';
import {callNative, failed, failureFrom, list, num, str} from '../nativeCall';
import {hasModuleVersion, moduleVersion} from '../modules';
import {fail, type AstryxResult} from '../result';
import {network} from './handle';

/** One cookie as the jar would send it. A field is null where the binary does not say (Network 2 and 3: names only; 4 fills them). */
export interface Cookie {
  readonly name: string;
  /** The cookie's value; null when it is `httpOnly` or the binary hands no values over (Network 2 and 3). */
  readonly value: string | null;
  /** The domain as stored (`.example.com` for a domain cookie, the host for a host-only one). */
  readonly domain: string | null;
  readonly path: string | null;
  /** Sent over https only. */
  readonly isSecure: boolean | null;
  /** Hidden from page scripts; its value never crosses to JavaScript. */
  readonly isHttpOnly: boolean | null;
  /** Expiry in milliseconds since the epoch; null for a session cookie (or when the binary does not say). */
  readonly expiresAt: number | null;
  /** The SameSite attribute; null where unset or the binary does not say. */
  readonly sameSite: CookieSameSite | null;
}

export type CookieSameSite = 'lax' | 'strict' | 'none';

/** What `set` takes. */
export interface CookieInit {
  /** The http(s) URL the cookie is for: its host (and `path` default) scope the cookie. */
  readonly url: string;
  readonly name: string;
  readonly value: string;
  /** Default `/`. */
  readonly path?: string;
  /** The URL's host or a parent domain of it (makes a domain cookie). Default: host-only. */
  readonly domain?: string;
  /** Default: true for an https URL. Required with `sameSite: 'none'`. */
  readonly isSecure?: boolean;
  /** Default true: the value is never handed back to JavaScript. */
  readonly isHttpOnly?: boolean;
  /** Default `lax`. */
  readonly sameSite?: CookieSameSite;
  /** Expiry in milliseconds since the epoch. */
  readonly expiresAt?: number;
  /** Lifetime in seconds from now (wins over `expiresAt`). 0 or less removes the cookie. */
  readonly maxAgeSeconds?: number;
}

/** The reasons `AstryxCookies` answers besides the common ones (src/result.ts). */
export type CookiesReason = 'invalid-url' | 'invalid-cookie' | 'unavailable';
/** `get` never answers `invalid-cookie` (it takes no cookie). */
type GetReason = Exclude<CookiesReason, 'invalid-cookie'>;
export type GetCookiesResult = AstryxResult<
  {cookies: ReadonlyArray<Cookie>; namespace: string},
  GetReason
>;
export type ClearCookiesResult = AstryxResult<
  {removed: number; namespace: string},
  'unavailable'
>;
export type SetCookieResult = AstryxResult<
  {namespace: string},
  'invalid-cookie' | 'unavailable'
>;
export type RemoveCookieResult = AstryxResult<
  {removed: number; namespace: string},
  'invalid-url' | 'invalid-cookie' | 'unavailable'
>;

const REASONS: ReadonlySet<string> = new Set<GetReason | 'error'>([
  'invalid-url',
  'unavailable',
  'error',
]);
const CLEAR_REASONS: ReadonlySet<string> = new Set(['unavailable', 'error']);
const SET_REASONS: ReadonlySet<string> = new Set([
  'invalid-cookie',
  'unavailable',
  'error',
]);
const REMOVE_REASONS: ReadonlySet<string> = new Set([
  'invalid-url',
  'invalid-cookie',
  'unavailable',
  'error',
]);
/** The Network module version that adds `setCookie`, `listCookies` and `removeCookie`. */
const COOKIE_WRITE_VERSION = 4;
const HTTP_URL = /^https?:\/\/[^/?#\s]+/i;

/** A cookie known only by its name (Network 2 and 3). */
function named(name: string): Cookie {
  return {
    name,
    value: null,
    domain: null,
    path: null,
    isSecure: null,
    isHttpOnly: null,
    expiresAt: null,
    sameSite: null,
  };
}
/** RFC 6265 `token` (cookie-name) characters. */
const TOKEN = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
/** RFC 6265 cookie-octet: no controls, whitespace, double quote, comma, semicolon or backslash. */
const COOKIE_VALUE = /^[\x21\x23-\x2B\x2D-\x3A\x3C-\x5B\x5D-\x7E]*$/;
/** A path attribute value: printable, no `;`. */
const PATH = /^\/[\x20-\x3A\x3C-\x7E]*$/;

/** The http(s) URL's scheme and lower-cased host, or null. */
export function cookieUrlParts(
  url: string,
): {scheme: 'http' | 'https'; host: string; path: string} | null {
  const match =
    /^(https?):\/\/(?:[^@/?#]*@)?(\[[0-9a-fA-F:.]+\]|[^:/?#]+)(?::\d+)?([^?#]*)/i.exec(
      String(url ?? ''),
    );
  if (!match) return null;
  const host = match[2]!.toLowerCase();
  if (host === '') return null;
  return {
    scheme: match[1]!.toLowerCase() as 'http' | 'https',
    host,
    path: match[3] || '/',
  };
}

const IP = /^(\d{1,3}\.){3}\d{1,3}$|^\[.*\]$/;

/** A loopback host (6265bis "potentially trustworthy" without TLS): localhost, 127.0.0.0/8, [::1]. */
export function isLoopbackHost(host: string): boolean {
  return /^(localhost|127\.\d+\.\d+\.\d+|\[::1\])$/.test(host);
}

/**
 * Whether `domain` (no leading dot) may name a domain cookie for `host` as far as JavaScript can tell: the host itself,
 * or a parent of it with at least two labels (no IP literal). The native side then refuses a public suffix with the
 * platform's one public-suffix table; this is the early, structural half.
 */
export function isAllowedCookieDomain(domain: string, host: string): boolean {
  const d = domain.toLowerCase().replace(/^\./, '');
  if (d === host) return true;
  if (IP.test(host) || IP.test(d) || !host.endsWith(`.${d}`)) return false;
  return d.includes('.');
}

export type CookieCheck =
  | {ok: true; request: NativeCookie}
  | {ok: false; reason: 'invalid-cookie'; message: string};

/** What the native `setCookie` takes: every default resolved. */
export interface NativeCookie {
  url: string;
  name: string;
  value: string;
  path: string;
  /** '' for host-only. */
  domain: string;
  secure: boolean;
  httpOnly: boolean;
  sameSite: CookieSameSite;
  /** Milliseconds since the epoch; -1 for a session cookie. */
  expires: number;
}

/** Validates a cookie and resolves its defaults (exported for tests and the engine's fixtures). */
export function checkCookie(
  init: CookieInit,
  now: number = Date.now(),
): CookieCheck {
  const bad = (message: string): CookieCheck => ({
    ok: false,
    reason: 'invalid-cookie',
    message,
  });
  if (init === null || typeof init !== 'object') return bad('A cookie object');
  const parts = cookieUrlParts(init.url);
  if (!parts) return bad('url: an http(s) URL with a host');
  if (typeof init.name !== 'string' || !TOKEN.test(init.name))
    return bad("name: a cookie token (letters, digits and !#$%&'*+-.^_`|~)");
  if (typeof init.value !== 'string' || !COOKIE_VALUE.test(init.value))
    return bad(
      'value: no spaces, quotes, commas, semicolons, backslashes or control characters (encode it)',
    );
  const path = init.path ?? '/';
  if (typeof path !== 'string' || !PATH.test(path))
    return bad('path: starts with / and has no ;');
  let domain = '';
  if (init.domain !== undefined) {
    if (
      typeof init.domain !== 'string' ||
      !/^\.?[A-Za-z0-9.-]+$/.test(init.domain)
    )
      return bad('domain: a host name');
    if (!isAllowedCookieDomain(init.domain, parts.host))
      return bad(
        `domain ${init.domain} is not ${parts.host} or a parent of it (public suffixes refused)`,
      );
    domain = init.domain.toLowerCase().replace(/^\./, '');
    if (domain === parts.host) domain = '';
  }
  const secure = init.isSecure ?? parts.scheme === 'https';
  // Cookie name prefixes (RFC 6265bis, matched case-insensitively): `__Secure-` needs Secure; `__Host-` needs Secure, no
  // Domain and Path `/`.
  const lowerName = init.name.toLowerCase();
  if (
    (lowerName.startsWith('__secure-') || lowerName.startsWith('__host-')) &&
    !secure
  )
    return bad(
      `name: a ${init.name.slice(0, init.name.indexOf('-') + 1)} cookie needs isSecure`,
    );
  if (
    lowerName.startsWith('__host-') &&
    (init.domain !== undefined || path !== '/')
  )
    return bad("name: a __Host- cookie takes no domain and path '/'");
  const sameSite = init.sameSite ?? 'lax';
  if (!['lax', 'strict', 'none'].includes(sameSite))
    return bad("sameSite: 'lax', 'strict' or 'none'");
  if (sameSite === 'none' && !secure)
    return bad("sameSite 'none' needs isSecure");
  if (secure && parts.scheme !== 'https' && !isLoopbackHost(parts.host))
    return bad('isSecure: the URL must be https (or a loopback host)');
  let expires = -1;
  if (init.maxAgeSeconds !== undefined) {
    if (
      typeof init.maxAgeSeconds !== 'number' ||
      !Number.isFinite(init.maxAgeSeconds)
    )
      return bad('maxAgeSeconds: seconds');
    expires =
      init.maxAgeSeconds <= 0 ? 0 : now + Math.round(init.maxAgeSeconds * 1000);
  } else if (init.expiresAt !== undefined) {
    if (typeof init.expiresAt !== 'number' || !Number.isFinite(init.expiresAt))
      return bad('expiresAt: milliseconds since the epoch');
    expires = Math.max(0, Math.round(init.expiresAt));
  }
  return {
    ok: true,
    request: {
      url: init.url,
      name: init.name,
      value: init.value,
      path,
      domain,
      secure,
      httpOnly: init.isHttpOnly ?? true,
      sameSite,
      expires,
    },
  };
}

/** Reads one native `listCookies` row defensively; the value is dropped unless the platform said it is not httpOnly. */
export function toCookie(
  raw: Readonly<Record<string, unknown>>,
): Cookie | null {
  if (typeof raw?.name !== 'string' || raw.name === '') return null;
  const httpOnly = typeof raw.httpOnly === 'boolean' ? raw.httpOnly : null;
  const sameSite =
    raw.sameSite === 'lax' ||
    raw.sameSite === 'strict' ||
    raw.sameSite === 'none'
      ? raw.sameSite
      : null;
  return {
    name: raw.name,
    value:
      httpOnly === false && typeof raw.value === 'string' ? raw.value : null,
    domain:
      typeof raw.domain === 'string' && raw.domain !== '' ? raw.domain : null,
    path: typeof raw.path === 'string' && raw.path !== '' ? raw.path : null,
    isSecure: typeof raw.secure === 'boolean' ? raw.secure : null,
    isHttpOnly: httpOnly,
    expiresAt:
      typeof raw.expires === 'number' && raw.expires >= 0 ? raw.expires : null,
    sameSite,
  };
}

/** The shape of `AstryxCookies` (what apps program against; `/testing` ships `mockCookies()` for it). */
export interface AstryxCookiesApi extends AstryxCapability {
  /** `write`: `set` and `remove` run (Network 4 with `setCookie`). */
  supports(feature: 'write'): boolean;
  /** The cookies this runtime's jar would send to `url` (an http or https URL). */
  get(url: string): Promise<GetCookiesResult>;
  /** Stores a cookie in this runtime's jar (version 4; validated here and natively). */
  set(cookie: CookieInit): Promise<SetCookieResult>;
  /** Removes the cookies named `name` that this runtime's jar would send to `url` (version 4). */
  remove(request: {url: string; name: string}): Promise<RemoveCookieResult>;
  /** Empties this runtime's jar (sign-out). */
  clear(): Promise<ClearCookiesResult>;
}

export const AstryxCookies: AstryxCookiesApi = {
  /**
   * Whether the Network module (which owns the jar) is linked and at revision 2 or later, so `get` and `clear` run;
   * `set` and `remove` also need `supports('write')`.
   */
  isAvailable(): boolean {
    return hasModuleVersion(network(), 2);
  },
  supports(feature) {
    const module = network() as {setCookie?: unknown} | null;
    return (
      feature === 'write' &&
      hasModuleVersion(network(), COOKIE_WRITE_VERSION) &&
      typeof module?.setCookie === 'function'
    );
  },
  /** The Network module's behaviour revision: 2 names and clears; 3 is `getDomainInfo` (nothing for cookies); 4 adds values, flags, `set` and `remove`. */
  version(): number | null {
    return moduleVersion(network());
  },
  async get(url) {
    if (typeof url !== 'string' || !HTTP_URL.test(url))
      return fail<GetReason>('invalid-url', 'An http or https URL');
    if (hasModuleVersion(network(), COOKIE_WRITE_VERSION)) {
      const rows = await callNative(network(), 'listCookies', {url});
      if (failed(rows)) return rows;
      if (str(rows?.status) !== 'ok')
        return failureFrom<GetReason>(rows, REASONS);
      const cookies = list(rows?.cookies)
        .map(row =>
          row !== null && typeof row === 'object'
            ? toCookie(row as Readonly<Record<string, unknown>>)
            : null,
        )
        .filter((cookie): cookie is Cookie => cookie !== null);
      return {ok: true, cookies, namespace: str(rows?.namespace)};
    }
    const raw = await callNative(network(), 'getCookies', {url});
    if (failed(raw)) return raw;
    if (str(raw?.status) !== 'ok') return failureFrom<GetReason>(raw, REASONS);
    const names = list(raw?.names).filter(
      (name): name is string => typeof name === 'string' && name !== '',
    );
    // The namespace is what the binary says ('' from a binary that named none), never dressed up as `app`: an unbound runtime never looks like the app.
    return {
      ok: true,
      cookies: names.map(named),
      namespace: str(raw?.namespace),
    };
  },
  async set(cookie) {
    const check = checkCookie(cookie);
    if (!check.ok) return fail(check.reason, check.message);
    if (
      network() !== null &&
      !hasModuleVersion(network(), COOKIE_WRITE_VERSION)
    )
      return fail('unsupported', 'Network version 4');
    const raw = await callNative(network(), 'setCookie', check.request);
    if (failed(raw)) return raw;
    if (str(raw?.status) !== 'ok')
      return failureFrom<'invalid-cookie' | 'unavailable'>(raw, SET_REASONS);
    return {ok: true, namespace: str(raw?.namespace)};
  },
  async remove(request) {
    if (typeof request?.url !== 'string' || !cookieUrlParts(request.url))
      return fail<'invalid-url'>(
        'invalid-url',
        'An http or https URL with a host',
      );
    if (typeof request.name !== 'string' || !TOKEN.test(request.name))
      return fail<'invalid-cookie'>('invalid-cookie', 'name: a cookie token');
    if (
      network() !== null &&
      !hasModuleVersion(network(), COOKIE_WRITE_VERSION)
    )
      return fail('unsupported', 'Network version 4');
    const raw = await callNative(network(), 'removeCookie', {
      url: request.url,
      name: request.name,
    });
    if (failed(raw)) return raw;
    if (str(raw?.status) !== 'ok')
      return failureFrom<'invalid-url' | 'invalid-cookie' | 'unavailable'>(
        raw,
        REMOVE_REASONS,
      );
    return {
      ok: true,
      removed: num(raw?.removed, -1),
      namespace: str(raw?.namespace),
    };
  },
  async clear() {
    const raw = await callNative(network(), 'clearCookies', {});
    if (failed(raw)) return raw;
    if (str(raw?.status) !== 'ok')
      return failureFrom<'unavailable'>(raw, CLEAR_REASONS);
    return {
      ok: true,
      removed: num(raw?.removed, -1),
      namespace: str(raw?.namespace),
    };
  },
};
