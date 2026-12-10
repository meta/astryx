// Copyright (c) Meta Platforms, Inc. and affiliates.

// HAND-WRITTEN CONTRACT: no core .doc.mjs; reduced from packages/core/src/ScrollableArea/ScrollableArea.doc.mjs by A §1.2
// Added here: the primitive web view — a web page or an HTML string in
// the `webContent` capability's native view (iOS WKWebView, Android WebView, both in the platform package), with the
// page's events, the message channel and reload, filling the space its parent gives. WebContent (an inline document,
// as tall as its page, with loading and failure states) is built on it. Core has no web view; `label` (the region's
// accessible name) follows core ScrollableArea's name.
// web-only, not offered here: none (no web counterpart)
// diverges from upstream: none (no upstream contract)
// type overrides: none
// checkContract warnings: none (not run: hand-written)
// forwarded handle: WebViewHandle (postMessage, reload) as `ref`
// Base props attach to the root.
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
// The platform's own event and session types (platform/src/web/types.ts): a handler written for `NativeWebView` is a
// handler for this component, and the other way round, under strictFunctionTypes.
import type {
  NativeWebViewFailure,
  WebContentHeightEvent,
  WebContentProcessEndedEvent,
  WebLoadEvent,
  WebLoadStartEvent,
  WebMessageEvent,
  WebNavigationBlockedEvent,
  WebOpenExternalEvent,
  WebProgressEvent,
  WebSessionProp,
} from '../../platform/src/web/types';

/** WebView core contract: shared by iOS and Android. */
export interface WebViewCoreProps extends AstryxSharedBaseProps {
  /** An HTML document to show (wins over `url`). */
  html?: string;
  /** The origin `html` loads with (http or https), taken only with `grantsOrigin`: then relative links resolve against it and the page gets that origin's cookies and storage. Without `grantsOrigin` the page has an opaque origin and `baseUrl` is not applied (relative links do not resolve). */
  baseUrl?: string;
  /** Grants `html` the origin of `baseUrl`: its cookies and storage, and relative links resolving against it (the platform's web view revision 4). Default false: the page keeps an opaque origin — no cookies or storage of that site, no relative-link resolution. A binary before revision 4 always granted the origin. */
  grantsOrigin?: boolean;
  /** A web page to load (http or https), when there is no `html`. */
  url?: string;
  /** The view's name for screen readers. */
  label: string;
  /** Origins (`https://example.com`) whose links open in place; any other link a person follows opens in the system browser. The page's own origin is always allowed. */
  allowedOrigins?: string[];
  /** Whether the page scrolls inside the view (false: lay it out at its height, from onContentHeight, inside an outer scroll view). */
  isScrollEnabled?: boolean;
  /** Android only: `software` (the default) survives screen transitions, where WebView's GPU drawing can fail; `hardware` opts into the GPU for WebGL, hardware video and smooth scrolling. iOS ignores it. */
  layerTypeAndroid?: 'software' | 'hardware';
  /**
   * An embedded page's session, the platform's `WebSessionProp`: `{sessionId}` from `AstryxWebSessions.create(…)` (web
   * view revision 4; the cookies never ride as props), or the options — `isEphemeral` (a store of the view's own that
   * keeps nothing on disk), `pin` (main-frame navigations, redirects included, stay under an origin and path prefix;
   * others are cancelled and sent to onNavigationBlocked) and the deprecated `cookies` (set in the view's store before
   * it loads; they require `isEphemeral`).
   */
  session?: WebSessionProp;
  /** Appended to the platform's user agent (`MyApp/1.2`); printable ASCII, else the default is kept and onError fires. */
  applicationNameForUserAgent?: string;
  /** Replaces the whole user agent (printable ASCII); wins over `applicationNameForUserAgent`. */
  userAgent?: string;
  /** Links that would open outside the view (another origin a person follows, mailto/tel, target=_blank, window.open): `allow` (default) opens them; `report` cancels and calls onNavigationBlocked; `block` cancels silently. */
  externalNavigation?: 'allow' | 'report' | 'block';
  /** A navigation the view cancelled (`WebNavigationBlockedEvent`: `url`, and `reason` `pin`, `newWindow`, `external`, or `scheme` — a scheme outside the platform web view's `allowedExternalSchemes`, revision 4); open it elsewhere if wanted. One event object, as every event here (React Native's `on<Event>(event)`), the platform's own type. */
  onNavigationBlocked?: (event: WebNavigationBlockedEvent) => void;
  /** A page started loading (`WebLoadStartEvent`: `url`). */
  onLoadStart?: (event: WebLoadStartEvent) => void;
  /** The page finished loading (`WebLoadEvent`: `url`, `title`). */
  onLoad?: (event: WebLoadEvent) => void;
  /** The page did not load: the platform's `NativeWebViewFailure` (`ok: false`, `reason` from the closed `WebContentErrorReason` union — `offline`, `timeout`, `ssl`, `invalid-url`, `invalid-config` (a session, cookie, pin or user agent the view refused; revision 4), `no-native-view` once where the view is absent, `error` — `message`, `url`). */
  onError?: (failure: NativeWebViewFailure) => void;
  /** 0–1 while a page loads (`WebProgressEvent`: `progress`). */
  onProgress?: (event: WebProgressEvent) => void;
  /** The document's height in dp, whenever it changes (`WebContentHeightEvent`: `height`). */
  onContentHeight?: (event: WebContentHeightEvent) => void;
  /** A string the page sent with `window.astryx.postMessage(text)` (`WebMessageEvent`: `data`). */
  onMessage?: (event: WebMessageEvent) => void;
  /** A link the view handed to the system browser (`WebOpenExternalEvent`: `url`). */
  onOpenExternal?: (event: WebOpenExternalEvent) => void;
  /** Whether the view loads the page again by itself when the page's content process ends (the platform web view's revision 13). Default true (iOS reloaded before; Android loads it in a fresh engine view). False: the view stays empty, so the screen can show its own card, until `ref.reload()` or a new `key`. */
  reloadsOnContentProcessEnd?: boolean;
  /** The page's content process ended — a crash, the system reclaiming memory, a page too large to show (`WebContentProcessEndedEvent`: `reason` `terminated`, `crashed`, `killed-for-memory` or `unknown`; `willReload`; `url`). Not a load failure: never `onError`. Revision 13. */
  onContentProcessEnded?: (event: WebContentProcessEndedEvent) => void;
}

