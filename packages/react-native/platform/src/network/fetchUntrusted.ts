// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `AstryxNetwork.fetchUntrusted(url, options)`: one HTTPS request for a URL the app's code did not choose — a page a
 * person pasted, a link found in content — made by a client that presents NO identity: no client certificate, no
 * cookies, no cache, no shared credentials, on either platform, structurally (its own ephemeral `NSURLSession` / its own
 * `OkHttpClient` without the identity key manager). The runtime's own `fetch` presents the device's bound identity to
 * every request by host, redirects included, so an attacker-chosen public URL could redirect through an internal host
 * and make an authenticated request before any code saw the final URL. This path cannot.
 *
 *   const r = await AstryxNetwork.fetchUntrusted('https://example.com/page');
 *   if (r.ok && r.status === 200) html = await r.text();
 *
 * Redirects: the native side follows none — every 3xx comes back here with its `Location`. `redirect: 'manual'` (the
 * default) returns it as the result (`status` 3xx, `headers.location`, `redirected: false`). `redirect: 'follow'` asks
 * `onRedirect(next, hop)` per hop (default: follow only a hop to the same host) and re-issues through the same
 * identity-less path, at most `maxRedirects` hops (default 10); an http hop, a refused hop or the limit fail with
 * `redirect-refused`. `Authorization` (the one credential a caller may set) is kept on same-host hops only.
 *
 * Also: https only (`invalid-url`), `GET`/`HEAD` only (`invalid-request`), request headers sanitized (`Cookie`,
 * `Proxy-*`, `Host`, `Content-Length` and friends dropped), connect / total timeouts (`timeout`), an opt-in `maxBytes`
 * (`too-large`; the platform caps nothing of its own), `signal` (`aborted`: the in-flight hop's result is dropped — the
 * connection itself ends with the native total timeout). The body comes as base64 over the bridge: `text()` decodes with
 * the response's charset (UTF-8 default), `arrayBuffer()` gives the bytes.
 *
 * The app's runtime only: a Preview project's runtime is answered `not-allowed` — its requests go through the project's
 * own network policy (per-namespace scope, origin recording, trust), and this path must not be a second door around it.
 *
 * Not a wrapper over React Native's networking: RN's request handlers always follow redirects and cannot refuse an
 * identity (iOS `RCTHTTPRequestHandler`, Android `NetworkingModule`), so `fetchUntrusted` is a module method with a
 * client of its own on both platforms. Feature: `AstryxNetwork.supports('fetchUntrusted')` (module version 5).
 * Engine behaviour (the contract builders see): the module answers from a plain client with no identity, same shape.
 */
import {decodeBase64 as decodeBase64Strict} from '../crypto/crypto';
import type {AstryxResult} from '../result';
import {fail} from '../result';
import {callNative, failed, failureFrom, num, str} from '../nativeCall';
import type {Spec} from '../specs/NativeAstryxNetwork';

/** Hermes has TextDecoder; a consumer's React Native tsconfig has no DOM lib to type it, so it is declared here (checked at run time below). */
declare const TextDecoder:
  undefined | (new (label?: string) => {decode(input: Uint8Array): string});

export type UntrustedFetchReason =
  | 'invalid-url'
  | 'invalid-request'
  | 'not-allowed'
  | 'redirect-refused'
  | 'timeout'
  | 'too-large'
  | 'network'
  | 'aborted';

