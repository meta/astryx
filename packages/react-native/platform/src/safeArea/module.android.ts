// Copyright (c) Meta Platforms, Inc. and affiliates.

// Android: the safe-area TurboModule (android/…/safeArea/AstryxSafeAreaModule.kt), or null where it is not linked. The one place
// its handle is read (spec rule R6). The views are in native.android.ts.
import safeArea from '../specs/NativeAstryxSafeArea';
import type {Spec as SafeAreaSpec} from '../specs/NativeAstryxSafeArea';

export const safeAreaModule: SafeAreaSpec | null = safeArea ?? null;
