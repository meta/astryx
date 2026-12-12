// Copyright (c) Meta Platforms, Inc. and affiliates.

// iOS and Android: the platform info TurboModule (ios/AstryxPlatformInfo.mm; android/…/AstryxPlatformInfoModule.kt), or
// null where the native side is not linked. The one place its handle is read (spec rule R6).
import platformInfo from '../specs/NativeAstryxPlatformInfo';
import type {Spec as PlatformInfoSpec} from '../specs/NativeAstryxPlatformInfo';

export const platformInfoModule: PlatformInfoSpec | null = platformInfo ?? null;
