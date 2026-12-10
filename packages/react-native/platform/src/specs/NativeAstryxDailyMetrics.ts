// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for the daily metrics module (ios/dailyMetrics/AstryxDailyMetrics.mm): the system's own last day of
 * measurements of this app — MetricKit's `MXMetricPayload`, which iOS delivers about once a day on a real device (none on
 * the Simulator) — kept on the device and never sent anywhere. The module's own subscriber is added to
 * `MXMetricManager` once per process at launch, beside any the app adds (MetricKit delivers every payload to every
 * subscriber; the platform never removes one). It keeps one payload, the one whose range ends last, in
 * `Application Support/AstryxDailyMetrics/latest.json` (excluded from the device backup: it describes this device). The
 * wrapper is `AstryxDailyMetrics` in src/dailyMetrics/dailyMetrics.ts.
 *
 * Owner: @astryxdesign/react-native. Platforms: iOS (Android delivers no on-device daily metrics: the wrapper answers the
 * module reason `os` there). Since: 2026-11-12. Stability: exploration.
 *
 * Version history: 1 — initial.
 */
import {TurboModuleRegistry} from 'react-native';
import type {TurboModule} from 'react-native';

export type DailyMetricsRequest = {
  /** Reserved; pass `{}`. */
  detail?: boolean;
};

export type DailyMetricsResult = {
  /** `ok` or `error`. */
  status: string;
  /** Whether a payload has arrived on this device; false: every field below is 0 or ''. */
  hasPayload: boolean;
  /** The payload's range (`timeStampBegin` … `timeStampEnd`), epoch milliseconds. */
  beganAt: number;
  endedAt: number;
  /** `animationMetrics.scrollHitchTimeRatio`: milliseconds of hitches per second of scrolling; absent when the payload has none. */
  hitchMsPerS?: number;
  /** `memoryMetrics.peakMemoryUsage`, in bytes; absent when the payload has none. */
  peakMemoryBytes?: number;
  /** The median of `applicationLaunchMetrics.histogrammedTimeToFirstDraw` (the middle of the bucket holding the median count), in milliseconds; absent when the payload has none. */
  firstDrawMedianMs?: number;
  /** The app version (`latestApplicationVersion`) and build (`metaData.applicationBuildVersion`) the payload describes; '' when it names none. */
  appVersion: string;
  build: string;
  /** '' when `ok`; `unavailable` (the kept payload cannot be read) or the common `not-allowed` (a Preview project's runtime). */
  reason: string;
  message: string;
};

export interface Spec extends TurboModule {
  getConstants(): {version: number};
  /** The kept payload (optional: it postdates the frozen first-release lists, rule R3). */
  getLatest?(request: DailyMetricsRequest): Promise<DailyMetricsResult>;
}

/** This module's behaviour revision, `getConstants().version`: the latest entry of the version history above (contracts.json reads it). */
export const REVISION = 1;

export default TurboModuleRegistry.get<Spec>('AstryxDailyMetrics');
