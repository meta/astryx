// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * A fake web package for tests of WebView, WebContent, `useWebViewSupports` and `useAuthSession`: the platform's
 * `NativeWebView` as a View recording the props the library hands it (and taking `ref` commands), `AstryxWebViewInfo`
 * with a scripted feature list, and `AstryxAuthSession` with scripted answers. Installed through the platform's
 * `/testing` (test/platformPackages) as what `AstryxPlatform.capability('web')` answers; `restore()` (or the platform's
 * `resetPlatformForTesting()`) puts the real loader back.
 */
import React from 'react';
import {View} from 'react-native';
import type {
  AstryxAuthSessionApi,
  NativeWebViewHandle,
  NativeWebViewProps,
  WebCapabilityModule,
  WebViewFeature,
} from '../platform/src/index';
import {
  restoreCapabilityPackages,
  scriptCapabilityPackage,
} from './platformPackages';

/** The host component name the fake web view renders as. */
export const FAKE_WEB_VIEW = 'FakeWebView';

export interface FakeWebOptions {
  /** Whether the web view is registered (default true). */
  readonly webView?: boolean;
  /** The features `AstryxWebViewInfo.supports` answers true for (default none: an older binary). */
  readonly supports?: readonly WebViewFeature[];
  /** The web view's revision (`AstryxWebViewInfo.version()`, default 3). */
  readonly version?: number | null;
  /** Web sign-in: answers laid over an available session (`isAvailable` true, every call `unsupported`). */
  readonly authSession?: Partial<AstryxAuthSessionApi> | null;
}

export interface FakeWeb {
  /** Every render of the web view double, with the props the library handed it (the latest last). */
  readonly views: NativeWebViewProps[];
  /** Every command the library sent through the view's handle. */
  readonly commands: string[];
  /** Puts the real web loader back. */
  restore(): void;
}

/** Installs the fake web package (see the file comment) and returns its recordings. */
export function fakeWeb({
  webView = true,
  supports = [],
  version = 3,
  authSession = null,
}: FakeWebOptions = {}): FakeWeb {
  const views: NativeWebViewProps[] = [];
  const commands: string[] = [];
  function FakeWebView(props: NativeWebViewProps): React.JSX.Element {
    views.push(props);
    // The handle comes through `ref` (React 19: a prop) or, until 0.2.0, `handleRef`.
    React.useImperativeHandle<NativeWebViewHandle, NativeWebViewHandle>(
      props.ref ?? props.handleRef,
      () => ({
        postMessage: data => commands.push(`postMessage ${data}`),
        reload: () => commands.push('reload'),
      }),
    );
    return <View testID="fake-web-view" {...({webProps: props} as object)} />;
  }
  FakeWebView.displayName = FAKE_WEB_VIEW;
  const session: AstryxAuthSessionApi = {
    isAvailable: () => true,
    version: () => 3,
    signIn: async () => ({ok: false, reason: 'unsupported'}),
    cancel: () => undefined,
    getRedirectUri: async () => ({ok: false, reason: 'unsupported'}),
    redirectUri: async () => ({ok: false, reason: 'unsupported'}),
    createPkce: async () => ({ok: false, reason: 'unsupported'}),
    ...(authSession ?? {}),
  };
  const web: WebCapabilityModule = {
    NativeWebView:
      FakeWebView as unknown as WebCapabilityModule['NativeWebView'],
    WebView: FakeWebView as unknown as WebCapabilityModule['NativeWebView'],
    isNativeWebViewAvailable: () => webView,
    isWebViewAvailable: () => webView,
    AstryxWebViewInfo: {
      isAvailable: () => webView,
      version: () => (webView ? version : null),
      supports: feature => webView && supports.includes(feature),
    },
    AstryxAuthSession:
      authSession === null ? {...session, isAvailable: () => false} : session,
    // Inert page snapshots: absent in the fake (the module's native word is false: apps keep their art).
    AstryxPageSnapshots: {
      isAvailable: () => false,
      version: () => null,
      capture: async () => ({ok: false, reason: 'no-module'}),
    },
    // Bundled web folders: absent in the fake (the web view's `source={{bundle}}` is refused as unsupported here).
    AstryxWebBundles: {
      isAvailable: () => false,
      version: () => null,
      register: async () => ({ok: false, reason: 'no-module'}),
      remove: async () => ({ok: false, reason: 'no-module'}),
      respond: async () => ({ok: false, reason: 'no-module'}),
      write: async () => ({ok: false, reason: 'no-module'}),
      end: async () => ({ok: false, reason: 'no-module'}),
      subscribe: () => () => undefined,
      prewarm: () => () => undefined,
    },
    // Sessions are the platform's own (the library's WebView passes `session` through); this fake offers none.
    AstryxWebSessions: {
      isAvailable: () => false,
      version: () => null,
      create: async () => ({ok: false, reason: 'no-module'}),
      remove: async () => ({ok: false, reason: 'no-module'}),
    },
    // The shared web data is the platform's own too (web view revision 7); this fake has no store to clear.
    AstryxWebData: {
      isAvailable: () => false,
      version: () => null,
      clear: async () => ({ok: false, reason: 'no-module'}),
      setPolicy: async () => ({ok: false, reason: 'no-module'}),
    },
  };
  scriptCapabilityPackage('web', web);
  return {views, commands, restore: restoreCapabilityPackages};
}
