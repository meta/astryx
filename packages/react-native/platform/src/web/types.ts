// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The web view's and web sign-in's contracts: content sources, load failures, embedded-session options and cookies,
 * the view's props and handle, feature probes, and the sign-in request, result and PKCE values. `NativeWebView`,
 * `AstryxWebViewInfo` and `AstryxAuthSession` implement them; the library's WebView and WebContent and useAuthSession
 * compose them. The seam-era names (`WebContentSource`, `WebContentError`) stay as deprecated aliases until 0.8.0;
 * `WebEngineViewProps`/`WebEngineViewHandle` are the library's seam types, on `./host` (Astryx packages only).
 */
import type * as React from 'react';
import type {StyleProp, ViewStyle} from 'react-native';
import type {ColorScheme} from '../appearance';
import type {AstryxCapability} from '../capability';
import type {AstryxFailure, AstryxResult, AstryxViewReason} from '../result';

/** The web view's registered native name (the web package's Fabric component). */
export const NATIVE_WEB_VIEW_NAME = 'AstryxWebView';

// ---------------------------------------------------------------------------------------------------------------
// Web content
// ---------------------------------------------------------------------------------------------------------------

/**
 * An HTML string to show. It gets `baseUrl`'s origin (http or https) only with `grantsOrigin` (web view revision 4):
 * without it the page has no origin (an opaque one), so it cannot read that site's cookies or storage, and relative
 * links do not resolve against it. Before revision 4 a web `baseUrl` always granted the origin.
 */
export type WebHtmlSource = {
  readonly html: string;
  readonly baseUrl?: string;
  readonly grantsOrigin?: boolean;
};

/**
 * A page of a bundled web folder (web view revision 8): `name` is a bundle this runtime registered with
 * `AstryxWebBundles.register`, `path` the page's path (and query) under its origin, default `/index.html`. The page
 * loads at `astryx-bundle://<name><path>` with no network, cookie, credential or token access and a store that keeps
 * nothing (`AstryxWebBundlesApi`). The bundle origin is the view's home origin and its pin: `allowedOrigins`,
 * `session.isEphemeral` and `session.allowsPageStorage`'s store are decided by the bundle; `session.cookies` and
 * `session.pin` are refused (`invalid-config`) rather than ignored. On a binary before revision 8
 * (`useWebViewSupports('bundledOrigin')` false) nothing loads and `onError` reports `unsupported`.
 */
export type WebBundleSource = {
  readonly bundle: {readonly name: string; readonly path?: string};
};

/**
 * What a web view shows: an HTML string, a page by `uri` (`source={{uri}}`, as React Native's `Image` and
 * `react-native-webview` spell it), or a page of a bundled folder (`{bundle: {name, path}}`, revision 8). `{url}` is the
 * older spelling of `uri`; accepted until 0.8.0.
 */
export type NativeWebViewSource =
  | WebHtmlSource
  | {readonly uri: string}
  | {readonly url: string}
  | WebBundleSource;

/** @deprecated Use `NativeWebViewSource` (`{uri}` beside `{html}`). Removed in 0.8.0. */
export type WebContentSource = WebHtmlSource | {readonly url: string};

/**
 * Why a page did not load (`invalid-config`: a session, cookie, pin or user agent the view refused; web view revision 4;
 * `no-native-view`: the view is not registered in this binary — the absent-view contract; `unsupported`: a valid source
 * this binary's view does not serve — a bundled page before web view revision 8, or on an Android binary whose
 * `AstryxWebBundles` is before version 2; revision 8).
 */
export type WebContentErrorReason =
  | 'offline'
  | 'timeout'
  | 'ssl'
  | 'invalid-url'
  | 'invalid-config'
  | 'unsupported'
  | AstryxViewReason
  | 'error';

/**
 * A load failure: an `AstryxFailure` (src/result.ts; `reason` is the discriminator) with the page's URL as its one
 * documented detail (`''` for `no-native-view`: nothing was asked for) and the platform's `message` always present.
 */
export type NativeWebViewFailure = AstryxFailure<WebContentErrorReason> & {
  readonly message: string;
  readonly url: string;
};

/** @deprecated Use `NativeWebViewFailure` (the same fields, plus `ok: false`). Removed in 0.8.0. */
export type WebContentError = NativeWebViewFailure;

/** A cookie a web view gets in its own store before the page loads: HttpOnly, Secure, a session cookie, for exactly `domain`. */
export interface WebSessionCookie {
  readonly name: string;
  readonly value: string;
  /** The page's host (no leading dot: the cookie is not sent to subdomains). */
  readonly domain: string;
  /** Default `/`. */
  readonly path?: string;
}

/**
 * An embedded page's session: its cookies, a store that keeps nothing, and where its main frame may go. From web view
 * revision 4 pass `{sessionId}` from `AstryxWebSessions.create(…)` instead: the cookies then never ride as view props.
 * A `sessionId` that names no session — empty, unknown to this runtime, or removed — loads nothing and reports
 * `invalid-config` (an empty one is refused by the JavaScript seam, before anything crosses).
 */
export type WebSessionProp = WebSessionOptions | {readonly sessionId: string};

