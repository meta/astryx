// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for the web view's bundled folders (ios/web/AstryxWebBundles.mm; android/…/web/AstryxWebBundles.kt;
 * docs/architecture/web-bundled-origin.md): the registry of bundled web
 * folders a web view shows from a private origin (`astryx-bundle://<name>/…`, AstryxWebView revision 8: `bundleName`,
 * `bundlePath`), and the byte route under `/_app/` the page reads the app's own data over. `register` resolves a folder
 * of the app bundle once, under the calling runtime's namespace, and answers the origin; a web view applies a bundle
 * only when its own runtime registered it. A page's `GET /_app/<path>` becomes an `onRequest` event with a random
 * request id; the app answers with `respond` (a UTF-8 text, one base64 body, an AstryxFiles cache file streamed from
 * disk with the request's range cut natively, or a stream fed by `write` and closed by `end`); the handler serves it
 * with `X-Content-Type-Options: nosniff` and `Cache-Control: no-store`, 504 after 30 seconds without an answer, and
 * never speaks to a task WebKit stopped. The wrapper is `AstryxWebBundles` in src/web/webBundles.ts.
 *
 * Owner: @astryxdesign/react-native. Platforms: iOS, Android (Android serves the folder from
 * `https://<name>.astryx-bundle.invalid/` through its web view's request interception — JavaScript sees the same
 * `astryx-bundle://<name>/…` URLs — and claims `bundledOrigin` from this version, the one JavaScript reads for it there;
 * its byte route holds the request's WebView I/O thread for the app's answer). Since: 2026-11-10.
 * Stability: exploration.
 *
 * What it carries: `register`, `remove`, `respond`, `write`, `end`, `onRequest`; (Android) `register` and `remove`
 * over the app's assets (`resource` = an `assets/<resource>/` folder), the folder served from the private origin and
 * the byte route answered on the request's I/O thread (no method or result changes); (iOS) warm pages
 * (docs/architecture/web-bundled-origin.md "Warm pages"; the reference is a native app's viewer pool):
 * `prewarm` keeps `count` loaded pages of a registered bundle at `path` (default `/index.html`), parked out of sight
 * in the app's key window (alpha 0.01, no interaction, hidden from accessibility) with a bundle view's own hardening,
 * scheme handler, network block and non-persistent store; a web view with `warm` (AstryxWebView revision 12) adopts
 * one on mount; the pool warms a replacement after each take, drops every page on a memory warning or when the app
 * goes to the background (warming again on the next return to the foreground), and never takes a page back;
 * `releaseWarm` drops a pool by the id `prewarm` answered; the app's runtime only (`not-allowed` elsewhere); a
 * runtime's pools go when it does (module invalidate). No cap of the platform's own on `count`. Android reports 2 and
 * has neither method (JavaScript checks the version; feature `warmBundle` stays false there). Every method is optional
 * (R3), takes one request object (R4) and resolves `{status: 'ok' | 'error', reason, message}` (R5, R11):
 * `invalid-config` (a name that is not a DNS label, a body the handler cannot serve), `not-found` (no such folder in
 * the app bundle; a `file` body names no cache file), `no-request` (an unknown, answered or stopped request id).
 *
 * Version history: 1 — initial.
 */
import {TurboModuleRegistry} from 'react-native';
import type {CodegenTypes, TurboModule} from 'react-native';

export type WebBundleRegisterRequest = {
  /** A DNS label: the host of the bundle's origin. */
  name: string;
  /** A folder of the app bundle (iOS: a folder reference; Android: `assets/<resource>/`). */
  resource: string;
};

export type WebBundleRegisterResult = {
  /** `ok` or `error` (`invalid-config`, `not-found`). */
  status: string;
  /** `astryx-bundle://<name>`. */
  origin: string;
  /** Whether a bundle of that name was registered by this runtime before (replaced for views mounted from now on). */
  isReplaced: boolean;
  reason: string;
  message: string;
};

export type WebBundleNameRequest = {
  name: string;
};

export type WebBundleResult = {
  /** `ok` or `error` (`invalid-config`, `not-found`, `no-request`). */
  status: string;
  reason: string;
  message: string;
};

/** A page's request on the byte route: `GET astryx-bundle://<name>/_app<path>?<query>`. */
export type WebBundleRequestEvent = {
  requestId: string;
  name: string;
  /** Percent-decoded, starting with `/`; no `..`, `.`, hidden or empty segments (refused before the event). */
  path: string;
  /** The raw query string (`''` for none). */
  query: string;
  /** One `Range: bytes=…` header (`rangeEnd` -1: to the end). */
  hasRange: boolean;
  rangeStart: CodegenTypes.Double;
  rangeEnd: CodegenTypes.Double;
};

export type WebBundleRespondRequest = {
  requestId: string;
  /** Default 200; 206 with `contentRange`, or a `file` body on a ranged request. */
  status?: CodegenTypes.Double;
  contentType: string;
  /** Exactly one of `text`, `base64`, `file` or `isStream` (then `write` chunks and `end`). */
  text?: string;
  base64?: string;
  /** An AstryxFiles cache name of this runtime (no path separators), streamed with the request's range cut natively. */
  file?: string;
  isStream?: boolean;
  /** A 206 the app cut itself: `body` carries bytes `start`–`end` of `total`. */
  contentRangeStart?: CodegenTypes.Double;
  contentRangeEnd?: CodegenTypes.Double;
  contentRangeTotal?: CodegenTypes.Double;
  /** A short token served as `X-Astryx-Error` on an error status. */
  errorCode?: string;
};

export type WebBundleWriteRequest = {
  requestId: string;
  base64: string;
};

export type WebBundleRequestIdRequest = {
  requestId: string;
};

/** Version 3 (iOS): keep `count` loaded pages of the registered bundle `name` at `path`. */
export type WebBundlePrewarmRequest = {
  name: string;
  /** The page's path and query under the origin (`/index.html`), checked as `bundlePath` is. */
  path: string;
  /** 1 or more (no cap of the platform's own). */
  count: CodegenTypes.Double;
};

export type WebBundlePrewarmResult = {
  /** `ok` or `error` (`invalid-config`, `not-found`; `not-allowed` in any runtime but the app's: a Preview project keeps no warm pages). */
  status: string;
  /** The pool's id, for `releaseWarm` (a later `prewarm` of the same bundle and path answers a new one). */
  poolId: string;
  reason: string;
  message: string;
};

export type WebBundleReleaseWarmRequest = {
  poolId: string;
};

export interface Spec extends TurboModule {
  /** Spec evolution rules (README): this module's behaviour revision (see the history above). */
  getConstants(): {version: number};
  register?(
    request: WebBundleRegisterRequest,
  ): Promise<WebBundleRegisterResult>;
  remove?(request: WebBundleNameRequest): Promise<WebBundleResult>;
  respond?(request: WebBundleRespondRequest): Promise<WebBundleResult>;
  write?(request: WebBundleWriteRequest): Promise<WebBundleResult>;
  end?(request: WebBundleRequestIdRequest): Promise<WebBundleResult>;
  /** Version 3 (iOS): starts (or re-sizes) a bundle page's warm pool. */
  prewarm?(request: WebBundlePrewarmRequest): Promise<WebBundlePrewarmResult>;
  /** Version 3 (iOS): drops the pool `poolId` and its pages (`ok` whether or not it was there). */
  releaseWarm?(request: WebBundleReleaseWarmRequest): Promise<WebBundleResult>;
  /** A page's request on the byte route (every bundle of the calling runtime); undefined on a binary without the module (the wrapper checks). */
  readonly onRequest: CodegenTypes.EventEmitter<WebBundleRequestEvent>;
}

/** This module's behaviour revision, `getConstants().version`: the latest entry of the version history above (contracts.json reads it). */
export const REVISION = 1;

export default TurboModuleRegistry.get<Spec>('AstryxWebBundles');
