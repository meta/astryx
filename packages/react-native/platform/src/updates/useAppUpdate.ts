// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `useAppUpdate()`: the update line's state over `AstryxUpdates`, with the timing of a quiet in-app update check:
 * - a check when the hook mounts (launch) and on each return to the foreground (`AppState` → `active`), skipped while
 *   the last real answer is younger than `recheckMs` (default one hour);
 * - while the provider answers `no-answer` (offline, a sign-in still restoring), a retry every `retryMs` (10 s), at most
 *   `retries` (6) times, then nothing until the next foreground;
 * - `offer` is the available answer whose version is not dismissed; `dismiss()` is "Not now" for it (kept across
 *   launches); `install()` opens its `installUrl` with the system browser; `checkNow()` ignores the hold;
 * - every instance subscribes to `AstryxUpdates`, so a "Not now" on one line clears the others, and a direct
 *   `AstryxUpdates.check()` or `dismiss()` (a test knob, an About row) reaches every mounted line.
 * No network code here: the provider does the fetch. In a Preview project's runtime the hook offers nothing and never
 * calls the provider (every `AstryxUpdates` method answers `not-allowed` there).
 */
import {useCallback, useEffect, useRef, useState} from 'react';
import {AppState} from 'react-native';
import {fail} from '../result';
import {isProjectRuntime} from './runtime';
import type {
  AppUpdateState,
  DismissUpdateResult,
  InstallUpdateResult,
  UpdateOffer,
  UpdatesCheckResult,
  UpdatesReason,
  UseAppUpdateOptions,
} from './types';
import {AstryxUpdates} from './updates';

/** The defaults: hourly, retried 6 × 10 s on `no-answer`. */
export const APP_UPDATE_DEFAULTS: Readonly<Required<UseAppUpdateOptions>> =
  Object.freeze({recheckMs: 60 * 60_000, retryMs: 10_000, retries: 6});

function positive(value: number | undefined, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
    ? value
    : fallback;
}

export function useAppUpdate(options?: UseAppUpdateOptions): AppUpdateState {
  const recheckMs = positive(options?.recheckMs, APP_UPDATE_DEFAULTS.recheckMs);
  const retryMs = positive(options?.retryMs, APP_UPDATE_DEFAULTS.retryMs);
  const retries = Math.floor(
    positive(options?.retries, APP_UPDATE_DEFAULTS.retries),
  );
  const [offer, setOffer] = useState<UpdateOffer | null>(null);
  const [isChecking, setChecking] = useState(false);
  const [lastResult, setLastResult] = useState<UpdatesCheckResult | null>(() =>
    AstryxUpdates.lastResult(),
  );
  const mounted = useRef(true);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const attempts = useRef(0);
  const inFlight = useRef<Promise<UpdatesCheckResult> | null>(null);
  const timing = useRef({recheckMs, retryMs, retries});
  timing.current = {recheckMs, retryMs, retries};

  const clearTimer = useCallback(() => {
    if (timer.current !== null) {
      clearTimeout(timer.current);
      timer.current = null;
    }
  }, []);

  /** One check; `no-answer` schedules the next retry while attempts remain. */
  const run = useCallback((): Promise<UpdatesCheckResult> => {
    if (inFlight.current !== null) return inFlight.current;
    if (isProjectRuntime())
      return Promise.resolve(
        fail<UpdatesReason>(
          'not-allowed',
          "In-app updates are the app runtime's",
        ),
      );
    setChecking(true);
    const promise = (async () => {
      const result = await AstryxUpdates.check();
      const current = await AstryxUpdates.offer();
      if (mounted.current) {
        setLastResult(result);
        setOffer(current);
      }
      inFlight.current = null;
      if (
        !result.ok &&
        result.reason === 'no-answer' &&
        attempts.current < timing.current.retries &&
        mounted.current
      ) {
        attempts.current += 1;
        clearTimer();
        timer.current = setTimeout(() => {
          timer.current = null;
          run().catch(() => undefined);
        }, timing.current.retryMs);
      } else if (mounted.current) {
        setChecking(false);
      }
      return result;
    })();
    inFlight.current = promise;
    return promise;
  }, [clearTimer]);

  /** A launch or foreground check: skipped while the last real answer holds. */
  const attempt = useCallback(() => {
    const answered = AstryxUpdates.lastAnsweredAt();
    if (answered !== null && Date.now() - answered < timing.current.recheckMs) {
      // The hold: show what the last answer offers (another hook instance may have checked).
      AstryxUpdates.offer()
        .then(current => {
          if (mounted.current) {
            setOffer(current);
            setLastResult(AstryxUpdates.lastResult());
          }
        })
        .catch(() => undefined);
      return;
    }
    attempts.current = 0;
    clearTimer();
    run().catch(() => undefined);
  }, [clearTimer, run]);

  useEffect(() => {
    mounted.current = true;
    // Any change to the shared answer or the dismissed version (another instance, a direct call): re-read.
    const unsubscribe = AstryxUpdates.subscribe(() => {
      const result = AstryxUpdates.lastResult();
      AstryxUpdates.offer()
        .then(current => {
          if (!mounted.current) return;
          setLastResult(result);
          setOffer(current);
        })
        .catch(() => undefined);
    });
    attempt();
    const subscription = AppState.addEventListener?.('change', next => {
      if (next === 'active') attempt();
    });
    return () => {
      mounted.current = false;
      clearTimer();
      unsubscribe();
      subscription?.remove?.();
    };
  }, [attempt, clearTimer]);

  const checkNow = useCallback((): Promise<UpdatesCheckResult> => {
    attempts.current = 0;
    clearTimer();
    return run();
  }, [clearTimer, run]);

  const dismiss = useCallback(async (): Promise<DismissUpdateResult> => {
    if (offer === null)
      return fail<UpdatesReason>('no-offer', 'Nothing to dismiss');
    const result = await AstryxUpdates.dismiss(offer.version);
    if (mounted.current) setOffer(await AstryxUpdates.offer());
    return result;
  }, [offer]);

  const install = useCallback(
    (): Promise<InstallUpdateResult> => AstryxUpdates.install(),
    [],
  );

  return {offer, isChecking, lastResult, checkNow, dismiss, install};
}
