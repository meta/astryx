// Copyright (c) Meta Platforms, Inc. and affiliates.

/** The performance marks recorder over a fake `performance` and a fake `PerformanceObserver`. */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import {
  LAUNCH_MEASURES,
  measureFirstRead,
  resetLaunchMeasuresForTesting,
} from '../../../platform/src/performance/launch';
import {
  ASTRYX_PERFORMANCE_AREAS,
  ASTRYX_PERFORMANCE_METRICS,
  AstryxPerformance,
  areaOf,
  beginMeasure,
  endMeasure,
  isMeasuring,
  performanceNow,
  recordMeasure,
  resetPerformanceMarks,
} from './marks';
import {usePerformanceMarks} from './usePerformanceMarks';

type Call = {
  method: 'mark' | 'measure';
  name: string;
  options: Record<string, unknown>;
};

/** A `performance` whose clock the test moves, recording every mark and measure call. */
function fakePerformance(startAt = 1000) {
  let now = startAt;
  const calls: Call[] = [];
  const performance = {
    now: () => now,
    timeOrigin: 1_700_000_000_000,
    mark: (name: string, options: Record<string, unknown>) => {
      calls.push({method: 'mark', name, options});
    },
    measure: (name: string, options: Record<string, unknown>) => {
      calls.push({method: 'measure', name, options});
    },
    rnStartupTiming: {
      startTime: 0,
      endTime: 420,
      initializeRuntimeStart: 10,
      initializeRuntimeEnd: 200,
      executeJavaScriptBundleEntryPointStart: 210,
      executeJavaScriptBundleEntryPointEnd: 400,
    },
  };
  return {performance, calls, tick: (ms: number) => (now += ms)};
}

type FakeEntry = {
  name: string;
  entryType: string;
  startTime: number;
  duration: number;
  processingStart?: number;
  processingEnd?: number;
  interactionId?: number;
};

/** A `PerformanceObserver` the test feeds entries to, per observed type. */
function fakeObserver(supported: string[]) {
  const observers: Array<{
    type: string;
    options: Record<string, unknown>;
    deliver: (entries: FakeEntry[]) => void;
    disconnected: boolean;
  }> = [];
  class Observer {
    static supportedEntryTypes = supported;
    private callback: (list: {getEntries(): FakeEntry[]}) => void;
    private record: (typeof observers)[number] | undefined;
    constructor(callback: (list: {getEntries(): FakeEntry[]}) => void) {
      this.callback = callback;
    }
    observe(options: {type: string}) {
      this.record = {
        type: options.type,
        options,
        deliver: entries => this.callback({getEntries: () => entries}),
        disconnected: false,
      };
      observers.push(this.record);
    }
    disconnect() {
      if (this.record) {
        this.record.disconnected = true;
      }
    }
  }
  return {
    Observer,
    observers,
    deliver: (type: string, entries: FakeEntry[]) =>
      observers
        .filter(o => o.type === type && !o.disconnected)
        .forEach(o => o.deliver(entries)),
  };
}

const globals = globalThis as {
  performance?: unknown;
  PerformanceObserver?: unknown;
};
const original = {
  performance: globals.performance,
  observer: globals.PerformanceObserver,
};
let fake: ReturnType<typeof fakePerformance>;
let observers: ReturnType<typeof fakeObserver>;

beforeEach(() => {
  resetPerformanceMarks();
  fake = fakePerformance();
  observers = fakeObserver(['mark', 'measure', 'event', 'longtask']);
  globals.performance = fake.performance;
  globals.PerformanceObserver = observers.Observer;
});
afterEach(() => {
  resetPerformanceMarks();
  globals.performance = original.performance;
  globals.PerformanceObserver = original.observer;
});

