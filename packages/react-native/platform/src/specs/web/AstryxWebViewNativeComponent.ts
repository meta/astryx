// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for AstryxWebView: an Astryx-owned web view (iOS WKWebView in ios/web/AstryxWebView.mm,
 * Android android.webkit.WebView in android/…/web/AstryxWebView.kt) behind the library's `webContent` capability.
 *
 * It renders an HTML string (`html`, with `baseUrl` as its origin) or a URL (`url`; `html` wins when both are set).
 * Safe defaults: no file or content access, no pop-up windows, no geolocation, mixed content blocked, no JavaScript
 * injection besides the one documented channel: a fixed bootstrap script that gives the page
 * `window.astryx.postMessage(string)` (to JavaScript: `onWebMessage`) and dispatches the app's `postMessage` command to
 * the page as a `message` event on `window` (`event.data`, a string). The same bootstrap reports the document's height
 * (`onWebContentHeight`, dp) for auto-sizing and applies `textScale` (`-webkit-text-size-adjust` on iOS; Android's
 * `textZoom`). `colorScheme` sets the page's light or dark mode (iOS: the view's interface style, which drives
 * `prefers-color-scheme`; Android 10+: the CSS `color-scheme` the bootstrap sets, plus algorithmic darkening off).
 *
 * Navigation: the first load and any main-frame navigation to an origin in `allowedOrigins` (or the `baseUrl`/`url`
 * origin) stays in the view; any other main-frame navigation a person starts (a link, a form) is cancelled and opened
 * in the system browser, reported as `onWebOpenExternal`. Subresources and frames follow the page's own rules. In a
 * Preview project's runtime a link leaving the view goes through the project's Linking gate (http(s), mailto:, tel:,
 * sms:, each after the person confirms; anything else is dropped) and `onWebOpenExternal` fires only once it opened.
 * External links (version 3): `externalNavigation`.
 * Message origin (revision 11, both platforms): `onWebMessage` carries `origin` and `isMainFrame` from the engine (see
 * `WebMessageEvent`); a host that wants defence in depth checks both.
 * Link menu (revision 10; src/web/linkMenu.ts has the rules): `linkMenu` is JSON (`LinkMenuHostJSON`: `{title: 'href'|'none',
 * actions: [{id, title, image?, icon?, destructive?, match?: {schemes?, hosts?, pathPrefix?}}]}`). With it, a long press on
 * a link whose scheme is http, https, mailto, tel or sms shows the actions whose `match` fits, in order, under the link
 * (or no title); choosing one sends `onWebLinkMenuAction` (`id`, `href`) and opens nothing. No preview of the link is
 * shown or loaded (iOS: the view's link previews are on only while a link menu is set, and the menu's preview provider is
 * nil). No match, a malformed value or none: no menu (the default). A Preview project's view ignores it. iOS; Android
 * accepts the prop and ignores it (it reports 10 and does not claim `linkMenu`).
 * User agent (version 3): `applicationNameForUserAgent` (appended) or `userAgent` (replaced); AstryxWebViewInfo
 * reports the revision (src/specs/NativeAstryxWebViewInfo.ts).
 * Bundled origin (revision 8; docs/architecture/web-bundled-origin.md): `bundleName` names a folder the view's runtime
 * registered with AstryxWebBundles; the page `bundlePath` (default `/index.html`) and every file it names load from
 * `astryx-bundle://<name>/` through the platform's scheme handler — a store that keeps nothing, a content rule list and
 * the navigation policy that let nothing reach a network, no cookies, credentials or client certificate; `/_app/` requests
 * go to the app over AstryxWebBundles' byte route. `html`, `url`, `baseUrl`, `grantsOrigin`, `ephemeral` and
 * `allowedOrigins` are ignored with it; session cookies refuse the load (`invalid-config`).
 * Embedded sessions (version 2): `sessionCookies` puts HttpOnly, Secure, host-only session cookies in the view's store
 * before the page loads; `ephemeral` gives the view a data store of its own that keeps nothing on disk; `pinnedOrigin`
 * and `pinnedPathPrefix` keep every main-frame navigation, redirects included, under one origin and path (others are
 * cancelled and reported as `onWebNavigationBlocked`). Page scripts stay under the web view's hardening (no WebRTC,
 * no preconnect).
 * Events are direct; distances dp; progress 0–1.
 *
 * Owner: @astryxdesign/react-native. Platforms: iOS, Android. Since: 2026-11-07. Stability:
 * lab.
 * Version history: 1 — initial.
 */
import type * as React from 'react';
import {codegenNativeCommands, codegenNativeComponent} from 'react-native';
import type {CodegenTypes, HostComponent, ViewProps} from 'react-native';

