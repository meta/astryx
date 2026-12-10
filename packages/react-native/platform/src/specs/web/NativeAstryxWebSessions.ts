// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for the web view's session registry (ios/web/AstryxWebSessions.mm; android/…/web/AstryxWebSessionsModule.kt):
 * an embedded page's session — its cookies, a store of its own, and where its main frame may go — handed to native once
 * and named by an opaque `sessionId` that AstryxWebView's `sessionId` prop carries (web view revision 4). The cookie
 * values never ride as view props (Fabric props are readable by every layer that diffs them), are never logged, and live
 * only in memory: a session ends with `remove`, or when the process ends. A session belongs to the runtime that created
 * it (the app's, or one Preview project's); a web view in another runtime that names it gets `invalid-config`. The
 * wrapper is `AstryxWebSessions` in src/web/sessions.ts.
 *
 * Owner: @astryxdesign/react-native. Platforms: iOS, Android. Since: 2026-11-09.
 * Stability: exploration.
 *
 * What it carries: `create`, `remove`; the `create` request's `allowsPageStorage` (web view revision 7: the view's
 * page gets no web storage; an older binary ignores the key and the view keeps storage on). Every method is optional
 * (R3), takes one request object (R4) and resolves `{status: 'ok' | 'error', reason, message}` (R5, R11).
 *
 * Version history: 1 — initial.
 */
import {TurboModuleRegistry} from 'react-native';
import type {TurboModule} from 'react-native';

export type WebSessionCookieInput = {
  name: string;
  value: string;
  domain: string;
  path?: string;
};

export type WebSessionCreateRequest = {
  /** Cookies put in the view's store before its page loads: HttpOnly, Secure, session, for exactly `domain` (the page's https host). */
  cookies?: ReadonlyArray<WebSessionCookieInput>;
  /** A store of the view's own that keeps nothing (default true; cookies need it). */
  isEphemeral?: boolean;
  /** Version 2: false gives the view's page no web storage (AstryxWebView's `allowsPageStorage`); default true. */
  allowsPageStorage?: boolean;
  /** Keep every main-frame navigation, redirects included, under this origin (`https://docs.example.com`). */
  pinnedOrigin?: string;
  /** With pinnedOrigin: the path prefix (`/docs/`); default `/`. */
  pinnedPathPrefix?: string;
};

export type WebSessionCreateResult = {
  /** `ok` or `error` (`invalid-config`: a cookie that is not a plain name and value, cookies without isEphemeral, a pin that is not an https origin). */
  status: string;
  /** For `ok`: the opaque id the web view's `sessionId` names. */
  sessionId: string;
  reason: string;
  message: string;
};

export type WebSessionRemoveRequest = {sessionId: string};

export type WebSessionRemoveResult = {
  /** `ok` (removed, or already gone) or `error`. Views that loaded with it keep their store until they go. */
  status: string;
  reason: string;
  message: string;
};

export interface Spec extends TurboModule {
  /** Spec evolution rules (README): this module's behaviour revision (see the history above). */
  getConstants(): {version: number};
  create?(request: WebSessionCreateRequest): Promise<WebSessionCreateResult>;
  remove?(request: WebSessionRemoveRequest): Promise<WebSessionRemoveResult>;
}

/** This module's behaviour revision, `getConstants().version`: the latest entry of the version history above (contracts.json reads it). */
export const REVISION = 1;

export default TurboModuleRegistry.get<Spec>('AstryxWebSessions');