export interface WebSessionOptions {
  /**
   * Requires `isEphemeral` (else the load is refused with `invalid-config`): a shared store would hand them to other web
   * views. @deprecated Create a session with `AstryxWebSessions.create({cookies})` and pass `{sessionId}` (cookie values
   * as view props are readable by every layer that diffs props). Removed in 0.8.0.
   */
  readonly cookies?: readonly WebSessionCookie[];
  /**
   * A data store of the view's own (iOS: in memory; Android: a throwaway profile, on disk while the view lives). Changing
   * it on a live view follows the README's embedded-sessions paragraph on `isEphemeral`: iOS rebuilds the view with
   * the new store, Android refuses the change (`invalid-config`; the view keeps its store — mount a new view instead).
   */
  readonly isEphemeral?: boolean;
  /**
   * False gives the page no web storage: no `localStorage`/`sessionStorage`, IndexedDB, Cache API or service workers,
   * and the HTTP cache is not read for its loads (web view revision 7, feature `pageStorage`). On a binary before it the
   * view loads nothing and `onError` reports `unsupported` (the guarantee is never silently dropped). Best effort for
   * what a script reaches: a Worker, and on Android an about:blank child frame, keep their own globals — the store's
   * lifetime bounds them. Orthogonal to `isEphemeral` (where the view's data lives and when it goes). A change reloads
   * the page. Default true.
   */
  readonly allowsPageStorage?: boolean;
  /** Main-frame navigations (redirects included) stay under this origin and path prefix; others are cancelled. */
  readonly pin?: {readonly origin: string; readonly pathPrefix?: string};
}

/** Calls into a mounted web view (`ref`). */
export interface NativeWebViewHandle {
  /**
   * Delivers `data` to the page: to `window.astryx.addListener` listeners (web view revision 4) and as a `message` event
   * on `window` (`event.data`); the page answers with `window.astryx.postMessage(string)`.
   */
  postMessage(data: string): void;
  /** Loads the page again; after the content process ended with `reloadsOnContentProcessEnd` false, a fresh page (Android: in a fresh engine view). */
  reload(): void;
}

/** The library's seam name for the handle (`./host`); the same type. */
export type WebEngineViewHandle = NativeWebViewHandle;

/** A navigation the view cancelled (`onNavigationBlocked`). */
export interface WebNavigationBlockedEvent {
  readonly url: string;
  readonly reason: WebNavigationBlockedReason;
}
/** A page started loading (`onLoadStart`). */
export interface WebLoadStartEvent {
  readonly url: string;
}
/** A page finished loading (`onLoad`). */
export interface WebLoadEvent {
  readonly url: string;
  readonly title: string;
}
/** Load progress (`onProgress`): 0–1. */
export interface WebProgressEvent {
  readonly progress: number;
}
/** The document's height changed (`onContentHeight`), in dp. */
export interface WebContentHeightEvent {
  readonly height: number;
}
/**
 * The page sent a string with `window.astryx.postMessage` (`onMessage`). From revision 11 (feature `messageOrigin`) the
 * event also says who sent it, from the engine and never from the page's data: `origin`, the sending frame's serialized
 * origin (`scheme://host[:port]`; `null` for an opaque origin, as an inline HTML page without `baseUrl`) and `isMainFrame`.
 * The platform already delivers only the main frame of the page's own origin (or an allowed one); a host wanting defence
 * in depth checks both itself — `event.isMainFrame === true && event.origin === <the bundle's or page's origin>`. Both are
 * undefined on an older binary (`AstryxWebViewInfo.supports('messageOrigin')` false). Android's legacy bridge (no
 * `channelIsolation`, pre-2020 WebView builds) cannot tell frames apart: it reports the sender as unknown — `origin:
 * 'null'`, `isMainFrame: false` — so a strict host drops those messages (the data still arrives for one that does not check).
 */
export interface WebMessageEvent {
  readonly data: string;
  readonly origin?: string;
  readonly isMainFrame?: boolean;
}
/** The view handed a link to the system browser (`onOpenExternal`). */
export interface WebOpenExternalEvent {
  readonly url: string;
}
/**
 * Why a page's content process ended (`onContentProcessEnded`, web view revision 13): `crashed` (Android: the renderer
 * crashed, `didCrash()`), `killed-for-memory` (Android: the system killed a renderer that was not important to the
 * person, to reclaim memory), `terminated` (iOS: WebKit says the web content process ended and gives no cause — memory
 * pressure in practice, a page too large to show; Android: a renderer killed while important, e.g. by a debug kill) and
 * `unknown` (a reason this JavaScript does not know, from a newer binary).
 */
export type WebContentProcessEndReason =
  'terminated' | 'crashed' | 'killed-for-memory' | 'unknown';
/**
 * The page's content process ended (`onContentProcessEnded`, web view revision 13): the page is gone. `willReload`: the
 * view loads the page again by itself (`reloadsOnContentProcessEnd`, default true); false: the view stays empty until
 * the app calls `ref.reload()` (a fresh page; Android: a fresh engine view) or remounts it (a new `key`). `url` is the
 * page that was showing ('' when none was known).
 */
export interface WebContentProcessEndedEvent {
  readonly reason: WebContentProcessEndReason;
  readonly willReload: boolean;
  readonly url: string;
}

// ---------------------------------------------------------------------------------------------------------------
// Link long-press menu (web view revision 10, feature `linkMenu`; src/web/linkMenu.ts has the rules)
// ---------------------------------------------------------------------------------------------------------------

/** Which links an action is offered for; omitted fields do not narrow. */
export interface LinkMatch {
  /** The link's scheme is one of these (`https`, `mailto`; compared lower-case). An empty list fits nothing. */
  readonly schemes?: readonly string[];
  /** The link's host is one of these exactly (case-insensitive), or a subdomain of a `*.<domain>` entry (never over a public suffix). ASCII or punycode (`xn--…`) names. An empty list fits nothing. */
  readonly hosts?: readonly string[];
  /** The link's path starts with this, by whole segments (`/docs/` or `/docs`; it must start with `/`). */
  readonly pathPrefix?: string;
}

/** One row of the link menu. */
export interface LinkMenuAction {
  /** Comes back in `onLinkMenuAction`. */
  readonly id: string;
  readonly title: string;
  /** An Astryx icon name (`link`, `externalLink`, mapped through the library's icon table) or an SF Symbol name; unknown names draw no image. */
  readonly icon?: string;
  /** The links this row is offered for; omitted: every navigable link. */
  readonly match?: LinkMatch;
  /** Drawn as a destructive action. */
  readonly isDestructive?: boolean;
}

