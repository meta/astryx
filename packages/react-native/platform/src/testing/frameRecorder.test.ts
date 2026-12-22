// Copyright (c) Meta Platforms, Inc. and affiliates.

/** `recordFrames` over a scripted module: the start/stop protocol, the samples, and every way it refuses (never a silent pass). */
import fs from 'node:fs';
import path from 'node:path';
import {
  isFrameRecorderAvailable,
  recordFrames,
  setFrameRecorderModuleForTesting,
} from './frameRecorder';
import type {Spec} from '../specs/NativeAstryxFrameRecorder';

const SAMPLES = [
  {
    t: 0,
    navBar: {x: 0, y: 62, width: 402, height: 106},
    frames: {row: {x: 0, y: 168, width: 402, height: 52}},
  },
  {
    t: 16.7,
    navBar: {x: 0, y: 62, width: 402, height: 54},
    frames: {row: {x: 0, y: 116, width: 402, height: 52}},
  },
];

function scripted(
  overrides: Partial<Spec> = {},
  available = true,
): Spec & {calls: string[]} {
  const calls: string[] = [];
  return {
    calls,
    getConstants: () => ({version: 1, isRecordingAvailable: available}),
    start: jest.fn(async request => {
      calls.push(`start ${request.ids.join(',')}`);
      return {status: 'ok', reason: '', message: ''};
    }),
    stop: jest.fn(async () => {
      calls.push('stop');
      return {
        status: 'ok',
        reason: '',
        message: '',
        samples: JSON.stringify(SAMPLES),
      };
    }),
    ...overrides,
  } as unknown as Spec & {calls: string[]};
}

afterEach(() => setFrameRecorderModuleForTesting(undefined));

test('arms with the ids, runs the action, stops after the settle and resolves the samples', async () => {
  const module = scripted();
  setFrameRecorderModuleForTesting(module);
  expect(isFrameRecorderAvailable()).toBe(true);
  const order: string[] = [];
  const samples = await recordFrames(
    ['row'],
    async () => {
      order.push(`during after ${module.calls.join('|')}`);
    },
    {settleMs: 1},
  );
  expect(order).toEqual(['during after start row']);
  expect(module.calls).toEqual(['start row', 'stop']);
  expect(samples).toEqual(SAMPLES);
});

test('stops even when the action throws, and rethrows its error', async () => {
  const module = scripted();
  setFrameRecorderModuleForTesting(module);
  await expect(
    recordFrames(
      ['row'],
      async () => {
        throw new Error('not-found: row');
      },
      {settleMs: 1},
    ),
  ).rejects.toThrow('not-found: row');
  expect(module.calls).toEqual(['start row', 'stop']);
});

test('refuses as unsupported without a module, in a Release build, and when the recorder is busy', async () => {
  setFrameRecorderModuleForTesting(null);
  expect(isFrameRecorderAvailable()).toBe(false);
  await expect(recordFrames(['row'], async () => undefined)).rejects.toThrow(
    'unsupported-step: recordFrames (no frame recorder module in this binary)',
  );

  setFrameRecorderModuleForTesting(
    scripted(
      {
        start: async () => ({
          status: 'error',
          reason: 'unavailable',
          message: 'a Release build',
        }),
      } as Partial<Spec>,
      false,
    ),
  );
  expect(isFrameRecorderAvailable()).toBe(false);
  await expect(recordFrames(['row'], async () => undefined)).rejects.toThrow(
    'unsupported-step: recordFrames (unavailable: a Release build)',
  );

  setFrameRecorderModuleForTesting(
    scripted({
      start: async () => ({
        status: 'error',
        reason: 'busy',
        message: 'already recording',
      }),
    } as Partial<Spec>),
  );
  await expect(recordFrames(['row'], async () => undefined)).rejects.toThrow(
    'unsupported-step: recordFrames (busy: already recording)',
  );
});

test("a recording that outlived the recorder's time bound fails as such (not as a runner gap)", async () => {
  setFrameRecorderModuleForTesting(
    scripted({
      stop: async () => ({
        status: 'error',
        reason: 'timed-out',
        message: 'The recording ran past 60 s and stopped itself',
        samples: '[]',
      }),
    } as Partial<Spec>),
  );
  await expect(
    recordFrames(['row'], async () => undefined, {settleMs: 1}),
  ).rejects.toThrow(
    'recordFrames: The recording ran past 60 s and stopped itself',
  );
});

test('an action that never settles is bounded: the recording stops and the call fails', async () => {
  const module = scripted();
  setFrameRecorderModuleForTesting(module);
  await expect(
    recordFrames(['row'], () => new Promise(() => undefined), {
      settleMs: 1,
      timeoutMs: 5,
    }),
  ).rejects.toThrow('recordFrames: the action did not settle within 5 ms');
  expect(module.calls).toEqual(['start row', 'stop']);
});

test('the Debug-only module is not in the codegen module provider map (a Release launch would log a missing provider)', () => {
  const config = JSON.parse(
    fs.readFileSync(path.join(__dirname, '../../../package.json'), 'utf8'),
  ) as {codegenConfig: {ios: {modulesProvider: Record<string, string>}}};
  expect(Object.keys(config.codegenConfig.ios.modulesProvider)).not.toContain(
    'AstryxFrameRecorder',
  );
  expect(
    Object.keys(config.codegenConfig.ios.modulesProvider).length,
  ).toBeGreaterThan(10);
});
