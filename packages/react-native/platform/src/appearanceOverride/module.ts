// Copyright (c) Meta Platforms, Inc. and affiliates.

// The appearance override module handle, resolved per platform by file suffix (spec imports live only in `.ios.ts` /
// `.android.ts`, as src/native.ts explains). Everywhere else (web, Jest) there is none.
import type {Spec as AppearanceSpec} from '../specs/NativeAstryxAppearance';

export const appearanceModule: AppearanceSpec | null = null;
