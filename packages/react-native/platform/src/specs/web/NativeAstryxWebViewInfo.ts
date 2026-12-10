// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for the web view's feature report (ios/web/AstryxWebViewInfo.mm; android/…/web/AstryxWebViewInfoModule.kt):
 * a constant-only TurboModule whose `version` is the AstryxWebView component's behaviour revision in this binary, so
 * JavaScript can tell which web view props the native side honours without probing (src/web/features.ts).
 *
 * Version history: 1 — initial.
 * Owner: @astryxdesign/react-native. Platforms: iOS, Android. Since: 2026-11-09. Stability:
 * exploration.
 */
import {TurboModuleRegistry} from 'react-native';
import type {TurboModule} from 'react-native';

export interface Spec extends TurboModule {
  getConstants(): {
    version: number;
    /** Whether `window.astryx.addListener` cannot be forged by a cross-origin frame in this binary (Android: false on a WebView without document-start scripts and WebMessageListener). Absent before the constant shipped. */
    channelIsolation?: boolean;
    /** Revision 9: whether this device keeps the app's page store apart from its network cookie jar (Android: WebView MULTI_PROFILE; iOS: 17 and later). False: the fallback (no page storage, the shared jar never cleared). Absent before revision 9. */
    pageProfile?: boolean;
  };
}

/** This module's behaviour revision, `getConstants().version`: the latest entry of the version history above (contracts.json reads it). */
export const REVISION = 1;

export default TurboModuleRegistry.get<Spec>('AstryxWebViewInfo');
