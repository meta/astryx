// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for the network state TurboModule (ios/network/AstryxNetwork.mm; android/…/network/AstryxNetworkModule.kt):
 * whether the device has a usable network path now, over what, and whether it is metered or in a low data mode — and
 * a change event. iOS: Network.framework's path monitor (NWPathMonitor). Android: ConnectivityManager's default
 * network callback. The wrapper is `AstryxNetwork` in src/network/network.ts.
 *
 * Owner: @astryxdesign/react-native. Platforms: iOS, Android. Since: 2026-11-07.
 * Stability: lab.
 *
 * `connected` has one meaning on every platform: a default route to the internet exists (iOS: path status satisfied;
 * Android: the default network carries INTERNET; engine: a default route exists). It is not validated connectivity — a
 * captive portal before sign-in reads connected everywhere — and not a promise that a server answers: requests can
 * still fail; handle their errors. `expensive` (metered) and `constrained` are separate flags.
 *
 * What it carries: The first release; the calling runtime's cookie jar: `getCookies` (names for a URL) and
 * `clearCookies` (sign-out); `getDomainInfo`: a host's public suffix and registrable domain by the Public Suffix List
 * the package carries, ICANN and private sections (without it every name is its own public suffix), the table
 * client-identity bindings and the cookie API use natively (Android's `connected` does not require VALIDATED: a default route to the internet, as on
 * iOS and in the engine). writing and reading that jar for `AstryxCookies` (src/network/cookies.ts):
 * `setCookie` (a public-suffix domain refused by that table), `listCookies` (an httpOnly cookie's value is never
 * handed over), `removeCookie`, and `redirectModes` (fetch's `redirect` and `origin` modes honoured).
 * Every method is optional (R3), takes one request object (R4) and resolves an
 * object with `reason` and `message` (R5); `getDomainInfo` resolves `status: 'ok' | 'error'` (R11). The change event
 * is a codegen event emitter; a binary without it leaves `onNetworkChange` undefined (the wrapper checks).
 * `fetchUntrusted`: one HTTPS request from a client of its own that presents NO identity (no client certificate, no
 * cookies, no cache, no shared credentials) and follows NO redirect (a 3xx is the result; JavaScript decides each
 * hop), for URLs the app's code did not choose (a page a person pasted, a link in content): the device identity the
 * runtime's own fetch presents by host could otherwise be made to sign in to an internal host through a redirect.
 * Its own native client on both platforms — React Native's networking cannot refuse a redirect or
 * an identity.
 *
 * Version history: 1 — initial.
 */
import {TurboModuleRegistry} from 'react-native';
import type {CodegenTypes, TurboModule} from 'react-native';

export type NetworkStateRequest = {
  /** Reserved; pass `{}`. */
  detail?: boolean;
};

export type NetworkChange = {
  /** A default route to the internet exists (see the file comment); not validated, not a server's answer. */
  connected: boolean;
  /** `wifi`, `cellular`, `ethernet`, `other`, `none` or `unknown` (the first the path uses, in that order). */
  type: string;
  /** Metered: iOS `isExpensive` (cellular, a personal hotspot); Android without NOT_METERED. */
  expensive: boolean;
  /** iOS Low Data Mode (`isConstrained`); Android Data Saver restricting this app's background data. */
  constrained: boolean;
};

export type NetworkStateResult = {
  /** `ok` or `error`. */
  status: string;
  connected: boolean;
  type: string;
  expensive: boolean;
  constrained: boolean;
  /** For `error`: `unavailable` (Android: no ConnectivityManager or no permission to read it) or `error`. */
  reason: string;
  message: string;
};

export type CookiesRequest = {
  /** The URL whose cookies to list (getCookies); ignored by clearCookies. */
  url?: string;
};

export type CookiesResult = {
  /** `ok` or `error`. */
  status: string;
  /** getCookies: the names of the cookies the jar would send to `url` (values are not handed over). */
  names: ReadonlyArray<string>;
  /** clearCookies: how many were removed (-1 when the platform does not say). */
  removed: number;
  /** The calling runtime's namespace: `app` (the app's shared jar) or `preview-…` (the project's own). */
  namespace: string;
  reason: string;
  message: string;
};

export type DomainInfoRequest = {
  /** A host name (ASCII or punycode; any case; a trailing dot ignored). */
  host: string;
};

export type DomainInfoResult = {
  /** `ok` or `error` (`invalid-host`: empty, or an empty label). */
  status: string;
  /** The host's public suffix (`co.uk` for `a.example.co.uk`; the last label when no rule matches). */
  publicSuffix: string;
  /** The suffix plus one label (`example.co.uk`); '' when the host is a public suffix itself. */
  registrableDomain: string;
  isPublicSuffix: boolean;
  /** The package's list's VERSION line (the table's age); '' under the fail-safe (no table, or one that did not parse: every name is its own public suffix) — the wrapper passes it through as is. */
  listVersion: string;
  reason: string;
  message: string;
};

export type SetCookieRequest = {
  url: string;
  name: string;
  value: string;
  path: string;
  /** '' for a host-only cookie; else the URL's host or a parent of it (no leading dot). */
  domain: string;
  secure: boolean;
  httpOnly: boolean;
  /** `lax`, `strict` or `none`. */
  sameSite: string;
  /** Milliseconds since the epoch; -1 for a session cookie; 0 (or past) removes it. */
  expires: number;
};

export type RemoveCookieRequest = {
  url: string;
  name: string;
};

export type CookieRow = {
  name: string;
  /** '' for an httpOnly cookie or one whose flags are unknown (`httpOnly` then says which). */
  value: string;
  domain: string;
  path: string;
  secure: boolean;
  /** iOS and the engine always know; Android without WebView cookie info (GET_COOKIE_INFO) reports true. */
  httpOnly: boolean;
  /** `lax`, `strict`, `none` or '' (unknown). */
  sameSite: string;
  /** Milliseconds since the epoch; -1 for a session cookie or unknown. */
  expires: number;
};

export type CookieWriteResult = {
  /** `ok` or `error`. */
  status: string;
  /** removeCookie: how many were removed (-1 when the platform does not say). */
  removed: number;
  namespace: string;
  /** For `error`: `invalid-cookie` (a domain that is not the host or a parent of it included), `invalid-url`, `unavailable` or `error`. */
  reason: string;
  message: string;
};

export type CookieListResult = {
  status: string;
  cookies: ReadonlyArray<CookieRow>;
  namespace: string;
  reason: string;
  message: string;
};

export interface Spec extends TurboModule {
  /** Spec evolution rules (README): this module's behaviour revision (see the history above). */
  getConstants(): {version: number};
  getState?(request: NetworkStateRequest): Promise<NetworkStateResult>;
  /** Each change of the state above (not repeated while it stays the same). */
  readonly onNetworkChange: CodegenTypes.EventEmitter<NetworkChange>;
  getCookies?(request: CookiesRequest): Promise<CookiesResult>;
  clearCookies?(request: CookiesRequest): Promise<CookiesResult>;
  /** Version 3: the host's public suffix and registrable domain (the package's Public Suffix List, when it carries one). */
  getDomainInfo?(request: DomainInfoRequest): Promise<DomainInfoResult>;
  /** Version 4: stores one cookie in the calling runtime's jar (the request is validated again natively). */
  setCookie?(request: SetCookieRequest): Promise<CookieWriteResult>;
  /** Version 4: the cookies the jar would send to `url`. */
  listCookies?(request: CookiesRequest): Promise<CookieListResult>;
  /**
   * Version 4: whether this runtime's request handler honours fetch's `redirect: 'error' | 'manual'` (the platform's
   * own handler: a Preview project's runtime on iOS and Android). The app's own
   * runtime on a device keeps React Native's handler, which always follows: false there.
   */
  redirectModes?(): boolean;
  /** Version 4: removes the cookies named `name` the jar would send to `url`. */
  removeCookie?(request: RemoveCookieRequest): Promise<CookieWriteResult>;
  /**
   * Version 5: one HTTPS request with no identity and no redirect following (see the header). Validated again natively:
   * https only, GET or HEAD, header names sanitized. A 3xx resolves `ok` with its status and `Location` header. The app's
   * runtime only (`not-allowed` to a Preview project: its requests go through its own network policy).
   */
  fetchUntrusted?(
    request: UntrustedFetchRequest,
  ): Promise<UntrustedFetchResult>;
}

export type UntrustedFetchHeader = {name: string; value: string};

export type UntrustedFetchRequest = {
  /** https only (anything else: `invalid-url`). */
  url: string;
  /** `GET` (default) or `HEAD`; anything else is `invalid-request`. */
  method?: string;
  /** Request headers, already sanitized by the wrapper (natively: no `Cookie`, `Proxy-*`, `Host`, `Content-Length`; `Authorization` only when given). */
  headers?: ReadonlyArray<UntrustedFetchHeader>;
  /** Connection timeout in ms (default 10 000). Android bounds the connect phase with it; iOS has no separate connect bound (the total covers it). */
  connectTimeoutMs?: number;
  /** Whole-request timeout in ms (default 30 000). */
  totalTimeoutMs?: number;
  /** The caller's body cap in bytes: a body past it fails `too-large` and the connection is dropped. 0 or absent: none (the platform caps nothing). */
  maxBytes?: number;
};

export type UntrustedFetchResult = {
  /** `ok` (a response arrived, 3xx included) or `error`. */
  status: string;
  /** For `error`: `invalid-url`, `invalid-request`, `not-allowed` (a Preview project's runtime: its fetch goes through its own network policy), `timeout`, `too-large`, `network`, `error`. */
  reason: string;
  message: string;
  /** The HTTP status (0 on error). */
  httpStatus: number;
  statusText: string;
  /** The response headers as received (names as the server sent them; duplicates kept). */
  headers: ReadonlyArray<UntrustedFetchHeader>;
  /** The URL the response came from (the request's: nothing is followed). */
  url: string;
  /** The body, base64 (empty for HEAD and on error). */
  bodyBase64: string;
  /** The body's length in bytes. */
  bytes: number;
};

/** This module's behaviour revision, `getConstants().version`: the latest entry of the version history above (contracts.json reads it). */
export const REVISION = 1;

export default TurboModuleRegistry.get<Spec>('AstryxNetwork');