export interface UntrustedFetchOptions {
  /** `GET` (default) or `HEAD`. */
  readonly method?: 'GET' | 'HEAD';
  /** Request headers; `Cookie`, `Proxy-*`, `Host`, `Content-Length`, `Connection`, `Transfer-Encoding`, `Origin`, `Referer` are dropped. `Authorization` is sent only when set here, same-host hops only. */
  readonly headers?: Readonly<Record<string, string>>;
  /** `manual` (default): a 3xx is the result. `follow`: each hop is asked of `onRedirect` and re-issued through the same identity-less path. */
  readonly redirect?: 'manual' | 'follow';
  /** `follow` mode: whether to follow the hop to `next` (absolute https URL). Default: only a hop to the same host. */
  readonly onRedirect?: (next: string, hop: number) => boolean;
  /** `follow` mode: the hop limit (default 10). */
  readonly maxRedirects?: number;
  /** Connection timeout, ms (default 10 000); Android bounds the connect phase with it, iOS folds it into the total. */
  readonly connectTimeoutMs?: number;
  /** Whole-request timeout per hop, ms (default 30 000). */
  readonly totalTimeoutMs?: number;
  /** A body cap in bytes, opt-in; a body past it fails `too-large`. Absent: no cap. */
  readonly maxBytes?: number;
  /** Aborts: a pending hop's result is dropped and the call fails `aborted`. */
  readonly signal?: AbortSignal;
}

export interface UntrustedFetchResponse {
  readonly ok: true;
  /** The HTTP status (a 3xx in `manual` mode). */
  readonly status: number;
  readonly statusText: string;
  /** Response headers, names lower-cased, duplicates joined with `, `. */
  readonly headers: Readonly<Record<string, string>>;
  /** The URL the response came from (after any followed hop). */
  readonly url: string;
  /** Whether a hop was followed to reach it. */
  readonly redirected: boolean;
  /** The body decoded with the response charset (`Content-Type`; UTF-8 default). */
  text(): Promise<string>;
  readonly arrayBuffer: () => Promise<ArrayBuffer>;
}

export type UntrustedFetchResult =
  | UntrustedFetchResponse
  | (AstryxResult<never, UntrustedFetchReason> & {ok: false});

export const UNTRUSTED_FETCH_DEFAULTS = {
  maxRedirects: 10,
  connectTimeoutMs: 10_000,
  totalTimeoutMs: 30_000,
} as const;

/** Request headers never sent on this path (a hop-by-hop or credential header the caller must not smuggle). */
const DROPPED_HEADERS: ReadonlySet<string> = new Set([
  'cookie',
  'cookie2',
  'host',
  'content-length',
  'connection',
  'transfer-encoding',
  'origin',
  'referer',
  'keep-alive',
  'upgrade',
  'te',
  'trailer',
  'proxy-authorization',
  'proxy-connection',
  'proxy-authenticate',
]);

const REASONS: ReadonlySet<string> = new Set<UntrustedFetchReason | 'error'>([
  'invalid-url',
  'invalid-request',
  'not-allowed',
  'redirect-refused',
  'timeout',
  'too-large',
  'network',
  'aborted',
  'error',
]);

