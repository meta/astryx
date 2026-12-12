// Copyright (c) Meta Platforms, Inc. and affiliates.

// The web package's native handles everywhere without them (web, Jest without a binary): none. The iOS and Android
// files pick the codegen specs.
import type {WebHandles} from './handles';

export const native: WebHandles = {
  WebView: null,
  WebViewCommands: null,
  webViewInfo: null,
  authSession: null,
  webSessions: null,
  webData: null,
  webBundles: null,
  pageSnapshots: null,
};