describe('AstryxPerformance (off)', () => {
  it('records nothing and touches performance for nothing', () => {
    expect(AstryxPerformance.isEnabled()).toBe(false);
    expect(isMeasuring(ASTRYX_PERFORMANCE_METRICS.navigationPush)).toBe(false);
    const pending = beginMeasure(ASTRYX_PERFORMANCE_METRICS.navigationPush, {
      route: 'Detail',
    });
    expect(pending).toBeNull();
    expect(endMeasure(pending)).toBeNull();
    expect(
      recordMeasure(ASTRYX_PERFORMANCE_METRICS.listFirstRows, 1, 2, {rows: 3}),
    ).toBeNull();
    expect(fake.calls).toEqual([]);
    expect(AstryxPerformance.getEntries()).toEqual([]);
    expect(observers.observers).toEqual([]);
  });

  it('reads the runtime: isAvailable needs mark, measure and now; hasEventTiming / hasLongTasks read supportedEntryTypes', () => {
    expect(AstryxPerformance.isAvailable()).toBe(true);
    expect(AstryxPerformance.hasEventTiming()).toBe(true);
    expect(AstryxPerformance.hasLongTasks()).toBe(true);
    globals.PerformanceObserver = fakeObserver(['mark', 'measure']).Observer;
    expect(AstryxPerformance.hasEventTiming()).toBe(false);
    expect(AstryxPerformance.hasLongTasks()).toBe(false);
    globals.performance = {now: () => 1};
    expect(AstryxPerformance.isAvailable()).toBe(false);
    globals.performance = undefined;
    expect(AstryxPerformance.isAvailable()).toBe(false);
    expect(performanceNow()).toBe(0);
    globals.PerformanceObserver = undefined;
    expect(AstryxPerformance.hasEventTiming()).toBe(false);
  });

  it('areaOf reads the area segment of astryx.<area>.<metric>', () => {
    expect(areaOf('astryx.navigation.push')).toBe('navigation');
    expect(areaOf('astryx.screen.first-content')).toBe('screen');
    expect(areaOf('astryx.unknown.x')).toBeUndefined();
    expect(areaOf('astryx.screen')).toBeUndefined();
    expect(areaOf('nope')).toBeUndefined();
  });
});

