// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The web package's native handles: registered with core's handle registry under `web` (so core's `/testing`
 * `setNativeForTesting` / `mockPlatform` reach them) and read back with any testing override laid over them.
 */
import type {HostComponent, HostInstance} from 'react-native';
import {capabilityHandles, registerCapabilityHandles} from '../host';
import {native} from './native';
import type {NativeProps as WebViewHostProps} from '../specs/web/AstryxWebViewNativeComponent';
import type {Spec as AuthSessionSpec} from '../specs/web/NativeAstryxAuthSession';
import type {Spec as WebViewInfoSpec} from '../specs/web/NativeAstryxWebViewInfo';
import type {Spec as WebSessionsSpec} from '../specs/web/NativeAstryxWebSessions';
import type {Spec as WebDataSpec} from '../specs/web/NativeAstryxWebData';
import type {Spec as WebBundlesSpec} from '../specs/web/NativeAstryxWebBundles';
import type {Spec as PageSnapshotsSpec} from '../specs/web/NativeAstryxPageSnapshots';

export interface NativeWebViewCommands {
  postMessage(view: HostInstance, data: string): void;
  reload(view: HostInstance): void;
}

export interface WebHandles {
  /** The web view (iOS WKWebView, Android WebView) and its postMessage/reload commands. */
  readonly WebView?: HostComponent<WebViewHostProps> | null;
  readonly WebViewCommands?: NativeWebViewCommands | null;
  /** The web view's feature report (its behaviour revision). */
  readonly webViewInfo?: WebViewInfoSpec | null;
  /** The web sign-in TurboModule (iOS ASWebAuthenticationSession, Android Custom Tabs). */
  readonly authSession?: AuthSessionSpec | null;
  /** The web view's session registry (revision 4: AstryxWebSessions). */
  readonly webSessions?: WebSessionsSpec | null;
  /** The runtime's shared web data and its lifetime (AstryxWebData; web view revision 7). */
  readonly webData?: WebDataSpec | null;
  /** Bundled web folders and the byte route (AstryxWebBundles; web view revision 8). */
  readonly webBundles?: WebBundlesSpec | null;
  /** The inert page snapshot (AstryxPageSnapshots, module revision 1). */
  readonly pageSnapshots?: PageSnapshotsSpec | null;
}

registerCapabilityHandles('web', native as Readonly<Record<string, unknown>>);

/** This package's handles, with core's testing override laid over them. */
export function webHandles(): WebHandles {
  return capabilityHandles<WebHandles>('web');
}
