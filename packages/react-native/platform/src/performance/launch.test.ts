// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The platform's launch measures (performance/launch.ts): the first read of a module's constants is one measure per
 * name per runtime, kept with its detail and emitted as `performance.measure`; later reads run unmeasured; a throwing
 * read is measured and rethrown; a runtime without `performance` reads unmeasured. The wrappers' reads
 * (safeArea.test.tsx, accessibilitySettings.test.tsx) go through it.
 */
import {
  LAUNCH_MEASURES,
  hasLaunchMeasure,
  launchMeasures,
  measureFirstRead,
  recordFirstFrame,
  recordLaunchMeasure,
  resetLaunchMeasuresForTesting,
} from './launch';

const globals = globalThis as {performance?: unknown};
const original = globals.performance;

/** A `performance` with the User Timing half React Native 0.88 has (Jest's preset carries `now` only). */
function fakePerformance(
  measure: (name: string, options: unknown) => unknown = () => undefined,
  startup?: Record<string, unknown>,
): {
  now: () => number;
  measure: jest.Mock;
  rnStartupTiming?: Record<string, unknown>;
} {
  let now = 1000;
  const fake = {
    now: () => {
      now += 0.5;
      return now;
    },
    measure: jest.fn(measure),
    ...(startup ? {rnStartupTiming: startup} : {}),
  };
  globals.performance = fake;
  return fake;
}

afterEach(() => {
  globals.performance = original;
  resetLaunchMeasuresForTesting();
  jest.restoreAllMocks();
});

describe('measureFirstRead', () => {
  it('measures the first read of a name once, with its detail, and emits performance.measure', () => {
    const {measure} = fakePerformance();
    const reads: number[] = [];
    const first = measureFirstRead(
      LAUNCH_MEASURES.safeAreaConstants,
      'AstryxSafeArea',
      () => {
        reads.push(1);
        return {version: 1};
      },
    );
    const second = measureFirstRead(
      LAUNCH_MEASURES.safeAreaConstants,
      'AstryxSafeArea',
      () => {
        reads.push(2);
        return {version: 2};
      },
    );
    expect(first).toEqual({version: 1});
    expect(second).toEqual({version: 2});
    expect(reads).toEqual([1, 2]);

    const entries = launchMeasures();
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({
      name: 'astryx.launch.safe-area-constants',
      entryType: 'measure',
      detail: {module: 'AstryxSafeArea'},
    });
    expect(entries[0]?.startTime).toBe(1000.5);
    expect(entries[0]?.duration).toBe(0.5);
    expect(measure).toHaveBeenCalledTimes(1);
    expect(measure.mock.calls[0]?.[0]).toBe(
      'astryx.launch.safe-area-constants',
    );
    expect(measure.mock.calls[0]?.[1]).toEqual({
      start: 1000.5,
      end: 1001,
      detail: {module: 'AstryxSafeArea'},
    });
  });

  it('measures each name on its own', () => {
    fakePerformance();
    measureFirstRead(
      LAUNCH_MEASURES.safeAreaConstants,
      'AstryxSafeArea',
      () => null,
    );
    measureFirstRead(
      LAUNCH_MEASURES.accessibilitySettingsConstants,
      'AstryxAccessibilitySettings',
      () => null,
    );
    expect(launchMeasures().map(entry => entry.name)).toEqual([
      'astryx.launch.safe-area-constants',
      'astryx.launch.accessibility-settings-constants',
    ]);
  });

  it('measures a read that throws and rethrows it', () => {
    fakePerformance();
    expect(() =>
      measureFirstRead(
        LAUNCH_MEASURES.accessibilitySettingsConstants,
        'AstryxAccessibilitySettings',
        () => {
          throw new Error('old binary');
        },
      ),
    ).toThrow('old binary');
    expect(launchMeasures()).toHaveLength(1);
  });

  it('keeps the entry when performance.measure refuses the options form', () => {
    fakePerformance(() => {
      throw new TypeError('no options');
    });
    expect(
      measureFirstRead(
        LAUNCH_MEASURES.safeAreaConstants,
        'AstryxSafeArea',
        () => 'read',
      ),
    ).toBe('read');
    expect(launchMeasures()).toHaveLength(1);
  });

  it('keeps the entry with a performance that has now() but no measure (the Jest preset)', () => {
    globals.performance = {now: () => 7};
    expect(
      measureFirstRead(
        LAUNCH_MEASURES.safeAreaConstants,
        'AstryxSafeArea',
        () => 'read',
      ),
    ).toBe('read');
    expect(launchMeasures()).toEqual([
      {
        name: 'astryx.launch.safe-area-constants',
        entryType: 'measure',
        startTime: 7,
        duration: 0,
        detail: {module: 'AstryxSafeArea'},
      },
    ]);
  });

  it('reads unmeasured without a performance global', () => {
    globals.performance = undefined;
    expect(
      measureFirstRead(
        LAUNCH_MEASURES.safeAreaConstants,
        'AstryxSafeArea',
        () => 'read',
      ),
    ).toBe('read');
    expect(launchMeasures()).toEqual([]);
  });

  it('records a measure with known ends once per name (recordLaunchMeasure)', () => {
    fakePerformance();
    expect(hasLaunchMeasure(LAUNCH_MEASURES.firstFrame)).toBe(false);
    expect(
      recordLaunchMeasure(LAUNCH_MEASURES.firstFrame, 10, 250, {
        screen: 'Components',
      }),
    ).toEqual({
      name: 'astryx.launch.first-frame',
      entryType: 'measure',
      startTime: 10,
      duration: 240,
      detail: {screen: 'Components'},
    });
    expect(hasLaunchMeasure(LAUNCH_MEASURES.firstFrame)).toBe(true);
    expect(
      recordLaunchMeasure(LAUNCH_MEASURES.firstFrame, 20, 30, {
        screen: 'Themes',
      }),
    ).toBeNull();
    // An end before the start is a zero-length measure, never negative.
    expect(
      recordLaunchMeasure(LAUNCH_MEASURES.safeAreaConstants, 50, 40, {
        module: 'AstryxSafeArea',
      }),
    ).toMatchObject({startTime: 50, duration: 0});
    expect(launchMeasures()).toHaveLength(2);
  });

  it("records the first frame from React Native's startup start, with the wall clock, once", () => {
    fakePerformance(undefined, {startTime: 400.25, endTime: 900});
    const before = Date.now();
    const entry = recordFirstFrame({screen: 'Components'});
    expect(entry).toMatchObject({
      name: 'astryx.launch.first-frame',
      startTime: 400.25,
      detail: {screen: 'Components', from: 'react-native-startup'},
    });
    expect(entry?.duration).toBeCloseTo(1000.5 - 400.25, 5);
    expect(entry?.detail.wallMs as number).toBeGreaterThanOrEqual(before);
    expect(recordFirstFrame({screen: 'Themes'})).toBeNull();
  });

  it("records the first frame from the clock's origin when the runtime has no startup timing", () => {
    fakePerformance();
    expect(recordFirstFrame({screen: 'Components'})).toMatchObject({
      startTime: 0,
      duration: 1000.5,
      detail: {from: 'time-origin'},
    });
  });

  it('answers a copy', () => {
    fakePerformance();
    measureFirstRead(
      LAUNCH_MEASURES.safeAreaConstants,
      'AstryxSafeArea',
      () => null,
    );
    const entries = launchMeasures() as unknown[];
    entries.length = 0;
    expect(launchMeasures()).toHaveLength(1);
  });
});