/** The pure rules (unit-tested): what is sent, which hop is followed, how a response is read. */
export const UntrustedFetchRules = {
  /** Whether `url` may be requested on this path: an absolute https URL with a host, no credentials. */
  acceptsUrl(url: string): boolean {
    return parseHttps(url) !== null;
  },
  /** The request headers that go on the wire: the caller's minus the dropped set (names lower-cased; `proxy-*` all dropped). */
  sanitizeHeaders(
    headers: Readonly<Record<string, string>> | undefined,
  ): ReadonlyArray<{name: string; value: string}> {
    const out: {name: string; value: string}[] = [];
    for (const [rawName, value] of Object.entries(headers ?? {})) {
      const name = rawName.trim().toLowerCase();
      if (
        name === '' ||
        DROPPED_HEADERS.has(name) ||
        name.startsWith('proxy-') ||
        typeof value !== 'string' ||
        /[\r\n]/.test(value)
      )
        continue;
      out.push({name, value});
    }
    return out;
  },
  /** The headers for a hop to `next` from `from`: same host keeps them all; another host drops `authorization`. */
  headersForHop(
    headers: ReadonlyArray<{name: string; value: string}>,
    from: string,
    next: string,
  ): ReadonlyArray<{name: string; value: string}> {
    return hostOf(from) === hostOf(next)
      ? headers
      : headers.filter(h => h.name !== 'authorization');
  },
  /** The absolute https URL of a `Location` relative to `from`, or null when it is not https (or unparsable). */
  nextUrl(from: string, location: string | undefined): string | null {
    if (location === undefined || location.trim() === '') return null;
    try {
      const resolved = new URL(location.trim(), from).toString();
      return parseHttps(resolved) === null ? null : resolved;
    } catch {
      return null;
    }
  },
  /** The default hop rule: the same host only. */
  sameHost(from: string, next: string): boolean {
    return hostOf(from) !== null && hostOf(from) === hostOf(next);
  },
  /** Whether `status` is a redirect this path reports as one. */
  isRedirect(status: number): boolean {
    return (
      status === 301 ||
      status === 302 ||
      status === 303 ||
      status === 307 ||
      status === 308
    );
  },
  /** The response headers as a record: names lower-cased, duplicates joined with `, `. */
  headerRecord(
    headers: ReadonlyArray<{name?: unknown; value?: unknown}> | undefined,
  ): Readonly<Record<string, string>> {
    const out: Record<string, string> = {};
    for (const header of headers ?? []) {
      if (typeof header?.name !== 'string' || typeof header.value !== 'string')
        continue;
      const name = header.name.toLowerCase();
      out[name] = name in out ? `${out[name]}, ${header.value}` : header.value;
    }
    return out;
  },
  /** The charset of a `Content-Type` (lower-cased), or `utf-8`. */
  charsetOf(contentType: string | undefined): string {
    const match = /;\s*charset\s*=\s*"?([^";\s]+)"?/i.exec(contentType ?? '');
    return (match?.[1] ?? 'utf-8').toLowerCase();
  },
};

function parseHttps(url: string): URL | null {
  try {
    const parsed = new URL(url);
    if (
      parsed.protocol !== 'https:' ||
      parsed.hostname === '' ||
      parsed.username !== '' ||
      parsed.password !== ''
    )
      return null;
    return parsed;
  } catch {
    return null;
  }
}

function hostOf(url: string): string | null {
  const parsed = parseHttps(url);
  return parsed === null
    ? null
    : `${parsed.hostname.toLowerCase()}:${parsed.port || '443'}`;
}

/** Base64 → bytes (the crypto module's decoder; whitespace tolerated); a malformed body reads as empty. */
export function decodeBase64(text: string): Uint8Array {
  return decodeBase64Strict(text.replace(/\s+/g, '')) ?? new Uint8Array(0);
}

function decodeText(bytes: Uint8Array, charset: string): string {
  if (typeof TextDecoder !== 'undefined') {
    try {
      return new TextDecoder(charset).decode(bytes);
    } catch {
      return new TextDecoder('utf-8').decode(bytes);
    }
  }
  // No TextDecoder (an old JS engine): UTF-8 by hand.
  /* eslint-disable no-bitwise -- UTF-8 decoding is bit work */
  let out = '';
  for (let i = 0; i < bytes.length;) {
    const b = bytes[i]!;
    let code: number;
    let more: number;
    if (b < 0x80) {
      code = b;
      more = 0;
    } else if (b >= 0xf0) {
      code = b & 0x07;
      more = 3;
    } else if (b >= 0xe0) {
      code = b & 0x0f;
      more = 2;
    } else {
      code = b & 0x1f;
      more = 1;
    }
    i++;
    for (let k = 0; k < more && i < bytes.length; k++, i++)
      code = (code << 6) | (bytes[i]! & 0x3f);
    out += String.fromCodePoint(code > 0x10ffff ? 0xfffd : code);
  }
  /* eslint-enable no-bitwise */
  return out;
}

