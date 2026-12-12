// Copyright (c) Meta Platforms, Inc. and affiliates.

// iOS: the daily metrics TurboModule (ios/dailyMetrics/AstryxDailyMetrics.mm), or null where it is not linked. The one
// place its handle is read (spec rule R6).
import dailyMetrics from '../specs/NativeAstryxDailyMetrics';
import type {Spec as DailyMetricsSpec} from '../specs/NativeAstryxDailyMetrics';

export const dailyMetricsModule: DailyMetricsSpec | null = dailyMetrics ?? null;
