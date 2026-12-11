// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `AstryxNetwork`: whether the device has a usable network path, over what, metered or in a low data mode, and its
 * changes; `useNetworkState()` for components. Exploration-only; no third-party dependency.
 *
 * - iOS: Network.framework's path monitor. Android: ConnectivityManager's default network callback (the package
 *   declares ACCESS_NETWORK_STATE).
 * - `isConnected` has one meaning on every platform: a default route to the internet exists (iOS: the path is
 *   satisfied; Android: the default network carries INTERNET; the engine: a default route exists). It is not validated
 *   connectivity (a captive portal before sign-in reads connected everywhere) and not that a given server answers:
 *   handle request errors anyway. `isMetered` (cellular, a hotspot, Android without NOT_METERED) and `isConstrained`
 *   (iOS Low Data Mode, Android Data Saver) are separate facts about that route.
 * - `getState()` resolves `{ok: true, isConnected, type, isMetered, isConstrained}` or `{ok: false, reason}`
 *   (`no-module` on web, in Jest and in apps without the package; `unsupported` on a binary that predates it); never
 *   rejects. The native event and result keep the wire keys `connected`/`expensive`/`constrained`; the state object
 *   carries them too as deprecated aliases until 0.8.0.
 * - `subscribe(listener)` calls `listener` with each change (never with the current state: read that with getState)
 *   and returns the unsubscribe function; a no-op where the module or its event is missing.
 * - `useNetworkState()` gives a component `{status, state}`: `loading` until the first read, `ready` with the state
 *   (then each change), `unavailable` where the module is missing or cannot read the state (`state: null`).
 * - Cookies moved to `AstryxCookies` (src/network/cookies.ts); `cookieNames(url)` and `clearCookies()` stay as
 *   deprecated wrappers over it until 0.8.0.
 */
import {useEffect, useState} from 'react';
import type {AstryxCapability} from '../capability';
import {callNative, failed, failureFrom, str} from '../nativeCall';
import {moduleVersion} from '../modules';
import type {AstryxResult} from '../result';
import type {Spec} from '../specs/NativeAstryxNetwork';
import {AstryxCookies} from './cookies';
import {fetchUntrusted} from './fetchUntrusted';
import type {
  UntrustedFetchOptions,
  UntrustedFetchResult,
} from './fetchUntrusted';
import {network} from './handle';

export {setNetworkModuleForTesting} from './handle';

export type NetworkType =
  'wifi' | 'cellular' | 'ethernet' | 'other' | 'none' | 'unknown';

export interface NetworkState {
  /** A default route to the internet exists (iOS path satisfied; Android default network with INTERNET); not validated, not a server's answer. */
  isConnected: boolean;
  type: NetworkType;
  /** Metered (iOS cellular or a personal hotspot; Android without NOT_METERED). */
  isMetered: boolean;
  /** iOS Low Data Mode; Android Data Saver restricting the app. */
  isConstrained: boolean;
  /** @deprecated Use `isConnected`. Removed in 0.8.0. */
  connected: boolean;
  /** @deprecated Use `isMetered`. Removed in 0.8.0. */
  expensive: boolean;
  /** @deprecated Use `isConstrained`. Removed in 0.8.0. */
  constrained: boolean;
}

/**
 * The reasons `AstryxNetwork` answers besides the common ones: `unavailable` — the device cannot read the state right
 * now (Android without permission to read it; the module torn down while the runtime reloads; src/result.ts);
 * `invalid-url` only from the deprecated cookie wrappers; `invalid-host` from `getDomainInfo` (version 3).
 */
export type NetworkReason = 'unavailable' | 'invalid-url' | 'invalid-host';
export type NetworkStateResult = AstryxResult<NetworkState, NetworkReason>;
/** @deprecated Use `AstryxCookies.get` and its `GetCookiesResult`. Removed in 0.8.0. */
export type CookieNamesResult = AstryxResult<
  {names: string[]; namespace: string},
  NetworkReason
>;
/** @deprecated Use `AstryxCookies.clear` and its `ClearCookiesResult` from cookies. Removed in 0.8.0. */
export type ClearCookiesResult = AstryxResult<
  {removed: number; namespace: string},
  NetworkReason