function response(
  raw: Readonly<Record<string, unknown>>,
  redirected: boolean,
): UntrustedFetchResponse {
  const headers = UntrustedFetchRules.headerRecord(
    raw.headers as ReadonlyArray<{name?: unknown; value?: unknown}> | undefined,
  );
  const body = str(raw.bodyBase64);
  let bytes: Uint8Array | null = null;
  const read = () => (bytes ??= decodeBase64(body));
  return {
    ok: true,
    status: num(raw.httpStatus),
    statusText: str(raw.statusText),
    headers,
    url: str(raw.url),
    redirected,
    text: async () =>
      decodeText(
        read(),
        UntrustedFetchRules.charsetOf(headers['content-type']),
      ),
    arrayBuffer: async () => {
      const copy = read().slice();
      return copy.buffer.slice(
        copy.byteOffset,
        copy.byteOffset + copy.byteLength,
      ) as ArrayBuffer;
    },
  };
}

/** The implementation behind `AstryxNetwork.fetchUntrusted` (the module handle is the caller's). */
export async function fetchUntrusted(
  module: () => Spec | null,
  url: string,
  options: UntrustedFetchOptions = {},
): Promise<UntrustedFetchResult> {
  if (!UntrustedFetchRules.acceptsUrl(url))
    return fail<UntrustedFetchReason>(
      'invalid-url',
      'fetchUntrusted takes an absolute https URL with a host and no credentials',
    );
  const method = options.method ?? 'GET';
  if (method !== 'GET' && method !== 'HEAD')
    return fail<UntrustedFetchReason>(
      'invalid-request',
      'fetchUntrusted sends GET or HEAD',
    );
  let headers = UntrustedFetchRules.sanitizeHeaders(options.headers);
  const maxRedirects =
    options.maxRedirects ?? UNTRUSTED_FETCH_DEFAULTS.maxRedirects;
  let current = url;
  let redirected = false;
  for (let hop = 0; ; hop++) {
    if (options.signal?.aborted)
      return fail<UntrustedFetchReason>(
        'aborted',
        'The caller aborted the request',
      );
    const raw = await callNative(module(), 'fetchUntrusted', {
      url: current,
      method,
      headers,
      connectTimeoutMs:
        options.connectTimeoutMs ?? UNTRUSTED_FETCH_DEFAULTS.connectTimeoutMs,
      totalTimeoutMs:
        options.totalTimeoutMs ?? UNTRUSTED_FETCH_DEFAULTS.totalTimeoutMs,
      ...(options.maxBytes !== undefined && options.maxBytes > 0
        ? {maxBytes: Math.floor(options.maxBytes)}
        : null),
    });
    if (options.signal?.aborted)
      return fail<UntrustedFetchReason>(
        'aborted',
        'The caller aborted the request',
      );
    if (failed(raw)) return raw as UntrustedFetchResult;
    if (str(raw?.status) !== 'ok')
      return failureFrom<UntrustedFetchReason>(
        raw,
        REASONS,
      ) as UntrustedFetchResult;
    const result = response(raw ?? {}, redirected);
    if (
      (options.redirect ?? 'manual') === 'manual' ||
      !UntrustedFetchRules.isRedirect(result.status)
    )
      return result;
    const next = UntrustedFetchRules.nextUrl(current, result.headers.location);
    if (next === null)
      return fail<UntrustedFetchReason>(
        'redirect-refused',
        `A ${result.status} to a URL that is not https (or none)`,
      );
    if (hop + 1 > maxRedirects)
      return fail<UntrustedFetchReason>(
        'redirect-refused',
        `More than ${maxRedirects} redirects`,
      );
    const follows = options.onRedirect
      ? options.onRedirect(next, hop + 1)
      : UntrustedFetchRules.sameHost(current, next);
    if (!follows)
      return fail<UntrustedFetchReason>(
        'redirect-refused',
        `The caller refused the hop to ${hostOf(next) ?? next}`,
      );
    headers = UntrustedFetchRules.headersForHop(headers, current, next);
    current = next;
    redirected = true;
  }
}
