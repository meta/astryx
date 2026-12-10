// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for the PDF module (the pdf capability's TurboModule): ios/pdf/AstryxPdfModule.mm (PDFKit) and
 * android/…/pdf/AstryxPdfModule.kt (PdfRenderer on the PDF views' shared render pool). The wrapper is `AstryxPdfModule` in
 * src/pdf/pdfModule.ts.
 *
 * `renderPage` draws one page of a local PDF (`file://`; Android also `content://`) as a PNG in the calling runtime's
 * AstryxFiles cache (`<caches>/AstryxFiles/<namespace>/`, so the cache's `clear` — sign-out — removes it). The page's
 * crop box is scaled so its longest side is `maxPixels` pixels (aspect kept, the page's rotation applied, white behind
 * transparent content): `maxPixels` bounds the picture's decode and memory, never what the document may hold. The file
 * is named `pdf-page-<sha256 hex>.png` after the document's resolved path, size and modification time, the page and
 * `maxPixels`: the same request lands on the same file (written to a hidden temporary file, then renamed into place).
 * A Preview project renders only files it may read (its cache, tmp and package) into its own cache; a project under the
 * app's `block` override gets `not-allowed`. Renders run one at a time per runtime, off the main thread.
 *
 * `cancel({requestId})` stops the render the caller named: queued, it never starts; in flight, its picture is discarded
 * (the temporary file deleted, nothing renamed into place). The render's promise resolves `cancelled` at once. A render
 * whose namespace's cache was cleared while it ran resolves `cancelled` too and leaves nothing.
 *
 * Owner: @astryxdesign/react-native. Platforms: iOS, Android. Since: 2026-11-12.
 * Stability: exploration.
 *
 * What it carries: The first release: `renderPage`, `cancel`. Every method is optional (R3), takes one request object
 * (R4) and resolves `{status: 'ok' | 'cancelled' | 'error', reason, message}` (R5, R11). `renderPage`'s reasons:
 * `not-a-pdf` (the file is not a PDF it can read), `locked` (a password protects it), `missing-file`,
 * `page-out-of-range` (`pageIndex` ≥ the page count; `pageCount` says how many), `invalid-option` (a `pageIndex` below
 * 0, a `maxPixels` below 1, an empty or unsupported URI), `no-space`, `io` (the picture could not be written),
 * `unavailable` (the module was torn down during a reload), and the common `not-allowed`; `cancel` answers `not-found`
 * for an id with nothing running.
 *
 * Version history: 1 — initial.
 */
import {TurboModuleRegistry} from 'react-native';
import type {TurboModule} from 'react-native';

export type PdfRenderPageRequest = {
  /** The caller's id for this render (unique in the runtime): `cancel` names it. */
  requestId: string;
  /** A local document: `file://` (Android also `content://`). */
  uri: string;
  /** The page, 0-based. */
  pageIndex: number;
  /** The picture's longest side, in pixels (≥ 1). */
  maxPixels: number;
};

export type PdfRenderPageResult = {
  /** `ok`, `cancelled` or `error`. */
  status: string;
  reason: string;
  message: string;
  /** The picture's `file://` URI in the runtime's AstryxFiles cache ('' unless `ok`). */
  uri: string;
  /** Its AstryxFiles cache name (`pdf-page-<sha256 hex>.png`; '' unless `ok`). */
  name: string;
  /** The picture's size in pixels (0 unless `ok`). */
  width: number;
  height: number;
  /** The document's page count (also with `page-out-of-range`; 0 when the document did not open). */
  pageCount: number;
};

export type PdfCancelRequest = {
  requestId: string;
};

export type PdfCancelResult = {
  /** `ok` (the render was stopped) or `error` (`not-found`: nothing of that id is queued or running). */
  status: string;
  reason: string;
  message: string;
};

export interface Spec extends TurboModule {
  /** Spec evolution rules (README): this module's behaviour revision (see the history above). */
  getConstants(): {version: number};
  renderPage?(request: PdfRenderPageRequest): Promise<PdfRenderPageResult>;
  cancel?(request: PdfCancelRequest): Promise<PdfCancelResult>;
}

/** This module's behaviour revision, `getConstants().version`: the latest entry of the version history above (contracts.json reads it). */
export const REVISION = 1;

export default TurboModuleRegistry.get<Spec>('AstryxPdfModule');
