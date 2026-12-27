// Copyright (c) Meta Platforms, Inc. and affiliates.

// Android: the appearance override TurboModule (android/…/appearance/AstryxAppearanceModule.kt), or null where it is not
// linked. The one place its handle is read (spec rule R6).
import appearance from '../specs/NativeAstryxAppearance';
import type {Spec as AppearanceSpec} from '../specs/NativeAstryxAppearance';

export const appearanceModule: AppearanceSpec | null = appearance ?? null;
