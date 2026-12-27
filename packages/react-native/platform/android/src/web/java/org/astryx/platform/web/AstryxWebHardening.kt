// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The hardening script's Android copy (src/web/hardening.ts explains it;
// src/web/hardening.test.ts compares the copies between the BEGIN and END markers). Android's WebView has no setting
// that turns WebRTC off, so this document-start script, injected into every frame
// (WebViewCompat.addDocumentStartJavaScript with "*"), is the layer here; AstryxWebViewManager.kt also denies every
// media capture permission request.
package org.astryx.platform.web

internal object AstryxWebHardening {
  /**
   * Whether page JavaScript may run in a web view: always in the app's own runtime; in a namespaced runtime's only where
   * the WebView injects this script at document start in every frame. Without that (an old WebView), the script could
   * only run at page start, after the page's own script and in no frame, so WebRTC would be unguarded: the project's
   * web views run with JavaScript off instead.
   */
  fun scriptsAllowed(project: Boolean, documentStartScripts: Boolean): Boolean = !project || documentStartScripts

  /**
   * Whether the page channel can tell frames apart (the `channelIsolation` feature, reported by AstryxWebViewInfoModule
   * and used by the view): only with document-start scripts and WebMessageListener, where `window.astryx` is installed
   * per frame by WebView itself. The `@JavascriptInterface` fallback is one object every frame reaches, so a cross-origin
   * frame could post as the page; the feature is not claimed there.
   */
  fun channelIsolation(documentStartScripts: Boolean, webMessageListener: Boolean): Boolean = documentStartScripts && webMessageListener

  /** `channelIsolation` for this device's WebView (the two androidx.webkit features; false when WebView cannot say). */
  fun channelIsolationHere(): Boolean =
      runCatching {
        channelIsolation(
            androidx.webkit.WebViewFeature.isFeatureSupported(androidx.webkit.WebViewFeature.DOCUMENT_START_SCRIPT),
            androidx.webkit.WebViewFeature.isFeatureSupported(androidx.webkit.WebViewFeature.WEB_MESSAGE_LISTENER))
      }.getOrDefault(false)

  /**
   * Why a bundle view (`source={{bundle}}`, revision 8) loads nothing on this device, as `(reason, message)`, or null
   * when it may load: the page channel must tell frames apart (`channelIsolation`) — a bundle's page frames other users'
   * content, and over the `@JavascriptInterface` bridge every frame reaches the one channel object — and this binary's
   * view must serve bundles at all (`servesBundles`: true since the private origin is served; the rule stays for a build that turns it off). The channel
   * rule comes first and stays once bundles are served (docs/architecture/web-bundled-origin.md, Android plan step D).
   */
  fun bundleViewRefusal(channelIsolation: Boolean, servesBundles: Boolean): Pair<String, String>? =
      when {
        !channelIsolation -> "unsupported" to BUNDLE_NEEDS_CHANNEL_ISOLATION_MESSAGE
        !servesBundles -> "unsupported" to BUNDLE_NOT_SERVED_MESSAGE
        else -> null
      }

  const val BUNDLE_NEEDS_CHANNEL_ISOLATION_MESSAGE =
      "A bundled web folder needs a page channel that tells frames apart (feature channelIsolation); this device's WebView runs the channel over a bridge every frame can reach, so nothing loads."

  const val BUNDLE_NOT_SERVED_MESSAGE = "Bundled web folders are not served by this binary's web view (feature bundledOrigin)."

  const val SCRIPTS_OFF_MESSAGE =
      "JavaScript is off in this project's web views: this device's WebView cannot run the app's safety script before page scripts."

