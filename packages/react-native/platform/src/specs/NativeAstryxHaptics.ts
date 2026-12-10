// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for the haptics TurboModule (ios/haptics/AstryxHaptics.mm, android/…/AstryxHapticsModule.kt).
 * `kind` is one of core's nine UIKit kinds (the library's capabilities/hapticMap resolves a moment to it); iOS plays
 * it with a cached, prepared UIFeedbackGenerator. `androidConstants` are HapticFeedbackConstants names, preferred
 * first; Android plays the first the device's API level has, on the current activity's root view.
 *
 * Version history: 1 — initial.
 * Owner: @astryxdesign/react-native. Platforms: iOS, Android. Since: 2026-11-05. Stability:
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
  /** The module can play: iOS has a Taptic-capable generator API; Android has a window to play on. */
  isSupported(): boolean;
  play(kind: string, androidConstants: ReadonlyArray<string>): void;
  prepare(kind: string): void;
}

/** This module's behaviour revision, `getConstants().version`: the latest entry of the version history above (contracts.json reads it). */
export const REVISION = 1;

export default TurboModuleRegistry.get<Spec>('AstryxHaptics');