/** `NativeWebView`'s `linkMenu`. */
export interface LinkMenu {
  /** `href` (default): the menu's title is the link; `none`: no title. */
  readonly title?: 'href' | 'none';
  readonly actions: readonly LinkMenuAction[];
}

/** `onLinkMenuAction`: the person chose action `id` on the link `href` (the link as the view resolved it). */
export interface LinkMenuActionEvent {
  readonly id: string;
  readonly href: string;
}

/**
 * `NativeWebView`'s props (every distance in dp). `<NativeWebView source={{uri}} />` is the hello world: every other
 * prop has a default — no allowed origins (every followed link opens outside), the colour scheme of the
 * `PlatformAppearanceProvider` (`light` when told nothing), text at 1× and a scrolling page. Every event delivers one
 * object (`onLoad({url, title})`, `onNavigationBlocked({url, reason})`, `onProgress({progress})`, …).
 */
export interface NativeWebViewProps {
  readonly source: NativeWebViewSource;
  /** Origins whose links stay in the view; any other link a person follows opens in the system browser. Default: none. */
  readonly allowedOrigins?: readonly string[];
  /** `light`, `dark` or `system` (the OS's). Default: the platform appearance's scheme, else `system` (the OS decides). */
  readonly colorScheme?: ColorScheme;
  /** The text size as a multiple of the default (React Native's fontScale). Default 1. */
  readonly textScale?: number;
  /** False when the page is laid out at its full height inside an outer scroll view. Default true. */
  readonly isScrollEnabled?: boolean;
  /**
   * How the page is drawn. `software` (the default) survives screen transitions, where WebView's GPU drawing can
   * fail; `hardware` opts into the GPU for WebGL, hardware video and smooth scrolling. @platform android
   */
  readonly layerTypeAndroid?: 'software' | 'hardware';
  /** Embedded session options, or a registered session's id (WebView's `session`). */
  readonly session?: WebSessionProp;
  /**
   * Non-web schemes a link may open outside the view (`mailto`, `tel`, `sms` by default, web view revision 4); a link to
   * any other scheme is cancelled and reported as onNavigationBlocked (`scheme`). Web links follow `externalNavigation`.
   * Absent means the default (mailto, tel, sms); an empty list means none from web view revision 6 (an older binary
   * reads it as the default).
   */
  readonly allowedExternalSchemes?: readonly string[];
  /** No screenshots, recordings or recents image while the view shows (Android FLAG_SECURE; revision 5, feature `preventsCapture`; iOS ignores it). */
  readonly preventsCapture?: boolean;
  /** Appended to the platform's user agent (`MyApp/1.2`); printable ASCII. */
  readonly applicationNameForUserAgent?: string;
  /** Replaces the whole user agent; printable ASCII. Wins over the appended name. */
  readonly userAgent?: string;
  /** Links that would open outside the view: `allow` (default), `report` (cancelled, onNavigationBlocked), `block` (cancelled silently). */
  readonly externalNavigation?: 'allow' | 'report' | 'block';
  /** A navigation the view cancelled: outside `session.pin`, or (with externalNavigation `report`) a link leaving the view. */
  readonly onNavigationBlocked?: (event: WebNavigationBlockedEvent) => void;
  readonly onLoadStart?: (event: WebLoadStartEvent) => void;
  readonly onLoad?: (event: WebLoadEvent) => void;
  /** A load failure, or `no-native-view` once where the view is absent (the absent-view contract). */
  readonly onError?: (failure: NativeWebViewFailure) => void;
  /** 0–1 while a page loads. */
  readonly onProgress?: (event: WebProgressEvent) => void;
  /** The document's height, whenever it changes. */
  readonly onContentHeight?: (event: WebContentHeightEvent) => void;
  /** A string the page sent with `window.astryx.postMessage`. */
  readonly onMessage?: (event: WebMessageEvent) => void;
  /** A link the view handed to the system browser. */
  readonly onOpenExternal?: (event: WebOpenExternalEvent) => void;
  /**
   * The menu a long press on a link shows (web view revision 10, feature `linkMenu`; iOS — Android ignores it for now
   * and does not claim the feature): the actions whose `match` fits the link, in order, titled with the link (`title:
   * 'href'`, the default) or untitled (`'none'`); choosing one calls `onLinkMenuAction({id, href})` and the view opens
   * nothing. Only http, https, mailto, tel and sms links get a menu, whatever a matcher allows; in a view with `linkMenu`, a
   * link no action fits (or an image) is lifted with no menu — never WebKit's own menu; a view without it is as before. No link preview is shown or loaded. A Preview project's view ignores
   * it. The matching rules: src/web/linkMenu.ts. An older binary ignores it (check `AstryxWebViewInfo.supports('linkMenu')`).
   */
  readonly linkMenu?: LinkMenu;
  /**
   * An action of `linkMenu` was chosen: its `id` and the link (`href`, as the view resolved it). The page wrote the link:
   * treat `href` as untrusted input, as any URL from the page (check it before opening or acting on it).
   */
  readonly onLinkMenuAction?: (event: LinkMenuActionEvent) => void;
  /**
   * With a `{bundle}` source: adopt a loaded page of the bundle's warm pool (`AstryxWebBundles.prewarm`) on mount, so the
   * page shows without a load — `onLoad` fires at once, then any message the page sent while it waited, in order; the
   * message channel and `ref` reach the adopted page. With no page ready (or an appended or replaced user agent, page
   * storage off, session cookies) the view loads its own page as before, with no error. A page is adopted by one view
   * and never returned to the pool or reused. Web view revision 12, feature `warmBundle` (iOS; Android ignores it).
   */
  readonly warm?: boolean;
  /**
   * Whether the view loads the page again by itself when the page's content process ends (web view revision 13, feature
   * `contentProcessEnd`): true (the default — iOS reloaded silently before revision 13, so existing apps are unchanged;
   * Android drops the dead engine view and loads the page in a fresh one) or false (the view stays empty and
   * `onContentProcessEnded` reports `willReload: false`, so the app shows its own card — "This page stopped" — and
   * recovers with `ref.reload()` or a new `key`). An older binary ignores it (iOS reloads; an Android binary before 13
   * may let a killed renderer end the app).
   */
  readonly reloadsOnContentProcessEnd?: boolean;
  /**
   * The page's content process ended (a crash, the system reclaiming memory, a page too large to show): its reason and
   * whether the view reloads by itself (`reloadsOnContentProcessEnd`). Web view revision 13, feature `contentProcessEnd`,
   * both platforms; not a load failure, so never `onError`.
   */
  readonly onContentProcessEnded?: (event: WebContentProcessEndedEvent) => void;
  /** The view's handle (React 19: `ref` is a prop). */
  readonly ref?: React.Ref<NativeWebViewHandle>;
  /** @deprecated Use `ref`. Removed in 0.8.0. */
  readonly handleRef?: React.Ref<NativeWebViewHandle>;
  /** Drawn where the native view is absent (nothing by default); `onError` then reports `no-native-view` once. */
  readonly fallback?: React.ReactNode;
  readonly style?: StyleProp<ViewStyle>;
  readonly testID?: string;
}

