// Copyright (c) Meta Platforms, Inc. and affiliates.

// iOS: the accessibility settings TurboModule (ios/accessibilitySettings/AstryxAccessibilitySettings.mm), or null where
// it is not linked. The one place its handle is read (spec rule R6).
import accessibilitySettings from '../specs/NativeAstryxAccessibilitySettings';
import type {Spec as AccessibilitySettingsSpec} from '../specs/NativeAstryxAccessibilitySettings';

export const accessibilitySettingsModule: AccessibilitySettingsSpec | null =
  accessibilitySettings ?? null;
