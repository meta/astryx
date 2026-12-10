// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The PDF view's types (the view itself is `@astryxdesign/react-native/pdf`'s `PdfView`): core holds
 * every capability's types.
 */
import type {StyleProp, ViewStyle} from 'react-native';
import type {AbsentViewProps} from '../absentView';
import type {ColorScheme} from '../appearance';
import type {AstryxCapability} from '../capability';
import type {AstryxFailure, AstryxResult, AstryxViewReason} from '../result';

/** The PDF view's registered native name (the PDF package's Fabric component). */
export const PDF_VIEW_COMPONENT_NAME = 'AstryxPdfView';

/** The document reasons: the file is not there, cannot be read, or needs a password (no entry is built). */
export type PdfDocumentReason = 'missing-file' | 'unreadable' | 'locked';
/**
 * The reasons `onError` reports besides the common ones (src/result.ts): the document's, and the absent view's
 * (`no-native-view`; `not-linked` is common). A common reason from the native side — `not-allowed` for a document a
 * Preview project may not read — arrives as itself.
 */
export type PdfViewReason = PdfDocumentReason | AstryxViewReason;
/** @deprecated Use `PdfViewReason`. Removed in 0.2.0. */
export type PdfViewErrorReason = PdfViewReason | 'error';

/**
 * A local document: `file://` (Android also `content://`), as `{uri}` (React Native core's shape) or the bare string.
 * Both forms stay: the string is the shorthand, `{uri}` matches `Image` and `NativeWebView`.
 */
export type PdfSource = string | {readonly uri: string};

/** `onPageChange`'s event: the page now shown, 0-based, and the count. */
export interface PdfPageChangeEvent {
  readonly pageIndex: number;
  readonly pageCount: number;
  /** @deprecated The same 0-based page as `pageIndex` (the old name read as 1-based). Removed in 0.2.0. */
  readonly page: number;
}

export interface PdfViewProps extends AbsentViewProps<PdfDocumentReason> {
  /** A local document: `file://` (Android also `content://`); `{uri}` or the bare string. */
  source: PdfSource;
  /** The page shown first, 0-based. Default 0. */
  initialPageIndex?: number;
  /** @deprecated Use `initialPageIndex` (the same 0-based page). Removed in 0.2.0. */
  initialPage?: number;
  /** `width` (default): a page fills the width; `page`: a whole page fits. */
  fit?: 'width' | 'page';
  /** `continuous` (default) or `single`. */
  displayMode?: 'continuous' | 'single';
  /** Largest zoom as a multiple of the fitted scale; default 4. */
  maxZoom?: number;
  /** Space between pages (dp); default 8. */
  pageGap?: number;
  /**
   * The view's background behind the pages: `light`, `dark`, or `system` (default) — the appearance provider's scheme
   * where one is set, else the OS's (the native view takes light or dark; `system` is resolved here).
   */
  colorScheme?: ColorScheme;
  onLoad?: (event: {pageCount: number}) => void;
  /** The page shown changed: `{pageIndex, pageCount}` (0-based; `page` is the deprecated twin of `pageIndex`). */
  onPageChange?: (event: PdfPageChangeEvent) => void;
  onScaleChange?: (event: {scale: number}) => void;
  /**
   * iOS 16+: the system find bar over the document (UIFindInteraction on PDFView: every match highlighted, next and
   * previous, ⌘F and ⌘G with a keyboard; `presentFindNavigator()` opens it). Default true. Android has no system find
   * bar: ignored there.
   */
  isFindInteractionEnabled?: boolean;
  /**
   * The programmatic find's state changed: after `find`, `findNext`, `findPrevious`, `clearFind`, or a new document
   * (which clears it). The system find bar's own searches are not reported.
   */
  onFindResult?: (state: PdfFindState) => void;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  accessibilityLabel?: string;
}

/** `find`'s options. */
export interface PdfFindOptions {
  /** Match letter case exactly. Default false (case-insensitive). Android's text search has no case-sensitive mode: `unsupported` there. */
  readonly caseSensitive?: boolean;
}

/**
 * The programmatic find's state: every match of `query` in the document, in reading order (no limit on how many), and
 * the current one — highlighted and scrolled to. `index` (0-based) and `pageIndex` are -1 when there is no match or no
 * find (`clearFind()`: `query` is '' and `count` 0).
 */
export interface PdfFindState {
  readonly query: string;
  readonly count: number;
  readonly index: number;
  readonly pageIndex: number;
}

/**
 * Why a find call did not run, besides the common reasons (`unsupported`: this platform, OS version or binary has no
 * text search — Android below API 35, a case-sensitive find on Android, a binary whose PDF view predates revision 2;
 * the message says which): `invalid-option` (an empty query), `not-loaded` (no document is shown), `superseded` (a newer
 * `find` or `clearFind` replaced it), `unmounted` (the view went before the native side answered), or the absent view's
 * `no-native-view`.
 */
export type PdfFindReason =
  | 'invalid-option'
  | 'not-loaded'
  | 'superseded'
  | 'unmounted'
  | AstryxViewReason;

/** A find call's answer: the state after it, or why it did not run. */
export type PdfFindResult = AstryxResult<PdfFindState, PdfFindReason>;

/** `presentFindNavigator()`'s answer: the system find bar is open, or why not (`unsupported` on Android and below iOS 16). */
export type PdfFindNavigatorResult = AstryxResult<
  Record<never, never>,
  PdfFindReason
>;