/** The library's seam name for the view's props (`./host`); the same type (every event delivers one object). */
export type WebEngineViewProps = NativeWebViewProps;

/**
 * Web view features a caller can check before relying on them: `session` (WebView's session prop), `userAgent`,
 * `hardening` (no WebRTC, no preconnect), `externalNavigation`; from revision 4 `sessionHandle` (`session={{sessionId}}`),
 * `externalSchemes` (`allowedExternalSchemes`), `grantsOrigin` and `channelIsolation` (`window.astryx.addListener`, which
 * a cross-origin frame cannot forge as it can a `message` event — which an Android WebView has with document-start
 * scripts and WebMessageListener, as the binary reports; the `@JavascriptInterface` fallback cannot tell frames apart); from
 * revision 5 (Android) `preventsCapture`;
 * `clientIdentity` (iOS, from revision 4): a Preview project's web view presents the project's bound client identity —
 * on Android it presents none (WebView remembers client-certificate answers for the whole process); from revision 6
 * `appIdentity`: the app runtime's web view answers a client-certificate challenge from its pinned origin with the
 * app's identity when the app opted in (README, "Web views"; both platforms); from revision 7 `pageStorage`
 * (`allowsPageStorage: false` gives the page no web storage; both platforms); from revision 8 `bundledOrigin`
 * (`source={{bundle}}`: a bundled web folder served from a private origin with no network; iOS by the revision, Android
 * also by the binary's word — `AstryxWebBundles` at version 2 or later, the version that serves it); from revision 9 `pageProfile` (the app runtime's shared-store page views
 * keep their cookies, storage and cache in a store of their own, apart from the runtime's network cookie jar, so
 * `AstryxWebData` never signs the app's `fetch` out; also the binary's own word, as `channelIsolation`: the module's
 * `pageProfile` constant is false where this device cannot keep the stores apart — Android without MULTI_PROFILE,
 * iOS before 17 — and the fallback runs the pages with no page storage and never clears the shared jar); from revision 10 `linkMenu` (a long-pressed link's menu from `linkMenu`; iOS first —
 * Android does not claim it until its view builds the menu); from revision 11 `messageOrigin` (`onMessage` events carry the
 * sender's `origin` and `isMainFrame` from the engine; both platforms); from revision 12 `warmBundle` (a bundle view with
 * `warm` adopts a loaded page of `AstryxWebBundles.prewarm`'s pool; iOS first — Android does not claim it yet); from
 * revision 13 `contentProcessEnd` (`onContentProcessEnded` and `reloadsOnContentProcessEnd`; both platforms).
 */
export type WebViewFeature =
  | 'session'
  | 'userAgent'
  | 'hardening'
  | 'externalNavigation'
  | 'sessionHandle'
  | 'externalSchemes'
  | 'grantsOrigin'
  | 'channelIsolation'
  | 'preventsCapture'
  | 'clientIdentity'
  | 'appIdentity'
  | 'pageStorage'
  | 'bundledOrigin'
  | 'pageProfile'
  | 'linkMenu'
  | 'messageOrigin'
  | 'warmBundle'
  | 'contentProcessEnd';

/**
 * Why a navigation was cancelled: outside the pin, a new window (target=_blank, window.open — Android never sends it: it
 * loads target=_blank in the view and reports window.open as `external`), a link leaving the view, or a scheme not in
 * allowedExternalSchemes. A non-web link leaves an Android view only from the main frame and a person's tap (iOS: any frame).
 */
export type WebNavigationBlockedReason =
  'pin' | 'newWindow' | 'external' | 'scheme';

// ---------------------------------------------------------------------------------------------------------------
// Bundled web folders (web view revision 8; docs/architecture/web-bundled-origin.md)
// ---------------------------------------------------------------------------------------------------------------

/**
 * Where a bundle's files are: `resource` is a relative path to a folder inside the app bundle's resources (iOS: a folder
 * reference, as the shell generator's `resources` key places it; Android: `assets/<resource>/`) — no empty, `.` or `..`
 * segment, resolved strictly inside the resources folder. Only the app's own runtime may register one: a Preview
 * project's runtime gets `invalid-config` (a project never serves the host app's files into its page).
 */
export type WebBundleFolder = {readonly resource: string};

