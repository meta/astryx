// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for the Android cold launch's hand-offs (android/…/AstryxLaunchModule.kt) between the shell activity
 * (AstryxReactActivity, or the app-lifecycle host for an app's own activity) and the library:
 * - `holdUntilFirstContent()` (synchronous): JavaScript will report its first content. The activity keeps the system's
 *   launch window — the splash screen on API 31+, the window background below — on screen from its creation; without
 *   this word it lets go as soon as the React root's first content appears (plus a short grace for a later commit to
 *   say it), as an app without a reporter (another router, no router) needs. With it, the window stays until
 *   `firstContent()` or a time bound (2.5 s). The library says it from the first render of its router root
 *   (`NavigationRoot`), before that render's views mount; it answers whether a hold is running.
 * - `firstContent()`: the app's first content is laid out; the activity lets its launch window go at the next frame.
 *   The library calls it once per runtime, from the first focused screen's first content layout (the router) or
 *   `AstryxPerformance.markFirstFrame`, whichever comes first.
 * - `initialURL()`: the launch URL, synchronously — what `Linking.getInitialURL()` answers (the launch intent's data for
 *   a VIEW or NDEF_DISCOVERED action), or null when the app was launched without one. The router's default linking uses
 *   it to build the first state in its first render (a cold deep link shows its screen first, with no empty frame).
 * All act for the app's own runtime only: in a Preview project's runtime `holdUntilFirstContent` answers false,
 * `firstContent` does nothing and `initialURL` answers null (the library does not read it there). iOS has no module (the launch screen stays until the first frame
 * there, and the asynchronous initial URL read is unchanged).
 *
 * Version history: 1 — initial.
 *
 * Owner: @astryxdesign/react-native. Platforms: Android. Since: 2026-11-17. Stability:
 * exploration.
 */
import {TurboModuleRegistry} from 'react-native';
import type {TurboModule} from 'react-native';

export interface Spec extends TurboModule {
  /**
   * Spec evolution rules (README): `version` is this module's behaviour revision (see the history above). JavaScript
   * reads it through moduleVersion() (src/modules.ts), which answers null for a binary built before it existed.
   */
  getConstants(): {version: number};
  /**
   * JavaScript will report its first content (`firstContent`): the launch window stays until then or the bound, instead of
   * going once the root's first content appears. Synchronous; true when a launch hold is running.
   */
  holdUntilFirstContent?(): boolean;
  /** The app's first content is laid out: the activity lets its launch window go at the next frame. */
  firstContent?(): void;
  /** The launch URL (Linking.getInitialURL()'s answer), synchronously; null when launched without one or in a project. */
  initialURL?(): string | null;
}

/** This module's behaviour revision, `getConstants().version`: the latest entry of the version history above (contracts.json reads it). */
export const REVISION = 1;

export default TurboModuleRegistry.get<Spec>('AstryxLaunch');
