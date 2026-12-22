// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The network block of a bundle view on Android (docs/architecture/web-bundled-origin.md
// §7, step C; the iOS twin is the WKContentRuleList + navigation policy in ios/web/AstryxWebView.mm): a view that shows
// a bundled web folder (`source={{bundle}}`) must let nothing reach a network from any frame, worker or media element,
// and must load nothing until the block is in place. Pure rules here (JVM: AstryxWebBundleGuardTest); AstryxWebView
// installs them: `WebSettings.blockNetworkLoads` under everything, `shouldInterceptRequest` answering every request the
// rule blocks with an empty 403 (never null, so Chromium never goes to the network for it), `shouldOverrideUrlLoading`
// cancelling every main-frame navigation outside the bundle origin (reported `pin`, as iOS), and a document-start
// script in every frame that removes the network primitives interception does not see (WebSocket; EventSource and
// sendBeacon for good measure — their requests are intercepted too). WebRTC is the hardening script's. Step A adds the
// bundle origin itself (`bundleHost`): until then no request is allowed, which is also what a bundle view does today
// (it loads nothing: AstryxWebHardening.bundleViewRefusal).
package org.astryx.platform.web

internal object AstryxWebBundleGuard {
  /** What the guard says of one request. */
  enum class Verdict {
    /** The bundle's own origin: serve it (step A), never the network. */
    SERVE,
    /** `about:`, `blob:` and `data:` in a subframe: a page-made document, no network. */
    ALLOW,
    /** Everything else: an empty 403 from `shouldInterceptRequest`; a main-frame navigation is cancelled and reported `pin`. */
    BLOCK,
  }

  /** The schemes a bundle page's documents may use besides its own origin (subframes only; a main frame to one is cancelled). */
  private val PAGE_MADE_SCHEMES = setOf("about", "blob", "data")

  /**
   * The verdict for a request of `scheme` to `host` from a bundle view whose origin is `https://<bundleHost>` (null
   * until step A serves one): the bundle origin is served; `about:`/`blob:`/`data:` are page-made documents and load
   * in subframes; every other scheme — `http`, `https` to another host, `ws`, `wss`, `ftp`, `file`, `content`, an
   * unknown one — is blocked. `mainFrame`: a main-frame navigation to a page-made scheme is blocked too (iOS cancels it
   * and reports `pin`: a top-level opaque-origin document inherits nothing vetted).
   */
  fun verdict(scheme: String?, host: String?, mainFrame: Boolean, bundleHost: String?): Verdict {
    val s = scheme?.lowercase().orEmpty()
    if (s == "https" && bundleHost != null && host != null && host.equals(bundleHost, ignoreCase = true)) return Verdict.SERVE
    if (s in PAGE_MADE_SCHEMES) return if (mainFrame) Verdict.BLOCK else Verdict.ALLOW
    return Verdict.BLOCK
  }

  /** Whether `scheme` names a network the block must never let a bundle view reach (the rule list iOS compiles). */
  fun isNetworkScheme(scheme: String?): Boolean = scheme?.lowercase() in setOf("http", "https", "ws", "wss", "ftp", "file")

  /** The message a bundle view reports when its block could not be installed (fail closed: it loads nothing). */
  const val BLOCK_NOT_INSTALLED_MESSAGE =
      "The bundled page's network block could not be installed on this device's WebView, so nothing loads."

  /**
   * Document start, every frame of a bundle view: the network primitives `shouldInterceptRequest` never sees are
   * removed — `WebSocket` (a handshake is not a resource request), and `EventSource` and `navigator.sendBeacon` (their
   * requests are intercepted, so this is belt and braces). As the hardening script, the same object is stripped from
   * the window and its prototype chain; a frame the script does not reach (a script-made about:blank child) keeps
   * them, which the CSP of step A's served HTML covers (`connect-src 'self'`).
   */
  const val NETWORK_OFF_SOURCE = """(function () {
  'use strict';
  function strip(win) {
    try {
      if (!win || win.__astryxBundleNetworkOff) return;
      Object.defineProperty(win, '__astryxBundleNetworkOff', {value: true});
    } catch (error) {
      return;
    }
    ['WebSocket', 'EventSource'].forEach(function (name) {
      try { delete win[name]; } catch (error) {}
      try { Object.defineProperty(win, name, {value: undefined, writable: false, configurable: false}); } catch (error) {}
    });
    try { if (win.Navigator && win.Navigator.prototype) delete win.Navigator.prototype.sendBeacon; } catch (error) {}
    try { Object.defineProperty(win.navigator, 'sendBeacon', {value: undefined, writable: false, configurable: false}); } catch (error) {}
  }
  strip(window);
})();"""
}