/**
 * The reasons `AstryxWebBundles` answers besides the common ones: `invalid-config` (a name that is not a DNS label, a
 * body or status the handler cannot serve), `not-found` (the folder is not in the app bundle, or a `file` body names no
 * cache file), `no-request` (the request id is unknown, already answered, or its page went away).
 */
export type WebBundlesReason = 'invalid-config' | 'not-found' | 'no-request';

export interface WebBundleRegisterOptions {
  /** The bundle's name and the host of its origin: a DNS label (lower-case letters, digits and hyphens, 1–63 characters, no hyphen at either end). */
  readonly name: string;
  readonly folder: WebBundleFolder;
}

export type WebBundleRegisterResult = AstryxResult<
  {
    /** The bundle's origin, `astryx-bundle://<name>` (Android, when it serves bundles: an https origin on a host that never resolves). */
    readonly origin: string;
    /** Whether this runtime had a bundle of that name already (views mounted from now on get the new folder; live views keep theirs). */
    readonly isReplaced: boolean;
  },
  WebBundlesReason
>;
export type WebBundleRemoveResult = AstryxResult<
  Record<never, never>,
  WebBundlesReason
>;
export type WebBundleRespondResult = AstryxResult<
  Record<never, never>,
  WebBundlesReason
>;

/**
 * A page of a bundle asked the app for bytes: `GET astryx-bundle://<name>/_app<path>?<query>` (the byte route). The
 * app answers with `respond` (and `write`/`end` for a stream); a request not answered within the handler's time bound
 * (30 s) is served 504, and one whose page went away is dropped (`respond` then answers `no-request`).
 */
export interface WebBundleRequest {
  /** Opaque, random, one answer each. */
  readonly requestId: string;
  /** The bundle the page belongs to. */
  readonly name: string;
  /** The path under `/_app`, percent-decoded, starting with `/` (no `..` or empty segments: the handler refused those already). */
  readonly path: string;
  /** The query string as the page sent it (`''` for none), not decoded. */
  readonly query: string;
  /** Whether the request carried a single `Range: bytes=…` header (a media element seeking; `rangeEnd` -1 means to the end). */
  readonly hasRange: boolean;
  readonly rangeStart: number;
  readonly rangeEnd: number;
}

/**
 * How the app answers a request: `text` (UTF-8: JSON, HTML built in JavaScript), `base64` (one binary body), `file`
 * (an `AstryxFiles` cache name of this runtime, streamed from disk with the request's range cut natively — the route for
 * media and big files), or `isStream` (then `write({requestId, base64})` any number of times and `end({requestId})`;
 * nothing is buffered beyond one chunk). There is no size cap of the platform's own.
 */
export type WebBundleBody =
  | {readonly text: string}
  | {readonly base64: string}
  | {readonly file: string}
  | {readonly isStream: true};

export interface WebBundleResponse {
  readonly requestId: string;
  /** Default 200; 206 when `contentRange` is given, or when a `file` body answers a ranged request (the platform cuts it). */
  readonly status?: number;
  /** The body's media type (`application/json`); served with `X-Content-Type-Options: nosniff`. */
  readonly contentType: string;
  readonly body: WebBundleBody;
  /** For a 206 the app cut itself: the bytes `body` carries out of `total`. */
  readonly contentRange?: {
    readonly start: number;
    readonly end: number;
    readonly total: number;
  };
  /** A token (letters, digits, `-` `_` `.`) the page can read from `X-Astryx-Error` on an error status (`not-found`, `upstream-unavailable`). */
  readonly errorCode?: string;
}

/**
 * The shape of `AstryxWebBundles` (what apps program against; `/testing` ships `mockWebBundles()` for it): bundled web
 * folders a web view shows from a private origin (`source={{bundle: {name, path}}}`), and the byte route the page reads
 * the app's own data over (docs/architecture/web-bundled-origin.md). Every call resolves an `AstryxResult`, never
 * rejects. Bundles and requests belong to the runtime that registered them (a Preview project reaches only its own).
 */
export interface AstryxWebBundlesApi extends AstryxCapability {
  /** Declares a bundle: resolves its folder once and answers its origin; re-registering a name replaces it for views mounted afterwards. */
  register(options: WebBundleRegisterOptions): Promise<WebBundleRegisterResult>;
  /** Forgets the bundle (`ok` whether or not it existed); a view already showing it keeps its folder. */
  remove(name: string): Promise<WebBundleRemoveResult>;
  /** Answers a request of the byte route (one answer per request). */
  respond(response: WebBundleResponse): Promise<WebBundleRespondResult>;
  /** Appends a chunk to a streamed answer (`body: {isStream: true}`). */
  write(chunk: {
    readonly requestId: string;
    readonly base64: string;
  }): Promise<WebBundleRespondResult>;
  /** Ends a streamed answer. */
  end(request: {readonly requestId: string}): Promise<WebBundleRespondResult>;
  /** Requests of every bundle this runtime registered (the module's `onRequest` event); the returned function unsubscribes. On a binary without the module nothing is delivered. */
  subscribe(listener: (request: WebBundleRequest) => void): () => void;
  /**
   * Keeps `count` (default 1; no cap of the platform's own — the app chooses) loaded pages of the registered bundle
   * `name` at `path` (default `/index.html`) ready for a `<NativeWebView source={{bundle: {name, path}}} warm />` to
   * adopt (docs/architecture/web-bundled-origin.md "Warm pages"). The pages are parked out of sight in the app's window
   * with a bundle view's hardening and a store that keeps nothing; one is warmed again after each adoption; all are
   * dropped on a memory warning or when the app goes to the background (and warmed again on its return). The returned
   * function releases the pool. A bad name, path or count, an unregistered bundle, or a binary without warm pages
   * (`AstryxWebViewInfo.supports('warmBundle')` false: Android today, older binaries) keeps nothing: every mount
   * then loads its own page, as without `warm`. The app's runtime only (a Preview project keeps none). A runtime's pools
   * go when it does (a reload). AstryxWebBundles version 3 (iOS).
   */
  prewarm(options: WebBundlePrewarmOptions): () => void;
}