export type WebLoadEvent = Readonly<{url: string; title: string}>;
export type WebErrorEvent = Readonly<{
  url: string;
  reason: string;
  message: string;
}>;
export type WebProgressEvent = Readonly<{progress: CodegenTypes.Double}>;
export type WebHeightEvent = Readonly<{height: CodegenTypes.Double}>;
/**
 * Revision 11: `origin` is the sending frame's serialized origin (`scheme://host[:port]`, `null` for an opaque origin) and
 * `isMainFrame` whether it was the page's main frame — both from the engine (WebKit's `WKScriptMessage.frameInfo`, Android's
 * WebMessageListener source origin and main-frame flag), never from the page's data, so a host can check them itself
 * beside the platform's own rule (main frame, the page's origin). Android's legacy `@JavascriptInterface` bridge (no
 * `channelIsolation`; the interface is in every frame) cannot tell frames apart: it reports the sender as unknown —
 * `origin: "null"`, `isMainFrame: false` — so a strict host drops those messages rather than trust a guess.
 */
export type WebMessageEvent = Readonly<{
  data: string;
  origin: string;
  isMainFrame: boolean;
}>;
export type WebUrlEvent = Readonly<{url: string}>;
/** `reason`: `pin` (outside pinnedOrigin/pinnedPathPrefix), `newWindow` (target=_blank, window.open — Android never sends it: it loads target=_blank in the view and reports window.open as `external`), `external` (a link the view would open outside itself), `scheme` (a non-web scheme outside allowedExternalSchemes; revision 4). A non-web link leaves an Android view only from the main frame and a person's tap (iOS: any frame). */
export type WebBlockedEvent = Readonly<{url: string; reason: string}>;
/** Revision 10: a link menu action was chosen (`id`) on the link `href`. */
export type WebLinkMenuActionEvent = Readonly<{id: string; href: string}>;
/** Revision 13: the page's content process ended — `reason` (`terminated`, `crashed`, `killed-for-memory`), whether the view reloads by itself, the page's URL. */
export type WebContentProcessEndedEvent = Readonly<{
  url: string;
  reason: string;
  willReload: boolean;
}>;
export type WebSessionCookie = Readonly<{
  name: string;
  value: string;
  domain: string;
  path?: string;
}>;

