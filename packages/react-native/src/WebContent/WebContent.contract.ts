// Copyright (c) Meta Platforms, Inc. and affiliates.

// HAND-WRITTEN CONTRACT: no core .doc.mjs; reduced from packages/core/src/ScrollableArea/ScrollableArea.doc.mjs by A §1.2
// Added here: the
// inline-document pattern on top of WebView (the primitive) — an HTML string or a web page as tall as its content inside
// a screen's scroll view (or filling its parent), with loading and failure states and WebView's fallback where no web
// view exists (the page's text, or a link out). Core has no web content component;
// `label` (the region's accessible name) and `height` follow core ScrollableArea's names.
// web-only, not offered here: none (no web counterpart)
// diverges from upstream: none (no upstream contract)
// type overrides: none
// checkContract warnings: none (not run: hand-written)
// forwarded handle: WebContentHandle (postMessage, reload) as `ref`
// Base props attach to the root.
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
// The platform's own event types (platform/src/web/types.ts): a handler written for `NativeWebView` or `WebView` is a
// handler for this component, and the other way round, under strictFunctionTypes.
import type {
  NativeWebViewFailure,
  WebLoadEvent,
  WebMessageEvent,
  WebOpenExternalEvent,
} from '../../platform/src/web/types';

/** WebContent core contract: shared by iOS and Android. */
export interface WebContentCoreProps extends AstryxSharedBaseProps {
  /** An HTML document or fragment to show (wins over `url`). */
  html?: string;
  /** The origin `html` loads with (http or https), taken only with `grantsOrigin`: then relative links resolve against it and the page gets that origin's cookies and storage. Without `grantsOrigin` the page has an opaque origin and `baseUrl` is not applied (relative links do not resolve). */
  baseUrl?: string;
  /** Grants `html` the origin of `baseUrl`: its cookies and storage, and relative links resolving against it (the platform's web view revision 4). Default false: the page keeps an opaque origin — no cookies or storage of that site, no relative-link resolution. A binary before revision 4 always granted the origin. */
  grantsOrigin?: boolean;
  /** A web page to load (http or https), when there is no `html`. */
  url?: string;
  /** The content's name for screen readers. */
  label: string;
  /** `auto`: as tall as the page, inside the screen's scroll view (the page does not scroll itself); `fill`: the space the parent gives, and the page scrolls. */
  height?: 'auto' | 'fill';
  /** Origins (`https://example.com`) whose links open in place; any other link a person follows opens in the system browser. The page's own origin is always allowed. */
  allowedOrigins?: string[];
  /** Android only: `software` (the default) survives screen transitions, where WebView's GPU drawing can fail; `hardware` opts into the GPU for WebGL, hardware video and smooth scrolling. iOS ignores it. */
  layerTypeAndroid?: 'software' | 'hardware';
  /** A string the page sent with `window.astryx.postMessage(text)` (`WebMessageEvent`: `data`). One event object, as every event here (React Native's `on<Event>(event)`), the platform's own type. */
  onMessage?: (event: WebMessageEvent) => void;
  /** The page finished loading (`WebLoadEvent`: `url`, `title`). */
  onLoad?: (event: WebLoadEvent) => void;
  /** The page did not load: the platform's `NativeWebViewFailure` (`ok: false`, `reason` from the closed `WebContentErrorReason` union — `offline`, `timeout`, `ssl`, `invalid-url`, `invalid-config` (revision 4), `no-native-view`, `error` — `message`, `url`); the failure line and Try again show. */
  onError?: (failure: NativeWebViewFailure) => void;
  /** A link the content handed to the system browser (`WebOpenExternalEvent`: `url`). */
  onOpenExternal?: (event: WebOpenExternalEvent) => void;
}

export const WEB_CONTENT_CONTRACT: ContractData = {
  name: 'WebContent',
  baseTarget: 'root',
  core: {
    html: {kind: 'string', required: false},
    baseUrl: {kind: 'string', required: false},
    grantsOrigin: {kind: 'boolean', required: false, default: false},
    url: {kind: 'string', required: false},
    label: {kind: 'string', required: true},
    height: {
      kind: 'enum',
      required: false,
      values: ['auto', 'fill'],
      default: 'auto',
    },
    allowedOrigins: {kind: 'array', required: false},
    layerTypeAndroid: {
      kind: 'enum',
      required: false,
      values: ['software', 'hardware'],
      default: 'software',
    },
    onMessage: {kind: 'fn', required: false},
    onLoad: {kind: 'fn', required: false},
    onError: {kind: 'fn', required: false},
    onOpenExternal: {kind: 'fn', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [],
  divergesFromUpstream: [],
  typeOverrides: [],
};