/** What `AstryxWebBundles.prewarm` keeps warm. */
export interface WebBundlePrewarmOptions {
  /** A bundle this runtime registered. */
  readonly name: string;
  /** The page a view will open (its `source.bundle.path`); default `/index.html`. */
  readonly path?: string;
  /** How many loaded pages to keep; a whole number, 1 or more. Default 1. */
  readonly count?: number;
}

// ---------------------------------------------------------------------------------------------------------------
// Web sign-in
// ---------------------------------------------------------------------------------------------------------------

export interface AuthSessionRequest {
  /** The sign-in page: https (plain http only to this device, module version 4). */
  readonly url: string;
  /**
   * The scheme the flow redirects to when it finishes (`myapp-auth`, without `://`). Absent or empty: the app's first
   * configured callback scheme (iOS Info.plist `AstryxAuthCallbackSchemes`, else its URL types).
   */
  readonly callbackScheme?: string;
  /**
   * A private browser session that shares no cookies with the person's browser. Default false in the app, true in a
   * Preview project (module version 4). iOS honours it; Android honours it in Chrome's Auth Tab (132+) and not in the
   * Custom Tab fallback, so `features['authSession.prefersEphemeral']` is false there (not guaranteed).
   */
  readonly prefersEphemeral?: boolean;
  /** The calling surface's root tag (useSurfaceRootTag): the session presents over that surface. */
  readonly rootTag?: number;
  /**
   * iOS: `authSession` (default, ASWebAuthenticationSession) or `safariView` (SFSafariViewController: Safari's process,
   * which can present the device's certificates and does not hang with several installed). Android: a Custom Tab.
   */
  readonly presenter?: 'authSession' | 'safariView';
  /** The callback the session waits for on the scheme: its host (`__sso__`) and/or a path prefix (`/done`). */
  readonly callback?: {readonly host?: string; readonly path?: string};
  /** The query parameter carrying the state out and back (default `state`). */
  readonly stateParameter?: string;
  /** Wait for a callback without a state (a named `callback` is required; with the Safari view only Safari can open it). */
  readonly stateless?: boolean;
  /**
   * @platform ios, android — `AstryxPlatformInfo.supports('authSession.followUp')` says whether this binary honours it.
   * (AstryxAuthSession version 5): the one stateless step that follows this sign-in, declared with its destination:
   * `{url: 'https://idp.example.com/cert/', callback: {host: 'cert'}}` (a certificate enrolment; always stateless). `url`
   * is an https origin and path prefix; the follow-up's start URL must sit under it (same scheme, host and port; its
   * path below the prefix at a segment boundary; no userinfo, dot segments, backslashes or a non-canonical port). The
   * consent alert names both steps and that host; after the person allows it (or the origin is trusted) and this sign-in
   * succeeds, one follow-up to that destination starts without asking again, while the "Finishing sign-in" sheet holds
   * the place between the two sheets on iOS (when that sheet leaves, the grant goes with it; Android has no placeholder:
   * the grant lasts 20 seconds and the next start of the runtime uses it up). Its callback host must be one the app lists
   * for stateless callbacks. Engines without consent change nothing.
   */
  readonly followUp?: {
    readonly url: string;
    readonly callback: {readonly host: string};
    readonly stateless?: true;
  };
}

/**
 * Why a sign-in did not finish, beyond the common reasons `AstryxResult` carries (src/result.ts: `no-module`,
 * `cancelled`, `not-allowed` — the person declined a Preview project's consent sheet — and `error`).
 */
export type AuthSessionReason =
  /** Nothing to present from. */
  | 'no-window'
  /** A sign-in is already open. */
  | 'busy'
  /** The URL is not http(s), or the callback scheme is empty or not a URL scheme (`signIn`, `getRedirectUri`). */
  | 'invalid-url'
  /** Android: no activity of the app takes the callback scheme; iOS Safari view: the app does not declare the scheme. */
  | 'scheme-not-registered'
  /** Android: no browser is installed. */
  | 'no-browser'
  /** A Preview project's sign-in URL carries no `state` (at least 16 characters; `createPkce()` gives one). */
  | 'missing-state'
  /** The URL's `redirect_uri`, or the callback, names another runtime's namespace (README: Auth in Preview projects). */
  | 'wrong-project'
  /** The callback's `state` is not the sign-in URL's: it was not this session's (its URL is not handed over). */
  | 'state-mismatch'
  /** The app admits sign-ins only from trusted Preview origins, and this project's is not one. */
  | 'origin-not-trusted'
  /**
   * A Preview project's `redirect_uri` on one of the app's callback schemes is not its own (`redirectUri()`; module
   * version 4), or its callback names no namespace (the provider sent the app's own callback).
   */
  | 'redirect-not-owned';

/** PKCE (RFC 7636) values from the system's secure random generator, plus a `state`. */
export interface AuthSessionPkce {
  /** Keep in the runtime; send with the token request (`code_verifier`). */
  readonly verifier: string;
  /** The sign-in URL's `code_challenge`. */
  readonly challenge: string;
  /** The sign-in URL's `code_challenge_method`. */
  readonly method: 'S256';
  /** The sign-in URL's `state` (checked natively against the callback's). */
  readonly state: string;
}

export type SignInResult = AstryxResult<
  {readonly url: string},
  AuthSessionReason
>;
/** `getRedirectUri`'s result: `invalid-url` is a callback scheme that is not a URL scheme (letters, digits, `+ - .`), as the module answers it. */
export type RedirectUriResult = AstryxResult<
  {readonly uri: string},
  Extract<AuthSessionReason, 'invalid-url'>