describe('AstryxPerformance (recording)', () => {
  it('a request marks at its start and measures at its end, both with the same name and the detail', () => {
    AstryxPerformance.start();
    const pending = beginMeasure(ASTRYX_PERFORMANCE_METRICS.navigationPush, {
      route: 'Detail',
      key: 'Detail-1',
      action: 'PUSH',
    });
    expect(pending).toEqual({
      name: 'astryx.navigation.push',
      startTime: 1000,
      detail: {route: 'Detail', key: 'Detail-1', action: 'PUSH'},
    });
    fake.tick(250);
    const entry = endMeasure(pending, {navigator: 'stack'});
    expect(entry).toEqual({
      name: 'astryx.navigation.push',
      entryType: 'measure',
      startTime: 1000,
      duration: 250,
      detail: {
        route: 'Detail',
        key: 'Detail-1',
        action: 'PUSH',
        navigator: 'stack',
      },
    });
    expect(fake.calls).toEqual([
      {
        method: 'mark',
        name: 'astryx.navigation.push',
        options: {
          startTime: 1000,
          detail: {
            route: 'Detail',
            key: 'Detail-1',
            action: 'PUSH',
            phase: 'start',
          },
        },
      },
      {
        method: 'measure',
        name: 'astryx.navigation.push',
        options: {
          start: 1000,
          end: 1250,
          detail: {
            route: 'Detail',
            key: 'Detail-1',
            action: 'PUSH',
            navigator: 'stack',
          },
        },
      },
    ]);
    expect(AstryxPerformance.getEntries().map(e => e.entryType)).toEqual([
      'mark',
      'measure',
    ]);
    expect(AstryxPerformance.takeEntries()).toHaveLength(2);
    expect(AstryxPerformance.getEntries()).toEqual([]);
  });

  it('recordMeasure emits a measure with given ends; an end before its start measures 0', () => {
    AstryxPerformance.start();
    expect(
      recordMeasure(ASTRYX_PERFORMANCE_METRICS.screenFirstContent, 100, 160, {
        route: 'Home',
        action: 'initial',
      }),
    ).toEqual({
      name: 'astryx.screen.first-content',
      entryType: 'measure',
      startTime: 100,
      duration: 60,
      detail: {route: 'Home', action: 'initial'},
    });
    expect(
      recordMeasure(ASTRYX_PERFORMANCE_METRICS.screenFirstContent, 200, 150, {
        route: 'Home',
      })?.duration,
    ).toBe(0);
    expect(fake.calls[1]).toEqual({
      method: 'measure',
      name: 'astryx.screen.first-content',
      options: {start: 200, end: 200, detail: {route: 'Home'}},
    });
  });

  it('areas limit what is recorded', () => {
    AstryxPerformance.start({areas: ['navigation']});
    expect(isMeasuring(ASTRYX_PERFORMANCE_METRICS.navigationPop)).toBe(true);
    expect(isMeasuring(ASTRYX_PERFORMANCE_METRICS.sheetOpen)).toBe(false);
    expect(
      beginMeasure(ASTRYX_PERFORMANCE_METRICS.sheetOpen, {
        component: 'BottomSheet',
      }),
    ).toBeNull();
    expect(
      beginMeasure(ASTRYX_PERFORMANCE_METRICS.navigationPop, {route: 'Home'}),
    ).not.toBeNull();
  });

  it('a pending request ends in nothing once recording stopped', () => {
    const stop = AstryxPerformance.start();
    const pending = beginMeasure(ASTRYX_PERFORMANCE_METRICS.sheetOpen, {
      component: 'BottomSheet',
    });
    stop();
    expect(AstryxPerformance.isEnabled()).toBe(false);
    expect(endMeasure(pending)).toBeNull();
    expect(fake.calls.map(call => call.method)).toEqual(['mark']);
  });

  it('a start without options keeps the current ones; a start with options replaces them for every starter', () => {
    AstryxPerformance.start({areas: ['sheet']});
    const inner = AstryxPerformance.start();
    expect(isMeasuring(ASTRYX_PERFORMANCE_METRICS.sheetOpen)).toBe(true);
    expect(isMeasuring(ASTRYX_PERFORMANCE_METRICS.listFirstRows)).toBe(false);
    AstryxPerformance.start({areas: ['list']});
    expect(isMeasuring(ASTRYX_PERFORMANCE_METRICS.sheetOpen)).toBe(false);
    expect(isMeasuring(ASTRYX_PERFORMANCE_METRICS.listFirstRows)).toBe(true);
    inner();
    expect(isMeasuring(ASTRYX_PERFORMANCE_METRICS.listFirstRows)).toBe(true);
    AstryxPerformance.stop();
    // Recording over: the next start without options is back on the defaults.
    AstryxPerformance.start();
    expect(isMeasuring(ASTRYX_PERFORMANCE_METRICS.sheetOpen)).toBe(true);
  });

  it('every start is stopped before recording ends; stop() ends them all; subscribers hear each change', () => {
    const heard: boolean[] = [];
    AstryxPerformance.subscribe(() =>
      heard.push(AstryxPerformance.isEnabled()),
    );
    const stopA = AstryxPerformance.start();
    const stopB = AstryxPerformance.start();
    stopA();
    expect(AstryxPerformance.isEnabled()).toBe(true);
    stopA();
    expect(AstryxPerformance.isEnabled()).toBe(true);
    stopB();
    expect(AstryxPerformance.isEnabled()).toBe(false);
    AstryxPerformance.start();
    AstryxPerformance.start();
    AstryxPerformance.stop();
    expect(AstryxPerformance.isEnabled()).toBe(false);
    expect(heard).toEqual([true, false, true, false]);
  });

  it('observes Event Timing taps and Long Tasks, re-emitting them as measures; stop disconnects', () => {
    const stop = AstryxPerformance.start();
    expect(observers.observers.map(o => [o.type, o.options])).toEqual([
      ['event', {type: 'event', durationThreshold: 16}],
      ['longtask', {type: 'longtask'}],
    ]);
    observers.deliver('event', [
      {
        name: 'touchend',
        entryType: 'event',
        startTime: 500,
        duration: 48,
        processingStart: 504,
        processingEnd: 530,
        interactionId: 7,
      },
      {name: 'touchstart', entryType: 'event', startTime: 400, duration: 60},
      {name: 'touchend', entryType: 'event', startTime: 600, duration: 8},
    ]);
    observers.deliver('longtask', [
      {name: 'self', entryType: 'longtask', startTime: 700, duration: 120},
      {name: 'self', entryType: 'longtask', startTime: 900, duration: 30},
    ]);
    expect(AstryxPerformance.getEntries()).toEqual([
      {
        name: 'astryx.interaction.tap-to-frame',
        entryType: 'measure',
        startTime: 500,
        duration: 48,
        detail: {
          event: 'touchend',
          interactionId: 7,
          inputDelayMs: 4,
          processingMs: 26,
        },
      },
      {
        name: 'astryx.runtime.long-task',
        entryType: 'measure',
        startTime: 700,
        duration: 120,
        detail: {source: 'longtask'},
      },
    ]);
    expect(
      fake.calls.map(call => [
        call.method,
        call.name,
        call.options.start,
        call.options.end,
      ]),
    ).toEqual([
      ['measure', 'astryx.interaction.tap-to-frame', 500, 548],
      ['measure', 'astryx.runtime.long-task', 700, 820],
    ]);
    stop();
    expect(observers.observers.every(o => o.disconnected)).toBe(true);
    observers.deliver('event', [
      {name: 'touchend', entryType: 'event', startTime: 1000, duration: 40},
    ]);
    expect(AstryxPerformance.getEntries()).toHaveLength(2);
  });

  it('observer options: thresholds and switches; no observers where the runtime reports neither type', () => {
    AstryxPerformance.start({
      recordsLongTasks: false,
      eventDurationThresholdMs: 40,
      longTaskThresholdMs: 100,
    });
    expect(
      observers.observers.map(o => [o.type, o.options.durationThreshold]),
    ).toEqual([['event', 40]]);
    observers.deliver('event', [
      {name: 'touchend', entryType: 'event', startTime: 1, duration: 39},
      {name: 'touchend', entryType: 'event', startTime: 2, duration: 40},
    ]);
    expect(AstryxPerformance.getEntries().map(e => e.startTime)).toEqual([2]);
    AstryxPerformance.stop();
    globals.PerformanceObserver = fakeObserver(['mark', 'measure']).Observer;
    AstryxPerformance.start();
    expect(observers.observers.filter(o => !o.disconnected)).toEqual([]);
    expect(AstryxPerformance.isEnabled()).toBe(true);
  });

  it('dump: the marks format with the runtime block and the entries', () => {
    AstryxPerformance.start();
    endMeasure(
      beginMeasure(ASTRYX_PERFORMANCE_METRICS.listFirstRows, {
        component: 'List',
        mode: 'flat',
      }),
      {rows: 12},
    );
    const dump = AstryxPerformance.dump({scenario: 'lists'});
    expect(dump.format).toBe('astryx-performance-marks/1');
    expect(dump.clock).toBe('performance.now');
    expect(dump.platform).toBe('ios');
    expect(dump.scenario).toBe('lists');
    expect(dump.timeOriginMs).toBe(1_700_000_000_000);
    expect(Number.isNaN(Date.parse(dump.createdAt))).toBe(false);
    expect(dump.runtime).toEqual({
      engine: 'other',
      build: null,
      version: null,
      bytecodeVersion: null,
      startup: {
        startTime: 0,
        endTime: 420,
        initializeRuntimeStart: 10,
        initializeRuntimeEnd: 200,
        executeJavaScriptBundleEntryPointStart: 210,
        executeJavaScriptBundleEntryPointEnd: 400,
      },
      heap: null,
    });
    expect(dump.entries.map(e => e.entryType)).toEqual(['mark', 'measure']);
    expect(dump.entries[1]).toEqual({
      name: 'astryx.list.first-rows',
      entryType: 'measure',
      startTime: 1000,
      duration: 0,
      detail: {component: 'List', mode: 'flat', rows: 12},
    });
    expect(JSON.parse(JSON.stringify(dump))).toEqual(dump);
  });

  it('dump reads Hermes runtime properties when the engine exposes them', () => {
    const hermesGlobals = globalThis as {HermesInternal?: unknown};
    const before = hermesGlobals.HermesInternal;
    hermesGlobals.HermesInternal = {
      getRuntimeProperties: () => ({
        Build: 'Release',
        'OSS Release Version': 'for RN 0.88.0',
        'Bytecode Version': 96,
      }),
      getInstrumentedStats: () => ({
        js_allocatedBytes: 12345678,
        js_heapSize: 33554432,
        js_numGCs: 3,
      }),
    };
    try {
      expect(AstryxPerformance.dump().runtime).toEqual(
        expect.objectContaining({
          engine: 'hermes',
          build: 'Release',
          version: 'for RN 0.88.0',
          bytecodeVersion: 96,
          heap: {allocatedBytes: 12345678, heapSizeBytes: 33554432},
        }),
      );
    } finally {
      hermesGlobals.HermesInternal = before;
    }
  });

  it("carries the platform's launch measures: getLaunchEntries() and dump() (ahead of the recorded entries), not getEntries()", () => {
    resetLaunchMeasuresForTesting();
    try {
      expect(ASTRYX_PERFORMANCE_AREAS).toContain('launch');
      expect(areaOf(ASTRYX_PERFORMANCE_METRICS.launchSafeAreaConstants)).toBe(
        'launch',
      );
      expect(
        ASTRYX_PERFORMANCE_METRICS.launchAccessibilitySettingsConstants,
      ).toBe('astryx.launch.accessibility-settings-constants');
      expect(AstryxPerformance.getLaunchEntries()).toEqual([]);
      measureFirstRead(
        LAUNCH_MEASURES.safeAreaConstants,
        'AstryxSafeArea',
        () => ({version: 1}),
      );
      // Recorded whether or not the recorder is on: this one happened with recording off.
      expect(AstryxPerformance.isEnabled()).toBe(false);
      expect(AstryxPerformance.getLaunchEntries()).toHaveLength(1);
      expect(AstryxPerformance.getEntries()).toEqual([]);
      AstryxPerformance.start();
      recordMeasure(ASTRYX_PERFORMANCE_METRICS.listFirstRows, 1000, 1010, {
        component: 'List',
        mode: 'flat',
        rows: 3,
      });
      const dump = AstryxPerformance.dump();
      expect(dump.entries.map(entry => entry.name)).toEqual([
        'astryx.launch.safe-area-constants',
        'astryx.list.first-rows',
      ]);
      expect(dump.entries[0]).toMatchObject({
        entryType: 'measure',
        detail: {module: 'AstryxSafeArea'},
      });
      AstryxPerformance.clear();
      expect(AstryxPerformance.getLaunchEntries()).toHaveLength(1);
    } finally {
      resetLaunchMeasuresForTesting();
    }
  });

  it("markFirstFrame records the runtime's first content frame once, from React Native's startup start, with the wall clock", () => {
    resetLaunchMeasuresForTesting();
    try {
      fake.tick(2000); // now 3000; rnStartupTiming.startTime is 0 in the fake
      const entry = AstryxPerformance.markFirstFrame({screen: 'Components'});
      expect(entry).toMatchObject({
        name: 'astryx.launch.first-frame',
        entryType: 'measure',
        startTime: 0,
        duration: 3000,
        detail: {screen: 'Components', from: 'react-native-startup'},
      });
      expect(typeof entry?.detail.wallMs).toBe('number');
      expect(AstryxPerformance.markFirstFrame({screen: 'Themes'})).toBeNull();
      expect(AstryxPerformance.getLaunchEntries().map(e => e.name)).toEqual([
        'astryx.launch.first-frame',
      ]);
      expect(areaOf(ASTRYX_PERFORMANCE_METRICS.launchFirstFrame)).toBe(
        'launch',
      );
    } finally {
      resetLaunchMeasuresForTesting();
    }
  });

  it('a runtime whose mark or measure throws still records the entry', () => {
    globals.performance = {
      now: () => 5,
      mark: () => {
        throw new Error('no options form');
      },
      measure: () => {
        throw new Error('no options form');
      },
    };
    AstryxPerformance.start();
    expect(
      endMeasure(
        beginMeasure(ASTRYX_PERFORMANCE_METRICS.popoverOpen, {
          component: 'Popover',
        }),
      )?.name,
    ).toBe('astryx.popover.open');
    expect(AstryxPerformance.getEntries()).toHaveLength(2);
  });
});

