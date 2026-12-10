// Copyright (c) Meta Platforms, Inc. and affiliates.

// iOS: the crash reports TurboModule (ios/crash/AstryxCrashReports.mm), or null where the native side is not linked.
// The one place its handle is read (spec rule R6).
import nativeCrashReports from '../specs/NativeAstryxCrashReports';
import type {Spec} from '../specs/NativeAstryxCrashReports';

export const crashReportsModule: Spec | null = nativeCrashReports ?? null;
