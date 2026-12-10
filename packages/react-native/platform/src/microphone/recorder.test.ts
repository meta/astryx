// Copyright (c) Meta Platforms, Inc. and affiliates.

import {
  audioRecordings,
  emitRecordingLevels,
  emitRecordingState,
  mockAudioRecorder,
  mockPlatform,
  resetPlatformForTesting,
  scriptAudioRecorderFailure,
  scriptMicrophonePermission,
} from '../testing/index';
import {AstryxAudioRecorder, startRequestOf} from './recorder';
import type {
  AudioRecording,
  AudioRecordingLevel,
  AudioRecordingStatus,
} from './types';

// The wav feature as the binary reports it: the testing platform names every feature, so a test turns it off here.
let mockWavFeature = true;
jest.mock('../revisionEpoch', () => ({
  ...jest.requireActual('../revisionEpoch'),
  hasContractFeature: (contract: string, feature: string) =>
    contract === 'AstryxAudioRecorder' && feature === 'wav'
      ? mockWavFeature
      : jest
          .requireActual('../revisionEpoch')
          .hasContractFeature(contract, feature),
}));

afterEach(() => {
  mockWavFeature = true;
  resetPlatformForTesting();
});

async function started(
  options?: Parameters<typeof AstryxAudioRecorder.start>[0],
): Promise<AudioRecording> {
  scriptMicrophonePermission({state: 'granted'});
  const result = await AstryxAudioRecorder.start(options);
  if (!result.ok) throw new Error(`start failed: ${result.reason}`);
  return result.recording;
}

describe('availability', () => {
  test('without the module every call is no-module (not-linked when the app left the capability out)', async () => {
    expect(AstryxAudioRecorder.isAvailable()).toBe(false);
    expect(AstryxAudioRecorder.version()).toBeNull();
    await expect(AstryxAudioRecorder.getPermission()).resolves.toMatchObject({
      ok: false,
      reason: 'no-module',
    });
    await expect(AstryxAudioRecorder.start()).resolves.toMatchObject({
      ok: false,
      reason: 'no-module',
    });
    mockPlatform({linked: ['camera']});
    await expect(
      AstryxAudioRecorder.requestPermission(),
    ).resolves.toMatchObject({ok: false, reason: 'not-linked'});
    await expect(AstryxAudioRecorder.start()).resolves.toMatchObject({
      ok: false,
      reason: 'not-linked',
    });
  });

  test('a module before revision 1 is unsupported', async () => {
    mockPlatform({audioRecorder: {getConstants: () => ({version: 0})}});
    expect(AstryxAudioRecorder.isAvailable()).toBe(false);
    await expect(AstryxAudioRecorder.getPermission()).resolves.toMatchObject({
      ok: false,
      reason: 'unsupported',
    });
    await expect(AstryxAudioRecorder.start()).resolves.toMatchObject({
      ok: false,
      reason: 'unsupported',
    });
  });

  test('the current fake reports revision 1', () => {
    mockAudioRecorder();
    expect(AstryxAudioRecorder.isAvailable()).toBe(true);
    expect(AstryxAudioRecorder.version()).toBe(1);
  });
});