describe('usePerformanceMarks', () => {
  function Recorder({
    onState,
    options,
  }: {
    onState: (state: ReturnType<typeof usePerformanceMarks>) => void;
    options?: Parameters<typeof usePerformanceMarks>[0];
  }) {
    onState(usePerformanceMarks(options));
    return null;
  }

  it('records while mounted and reports the runtime', () => {
    const states: Array<ReturnType<typeof usePerformanceMarks>> = [];
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <Recorder
          onState={state => states.push(state)}
          options={{areas: ['sheet']}}
        />,
      );
    });
    expect(AstryxPerformance.isEnabled()).toBe(true);
    expect(states[states.length - 1]).toEqual({
      isEnabled: true,
      isAvailable: true,
      hasEventTiming: true,
      hasLongTasks: true,
    });
    expect(isMeasuring(ASTRYX_PERFORMANCE_METRICS.sheetOpen)).toBe(true);
    expect(isMeasuring(ASTRYX_PERFORMANCE_METRICS.listFirstRows)).toBe(false);
    act(() => tree.unmount());
    expect(AstryxPerformance.isEnabled()).toBe(false);
  });

  it('the same options re-rendered do not restart; new options do', () => {
    const states: Array<ReturnType<typeof usePerformanceMarks>> = [];
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <Recorder
          onState={state => states.push(state)}
          options={{recordsLongTasks: false}}
        />,
      );
    });
    const before = observers.observers.length;
    act(() =>
      tree.update(
        <Recorder
          onState={state => states.push(state)}
          options={{recordsLongTasks: false}}
        />,
      ),
    );
    expect(observers.observers.length).toBe(before);
    act(() =>
      tree.update(
        <Recorder
          onState={state => states.push(state)}
          options={{recordsLongTasks: true}}
        />,
      ),
    );
    expect(
      observers.observers.filter(o => !o.disconnected).map(o => o.type),
    ).toEqual(['event', 'longtask']);
    expect(AstryxPerformance.isEnabled()).toBe(true);
    act(() => tree.unmount());
    expect(AstryxPerformance.isEnabled()).toBe(false);
  });
});