  /**
   * Android, ephemeral views only (document start, every frame): the Cache API and service workers are hidden — the
   * window's `caches` and the Navigator prototype's `serviceWorker` accessor removed, as in a browser without them.
   * Both are stores a page keeps on purpose, and WebView kept the Cache API's files after the profile's web storage was
   * deleted (measured, AstryxEmbedSession.kt). Best effort, not a boundary: a Web Worker still has `caches`, and a frame
   * the script does not reach keeps both; what such a page stores is bounded by the profile's deletion at the next
   * start (AstryxEphemeralProfiles).
   */
  const val EPHEMERAL_SOURCE = """(function () {
  'use strict';
  function strip(win) {
    try {
      if (!win || win.__astryxEphemeral) return;
      Object.defineProperty(win, '__astryxEphemeral', {value: true});
    } catch (error) {
      return;
    }
    try { delete win.caches; } catch (error) {}
    try { Object.defineProperty(win, 'caches', {value: undefined, writable: false, configurable: false}); } catch (error) {}
    try { if (win.Window && win.Window.prototype) delete win.Window.prototype.caches; } catch (error) {}
    try { if (win.Navigator && win.Navigator.prototype) delete win.Navigator.prototype.serviceWorker; } catch (error) {}
    try { Object.defineProperty(win.navigator, 'serviceWorker', {value: undefined, writable: false, configurable: false}); } catch (error) {}
  }
  strip(window);
})();"""

