// Copyright (c) Meta Platforms, Inc. and affiliates.

// The safe-area module handle, resolved per platform by file suffix (spec imports live only in `.ios.ts` / `.android.ts`,
// as src/native.ts explains). Everywhere else (web, Jest) there is none. The views: native.ts.
import type {Spec as SafeAreaSpec} from '../specs/NativeAstryxSafeArea';

export const safeAreaModule: SafeAreaSpec | null = null;
