// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for the vector view's report (ios/vector/AstryxVectorInfo.mm; android/…/vector/AstryxVectorInfoModule.kt):
 * a constant-only TurboModule whose `version` is the highest `VectorScene` wire version AstryxVectorView reads in
 * this binary, so a JavaScript bundle newer than its binary writes scenes the binary can draw (`AstryxVectorInfo`,
 * src/vector/vectorInfo.ts).
 *
 * Owner: @astryxdesign/react-native. Platforms: iOS, Android. Since: 2026-11-09.
 * Stability: exploration.
 * Version history: 1 — initial.
 */
import {TurboModuleRegistry} from 'react-native';
import type {TurboModule} from 'react-native';

export interface Spec extends TurboModule {
  getConstants(): {version: number};
}

/** This module's behaviour revision, `getConstants().version`: the latest entry of the version history above (contracts.json reads it). */
export const REVISION = 1;

export default TurboModuleRegistry.get<Spec>('AstryxVectorInfo');