>;
/** What `useNetworkState()` returns: `loading` until the first read, `ready` with the state, `unavailable` without it. */
export interface NetworkStateHook {
  status: 'loading' | 'ready' | 'unavailable';
  /** The current state when `ready`; null otherwise. */
  state: NetworkState | null;
}
/**
 * A host's place under the Public Suffix List, ICANN and private sections (module version 3; the table ships with the
 * app). `listVersion` is the bundled table's VERSION line; `''` is the no-table value (no table, or one that did not
 * parse, so every name is its own public suffix) — it stays a string, so a caller tests `listVersion === ''` for the
 * fail-safe.
 */
export type DomainInfoResult = AstryxResult<
  {
    publicSuffix: string;
    registrableDomain: string | null;
    isPublicSuffix: boolean;
    listVersion: string;
  },
  NetworkReason
>;
/** @deprecated Use `NetworkStateResult`. Removed in 0.8.0. */
export type NetworkResult = NetworkStateResult;

const TYPES: ReadonlySet<string> = new Set<NetworkType>([
  'wifi',
  'cellular',
  'ethernet',
  'other',
  'none',
  'unknown',
]);
const REASONS: ReadonlySet<string> = new Set<NetworkReason | 'error'>([
  'unavailable',
  'invalid-url',
  'invalid-host',
  'error',
]);

/**
 * Reads a state object defensively (unknown types become `unknown`): the native wire keys (`connected`, `expensive`,
 * `constrained`) or the public ones (`isConnected`, `isMetered`, `isConstrained`; `/testing`'s emitter sends those).
 */
export function toNetworkState(
  raw:
    | Readonly<Record<string, unknown>>
    | Partial<NetworkState>
    | null
    | undefined,
): NetworkState {
  const read = (raw ?? {}) as Readonly<Record<string, unknown>>;
  const flag = (name: string, wire: string) =>
    read[name] !== undefined ? read[name] === true : read[wire] === true;
  const type =
    typeof read.type === 'string' && TYPES.has(read.type)
      ? (read.type as NetworkType)
      : 'unknown';
  const isConnected = flag('isConnected', 'connected');
  const isMetered = flag('isMetered', 'expensive');
  const isConstrained = flag('isConstrained', 'constrained');
  return {
    isConnected,
    type,
    isMetered,
    isConstrained,
    connected: isConnected,
    expensive: isMetered,
    constrained: isConstrained,
  };
}

/** The optional feature of this object: `fetchUntrusted` (module version 5). */
export type NetworkFeature = 'fetchUntrusted';

/** The shape of `AstryxNetwork` (what apps program against; `/testing` ships `mockNetwork()` for it). */
export interface AstryxNetworkApi extends AstryxCapability<NetworkFeature> {
  /** Whether this binary offers a feature: `fetchUntrusted` from module version 5 (the method present). */
  supports(feature: NetworkFeature): boolean;
  /**
   * One HTTPS request for a URL the app's code did not choose, from a client that presents no identity (no client
   * certificate, cookies, cache or credentials) and follows no redirect itself — see src/network/fetchUntrusted.ts.
   * `invalid-url` (not https), `invalid-request`, `not-allowed` (a Preview project's runtime), `redirect-refused`,
   * `timeout`, `too-large` (the caller's `maxBytes`), `network`, `aborted`; `unsupported` on a binary before version 5.
   */
  fetchUntrusted(
    url: string,
    options?: UntrustedFetchOptions,
  ): Promise<UntrustedFetchResult>;
  /** The current state (`isConnected`, `type`, `isMetered`, `isConstrained`); `unavailable` where the device cannot read it now. */
  getState(): Promise<NetworkStateResult>;
  /** @deprecated Use `AstryxCookies.get(url)`: the names of the cookies this runtime's jar would send to `url`. Removed in 0.8.0. */
  cookieNames(url: string): Promise<CookieNamesResult>;
  /** @deprecated Use `AstryxCookies.clear()`: empties this runtime's cookie jar. Removed in 0.8.0. */
  clearCookies(): Promise<ClearCookiesResult>;
  /** Each change of the network state (not the current one); returns the unsubscribe function. */
  subscribe(listener: (state: NetworkState) => void): () => void;
  /**
   * `host`'s public suffix and registrable domain by the bundled Public Suffix List (ICANN and private sections, so
   * `github.io` is a public suffix): the table client-identity wildcard bindings and the cookie API use natively. With
   * no table (or one that did not parse), every name is its own public suffix (no registrable domain) and `listVersion`
   * is `''` — the fail-safe, visible in the result.
   */
  getDomainInfo(host: string): Promise<DomainInfoResult>;
}

