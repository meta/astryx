// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The platform's launch measures: what happens once per runtime while the app starts, measured whether or not the
 * library's recorder (`AstryxPerformance`, src/platform/performance) is on — it happens while the bundle loads or at
 * the first render, before any app code could have started recording.
 *
 * - The FIRST read of a native module's constants the first frame depends on (the safe area's window metrics, the
 *   accessibility settings): how long the JavaScript thread spent in it (`measureFirstRead`). On iOS the native modules
 *   seed their records on the main thread at launch (AstryxSafeArea.mm, AstryxAccessibilitySettings.mm), so a read
 *   answers from the record without a main-queue hop: a measure longer than a frame says the read fell back to the
 *   synchronous main-queue path, or that the module did more than read its record.
 * - The runtime's first content frame (`recordFirstFrame`): from React Native's startup start
 *   (`performance.rnStartupTiming.startTime`, the host's creation) to the first screen's first content layout, which the
 *   app (or a router) reports when it happens. Its detail carries `wallMs`, the wall clock at that layout, so a script
 *   that notes the clock as it launches the process can work out process launch → first frame.
 *
 * Each is one standard `performance.measure` named `astryx.launch.<metric>` (no start mark: the instants are known
 * when the measure is made) with a flat `detail`, kept here with its detail for `AstryxPerformance.getLaunchEntries()`
 * and `dump()` (React Native 0.88 keeps `detail` out of `performance.getEntries()`). One measure per name per runtime:
 * a later call for a recorded name does nothing. Without `performance` (an engine without User Timing) the reads run
 * unmeasured and nothing is kept. The record is per JavaScript runtime (module state): a Preview project's runtime
 * keeps its own, and the app's never contains a project's.
 */
import {reportFirstContent} from './launchHold';

/** The launch measures' names: `astryx.launch.<metric>`. */
export const LAUNCH_MEASURES = {
  /** The safe-area module's constants (`initialWindowMetrics`), read when the safe-area wrapper loads. */
  safeAreaConstants: 'astryx.launch.safe-area-constants',
  /** The accessibility-settings module's constants (`initialSettings`), read when the first snapshot is needed. */
  accessibilitySettingsConstants:
    'astryx.launch.accessibility-settings-constants',
  /** The runtime's first content frame: React Native's startup start to the first screen's first content layout. */
  firstFrame: 'astryx.launch.first-frame',
} as const;

export type LaunchMeasureName =
  (typeof LAUNCH_MEASURES)[keyof typeof LAUNCH_MEASURES];

/** A flat detail: names, counts and clock readings; never params or anything a person typed. */
export type LaunchMeasureDetail = Readonly<
  Record<string, string | number | boolean | null>
>;

/** One launch measure: the standard `PerformanceEntry.toJSON()` fields plus the detail (milliseconds on the `performance.now()` clock). */
export type LaunchMeasureEntry = Readonly<{
  name: LaunchMeasureName;
  entryType: 'measure';
  startTime: number;
  duration: number;
  detail: LaunchMeasureDetail;
}>;

type PerformanceLike = {
  now(): number;
  measure?(
    name: string,
    options?: {start?: number; end?: number; detail?: unknown},
  ): unknown;
  rnStartupTiming?: Record<string, unknown>;
};

const entries: LaunchMeasureEntry[] = [];
const recorded = new Set<LaunchMeasureName>();

function performanceOf(): PerformanceLike | null {
  const candidate = (globalThis as {performance?: unknown}).performance as
    PerformanceLike | undefined;
  return candidate !== undefined &&
    candidate !== null &&
    typeof candidate.now === 'function'
    ? candidate
    : null;
}

/** Whether `name` has been recorded in this runtime. */
export function hasLaunchMeasure(name: LaunchMeasureName): boolean {
  return recorded.has(name);
}

/**
 * Records `name` once per runtime from `startTime` to `endTime` (the `performance.now()` clock): the entry is kept and
 * emitted as `performance.measure`. Null when the name was recorded already or the runtime has no `performance`.
 */
export function recordLaunchMeasure(
  name: LaunchMeasureName,
  startTime: number,
  endTime: number,
  detail: LaunchMeasureDetail,
): LaunchMeasureEntry | null {
  if (recorded.has(name)) {
    return null;
  }
  const performance = performanceOf();
  if (performance === null) {
    return null;
  }
  recorded.add(name);
  const end = Math.max(startTime, endTime);
  try {
    performance.measure?.(name, {start: startTime, end, detail});
  } catch {
    // Kept below regardless: the entry list is what the dump reads.
  }
  const entry: LaunchMeasureEntry = {
    name,
    entryType: 'measure',
    startTime,
    duration: end - startTime,
    detail,
  };
  entries.push(entry);
  return entry;
}

/**
 * Runs `read` — a module's constants read — and, the first time for `name` in this runtime, measures it. Later calls
 * run `read` unmeasured. What `read` returns or throws passes through unchanged.
 */
export function measureFirstRead<T>(
  name: LaunchMeasureName,
  module: string,
  read: () => T,
): T {
  const performance = performanceOf();
  if (recorded.has(name) || performance === null) {
    return read();
  }
  const startTime = performance.now();
  try {
    return read();
  } finally {
    recordLaunchMeasure(name, startTime, performance.now(), {module});
  }
}

/**
 * The runtime's first content frame, reported by whoever lays out the first screen's content (the app's first screen,
 * a router's initial route): `astryx.launch.first-frame` from React Native's startup start
 * (`performance.rnStartupTiming.startTime`; the clock's origin where the runtime has none — `detail.from` says which)
 * to now, with `detail.wallMs` (the wall clock now, `Date.now()`). Once per runtime: later calls do nothing.
 */
export function recordFirstFrame(
  detail: LaunchMeasureDetail,
): LaunchMeasureEntry | null {
  // The app's first content frame: the Android shell lets its launch window go (launchHold.ts; once per runtime).
  reportFirstContent();
  const performance = performanceOf();
  if (performance === null || recorded.has(LAUNCH_MEASURES.firstFrame)) {
    return null;
  }
  const endTime = performance.now();
  let startTime = 0;
  let from = 'time-origin';
  try {
    const startup = performance.rnStartupTiming?.startTime;
    if (
      typeof startup === 'number' &&
      Number.isFinite(startup) &&
      startup <= endTime
    ) {
      startTime = startup;
      from = 'react-native-startup';
    }
  } catch {
    // A runtime whose startup timing throws: measured from the clock's origin.
  }
  return recordLaunchMeasure(LAUNCH_MEASURES.firstFrame, startTime, endTime, {
    ...detail,
    from,
    wallMs: Date.now(),
  });
}

/** The launch measures recorded so far in this runtime, oldest first (a copy; at most one per name). */
export function launchMeasures(): readonly LaunchMeasureEntry[] {
  return [...entries];
}

/** @internal Test seam: forgets the measures, so each name can be recorded again. */
export function resetLaunchMeasuresForTesting(): void {
  entries.length = 0;
  recorded.clear();
}
