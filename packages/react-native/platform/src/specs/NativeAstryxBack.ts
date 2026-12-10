// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for the Android root back gate (android/…/AstryxBackModule.kt). The library tells the shell activity
 * (AstryxReactActivity) whether JavaScript can consume a back press at the root now — a BackRegistry consumer, a direct
 * BackHandler listener, or a navigator that can go back (a guard-held removal counts) — and the activity enables its
 * one back callback only then, so with nothing to consume the system plays its back-to-home animation (Android 16
 * predictive back). Until the first call, and after the runtime goes away, the activity sends every press to React
 * Native, as ReactActivity does. A Preview project's runtime may call it and changes nothing (the module acts for the
 * app's own runtime only: the activity's back is the app's). iOS has no module (back is native there).
 *
 * Version history: 1 — initial.
 * Owner: @astryxdesign/react-native. Platforms: Android. Since: 2026-11-10. Stability:
 * exploration.
 */
import {TurboModuleRegistry} from 'react-native';
import type {TurboModule} from 'react-native';

export type RootBackRequest = {
  /** Whether JavaScript can consume a back press at the root now. */
  enabled: boolean;
};

export interface Spec extends TurboModule {
  /**
   * Spec evolution rules (README): `version` is this module's behaviour revision (see the history above). JavaScript
   * reads it through moduleVersion() (src/modules.ts), which answers null for a binary built before it existed.
   */
  getConstants(): {version: number};
  /** Whether JavaScript can consume a back press at the root now (the activity's back callback follows it). */
  setRootBackEnabled?(request: RootBackRequest): void;
}

/** This module's behaviour revision, `getConstants().version`: the latest entry of the version history above (contracts.json reads it). */
export const REVISION = 1;

export default TurboModuleRegistry.get<Spec>('AstryxBack');
