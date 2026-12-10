// Copyright (c) Meta Platforms, Inc. and affiliates.

// iOS: the appearance override TurboModule (ios/appearance/AstryxAppearance.mm), or null where it is not linked. The one
// place its handle is read (spec rule R6).
import appearance from '../specs/NativeAstryxAppearance';
import type {Spec as AppearanceSpec} from '../specs/NativeAstryxAppearance';

export const appearanceModule: AppearanceSpec | null = appearance ?? null;
