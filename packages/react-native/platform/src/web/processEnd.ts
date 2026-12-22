// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * A web page's content process ending (web view revision 13, feature `contentProcessEnd`): the reason a host event names
 * and the mounted views a test can script it on (`/testing`'s `emitWebContentProcessEnded`). The host's event
 * (`onWebContentProcessEnded`: `{url, reason, willReload}`) is not a load failure, so it never reaches `onError`.
 */
import type {
  WebContentProcessEndedEvent,
  WebContentProcessEndReason,
} from './types';

const PROCESS_END_REASONS: readonly WebContentProcessEndReason[] = [
  'terminated',
  'crashed',
  'killed-for-memory',
];

/** A native reason the seam names, else `unknown` (a newer binary may send a reason this JavaScript does not know). */
export function processEndReason(reason: unknown): WebContentProcessEndReason {
  return typeof reason === 'string' &&
    (PROCESS_END_REASONS as readonly string[]).includes(reason)
    ? (reason as WebContentProcessEndReason)
    : 'unknown';
}

/** The seam's event for the host's: a known reason (else `unknown`), `willReload` as sent (absent: the view's own `reloadsOnContentProcessEnd`, `reloads`), the URL or ''. */
export function processEndedEvent(
  nativeEvent: {
    readonly url?: unknown;
    readonly reason?: unknown;
    readonly willReload?: unknown;
  },
  reloads = true,
): WebContentProcessEndedEvent {
  return {
    reason: processEndReason(nativeEvent.reason),
    willReload:
      typeof nativeEvent.willReload === 'boolean'
        ? nativeEvent.willReload
        : reloads,
    url: typeof nativeEvent.url === 'string' ? nativeEvent.url : '',
  };
}

// The mounted-view registry lives in core (`../processEndTargets`), so `/testing` reaches it without importing this capability.
export {
  processEndTargets,
  registerProcessEndTarget,
} from '../processEndTargets';
export type {ProcessEndTarget} from '../processEndTargets';
