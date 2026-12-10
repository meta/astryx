// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for the platform's accessibility settings module (ios/accessibilitySettings/AstryxAccessibilitySettings.mm):
 * the system display settings that native glass and system bars follow on their own, published as one snapshot so
 * Astryx-drawn chrome can follow them too. The wrapper is `AstryxAccessibilitySettings` in
 * src/accessibilitySettings/accessibilitySettings.ts.
 *
 * Owner: @astryxdesign/react-native. Platforms: iOS (Android: the handle is null until a module ships; the wrapper's
 * React Native AccessibilityInfo fallback answers).
 * Since: 2026-11-10. Stability: exploration.
 *
 * Every key is a boolean and always present; a setting the OS version does not have reads false.
 *   isReduceTransparency         UIAccessibilityIsReduceTransparencyEnabled (+ …StatusDidChangeNotification)
 *   isIncreaseContrast           UIAccessibilityDarkerSystemColorsEnabled (Settings: Increase Contrast)
 *   isReduceMotion               UIAccessibilityIsReduceMotionEnabled
 *   prefersCrossFadeTransitions  UIAccessibilityPrefersCrossFadeTransitions (iOS 14+; Reduce Motion's "Prefer
 *                                Cross-Fade Transitions"). Named as the OS and React Native's AccessibilityInfo name it,
 *                                so it keeps `prefers*` rather than `is*` (the README's Names allow both for booleans).
 *   isBoldText                   UIAccessibilityIsBoldTextEnabled
 *   isReduceBrightEffects        AXReduceHighlightingEffectsEnabled (iOS 26.4+, Accessibility framework; Settings: Reduce
 *                                Bright Effects); false before 26.4
 *   isShowBorders                AXShowBordersEnabled (iOS 26.1+; Settings: Show Borders), before 26.1
 *                                UIAccessibilityButtonShapesEnabled (the setting it replaced)
 * Not here: Liquid Glass's Clear / Tinted appearance (iOS 26.1). No public API reports the person's choice (UIGlassEffect
 * takes an app-chosen style; nothing reads the system setting), so native glass follows it and drawn chrome cannot.
 *
 * Version history: 1 — initial.
 */
import {TurboModuleRegistry} from 'react-native';
import type {CodegenTypes, TurboModule} from 'react-native';

export type AccessibilitySettingsSnapshot = {
  isReduceTransparency: boolean;
  isIncreaseContrast: boolean;
  isReduceMotion: boolean;
  prefersCrossFadeTransitions: boolean;
  isBoldText: boolean;
  isReduceBrightEffects: boolean;
  isShowBorders: boolean;
};

export type AccessibilitySettingsRequest = {
  /** Reserved; pass `{}`. */
  detail?: boolean;
};

export type AccessibilitySettingsResult = {
  /** `ok` or `error`. */
  status: string;
  /** For `error`: `unavailable` (the module was invalidated, as during a reload) or `error`. */
  reason: string;
  message: string;
  isReduceTransparency: boolean;
  isIncreaseContrast: boolean;
  isReduceMotion: boolean;
  prefersCrossFadeTransitions: boolean;
  isBoldText: boolean;
  isReduceBrightEffects: boolean;
  isShowBorders: boolean;
};

export interface Spec extends TurboModule {
  getConstants(): {
    version: number;
    /** The settings when the constants were read; absent if the native side could not read them. */
    initialSettings?: AccessibilitySettingsSnapshot;
  };
  /** The settings now (optional: it postdates the frozen first-release lists, rule R3). */
  getSettings?(
    request: AccessibilitySettingsRequest,
  ): Promise<AccessibilitySettingsResult>;
  /** The whole snapshot after each real change (never repeated while it stays the same). */
  readonly onSettingsChange: CodegenTypes.EventEmitter<AccessibilitySettingsSnapshot>;
}

/** This module's behaviour revision, `getConstants().version`: the latest entry of the version history above (contracts.json reads it). */
export const REVISION = 1;

export default TurboModuleRegistry.get<Spec>('AstryxAccessibilitySettings');
