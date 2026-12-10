// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * useAudioPlayer: what it opens on the platform's `AstryxAudio` (the media package, scripted
 * through the platform's loader), what its controller calls, how state events reach it, and the fallback without the
 * package or under the provider's platform switch. Over a fake package, not what a device plays.
 */
import React from 'react';
import {act} from 'react-test-renderer';
import {
  mockPlatform,
  resetPlatformForTesting,
} from '../../../platform/src/testing/index';
import {fakeMedia, type FakeMedia} from '../../../test/fakeMedia';
import {renderWithTheme} from '../../../test/render';
import {AstryxCapabilitiesProvider} from '../capabilities/context';
import type {
  AudioPlayerOptions,
  AudioSource,
  MediaPlayerControls,
} from './types';
import {PLAYBACK_RATES} from './types';
import {useAudioPlayer} from './useAudioPlayer';

const SOURCE: AudioSource = {
  uri: 'file:///episode.m4a',
  title: 'Episode 12',
  artist: 'The Show',
};

let media: FakeMedia | null = null;
afterEach(() => {
  media?.restore();
  media = null;
});

function probe(
  initial: {
    source?: AudioSource | null;
    options?: AudioPlayerOptions;
    isPlatformEnabled?: boolean;
  } = {},
) {
  const current: {
    player: MediaPlayerControls | null;
    setOptions: (options: AudioPlayerOptions) => void;
    setSource: (source: AudioSource | null) => void;
  } = {player: null, setOptions: () => undefined, setSource: () => undefined};
  function Probe() {
    const [source, setSource] = React.useState<AudioSource | null>(
      initial.source === undefined ? SOURCE : initial.source,
    );
    const [options, setOptions] = React.useState<AudioPlayerOptions>(
      initial.options ?? {},
    );
    current.setSource = setSource;
    current.setOptions = setOptions;
    current.player = useAudioPlayer(source, options);
    return null;
  }
  const tree = renderWithTheme(
    initial.isPlatformEnabled === undefined ? (
      <Probe />
    ) : (
      <AstryxCapabilitiesProvider isPlatformEnabled={initial.isPlatformEnabled}>
        <Probe />
      </AstryxCapabilitiesProvider>
    ),
  );
  return {tree, current};
}

