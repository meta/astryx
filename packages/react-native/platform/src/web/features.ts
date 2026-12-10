// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Which AstryxWebView features this binary honours, from the AstryxWebViewInfo module's revision
 * (src/specs/NativeAstryxWebViewInfo.ts): `session` and `hardening` from 2, `userAgent` and `externalNavigation` from 3,
 * `sessionHandle`, `externalSchemes`, `grantsOrigin` and `channelIsolation` from 4, `preventsCapture` from 5 on Android
 * only (iOS accepts the prop and ignores it, so it never claims it), `clientIdentity` (a Preview project's web view
 * presents the project's bound client identity) from 4 on iOS only (Android's WebView remembers client-certificate
 * answers for the whole process, so a project's view there presents none), and `appIdentity` (the app's own view
 * presents the app identity to its pinned origin) from 6 on both, and `pageStorage` (`allowsPageStorage: false`: no web
 * storage for the page) from 7 on both, and `bundledOrigin` (`source={{bundle}}`: a bundled folder from a private origin)
 * from 8 — on iOS by the revision; on Android by the binary's own word, `AstryxWebBundles` at version 2 or later
 * (the version whose Android entry serves the folder from the private origin and answers the byte route; an Android
 * binary at web view revision 8 or 9 with the module at 1, or without it, does not serve bundles and claims nothing) —
 * and `pageProfile` (the app's shared-store page views keep their data apart from the runtime's network cookie jar, so
 * `AstryxWebData` never signs the app's `fetch` out) from 9 on both — also the binary's own word through the module's
 * `pageProfile` constant (false: Android without MULTI_PROFILE, iOS before 17; the fallback), and `linkMenu` (a long-pressed link's menu from
 * `linkMenu`) from 10 on iOS only (Android reports 10 and ignores the prop), `messageOrigin` (the message event's `origin` and
 * `isMainFrame`) from 11 on both, `warmBundle` (a bundle view adopts a warm page of AstryxWebBundles' pool) from 12 on iOS only, and `contentProcessEnd`
 * (`onContentProcessEnded`, `reloadsOnContentProcessEnd`) from 13 on both. `channelIsolation` is also what the binary says of
 * itself (the module's `channelIsolation` constant): an Android WebView without document-start scripts and
 * WebMessageListener runs the channel over the `@JavascriptInterface` bridge, which cannot tell frames apart, and
 * reports false; a binary without the constant leaves the revision rule in charge. Without the module (an older
 * binary, web, Jest) nothing is claimed.
 */
import {Platform} from 'react-native';
import type {WebViewFeature} from '../index';
import type {AstryxWebViewInfoApi} from './types';

export type {AstryxWebViewInfoApi} from './types';
import {moduleVersion} from '../host';
import type {VersionedModule} from '../host';
import {webHandles} from './handles';
import type {Spec as WebViewInfoSpec} from '../specs/web/NativeAstryxWebViewInfo';
import {meetsRevision} from '../revisionEpoch';

const SINCE: Readonly<Record<WebViewFeature, number>> = {
  session: 2,
  hardening: 2,
  userAgent: 3,
  externalNavigation: 3,
  sessionHandle: 4,
  externalSchemes: 4,
  grantsOrigin: 4,
  channelIsolation: 4,
  preventsCapture: 5,
  clientIdentity: 4,
  appIdentity: 6,
  pageStorage: 7,
  bundledOrigin: 8,
  pageProfile: 9,
  linkMenu: 10,
  messageOrigin: 11,
  warmBundle: 12,
  contentProcessEnd: 13,
};

/** Features the binary also answers for itself with a boolean constant of the module (false: the device cannot; true or absent: the revision rule decides). */
const CONSTANT_OF: Partial<
  Record<WebViewFeature, 'channelIsolation' | 'pageProfile'>
> = {channelIsolation: 'channelIsolation', pageProfile: 'pageProfile'};

/** Features only one platform's web view implements (the other accepts the prop and ignores it). */
const ONLY_ON: Partial<Record<WebViewFeature, typeof Platform.OS>> = {
  preventsCapture: 'android',
  clientIdentity: 'ios',
  linkMenu: 'ios',
  warmBundle: 'ios',
};

/** `bundledOrigin` on Android: the AstryxWebBundles module version from which the view serves bundles (its spec's Android entry). */
const ANDROID_BUNDLES_SINCE = 2;

/** A boolean constant of the module, or null when absent or unreadable (an older binary; never throws). */
function booleanConstant(
  info: WebViewInfoSpec | null | undefined,
  name: 'channelIsolation' | 'pageProfile',
): boolean | null {
  if (
    info === null ||
    info === undefined ||
    typeof info.getConstants !== 'function'
  )
    return null;
  try {
    const value = (
      info.getConstants() as Partial<Record<string, unknown>> | null | undefined
    )?.[name];
    return typeof value === 'boolean' ? value : null;
  } catch {
    return null;
  }
}

/**
 * Whether the binary whose info module is `info` has `feature`. `bundles` is the AstryxWebBundles module (its version
 * decides `bundledOrigin` on Android: the view serves bundles from the version its spec's Android entry names).
 */
export function webViewSupports(
  info: WebViewInfoSpec | null | undefined,
  feature: WebViewFeature,
  bundles?: VersionedModule | null,
): boolean {
  const only = ONLY_ON[feature];
  if (only !== undefined && Platform.OS !== only) return false;
  const version = moduleVersion(info ?? null);
  const since = SINCE[feature];
  if (since === undefined || !meetsRevision(version, since)) return false;
  if (feature === 'bundledOrigin' && Platform.OS === 'android') {
    const bundlesVersion = moduleVersion(bundles ?? null);
    if (!meetsRevision(bundlesVersion, ANDROID_BUNDLES_SINCE)) return false;
  }
  // The binary's own word: false where the bridge cannot tell frames apart (Android's channel fallback), or where this
  // device keeps no page store apart from the network jar (Android without MULTI_PROFILE, iOS before 17).
  const constant = CONSTANT_OF[feature];
  return constant === undefined || booleanConstant(info, constant) !== false;
}

/**
 * The web view's behaviour revision and feature probes, for direct use: an `AstryxCapability<WebViewFeature>`
 * (`isAvailable()`: the info module is linked, so `version()` and `supports()` answer for this binary; without it
 * nothing is claimed). Folds into `AstryxPlatformInfo` in a later wave.
 */
export const AstryxWebViewInfo: AstryxWebViewInfoApi = {
  /** Whether the AstryxWebViewInfo module is linked here (the web view's revision can be read). */
  isAvailable: (): boolean => (webHandles().webViewInfo ?? null) !== null,
  /** The web view's behaviour revision (`AstryxWebViewInfo.getConstants().version`), or null without the module. */
  version: (): number | null => moduleVersion(webHandles().webViewInfo ?? null),
  /** Whether this binary's web view has `feature` (by its revision). */
  supports: (feature: WebViewFeature): boolean =>
    webViewSupports(
      webHandles().webViewInfo ?? null,
      feature,
      webHandles().webBundles ?? null,
    ),
};