describe('permission', () => {
  test('get never prompts; request prompts from undetermined and answers the person’s choice', async () => {
    mockAudioRecorder();
    await expect(AstryxAudioRecorder.getPermission()).resolves.toEqual({
      ok: true,
      state: 'undetermined',
      hasHardware: true,
    });
    await expect(AstryxAudioRecorder.getPermission()).resolves.toMatchObject({
      state: 'undetermined',
    });
    await expect(AstryxAudioRecorder.requestPermission()).resolves.toEqual({
      ok: true,
      state: 'granted',
      hasHardware: true,
    });
    await expect(AstryxAudioRecorder.getPermission()).resolves.toMatchObject({
      state: 'granted',
    });
  });

  test('a refusal for good is blocked (Settings), Android’s refuse-once is denied and asks again', async () => {
    mockAudioRecorder();
    scriptMicrophonePermission({answer: 'blocked'});
    await expect(
      AstryxAudioRecorder.requestPermission(),
    ).resolves.toMatchObject({state: 'blocked'});
    scriptMicrophonePermission({state: 'denied', answer: 'granted'});
    await expect(
      AstryxAudioRecorder.requestPermission(),
    ).resolves.toMatchObject({state: 'granted'});
  });

  test('an app that never declared the microphone is not-declared; an unknown state is error', async () => {
    mockAudioRecorder();
    scriptMicrophonePermission({declared: false});
    await expect(
      AstryxAudioRecorder.requestPermission(),
    ).resolves.toMatchObject({ok: false, reason: 'not-declared'});
    await expect(AstryxAudioRecorder.start()).resolves.toMatchObject({
      ok: false,
      reason: 'not-declared',
    });
    mockPlatform({
      audioRecorder: {
        permission: async () => ({
          status: 'ok',
          state: 'maybe',
          hasHardware: true,
          reason: '',
          message: '',
        }),
      },
    });
    await expect(AstryxAudioRecorder.getPermission()).resolves.toMatchObject({
      ok: false,
      reason: 'error',
    });
  });

  test('a Preview project’s refusal and a throw are results, never rejections', async () => {
    mockPlatform({
      audioRecorder: {
        permission: async () => ({
          status: 'error',
          state: '',
          hasHardware: false,
          reason: 'not-allowed',
          message: 'no',
        }),
      },
    });
    await expect(AstryxAudioRecorder.getPermission()).resolves.toMatchObject({
      ok: false,
      reason: 'not-allowed',
    });
    mockPlatform({
      audioRecorder: {
        permission: async () => {
          throw new Error('boom');
        },
      },
    });
    await expect(AstryxAudioRecorder.getPermission()).resolves.toMatchObject({
      ok: false,
      reason: 'error',
      message: 'boom',
    });
  });
});

describe('start options', () => {
  test('defaults: AAC, 44.1 kHz mono, 64 kbit/s, levels every 50 ms', () => {
    expect(startRequestOf('r')).toEqual({
      ok: true,
      request: {
        recordingId: 'r',
        format: 'aac',
        sampleRate: 44100,
        channels: 1,
        bitRate: 64000,
        levelIntervalMs: 50,
      },
    });
    expect(
      startRequestOf('r', {
        levelIntervalMs: false,
        channels: 2,
        sampleRate: 48000,
        bitRate: 128000,
      }),
    ).toMatchObject({
      request: {
        levelIntervalMs: 0,
        channels: 2,
        sampleRate: 48000,
        bitRate: 128000,
      },
    });
  });

  test('presets pick the rate, channels and bit rate; a field given beside one wins', () => {
    expect(startRequestOf('r', {preset: 'high'})).toMatchObject({
      request: {sampleRate: 44100, channels: 2, bitRate: 128000},
    });
    expect(startRequestOf('r', {preset: 'low'})).toMatchObject({
      request: {sampleRate: 22050, channels: 1, bitRate: 32000},
    });
    expect(startRequestOf('r', {preset: 'voice'})).toMatchObject({
      request: {sampleRate: 16000, channels: 1, bitRate: 24000},
    });
    expect(
      startRequestOf('r', {preset: 'voice', sampleRate: 48000}),
    ).toMatchObject({
      request: {sampleRate: 48000, channels: 1, bitRate: 24000},
    });
  });

  test('wav: no bit rate check, and unsupported on a binary without the wav feature', async () => {
    expect(startRequestOf('r', {format: 'wav', bitRate: 0})).toMatchObject({
      ok: true,
      request: {format: 'wav'},
    });
    mockWavFeature = false;
    mockAudioRecorder();
    scriptMicrophonePermission({state: 'granted'});
    await expect(
      AstryxAudioRecorder.start({format: 'wav'}),
    ).resolves.toMatchObject({ok: false, reason: 'unsupported'});
    expect(audioRecordings()).toEqual([]);
  });

  test('a bad option is invalid-option before anything crosses', async () => {
    mockAudioRecorder();
    scriptMicrophonePermission({state: 'granted'});
    for (const options of [
      {format: 'flac' as 'aac'},
      {preset: 'ultra' as 'high'},
      {sampleRate: 100},
      {sampleRate: 44100.5},
      {channels: 3 as 1},
      {bitRate: 10},
      {levelIntervalMs: 5},
      {levelIntervalMs: Number.NaN},
    ]) {
      await expect(AstryxAudioRecorder.start(options)).resolves.toMatchObject({
        ok: false,
        reason: 'invalid-option',
      });
    }
    expect(audioRecordings()).toEqual([]);
  });
});

