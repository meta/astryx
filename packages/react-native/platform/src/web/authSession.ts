// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `AstryxAuthSession` over the AstryxAuthSession TurboModule (src/specs/NativeAstryxAuthSession.ts): web sign-in for
 * direct use, and what the library's `useAuthSession` composes. Every method is optional (rule 3), so each call checks
 * the method; the module's result is read defensively (rule 4) and mapped onto `SignInResult`'s closed set of reasons.
 * `isAvailable()` is true only from AuthSession 2 (every method of the object runs there: `getRedirectUri` and
 * `createPkce` are revision 2); a revision 1 binary still signs in (`signIn` checks `start` itself) but answers
 * `unsupported` for the two.
 */
import {fail, ok} from '../index';
import type {
  AstryxAuthSessionApi,
  AuthSessionPkce,
  AuthSessionReason,
  AuthSessionRequest,
  SignInResult,
} from '../index';
import {hasModuleVersion, moduleVersion, registerTestingReset} from '../host';
import {webHandles} from './handles';
import type {
  AuthPkceResult,
  AuthStartResult,
} from '../specs/web/NativeAstryxAuthSession';
import {missingReason} from '../capabilityLink';

/** A reason the native module answers: the module's own, or a common one (`not-allowed`: the consent sheet declined). */
type AuthOutcomeReason =
  AuthSessionReason | 'no-module' | 'not-allowed' | 'error';
const REASONS: readonly AuthOutcomeReason[] = [
  'no-module',
  'no-window',
  'busy',
  'invalid-url',
  'scheme-not-registered',
  'no-browser',
  'missing-state',
  'wrong-project',
  'state-mismatch',
  'not-allowed',
  'origin-not-trusted',
  'redirect-not-owned',
  'error',
];

/** The native module's outcome, read defensively (internal: the public result is `SignInResult`). */
export type AuthOutcome =
  | {readonly status: 'success'; readonly url: string}
  | {readonly status: 'cancelled'}
  | {
      readonly status: 'unavailable' | 'failed';
      readonly reason: AuthOutcomeReason;
      readonly message?: string;
    };

/** The outcome for a module result (unknown statuses and reasons become `failed` / `error`). */
export function authResult(
  raw: Partial<AuthStartResult> | null | undefined,
): AuthOutcome {
  const status = raw?.status;
  if (status === 'success' && typeof raw?.url === 'string' && raw.url !== '')
    return {status: 'success', url: raw.url};
  if (status === 'cancelled') return {status: 'cancelled'};
  const reason = (REASONS as readonly string[]).includes(raw?.reason ?? '')
    ? (raw?.reason as AuthOutcomeReason)
    : 'error';
  const message =
    typeof raw?.message === 'string' && raw.message !== ''
      ? raw.message
      : undefined;
  return {
    status: status === 'unavailable' ? 'unavailable' : 'failed',
    reason,
    ...(message !== undefined ? {message} : null),
  };
}

/** PKCE values from a module result, or null when it failed or is malformed. */
export function pkceResult(
  raw: Partial<AuthPkceResult> | null | undefined,
): AuthSessionPkce | null {
  if (raw?.status !== 'ok') return null;
  const {verifier, challenge, state} = raw;
  if (
    typeof verifier !== 'string' ||
    verifier.length < 43 ||
    typeof challenge !== 'string' ||
    challenge === '' ||
    typeof state !== 'string' ||
    state.length < 16
  )
    return null;
  return {verifier, challenge, method: 'S256', state};
}

/** The reasons a sign-in fails, less the common ones `AstryxResult` carries itself. */
const module = () => webHandles().authSession ?? null;
let supported: boolean | undefined;

function toSignIn(result: AuthOutcome): SignInResult {
  if (result.status === 'success') return ok({url: result.url});
  if (result.status === 'cancelled') return fail('cancelled');
  return result.reason === 'no-module' ||
    result.reason === 'not-allowed' ||
    result.reason === 'error'
    ? fail(result.reason, result.message)
    : fail<AuthSessionReason>(result.reason, result.message);
}

