// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `AstryxWebSessions`: an embedded page's session handed to native once — cookies, a store of the view's own, a pin —
 * and named by an opaque id that `WebView`'s `session={{sessionId}}` carries (web view revision 4). The cookie values
 * never ride as view props and are never logged; the session lives in memory until `remove` (or the process ends) and
 * belongs to the runtime that created it. Every call resolves an `AstryxResult`, never rejects.
 *
 *   const created = await AstryxWebSessions.create({cookies: [{name: 'sid', value, domain: 'docs.example.com'}], pin: {origin: 'https://docs.example.com'}});
 *   if (created.ok) return <WebView source={{url: 'https://docs.example.com/'}} session={{sessionId: created.sessionId}} />;
 */
import type {AstryxFailure} from '../index';
import {callNative, failed, failureFrom, moduleVersion, str} from '../host';
import {fail} from '../result';
import {webHandles} from './handles';
import type {Spec as WebSessionsSpec} from '../specs/web/NativeAstryxWebSessions';
import {linkFailure} from '../capabilityLink';
import type {AstryxWebSessionsApi, WebSessionsReason} from './types';
import {meetsRevision} from '../revisionEpoch';

export type {
  AstryxWebSessionsApi,
  WebSessionCreateOptions,
  WebSessionCreateResult,
  WebSessionRemoveResult,
  WebSessionsReason,
} from './types';

const REASONS: ReadonlySet<string> = new Set<WebSessionsReason | 'error'>([
  'invalid-config',
  'error',
]);

let override: WebSessionsSpec | null | undefined;
const module = (): WebSessionsSpec | null =>
  override !== undefined ? override : (webHandles().webSessions ?? null);

/** @internal Test seam (`/testing`): replace the module (`undefined` restores it, `null` simulates its absence). */
export function setWebSessionsModuleForTesting(
  next: WebSessionsSpec | null | undefined,
): void {
  override = next;
}

export const AstryxWebSessions: AstryxWebSessionsApi = {
  isAvailable: () => module() !== null,
  version: () => moduleVersion(module()),
  async create(options) {
    // Version 2: an older module would ignore `allowsPageStorage` and the view's page would keep its storage; a privacy
    // guarantee is never silently dropped, so the request is refused as `unsupported`.
    const current = module();
    if (
      options.allowsPageStorage === false &&
      current !== null &&
      !meetsRevision(moduleVersion(current), 2)
    ) {
      return fail<WebSessionsReason>(
        'unsupported',
        "allowsPageStorage needs AstryxWebSessions version 2 (web view revision 7); this binary would keep the page's storage on.",
      );
    }
    const raw = await callNative(current, 'create', {
      ...(options.cookies && options.cookies.length > 0
        ? {
            cookies: options.cookies.map(cookie => ({
              name: cookie.name,
              value: cookie.value,
              domain: cookie.domain,
              ...(cookie.path ? {path: cookie.path} : null),
            })),
          }
        : null),
      ...(options.isEphemeral !== undefined
        ? {isEphemeral: options.isEphemeral}
        : null),
      ...(options.allowsPageStorage !== undefined
        ? {allowsPageStorage: options.allowsPageStorage}
        : null),
      ...(options.pin
        ? {
            pinnedOrigin: options.pin.origin,
            ...(options.pin.pathPrefix
              ? {pinnedPathPrefix: options.pin.pathPrefix}
              : null),
          }
        : null),
    });
    if (failed(raw)) return linkFailure('web', raw as AstryxFailure<never>);
    const sessionId = str(raw?.sessionId);
    if (str(raw?.status) !== 'ok' || sessionId === '')
      return failureFrom<WebSessionsReason>(raw, REASONS);
    return {ok: true, sessionId};
  },
  async remove(sessionId) {
    const raw = await callNative(module(), 'remove', {sessionId});
    if (failed(raw)) return linkFailure('web', raw as AstryxFailure<never>);
    return str(raw?.status) === 'ok'
      ? {ok: true}
      : failureFrom<WebSessionsReason>(raw, REASONS);
  },
};
