// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The absent-view contract's leaf half (src/result.ts, "Views share one more reason"): a leaf view whose native side is
 * not registered renders its `fallback` and reports once per mount — `not-linked` when core's native code is here and
 * the app did not opt the view's capability in (`AstryxPlatform.linkState(capability)`; the message names the
 * opt-in), else `no-native-view` (no native code at all, or a linked capability whose view class is missing).
 * `useReportNoNativeView(isAbsent, onError, what, extra?, capability?)` does the reporting; the view renders
 * `fallback ?? null` itself.
 */
import {useEffect, useRef} from 'react';
import type * as React from 'react';
import type {AstryxCapabilityName} from './capabilities';
import {capabilityLinkState} from './capabilityLink';
import {fail, type AstryxFailure, type AstryxViewReason} from './result';

/** The failure an absent view reports: `not-linked` (with the opt-in named) when the app left its capability out, else `no-native-view`. */
export function absentViewFailure<R extends string>(
  what: string,
  capability?: AstryxCapabilityName | 'preview',
): AstryxFailure<R | AstryxViewReason> {
  if (
    capability !== undefined &&
    capabilityLinkState(capability) === 'not-linked'
  ) {
    return fail<R | AstryxViewReason>(
      'not-linked',
      `The app did not opt the ${capability} capability in (capabilities: ["${capability}"] in the config plugin, or the Podfile helper and the Gradle property); the ${what} needs it`,
    );
  }
  return fail<R | AstryxViewReason>(
    'no-native-view',
    `This build has no native ${what}`,
  );
}

/** The props every leaf view takes for the absent case. */
export interface AbsentViewProps<R extends string = never> {
  /** Drawn where the native view is absent (nothing by default). */
  readonly fallback?: React.ReactNode;
  /** Failures, `not-linked` and `no-native-view` among them (reported once per mount where the view is absent). */
  readonly onError?: (failure: AstryxFailure<R | AstryxViewReason>) => void;
}

/**
 * Calls `onError` once per mount while `isAbsent` (a later `onError` identity does not repeat it): `not-linked` when
 * `capability` is given and the app did not opt it in, else `no-native-view`. `extra` adds a view's documented failure
 * fields (the web view's `url: ''`).
 */
export function useReportNoNativeView<
  R extends string,
  X extends object = Record<never, never>,
>(
  isAbsent: boolean,
  onError:
    ((failure: AstryxFailure<R | AstryxViewReason> & X) => void) | undefined,
  what: string,
  extra?: X,
  capability?: AstryxCapabilityName | 'preview',
): void {
  const reported = useRef(false);
  const latest = useRef({onError, extra});
  latest.current = {onError, extra};
  useEffect(() => {
    if (!isAbsent || reported.current) {
      return;
    }
    reported.current = true;
    // The view's extra fields first: the computed reason and message always win.
    const failure = {
      ...latest.current.extra,
      ...absentViewFailure<R>(what, capability),
    } as AstryxFailure<R | AstryxViewReason> & X;
    latest.current.onError?.(failure);
  }, [isAbsent, what, capability]);
}
