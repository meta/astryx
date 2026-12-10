// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `AstryxPdfModule`: a PDF page as a picture file (src/specs/pdf/NativeAstryxPdfModule.ts). `renderPage(source,
 * {pageIndex, maxPixels, signal})` draws one page of a local PDF as a PNG in the runtime's AstryxFiles cache, its longest
 * side `maxPixels` pixels, and resolves `{ok: true, file, name, width, height, pageCount}`; the same document, page and
 * size land on the same file. A grid thumbnail composes it with AstryxFiles' cancellable download:
 *
 *   const local = await AstryxFiles.download(url, {signal});
 *   if (local.ok && AstryxPdfModule.canRenderPage()) {
 *     const page = await AstryxPdfModule.renderPage({uri: local.uri}, {maxPixels: 640, signal});
 *     if (page.ok) show(page.file);
 *   }
 *
 * Aborting `signal` stops the render (`cancelled`; no picture is left). Every call resolves an `AstryxResult`, never
 * rejects: `no-module` / `not-linked` without the pdf capability's native code, `unsupported` on a binary before the
 * module's first version, and the reasons of `PdfRenderPageReason`.
 */
import {fail, type AstryxFailure} from '../index';
import {
  callNative,
  failed,
  failureFrom,
  moduleVersion,
  num,
  str,
} from '../host';
import {linkFailure} from '../capabilityLink';
import {pdfHandles} from './handles';
import type {Spec as PdfModuleSpec} from '../specs/pdf/NativeAstryxPdfModule';
import type {
  AstryxPdfModuleApi,
  PdfRenderPageFailure,
  PdfRenderPageReason,
  PdfRenderPageResult,
} from './types';

export type {
  AstryxPdfModuleApi,
  PdfAbortSignal,
  PdfPagePicture,
  PdfRenderPageFailure,
  PdfRenderPageOptions,
  PdfRenderPageReason,
  PdfRenderPageResult,
} from './types';

const REASONS: ReadonlySet<string> = new Set<PdfRenderPageReason | 'error'>([
  'not-a-pdf',
  'locked',
  'missing-file',
  'page-out-of-range',
  'invalid-option',
  'no-space',
  'io',
  'unavailable',
  'error',
]);

let override: PdfModuleSpec | null | undefined;
const module = (): PdfModuleSpec | null =>
  override !== undefined ? override : (pdfHandles().pdfModule ?? null);

/** @internal Test seam (`/testing`): replace the module (`undefined` restores it, `null` simulates its absence). */
export function setPdfModuleForTesting(
  next: PdfModuleSpec | null | undefined,
): void {
  override = next;
}

let nextRequest = 0;
/** A render id unique in this runtime (the native side keys `cancel` by it). */
function requestId(): string {
  nextRequest += 1;
  return `pdf-${Date.now().toString(36)}-${nextRequest}`;
}

const invalid = (message: string): PdfRenderPageFailure =>
  fail<PdfRenderPageReason>('invalid-option', message);

export const AstryxPdfModule: AstryxPdfModuleApi = {
  isAvailable: () => module() !== null,
  version: () => moduleVersion(module()),
  canRenderPage() {
    const current = module();
    return (
      current !== null &&
      (moduleVersion(current) ?? 0) >= 1 &&
      typeof current.renderPage === 'function'
    );
  },
  async renderPage(source, options) {
    // `{uri}` or the bare string, as PdfView takes it.
    const uri: unknown =
      typeof source === 'string'
        ? source
        : typeof source === 'object' && source !== null
          ? source.uri
          : undefined;
    if (typeof uri !== 'string' || uri === '')
      return invalid('A file:// URI (Android also content://)');
    const pageIndex = options?.pageIndex ?? 0;
    if (
      typeof pageIndex !== 'number' ||
      !Number.isInteger(pageIndex) ||
      pageIndex < 0
    )
      return invalid(`pageIndex: ${String(pageIndex)}`);
    const maxPixels = options?.maxPixels;
    if (
      typeof maxPixels !== 'number' ||
      !Number.isFinite(maxPixels) ||
      maxPixels < 1
    )
      return invalid(`maxPixels: ${String(maxPixels)}`);
    const signal = options.signal;
    if (signal?.aborted) return {ok: false, reason: 'cancelled'};
    const id = requestId();
    const abort = () => {
      callNative(module(), 'cancel', {requestId: id}).catch(() => undefined);
    };
    signal?.addEventListener('abort', abort);
    let raw: Awaited<ReturnType<typeof callNative>>;
    try {
      raw = await callNative(module(), 'renderPage', {
        requestId: id,
        uri,
        pageIndex,
        maxPixels: Math.floor(maxPixels),
      });
    } finally {
      signal?.removeEventListener('abort', abort);
    }
    if (failed(raw)) return linkFailure('pdf', raw as AstryxFailure<never>);
    const status = str(raw?.status);
    if (status === 'cancelled' || str(raw?.reason) === 'cancelled')
      return {ok: false, reason: 'cancelled'};
    if (status !== 'ok') {
      const failure: PdfRenderPageFailure = failureFrom<PdfRenderPageReason>(
        raw,
        REASONS,
      );
      return failure.reason === 'page-out-of-range'
        ? {...failure, pageCount: num(raw?.pageCount)}
        : failure;
    }
    const result: PdfRenderPageResult = {
      ok: true,
      file: str(raw?.uri),
      name: str(raw?.name),
      width: num(raw?.width),
      height: num(raw?.height),
      pageCount: num(raw?.pageCount),
    };
    return result;
  },
};
