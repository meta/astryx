// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The one script the Astryx web view puts in a page (src/specs/AstryxWebViewNativeComponent.ts): it gives the page
 * `window.astryx.postMessage(string)`, reports the body's height, and takes the colour scheme, the text size and the
 * app's messages from native (`__astryxApply`, `__astryxDeliver`). The native views embed copies of this text
 * (ios/web/AstryxWebBootstrap.mm, android/…/web/AstryxWebBootstrap.kt); bootstrap.test.ts keeps the three equal.
 */
// BEGIN ASTRYX WEB BOOTSTRAP
export const WEB_BOOTSTRAP = `(function () {
  'use strict';
  if (window.astryx) return;
  var handler = window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.astryx;
  var bridge = window.AstryxBridge;
  function send(kind, data) {
    if (handler) handler.postMessage({kind: kind, data: data});
    else if (bridge) bridge.postMessage(JSON.stringify({kind: kind, data: data}));
  }
  var listeners = [];
  Object.defineProperty(window, 'astryx', {
    value: Object.freeze({
      postMessage: function (data) {
        send('message', String(data));
      },
      addListener: function (listener) {
        if (typeof listener !== 'function') throw new TypeError('window.astryx.addListener takes a function');
        listeners.push(listener);
        return function remove() {
          var index = listeners.indexOf(listener);
          if (index >= 0) listeners.splice(index, 1);
        };
      },
    }),
  });
  var lastHeight = -1;
  function reportHeight() {
    var body = document.body;
    if (!body) return;
    var style = window.getComputedStyle(body);
    var height = Math.ceil(body.getBoundingClientRect().bottom + window.scrollY + (parseFloat(style.marginBottom) || 0));
    if (height !== lastHeight) {
      lastHeight = height;
      send('height', String(height));
    }
  }
  function observe() {
    if (!document.querySelector('meta[name="viewport"]') && document.head) {
      var viewport = document.createElement('meta');
      viewport.name = 'viewport';
      viewport.content = 'width=device-width, initial-scale=1';
      document.head.appendChild(viewport);
    }
    reportHeight();
    if (window.ResizeObserver && document.body) new ResizeObserver(reportHeight).observe(document.body);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', observe);
  else observe();
  window.addEventListener('load', reportHeight);
  Object.defineProperty(window, '__astryxApply', {
    value: function (settings) {
      var root = document.documentElement;
      if (settings.colorScheme === 'light' || settings.colorScheme === 'dark') root.style.colorScheme = settings.colorScheme;
      else root.style.removeProperty('color-scheme');
      if (typeof settings.textAdjust === 'string') root.style.webkitTextSizeAdjust = settings.textAdjust;
      reportHeight();
    },
  });
  Object.defineProperty(window, '__astryxDeliver', {
    value: function (data) {
      listeners.slice().forEach(function (listener) {
        try {
          listener(data);
        } catch (error) {
          setTimeout(function () {
            throw error;
          });
        }
      });
      window.dispatchEvent(new MessageEvent('message', {data: data}));
    },
  });
})();
`;
// END ASTRYX WEB BOOTSTRAP
