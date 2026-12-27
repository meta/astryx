// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/platform/performance/marks.ts
 * @input The instrumentation points of the library and of the Astryx router (a screen's first content, a push or pop,
 *   a sheet, menu or popover opening, a list's first rows) and the runtime's own Event Timing and Long Tasks entries
 * @output Standard User Timing entries on the global `performance` — a `performance.mark` at the request and one
 *   `performance.measure` when it completes, both named `astryx.<area>.<metric>` with a `detail` payload — plus a
 *   JavaScript-side record of the same entries (`AstryxPerformance.takeEntries()`, `dump()`) that keeps the detail
 * @position Opt-in. `AstryxPerformance.start()` (or `usePerformanceMarks()` on the app root) turns recording on; off,
 *   every instrumentation point is one boolean read (the router also notes each screen's first layout, a set write)
 *   and nothing touches `performance`.
 *
 * Names: `astryx.<area>.<metric>`, lower-case, hyphenated metric; the area is the surface measured (`screen`,
 * `navigation`, `sheet`, `menu`, `popover`, `list`, `text`), the runtime signal re-emitted (`interaction`, `runtime`) or
 * the platform's launch reads (`launch`: platform/src/performance/launch.ts, measured once per runtime whether or not
 * recording is on, carried by `getLaunchEntries()` and `dump()`). The
 * start mark and the measure of one request share the name; readers key on `entryType`. Measures carry numeric
 * `start`/`end` (the `performance.now()` clock), never a mark name, so two requests in flight cannot pair wrongly.
 * Detail is a flat JSON object of names and counts — a screen or component name, a route key, an action type — never
 * route params, text or anything a person typed.
 *
 * React Native 0.88 facts this file is written for (`react-native/src/private/webapis/performance/`):
 * - `performance.mark(name, {detail})` and `performance.measure(name, {start, end, detail})` exist (Performance.js);
 *   `PerformanceObserver` reports `mark`, `measure`, `event` (Event Timing) and `longtask` entries (Long Tasks are
 *   tasks of 50 ms or more, RuntimeScheduler_Modern.cpp) when the runtime's native performance module is present.
 * - `detail` does not round-trip: `getEntries()`, `getEntriesByType()` and observer callbacks rebuild marks and
 *   measures from the native entry without it (internals/RawPerformanceEntry.js). It reaches native readers only as
 *   the `entry` argument of `reportMark` / `reportMeasure` (a tracing front end). This module therefore
 *   keeps its own copy of every entry it emits, for `takeEntries()` and `dump()`.
 * - Event Timing names are the web's (`touchend`, `click`, `pointerup`, …; EventPerformanceLogger.cpp) and an
 *   entry's `duration` runs from the input's timestamp to the end of the task that handled it, or to the mount of the
 *   rendering update it caused — a tap-to-frame time.
 */
import {Platform} from 'react-native';
import {
  LAUNCH_MEASURES,
  launchMeasures,
  recordFirstFrame,
} from '../../../platform/src/performance/launch';

/** The surfaces that emit marks, the runtime signals re-emitted as marks, and the platform's launch reads. */
export type AstryxPerformanceArea =
  | 'screen'
  | 'navigation'
  | 'sheet'
  | 'menu'
  | 'popover'
  | 'list'
  | 'text'
  | 'interaction'
  | 'runtime'
  | 'launch';
export const ASTRYX_PERFORMANCE_AREAS: readonly AstryxPerformanceArea[] = [
  'screen',
  'navigation',
  'sheet',
  'menu',
  'popover',
  'list',
  'text',
  'interaction',
  'runtime',
  'launch',
];

/** A metric's name: `astryx.<area>.<metric>`. */
export type AstryxPerformanceMetric =
  `astryx.${AstryxPerformanceArea}.${string}`;

/** The metrics the library and the router emit (the budget file's keys). */
export const ASTRYX_PERFORMANCE_METRICS = {
  /** A screen's first content layout, from the navigation action that focused it (initial routes: the root's first render). */
  screenFirstContent: 'astryx.screen.first-content',
  /** A stack push (PUSH, NAVIGATE or REPLACE onto a stack), from its dispatch to the new top screen's transition end. */
  navigationPush: 'astryx.navigation.push',
  /** A stack pop (POP, GO_BACK, POP_TO, POP_TO_TOP), from its dispatch to the revealed screen's transition end. */
  navigationPop: 'astryx.navigation.pop',
  /** A sheet opening, from the open request to the sheet being presented. */
  sheetOpen: 'astryx.sheet.open',
  /** A menu opening, from the open request to the menu being shown. */
  menuOpen: 'astryx.menu.open',
  /** A popover opening, from the open request to the surface laid out in place. */
  popoverOpen: 'astryx.popover.open',
  /** A list's first rows laid out, from the list's first render. */
  listFirstRows: 'astryx.list.first-rows',
  /** A selectable run of prose (Markdown `isSelectable`) laid out at its height, from the run's first render. */
  selectableTextLayout: 'astryx.text.selectable-layout',
  /** Event Timing: a tap (`touchend`) to the end of the work it caused, re-emitted from the runtime's `event` entries. */
  interactionTapToFrame: 'astryx.interaction.tap-to-frame',
  /** Long Tasks: a JavaScript task of `longTaskThresholdMs` or more, re-emitted from the runtime's `longtask` entries. */
  runtimeLongTask: 'astryx.runtime.long-task',
  /** The first read of the safe-area module's constants (the window metrics a first frame is laid out with); once per runtime, recording on or off. */
  launchSafeAreaConstants: LAUNCH_MEASURES.safeAreaConstants,
  /** The first read of the accessibility-settings module's constants (the snapshot a first frame follows); once per runtime, recording on or off. */
  launchAccessibilitySettingsConstants:
    LAUNCH_MEASURES.accessibilitySettingsConstants,
  /** The runtime's first content frame: React Native's startup start to the first screen's first content layout (`markFirstFrame`); once per runtime, recording on or off. */
  launchFirstFrame: LAUNCH_MEASURES.firstFrame,
} as const satisfies Record<string, AstryxPerformanceMetric>;

export type AstryxPerformanceDetailValue = string | number | boolean | null;
/** A flat JSON payload: names and counts, never params or user data. */
export type AstryxPerformanceDetail = Readonly<
  Record<string, AstryxPerformanceDetailValue>
>;

/** One recorded entry: the standard `PerformanceEntry.toJSON()` fields plus the detail. */
export type AstryxPerformanceEntry = Readonly<{
  name: string;
  entryType: 'mark' | 'measure';
  /** Milliseconds on the `performance.now()` clock. */
  startTime: number;
  /** Milliseconds; 0 for a mark. */
  duration: number;
  detail: AstryxPerformanceDetail;
}>;

export type AstryxPerformanceOptions = Readonly<{
  /** Record only these areas (default: every area). */
  areas?: readonly AstryxPerformanceArea[];
  /** Re-emit the runtime's Event Timing entries as `astryx.interaction.tap-to-frame` (default true where reported). */
  recordsEventTiming?: boolean;
  /** Re-emit the runtime's Long Tasks entries as `astryx.runtime.long-task` (default true where reported). */
  recordsLongTasks?: boolean;
  /** Event Timing entries shorter than this are not re-emitted (default 16, the Event Timing minimum). */
  eventDurationThresholdMs?: number;
  /** Long tasks shorter than this are not re-emitted (default 50; React Native reports no shorter task). */
  longTaskThresholdMs?: number;
}>;

/** What the runtime says about itself, for a dump (every field null where unknown). */
export type AstryxPerformanceRuntime = Readonly<{
  engine: 'hermes' | 'other';
  /** Hermes' `Build` runtime property (`Release` / `Debug`). */
  build: string | null;
  /** Hermes' `OSS Release Version` runtime property. */
  version: string | null;
  /** Hermes' `Bytecode Version` runtime property. */
  bytecodeVersion: number | null;
  /** React Native's startup timing (`performance.rnStartupTiming`), milliseconds on the `performance.now()` clock. */
  startup: Readonly<Record<string, number>> | null;
  /** Hermes' heap at the dump (`HermesInternal.getInstrumentedStats`): bytes allocated to live objects and the heap's size. */
  heap: Readonly<{allocatedBytes: number; heapSizeBytes: number}> | null;
}>;

/** The marks dump `scripts/check-perf-budgets.mjs` reads (format `astryx-performance-marks/1`): the launch measures, then the recorded entries. */
export type AstryxPerformanceDump = Readonly<{
  format: 'astryx-performance-marks/1';
  /** Wall-clock time of the dump, ISO 8601. */
  createdAt: string;
  /** `Platform.OS` (`ios`, `android`), or what a host engine reports. */
  platform: string;
  /** The clock `startTime`/`duration` are on. */
  clock: 'performance.now';
  /** `performance.timeOrigin`, milliseconds since the epoch, when the runtime exposes it. */
  timeOriginMs: number | null;
  /** The scenario that produced the entries (the Labs screen's id), when given. */
  scenario: string | null;
  runtime: AstryxPerformanceRuntime;
  entries: readonly AstryxPerformanceEntry[];
}>;

/** A request in flight: `beginMeasure`'s result, ended by `endMeasure`. */
export type PendingMeasure = Readonly<{
  name: AstryxPerformanceMetric;
  startTime: number;
  detail: AstryxPerformanceDetail;
}>;

type PerformanceLike = {
  now(): number;
  mark?(
    name: string,
    options?: {startTime?: number; detail?: unknown},
  ): unknown;
  measure?(
    name: string,
    options?: {start?: number; end?: number; detail?: unknown},
  ): unknown;
  timeOrigin?: number;
  rnStartupTiming?: Record<string, unknown>;
};
type ObserverEntryLike = {
  name: string;
  entryType: string;
  startTime: number;
  duration: number;
  processingStart?: number;
  processingEnd?: number;
  interactionId?: number;
};
type ObserverLike = {
  observe(options: {
    type: string;
    durationThreshold?: number;
    buffered?: boolean;
  }): void;
  disconnect(): void;
};
type ObserverConstructor = {
  new (
    callback: (list: {getEntries(): readonly ObserverEntryLike[]}) => void,
  ): ObserverLike;
  supportedEntryTypes?: readonly string[];
};
type HermesInternalLike = {
  getRuntimeProperties?: () => Record<string, unknown>;
  getInstrumentedStats?: () => Record<string, unknown>;
};

const performanceOf = (): PerformanceLike | undefined =>
  (globalThis as {performance?: PerformanceLike}).performance;
const observerOf = (): ObserverConstructor | undefined =>
  (globalThis as {PerformanceObserver?: ObserverConstructor})
    .PerformanceObserver;

/** The Event Timing names of a tap: React Native dispatches `touchend` for every touch that ends on a view. */
const TAP_EVENTS: ReadonlySet<string> = new Set(['touchend']);
const DEFAULT_EVENT_DURATION_THRESHOLD_MS = 16;
const DEFAULT_LONG_TASK_THRESHOLD_MS = 50;

type Resolved = Required<AstryxPerformanceOptions>;

const state: {
  starts: number;
  enabled: boolean;
  options: Resolved;
  areas: ReadonlySet<AstryxPerformanceArea>;
  entries: AstryxPerformanceEntry[];
  observers: ObserverLike[];
  listeners: Set<() => void>;
} = {
  starts: 0,
  enabled: false,
  options: resolve(undefined),
  areas: new Set(ASTRYX_PERFORMANCE_AREAS),
  entries: [],
  observers: [],
  listeners: new Set(),
};

function resolve(options: AstryxPerformanceOptions | undefined): Resolved {
  return {
    areas: options?.areas ?? ASTRYX_PERFORMANCE_AREAS,
    recordsEventTiming: options?.recordsEventTiming ?? true,
    recordsLongTasks: options?.recordsLongTasks ?? true,
    eventDurationThresholdMs:
      options?.eventDurationThresholdMs ?? DEFAULT_EVENT_DURATION_THRESHOLD_MS,
    longTaskThresholdMs:
      options?.longTaskThresholdMs ?? DEFAULT_LONG_TASK_THRESHOLD_MS,
  };
}

function notify(): void {
  for (const listener of [...state.listeners]) {
    listener();
  }
}

function supportedEntryTypes(): readonly string[] {
  const Observer = observerOf();
  if (!Observer) {
    return [];
  }
  try {
    return Observer.supportedEntryTypes ?? [];
  } catch {
    return [];
  }
}

/** The area of a metric name (`astryx.<area>.<metric>`). */
export function areaOf(name: string): AstryxPerformanceArea | undefined {
  const start = name.indexOf('.') + 1;
  const end = name.indexOf('.', start);
  if (start === 0 || end === -1) {
    return undefined;
  }
  const area = name.slice(start, end) as AstryxPerformanceArea;
  return ASTRYX_PERFORMANCE_AREAS.includes(area) ? area : undefined;
}

function record(entry: AstryxPerformanceEntry): void {
  state.entries.push(entry);
}

function emitMark(
  performance: PerformanceLike,
  name: string,
  startTime: number,
  detail: AstryxPerformanceDetail,
): void {
  try {
    performance.mark?.(name, {startTime, detail});
  } catch {
    // A runtime that refuses the options form still gets the measure.
  }
  record({name, entryType: 'mark', startTime, duration: 0, detail});
}

function emitMeasure(
  performance: PerformanceLike,
  name: string,
  startTime: number,
  endTime: number,
  detail: AstryxPerformanceDetail,
): AstryxPerformanceEntry {
  const end = Math.max(startTime, endTime);
  try {
    performance.measure?.(name, {start: startTime, end, detail});
  } catch {
    // Recorded below regardless: the dump is what the budget checker reads.
  }
  const entry: AstryxPerformanceEntry = {
    name,
    entryType: 'measure',
    startTime,
    duration: end - startTime,
    detail,
  };
  record(entry);
  return entry;
}

function startObservers(): void {
  const Observer = observerOf();
  if (!Observer) {
    return;
  }
  const supported = supportedEntryTypes();
  const {options} = state;
  if (options.recordsEventTiming && supported.includes('event')) {
    const observer = new Observer(list => {
      const performance = performanceOf();
      if (!state.enabled || !performance) {
        return;
      }
      for (const entry of list.getEntries()) {
        if (
          !TAP_EVENTS.has(entry.name) ||
          entry.duration < state.options.eventDurationThresholdMs
        ) {
          continue;
        }
        const detail: AstryxPerformanceDetail = {
          event: entry.name,
          interactionId: entry.interactionId ?? 0,
          inputDelayMs:
            entry.processingStart !== undefined
              ? Math.max(0, entry.processingStart - entry.startTime)
              : null,
          processingMs:
            entry.processingStart !== undefined &&
            entry.processingEnd !== undefined
              ? Math.max(0, entry.processingEnd - entry.processingStart)
              : null,
        };
        emitMeasure(
          performance,
          ASTRYX_PERFORMANCE_METRICS.interactionTapToFrame,
          entry.startTime,
          entry.startTime + entry.duration,
          detail,
        );
      }
    });
    try {
      observer.observe({
        type: 'event',
        durationThreshold: options.eventDurationThresholdMs,
      });
      state.observers.push(observer);
    } catch {
      // Unsupported here: the dump carries no interaction entries.
    }
  }
  if (options.recordsLongTasks && supported.includes('longtask')) {
    const observer = new Observer(list => {
      const performance = performanceOf();
      if (!state.enabled || !performance) {
        return;
      }
      for (const entry of list.getEntries()) {
        if (entry.duration < state.options.longTaskThresholdMs) {
          continue;
        }
        emitMeasure(
          performance,
          ASTRYX_PERFORMANCE_METRICS.runtimeLongTask,
          entry.startTime,
          entry.startTime + entry.duration,
          {source: 'longtask'},
        );
      }
    });
    try {
      observer.observe({type: 'longtask'});
      state.observers.push(observer);
    } catch {
      // Unsupported here: the dump carries no long-task entries.
    }
  }
}

function stopObservers(): void {
  for (const observer of state.observers) {
    try {
      observer.disconnect();
    } catch {
      // Already gone.
    }
  }
  state.observers = [];
}

function setEnabled(enabled: boolean): void {
  if (state.enabled === enabled) {
    return;
  }
  state.enabled = enabled;
  if (enabled) {
    startObservers();
  } else {
    stopObservers();
  }
  notify();
}

function runtimeInfo(): AstryxPerformanceRuntime {
  const hermes = (globalThis as {HermesInternal?: HermesInternalLike})
    .HermesInternal;
  let properties: Record<string, unknown> = {};
  if (hermes?.getRuntimeProperties) {
    try {
      properties = hermes.getRuntimeProperties() ?? {};
    } catch {
      properties = {};
    }
  }
  const string = (key: string): string | null =>
    typeof properties[key] === 'string' ? (properties[key] as string) : null;
  const number = (key: string): number | null =>
    typeof properties[key] === 'number' ? (properties[key] as number) : null;
  let startup: Record<string, number> | null = null;
  try {
    const timing = performanceOf()?.rnStartupTiming;
    if (timing) {
      startup = {};
      for (const key of [
        'startTime',
        'endTime',
        'initializeRuntimeStart',
        'initializeRuntimeEnd',
        'executeJavaScriptBundleEntryPointStart',
        'executeJavaScriptBundleEntryPointEnd',
      ]) {
        const value = timing[key];
        if (typeof value === 'number' && Number.isFinite(value)) {
          startup[key] = value;
        }
      }
    }
  } catch {
    startup = null;
  }
  let heap: {allocatedBytes: number; heapSizeBytes: number} | null = null;
  if (hermes?.getInstrumentedStats) {
    try {
      const stats = hermes.getInstrumentedStats() ?? {};
      const allocated = stats.js_allocatedBytes;
      const size = stats.js_heapSize;
      if (
        typeof allocated === 'number' &&
        Number.isFinite(allocated) &&
        typeof size === 'number' &&
        Number.isFinite(size)
      ) {
        heap = {allocatedBytes: allocated, heapSizeBytes: size};
      }
    } catch {
      heap = null;
    }
  }
  return {
    engine: hermes ? 'hermes' : 'other',
    build: string('Build'),
    version: string('OSS Release Version'),
    bytecodeVersion: number('Bytecode Version'),
    startup,
    heap,
  };
}

/**
 * The library's performance marks: standard User Timing entries named `astryx.<area>.<metric>`, recorded while
 * started. Booleans read the runtime (`isAvailable`, `hasEventTiming`, `hasLongTasks`) or the recorder (`isEnabled`).
 * A library object over the JavaScript runtime's own API, not an `AstryxCapability` (no native module: no `version()`,
 * no link state). The record grows for as long as recording runs (no cap, by rule): a scenario runner takes
 * (`takeEntries()`) or clears (`clear()`) it between scenarios.
 */
export const AstryxPerformance = {
  /** Whether this runtime has the standard User Timing API (`performance.mark` and `performance.measure`). */
  isAvailable(): boolean {
    const performance = performanceOf();
    return (
      typeof performance?.mark === 'function' &&
      typeof performance.measure === 'function' &&
      typeof performance.now === 'function'
    );
  },
  /** Whether marks are being recorded now. */
  isEnabled(): boolean {
    return state.enabled;
  },
  /** Whether the runtime's `PerformanceObserver` reports Event Timing (`event` entries). */
  hasEventTiming(): boolean {
    return supportedEntryTypes().includes('event');
  },
  /** Whether the runtime's `PerformanceObserver` reports Long Tasks (`longtask` entries). */
  hasLongTasks(): boolean {
    return supportedEntryTypes().includes('longtask');
  },
  /**
   * Starts recording. Given options replace the current ones for every starter (the observers restart with them) and
   * stay until the next start with options or until recording ends; a start without options keeps them. Returns the
   * matching stop: recording ends when every start has been stopped, or at `stop()`. Entries accumulate until
   * `takeEntries()` or `clear()`.
   */
  start(options?: AstryxPerformanceOptions): () => void {
    if (options !== undefined || state.starts === 0) {
      state.options = resolve(options);
      state.areas = new Set(state.options.areas);
    }
    state.starts += 1;
    if (state.enabled) {
      if (options !== undefined) {
        stopObservers();
        startObservers();
      }
    } else {
      setEnabled(true);
    }
    let stopped = false;
    return () => {
      if (stopped) {
        return;
      }
      stopped = true;
      state.starts = Math.max(0, state.starts - 1);
      if (state.starts === 0) {
        setEnabled(false);
      }
    };
  },
  /** Stops recording whatever started it. Recorded entries stay until taken or cleared. */
  stop(): void {
    state.starts = 0;
    setEnabled(false);
  },
  /** The entries recorded so far, oldest first (a copy). */
  getEntries(): readonly AstryxPerformanceEntry[] {
    return [...state.entries];
  },
  /**
   * The platform's launch measures (`astryx.launch.*`): the first read of each native module's constants a first frame
   * depends on, measured once per runtime whether or not recording was on (they happen while the bundle loads). Not
   * part of `getEntries()` and never taken or cleared; `dump()` carries them ahead of the recorded entries.
   */
  getLaunchEntries(): readonly AstryxPerformanceEntry[] {
    return launchMeasures();
  },
  /**
   * The app's first content frame: records `astryx.launch.first-frame` from React Native's startup start
   * (`performance.rnStartupTiming.startTime`) to now, with the screen's name and the wall clock (`wallMs`) in its
   * detail, once per runtime, recording on or off. The app calls it from its first screen's first content layout (a
   * later call, or one for another screen, does nothing). Returns the entry, or null when recorded already or without
   * `performance`.
   */
  markFirstFrame(
    detail: Readonly<{screen: string}>,
  ): AstryxPerformanceEntry | null {
    return recordFirstFrame(detail);
  },
  /** The entries recorded so far, removed from the record. */
  takeEntries(): AstryxPerformanceEntry[] {
    const entries = state.entries;
    state.entries = [];
    return entries;
  },
  /** Forgets the recorded entries. */
  clear(): void {
    state.entries = [];
  },
  /** The recorded entries as a marks dump (`astryx-performance-marks/1`), for `scripts/check-perf-budgets.mjs`. */
  dump(options?: Readonly<{scenario?: string}>): AstryxPerformanceDump {
    const performance = performanceOf();
    const timeOrigin = performance?.timeOrigin;
    return {
      format: 'astryx-performance-marks/1',
      createdAt: new Date().toISOString(),
      platform: Platform.OS,
      clock: 'performance.now',
      timeOriginMs:
        typeof timeOrigin === 'number' && Number.isFinite(timeOrigin)
          ? timeOrigin
          : null,
      scenario: options?.scenario ?? null,
      runtime: runtimeInfo(),
      entries: [...launchMeasures(), ...state.entries],
    };
  },
  /** Re-renders when recording starts or stops (`useSyncExternalStore`). */
  subscribe(listener: () => void): () => void {
    state.listeners.add(listener);
    return () => {
      state.listeners.delete(listener);
    };
  },
};

// Instrumentation points (library-internal). Each is one boolean read while recording is off.

/** Whether an instrumentation point should record (recording on, and the metric's area selected). */
export function isMeasuring(name: AstryxPerformanceMetric): boolean {
  if (!state.enabled) {
    return false;
  }
  const area = areaOf(name);
  return area !== undefined && state.areas.has(area);
}

/** The `performance.now()` clock, or 0 when the runtime has none. */
export function performanceNow(): number {
  const performance = performanceOf();
  return performance && typeof performance.now === 'function'
    ? performance.now()
    : 0;
}

/** A request starts: emits the start mark and returns the pending measure, or null when not recording. */
export function beginMeasure(
  name: AstryxPerformanceMetric,
  detail: AstryxPerformanceDetail,
): PendingMeasure | null {
  if (!isMeasuring(name)) {
    return null;
  }
  const performance = performanceOf();
  if (!performance) {
    return null;
  }
  const startTime = performance.now();
  emitMark(performance, name, startTime, {...detail, phase: 'start'});
  return {name, startTime, detail};
}

/** A request completes: emits the measure from the pending start to now (extra detail merged in). */
export function endMeasure(
  pending: PendingMeasure | null | undefined,
  detail?: AstryxPerformanceDetail,
): AstryxPerformanceEntry | null {
  if (!pending || !state.enabled) {
    return null;
  }
  const performance = performanceOf();
  if (!performance) {
    return null;
  }
  return emitMeasure(
    performance,
    pending.name,
    pending.startTime,
    performance.now(),
    detail ? {...pending.detail, ...detail} : pending.detail,
  );
}

/** A measure with known ends (a derived entry, or a start recorded before the request could be marked). */
export function recordMeasure(
  name: AstryxPerformanceMetric,
  startTime: number,
  endTime: number,
  detail: AstryxPerformanceDetail,
): AstryxPerformanceEntry | null {
  if (!isMeasuring(name)) {
    return null;
  }
  const performance = performanceOf();
  if (!performance) {
    return null;
  }
  return emitMeasure(performance, name, startTime, endTime, detail);
}

/** Test seam: stops recording, forgets entries, listeners and observers. */
export function resetPerformanceMarks(): void {
  state.starts = 0;
  stopObservers();
  state.enabled = false;
  state.entries = [];
  state.options = resolve(undefined);
  state.areas = new Set(ASTRYX_PERFORMANCE_AREAS);
  state.listeners.clear();
}
