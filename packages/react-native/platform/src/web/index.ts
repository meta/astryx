// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `@astryxdesign/react-native/web`: the web view (`NativeWebView`, its feature report `AstryxWebViewInfo`, its session
 * registry `AstryxWebSessions`, the runtime's shared web data `AstryxWebData`, its bundled folders `AstryxWebBundles`).
 * Its types live in core (`@astryxdesign/react-native`), and the library reaches it through
 * `AstryxPlatform.capability('web')`. Opting its native code in (the config plugin's `capabilities`, or the Podfile
 * helper and the Gradle property) adds WebKit on iOS.
 */
export {AstryxWebViewInfo} from './features';
export {AstryxWebSessions} from './sessions';
export {AstryxWebData} from './webData';
export {AstryxWebBundles} from './webBundles';
export type {
  AstryxWebSessionsApi,
  WebSessionCreateOptions,
  WebSessionCreateResult,
  WebSessionRemoveResult,
  WebSessionsReason,
} from './sessions';
export type {
  AstryxWebDataApi,
  WebDataClearResult,
  WebDataPolicy,
  WebDataPolicyResult,
  WebDataReason,
} from './webData';
export type {
  AstryxWebBundlesApi,
  WebBundleBody,
  WebBundleFolder,
  WebBundleRegisterOptions,
  WebBundleRegisterResult,
  WebBundleRemoveResult,
  WebBundleRequest,
  WebBundleRespondResult,
  WebBundleResponse,
  WebBundleSource,
  WebBundlesReason,
} from './webBundles';
export type {AstryxWebViewInfoApi} from './features';
export {isNativeWebViewAvailable, NativeWebView} from './NativeWebView';
export type {WebCapabilityModule} from '../index';
export type {
  LinkMatch,
  LinkMenu,
  LinkMenuAction,
  LinkMenuActionEvent,
  NativeWebViewFailure,
  NativeWebViewHandle,
  NativeWebViewProps,
  NativeWebViewSource,
  WebContentProcessEndedEvent,
  WebContentProcessEndReason,
  WebNavigationBlockedEvent,
  WebViewFeature,
} from '../index';

// The whole entry, checked against core's `WebCapabilityModule` (what `AstryxPlatform.capability('web')` answers).
import {AstryxWebViewInfo} from './features';
import {AstryxWebSessions} from './sessions';
import {AstryxWebData} from './webData';
import {AstryxWebBundles} from './webBundles';
import {isNativeWebViewAvailable, NativeWebView} from './NativeWebView';
import type {WebCapabilityModule} from '../index';

export default {
  AstryxWebViewInfo,
  AstryxWebSessions,
  AstryxWebData,
  AstryxWebBundles,
  NativeWebView,
  isNativeWebViewAvailable,
} satisfies WebCapabilityModule;