  // BEGIN ASTRYX WEB HARDENING
  const val SOURCE = """(function (top) {
  'use strict';
  var names = ['RTCPeerConnection', 'webkitRTCPeerConnection', 'RTCDataChannel', 'RTCRtpTransceiver', 'RTCRtpSender', 'RTCRtpReceiver', 'RTCIceCandidate', 'RTCIceTransport', 'RTCDtlsTransport', 'RTCSctpTransport', 'RTCSessionDescription', 'RTCCertificate', 'RTCDTMFSender', 'RTCEncodedAudioFrame', 'RTCEncodedVideoFrame', 'RTCRtpScriptTransform', 'RTCTrackEvent', 'RTCPeerConnectionIceEvent', 'RTCDataChannelEvent'];
  var MARK = '__astryxHardened';
  function define(target, name, value) {
    try {
      Object.defineProperty(target, name, {value: value, writable: false, configurable: false});
    } catch (error) {}
  }
  // A frame's window: WebRTC and media capture removed, and the same done to every frame it gets (its own prototypes
  // patched too, so a frame inside it is covered). A cross-origin window throws on access and is skipped: it gets its
  // own copy of this script from the platform.
  function harden(win) {
    try {
      if (!win || win[MARK]) return;
      define(win, MARK, true);
    } catch (error) {
      return;
    }
    for (var i = 0; i < names.length; i++) define(win, names[i], undefined);
    try {
      var nav = win.navigator;
      define(nav, 'mediaDevices', undefined);
      define(nav, 'getUserMedia', undefined);
      define(nav, 'webkitGetUserMedia', undefined);
    } catch (error) {}
    patchRealm(win);
  }
  function sweep(win) {
    try {
      var frames = win.frames;
      for (var i = 0; i < frames.length; i++) {
        try {
          harden(frames[i]);
          sweep(frames[i]);
        } catch (error) {}
      }
    } catch (error) {}
  }
  // <link rel=preconnect> opens a TCP connection to the host it names as soon as it is in the document (no CSP covers
  // it): the token is taken out of a link before it is inserted, and out of markup before it is parsed.
  var PRECONNECT = /(^|\s)preconnect(\s|$)/i;
  function neutralize(node) {
    try {
      if (!node || typeof node !== 'object') return;
      var links = [];
      if (node.nodeType === 1 && String(node.nodeName).toUpperCase() === 'LINK') links.push(node);
      if (typeof node.querySelectorAll === 'function') {
        var found = node.querySelectorAll('link[rel]');
        for (var i = 0; i < found.length; i++) links.push(found[i]);
      }
      for (var j = 0; j < links.length; j++) {
        var rel = links[j].getAttribute('rel') || '';
        if (PRECONNECT.test(rel)) links[j].setAttribute('rel', rel.replace(/(^|\s)preconnect(?=\s|$)/gi, '$1blocked-preconnect'));
      }
    } catch (error) {}
  }
  function cleanMarkup(value) {
    if (typeof value !== 'string') return value;
    return value.replace(/<link\b[^>]*>/gi, function (tag) { return tag.replace(/preconnect/gi, 'blocked-preconnect'); });
  }
  var MARKUP = {insertAdjacentHTML: 1, write: 1, writeln: 1, setHTMLUnsafe: 1, execCommand: 1};
  function wrapMethod(proto, name, win) {
    try {
      var original = proto && proto[name];
      if (typeof original !== 'function') return;
      define(proto, name, function () {
        var args = Array.prototype.slice.call(arguments);
        for (var i = 0; i < args.length; i++) args[i] = MARKUP[name] ? cleanMarkup(args[i]) : (neutralize(args[i]), args[i]);
        var result = original.apply(this, args);
        sweep(win);
        return result;
      });
    } catch (error) {}
  }
  function wrapSetter(proto, name, win) {
    try {
      var descriptor = proto && Object.getOwnPropertyDescriptor(proto, name);
      if (!descriptor || !descriptor.set) return;
      Object.defineProperty(proto, name, {
        configurable: false,
        enumerable: descriptor.enumerable,
        get: descriptor.get,
        set: function (value) {
          descriptor.set.call(this, cleanMarkup(value));
          sweep(win);
        },
      });
    } catch (error) {}
  }
  function wrapGetter(proto, name, toWindow) {
    try {
      var descriptor = proto && Object.getOwnPropertyDescriptor(proto, name);
      if (!descriptor || !descriptor.get) return;
      Object.defineProperty(proto, name, {
        configurable: false,
        enumerable: descriptor.enumerable,
        get: function () {
          var value = descriptor.get.call(this);
          try {
            if (value) harden(toWindow(value));
          } catch (error) {}
          return value;
        },
      });
    } catch (error) {}
  }
  function patchRealm(win) {
    try {
      var node = win.Node && win.Node.prototype;
      var element = win.Element && win.Element.prototype;
      var methods = ['appendChild', 'insertBefore', 'replaceChild'];
      for (var i = 0; i < methods.length; i++) wrapMethod(node, methods[i], win);
      var elementMethods = ['append', 'prepend', 'before', 'after', 'replaceWith', 'replaceChildren', 'insertAdjacentElement', 'insertAdjacentHTML'];
      for (var j = 0; j < elementMethods.length; j++) {
        wrapMethod(element, elementMethods[j], win);
        wrapMethod(win.Document && win.Document.prototype, elementMethods[j], win);
        wrapMethod(win.DocumentFragment && win.DocumentFragment.prototype, elementMethods[j], win);
      }
      wrapSetter(element, 'innerHTML', win);
      wrapSetter(element, 'outerHTML', win);
      wrapSetter(win.ShadowRoot && win.ShadowRoot.prototype, 'innerHTML', win);
      wrapMethod(win.Document && win.Document.prototype, 'write', win);
      wrapMethod(win.Document && win.Document.prototype, 'writeln', win);
      // The other ways a node or markup gets into a document (each would leave a new frame's window unhardened until
      // the observer runs, after the page's synchronous code): a Range, the unsanitized HTML setters, editing commands.
      wrapMethod(win.Range && win.Range.prototype, 'insertNode', win);
      wrapMethod(win.Range && win.Range.prototype, 'surroundContents', win);
      wrapMethod(element, 'setHTMLUnsafe', win);
      wrapMethod(win.ShadowRoot && win.ShadowRoot.prototype, 'setHTMLUnsafe', win);
      wrapMethod(win.Document && win.Document.prototype, 'execCommand', win);
      // Elements that hold a browsing context: <iframe>, <object data>, a <frame> in a frameset.
      var holders = ['HTMLIFrameElement', 'HTMLObjectElement', 'HTMLFrameElement'];
      for (var h = 0; h < holders.length; h++) {
        var holder = win[holders[h]];
        if (!holder) continue;
        wrapGetter(holder.prototype, 'contentWindow', function (value) { return value; });
        wrapGetter(holder.prototype, 'contentDocument', function (value) { return value.defaultView; });
      }
      // Page code that runs inside an insertion, before the wrappers above sweep: an about:blank frame's load event
      // (dispatched while the frame is inserted; a capturing listener on the document runs before the frame's own) and
      // custom element reactions (their callbacks sweep first). A custom element's constructor run by an upgrade
      // inside an insertion is not covered (README, residual risk).
      try {
        win.document.addEventListener('load', function () { sweep(win); }, true);
      } catch (error) {}
      try {
        var registry = win.CustomElementRegistry && win.CustomElementRegistry.prototype;
        var originalDefine = registry && registry.define;
        if (typeof originalDefine === 'function') {
          define(registry, 'define', function (name, constructor, options) {
            try {
              var proto = constructor && constructor.prototype;
              var callbacks = ['connectedCallback', 'disconnectedCallback', 'adoptedCallback', 'attributeChangedCallback', 'connectedMoveCallback'];
              for (var c = 0; c < callbacks.length; c++) {
                (function (callback) {
                  var original = proto && proto[callback];
                  if (typeof original === 'function') {
                    proto[callback] = function () {
                      sweep(win);
                      return original.apply(this, arguments);
                    };
                  }
                })(callbacks[c]);
              }
            } catch (error) {}
            return originalDefine.call(this, name, constructor, options);
          });
        }
      } catch (error) {}
      // Frames the parser inserts: the parser runs a microtask checkpoint before the page's next script.
      if (win.MutationObserver && win.document) {
        new win.MutationObserver(function (records) {
          for (var r = 0; r < records.length; r++) {
            if (records[r].type === 'attributes') neutralize(records[r].target);
            var added = records[r].addedNodes || [];
            for (var a = 0; a < added.length; a++) neutralize(added[a]);
          }
          sweep(win);
        }).observe(win.document, {childList: true, subtree: true, attributes: true, attributeFilter: ['rel']});
        neutralize(win.document);
      }
    } catch (error) {}
  }
  harden(top);
  // No DNS prefetching of the page's links.
  try {
    var meta = top.document.createElement('meta');
    meta.httpEquiv = 'x-dns-prefetch-control';
    meta.content = 'off';
    (top.document.head || top.document.documentElement).appendChild(meta);
  } catch (error) {}
})(window);"""
  // END ASTRYX WEB HARDENING

