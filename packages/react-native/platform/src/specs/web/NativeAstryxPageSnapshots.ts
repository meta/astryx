// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for the inert page snapshot (ios/web/AstryxPageSnapshots.mm; android/…/web/AstryxPageSnapshotsModule.kt;
 * docs/architecture/inert-page-snapshot.md): a picture of an HTML document drawn by an offscreen web view that can do
 * nothing but lay the document out — a grid card's thumbnail of a page or an SVG (composed by the caller as an
 * `<img src="data:image/svg+xml;base64,…">` page). The wrapper is `AstryxPageSnapshots` in src/web/pageSnapshots.ts.
 *
 * The contract is fixed in native code and nothing in it is an option:
 * - JavaScript off (iOS `allowsContentJavaScript = NO`; Android `javaScriptEnabled = false`).
 * - One document and nothing else: the html is served once from a private origin with the response header
 *   `Content-Security-Policy: sandbox; default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none';
 *   form-action 'none'` (iOS a WKURLSchemeHandler for `astryx-snapshot://page/`; Android `shouldInterceptRequest` for
 *   `https://snapshot.astryx.invalid/`, with `blockNetworkLoads`); every other request is refused by that handler (Android
 *   an empty 403, never null), and on iOS also by a content rule list that blocks every URL but `data:image/…` images.
 *   Only the initial main-frame load runs: every later navigation (a meta refresh, a link, any subframe) is cancelled.
 * - A store of its own that keeps nothing (iOS `WKWebsiteDataStore.nonPersistentDataStore`; Android a throwaway WebView
 *   profile deleted when the queue drains, and at module start); Safe Browsing and fraud warnings off (their lookups would
 *   bypass the handler); no bridge, user script, JavaScript interface, cookie, user agent override or base URL; every
 *   authentication challenge (client certificate, HTTP auth, a server trust beyond the default) cancelled, so the
 *   client identity is never reached.
 * - One at a time: a native FIFO queue; `cancel` stops a queued or running job by the caller's `requestId`.
 * - The picture is taken when the load finishes or at `timeoutMs`, whichever comes first, as the page stands then; it is
 *   written as a PNG into the calling runtime's AstryxFiles cache under `page-snapshot-<sha256 of the inputs>.png`
 *   through a hidden temporary file committed only if no AstryxFiles clear of the namespace ran meanwhile
 *   (ios/files/AstryxFilesCache.h; a clear during the job answers `cancelled`).
 * - The app's runtime only: a Preview project's runtime answers `not-allowed`.
 * `isSupported` (constant) is the binary's word that this device keeps the contract (Android: WebView MULTI_PROFILE and
 * request interception; false: the module answers `unavailable` and the wrapper's `isAvailable()` is false). No fallback.
 *
 * Owner: @astryxdesign/react-native. Platforms: iOS, Android. Since: 2026-11-12.
 * Stability: exploration.
 *
 * What it carries: `capture`, `cancel`, the `isSupported` constant. Every method is optional (R3), takes one request
 * object (R4) and resolves `{status: 'ok' | 'cancelled' | 'error', reason, message}` (R5, R11); the reasons: `timeout`
 * (the picture could not be taken within a further `timeoutMs` after the load window), `unsupported-content` (the
 * engine refused the document: its load failed or the web content process ended while drawing it), `unavailable` (no
 * WebView here, the contract cannot be kept on this device, or the module was torn down), `invalid-option` (a size
 * above the platform's bitmap limit, or a value the wrapper should have refused), `not-allowed` (a Preview project's
 * runtime), `no-request` (`cancel` names no queued or running job).
 *
 * Version history: 1 — initial.
 */
import {TurboModuleRegistry} from 'react-native';
import type {CodegenTypes, TurboModule} from 'react-native';

export type PageSnapshotCaptureRequest = {
  /** The caller's id for this job (unique among its runs), named by `cancel`. */
  requestId: string;
  /** The whole document, served once as the page (UTF-8). */
  html: string;
  /** The layout size in CSS pixels (points on iOS, dp on Android): the page's viewport. */
  width: CodegenTypes.Double;
  height: CodegenTypes.Double;
  /** How long the load gets before the picture is taken as the page stands (ms, > 0). */
  timeoutMs: CodegenTypes.Double;
  /** The canvas colour under the page, `#rrggbb` (the page's own background draws over it). */
  background: string;
  /** The picture's longest side in pixels; 0: the layout size × the screen's scale. */
  maxPixels: CodegenTypes.Double;
};

export type PageSnapshotCaptureResult = {
  /** `ok`, `cancelled` (cancel, or an AstryxFiles clear during the job) or `error`. */
  status: string;
  /** `ok`: the PNG's `file://` URI in the runtime's AstryxFiles cache. */
  file: string;
  /** `ok`: its AstryxFiles cache name (`AstryxFiles.remove(name)`). */
  name: string;
  /** `ok`: the PNG's size in pixels. */
  width: CodegenTypes.Double;
  height: CodegenTypes.Double;
  /** `ok`: every pixel is the background colour (nothing drew, e.g. a page its script would draw). */
  isBlank: boolean;
  reason: string;
  message: string;
};

export type PageSnapshotCancelRequest = {
  requestId: string;
};

export type PageSnapshotCancelResult = {
  /** `ok` (the job resolves `cancelled`) or `error` (`no-request`: none with that id). */
  status: string;
  reason: string;
  message: string;
};

export interface Spec extends TurboModule {
  /** Spec evolution rules (README): this module's behaviour revision (see the history above), and the binary's word on this device. */
  getConstants(): {version: number; isSupported?: boolean};
  capture?(
    request: PageSnapshotCaptureRequest,
  ): Promise<PageSnapshotCaptureResult>;
  cancel?(
    request: PageSnapshotCancelRequest,
  ): Promise<PageSnapshotCancelResult>;
}

/** This module's behaviour revision, `getConstants().version`: the latest entry of the version history above (contracts.json reads it). */
export const REVISION = 1;

export default TurboModuleRegistry.get<Spec>('AstryxPageSnapshots');