describe('useAudioPlayer', () => {
  it('without the media package: unavailable, and every call does nothing (the volume, mute and loop controls answer no-module)', () => {
    const {current, tree} = probe();
    expect(current.player).toMatchObject({
      status: 'unavailable',
      isAvailable: false,
      isPlaying: false,
      position: 0,
      duration: 0,
      rate: 1,
      volume: 1,
      isMuted: false,
      isLooping: false,
    });
    act(() => current.player!.toggle());
    expect(current.player!.setVolume(0.5)).toEqual({
      ok: false,
      reason: 'no-module',
    });
    expect(current.player!.setMuted(true)).toEqual({
      ok: false,
      reason: 'no-module',
    });
    expect(current.player!.toggleMuted()).toEqual({
      ok: false,
      reason: 'no-module',
    });
    expect(current.player!.setLooping(true)).toEqual({
      ok: false,
      reason: 'no-module',
    });
    act(() => tree.unmount());
  });

  it('with the package but its module absent, or the platform off: unavailable too', () => {
    media = fakeMedia({audio: false});
    expect(probe().current.player).toMatchObject({
      status: 'unavailable',
      isAvailable: false,
    });
    media.restore();
    media = fakeMedia();
    const {current, tree} = probe({isPlatformEnabled: false});
    expect(current.player).toMatchObject({
      status: 'unavailable',
      isAvailable: false,
    });
    expect(media.players).toHaveLength(0);
    act(() => tree.unmount());
  });

  it('opens the source with the options, follows its state and frees it on unmount', () => {
    media = fakeMedia();
    const {players} = media;
    const {current, tree} = probe({
      options: {
        allowsBackground: false,
        showsNowPlaying: true,
        skipIntervalSeconds: 30,
      },
    });
    expect(players).toHaveLength(1);
    expect(players[0]!.source).toEqual(SOURCE);
    expect(players[0]!.options).toEqual({
      allowsBackground: false,
      showsNowPlaying: true,
      skipIntervalSeconds: 30,
    });
    expect(current.player).toMatchObject({
      status: 'loading',
      isAvailable: true,
    });
    players[0]!.emit({status: 'playing', position: 5, duration: 60});
    expect(current.player).toMatchObject({
      status: 'playing',
      isPlaying: true,
      position: 5,
      duration: 60,
    });
    act(() => tree.unmount());
    expect(players[0]!.calls).toEqual(['release']);
    // The first build's option names are read for one build (the new name wins when both are given).
    probe({
      options: {
        background: true,
        nowPlaying: false,
        skipInterval: 10,
        allowsBackground: false,
      },
    });
    expect(players[1]!.options).toEqual({
      allowsBackground: false,
      showsNowPlaying: false,
      skipIntervalSeconds: 10,
    });
  });

  it('toggle, skip held inside the source, seekTo clamped; at the end toggle plays again from the start', () => {
    media = fakeMedia();
    const {players} = media;
    const {current, tree} = probe();
    const player = players[0]!;
    player.emit({status: 'ready', position: 50, duration: 60});
    act(() => current.player!.toggle());
    player.emit({status: 'playing', position: 50, duration: 60});
    act(() => current.player!.toggle());
    act(() => current.player!.skip(15));
    act(() => current.player!.skip(-90));
    act(() => current.player!.seekTo(75));
    act(() => current.player!.setRate(1.5));
    player.emit({status: 'ended', position: 60, duration: 60});
    act(() => current.player!.toggle());
    expect(player.calls).toEqual([
      'play',
      'pause',
      'seek 60',
      'seek 0',
      'seek 60',
      'rate 1.5',
      'seek 0',
      'play',
    ]);
    act(() => tree.unmount());
  });

  it('a new source reopens (the old player freed); null opens nothing', () => {
    media = fakeMedia();
    const {players} = media;
    const {current, tree} = probe();
    act(() => current.setSource({uri: 'file:///other.m4a'}));
    expect(players).toHaveLength(2);
    expect(players[0]!.calls).toEqual(['release']);
    act(() => current.setSource(null));
    expect(players[1]!.calls).toEqual(['release']);
    expect(current.player).toMatchObject({status: 'idle'});
    act(() => tree.unmount());
  });

  it('tracks: the selected caption and audio tracks read from the state; selection and a new bitrate cap reach the player', () => {
    media = fakeMedia();
    const {players} = media;
    const {current, tree} = probe({options: {maxBitrate: 1000000}});
    expect(players[0]!.options.maxBitrate).toBe(1000000);
    expect(current.player!.textTrack).toBeNull();
    const fr = {id: '1', label: 'French', language: 'fr', isSelected: true};
    players[0]!.emit({
      textTracks: [fr],
      audioTracks: [
        {id: '0', label: 'English', language: 'en', isSelected: true},
      ],
    });
    expect(current.player!.textTrack).toEqual(fr);
    expect(current.player!.audioTrack?.id).toBe('0');
    act(() => {
      current.player!.selectTextTrack(null);
      current.player!.selectAudioTrack('0');
    });
    act(() => current.setOptions({maxBitrate: 0}));
    expect(players[0]!.calls).toEqual(['text null', 'audio 0', 'bitrate 0']);
    act(() => tree.unmount());
  });

  it('applies a new rate option to the open player without reopening it', () => {
    media = fakeMedia();
    const {players} = media;
    const {current, tree} = probe({options: {rate: 1}});
    expect(players[0]!.calls).toEqual([]);
    act(() => current.setOptions({rate: 1.5}));
    expect(players).toHaveLength(1);
    expect(players[0]!.calls).toEqual(['rate 1.5']);
    act(() => tree.unmount());
  });

  it("volume, mute and loop (round 3, H4): opened with the options, read from the state, set through the handle (the platform's answer returned), toggleMuted from the last state, and a new option applied live", () => {
    media = fakeMedia();
    const {players} = media;
    const {current, tree} = probe({
      options: {volume: 0.5, isMuted: true, isLooping: true},
    });
    const player = players[0]!;
    expect(player.options).toEqual({
      volume: 0.5,
      isMuted: true,
      isLooping: true,
    });
    expect(current.player).toMatchObject({
      volume: 0.5,
      isMuted: true,
      isLooping: true,
    });
    let result: unknown;
    act(() => {
      result = current.player!.setVolume(0.2);
    });
    expect(result).toEqual({ok: true});
    act(() => {
      current.player!.setMuted(false);
    });
    act(() => {
      current.player!.toggleMuted(); // the last state says muted: this unmutes
    });
    player.emit({status: 'playing', isMuted: false, volume: 0.2});
    expect(current.player).toMatchObject({volume: 0.2, isMuted: false});
    act(() => {
      current.player!.toggleMuted(); // now unmuted: this mutes
    });
    act(() => {
      current.player!.setLooping(false);
    });
    expect(player.calls).toEqual([
      'volume 0.2',
      'muted false',
      'muted false',
      'muted true',
      'looping false',
    ]);
    // A changed option reaches the open player without reopening it; an unchanged one is left alone.
    act(() =>
      current.setOptions({volume: 0.9, isMuted: true, isLooping: true}),
    );
    expect(players).toHaveLength(1);
    expect(player.calls.slice(5)).toEqual(['volume 0.9']);
    act(() =>
      current.setOptions({volume: 0.9, isMuted: false, isLooping: false}),
    );
    expect(player.calls.slice(6)).toEqual(['muted false', 'looping false']);
    act(() => tree.unmount());
  });

  it('with the platform here but the media capability not opted in: the volume, mute and loop controls answer not-linked', () => {
    // Core's platform info lists the linked capabilities; `media` is not among them.
    mockPlatform({
      platformInfo: {
        getConstants: () => ({
          version: 2,
          app: {version: '0.0.0', build: '1', identifier: 'org.example.test'},
          capabilities: 'camera,web',
        }),
      },
    });
    media = fakeMedia({audio: false});
    const {current, tree} = probe();
    expect(current.player).toMatchObject({
      status: 'unavailable',
      isAvailable: false,
    });
    expect(current.player!.setVolume(0.5)).toEqual({
      ok: false,
      reason: 'not-linked',
    });
    expect(current.player!.setLooping(true)).toEqual({
      ok: false,
      reason: 'not-linked',
    });
    act(() => tree.unmount());
    resetPlatformForTesting();
  });

  it('with the package but no source open: the volume, mute and loop controls answer error (not no-module)', () => {
    media = fakeMedia();
    const {current, tree} = probe({source: null});
    expect(current.player).toMatchObject({status: 'idle', isAvailable: true});
    expect(current.player!.setVolume(0.5)).toEqual({
      ok: false,
      reason: 'error',
      message: expect.stringContaining('No source'),
    });
    act(() => tree.unmount());
  });

  it('PLAYBACK_RATES: slowest first, normal speed included', () => {
    expect(PLAYBACK_RATES).toEqual([0.5, 0.75, 1, 1.25, 1.5, 2]);
  });
});