export interface PdfViewHandle {
  /** Scrolls to the 0-based `pageIndex` (a jump when `isAnimated` is false; default true). */
  goToPage(options: {
    readonly pageIndex: number;
    readonly isAnimated?: boolean;
  }): void;
  /** @deprecated Pass one options object: `goToPage({pageIndex, isAnimated})`. Removed in 0.2.0. */
  goToPage(pageIndex: number, isAnimated?: boolean): void;
  /** Zooms back to the fitted scale (a jump when `isAnimated` is false; default true). */
  resetZoom(options?: {readonly isAnimated?: boolean}): void;
  /** @deprecated Pass one options object: `resetZoom({isAnimated})`. Removed in 0.2.0. */
  resetZoom(isAnimated: boolean): void;
  /**
   * Finds every match of `query` in the document's text (iOS: PDFKit; Android: the page text of API 35+), highlights
   * them all and moves to the first one on or after the page shown — the current match is selected. Resolves the state
   * (`count`, `index`, `pageIndex`) or a failure (`PdfFindReason`); never rejects. A later `find` or `clearFind`
   * supersedes one still searching.
   */
  find(query: string, options?: PdfFindOptions): Promise<PdfFindResult>;
  /** Moves to the next match (after the last, the first) and selects it; with no find, the empty state. */
  findNext(): Promise<PdfFindResult>;
  /** Moves to the previous match (before the first, the last) and selects it; with no find, the empty state. */
  findPrevious(): Promise<PdfFindResult>;
  /** Ends the find: no highlights, no selection; `onFindResult` reports the empty state. */
  clearFind(): void;
  /**
   * iOS 16+: opens the system find bar (as the Swift viewer's Find in PDF does). `unsupported` on Android and older iOS;
   * `invalid-option` with `isFindInteractionEnabled={false}`; `not-loaded` before the document shows.
   */
  presentFindNavigator(): Promise<PdfFindNavigatorResult>;
}

/** The part of an AbortSignal `renderPage` uses (React Native's AbortController provides one). */
export interface PdfAbortSignal {
  readonly aborted: boolean;
  addEventListener(type: 'abort', listener: () => void): void;
  removeEventListener(type: 'abort', listener: () => void): void;
}

/** `renderPage`'s options: the page, the picture's size bound and a signal to stop it. */
export interface PdfRenderPageOptions {
  /** The page, 0-based. Default 0. */
  readonly pageIndex?: number;
  /**
   * The picture's longest side in pixels (≥ 1): the page's crop box is scaled to it, aspect kept. A bound on the
   * picture's decode and memory (width × height × 4 bytes), never on what the document may hold.
   */
  readonly maxPixels: number;
  /** Aborting it stops the render: `{ok: false, reason: 'cancelled'}`, and no picture is left. */
  readonly signal?: PdfAbortSignal;
}

/**
 * `renderPage`'s reasons besides the common ones: the document's (`not-a-pdf`, `locked`, `missing-file`),
 * `page-out-of-range` (`pageCount` on the failure says how many pages there are), `invalid-option` (a `pageIndex` below 0
 * or not a whole number, a `maxPixels` below 1, an empty or unsupported URI), `no-space` and `io` (the picture could not
 * be written), `unavailable` (the module was torn down during a reload). `not-a-pdf` and `page-out-of-range` are
 * definitive for that document; the rest may succeed later.
 */
export type PdfRenderPageReason =
  | 'not-a-pdf'
  | 'locked'
  | 'missing-file'
  | 'page-out-of-range'
  | 'invalid-option'
  | 'no-space'
  | 'io'
  | 'unavailable';

/** The page's picture: a PNG in the runtime's AstryxFiles cache. */
export interface PdfPagePicture {
  /** The picture's `file://` URI (for `Image`'s `source={{uri: file}}`). */
  readonly file: string;
  /** Its AstryxFiles cache name (`pdf-page-<sha256 hex>.png`): `AstryxFiles.remove(name)` deletes it, `clear({prefix: 'pdf-page-'})` every page picture. */
  readonly name: string;
  /** Its size in pixels: the longest side is `maxPixels`. */
  readonly width: number;
  readonly height: number;
  /** The document's page count. */
  readonly pageCount: number;
}

/** A failed render; `page-out-of-range` carries the document's `pageCount`. */
export type PdfRenderPageFailure = AstryxFailure<PdfRenderPageReason> & {
  readonly pageCount?: number;
};

/** `renderPage`'s result: the picture, or a failure. */
export type PdfRenderPageResult =
  ({readonly ok: true} & PdfPagePicture) | PdfRenderPageFailure;

/**
 * `AstryxPdfModule` (`@astryxdesign/react-native/pdf`): a PDF page as a picture file. `canRenderPage()` is true only
 * where the binary implements `renderPage` (module version 1 or later); every call resolves an `AstryxResult`, never
 * rejects.
 */
export interface AstryxPdfModuleApi extends AstryxCapability {
  /** Whether `renderPage` runs here: the module is linked and implements it (version 1 or later). Ask it first. */
  canRenderPage(): boolean;
  /**
   * One page of a local PDF (`file://`, Android also `content://`; `{uri}` or the bare string) as a PNG in the runtime's
   * AstryxFiles cache, its longest side `maxPixels` pixels. The same document, page and size land on the same file.
   */
  renderPage(
    source: PdfSource,
    options: PdfRenderPageOptions,
  ): Promise<PdfRenderPageResult>;
}
