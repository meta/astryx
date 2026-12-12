// Copyright (c) Meta Platforms, Inc. and affiliates.

// Android: no native module yet (the registry answers null until one is linked); the wrapper's AccessibilityInfo fallback
// answers. The one place its handle is read (spec rule R6).
import accessibilitySettings from '../specs/NativeAstryxAccessibilitySettings';
import type {Spec as AccessibilitySettingsSpec} from '../specs/NativeAstryxAccessibilitySettings';

export const accessibilitySettingsModule: AccessibilitySettingsSpec | null =
  accessibilitySettings ?? null;
