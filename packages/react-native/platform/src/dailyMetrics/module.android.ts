// Copyright (c) Meta Platforms, Inc. and affiliates.

// Android: no native module (Android delivers no on-device daily metrics), so the registry answers null and the wrapper
// answers the module reason `os`. The one place its handle is read (spec rule R6).
import dailyMetrics from '../specs/NativeAstryxDailyMetrics';
import type {Spec as DailyMetricsSpec} from '../specs/NativeAstryxDailyMetrics';

export const dailyMetricsModule: DailyMetricsSpec | null = dailyMetrics ?? null;
