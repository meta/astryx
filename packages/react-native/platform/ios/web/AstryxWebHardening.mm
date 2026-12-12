// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The hardening script's iOS copy (src/web/hardening.test.ts compares it with
// src/web/hardening.ts and the Android copy, between the BEGIN and END markers) and WebKit's switches for the same
// features.
//
// WebKit has no public setting for WebRTC: the switches are WKPreferences' private setters and feature flags
// (`_setPeerConnectionEnabled:`, `+[WKPreferences _features]` with `-_setEnabled:forFeature:`), each used only when this
// WebKit responds to it — and only when the app opts in with Info.plist `AstryxWebViewPrivateHardening` = YES
// (private API in a shipped library is an App Store review risk the app takes, not the library; default off). With peer connections off, no frame (a fresh about:blank one included) has RTCPeerConnection,
// whatever the page does; the document-start script covers a WebKit without the switch.
#import "AstryxWebHardening.h"

#import <objc/message.h>

NSString *AstryxWebHardeningSource(void)
{
  // BEGIN ASTRYX WEB HARDENING
  static const char *source = R"JS((function (top) {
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
})(window);)JS";
  // END ASTRYX WEB HARDENING
  return [NSString stringWithUTF8String:source];
}

NSString *AstryxWebPageStorageOffSource(void)
{
  // The page-storage-off script (web view revision 7, `allowsPageStorage` false; src/web/hardening.ts
  // WEB_PAGE_STORAGE_OFF, kept byte for byte by src/web/hardening.test.ts): every frame, at document start.
  // BEGIN ASTRYX WEB PAGE STORAGE OFF
  static const char *source = R"JSPS((function () {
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
})();)JSPS";
  // END ASTRYX WEB PAGE STORAGE OFF
  return [NSString stringWithUTF8String:source];
}

#if ASTRYX_TEST_SEAMS
/**
 * Test-only: the opt-in as a test declares it (a test host has no Info.plist of its own to set); nil = the plist's value.
 * Exists only in the XCTest build (ASTRYX_TEST_SEAMS); an app build has neither the variable nor its setter.
 */
static NSNumber *sPrivateHardeningOverride;

void AstryxWebSetPrivateHardeningForTesting(NSNumber *enabled)
{
  sPrivateHardeningOverride = enabled;
}
#endif

BOOL AstryxWebPrivateHardeningEnabled(void)
{
#if ASTRYX_TEST_SEAMS
  if (sPrivateHardeningOverride != nil) return sPrivateHardeningOverride.boolValue;
#endif
  id value = NSBundle.mainBundle.infoDictionary[@"AstryxWebViewPrivateHardening"];
  return [value isKindOfClass:NSNumber.class] && [value boolValue];
}

NSArray<NSString *> *AstryxWebHardenPreferences(WKPreferences *preferences)
{
  NSMutableArray<NSString *> *off = [NSMutableArray array];
  if (!AstryxWebPrivateHardeningEnabled()) return off;
  for (NSString *name in @[ @"_setPeerConnectionEnabled:", @"_setMediaDevicesEnabled:", @"_setMediaStreamEnabled:", @"_setDNSPrefetchingEnabled:" ]) {
    SEL selector = NSSelectorFromString(name);
    if ([preferences respondsToSelector:selector]) {
      ((void (*)(id, SEL, BOOL))objc_msgSend)(preferences, selector, NO);
      [off addObject:name];
    }
  }
  // Feature flags (iOS 16+): any WebRTC, peer connection or media device feature, and link preconnect (a TCP connection
  // to a page-named host that no CSP covers).
  SEL features = NSSelectorFromString(@"_features");
  SEL setEnabled = NSSelectorFromString(@"_setEnabled:forFeature:");
  if ([WKPreferences respondsToSelector:features] && [preferences respondsToSelector:setEnabled]) {
    NSArray *all = ((NSArray * (*)(id, SEL))objc_msgSend)(WKPreferences.class, features);
    for (id feature in all) {
      NSString *key = [feature respondsToSelector:NSSelectorFromString(@"key")] ? [feature valueForKey:@"key"] : nil;
      // A key named `…Disabled` is a negative switch: leave it alone.
      if (![key isKindOfClass:NSString.class] || [key hasSuffix:@"Disabled"]) continue;
      if ([key containsString:@"PeerConnection"] || [key hasPrefix:@"WebRTC"] || [key containsString:@"MediaDevices"] || [key isEqualToString:@"MediaStreamEnabled"] || [key containsString:@"Preconnect"]) {
        ((void (*)(id, SEL, BOOL, id))objc_msgSend)(preferences, setEnabled, NO, feature);
        [off addObject:key];
      }
    }
  }
  return off;
}