>;
export type CreatePkceResult = AstryxResult<{readonly pkce: AuthSessionPkce}>;

/** `getRedirectUri`'s options: the callback scheme (default: the app's first configured one) and a path after the namespace. */
export interface RedirectUriOptions {
  /** The scheme the flow redirects to (`myapp-auth`, without `://`); default: the app's first configured callback scheme. */
  readonly callbackScheme?: string;
  /** A path after the namespace (`github` → `<scheme>://oauth/<namespace>/github`). */
  readonly path?: string;
}

/** The shape of `AstryxWebViewInfo` (what apps program against; `/testing` ships `mockWebViewInfo()` for it). */
export interface AstryxWebViewInfoApi extends AstryxCapability<WebViewFeature> {
  /** Whether this binary's web view has `feature` (by its revision). */
  supports(feature: WebViewFeature): boolean;
}

/** The reasons `AstryxWebSessions` answers besides the common ones. */
export type WebSessionsReason = 'invalid-config';

export interface WebSessionCreateOptions {
  /** Put in the view's store before its page loads: HttpOnly, Secure, session cookies for exactly `domain` (the page's https host). */
  readonly cookies?: readonly WebSessionCookie[];
  /**
   * A store of the view's own that keeps nothing; default true (cookies need it). A view already live with another
   * value follows the README's embedded-sessions paragraph on `isEphemeral` (iOS rebuilds the view; Android refuses).
   */
  readonly isEphemeral?: boolean;
  /** False gives the view's page no web storage (`WebSessionOptions.allowsPageStorage`; web sessions version 2, web view revision 7; `unsupported` on a version-1 module). Default true. */
  readonly allowsPageStorage?: boolean;
  /** Keep every main-frame navigation, redirects included, under this origin and path prefix. */
  readonly pin?: {readonly origin: string; readonly pathPrefix?: string};
}

export type WebSessionCreateResult = AstryxResult<
  {sessionId: string},
  WebSessionsReason
>;
export type WebSessionRemoveResult = AstryxResult<
  Record<never, never>,
  WebSessionsReason
>;

/** The shape of `AstryxWebSessions` (what apps program against; `/testing` ships `mockWebSessions()` for it). */
export interface AstryxWebSessionsApi extends AstryxCapability {
  /** A session for an embedded page: its cookies, store and pin, named by an opaque id (`invalid-config`). */
  create(options: WebSessionCreateOptions): Promise<WebSessionCreateResult>;
  /** Forgets the session (its cookies with it); `ok` whether or not it existed. */
  remove(sessionId: string): Promise<WebSessionRemoveResult>;
}

/** The reason `AstryxWebData` answers besides the common ones: this device has no WebView, or the module was torn down during a reload. */
export type WebDataReason = 'unavailable';

/** How long the runtime's page store lives (`AstryxWebData.setPolicy`). */
export interface WebDataPolicy {
  /**
   * When the last of the runtime's shared-store web views closes, the page store is cleared as `clear()` does — and at
   * the next process start, before any page could show, when the process ended with one still open (a restored backup
   * included). Off by default; the setting lasts for the process; turning it off also forgets a pending start clear.
   * Ephemeral views (a store of their own) neither count nor are touched. The runtime's network cookie jar (`fetch`,
   * `AstryxCookies`) is never cleared (module version 2; version 1 cleared it with the rest).
   */
  readonly clearsWhenLastViewCloses: boolean;
}

/**
 * `clear()`'s answer. From module version 3, in the app's runtime, it also says what of the runtime's network caches it
 * emptied (the explicit clear only; the policy's automatic clear is the web store's alone): `isHttpCacheCleared` — the
 * HTTP cache the app's fetch, XMLHttpRequest and remote images share (iOS the app runtime's own URL cache, AstryxFiles'
 * downloads too; Android React Native's OkHttp cache) holds nothing afterwards, memory and disk; `isImageCacheCleared` —
 * the image caches (iOS React Native's decoded-image memory cache; Android Fresco's memory caches and its disk caches).
 * `false`: a step failed or was still running at the clear's bound (5 s) — call again. `null`: this clear does not cover
 * them here (a Preview project's runtime, whose caches go with its data; or a binary before version 3).
 * docs/architecture/http-cache-policy.md has what each cache consumer does.
 */
export type WebDataClearResult = AstryxResult<
  {isHttpCacheCleared: boolean | null; isImageCacheCleared: boolean | null},
  WebDataReason
>;
export type WebDataPolicyResult = AstryxResult<
  Record<never, never>,
  WebDataReason
>;

/**
 * The shape of `AstryxWebData` (what apps program against; `/testing` ships `mockWebData()` for it): the calling
 * runtime's page store — what its shared-store web views keep (the app's page store, apart from its network cookie
 * jar; a Preview project's own store) — and how long it lives (docs/architecture/web-storage-policy.md).
 */
export interface AstryxWebDataApi extends AstryxCapability {
  /**
   * Empties the runtime's page store now: its cookies, web storage (Local Storage, IndexedDB, the Cache API, service
   * worker registrations) and HTTP cache — and, for the app's runtime, what pages left in the platform's default web
   * store before the page store existed (its storage and cache, on Android its HTTP-auth credentials too; never its
   * cookies). Live web views keep running over the emptied store; ephemeral views are not touched. **The app's network
   * cookie jar is never cleared** (module version 2, web view revision 9, feature `pageProfile`): the app's `fetch` and
   * `AstryxCookies` keep their cookies — so a page view no longer sees them either; a page that needs a cookie gets it
   * through an ephemeral session (`AstryxWebSessions.create({cookies, isEphemeral: true})`). Where this device cannot
   * keep the stores apart (`pageProfile` false) the pages run in the default store with no page storage and the clear
   * spares its cookies. A Preview project's clear is the project's own store, which its `fetch` shares by design.
   * `AstryxStorage`, `AstryxSecureStorage` and `AstryxFiles` have their own clears.
   */
  clear(): Promise<WebDataClearResult>;
  /** Sets how long the page store lives (`WebDataPolicy`); `unavailable` where this device has no WebView. */
  setPolicy(policy: WebDataPolicy): Promise<WebDataPolicyResult>;
}

