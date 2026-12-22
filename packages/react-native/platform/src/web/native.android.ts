// Copyright (c) Meta Platforms, Inc. and affiliates.

// The web package's native handles on Android: the web view with its commands and its feature report.
import WebView, {
  Commands as WebViewCommands,
} from '../specs/web/AstryxWebViewNativeComponent';
import webViewInfo from '../specs/web/NativeAstryxWebViewInfo';
import webSessions from '../specs/web/NativeAstryxWebSessions';
import webData from '../specs/web/NativeAstryxWebData';
// Bundled web folders: the Android module is planned (docs/architecture/web-bundled-origin.md); null until it ships.
import webBundles from '../specs/web/NativeAstryxWebBundles';
import type {WebHandles} from './handles';

export const native: WebHandles = {
  WebView,
  WebViewCommands,
  webViewInfo: webViewInfo ?? null,
  webSessions: webSessions ?? null,
  webData: webData ?? null,
  webBundles: webBundles ?? null,
};
