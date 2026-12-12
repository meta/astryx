// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `createWebSocket(url, {protocols, headers, origin})`: React Native's WebSocket with handshake headers — the
 * documented, typed form of the third constructor argument React Native takes (`new WebSocket(url, protocols,
 * {headers})`), which the DOM typings leave out. Lab code: not a support claim.
 *
 * ```ts
 * const socket = createWebSocket('wss://app.example.com/live', {headers: {Authorization: `Bearer ${token}`}});
 * ```
 *
 * - **Origin:** the platform's, never a free string (origin.ts): `origin: 'self'` (default) sends the URL's own http(s)
 *   origin (`wss://h/x` → `https://h`), `'project'` the project's recorded trust origin (none when there is none). A
 *   hand-set `Origin` header is dropped with one development warning per call site; anything but `'self'` / `'project'`
 *   throws a TypeError. The app's own runtime keeps React Native's behaviour (the URL's origin): it has no project
 *   origin, so `'project'` has no effect there (one development warning; a TypeError in 0.2), and nothing internal is
 *   sent to the server there.
 * - **Cookie:** the runtime's own jar supplies the handshake's cookies (`AstryxCookies`, a Preview project's own jar); a
 *   `Cookie` header passed here is sent after the jar's.
 * - **Refused** (a `TypeError`, before anything connects; the native side drops them too): `Host`, `Connection`,
 *   `Upgrade`, `Content-Length`, `Transfer-Encoding`, any `Sec-WebSocket-*` (subprotocols go in `protocols`), a name that
 *   is not an HTTP token, and a value with a line break or NUL.
 * - `ws:` and `wss:` URLs only (as the WebSocket constructor).
 */
import {supportsRedirectModes} from './fetch';
import {
  checkOriginMode,
  dropHandSetOrigin,
  ORIGIN_MODE_HEADER,
  warnProjectOriginIgnored,
  type OriginMode,
} from './origin';

export interface CreateWebSocketOptions {
  protocols?: string | string[];
  headers?: Readonly<Record<string, string>>;
  /** Which `Origin` the handshake carries (default `'self'`): see the file comment. */
  origin?: OriginMode;
}

const TOKEN = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const FORBIDDEN = new Set([
  'host',
  'connection',
  'upgrade',
  'content-length',
  'transfer-encoding',
]);

/** Whether a handshake header may be set by a caller (the rule above; shared with the tests and documentation). */
export function isAllowedWebSocketHeader(
  name: string,
  value: unknown,
): boolean {
  if (
    typeof name !== 'string' ||
    !TOKEN.test(name) ||
    typeof value !== 'string' ||
    /[\r\n\0]/.test(value)
  )
    return false;
  const lower = name.toLowerCase();
  return !FORBIDDEN.has(lower) && !lower.startsWith('sec-websocket-');
}

/** The validated headers for a handshake; throws TypeError naming the first refused header. */
export function checkWebSocketHeaders(
  headers: Readonly<Record<string, string>> | undefined,
): Record<string, string> {
  const out: Record<string, string> = {};
  if (headers === undefined || headers === null) return out;
  if (typeof headers !== 'object')
    throw new TypeError(
      'createWebSocket: headers must be an object of strings',
    );
  for (const [name, value] of Object.entries(headers)) {
    if (!isAllowedWebSocketHeader(name, value))
      throw new TypeError(
        `createWebSocket: the header "${name}" cannot be set on a WebSocket handshake`,
      );
    out[name] = value;
  }
  return out;
}

type WebSocketWithOptions = new (
  url: string,
  protocols?: string | string[],
  options?: {headers: Record<string, string>},
) => WebSocket;

/** A WebSocket with the given subprotocols and handshake headers (rules above). */
export function createWebSocket(
  url: string,
  options: CreateWebSocketOptions = {},
): WebSocket {
  if (typeof url !== 'string' || !/^wss?:\/\//i.test(url))
    throw new TypeError('createWebSocket: a ws:// or wss:// URL');
  const origin = checkOriginMode(options.origin, 'createWebSocket');
  const headers = dropHandSetOrigin(
    checkWebSocketHeaders(options.headers),
    'createWebSocket',
  );
  // Only the platform's handler reads (and removes) the mode header; React Native's would send it on. Without that
  // handler there is no project origin: the handshake carries the URL's own, said once per call site in development.
  if (origin === 'project') {
    if (supportsRedirectModes()) headers[ORIGIN_MODE_HEADER] = origin;
    else warnProjectOriginIgnored('createWebSocket');
  }
  const Socket = globalThis.WebSocket as unknown as WebSocketWithOptions;
  return new Socket(url, options.protocols, {headers});
}
