// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "WebContent",
  displayName: "Web Content",
  import: "@astryxdesign/react-native",
  usage: {
    description: "An inline document: an HTML string or a web page as tall as its content, with loading and failure states. Built on WebView, the primitive.\n\nOn React Native (iOS and Android): this library only: Core and lab have no such component.\n\nNotes:\n- Core has no web content component; the contract is this library’s own. It is the inline-document pattern on WebView, the primitive.\n- The web view comes from a capability engine (the platform package: WKWebView on iOS, WebView on Android). Without one (Jest, web, an app without the package) WebContent shows the page’s text for `html` and an Open in browser button for `url`.\n- Android: the page’s `prefers-color-scheme` follows the app’s theme rather than the Astryx mode (the root’s CSS `color-scheme` does follow it); on a WebView older than AndroidX WebKit’s document-start scripts, messages from frames cannot be told from the page’s own.\n- No navigation chrome (back, forward, address), no downloads, no file uploads, no permission prompts (camera, location): links to other origins open in the system browser.\n- Android draws the page in software by default: WebView’s GPU drawing crashed inside a screen transition on the emulator. `layerTypeAndroid=\"hardware\"` opts into the GPU (WebGL, hardware video, smooth scrolling).",
  },
  props: [
    {
      name: "html",
      type: "string",
      description: "An HTML document or fragment to show (wins over `url`).",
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
      description: "The content's name for screen readers.",
      required: true,
    },
    {
      name: "height",
      type: "'auto' | 'fill'",
      description: "`auto`: as tall as the page, inside the screen's scroll view (the page does not scroll itself); `fill`: the space the parent gives, and the page scrolls.",
      default: "'auto'",
    },
    {
      name: "allowedOrigins",
      type: "string[]",
      description: "Origins (`https://example.com`) whose links open in place; any other link a person follows opens in the system browser. The page's own origin is always allowed.",
    },
    {
      name: "layerTypeAndroid",
      type: "'software' | 'hardware'",
      description: "Android only: `software` (the default) survives screen transitions, where WebView's GPU drawing can fail; `hardware` opts into the GPU for WebGL, hardware video and smooth scrolling. iOS ignores it.",
      default: "'software'",
    },
    {
      name: "onMessage",
      type: "(event: WebMessageEvent) => void",
      description: "A string the page sent with `window.astryx.postMessage(text)` (`WebMessageEvent`: `data`). One event object, as every event here (React Native's `on<Event>(event)`), the platform's own type.",
    },
    {
      name: "onLoad",
      type: "(event: WebLoadEvent) => void",
      description: "The page finished loading (`WebLoadEvent`: `url`, `title`).",
    },
    {
      name: "onError",
      type: "(failure: NativeWebViewFailure) => void",
      description: "The page did not load: the platform's `NativeWebViewFailure` (`ok: false`, `reason` from the closed `WebContentErrorReason` union — `offline`, `timeout`, `ssl`, `invalid-url`, `invalid-config` (revision 4), `no-native-view`, `error` — `message`, `url`); the failure line and Try again show.",
    },
    {
      name: "onOpenExternal",
      type: "(event: WebOpenExternalEvent) => void",
      description: "A link the content handed to the system browser (`WebOpenExternalEvent`: `url`).",
    },
  ],
  examples: [
    {
      label: "An HTML artifact",
      code: `
import {WebContent} from '@astryxdesign/react-native';

<WebContent
  label="Trip budget"
  html={"<style>body{font-family:system-ui,-apple-system,sans-serif}</style><h1>Trip budget</h1><p>Three nights in Lisbon for two, flights booked.</p><ul><li>Stay — 540</li><li>Food — 300</li><li>Trams and trains — 60</li></ul><p><a href=\\"https://en.wikipedia.org/wiki/Lisbon\\">About Lisbon</a></p>"}
/>
`,
    },
    {
      label: "Messages between the app and the page",
      code: `
import {Button, VStack, WebContent} from '@astryxdesign/react-native';

<VStack gap={3}>
  <WebContent
    label="Message demo"
    html={CHANNEL}
    ref={content}
    onMessage={({data}) => setHeard(data)}
  />
  <Button
    label="Send to the page"
    variant="secondary"
    onClick={() => content.current?.postMessage("Hello from the app")}
  />
</VStack>
`,
    },
  ],
};
