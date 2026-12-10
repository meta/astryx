// Copyright (c) Meta Platforms, Inc. and affiliates.

/** AstryxDailyMetrics over a mocked module: the kept payload, none yet, the refusals, and Android's `os`. */
import {Platform} from 'react-native';
import {
  AstryxDailyMetrics,
  setDailyMetricsModuleForTesting,
} from './dailyMetrics';
import type {Spec} from '../specs/NativeAstryxDailyMetrics';

const PAYLOAD = {
  status: 'ok',
  hasPayload: true,
  beganAt: 1_794_380_000_000,
  endedAt: 1_794_466_400_000,
  hitchMsPerS: 2.1,
  peakMemoryBytes: 190_840_832,
  firstDrawMedianMs: 450,
  appVersion: '1.4.0',
  build: '212',
  reason: '',
  message: '',
};

const fake = (getLatest: () => Promise<unknown>): Spec =>
  ({getConstants: () => ({version: 1}), getLatest}) as unknown as Spec;

afterEach(() => setDailyMetricsModuleForTesting(undefined));

test('latest() reads the kept payload: its range, the three measures, the version and build it describes', async () => {
  setDailyMetricsModuleForTesting(fake(async () => PAYLOAD));
  expect(AstryxDailyMetrics.isAvailable()).toBe(true);
  expect(AstryxDailyMetrics.version()).toBe(1);
  await expect(AstryxDailyMetrics.latest()).resolves.toEqual({
    ok: true,
    metrics: {
      beganAt: 1_794_380_000_000,
      endedAt: 1_794_466_400_000,
      hitchMsPerS: 2.1,
      peakMemoryBytes: 190_840_832,
      firstDrawMedianMs: 450,
      appVersion: '1.4.0',
      build: '212',
    },
  });
});

test('a metric the payload does not carry is null; no payload yet is ok with metrics null', async () => {
  const partial: Record<string, unknown> = {...PAYLOAD, peakMemoryBytes: -1};
  delete partial.hitchMsPerS;
  delete partial.firstDrawMedianMs;
  setDailyMetricsModuleForTesting(fake(async () => partial));
  await expect(AstryxDailyMetrics.latest()).resolves.toMatchObject({
    ok: true,
    metrics: {
      hitchMsPerS: null,
      peakMemoryBytes: null,
      firstDrawMedianMs: null,
    },
  });
  setDailyMetricsModuleForTesting(
    fake(async () => ({
      status: 'ok',
      hasPayload: false,
      beganAt: 0,
      endedAt: 0,
      appVersion: '',
      build: '',
      reason: '',
      message: '',
    })),
  );
  await expect(AstryxDailyMetrics.latest()).resolves.toEqual({
    ok: true,
    metrics: null,
  });
});

test('refusals are data: unavailable, not-allowed (a Preview project), an unknown token as error, an older binary as unsupported', async () => {
  setDailyMetricsModuleForTesting(
    fake(async () => ({
      status: 'error',
      hasPayload: false,
      reason: 'unavailable',
      message: 'unreadable',
    })),
  );
  await expect(AstryxDailyMetrics.latest()).resolves.toEqual({
    ok: false,
    reason: 'unavailable',
    message: 'unreadable',
  });
  setDailyMetricsModuleForTesting(
    fake(async () => ({
      status: 'error',
      hasPayload: false,
      reason: 'not-allowed',
      message: '',
    })),
  );
  await expect(AstryxDailyMetrics.latest()).resolves.toEqual({
    ok: false,
    reason: 'not-allowed',
  });
  setDailyMetricsModuleForTesting(
    fake(async () => ({status: 'error', reason: 'something-new'})),
  );
  await expect(AstryxDailyMetrics.latest()).resolves.toMatchObject({
    ok: false,
    reason: 'error',
  });
  setDailyMetricsModuleForTesting({
    getConstants: () => ({version: 1}),
  } as unknown as Spec);
  await expect(AstryxDailyMetrics.latest()).resolves.toMatchObject({
    ok: false,
    reason: 'unsupported',
  });
});

test('without the module: no-module on iOS (and the web, Jest); the module reason os on Android, where the OS has no daily metrics', async () => {
  setDailyMetricsModuleForTesting(null);
  expect(AstryxDailyMetrics.isAvailable()).toBe(false);
  expect(AstryxDailyMetrics.version()).toBeNull();
  const os = jest.replaceProperty(Platform, 'OS', 'ios');
  try {
    await expect(AstryxDailyMetrics.latest()).resolves.toMatchObject({
      ok: false,
      reason: 'no-module',
    });
    os.replaceValue('android');
    await expect(AstryxDailyMetrics.latest()).resolves.toEqual({
      ok: false,
      reason: 'os',
      message: 'Android delivers no on-device daily metrics',
    });
  } finally {
    os.restore();
  }
});
