// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for the native PDF view (ios/pdf/AstryxPdfView.mm: PDFKit's PDFView; android/…/pdf/AstryxPdfView.kt:
 * pages drawn by PdfRenderer in a scrolling, zooming view). The JavaScript component is `PdfView` in
 * src/pdf/PdfView.tsx.
 *
 * Owner: @astryxdesign/react-native. Platforms: iOS, Android. Since: 2026-11-07.
 * Stability: exploration.
 *
 * Version history: 1 — initial.
 */
import type * as React from 'react';
import {codegenNativeCommands, codegenNativeComponent} from 'react-native';
import type {CodegenTypes, HostComponent, ViewProps} from 'react-native';

export type PdfLoadEvent = Readonly<{pageCount: CodegenTypes.Int32}>;
export type PdfPageEvent = Readonly<{
  page: CodegenTypes.Int32;
  pageCount: CodegenTypes.Int32;
}>;
export type PdfScaleEvent = Readonly<{scale: CodegenTypes.Double}>;
export type PdfErrorEvent = Readonly<{reason: string; message: string}>;
/**
 * A find command's answer (its `requestId`; 0 when the state changed on its own: `clearFind`, a new document).
 * `status` `ok` or `error` (`reason`: `invalid-option`, `not-loaded`, `superseded`, `unsupported`); the state: `query`,
 * `count` (every match, no limit), `index` and `pageIndex` of the current match (-1 when none).
 */
export type PdfFindResultEvent = Readonly<{
  requestId: CodegenTypes.Int32;
  status: string;
  reason: string;
  message: string;
  query: string;
  count: CodegenTypes.Int32;
  index: CodegenTypes.Int32;
  pageIndex: CodegenTypes.Int32;
}>;

export interface NativeProps extends ViewProps {
  /** A local document: a `file://` URL (Android also a `content://` URI). */
  source?: string;
  /** The page shown first (0-based), applied when the document loads. */
  initialPage?: CodegenTypes.WithDefault<CodegenTypes.Int32, 0>;
  /** `width`: a page fills the view's width; `page`: a whole page fits in the view. Reapplied on a size change. */
  fit?: CodegenTypes.WithDefault<'width' | 'page', 'width'>;
  /** `continuous`: pages in one vertical scroll; `single`: one page at a time, swiped horizontally. */
  displayMode?: CodegenTypes.WithDefault<'continuous' | 'single', 'continuous'>;
  /** Largest zoom, as a multiple of the fitted scale. */
  maxZoom?: CodegenTypes.WithDefault<CodegenTypes.Double, 4>;
  /** Space between pages (dp). */
  pageGap?: CodegenTypes.WithDefault<CodegenTypes.Double, 8>;
  /** `light` or `dark`: the view's own background behind the pages (the Astryx mode). */
  colorScheme?: CodegenTypes.WithDefault<'light' | 'dark', 'light'>;
  onPdfLoad?: CodegenTypes.DirectEventHandler<PdfLoadEvent>;
  onPdfPageChange?: CodegenTypes.DirectEventHandler<PdfPageEvent>;
  onPdfScaleChange?: CodegenTypes.DirectEventHandler<PdfScaleEvent>;
  onPdfError?: CodegenTypes.DirectEventHandler<PdfErrorEvent>;
  /** iOS 16+: the system find bar over the document (UIFindInteraction; ⌘F with a keyboard). Revision 2. */
  isFindInteractionEnabled?: CodegenTypes.WithDefault<boolean, true>;
  /** A find command's answer, or the state changing on its own (requestId 0). Revision 2. */
  onPdfFindResult?: CodegenTypes.DirectEventHandler<PdfFindResultEvent>;
}

type NativePdfViewType = HostComponent<NativeProps>;

interface NativeCommands {
  goToPage: (
    viewRef: React.ElementRef<NativePdfViewType>,
    page: CodegenTypes.Int32,
    animated: boolean,
  ) => void;
  /** Back to the fitted scale (`fit`). */
  resetZoom: (
    viewRef: React.ElementRef<NativePdfViewType>,
    animated: boolean,
  ) => void;
  /** Revision 2: every match of `query`; answered by onPdfFindResult with `requestId`. */
  find: (
    viewRef: React.ElementRef<NativePdfViewType>,
    requestId: CodegenTypes.Int32,
    query: string,
    caseSensitive: boolean,
  ) => void;
  /** Revision 2: the next (`forward`) or previous match, wrapping. */
  findStep: (
    viewRef: React.ElementRef<NativePdfViewType>,
    requestId: CodegenTypes.Int32,
    forward: boolean,
  ) => void;
  /** Revision 2: no highlights, no selection. */
  clearFind: (
    viewRef: React.ElementRef<NativePdfViewType>,
    requestId: CodegenTypes.Int32,
  ) => void;
  /** Revision 2: iOS 16+ opens the system find bar. */
  presentFindNavigator: (
    viewRef: React.ElementRef<NativePdfViewType>,
    requestId: CodegenTypes.Int32,
  ) => void;
}

export const Commands: NativeCommands = codegenNativeCommands<NativeCommands>({
  supportedCommands: [
    'goToPage',
    'resetZoom',
    'find',
    'findStep',
    'clearFind',
    'presentFindNavigator',
  ],
});

/** This view's behaviour revision: the latest entry of the version history above (contracts.json reads it; the native revision tables agree). */
export const REVISION = 1;

export default codegenNativeComponent<NativeProps>(
  'AstryxPdfView',
) as HostComponent<NativeProps>;
