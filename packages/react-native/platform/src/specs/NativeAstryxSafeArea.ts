// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for the platform's safe-area module (ios/safeArea/AstryxSafeArea.mm; android/…/safeArea/
 * AstryxSafeAreaModule.kt): constants only. `initialWindowMetrics` is the key window's safe-area insets and frame when the
 * module is first read (iOS: the key window's `safeAreaInsets`; Android: the activity window's root insets for
 * `systemBars | displayCutout`, the keyboard excluded, in dp), absent when there is no window yet. `SafeAreaProvider`
 * starts from it, so the first frame lays out with real numbers instead of zeros (design note §6). The live values
 * come from the `AstryxSafeAreaProvider` view's `onInsetsChange`.
 *
 * Owner: @astryxdesign/react-native. Platforms: iOS, Android. Since: 2026-11-10.
 * Stability: exploration.
 *
 * Version history: 1 — initial.
 */
import {TurboModuleRegistry} from 'react-native';
import type {TurboModule} from 'react-native';
import type {CodegenTypes} from 'react-native';

export type SafeAreaModuleInsets = {
  top: CodegenTypes.Double;
  right: CodegenTypes.Double;
  bottom: CodegenTypes.Double;
  left: CodegenTypes.Double;
};

export type SafeAreaModuleFrame = {
  x: CodegenTypes.Double;
  y: CodegenTypes.Double;
  width: CodegenTypes.Double;
  height: CodegenTypes.Double;
};

export interface Spec extends TurboModule {
  getConstants(): {
    version: number;
    /** The key window's metrics when the module was first read; absent without a window. */
    initialWindowMetrics?: {
      insets: SafeAreaModuleInsets;
      frame: SafeAreaModuleFrame;
    };
  };
}

/** This module's behaviour revision, `getConstants().version`: the latest entry of the version history above (contracts.json reads it). */
export const REVISION = 1;

export default TurboModuleRegistry.get<Spec>('AstryxSafeArea');
