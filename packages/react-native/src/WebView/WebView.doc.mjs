// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "WebView",
  displayName: "Web View",
  import: "@astryxdesign/react-native",
  usage: {
    description: "A web page or an HTML string in a native web view: the primitive WebContent is built on.\n\nOn React Native (iOS and Android): this library only: Core and lab have no such component.\n\nNotes:\n- Core has no web view; the contract is this library’s own. WebContent is the inline-document pattern on top of it.\n- The web view comes from a capability engine (the platform package: WKWebView on iOS, WebView on Android). Without one it shows the page’s text for `html` and an Open in browser button for `url`.\n- No navigation chrome, downloads, file uploads or permission prompts. Android draws in software by default; `layerTypeAndroid=\"hardware\"` opts into the GPU.",
  },
  props: [
    {
      name: "html",
      type: "string",
      description: "An HTML document to show (wins over `url`).",
    },
    {
      name: "baseUrl",
      type: "string",
      description: "The origin `html` loads with (http or https), taken only with `grantsOrigin`: then relative links resolve against it and the page gets that origin's cookies and storage. Without `grantsOrigin` the page has an opaque origin and `baseUrl` is not applied (relative links do not resolve).",
    },
    {
      name: "grantsOrigin",
      type: "boolean",
      description: "Grants `html` the origin of `baseUrl`: its cookies and storage, and relative links resolving against it (the platform's web view revision 4). Default false: the page keeps an opaque origin — no cookies or storage of that site, no relative-link resolution. A binary before revision 4 always granted the origin.",
      default: "false",
    },
    {
      name: "url",
      type: "string",
      description: "A web page to load (http or https), when there is no `html`.",
    },
    {
      name: "label",
      type: "string",
      description: "The view's name for screen readers.",
      required: true,
    },
    {
      name: "allowedOrigins",
      type: "string[]",
      description: "Origins (`https://example.com`) whose links open in place; any other link a person follows opens in the system browser. The page's own origin is always allowed.",
    },
    {
      name: "isScrollEnabled",
      type: "boolean",
      description: "Whether the page scrolls inside the view (false: lay it out at its height, from onContentHeight, inside an outer scroll view).",
      default: "true",
    },
    {
      name: "layerTypeAndroid",
      type: "'software' | 'hardware'",
      description: "Android only: `software` (the default) survives screen transitions, where WebView's GPU drawing can fail; `hardware` opts into the GPU for WebGL, hardware video and smooth scrolling. iOS ignores it.",
      default: "'software'",
    },
    {
      name: "session",
      type: "WebSessionProp",
      description: "An embedded page's session, the platform's `WebSessionProp`: `{sessionId}` from `AstryxWebSessions.create(…)` (web\nview revision 4; the cookies never ride as props), or the options — `isEphemeral` (a store of the view's own that\nkeeps nothing on disk), `pin` (main-frame navigations, redirects included, stay under an origin and path prefix;\nothers are cancelled and sent to onNavigationBlocked).",
    },
    {
      name: "applicationNameForUserAgent",
      type: "string",
      description: "Appended to the platform's user agent (`MyApp/1.2`); printable ASCII, else the default is kept and onError fires.",
    },
    {
      name: "userAgent",
      type: "string",
      description: "Replaces the whole user agent (printable ASCII); wins over `applicationNameForUserAgent`.",
    },
    {
      name: "externalNavigation",
      type: "'allow' | 'report' | 'block'",
      description: "Links that would open outside the view (another origin a person follows, mailto/tel, target=_blank, window.open): `allow` (default) opens them; `report` cancels and calls onNavigationBlocked; `block` cancels silently.",
      default: "'allow'",
    },
    {
      name: "onNavigationBlocked",
      type: "(event: WebNavigationBlockedEvent) => void",
      description: "A navigation the view cancelled (`WebNavigationBlockedEvent`: `url`, and `reason` `pin`, `newWindow`, `external`, or `scheme` — a scheme outside the platform web view's `allowedExternalSchemes`, revision 4); open it elsewhere if wanted. One event object, as every event here (React Native's `on<Event>(event)`), the platform's own type.",
    },
    {
      name: "onLoadStart",
      type: "(event: WebLoadStartEvent) => void",
      description: "A page started loading (`WebLoadStartEvent`: `url`).",
    },
    {
      name: "onLoad",
      type: "(event: WebLoadEvent) => void",
      description: "The page finished loading (`WebLoadEvent`: `url`, `title`).",
    },
    {
      name: "onError",
      type: "(failure: NativeWebViewFailure) => void",
      description: "The page did not load: the platform's `NativeWebViewFailure` (`ok: false`, `reason` from the closed `WebContentErrorReason` union — `offline`, `timeout`, `ssl`, `invalid-url`, `invalid-config` (a session, cookie, pin or user agent the view refused; revision 4), `no-native-view` once where the view is absent, `error` — `message`, `url`).",
    },
    {
      name: "onProgress",
      type: "(event: WebProgressEvent) => void",
      description: "0–1 while a page loads (`WebProgressEvent`: `progress`).",
    },
    {
      name: "onContentHeight",
      type: "(event: WebContentHeightEvent) => void",
      description: "The document's height in dp, whenever it changes (`WebContentHeightEvent`: `height`).",
    },
    {
      name: "onMessage",
      type: "(event: WebMessageEvent) => void",
      description: "A string the page sent with `window.astryx.postMessage(text)` (`WebMessageEvent`: `data`).",
    },
    {
      name: "onOpenExternal",
      type: "(event: WebOpenExternalEvent) => void",
      description: "A link the view handed to the system browser (`WebOpenExternalEvent`: `url`).",
    },
    {
      name: "reloadsOnContentProcessEnd",
      type: "boolean",
      description: "Whether the view loads the page again by itself when the page's content process ends (the platform web view's revision 13). Default true (iOS reloaded before; Android loads it in a fresh engine view). False: the view stays empty, so the screen can show its own card, until `ref.reload()` or a new `key`.",
      default: "true",
    },
    {
      name: "onContentProcessEnded",
      type: "(event: WebContentProcessEndedEvent) => void",
      description: "The page's content process ended — a crash, the system reclaiming memory, a page too large to show (`WebContentProcessEndedEvent`: `reason` `terminated`, `crashed`, `killed-for-memory` or `unknown`; `willReload`; `url`). Not a load failure: never `onError`. Revision 13.",
    },
  ],
  examples: [
    {
      label: "A page that scrolls in its box",
      code: `
import {AspectRatio, WebView} from '@astryxdesign/react-native';

<AspectRatio ratio={4 / 3}>
  <WebView label="Release notes" html={PAGE} />
</AspectRatio>
`,
    },
    {
      label: "The page’s events",
      code: `
import {AspectRatio, WebView} from '@astryxdesign/react-native';

<AspectRatio ratio={4 / 3}>
  <WebView
    label="Release notes"
    html={PAGE}
    onLoad={page => note(page.title)}
    onContentHeight={({height}) => note(height)}
  />
</AspectRatio>
`,
    },
  ],
};
