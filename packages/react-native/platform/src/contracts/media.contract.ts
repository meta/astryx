// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The `./media` contract: `AstryxAudio` and the video view's probe. Opening a player is synchronous and never throws;
 * every control answers a result; `supports('background')` is a boolean; a closed player answers nothing.
 */
import type {MediaCapabilityModule} from '../capabilities';
import {jestHarness} from './types';
import type {ContractHarness} from './types';
import {
  expectCapabilityShape,
  expectCommonFailure,
  expectComponent,
} from './shared';
import {meetsRevision} from '../revisionEpoch';
import {capabilityRevision} from '../capabilityRevision';

export function describeContract(
  api: MediaCapabilityModule,
  harness: ContractHarness = jestHarness(),
): void {
  const {test, expect} = harness;
  const {AstryxAudio, isNativeVideoViewAvailable, NativeVideoView} = api;

  test('audio: the capability shape, with the background feature probe', () => {
    expectCapabilityShape(harness, AstryxAudio);
    expect(typeof AstryxAudio.supports?.('background')).toBe('boolean');
  });

  test('video view: the probe is a boolean and the view is a component', () => {
    expect(typeof isNativeVideoViewAvailable()).toBe('boolean');
    expectComponent(harness, NativeVideoView);
  });

  test('audio: open answers a player whose controls answer results, and release is idempotent', () => {
    const opened = AstryxAudio.open(
      {uri: 'https://contract.example.com/silence.m4a'},
      {},
    );
    if (!AstryxAudio.isAvailable()) {
      return expectCommonFailure(harness, opened);
    }
    expect(opened.ok).toBe(true);
    if (!opened.ok) {
      return;
    }
    const {player} = opened;
    expect(typeof player.id).toBe('string');
    player.pause();
    expect(player.setVolume({volume: 0.5})).toMatchObject({ok: true});
    expect(player.setMuted({isMuted: true})).toMatchObject({ok: true});
    const unsubscribe = player.subscribe(() => undefined);
    expect(typeof unsubscribe).toBe('function');
    unsubscribe();
    player.release();
    player.release();
  });

  test('audio: levels never reads a remote URL, checks its options and answers a result', async () => {
    expect(
      await AstryxAudio.levels('https://contract.example.com/tone.m4a'),
    ).toMatchObject({ok: false, reason: 'bad-source'});
    expect(
      await AstryxAudio.levels(
        {uri: 'file:///contract/tone.wav'},
        {perSamples: 0},
      ),
    ).toMatchObject({ok: false, reason: 'invalid-option'});
    expect(typeof AstryxAudio.supports('levels')).toBe('boolean');
    const read = await AstryxAudio.levels({uri: 'file:///contract/tone.wav'});
    if (!AstryxAudio.supports('levels')) {
      expect(read.ok).toBe(false);
      return;
    }
    if (!read.ok) {
      return;
    }
    expect(read.perSamples).toBe(1024);
    for (const level of read.levels) {
      expect(level >= 0 && level <= 1).toBe(true);
    }
  });

  test('audio: levels from in-memory bytes refuses empty bytes and answers a result', async () => {
    expect(await AstryxAudio.levels({bytes: new Uint8Array(0)})).toMatchObject({
      ok: false,
      reason: 'bad-source',
    });
    expect(
      await AstryxAudio.levels(
        {bytes: new Uint8Array([1, 2, 3])},
        {perSamples: 0},
      ),
    ).toMatchObject({ok: false, reason: 'invalid-option'});
    const read = await AstryxAudio.levels({
      bytes: new Uint8Array([0x52, 0x49, 0x46, 0x46]),
      contentType: 'audio/wav',
    });
    if (
      !AstryxAudio.supports('levels') ||
      !meetsRevision(capabilityRevision(AstryxAudio), 5)
    ) {
      expect(read.ok).toBe(false);
      return;
    }
    if (!read.ok) {
      return;
    }
    for (const level of read.levels) {
      expect(level >= 0 && level <= 1).toBe(true);
    }
  });
}
