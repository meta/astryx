// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for the platform's appearance override (ios/appearance/AstryxAppearance.mm;
 * android/…/appearance/AstryxAppearanceModule.kt): the app's own light / dark choice, saved natively so the generated
 * shell applies it before the first frame of every launch (the window's user interface style on iOS, AppCompat's default
 * night mode at process start on Android), and applied to the app's windows at once when it changes. The wrapper is `AstryxAppearance`
 * in src/appearanceOverride/appearanceOverride.ts.
 *
 * Why native: a choice the JavaScript applies after it starts reaches the screen one launch-to-first-render later, so with
 * a saved choice opposite the system the status bar glyphs and the window start in the system's style and cross-fade
 * (the doc app's saved Light/Dark). The launch storyboard / splash cannot follow it (the system draws it
 * before any app code runs); the first frame of the app's window does.
 *
 * Owner: @astryxdesign/react-native. Platforms: iOS, Android. Since: 2026-11-12. Stability: exploration.
 *
 *   override  'light' | 'dark' | 'system' ('system': nothing saved; the window follows the system). Strings on the
 *             wire, never a codegen enum (rule 15): a newer JavaScript may send a value an older binary does not know,
 *             which it answers `error` / `invalid` instead of crashing.
 *
 * The app's runtime only: a Preview project's runtime is answered `not-allowed` (the host app's appearance is not a
 * project's to change) and reads `initialOverride` as 'system'.
 *
 * What it carries: `initialOverride` (the saved choice when the constants are read, so the first render agrees with the
 * first frame) and `setOverride` (R4 request object, R11 status vocabulary; it saves the choice and applies it to the
 * app's windows), with the request's optional `persist`: `false` applies the override to the app's windows for this run
 * only, writing nothing to the saved store (and, on Android, never handing it to the system as the app's night mode,
 * which outlives the process); `initialOverride` and every later launch keep the saved choice. `getRunOverride()`
 * (synchronous: the run-only override in force, `''` when the saved choice is), and the app's opt-in launch link: with
 * the config plugin's `appearance.launchLinkParameter` set (Android `<application>` meta-data
 * `org.astryx.platform.appearance.launchLinkParameter`, iOS Info.plist `AstryxAppearanceLaunchLinkParameter`), a link on
 * one of the app's own schemes whose named query parameter is `light`, `dark` or `system` is applied natively as a
 * run-only override before the first frame (cold) or when it arrives (warm), exactly as `persist: false`; nothing is
 * saved. A binary without `getRunOverride` (the wrapper detects the method and reads null) also ignores the opt-in.
 *
 * Version history: 1 — initial.
 */
import {TurboModuleRegistry} from 'react-native';
import type {TurboModule} from 'react-native';

export type AppearanceOverrideRequest = {
  /** `light`, `dark` or `system`. */
  override: string;
  /**
   * Version 2. Absent or `true`: save the choice (version 1's behaviour). `false`: apply it to the app's windows for this
   * run only and save nothing; the saved choice stays as it was (it is what `initialOverride` and the next launch read).
   */
  persist?: boolean;
};

export type AppearanceOverrideResult = {
  /** `ok` or `error`. */
  status: string;
  /** For `error`: `not-allowed` (a Preview project's runtime), `invalid` (an override this binary does not know), `error`. */
  reason: string;
  message: string;
  /** The override in force after the call (the saved one when the call failed; with `persist: false`, the run's own). */
  override: string;
};

export interface Spec extends TurboModule {
  getConstants(): {
    version: number;
    /** The saved override when the constants were read ('system' when none). */
    initialOverride?: string;
  };
  /** Optional, as every method of a module newer than the frozen first-release lists (rule R3); the wrapper checks it. */
  setOverride?(
    request: AppearanceOverrideRequest,
  ): Promise<AppearanceOverrideResult>;
  /**
   * Synchronous (optional: the wrapper detects it): this run's own override (a `persist: false` change, or the opted-in launch link's) —
   * `light`, `dark` or `system` — or `''` when the saved choice is in force (and always in a Preview project's runtime).
   */
  getRunOverride?(): string;
}

/** This module's behaviour revision, `getConstants().version`: the latest entry of the version history above (contracts.json reads it). */
export const REVISION = 1;

export default TurboModuleRegistry.get<Spec>('AstryxAppearance');
