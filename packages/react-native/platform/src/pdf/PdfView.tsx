// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `PdfView`: a local PDF in the platform's own viewer — iOS PDFKit's PDFView (ios/pdf/AstryxPdfDocumentView.mm), Android pages
 * drawn by PdfRenderer in a scrolling, zooming view (android/…/pdf/AstryxPdfView.kt). Lab code: not a support claim.
 *
 * `source` is a `file://` URL (Android also `content://`), as `{uri}` or the bare string: download a remote PDF first
 * (AstryxFiles' cache). Pinch and double tap zoom between the fitted scale (`fit`: the page's width, or the whole page)
 * and `maxZoom` times it. `displayMode` `continuous` scrolls the pages vertically; `single` shows one at a time, swiped
 * sideways. Pages are 0-based (`initialPageIndex`). `colorScheme` is `light`, `dark` or `system` (default:
 * the appearance provider's scheme, else the OS's; the native view takes light or dark). The ref has
 * `goToPage({pageIndex, isAnimated})` and `resetZoom({isAnimated})`. Events: `onLoad({pageCount})`,
 * `onPageChange({pageIndex, pageCount})` (0-based), `onScaleChange({scale})` (a multiple
 * of the fitted scale), `onError(failure)` — an `AstryxFailure` (src/result.ts) with `missing-file`, `unreadable`,
 * `locked`, a common reason as the native side reported it (`not-allowed`: a namespaced runtime may not read the file;
 * `error`), or the absent view's: `not-linked` (the app did not opt the pdf capability in) or `no-native-view` (web, Jest)
 * — `fallback` is drawn (nothing by default) and the error reported once.
 *
 * Find (revision 2; the Swift viewer's Find in PDF): `find(query, {caseSensitive})` highlights every match and moves to
 * the first on or after the page shown; `findNext()` / `findPrevious()` move through them, wrapping; each resolves the
 * state `{query, count, index, pageIndex}` (or a `PdfFindReason` failure, never a rejection) and `onFindResult` reports
 * it; `clearFind()` ends it. On iOS 16+ the system find bar is on by default (`isFindInteractionEnabled`; ⌘F) and
 * `presentFindNavigator()` opens it. Android finds on API 35+ (case-insensitive); below, `unsupported`. A binary whose
 * view predates revision 2 answers `unsupported` here, before anything crosses. Not built: text selection, links,
 * annotations and markup, password entry.
 */
import React from 'react';
import {useColorScheme, type NativeSyntheticEvent} from 'react-native';
import {
  ASTRYX_COMMON_REASONS,
  AstryxPlatform,
  AstryxPlatformInfo,
  fail,
  usePlatformAppearance,
} from '../index';
import type {
  PdfDocumentReason,
  PdfFindNavigatorResult,
  PdfFindReason,
  PdfFindResult,
  PdfFindState,
  PdfSource,
  PdfViewHandle,
  PdfViewProps,
  PdfViewReason,
} from '../index';
import {PDF_VIEW_COMPONENT_NAME, useReportNoNativeView} from '../host';
import NativePdfView, {
  Commands,
} from '../specs/pdf/AstryxPdfViewNativeComponent';
import type {
  PdfErrorEvent,
  PdfFindResultEvent,
  PdfLoadEvent,
  PdfPageEvent,
  PdfScaleEvent,
} from '../specs/pdf/AstryxPdfViewNativeComponent';
import {pdfHandles} from './handles';
import {
  reportUnsupportedNames,
  reportUnsupportedCall,
} from '../unsupportedNames';

/** The view revision that answers the find commands (the spec's version history). */
export const PDF_FIND_REVISION = 2;

/** The find reasons the native side reports; anything else is `error`. */
const FIND_REASONS: ReadonlySet<string> = new Set<string>([
  'invalid-option',
  'not-loaded',
  'superseded',
  'unsupported',
]);

/** No find: the state `clearFind()` leaves. */
export const PDF_NO_FIND: PdfFindState = {
  query: '',
  count: 0,
  index: -1,
  pageIndex: -1,
};

type FindKind = 'find' | 'step' | 'navigator';
type PendingFind = {
  readonly kind: FindKind;
  readonly resolve: (result: PdfFindResult) => void;
};

/** A find state from the native answer's fields. */
function stateOf(event: PdfFindResultEvent): PdfFindState {
  return {
    query: event.query,
    count: Math.max(0, event.count),
    index: event.count > 0 ? event.index : -1,
    pageIndex: event.count > 0 ? event.pageIndex : -1,
  };
}

/**
 * The matches of `query` in a document's page text, in reading order: one entry per match, its page (non-overlapping,
 * as PDFKit and PdfRenderer report them). The JavaScript find over `/testing`'s scripted documents.
 */
export function findInPageText(
  pages: readonly string[],
  query: string,
  caseSensitive: boolean,
): number[] {
  const needle = caseSensitive ? query : query.toLocaleLowerCase();
  const matches: number[] = [];
  if (needle.length === 0) {
    return matches;
  }
  pages.forEach((text, pageIndex) => {
    const haystack = caseSensitive ? text : text.toLocaleLowerCase();
    for (
      let at = haystack.indexOf(needle);
      at !== -1;
      at = haystack.indexOf(needle, at + needle.length)
    ) {
      matches.push(pageIndex);
    }
  });
  return matches;
}

/** The document reasons the native side reports; a common reason (`not-allowed`, `error`) passes through as itself. */
const DOCUMENT_REASONS: ReadonlySet<string> = new Set<PdfDocumentReason>([
  'missing-file',
  'unreadable',
  'locked',
]);

/** Whether the native PDF view is registered in this binary (read once; `/testing` scripts it). */
export function isPdfViewAvailable(): boolean {
  return AstryxPlatform.isRegistered(PDF_VIEW_COMPONENT_NAME);
}

/** The document URI of a `source` (`{uri}` or the bare string). */
export function pdfSourceUri(source: PdfSource): string {
  return typeof source === 'string' ? source : source.uri;
}

export const PdfView = React.forwardRef<PdfViewHandle, PdfViewProps>(
  function AstryxPdfView(props, ref) {
    reportUnsupportedNames('PdfViewProps', props);
    const {
      source,
      initialPageIndex: givenPageIndex,
      fit = 'width',
      displayMode = 'continuous',
      maxZoom = 4,
      pageGap = 8,
      colorScheme = 'system',
      isFindInteractionEnabled = true,
      onLoad,
      onPageChange,
      onScaleChange,
      onFindResult,
      onError,
      fallback,
      style,
      testID,
      accessibilityLabel,
    } = props;
    let initialPageIndex = givenPageIndex;
    initialPageIndex ??= 0;
    const native = React.useRef<React.ElementRef<typeof NativePdfView>>(null);
    const hasView = isPdfViewAvailable();
    const uri = pdfSourceUri(source);
    // Find: the native answers by requestId (each settled once: by its answer, a newer find, or unmount).
    const pending = React.useRef(new Map<number, PendingFind>());
    const nextRequest = React.useRef(1);
    const shownPage = React.useRef(Math.max(0, Math.floor(initialPageIndex)));
    const latest = React.useRef({uri, onFindResult, hasView});
    latest.current = {uri, onFindResult, hasView};
    // The JavaScript find over `/testing`'s scripted documents: the query, its matches' pages and the current one.
    const scripted = React.useRef<{
      query: string;
      matches: number[];
      index: number;
    } | null>(null);
    React.useEffect(() => {
      const map = pending.current;
      return () => {
        for (const entry of map.values()) {
          entry.resolve(
            fail<PdfFindReason>('unmounted', 'The PDF view unmounted'),
          );
        }
        map.clear();
      };
    }, []);
    // A new document ends any find (the native side clears its own and reports requestId 0).
    React.useEffect(() => {
      if (scripted.current !== null) {
        scripted.current = null;
        latest.current.onFindResult?.(PDF_NO_FIND);
      }
    }, [uri]);
    // `system` resolves here (the native view takes light or dark): the appearance provider's scheme, else the OS's.
    const appearance = usePlatformAppearance();
    const osScheme = useColorScheme();
    const resolvedScheme: 'light' | 'dark' =
      colorScheme === 'light' || colorScheme === 'dark'
        ? colorScheme
        : appearance.colorScheme === 'light' ||
            appearance.colorScheme === 'dark'
          ? appearance.colorScheme
          : osScheme === 'dark'
            ? 'dark'
            : 'light';
    React.useImperativeHandle(ref, (): PdfViewHandle => {
      /** `/testing`'s scripted page text for the shown document (undefined on a device: the native side finds). */
      function scriptedText(): readonly string[] | null | undefined {
        const read = pdfHandles().pdfDocumentText;
        return read == null ? undefined : read(latest.current.uri);
      }

      function canFindNatively(): boolean {
        return AstryxPlatformInfo.hasComponentRevision(
          PDF_VIEW_COMPONENT_NAME,
          PDF_FIND_REVISION,
        );
      }

      /** Settles the pending calls of `kind` as superseded (a newer find or clearFind replaced them). */
      function supersede(kind: FindKind): void {
        for (const [requestId, entry] of pending.current) {
          if (entry.kind !== kind) {
            continue;
          }
          pending.current.delete(requestId);
          entry.resolve(
            fail<PdfFindReason>('superseded', 'A newer find replaced it'),
          );
        }
      }

      function send(
        kind: FindKind,
        command: (requestId: number) => void,
        scriptedAnswer: () => PdfFindResult,
      ): Promise<PdfFindResult> {
        if (!latest.current.hasView) {
          return Promise.resolve(
            fail<PdfFindReason>(
              'no-native-view',
              'The PDF view is not in this binary',
            ),
          );
        }
        if (scriptedText() !== undefined) {
          return Promise.resolve(scriptedAnswer());
        }
        if (!canFindNatively()) {
          return Promise.resolve(
            fail<PdfFindReason>(
              'unsupported',
              `This binary's PDF view predates find (revision ${PDF_FIND_REVISION})`,
            ),
          );
        }
        if (!native.current) {
          return Promise.resolve(
            fail<PdfFindReason>(
              'not-loaded',
              'The PDF view is not mounted yet',
            ),
          );
        }
        const requestId = nextRequest.current++;
        return new Promise<PdfFindResult>(resolve => {
          pending.current.set(requestId, {kind, resolve});
          command(requestId);
        });
      }

      function report(state: PdfFindState): PdfFindResult {
        latest.current.onFindResult?.(state);
        return {ok: true, ...state};
      }

      function scriptedState(): PdfFindState {
        const current = scripted.current;
        if (current === null) {
          return PDF_NO_FIND;
        }
        const count = current.matches.length;
        return {
          query: current.query,
          count,
          index: count > 0 ? current.index : -1,
          pageIndex: count > 0 ? current.matches[current.index]! : -1,
        };
      }

      function scriptedFind(
        query: string,
        caseSensitive: boolean,
      ): PdfFindResult {
        const pages = scriptedText();
        if (pages == null) {
          return fail<PdfFindReason>('not-loaded', 'No document is shown');
        }
        const matches = findInPageText(pages, query, caseSensitive);
        const first = matches.findIndex(page => page >= shownPage.current);
        scripted.current = {query, matches, index: first === -1 ? 0 : first};
        return report(scriptedState());
      }

      function scriptedStep(by: 1 | -1): PdfFindResult {
        const current = scripted.current;
        if (current === null) {
          return {ok: true, ...PDF_NO_FIND};
        }
        const count = current.matches.length;
        if (count > 0) {
          current.index = (current.index + by + count) % count;
        }
        return report(scriptedState());
      }

      return {
        // One options object: `{pageIndex, isAnimated}`.
        goToPage(
          pageOrOptions:
            | number
            | {readonly pageIndex: number; readonly isAnimated?: boolean},
          positionalIsAnimated: boolean = true,
        ) {
          if (typeof pageOrOptions === 'number') {
            reportUnsupportedCall(
              'PdfViewHandle.goToPage',
              'Pass one options object: `goToPage({pageIndex, isAnimated})`.',
            );
          }
          const pageIndex =
            typeof pageOrOptions === 'number'
              ? pageOrOptions
              : pageOrOptions.pageIndex;
          const isAnimated =
            typeof pageOrOptions === 'number'
              ? positionalIsAnimated
              : (pageOrOptions.isAnimated ?? true);
          if (native.current) {
            Commands.goToPage(
              native.current,
              Math.max(0, Math.floor(pageIndex)),
              isAnimated,
            );
          }
        },
        resetZoom(options?: boolean | {readonly isAnimated?: boolean}) {
          if (typeof options === 'boolean') {
            reportUnsupportedCall(
              'PdfViewHandle.resetZoom',
              'Pass one options object: `resetZoom({isAnimated})`.',
            );
          }
          const isAnimated =
            typeof options === 'boolean'
              ? options
              : (options?.isAnimated ?? true);
          if (native.current) {
            Commands.resetZoom(native.current, isAnimated);
          }
        },
        find(query, options) {
          if (typeof query !== 'string' || query.length === 0) {
            return Promise.resolve(
              fail<PdfFindReason>('invalid-option', 'The query is empty'),
            );
          }
          const caseSensitive = options?.caseSensitive === true;
          // A newer find supersedes one still searching.
          supersede('find');
          return send(
            'find',
            requestId =>
              Commands.find(native.current!, requestId, query, caseSensitive),
            () => scriptedFind(query, caseSensitive),
          );
        },
        findNext() {
          return send(
            'step',
            requestId => Commands.findStep(native.current!, requestId, true),
            () => scriptedStep(1),
          );
        },
        findPrevious() {
          return send(
            'step',
            requestId => Commands.findStep(native.current!, requestId, false),
            () => scriptedStep(-1),
          );
        },
        clearFind() {
          supersede('find');
          if (scriptedText() !== undefined) {
            scripted.current = null;
            latest.current.onFindResult?.(PDF_NO_FIND);
            return;
          }
          if (native.current && canFindNatively()) {
            Commands.clearFind(native.current, 0);
          }
        },
        presentFindNavigator() {
          return send(
            'navigator',
            requestId =>
              Commands.presentFindNavigator(native.current!, requestId),
            () =>
              fail<PdfFindReason>(
                'unsupported',
                'No system find bar outside a device',
              ),
          ) as Promise<PdfFindNavigatorResult>;
        },
      };
    }, []);

    // The absent-view contract's leaf half (core's absentView.ts): `no-native-view` once per mount, then the fallback.
    useReportNoNativeView(!hasView, onError, 'PDF view', undefined, 'pdf');
    if (!hasView) {
      return fallback === undefined ? null : <>{fallback}</>;
    }
    return (
      <NativePdfView
        ref={native}
        source={uri}
        initialPage={Math.max(0, Math.floor(initialPageIndex))}
        fit={fit}
        displayMode={displayMode}
        maxZoom={maxZoom}
        pageGap={pageGap}
        colorScheme={resolvedScheme}
        isFindInteractionEnabled={isFindInteractionEnabled}
        style={style}
        testID={testID}
        accessibilityLabel={accessibilityLabel}
        onPdfLoad={(event: NativeSyntheticEvent<PdfLoadEvent>) =>
          onLoad?.({pageCount: event.nativeEvent.pageCount})
        }
        onPdfPageChange={(event: NativeSyntheticEvent<PdfPageEvent>) => {
          shownPage.current = event.nativeEvent.page;
          onPageChange?.({
            pageIndex: event.nativeEvent.page,
            pageCount: event.nativeEvent.pageCount,
          });
        }}
        onPdfFindResult={(event: NativeSyntheticEvent<PdfFindResultEvent>) => {
          const answer = event.nativeEvent;
          const entry = pending.current.get(answer.requestId);
          if (entry !== undefined) {
            pending.current.delete(answer.requestId);
          }
          if (answer.status !== 'ok') {
            const reason = FIND_REASONS.has(answer.reason)
              ? (answer.reason as PdfFindReason)
              : 'error';
            entry?.resolve(fail<PdfFindReason>(reason, answer.message));
            return;
          }
          const state = stateOf(answer);
          // A navigator answer carries the state too; only find, step and clear change it.
          if (entry?.kind !== 'navigator') {
            onFindResult?.(state);
          }
          entry?.resolve(
            entry.kind === 'navigator'
              ? ({ok: true} as PdfFindResult)
              : {ok: true, ...state},
          );
        }}
        onPdfScaleChange={(event: NativeSyntheticEvent<PdfScaleEvent>) =>
          onScaleChange?.({scale: event.nativeEvent.scale})
        }
        onPdfError={(event: NativeSyntheticEvent<PdfErrorEvent>) => {
          const raw = event.nativeEvent.reason;
          // A document reason, or a common one as the native side reported it (`not-allowed` for a refused path); anything else is `error`.
          const reason =
            DOCUMENT_REASONS.has(raw) || ASTRYX_COMMON_REASONS.has(raw)
              ? (raw as PdfViewReason)
              : 'error';
          onError?.(fail<PdfViewReason>(reason, event.nativeEvent.message));
        }}
      />
    );
  },
);
