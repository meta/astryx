// Copyright (c) Meta Platforms, Inc. and affiliates.

// The accessibility settings module handle, resolved per platform by file suffix (spec imports live only in `.ios.ts` /
// `.android.ts`, as src/native.ts explains). Everywhere else (web, Jest) there is none.
import type {Spec as AccessibilitySettingsSpec} from '../specs/NativeAstryxAccessibilitySettings';

export const accessibilitySettingsModule: AccessibilitySettingsSpec | null =
  null;
