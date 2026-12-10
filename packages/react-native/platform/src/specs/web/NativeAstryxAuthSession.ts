// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for the web sign-in TurboModule: iOS ASWebAuthenticationSession
 * (ios/web/AstryxAuthSession.mm), Android a Custom Tab (AndroidX Browser) with a redirect activity
 * (android/…/web/AstryxAuthSessionModule.kt, AstryxAuthRedirectActivity.kt). The JavaScript API is the library's
 * `authSession` capability (`useAuthSession()`), built in src/capabilities.tsx.
 *
 * `start` opens `url` in the system's sign-in browser and settles when the browser reaches `callbackScheme://…`
 * (`{status: 'success', url}`), when the person closes it (`cancelled`), or with `{status: 'unavailable' | 'failed',
 * reason, message}`. Reasons: `no-window` (nothing to present from), `busy` (a session is open), `invalid-url`,
 * `scheme-not-registered` (Android: no activity in this app handles the callback scheme; iOS with the Safari view: the
 * scheme is not one the app declares; see README), `no-browser`
 * (Android: no browser installed), `missing-state` (a Preview project's sign-in URL carries no `state`),
 * `wrong-project` (the URL's `redirect_uri`, or the callback, names another runtime's namespace), `state-mismatch` (the
 * callback's `state` is not the sign-in URL's; the callback URL is not handed over), `not-allowed` (the person declined
 * the consent sheet), `origin-not-trusted` (the app admits only trusted Preview origins), `redirect-not-owned` (a
 * project's `redirect_uri` on the app's scheme is not its own; version 4), `error` (the platform's
 * failure, in `message`). Never rejects.
 *
 * Routing (version 2; README "Auth in Preview projects"): the callback reaches only the runtime that started the
 * session. `getRedirectUri` gives the runtime's own redirect URI (`<scheme>://oauth/<namespace>[/path]`), `createPkce`
 * a PKCE verifier, its S256 challenge and a state from the system's secure random generator.
 *
 * Presentation and fixed callbacks (version 3; README "SSO in Preview (generic)"): `presenter: 'safariView'` shows the
 * page in SFSafariViewController (in the app, but Safari's process: it can present the device's certificates, and it
 * does not hang where several client certificates are installed, as ASWebAuthenticationSession can). Its callback
 * arrives as a URL the app is opened with, on a scheme the app declares (Info.plist `AstryxAuthCallbackSchemes`, else
 * its CFBundleURLTypes), and the app hands it over (`AstryxAuthSession handleOpenURL:sourceApplication:` from the scene
 * delegate). `callbackHost` / `callbackPath` name the callback the session waits for (`__sso__`, `/done`). One session
 * is in flight across the host. The sign-in URL's state parameter (`stateParameter`, default `state`) is wrapped with a
 * host nonce and checked on the callback, which then carries the caller's own value again; a callback with another
 * state, host or path is dropped, never routed. `stateless` waits without a state (a callback that carries none) and,
 * with the Safari view, accepts only a callback that Safari's view service opened.
 *
 * Version history: 1 — initial.
 * Owner: @astryxdesign/react-native. Platforms: iOS, Android. Since: 2026-11-07. Stability:
 * exploration.
 */
import {TurboModuleRegistry} from 'react-native';
import type {TurboModule} from 'react-native';

export type AuthStartRequest = {
  url: string;
  /**
   * The scheme the sign-in flow redirects to when it finishes (`myapp-auth`, without `://`). Empty: the app's first
   * configured callback scheme. With the Safari view it must be one of the app's configured schemes.
   */
  callbackScheme?: string;
  /** `authSession` (default: ASWebAuthenticationSession on iOS) or `safariView` (SFSafariViewController). Android: a Custom Tab either way. */
  presenter?: string;
  /** The callback's host the session waits for (`__sso__`, `cert`); any host when absent. */
  callbackHost?: string;
  /** A path prefix the callback must have (`/done`); any path when absent. */
  callbackPath?: string;
  /** The query parameter carrying the state in the sign-in URL and back in the callback; default `state`. */
  stateParameter?: string;
  /** Wait for a callback that carries no state (with the Safari view: only one opened by Safari's view service). */
  stateless?: boolean;
  /**
   * iOS: a private session that shares no cookies with Safari. Default: false in the app's runtime, true in a Preview
   * project's (version 4). Android: ignored (Custom Tabs share the browser's; `AstryxPlatformInfo.features` says so).
   */
  prefersEphemeral?: boolean;
  /**
   * Version 5: the host of the one stateless follow-up this sign-in declares (`cert`). Its consent alert names both
   * steps and the follow-up's destination host (`followUpURL`); once allowed and this sign-in succeeds, the follow-up
   * (`stateless` with that `callbackHost`, its URL under `followUpURL`, the same runtime, once, within 20 seconds — on
   * iOS while the placeholder sheet between the two is up) starts without a second alert. The host must be one the app
   * lists for stateless callbacks (iOS Info.plist `AstryxAuthStatelessCallbackHosts`, Android the redirect activity's
   * `statelessCallbackHosts` meta-data; `not-allowed`). @platform ios, android (AstryxPlatformInfo
   * `authSession.followUp` says whether this binary honours it).
   */
  followUpCallbackHost?: string;
  /** Version 5: the follow-up waits without a state (the only kind supported; must be true with followUpCallbackHost). */
  followUpStateless?: boolean;
  /**
   * Version 5: the follow-up's destination, an https origin + path prefix (required with followUpCallbackHost):
   * the alert names its host and the follow-up's start URL must sit under it (Addendum 2's URL rules).
   */
  followUpURL?: string;
  /** The calling surface's root tag (useSurfaceRootTag): the session presents over that surface. */
  rootTag?: number;
};

export type AuthStartResult = {
  /** `success`, `cancelled`, `unavailable` or `failed`. */
  status: string;
  /** For `success`: the callback URL with its query (the code or token the flow returned). */
  url: string;
  reason: string;
  message: string;
};

export type AuthRedirectRequest = {
  /** The app's callback scheme (`myapp-auth`); empty: the first configured one. */
  callbackScheme: string;
  /** An optional path after the namespace (`/github`). */
  path?: string;
};

export type AuthRedirectResult = {
  /** `ok` or `error`. */
  status: string;
  /** `<callbackScheme>://oauth/<namespace>[/path]`. */
  uri: string;
  /** The calling runtime's namespace (`app`, or `preview-…` in a Preview project). */
  namespace: string;
  reason: string;
  message: string;
};

export type AuthPkceRequest = {
  /** Reserved; pass `{}`. */
  detail?: boolean;
};

export type AuthPkceResult = {
  /** `ok` or `error`. */
  status: string;
  /** 43 base64url characters (32 random bytes): keep it in the runtime and send it with the token request. */
  verifier: string;
  /** base64url(SHA-256(verifier)): the sign-in URL's `code_challenge`. */
  challenge: string;
  /** `S256`: the sign-in URL's `code_challenge_method`. */
  method: string;
  /** 22 base64url characters (16 random bytes) for the sign-in URL's `state`. */
  state: string;
  reason: string;
  message: string;
};

export interface Spec extends TurboModule {
  getConstants(): {version: number};
  isSupported?(): boolean;
  start?(request: AuthStartRequest): Promise<AuthStartResult>;
  /** Closes an open session (iOS); it settles `cancelled`. */
  cancel?(): void;
  getRedirectUri?(request: AuthRedirectRequest): Promise<AuthRedirectResult>;
  createPkce?(request: AuthPkceRequest): Promise<AuthPkceResult>;
}

/** This module's behaviour revision, `getConstants().version`: the latest entry of the version history above (contracts.json reads it). */
export const REVISION = 1;

export default TurboModuleRegistry.get<Spec>('AstryxAuthSession');
