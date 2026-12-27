// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `@astryxdesign/react-native/pdf`: the PDF view (PDFKit on iOS, PdfRenderer on Android) and `AstryxPdfModule`, a page
 * as a picture file. Its native code is opted in per app; its types live in core (`@astryxdesign/react-native`), and the
 * library reaches it through `AstryxPlatform.capability('pdf')`.
 */
export {isPdfViewAvailable, PdfView} from './PdfView';
export {AstryxPdfModule} from './pdfModule';
export type {PdfCapabilityModule} from '../index';
export type {
  AstryxPdfModuleApi,
  PdfAbortSignal,
  PdfDocumentReason,
  PdfFindNavigatorResult,
  PdfFindOptions,
  PdfFindReason,
  PdfFindResult,
  PdfFindState,
  PdfPageChangeEvent,
  PdfPagePicture,
  PdfRenderPageFailure,
  PdfRenderPageOptions,
  PdfRenderPageReason,
  PdfRenderPageResult,
  PdfSource,
  PdfViewHandle,
  PdfViewProps,
  PdfViewReason,
} from '../index';

// The whole entry, checked against core's `PdfCapabilityModule` (what `AstryxPlatform.capability('pdf')` answers).
import {isPdfViewAvailable, PdfView} from './PdfView';
import {AstryxPdfModule} from './pdfModule';
import type {PdfCapabilityModule} from '../index';

export default {
  PdfView,
  isPdfViewAvailable,
  AstryxPdfModule,
} satisfies PdfCapabilityModule;
