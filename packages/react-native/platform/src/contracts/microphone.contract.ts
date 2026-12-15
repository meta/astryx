// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The `./microphone` contract: `AstryxAudioRecorder` has the capability shape, reading the permission never prompts and
 * answers a permission state (or `not-declared` in an app that never declared the microphone, `not-allowed` in a namespaced
 * runtime, a common reason without the module), and a bad start option is `invalid-option` before anything crosses — each
 * a result, never a rejection. Nothing here records or shows a prompt, so a device runner can run it.
 */
import type {MicrophoneCapabilityModule} from '../capabilities';
import {jestHarness} from './types';
import type {ContractHarness} from './types';
import {expectCapabilityShape, expectCommonFailure} from './shared';
import {capabilityRevision} from '../capabilityRevision';

const STATES = ['granted', 'undetermined', 'denied', 'blocked'];

export function describeContract(
  api: MicrophoneCapabilityModule,
  harness: ContractHarness = jestHarness(),
): void {
  const {test, expect} = harness;
  const {AstryxAudioRecorder} = api;

  test('audio recorder: the capability shape', () => {
    expectCapabilityShape(harness, AstryxAudioRecorder);
  });

  test('audio recorder: reading the permission never prompts and answers a state or a reason', async () => {
    const result = await AstryxAudioRecorder.getPermission();
    if (!AstryxAudioRecorder.isAvailable()) {
      return expectCommonFailure(harness, result);
    }
    if (result.ok) {
      expect(STATES).toContain(result.state);
      expect(typeof result.hasHardware).toBe('boolean');
    } else {
      expect(['not-declared', 'not-allowed', 'unsupported', 'error']).toContain(
        result.reason,
      );
    }
  });

  test('audio recorder: a bad start option is invalid-option before anything crosses', async () => {
    for (const options of [
      {sampleRate: 100},
      {channels: 3 as 1},
      {bitRate: 0},
      {levelIntervalMs: 1},
      {format: 'flac' as 'aac'},
      {preset: 'ultra' as 'high'},
    ]) {
      const result = await AstryxAudioRecorder.start(options);
      // Nothing here records: a start that unexpectedly succeeds is cancelled before the check fails.
      if (result.ok) {
        await result.recording.cancel();
      }
      expect(result.ok).toBe(false);
      if (
        !result.ok &&
        AstryxAudioRecorder.isAvailable() &&
        capabilityRevision(AstryxAudioRecorder) !== null
      ) {
        expect(result.reason).toBe('invalid-option');
      }
    }
  });
}
