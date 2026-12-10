// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `useAuthSession()`: web sign-in (iOS ASWebAuthenticationSession or SFSafariViewController, Android Custom Tabs)
 * through the web capability's `AstryxAuthSession`, reached with `AstryxPlatform.capability('web')` so an app
 * that did not opt in the web capability's native code (`@astryxdesign/react-native/web`) gets none of it. The hook adds what a
 * component needs over the object: the provider's `isPlatformEnabled` switch (`isAvailable` false, every call
 * `no-module`), and the calling surface's root tag, filled into `signIn` when the request has none, so the session
 * presents over this surface (the project host's second runtime presents over itself). Every method resolves the
 * platform's `AstryxResult` and never rejects.
 */
import React from 'react';
import {AstryxPlatform} from '../../../platform/src/platform';
import {fail} from '../../../platform/src/result';
import type {
  AstryxAuthSessionApi,
  AuthSessionReason,
  AuthSessionRequest,
  CreatePkceResult,
  RedirectUriOptions,
  RedirectUriResult,
  SignInResult,
} from '../../../platform/src/index';
import type {AuthSessionResult} from './types';
import {useSurfaceRootTag} from '../surface';
import {probe, usePlatformEnabled} from './context';

export interface AuthSession {
  /** The web capability's native code is opted in, its module linked and the platform on: false means every call resolves `no-module`. */
  readonly isAvailable: boolean;
  /** Opens the system's sign-in browser at `request.url`; the surface's root tag is filled in when the request has none. */
  signIn(request: AuthSessionRequest): Promise<SignInResult>;
  /** Closes an open sign-in (it settles `cancelled`). */
  cancel(): void;
  /** This runtime's own redirect URI (`<scheme>://oauth/<namespace>[/path]`; the scheme defaults to the app's first configured one). */
  getRedirectUri(options?: RedirectUriOptions): Promise<RedirectUriResult>;
  /** @deprecated Use `getRedirectUri({callbackScheme, path})`. Removed in 0.2.0. */
  redirectUri(
    callbackScheme: string,
    options?: {readonly path?: string},
  ): Promise<RedirectUriResult>;
  /** PKCE values and a state from the system's secure random generator. */
  createPkce(): Promise<CreatePkceResult>;
  /** @deprecated The first build's shape (`status: 'success' | 'cancelled' | 'unavailable' | 'failed'`); use `signIn`. Removed in 0.2.0. */
  start(request: AuthSessionRequest): Promise<AuthSessionResult>;
}

/** The web capability's sign-in object, or null (its native code not opted in). */
export function nativeAuthSession(): AstryxAuthSessionApi | null {
  return AstryxPlatform.capability('web')?.AstryxAuthSession ?? null;
}

/** @deprecated The first build's result shape for a platform sign-in result (kept for `AuthSession.start`). Removed in 0.2.0. */
export function toAuthSessionResult(result: SignInResult): AuthSessionResult {
  if (result.ok) return {status: 'success', url: result.url};
  if (result.reason === 'cancelled') return {status: 'cancelled'};
  if (
    result.reason === 'no-module' ||
    result.reason === 'not-linked' ||
    result.reason === 'unsupported'
  )
    return {
      status: 'unavailable',
      reason: 'no-module',
      ...(result.message !== undefined ? {message: result.message} : null),
    };
  return {
    status: 'failed',
    reason: result.reason,
    ...(result.message !== undefined ? {message: result.message} : null),
  };
}

const message = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

/** Web sign-in in this subtree (see the file comment). */
export function useAuthSession(): AuthSession {
  const isPlatformEnabled = usePlatformEnabled();
  const rootTag = useSurfaceRootTag();
  return React.useMemo(() => {
    // `no-module` is fabricated only where there is no object to ask: the web capability is not opted in, or the platform
    // is off (as if the package were absent). An installed object answers for itself, `isAvailable()` false included.
    const active = isPlatformEnabled ? nativeAuthSession() : null;
    const isAvailable = active !== null && probe(() => active.isAvailable());
    const signIn = async (
      request: AuthSessionRequest,
    ): Promise<SignInResult> => {
      if (!active) return fail<AuthSessionReason>('no-module');
      try {
        return await active.signIn(
          request.rootTag === undefined && rootTag !== undefined
            ? {...request, rootTag}
            : request,
        );
      } catch (error) {
        return fail<AuthSessionReason>('error', message(error));
      }
    };
    return {
      isAvailable,
      signIn,
      cancel: () => {
        try {
          active?.cancel();
        } catch {
          // Nothing to close.
        }
      },
      getRedirectUri: async options => {
        if (!active) return fail('no-module');
        try {
          return await active.getRedirectUri(options);
        } catch (error) {
          return fail('error', message(error));
        }
      },
      redirectUri: async (callbackScheme, options) => {
        if (!active) return fail('no-module');
        try {
          return await active.getRedirectUri({
            callbackScheme,
            ...(options?.path !== undefined ? {path: options.path} : null),
          });
        } catch (error) {
          return fail('error', message(error));
        }
      },
      createPkce: async () => {
        if (!active) return fail('no-module');
        try {
          return await active.createPkce();
        } catch (error) {
          return fail('error', message(error));
        }
      },
      start: async request => toAuthSessionResult(await signIn(request)),
    };
  }, [isPlatformEnabled, rootTag]);
}
