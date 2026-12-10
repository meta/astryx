// Copyright (c) Meta Platforms, Inc. and affiliates.

// The crash reports TurboModule handle, resolved per platform by file suffix (spec imports live only in `.ios.ts` /
// `.android.ts`, as native.ts explains). Everywhere else (web, Jest) there is none: AstryxCrashReports.isAvailable() is false.
import type {Spec} from '../specs/NativeAstryxCrashReports';

export const crashReportsModule: Spec | null = null;