export const WEB_VIEW_CONTRACT: ContractData = {
  name: 'WebView',
  baseTarget: 'root',
  core: {
    html: {kind: 'string', required: false},
    baseUrl: {kind: 'string', required: false},
    grantsOrigin: {kind: 'boolean', required: false, default: false},
    url: {kind: 'string', required: false},
    label: {kind: 'string', required: true},
    allowedOrigins: {kind: 'array', required: false},
    isScrollEnabled: {kind: 'boolean', required: false, default: true},
    layerTypeAndroid: {
      kind: 'enum',
      required: false,
      values: ['software', 'hardware'],
      default: 'software',
    },
    session: {kind: 'record', required: false},
    applicationNameForUserAgent: {kind: 'string', required: false},
    userAgent: {kind: 'string', required: false},
    externalNavigation: {
      kind: 'enum',
      required: false,
      values: ['allow', 'report', 'block'],
      default: 'allow',
    },
    onNavigationBlocked: {kind: 'fn', required: false},
    onLoadStart: {kind: 'fn', required: false},
    onLoad: {kind: 'fn', required: false},
    onError: {kind: 'fn', required: false},
    onProgress: {kind: 'fn', required: false},
    onContentHeight: {kind: 'fn', required: false},
    onMessage: {kind: 'fn', required: false},
    onOpenExternal: {kind: 'fn', required: false},
    reloadsOnContentProcessEnd: {
      kind: 'boolean',
      required: false,
      default: true,
    },
    onContentProcessEnded: {kind: 'fn', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [],
  divergesFromUpstream: [],
  typeOverrides: [],
};
