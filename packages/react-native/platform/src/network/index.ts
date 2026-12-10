// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `@astryxdesign/react-native/network`: network state (`AstryxNetwork`, `useNetworkState`), cookies (`AstryxCookies`),
 * WebSockets with handshake headers (`createWebSocket`), fetch's redirect and origin modes (`installRedirectModes`, which
 * an app calls itself; the Preview package does it for every project), secure random bytes (`AstryxCrypto`,
 * `installCryptoPolyfills`) and client identities (`AstryxClientIdentity`), all core (always linked).
 */
export type {NetworkCapabilityModule} from '../capabilities';
export {AstryxNetwork, useNetworkState} from './network';
export type {
  AstryxNetworkApi,
  CookieNamesResult,
  DomainInfoResult,
  NetworkFeature,
  NetworkReason,
  NetworkState,
  NetworkStateHook,
  NetworkStateResult,
  NetworkType,
} from './network';
export {UNTRUSTED_FETCH_DEFAULTS, UntrustedFetchRules} from './fetchUntrusted';
export {
  contentIdentityHosts,
  isContentIdentityHost,
  isExactHost,
  looksLikeGeneralHost,
  NO_IDENTITY_HEADER,
  setContentIdentityHosts,
  untrustedImageSource,
  untrustedRequestHeaders,
} from './untrusted';
export type {
  UntrustedFetchOptions,
  UntrustedFetchReason,
  UntrustedFetchResponse,
  UntrustedFetchResult,
} from './fetchUntrusted';
export {AstryxCookies} from './cookies';
export type {
  AstryxCookiesApi,
  ClearCookiesResult,
  Cookie,
  CookieInit,
  CookieSameSite,
  CookiesReason,
  GetCookiesResult,
  RemoveCookieResult,
  SetCookieResult,
} from './cookies';
export {createWebSocket} from './websocket';
export type {CreateWebSocketOptions} from './websocket';
export type {OriginMode} from './origin';
export {installRedirectModes} from './fetch';
export {
  AstryxCrypto,
  installCryptoPolyfills,
  MAX_RANDOM_BYTES,
} from '../crypto/crypto';
export type {AstryxCryptoApi, CryptoPolyfillResult} from '../crypto/crypto';
export {AstryxClientIdentity} from '../identity/identity';
export type {
  AltName,
  AstryxClientIdentityApi,
  ClientIdentityInfo,
  CreateCsrOptions,
  CreateCsrResult,
  CreateKeyResult,
  IdentityDoneResult,
  IdentityFeature,
  IdentityInfoResult,
  IdentityListResult,
  IdentityReason,
  SignResult,
  SubjectField,
} from '../identity/identity';
