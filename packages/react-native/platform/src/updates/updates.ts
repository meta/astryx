// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `AstryxUpdates`: in-app update checks over a provider the app registers. The platform has no network code and no
 * build source of its own: `registerProvider({id, check})` names who answers "is there a newer build, and where does it
 * install from?"; `check()` asks it once, with what this binary is (`RunningApp`, from `AstryxPlatformInfo.app`);
 * `dismiss(version)` is "Not now", kept in `AstryxStorage` (the key `astryx.updates.dismissed`, the app's own namespace)
 * so the same version stays quiet across launches until a different one is offered; `install()` opens the offer's
 * `installUrl` with the system browser. `useAppUpdate()` (./useAppUpdate.ts) adds the timing: a check at launch and on
 * each return to the foreground, at most one real answer per hour, bounded retries while the source does not answer.
 *
 * Trust: `installUrl` is https only, with a plain authority (no userinfo) — anything else is `unsupported-url`, never
 * offered, never opened — and it is opened by the system (`Linking.openURL`: Safari, the Android browser, or an app that
 * claims the domain's links; it runs the in-house install), never in an in-app web view. Which origins an `installUrl`
 * may name is the provider's duty (it allow-lists its source's install pages). The platform compares nothing: whether a
 * build is newer, and whether downgrades are refused, is the provider's rule; the platform records nothing beyond "Not
 * now". App runtime only: a Preview project's runtime (the prelude marks it) is answered `not-allowed` by every method,
 * `isAvailable()` is false there and `useAppUpdate` offers nothing — that keeps a project from showing an update line;
 * the boundary itself is native: a project's `Linking.openURL` goes through the host's link policy, and its storage is
 * its own namespace, so it can neither open an install page silently nor touch the app's "Not now". `isAvailable()` is
 * also false without the storage module (web, Jest): every method still answers, and "Not now" then holds for the launch.
 */
import {Linking, Platform} from 'react-native';
import type {AstryxCapability} from '../capability';
import {AstryxPlatformInfo} from '../platformInfo/platformInfo';
import {ASTRYX_COMMON_REASONS, fail, ok, type AstryxFailure} from '../result';
import {AstryxStorage} from '../storage/storage';
import {isProjectRuntime} from './runtime';
import type {
  DismissUpdateResult,
  InstallUpdateResult,
  RunningApp,
  UpdateCheck,
  UpdateCheckReason,
  UpdateOffer,
  UpdateProvider,
  UpdatesCheckResult,
  UpdatesReason,
} from './types';

/** The storage key "Not now" is kept under (the app's namespace; a Preview project never reaches this module). */
export const DISMISSED_KEY = 'astryx.updates.dismissed';

const PROVIDER_REASONS: ReadonlySet<string> = new Set<UpdateCheckReason>([
  'no-answer',
  'unavailable',
  'refused',
]);
/**
 * `https:` and nothing else (no `javascript:`, `http:`, custom schemes), with a plain authority: no userinfo (`https://user:pw@host`
 * is refused here too, beneath the provider's allow-list), no whitespace, no backslash. What the system opens.
 */
const HTTPS = /^https:\/\/[^\s/?#@\\]+(?:[/?#]|$)/i;

/** The shape of `AstryxUpdates` (what apps program against). */
export interface AstryxUpdatesApi extends AstryxCapability {
  /**
   * Names the one provider (registering again replaces it and forgets the last answer, so the next check asks it at
   * once; the returned function removes it). Call once, before the first `useAppUpdate` renders. Ignored, and
   * `not-allowed` everywhere after, in a Preview project's runtime.
   */
  registerProvider(provider: UpdateProvider): () => void;
  /** Whether a provider is registered. */
  hasProvider(): boolean;
  /**
   * Asks the provider now — no hold, no retry (`useAppUpdate` adds both); concurrent calls share the one call in flight.
   * `no-provider` without one; the provider's `no-answer` / `unavailable` / `refused` as it answered; an available answer
   * without a version is `error`, one whose `installUrl` is not https is `unsupported-url`; a provider that throws is
   * `error`. Remembered as `lastResult()`.
   */
  check(): Promise<UpdatesCheckResult>;
  /** "Not now" for `version`: kept in `AstryxStorage` (in memory when storage is absent); `invalid-version` for ''. */
  dismiss(version: string): Promise<DismissUpdateResult>;
  /** Whether `version` was dismissed (storage is read once per launch). */
  isDismissed(version: string): Promise<boolean>;
  /** The newer build to offer now: the last available answer whose version is not dismissed, else null. */
  offer(): Promise<UpdateOffer | null>;
  /** Opens the current offer's `installUrl` with the system browser; `no-offer` without one, `unsupported-url` unless https. */
  install(): Promise<InstallUpdateResult>;
  /** The last `check()` answer this launch, or null. */
  lastResult(): UpdatesCheckResult | null;
  /** When the last real answer (anything but `no-answer`) arrived, `Date.now()` ms, or null. */
  lastAnsweredAt(): number | null;
  /**
   * Called after anything that can change `lastResult()` or `offer()`: a `check()` answer, a `dismiss()`, a provider
   * registered or removed. Every `useAppUpdate` instance listens, so a "Not now" on one line clears the others and a
   * direct `check()` (a test knob) reaches every mounted line. Returns the unsubscribe function; a listener that throws
   * does not stop the others.
   */
  subscribe(listener: () => void): () => void;
}

let provider: UpdateProvider | null = null;
let last: UpdatesCheckResult | null = null;
/** The check in flight, so concurrent callers (two hook instances mounting together) share one provider call. */
let inFlight: Promise<UpdatesCheckResult> | null = null;
let answeredAt: number | null = null;
/** The dismissed version: undefined until storage was read this launch, null when none. */
let dismissed: string | null | undefined;
const listeners = new Set<() => void>();

function notify(): void {
  for (const listener of [...listeners]) {
    try {
      listener();
    } catch (error) {
      if (typeof __DEV__ !== 'undefined' && __DEV__) {
        console.warn(
          `AstryxUpdates: a listener threw: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
    }
  }
}

const notAllowed = (): AstryxFailure<UpdatesReason> =>
  fail<UpdatesReason>(
    'not-allowed',
    "In-app updates are the app runtime's; a Preview project cannot use them",
  );

/** What this binary is, for the provider (every field null where the constants cannot be read). */
export function runningApp(): RunningApp {
  const app = AstryxPlatformInfo.app;
  const text = (value: string | undefined): string | null =>
    typeof value === 'string' && value !== '' ? value : null;
  return {
    platform: Platform.OS === 'android' ? 'android' : 'ios',
    identifier: text(app?.identifier),
    version: text(app?.version),
    build: text(app?.build),
    installedAt: text(app?.installedAt),
  };
}

/** A provider's raw answer read gracefully: a known reason, a well-formed check, or `error`. */
function readAnswer(raw: unknown, id: string): UpdatesCheckResult {
  if (
    typeof raw !== 'object' ||
    raw === null ||
    typeof (raw as {ok?: unknown}).ok !== 'boolean'
  ) {
    return fail(
      'error',
      `The update provider "${id}" answered without a result`,
    );
  }
  const result = raw as {
    ok: boolean;
    reason?: unknown;
    message?: unknown;
    available?: unknown;
    version?: unknown;
    installUrl?: unknown;
    notes?: unknown;
    publishedAt?: unknown;
    basis?: unknown;
  };
  if (!result.ok) {
    const reason = typeof result.reason === 'string' ? result.reason : '';
    const message =
      typeof result.message === 'string' ? result.message : undefined;
    if (PROVIDER_REASONS.has(reason) || ASTRYX_COMMON_REASONS.has(reason)) {
      return fail<UpdatesReason>(reason as UpdatesReason, message);
    }
    return fail(
      'error',
      message ??
        `The update provider "${id}" answered the unknown reason "${reason}"`,
    );
  }
  if (result.available !== true) {
    return ok<UpdateCheck>({available: false});
  }
  const version =
    typeof result.version === 'string' ? result.version.trim() : '';
  if (version === '') {
    return fail(
      'error',
      `The update provider "${id}" offered a build without a version`,
    );
  }
  const installUrl =
    typeof result.installUrl === 'string' ? result.installUrl.trim() : '';
  if (installUrl === '') {
    return fail<UpdatesReason>(
      'unsupported-url',
      `The update provider "${id}" offered a build without an install URL`,
    );
  }
  if (!HTTPS.test(installUrl)) {
    return fail<UpdatesReason>(
      'unsupported-url',
      'An install URL is https with a plain authority',
    );
  }
  const check: UpdateOffer = {
    available: true,
    version,
    installUrl,
    ...(typeof result.notes === 'string' ? {notes: result.notes} : {}),
    ...(typeof result.publishedAt === 'string'
      ? {publishedAt: result.publishedAt}
      : {}),
    ...(result.basis === 'build' || result.basis === 'install-time'
      ? {basis: result.basis}
      : {}),
  };
  return ok(check);
}

async function readDismissed(): Promise<string | null> {
  if (dismissed !== undefined) {
    return dismissed;
  }
  const stored = await AstryxStorage.get(DISMISSED_KEY);
  // A `dismiss()` that landed while the read was in flight wins over what was stored before it.
  if (dismissed !== undefined) {
    return dismissed;
  }
  // Without storage (or a read that failed) the launch starts with nothing dismissed; `dismiss` then keeps it in memory.
  dismissed =
    stored.ok && typeof stored.value === 'string' && stored.value !== ''
      ? stored.value
      : null;
  return dismissed;
}

export const AstryxUpdates: AstryxUpdatesApi = {
  // JavaScript over the storage module ("Not now" across launches): available where storage is linked, in the app's
  // runtime. Without storage every method still answers, and a dismissal holds for this launch only.
  isAvailable: () => !isProjectRuntime() && AstryxStorage.isAvailable(),
  registerProvider(next) {
    if (isProjectRuntime()) {
      return () => undefined;
    }
    if (
      typeof next !== 'object' ||
      next === null ||
      typeof next.check !== 'function' ||
      typeof next.id !== 'string'
    ) {
      throw new TypeError(
        'registerProvider takes {id: string, check(running): Promise<UpdateCheckResult>}',
      );
    }
    provider = next;
    // A new provider is asked at once: the last answer (a `no-provider` before registration included) no longer holds.
    last = null;
    answeredAt = null;
    notify();
    return () => {
      if (provider !== next) {
        return;
      }
      provider = null;
      notify();
    };
  },
  hasProvider: () => provider !== null,
  async check() {
    if (isProjectRuntime()) {
      return notAllowed();
    }
    const current = provider;
    // Remembered for diagnostics, never as a real answer: no hold starts, and registering a provider forgets it.
    if (current === null) {
      last = fail<UpdatesReason>(
        'no-provider',
        'No update provider is registered',
      );
      notify();
      return last;
    }
    if (inFlight !== null) {
      return inFlight;
    }
    let running: Promise<UpdatesCheckResult> | null = null;
    running = (async () => {
      let result: UpdatesCheckResult;
      try {
        result = readAnswer(await current.check(runningApp()), current.id);
      } catch (error) {
        result = fail(
          'error',
          error instanceof Error ? error.message : String(error),
        );
      }
      // Settled: the next check calls the provider again (a reset while in flight already cleared it).
      if (inFlight === running) {
        inFlight = null;
      }
      last = result;
      if (result.ok || result.reason !== 'no-answer') {
        answeredAt = Date.now();
      }
      notify();
      return result;
    })();
    inFlight = running;
    return running;
  },
  async dismiss(version) {
    if (isProjectRuntime()) {
      return notAllowed();
    }
    if (typeof version !== 'string' || version.trim() === '') {
      return fail<UpdatesReason>(
        'invalid-version',
        'dismiss takes the offered version',
      );
    }
    dismissed = version.trim();
    notify();
    const stored = await AstryxStorage.set(DISMISSED_KEY, dismissed);
    // Storage that is absent or refuses keeps the dismissal for this launch: the line stays hidden now, and may return next launch.
    return stored.ok ||
      stored.reason === 'no-module' ||
      stored.reason === 'unsupported'
      ? ok()
      : fail<UpdatesReason>(
          'error',
          stored.message ?? `Storage answered ${stored.reason}`,
        );
  },
  async isDismissed(version) {
    if (isProjectRuntime() || typeof version !== 'string' || version === '') {
      return false;
    }
    return (await readDismissed()) === version;
  },
  async offer() {
    if (isProjectRuntime()) {
      return null;
    }
    const current = last;
    if (current === null || !current.ok || current.available !== true) {
      return null;
    }
    return (await AstryxUpdates.isDismissed(current.version)) ? null : current;
  },
  async install() {
    if (isProjectRuntime()) {
      return notAllowed();
    }
    const current = await AstryxUpdates.offer();
    if (current === null) {
      return fail<UpdatesReason>('no-offer', 'Nothing to install');
    }
    if (!HTTPS.test(current.installUrl)) {
      return fail<UpdatesReason>(
        'unsupported-url',
        'An install URL is https with a plain authority',
      );
    }
    try {
      await Linking.openURL(current.installUrl);
      return ok();
    } catch (error) {
      return fail(
        'error',
        error instanceof Error ? error.message : String(error),
      );
    }
  },
  lastResult: () => last,
  lastAnsweredAt: () => answeredAt,
  subscribe(listener) {
    if (typeof listener !== 'function') {
      throw new TypeError('subscribe takes a function');
    }
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};

/** @internal Forgets the provider, the last answer, the dismissed version and the listeners (tests). */
export function resetUpdatesForTesting(): void {
  provider = null;
  last = null;
  inFlight = null;
  answeredAt = null;
  dismissed = undefined;
  listeners.clear();
}
