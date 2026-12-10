// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `AstryxScreenCapture`: keeps a restricted body out of screenshots, screen recordings and the recents thumbnail
 * while it shows — Android `FLAG_SECURE` on the app's window, held for as long as any caller holds it.
 *
 *   const release = AstryxScreenCapture.preventCapture();   // the flag is on the window before this returns (Android)
 *   …
 *   release();                                               // idempotent; the last release clears the flag
 *
 *   usePreventCapture(isRestricted);                         // the same, bound to a component's life and a condition
 *
 * Ref-counted and process-wide (natively): the flag is set with the first hold and cleared with the last, across
 * callers, React Native runtimes and activity re-creation (the native side re-applies the count to the activity that
 * resumes); a flag the app set itself is left alone. A web view's `preventsCapture` prop is a hold of the same flag.
 *
 * Timing (Android): `hold` is synchronous and applies the flag on the UI thread before it returns where it safely can —
 * the caller's thread waits for the UI thread up to a bound (the native side's; on the UI thread itself it applies
 * directly), so a body rendered after `preventCapture()` returns is never in a frame the flag does not cover. When the
 * UI thread did not get to it within the bound the hold still counts and the flag follows when it does (the gap is the
 * UI thread's own backlog; the native log says `applied: false`).
 *
 * iOS: `supports('preventCapture')` is false and `preventCapture()` returns a release that does nothing — iOS has no
 * window flag; keeping a body out of the app switcher's snapshot there is a separate question (a cover drawn on
 * `UIApplication.willResignActive`), not this object's. Without the module (an older binary, Jest) the same.
 *
 * In a host that emulates the native side (no window to flag): the module is present with version 1, `isSupported` as
 * that host sets it, and `hold` / `release` keep a recorded count.
 */
import {useLayoutEffect} from 'react';
import {Platform} from 'react-native';
import type {AstryxCapability} from '../capability';
import {moduleVersion} from '../modules';
import type {Spec} from '../specs/NativeAstryxScreenCapture';
import {screenCaptureModule} from './module';

/** The one optional feature: `preventCapture` (Android with the module). */
export type ScreenCaptureFeature = 'preventCapture';

export interface AstryxScreenCaptureApi extends AstryxCapability<ScreenCaptureFeature> {
  /** Whether this binary can hold the flag: Android with the module and `isSupported`; false on iOS, the engine without it, Jest. Synchronous. */
  supports(feature: ScreenCaptureFeature): boolean;
  /**
   * One more hold on the capture block; returns its release (idempotent: a second call does nothing). Where unsupported
   * the release does nothing too, so a caller holds unconditionally and reads `supports` only to tell the person.
   */
  preventCapture(): () => void;
  /** The holds this JavaScript runtime has open now (the native count spans runtimes; this one is the caller's own view). */
  holdCount(): number;
}

let override: Spec | null | undefined;
const module = (): Spec | null =>
  override !== undefined ? override : screenCaptureModule;

let openHolds = 0;

function supported(spec: Spec | null): boolean {
  if (spec === null || Platform.OS !== 'android') return false;
  if (typeof spec.hold !== 'function' || typeof spec.release !== 'function')
    return false;
  try {
    const constants = spec.getConstants() as
      {isSupported?: unknown} | null | undefined;
    return constants?.isSupported !== false;
  } catch {
    return false;
  }
}

function call(spec: Spec, method: 'hold' | 'release'): void {
  const fn = spec[method];
  if (typeof fn !== 'function') return;
  try {
    const result = fn.call(spec, {});
    if (
      result !== null &&
      typeof result === 'object' &&
      result.status !== 'ok' &&
      typeof console !== 'undefined'
    ) {
      console.warn(
        `AstryxScreenCapture.${method}: ${String(result.reason)} ${String(result.message)}`,
      );
    }
  } catch (error) {
    if (typeof console !== 'undefined')
      console.warn(
        `AstryxScreenCapture.${method}: ${error instanceof Error ? error.message : String(error)}`,
      );
  }
}

export const AstryxScreenCapture: AstryxScreenCaptureApi = {
  isAvailable: () => module() !== null,
  version: () => moduleVersion(module()),
  supports: feature => feature === 'preventCapture' && supported(module()),
  preventCapture() {
    const spec = module();
    const active = spec !== null && supported(spec);
    openHolds += 1;
    if (active) call(spec, 'hold');
    let released = false;
    return () => {
      if (released) return;
      released = true;
      openHolds -= 1;
      if (active) call(spec, 'release');
    };
  },
  holdCount: () => openHolds,
};

export function setScreenCaptureModuleForTesting(
  next: Spec | null | undefined,
): void {
  override = next;
  openHolds = 0;
}

/**
 * Holds the capture block while the component is mounted and `isActive` (default true): the hold is taken in a layout
 * effect — before the browser-equivalent paint, i.e. before the first frame that shows the body — and released on
 * unmount or when `isActive` turns false. On iOS and without the module it holds nothing (see `AstryxScreenCapture`).
 */
export function usePreventCapture(isActive: boolean = true): void {
  useLayoutEffect(() => {
    if (!isActive) return undefined;
    return AstryxScreenCapture.preventCapture();
  }, [isActive]);
}