export const AstryxNetwork: AstryxNetworkApi = {
  isAvailable(): boolean {
    return network() !== null;
  },
  version(): number | null {
    return moduleVersion(network());
  },
  supports(feature) {
    return (
      feature === 'fetchUntrusted' &&
      typeof (network() as unknown as Record<string, unknown> | null)
        ?.fetchUntrusted === 'function'
    );
  },
  fetchUntrusted(url, options) {
    return fetchUntrusted(network, url, options);
  },
  async getState() {
    const raw = await callNative(network(), 'getState', {});
    if (failed(raw)) return raw;
    if (str(raw?.status) === 'ok') return {ok: true, ...toNetworkState(raw)};
    return failureFrom<NetworkReason>(raw, REASONS);
  },
  async cookieNames(url) {
    const result = await AstryxCookies.get(url);
    if (!result.ok) return result;
    return {
      ok: true,
      names: result.cookies.map(cookie => cookie.name),
      namespace: result.namespace,
    };
  },
  async clearCookies() {
    return AstryxCookies.clear();
  },
  async getDomainInfo(host) {
    const raw = await callNative(network(), 'getDomainInfo', {host});
    if (failed(raw)) return raw;
    if (str(raw?.status) !== 'ok')
      return failureFrom<NetworkReason>(raw, REASONS);
    // The PSL fail-safe reports '' as the version: it crosses as it is (`string`; '' = no table).
    return {
      ok: true,
      publicSuffix: str(raw?.publicSuffix),
      registrableDomain: str(raw?.registrableDomain) || null,
      isPublicSuffix: raw?.isPublicSuffix === true,
      listVersion: str(raw?.listVersion),
    };
  },
  subscribe(listener) {
    const module = network();
    const on = (module as {onNetworkChange?: unknown} | null)?.onNetworkChange;
    if (typeof on !== 'function') return () => undefined;
    // The native path monitor starts on the first getState (nothing runs at module creation).
    callNative(module, 'getState', {}).catch(() => undefined);
    const subscription = (on as Spec['onNetworkChange']).call(module, change =>
      listener(toNetworkState(change as unknown as Record<string, unknown>)),
    );
    return () => subscription.remove();
  },
};

const LOADING: NetworkStateHook = {status: 'loading', state: null};
const UNAVAILABLE: NetworkStateHook = {status: 'unavailable', state: null};

/**
 * The network state for a component: `{status: 'loading', state: null}` until the first read, then
 * `{status: 'ready', state}` and each change; `{status: 'unavailable', state: null}` where the module is missing (web,
 * Jest, an app without the package) or the platform cannot read the state (Android without permission to). A change
 * that arrives before the first read wins over it (it is newer).
 */
export function useNetworkState(): NetworkStateHook {
  const [hook, setHook] = useState<NetworkStateHook>(() =>
    AstryxNetwork.isAvailable() ? LOADING : UNAVAILABLE,
  );
  useEffect(() => {
    let live = true;
    let changed = false;
    const unsubscribe = AstryxNetwork.subscribe(next => {
      changed = true;
      if (live) setHook({status: 'ready', state: next});
    });
    AstryxNetwork.getState().then(result => {
      if (!live || changed) return;
      setHook(
        result.ok
          ? {status: 'ready', state: toNetworkState(result)}
          : UNAVAILABLE,
      );
    });
    return () => {
      live = false;
      unsubscribe();
    };
  }, []);
  return hook;
}
