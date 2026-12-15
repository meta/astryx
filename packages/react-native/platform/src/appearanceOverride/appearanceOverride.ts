// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `AstryxAppearance`: the app's own light / dark choice, kept natively so it is in force from the first frame of every
 * launch — the window and the status bar glyphs start in the saved style instead of the system's and cross-fading once
 * the JavaScript applies it. Never rejects.
 *
 *   await AstryxAppearance.setOverride('dark');   // saved, and the app's windows turn dark now
 *   AstryxAppearance.getOverride();               // 'dark' (synchronous: read once at launch, then kept)
 *   await AstryxAppearance.setOverride('system'); // forgotten: the app follows the system again
 *
 *   await AstryxAppearance.setOverride('light', {persist: false}); // this run only: the windows turn light, nothing saved
 *   AstryxAppearance.getOverride();               // still the saved choice ('system' here)
 *   await AstryxAppearance.setOverride(AstryxAppearance.getOverride()); // back to the saved choice (idempotent)
 *
 * `persist: false` (the named feature `AstryxAppearance.persist-false`) applies exactly as a saved choice does, to every window now, but writes nothing:
 * `getOverride()` keeps answering the saved choice, and a new process (a cold start, or the system ending the app in the
 * background) starts in the saved choice. There is no separate restore: `setOverride(getOverride())` re-applies the saved
 * choice (and saves the same value again). On a binary without that feature (which would save it) `persist: false`
 * answers `unsupported` and changes nothing.
 *
 * - iOS: the generated shell (AstryxSceneDelegate) sets the saved style as the window's `overrideUserInterfaceStyle`
 *   before the window is shown; a change applies to every window of the app's scenes at once. React Native's
 *   `Appearance` / `useColorScheme` then report the chosen scheme (they read the window's traits).
 * - Android: the platform's start step (AstryxPlatformInitializer, at process start) makes the saved choice AppCompat's
 *   default night mode before any activity builds its first configuration; a change applies at once.
 * - A Preview project's runtime: `setOverride` answers `not-allowed` and `getOverride()` reads 'system' (the host app's
 *   appearance is not a project's to change).
 * - Without the module (an older binary, web, tests): `getOverride()` reads 'system' and `setOverride` answers
 *   `no-module`; apply the choice in JavaScript as usual.
 *
 * The launch screen (iOS) or splash (Android) cannot follow the choice: the system draws it before any app code runs.
 *
 * `getRunOverride()` (synchronous) answers this run's own override — a `persist: false` change, or the
 * launch link's when the app opted in (the config plugin's `appearance.launchLinkParameter`: a link on one of the app's
 * own schemes with that query parameter set to light / dark / system is applied natively before the first frame, for
 * this run only) — or null when the saved choice is in force, so the first render agrees with the first frame:
 *
 *   const mode = AstryxAppearance.getRunOverride() ?? AstryxAppearance.getOverride();
 *
 * A binary without the method, a Preview project's runtime and no module read null. Never throws. The Android 12+
 * splash still follows the saved choice: the system draws it from the per-app night mode it persisted, before the app runs.
 */
import type {AstryxCapability} from '../capability';
import {hasModuleVersion, moduleVersion} from '../modules';
import {hasContractFeature} from '../revisionEpoch';
import {callNative, failed, failureFrom, str} from '../nativeCall';
import {fail} from '../result';
import type {AstryxResult} from '../result';
import type {Spec} from '../specs/NativeAstryxAppearance';
import {appearanceModule} from './module';

/** The app's appearance choice: `system` (nothing saved; the app follows the system), `light` or `dark`. */
export type AppearanceOverride = 'light' | 'dark' | 'system';

/** Besides the common reasons (`not-allowed` for a Preview project's runtime): `invalid` — the value is not an `AppearanceOverride` (or this binary does not know it). */
export type AppearanceOverrideReason = 'invalid';

/** `override` is the choice in force after the call. */
export type AppearanceOverrideResult = AstryxResult<
  {override: AppearanceOverride},
  AppearanceOverrideReason
>;