describe('recording', () => {
  test('start needs the permission granted; then records into the cache', async () => {
    mockAudioRecorder();
    await expect(AstryxAudioRecorder.start()).resolves.toMatchObject({
      ok: false,
      reason: 'not-granted',
    });
    const recording = await started();
    expect(recording.uri).toMatch(
      /^file:\/\/\/fake-cache\/recording-rec-.+\.m4a$/,
    );
    expect(recording.contentType).toBe('audio/mp4');
    expect(recording.status()).toEqual({
      state: 'recording',
      durationMs: 0,
      input: 'Fake Microphone',
    });
    expect(audioRecordings()).toMatchObject([
      {
        recordingId: recording.id,
        state: 'recording',
        request: {format: 'aac', levelIntervalMs: 50},
      },
    ]);
  });

  test('one recording at a time: a second start is busy', async () => {
    mockAudioRecorder();
    await started();
    await expect(AstryxAudioRecorder.start()).resolves.toMatchObject({
      ok: false,
      reason: 'busy',
    });
  });

  test('pause and resume, with their invalid states', async () => {
    mockAudioRecorder();
    const recording = await started();
    const seen: AudioRecordingStatus[] = [];
    recording.subscribe(status => seen.push(status));
    await expect(recording.resume()).resolves.toMatchObject({
      ok: false,
      reason: 'invalid-state',
    });
    await expect(recording.pause()).resolves.toEqual({ok: true});
    expect(recording.status().state).toBe('paused');
    await expect(recording.pause()).resolves.toMatchObject({
      ok: false,
      reason: 'invalid-state',
    });
    await expect(recording.resume()).resolves.toEqual({ok: true});
    expect(seen.map(status => status.state)).toEqual(['paused', 'recording']);
  });

  test('levels arrive natively timed at the requested interval and stop reaching an unsubscribed listener', async () => {
    mockAudioRecorder();
    const recording = await started({levelIntervalMs: 100});
    const levels: AudioRecordingLevel[] = [];
    const unsubscribe = recording.subscribeLevels(level => levels.push(level));
    emitRecordingLevels(recording, [0, 0.5, 1.4]);
    expect(levels).toEqual([
      {level: 0, peak: 0, db: -160, durationMs: 100},
      {level: 0.5, peak: 0.5, db: -25, durationMs: 200},
      {level: 1, peak: 1, db: 0, durationMs: 300},
    ]);
    unsubscribe();
    emitRecordingLevels(recording, [0.2]);
    expect(levels).toHaveLength(3);
  });

  test('stop answers the file; stopping again answers the same file', async () => {
    mockAudioRecorder();
    const recording = await started();
    emitRecordingLevels(recording, [0.1, 0.1], 500);
    const stopped = await recording.stop();
    expect(stopped).toEqual({
      ok: true,
      uri: recording.uri,
      durationMs: 1000,
      contentType: 'audio/mp4',
      size: 8000,
    });
    expect(recording.status()).toMatchObject({
      state: 'stopped',
      file: {uri: recording.uri, durationMs: 1000},
    });
    await expect(recording.stop()).resolves.toMatchObject({
      ok: true,
      uri: recording.uri,
    });
    // The next recording may start once this one ended.
    await expect(AstryxAudioRecorder.start()).resolves.toMatchObject({
      ok: true,
    });
  });

  test('cancel deletes the file; the handle is then not-found', async () => {
    mockAudioRecorder();
    const recording = await started();
    await expect(recording.cancel()).resolves.toEqual({ok: true});
    expect(recording.status().state).toBe('cancelled');
    expect(audioRecordings()[0]).toMatchObject({
      state: 'cancelled',
      fileExists: false,
    });
    await expect(recording.stop()).resolves.toMatchObject({
      ok: false,
      reason: 'not-found',
    });
  });

  test('an interruption pauses with its reason; the end of it leaves it paused for the app to resume', async () => {
    mockAudioRecorder();
    const recording = await started();
    const seen: AudioRecordingStatus[] = [];
    recording.subscribe(status => seen.push(status));
    emitRecordingState(recording, {state: 'paused', reason: 'interruption'});
    emitRecordingState(recording, {
      state: 'paused',
      reason: 'interruption-ended',
    });
    expect(seen.map(status => [status.state, status.reason])).toEqual([
      ['paused', 'interruption'],
      ['paused', 'interruption-ended'],
    ]);
    await expect(recording.resume()).resolves.toEqual({ok: true});
  });

  test('a route change keeps recording and names the new input', async () => {
    mockAudioRecorder();
    const recording = await started();
    emitRecordingState(recording, {
      state: 'recording',
      reason: 'route',
      input: 'AirPods',
    });
    expect(recording.status()).toMatchObject({
      state: 'recording',
      reason: 'route',
      input: 'AirPods',
    });
  });

  test('leaving the foreground finishes and keeps the file; stop then answers it', async () => {
    mockAudioRecorder();
    const recording = await started();
    emitRecordingLevels(recording, [0.3], 1200);
    const seen: AudioRecordingStatus[] = [];
    recording.subscribe(status => seen.push(status));
    emitRecordingState(recording, {state: 'stopped', reason: 'background'});
    expect(seen).toEqual([
      {
        state: 'stopped',
        reason: 'background',
        durationMs: 1200,
        input: 'Fake Microphone',
        file: {
          uri: recording.uri,
          durationMs: 1200,
          contentType: 'audio/mp4',
          size: 9600,
        },
      },
    ]);
    await expect(recording.stop()).resolves.toMatchObject({
      ok: true,
      uri: recording.uri,
      durationMs: 1200,
    });
    expect(seen).toHaveLength(1);
  });

  test('native failures map to the recorder’s reasons; an unknown reason is error', async () => {
    mockAudioRecorder();
    scriptMicrophonePermission({state: 'granted'});
    scriptAudioRecorderFailure('start', 'no-input', 'No microphone');
    await expect(AstryxAudioRecorder.start()).resolves.toEqual({
      ok: false,
      reason: 'no-input',
      message: 'No microphone',
    });
    const recording = await started();
    scriptAudioRecorderFailure('stop', 'no-space');
    await expect(recording.stop()).resolves.toMatchObject({
      ok: false,
      reason: 'no-space',
    });
    scriptAudioRecorderFailure('pause', 'what-is-this');
    await expect(recording.pause()).resolves.toMatchObject({
      ok: false,
      reason: 'error',
    });
  });

  test('a device with no microphone answers no-input', async () => {
    mockAudioRecorder();
    scriptMicrophonePermission({state: 'granted', hasHardware: false});
    await expect(AstryxAudioRecorder.getPermission()).resolves.toMatchObject({
      ok: true,
      hasHardware: false,
    });
    await expect(AstryxAudioRecorder.start()).resolves.toMatchObject({
      ok: false,
      reason: 'no-input',
    });
  });
});
