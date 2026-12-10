// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The pdf package's native handles: registered with core's handle registry under `pdf` (so core's `/testing`
 * `mockPlatform` reaches them) and read back with any testing override laid over them. The PDF view reads its codegen
 * component directly (PdfView.tsx); the module goes through here.
 */
import {capabilityHandles, registerCapabilityHandles} from '../host';
import {native} from './native';
import type {Spec as PdfModuleSpec} from '../specs/pdf/NativeAstryxPdfModule';

export interface PdfHandles {
  /** The PDF module (iOS PDFKit, Android PdfRenderer): a page as a picture file (`AstryxPdfModule`). */
  readonly pdfModule?: PdfModuleSpec | null;
  /**
   * `/testing` only (never a device's): a scripted document's page text, which `PdfView`'s find searches in JavaScript
   * in place of the native view (`scriptPdfDocument(uri, {pageText})`); null when that document is not scripted.
   */
  readonly pdfDocumentText?: ((uri: string) => readonly string[] | null) | null;
}

registerCapabilityHandles('pdf', native as Readonly<Record<string, unknown>>);

/** This package's handles, with core's testing override laid over them. */
export function pdfHandles(): PdfHandles {
  return capabilityHandles<PdfHandles>('pdf');
}