/** Web sign-in for direct use (the library's `useAuthSession` composes it). */
export const AstryxAuthSession: AstryxAuthSessionApi = {
  // Linked and every method runs (core's capability.ts): `start` present, `getRedirectUri`/`createPkce` are AuthSession 2,
  // and the module reports itself supported here (a device without a browser answers false).
  isAvailable: () => {
    const current = module();
    if (
      current === null ||
      typeof current.start !== 'function' ||
      !hasModuleVersion(current, 2)
    )
      return false;
    supported ??=
      typeof current.isSupported === 'function'
        ? current.isSupported() === true
        : true;
    return supported;
  },
  version: () => moduleVersion(module()),
  signIn: async request => {
    const current = module();
    if (current === null || typeof current.start !== 'function')
      return fail(missingReason('web'));
    try {
      return toSignIn(authResult(await current.start(startRequest(request))));
    } catch (error) {
      return fail(
        'error',
        error instanceof Error ? error.message : String(error),
      );
    }
  },
  cancel: () => {
    const current = module();
    if (current !== null && typeof current.cancel === 'function')
      current.cancel();
  },
  getRedirectUri: async (options = {}) => {
    const current = module();
    if (current === null) return fail('no-module');
    if (typeof current.getRedirectUri !== 'function')
      return fail('unsupported');
    try {
      // '' asks the module for the app's first configured callback scheme.
      const raw = await current.getRedirectUri({
        callbackScheme: options.callbackScheme ?? '',
        ...(options.path ? {path: options.path} : null),
      });
      if (raw?.status === 'ok' && typeof raw.uri === 'string' && raw.uri !== '')
        return ok({uri: raw.uri});
      // The module's one reason (a callback scheme that is not a URL scheme) passes through; anything else is `error`.
      return raw?.reason === 'invalid-url'
        ? fail('invalid-url', raw.message)
        : fail('error', raw?.message);
    } catch (error) {
      return fail(
        'error',
        error instanceof Error ? error.message : String(error),
      );
    }
  },
  // Deprecated until 0.8.0: the positional form over the same call.
  redirectUri: (callbackScheme, options) =>
    AstryxAuthSession.getRedirectUri({
      callbackScheme,
      ...(options?.path ? {path: options.path} : null),
    }),
  createPkce: async () => {
    const current = module();
    if (current === null) return fail('no-module');
    if (typeof current.createPkce !== 'function') return fail('unsupported');
    try {
      const pkce = pkceResult(await current.createPkce({}));
      return pkce === null
        ? fail('error', 'The module returned no PKCE values')
        : ok({pkce});
    } catch (error) {
      return fail(
        'error',
        error instanceof Error ? error.message : String(error),
      );
    }
  },
};

/** @internal Forgets the remembered `isSupported` answer (tests swap the module). */
export function resetAuthSessionForTesting(): void {
  supported = undefined;
}
registerTestingReset('authSession', resetAuthSessionForTesting);

/** The native start request for a sign-in request. */
export function startRequest(request: AuthSessionRequest) {
  return {
    url: request.url,
    // Always a string: a binary before version 4 reads it as required.
    callbackScheme: request.callbackScheme ?? '',
    ...(request.prefersEphemeral !== undefined
      ? {prefersEphemeral: request.prefersEphemeral}
      : null),
    ...(request.rootTag !== undefined ? {rootTag: request.rootTag} : null),
    ...(request.presenter !== undefined
      ? {presenter: request.presenter}
      : null),
    ...(request.callback?.host ? {callbackHost: request.callback.host} : null),
    ...(request.callback?.path ? {callbackPath: request.callback.path} : null),
    ...(request.stateParameter
      ? {stateParameter: request.stateParameter}
      : null),
    ...(request.stateless ? {stateless: true} : null),
    ...(request.followUp?.callback?.host
      ? {
          followUpCallbackHost: request.followUp.callback.host,
          followUpStateless: true,
          followUpURL: request.followUp.url ?? '',
        }
      : null),
  };
}
