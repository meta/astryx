// Copyright (c) Meta Platforms, Inc. and affiliates.

// Android: no native side yet (iOS first); the handle is read here all the same (spec rule R6), so a later Android
// module is picked up without a JavaScript change.
import nativeCrashReports from '../specs/NativeAstryxCrashReports';
import type {Spec} from '../specs/NativeAstryxCrashReports';

export const crashReportsModule: Spec | null = nativeCrashReports ?? null;