export interface NativeProps extends ViewProps {
  html?: string;
  baseUrl?: string;
  url?: string;
  /** Origins (`https://example.com`) whose main-frame navigations stay in the view. */
  allowedOrigins?: ReadonlyArray<string>;
  /** `light`, `dark` or `system`. */
  colorScheme?: CodegenTypes.WithDefault<string, 'system'>;
  /** The text size as a multiple of the default (React Native's fontScale). */
  textScale?: CodegenTypes.WithDefault<CodegenTypes.Double, 1>;
  /** Whether the view scrolls itself (false: the page is laid out at its full height inside a scroll view). */
  scrollEnabled?: CodegenTypes.WithDefault<boolean, true>;
  /**
   * `software` (default; keeps WebView's drawing intact inside screen-transition layers, where its GPU functor can fail) or
   * `hardware` (the GPU path: WebGL, hardware video, smooth scrolling). iOS ignores it. @platform android
   */
  layerTypeAndroid?: CodegenTypes.WithDefault<string, 'software'>;
  /**
   * Cookies set in this view's store before the page loads, each HttpOnly (page scripts never read them), Secure and a
   * session cookie, for exactly `domain` (no subdomains), which must be the page's host (https). Never logged.
   */
  sessionCookies?: ReadonlyArray<WebSessionCookie>;
  /**
   * A data store of this view's own (iOS: a non-persistent store, nothing on disk; Android: a throwaway profile that
   * Chromium writes to the app's private storage while the view lives — its cookies, web storage and HTTP cache are
   * deleted when the view goes, and the profile itself at the next start). Fixed at the first render.
   */
  ephemeral?: CodegenTypes.WithDefault<boolean, false>;
  /** Revision 4: a session registered with AstryxWebSessions.create (its cookies, ephemeral store and pin); wins over the flat session props. */
  sessionId?: string;
  /** Revision 4: with `html`, the page gets `baseUrl`'s web origin only when this is true (else an opaque origin). */
  grantsOrigin?: CodegenTypes.WithDefault<boolean, false>;
  /** Revision 4: non-web schemes a person's link may open outside the view (lower case); absent or empty: mailto, tel, sms. */
  allowedExternalSchemes?: ReadonlyArray<string>;
  /**
   * The caller's empty `allowedExternalSchemes` — no external scheme at all (codegen cannot tell an
   * empty array from an absent one). Revision 6: an older binary ignores it and keeps the default schemes.
   */
  noExternalSchemes?: CodegenTypes.WithDefault<boolean, false>;
  /**
   * Android: while the view is in a window, that window is FLAG_SECURE (no screenshots, screen recordings or recents
   * image; counted, so several such views share it). iOS ignores it (no equivalent for a view). Since web view revision 5.
   */
  preventsCapture?: CodegenTypes.WithDefault<boolean, false>;
  /**
   * Revision 7: false gives the page no web storage — no `localStorage`/`sessionStorage` (Android: WebView's DOM storage
   * setting off; iOS: a document-start script), no IndexedDB, Cache API or service workers (a document-start script in
   * every frame on both), and the HTTP cache is not read for its loads (Android `LOAD_NO_CACHE`; iOS the main request
   * ignores the local cache). What the load still writes to the store's HTTP cache goes when the view does (revision 9).
   * A change reloads the page. An older binary ignores it.
   */
  allowsPageStorage?: CodegenTypes.WithDefault<boolean, true>;
  /** Pins main-frame navigations (redirects included) to this origin; any other is cancelled and sent to onWebNavigationBlocked. */
  pinnedOrigin?: string;
  /** With pinnedOrigin: the path prefix main-frame navigations must stay under (`/docs/`); default `/`. */
  pinnedPathPrefix?: string;
  /**
   * Revision 8: a bundled folder this view's runtime registered with AstryxWebBundles (its name is the host of
   * `astryx-bundle://<name>/`); the page and its files load from it with no network. Wins over `html` and `url`. An older
   * binary ignores it (the seam refuses first).
   */
  bundleName?: string;
  /** Revision 8: with `bundleName`, the page's path and query under the origin (`/index.html?id=…`); default `/index.html`. */
  bundlePath?: string;
  /**
   * Revision 12 (iOS): with `bundleName`, adopt a loaded page of the bundle's warm pool (AstryxWebBundles `prewarm`) on
   * mount; with none ready, load as usual. Android accepts it and ignores it.
   */
  warm?: boolean;
  /**
   * Appended to the platform's user agent (`MyApp/1.2`): iOS WKWebViewConfiguration.applicationNameForUserAgent, Android
   * the default user agent plus a space and this. Printable ASCII only (no CR or LF), else the view keeps the default
   * and reports onWebError.
   */
  applicationNameForUserAgent?: string;
  /** Replaces the whole user agent (iOS customUserAgent, Android userAgentString); the same rule. Wins over the appended name. */
  userAgent?: string;
  /**
   * Links the view would open outside itself (another origin a person follows, a non-web scheme, target=_blank,
   * window.open): `allow` (default) opens them; `report` opens nothing and sends onWebNavigationBlocked (`newWindow` or
   * `external`); `block` opens nothing and sends nothing.
   */
  externalNavigation?: CodegenTypes.WithDefault<string, 'allow'>;
  /**
   * Revision 10: the link long-press menu as JSON (src/web/linkMenu.ts `linkMenuHostValue`); absent or empty: no link menu
   * and link previews off. An older binary ignores it. iOS; Android ignores it.
   */
  linkMenu?: string;
  /**
   * Revision 13: whether the view loads the page again by itself when its content process ends (true, the default: iOS
   * in the same view; Android in a fresh WebView). False: the view stays empty until the `reload` command or a remount. An older
   * binary ignores it.
   */
  reloadsOnContentProcessEnd?: CodegenTypes.WithDefault<boolean, true>;
  onWebLoadStart?: CodegenTypes.DirectEventHandler<WebUrlEvent>;
  onWebLoad?: CodegenTypes.DirectEventHandler<WebLoadEvent>;
  onWebError?: CodegenTypes.DirectEventHandler<WebErrorEvent>;
  onWebProgress?: CodegenTypes.DirectEventHandler<WebProgressEvent>;
  onWebContentHeight?: CodegenTypes.DirectEventHandler<WebHeightEvent>;
  onWebMessage?: CodegenTypes.DirectEventHandler<WebMessageEvent>;
  onWebOpenExternal?: CodegenTypes.DirectEventHandler<WebUrlEvent>;
  /** A main-frame navigation outside the pin, cancelled (the caller may open it elsewhere). */
  onWebNavigationBlocked?: CodegenTypes.DirectEventHandler<WebBlockedEvent>;
  /** Revision 10: a `linkMenu` action was chosen on a long-pressed link. */
  onWebLinkMenuAction?: CodegenTypes.DirectEventHandler<WebLinkMenuActionEvent>;
  /** Revision 13: the page's content process ended (not a load failure: never onWebError). */
  onWebContentProcessEnded?: CodegenTypes.DirectEventHandler<WebContentProcessEndedEvent>;
}

type NativeWebViewType = HostComponent<NativeProps>;

interface NativeCommands {
  /** Delivers `data` to the page: its `window.astryx.addListener` listeners (revision 4) and a `message` event on `window`. */
  postMessage: (
    viewRef: React.ElementRef<NativeWebViewType>,
    data: string,
  ) => void;
  /** Loads the page again; after the content process ended without a reload (revision 13), loads it afresh (Android: in a fresh WebView). */
  reload: (viewRef: React.ElementRef<NativeWebViewType>) => void;
}

export const Commands: NativeCommands = codegenNativeCommands<NativeCommands>({
  supportedCommands: ['postMessage', 'reload'],
});

/** This view's behaviour revision: the latest entry of the version history above (contracts.json reads it; the native revision tables agree). */
export const REVISION = 1;

export default codegenNativeComponent<NativeProps>(
  'AstryxWebView',
) as NativeWebViewType;
