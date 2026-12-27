// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The web view in this subtree: the web capability's `NativeWebView` (iOS WKWebView, Android WebView with the
 * safe defaults and the one message channel; `source={{uri}}`, `ref`, one-object events), reached with
 * `AstryxPlatform.capability('web')` (`@astryxdesign/react-native/web`; without its native code it
 * answers not-linked). `useNativeWebView()` answers null — WebView and WebContent then show their fallback (the page's
 * text for `html`, a link out for `url`) — where its view is not registered (not opted in; Jest, the web, an
 * older binary) and under the provider's `isPlatformEnabled={false}`. `useWebViewSupports(feature)` asks the package's
 * `AstryxWebViewInfo` whether the view honours a feature.
 */
import React from 'react';
import {AstryxPlatform} from '../../../platform/src/platform';
import type {
  NativeWebViewProps,
  WebCapabilityModule,
  WebViewFeature,
} from '../../../platform/src/index';
import {probe, usePlatformEnabled} from './context';

/** The web capability's module, or null (its native code not opted in). */
export function webPackage(): WebCapabilityModule | null {
  return AstryxPlatform.capability('web');
}

/**
 * Whether the web capability's view is registered in this binary — the loader's null-safe form of the platform's own
 * `isNativeWebViewAvailable()` (`./web`), which keeps that name.
 */
export function webViewAvailable(): boolean {
  const web = webPackage();
  return web !== null && probe(() => web.isNativeWebViewAvailable());
}

/** The platform's `NativeWebView` when it can render here, else null (WebView's and WebContent's fallback). */
export function useNativeWebView(): React.ComponentType<NativeWebViewProps> | null {
  const isPlatformEnabled = usePlatformEnabled();
  return React.useMemo(() => {
    if (!isPlatformEnabled || !webViewAvailable()) {
      return null;
    }
    return webPackage()?.NativeWebView ?? null;
  }, [isPlatformEnabled]);
}

/**
 * Whether the web view in effect honours `feature` (`session`, `userAgent`, `hardening`, `externalNavigation`): false
 * without a web view, or with one that cannot tell (an older platform binary).
 */
export function useWebViewSupports(feature: WebViewFeature): boolean {
  const isPlatformEnabled = usePlatformEnabled();
  return React.useMemo(() => {
    if (!isPlatformEnabled || !webViewAvailable()) {
      return false;
    }
    const web = webPackage();
    return web !== null && probe(() => web.AstryxWebViewInfo.supports(feature));
  }, [isPlatformEnabled, feature]);
}