/** The shape of `AstryxAppearance` (what apps program against; `/testing` ships `mockAppearance()` for it). */
export interface AstryxAppearanceApi extends AstryxCapability {
  /** The saved choice: 'system' when none is saved, in a Preview project's runtime, or without the module. Synchronous. */
  getOverride(): AppearanceOverride;
  /**
   * This run's own override (a `persist: false` change, or the opted-in launch link's), or null when the saved choice
   * is in force — also on a binary without the method, in a Preview project's runtime and without the module.
   * Synchronous; never throws.
   */
  getRunOverride(): AppearanceOverride | null;
  /**
   * Applies `override` to the app's windows now and saves it natively, so every later launch starts in it (`system`
   * forgets the choice). With `{persist: false}`: applied for this run only, nothing saved, `getOverride()` unchanged;
   * `unsupported` on a binary without the `persist-false` feature. Restore the saved choice with `setOverride(getOverride())`.
   */
  setOverride(
    override: AppearanceOverride,
    options?: AppearanceOverrideOptions,
  ): Promise<AppearanceOverrideResult>;
}

/** Options for `setOverride`. */
export interface AppearanceOverrideOptions {
  /** Default `true`: save the choice for every later launch. `false`: this run only (the `persist-false` feature; without it: `unsupported`). */
  readonly persist?: boolean;
}

/** Packages before the named features: the module version that first knew the request's `persist` field. */
const PERSIST_OPTION_VERSION = 2;

const REASONS: ReadonlySet<string> = new Set<
  AppearanceOverrideReason | 'error'
>(['invalid', 'error']);
const VALUES: ReadonlySet<string> = new Set<AppearanceOverride>([
  'light',
  'dark',
  'system',
]);

let override: Spec | null | undefined;
const module = (): Spec | null =>
  override !== undefined ? override : appearanceModule;

/** A wire value as an `AppearanceOverride` ('system' for anything else). */
const toOverride = (value: unknown): AppearanceOverride =>
  typeof value === 'string' && VALUES.has(value)
    ? (value as AppearanceOverride)
    : 'system';

/** The choice known to this runtime: the constants' `initialOverride` (read once per module), then each successful set. */
let known: {spec: Spec; value: AppearanceOverride} | null = null;

function current(spec: Spec | null): AppearanceOverride {
  if (spec === null) {
    return 'system';
  }
  if (known !== null && known.spec === spec) {
    return known.value;
  }
  let value: AppearanceOverride = 'system';
  try {
    value = toOverride(
      (spec.getConstants() as {initialOverride?: unknown} | null | undefined)
        ?.initialOverride,
    );
  } catch {
    value = 'system';
  }
  known = {spec, value};
  return value;
}

export const AstryxAppearance: AstryxAppearanceApi = {
  isAvailable: () => module() !== null,
  getOverride: () => current(module()),
  getRunOverride() {
    const spec = module();
    // `AstryxAppearance.run-override`, and the method itself (an earlier binary: the method alone): a binary without it reads null.
    if (
      spec === null ||
      typeof spec.getRunOverride !== 'function' ||
      !hasContractFeature('AstryxAppearance', 'run-override', () => true)
    ) {
      return null;
    }
    try {
      const value: unknown = spec.getRunOverride();
      return typeof value === 'string' && VALUES.has(value)
        ? (value as AppearanceOverride)
        : null;
    } catch {
      return null;
    }
  },
  async setOverride(next, options) {
    if (!VALUES.has(next as string)) {
      return fail<AppearanceOverrideReason>(
        'invalid',
        `Not an appearance override: ${String(next)}`,
      );
    }
    const persist = options?.persist !== false;
    const spec = module();
    // A binary without `AstryxAppearance.persist-false` ignores `persist` and would save the choice: never send it there
    // (an absent module still answers no-module). A binary from before the named features has it from module version 2.
    if (
      !persist &&
      spec !== null &&
      !hasContractFeature('AstryxAppearance', 'persist-false', () =>
        hasModuleVersion(spec, PERSIST_OPTION_VERSION),
      )
    ) {
      return fail<AppearanceOverrideReason>(
        'unsupported',
        'This binary cannot apply an appearance without saving it (AstryxAppearance.persist-false)',
      );
    }
    const raw = await callNative(
      spec,
      'setOverride',
      persist ? {override: next} : {override: next, persist: false},
    );
    if (failed(raw)) {
      return raw;
    }
    if (str(raw?.status) !== 'ok') {
      return failureFrom<AppearanceOverrideReason>(raw, REASONS);
    }
    const value = toOverride(raw?.override);
    // Only a saved choice changes what getOverride() answers; a run-only one leaves the saved choice as it was.
    if (spec !== null && persist) {
      known = {spec, value};
    }
    return {ok: true, override: value};
  },
};

/** @internal Test seam (`/testing`): replace the module (`undefined` restores it, `null` simulates its absence); forgets the kept choice. */
export function setAppearanceModuleForTesting(
  next: Spec | null | undefined,
): void {
  override = next;
  known = null;
}