// ---------------------------------------------------------------------------------------------------------------
// Inert page snapshots (AstryxPageSnapshots; docs/architecture/inert-page-snapshot.md)
// ---------------------------------------------------------------------------------------------------------------

/**
 * What a snapshot pictures: an HTML document, served once as the page. The only source kind. An SVG is pictured by
 * composing it into a page — `<img src="data:image/svg+xml;base64,…">` — never as its own document.
 */
export type PageSnapshotSource = {readonly html: string};

/** An abort signal for a snapshot (the DOM's `AbortSignal` fits). */
export interface PageSnapshotAbortSignal {
  readonly aborted: boolean;
  addEventListener(type: 'abort', listener: () => void): void;
  removeEventListener(type: 'abort', listener: () => void): void;
}

/**
 * The picture's geometry, how long the page may load, and the job's signal. None of these loosens the contract: there is
 * no option for scripts, loads, a base URL, headers or the store.
 */
export interface PageSnapshotOptions {
  /** The layout size in CSS pixels (points on iOS, dp on Android): the page's viewport (a phone's is 390 wide). */
  readonly width: number;
  readonly height: number;
  /** How long the page may load before it is pictured as it stands (ms, > 0); default 2000. */
  readonly timeoutMs?: number;
  /** The canvas under the page, `#rrggbb` (the page's own background draws over it); default `#ffffff`, as a browser's. */
  readonly background?: string;
  /** The picture's longest side in pixels (an output size, not a content limit); default: the layout size × the screen's scale. */
  readonly maxPixels?: number;
  /** Aborting it stops a queued or running snapshot: `{ok: false, reason: 'cancelled'}`, no file left. */
  readonly signal?: PageSnapshotAbortSignal;
}

/**
 * The reasons `AstryxPageSnapshots.capture` answers besides the common ones (`cancelled`: the signal, or an AstryxFiles
 * clear of the namespace during the job; `not-allowed`: a Preview project's runtime): `timeout` — the picture could not
 * be taken within a further `timeoutMs` after the load window (a hung renderer; worth retrying); `unsupported-content` —
 * the engine refused this document (its load failed, or the web content process ended while drawing it; retrying the
 * same content ends the same way); `unavailable` — no WebView here, this device cannot keep the contract, or the module
 * was torn down; `invalid-option` — a source other than `{html}`, a size, time, colour or pixel count out of range (a
 * size above the platform's bitmap limit names that limit).
 */
export type PageSnapshotsReason =
  'timeout' | 'unsupported-content' | 'unavailable' | 'invalid-option';

/**
 * A picture: `file` is the PNG's `file://` URI in the calling runtime's AstryxFiles cache and `name` its cache name
 * (`AstryxFiles.remove(name)`, or `AstryxFiles.clear({prefix: 'page-snapshot-'})`); the same inputs give the same name.
 * `width`/`height` are its pixels. `isBlank`: every pixel is the background (nothing drew).
 */
export type PageSnapshotResult = AstryxResult<
  {file: string; name: string; width: number; height: number; isBlank: boolean},
  PageSnapshotsReason
>;

/**
 * The shape of `AstryxPageSnapshots` (what apps program against; `/testing` ships `mockPageSnapshots()` for it): a
 * picture of an HTML document drawn inert — scripts off, nothing loaded but the `data:` images it carries, a store that
 * keeps nothing, no bridge, client identity, cookies or base URL, the initial load only, one at a time.
 */
export interface AstryxPageSnapshotsApi extends AstryxCapability {
  /**
   * Whether this binary has the module AND this device keeps the inert contract (the native side's word: Android needs
   * WebView's MULTI_PROFILE and request interception). False: `capture` answers `unavailable` (or a common reason).
   */
  isAvailable(): boolean;
  /**
   * Draws `source` offscreen at `width`×`height` and resolves the picture, taken when the page finished loading or at
   * `timeoutMs`, whichever came first. Queued natively, one at a time. The app's runtime only (`not-allowed` in a Preview
   * project). Never rejects.
   */
  capture(
    source: PageSnapshotSource,
    options: PageSnapshotOptions,
  ): Promise<PageSnapshotResult>;
}

export interface AstryxAuthSessionApi extends AstryxCapability {
  /**
   * Opens the system's web sign-in (iOS ASWebAuthenticationSession; Android a Custom Tab with the app's redirect
   * activity) at `request.url` and resolves the callback URL, `cancelled` when the person closes it, or the reason.
   */
  signIn(request: AuthSessionRequest): Promise<SignInResult>;
  /** Closes an open sign-in (it settles `cancelled`). */
  cancel(): void;
  /**
   * The calling runtime's own redirect URI (`<scheme>://oauth/<namespace>[/path]`); every option has a default.
   * `invalid-url`: the callback scheme is not a URL scheme.
   */
  getRedirectUri(options?: RedirectUriOptions): Promise<RedirectUriResult>;
  /** @deprecated Use `getRedirectUri({callbackScheme, path})`. Removed in 0.8.0. */
  redirectUri(
    callbackScheme: string,
    options?: {readonly path?: string},
  ): Promise<RedirectUriResult>;
  /** PKCE (RFC 7636) values from the system's secure random generator, plus a `state`. */
  createPkce(): Promise<CreatePkceResult>;
}
