// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `@astryxdesign/react-native/web`: the web view (`NativeWebView`, its feature report `AstryxWebViewInfo`, its session
 * registry `AstryxWebSessions`, the runtime's shared web data `AstryxWebData`, its bundled folders `AstryxWebBundles`, its inert page snapshots `AstryxPageSnapshots`) and web sign-in (`AstryxAuthSession`). Opting its native code in (the config plugin's `capabilities`, or the Podfile helper and the Gradle property) adds the sign-in redirect activity
 * and the browser queries on Android, and WebKit on iOS (AuthenticationServices and SafariServices load at the first
 * sign-in, not at launch); its types live in
 * core (`@astryxdesign/react-native`), and the library reaches it through `AstryxPlatform.capability('web')`. The sign-in follow-up joins
 * `AstryxAuthSession` here.
 */
export {AstryxAuthSession} from './authSession';
export {AstryxWebViewInfo} from './features';
export {AstryxWebSessions} from './sessions';
export {AstryxWebData} from './webData';
export {AstryxWebBundles} from './webBundles';
export {AstryxPageSnapshots} from './pageSnapshots';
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
export type {
  AstryxPageSnapshotsApi,
  PageSnapshotAbortSignal,
  PageSnapshotOptions,
  PageSnapshotResult,
  PageSnapshotSource,
  PageSnapshotsReason,
} from './pageSnapshots';
export type {AstryxWebViewInfoApi} from './features';
export {
  isNativeWebViewAvailable,
  isWebViewAvailable,
  NativeWebView,
} from './NativeWebView';
/** @deprecated Use `NativeWebView` (the view's name since the `Native*` rename). Removed in 0.2.0. */
export {NativeWebView as WebView} from './NativeWebView';
export type {WebCapabilityModule} from '../index';
export type {
  AstryxAuthSessionApi,
  AuthSessionReason,
  CreatePkceResult,
  LinkMatch,
  LinkMenu,
  LinkMenuAction,
  LinkMenuActionEvent,
  NativeWebViewFailure,
  NativeWebViewHandle,
  NativeWebViewProps,
  NativeWebViewSource,
  RedirectUriResult,
  SignInResult,
  WebContentProcessEndedEvent,
  WebContentProcessEndReason,
  WebNavigationBlockedEvent,
  WebViewFeature,
} from '../index';

// The whole entry, checked against core's `WebCapabilityModule` (what `AstryxPlatform.capability('web')` answers).
import {AstryxAuthSession} from './authSession';
import {AstryxWebViewInfo} from './features';
import {AstryxWebSessions} from './sessions';
import {AstryxWebData} from './webData';
import {AstryxWebBundles} from './webBundles';
import {AstryxPageSnapshots} from './pageSnapshots';
import {
  isNativeWebViewAvailable,
  isWebViewAvailable,
  NativeWebView,
} from './NativeWebView';
import type {WebCapabilityModule} from '../index';

export default {
  AstryxAuthSession,
  AstryxWebViewInfo,
  AstryxWebSessions,
  AstryxWebData,
  AstryxWebBundles,
  AstryxPageSnapshots,
  NativeWebView,
  WebView: NativeWebView,
  isNativeWebViewAvailable,
  isWebViewAvailable,
} satisfies WebCapabilityModule;
