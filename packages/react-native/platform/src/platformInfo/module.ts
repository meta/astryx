// Copyright (c) Meta Platforms, Inc. and affiliates.

// The platform info TurboModule handle, resolved per platform by file suffix (spec imports live only in `.ios.ts` /
// `.android.ts`, as native.ts explains). Everywhere else (web, Jest) there is none.
import type {Spec as PlatformInfoSpec} from '../specs/NativeAstryxPlatformInfo';

export const platformInfoModule: PlatformInfoSpec | null = null;
