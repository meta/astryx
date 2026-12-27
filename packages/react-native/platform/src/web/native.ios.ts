// Copyright (c) Meta Platforms, Inc. and affiliates.

// The web package's native handles on iOS: the web view with its commands and its feature report.
import WebView, {
  Commands as WebViewCommands,
} from '../specs/web/AstryxWebViewNativeComponent';
import webViewInfo from '../specs/web/NativeAstryxWebViewInfo';
import webSessions from '../specs/web/NativeAstryxWebSessions';
import webData from '../specs/web/NativeAstryxWebData';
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