  /**
   * The page-storage-off script (web view revision 7, `allowsPageStorage` false; src/web/hardening.ts
   * WEB_PAGE_STORAGE_OFF, kept byte for byte by src/web/hardening.test.ts): every frame, at document start, beside
   * WebView's DOM storage setting off (AstryxWebView.setUp). Best effort (a Worker keeps its own globals), bounded by the
   * store's lifetime.
   */
  // BEGIN ASTRYX WEB PAGE STORAGE OFF
  const val PAGE_STORAGE_OFF_SOURCE = """(function () {
  'use strict';
  var names = ['localStorage', 'sessionStorage', 'indexedDB', 'caches'];
  var MARK = '__astryxNoPageStorage';
  function define(target, name) {
    try { delete target[name]; } catch (error) {}
    try { Object.defineProperty(target, name, {value: undefined, writable: false, configurable: false}); } catch (error) {}
  }
  function off(win) {
    try {
      if (!win || win[MARK]) return;
      Object.defineProperty(win, MARK, {value: true});
    } catch (error) {
      return;
    }
    for (var i = 0; i < names.length; i++) {
      define(win, names[i]);
      try { if (win.Window && win.Window.prototype) define(win.Window.prototype, names[i]); } catch (error) {}
    }
    try { if (win.Navigator && win.Navigator.prototype) define(win.Navigator.prototype, 'serviceWorker'); } catch (error) {}
    try { if (win.navigator) define(win.navigator, 'serviceWorker'); } catch (error) {}
  }
  off(window);
})();"""
  // END ASTRYX WEB PAGE STORAGE OFF
}
