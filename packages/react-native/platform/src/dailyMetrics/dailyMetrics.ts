// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `AstryxDailyMetrics`: the system's own last day of measurements of this app, as iOS's MetricKit delivers it (about once
 * a day, on a real device; never on the Simulator) — scroll hitches, peak memory and the median time to the first frame
 * after a launch, with the range they cover. On-device only: the platform keeps the latest payload on the device and
 * sends it nowhere. Never rejects.
 *
 *   const day = await AstryxDailyMetrics.latest();
 *   if (day.ok && day.metrics !== null) showLastDay(day.metrics.hitchMsPerS, day.metrics.peakMemoryBytes);
 *
 * - iOS: opt-in (Info.plist `AstryxDailyMetrics` = YES). With it the module's own MetricKit subscriber, added once per
 *   process at launch beside any subscriber the app adds (MetricKit delivers every payload to each; the platform never
 *   removes one), keeps the payload whose range ends last. `metrics` is null until one has arrived on this device, and
 *   always without the opt-in (no subscriber is added).
 * - Android: the OS delivers no on-device daily metrics (Android vitals live in the Play Console), so `latest()` answers
 *   the module reason `os` — a platform limit, not the binary-age `unsupported` (src/result.ts).
 *   `AstryxPlatformInfo.supports('dailyMetrics.systemReport')` is the probe (false there).
 * - A Preview project's runtime: `not-allowed` (the host's measurements are not a project's to read).
 *
 * Each measure is the platform's own, in its own unit; a metric the payload does not carry is null.
 */
import {Platform} from 'react-native';
import type {AstryxCapability} from '../capability';
import {moduleVersion} from '../modules';
import {callNative, failed, failureFrom, num, str} from '../nativeCall';
import {fail} from '../result';
import type {AstryxResult} from '../result';
import type {Spec} from '../specs/NativeAstryxDailyMetrics';
import {dailyMetricsModule} from './module';

/** One payload: the day it covers and what the system measured in it. */
export interface DailyMetrics {
  /** The range the payload covers (`timeStampBegin` … `timeStampEnd`), epoch milliseconds. */
  readonly beganAt: number;
  readonly endedAt: number;
  /** Scroll hitch time ratio: milliseconds of hitches per second of scrolling; null when the payload has none. */
  readonly hitchMsPerS: number | null;
  /** The peak memory the system recorded, in bytes; null when the payload has none. */
  readonly peakMemoryBytes: number | null;
  /** The median time to the first frame after a launch (the middle of the histogram bucket holding the median count), in milliseconds; null when the payload has none. */
  readonly firstDrawMedianMs: number | null;
  /** The app version and build the payload describes ('' when it names none): a day can cover the build before an update. */
  readonly appVersion: string;
  readonly build: string;
}

/**
 * Besides the common reasons: `os` — this OS delivers no daily metrics (Android); `unavailable` — the kept payload could
 * not be read.
 */
export type DailyMetricsReason = 'os' | 'unavailable';

/** `metrics` is null until a payload has arrived on this device. */
export type DailyMetricsResult = AstryxResult<
  {metrics: DailyMetrics | null},
  DailyMetricsReason
>;

/** The shape of `AstryxDailyMetrics` (what apps program against; `/testing` ships `mockDailyMetrics()` for it). */
export interface AstryxDailyMetricsApi extends AstryxCapability {
  /** The latest payload the system delivered on this device, or null before one; `os` on Android. */
  latest(): Promise<DailyMetricsResult>;
}

const REASONS: ReadonlySet<string> = new Set<DailyMetricsReason | 'error'>([
  'os',
  'unavailable',
  'error',
]);

let override: Spec | null | undefined;
const module = (): Spec | null =>
  override !== undefined ? override : dailyMetricsModule;

/** A metric the payload carries: a finite, non-negative number; else null. */
const metric = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0
    ? value
    : null;

export const AstryxDailyMetrics: AstryxDailyMetricsApi = {
  isAvailable: () => module() !== null,
  version: () => moduleVersion(module()),
  async latest() {
    const current = module();
    if (current === null && Platform.OS === 'android')
      return fail<DailyMetricsReason>(
        'os',
        'Android delivers no on-device daily metrics',
      );
    const raw = await callNative(current, 'getLatest', {});
    if (failed(raw)) return raw;
    if (str(raw?.status) !== 'ok')
      return failureFrom<DailyMetricsReason>(raw, REASONS);
    if (raw?.hasPayload !== true) return {ok: true, metrics: null};
    return {
      ok: true,
      metrics: {
        beganAt: num(raw?.beganAt),
        endedAt: num(raw?.endedAt),
        hitchMsPerS: metric(raw?.hitchMsPerS),
        peakMemoryBytes: metric(raw?.peakMemoryBytes),
        firstDrawMedianMs: metric(raw?.firstDrawMedianMs),
        appVersion: str(raw?.appVersion),
        build: str(raw?.build),
      },
    };
  },
};

/** @internal Test seam (`/testing`): replace the module (`undefined` restores it, `null` simulates its absence). */
export function setDailyMetricsModuleForTesting(
  next: Spec | null | undefined,
): void {
  override = next;
}
