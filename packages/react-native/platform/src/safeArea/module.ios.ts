// Copyright (c) Meta Platforms, Inc. and affiliates.

// iOS: the safe-area TurboModule (ios/safeArea/AstryxSafeArea.mm), or null where it is not linked. The one place
// its handle is read (spec rule R6). The views are in native.ios.ts.
import safeArea from '../specs/NativeAstryxSafeArea';
import type {Spec as SafeAreaSpec} from '../specs/NativeAstryxSafeArea';

export const safeAreaModule: SafeAreaSpec | null = safeArea ?? null;
