// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * A fake media package for tests of the players (useAudioPlayer, useVideoPlayer, the media patterns): the platform's
 * `AstryxAudio` recording every open (source, options) and every call on the opened player, letting a test push state
 * events, plus an optional video view double. Installed through the platform's `/testing` (test/platformPackages) as
 * what `AstryxPlatform.capability('media')` answers; `restore()` (or the platform's `resetPlatformForTesting()`) puts
 * the real loader back.
 */
import React from 'react';
import {View} from 'react-native';
import {act} from 'react-test-renderer';
import type {
  AstryxAudioApi,
  MediaCapabilityModule,
  MediaPlayerOptions,
  MediaSource,
  MediaState,
  NativeVideoViewProps,
} from '../platform/src/index';
import {
  restoreCapabilityPackages,
  scriptCapabilityPackage,
} from './platformPackages';

export interface FakePlayer {
  /** The platform's id for the player (`player-1`, …): what a VideoView renders. */
  id: string;
  source: MediaSource;
  options: MediaPlayerOptions;
  /** Sends a state event to the player's subscribers (missing fields: ready at 0:00 of an unknown length, rate 1). */
  emit: (state: Partial<MediaState>) => void;
  calls: string[];
}

export interface FakeMediaOptions {
  /** Whether `AstryxAudio.isAvailable()` answers true (default). */
  readonly audio?: boolean;
  /** Whether the video view is registered (default false: audio only). */
  readonly video?: boolean;
  /** Whether `supports('background')` answers true (default). */
  readonly background?: boolean;
}

export interface FakeMedia {
  readonly audio: AstryxAudioApi;
  readonly players: FakePlayer[];
  /** Every render of the video view double, with the props the library handed it. */
  readonly views: NativeVideoViewProps[];
  /** Every picture-in-picture command the library sent to the video view double. */
  readonly pipCalls: string[];
  /** Puts the real media loader back. */
  restore(): void;
}

/** The video view double: a View per player id, recording its props and its picture-in-picture commands. */
function createFakeVideoView(
  views: NativeVideoViewProps[],
  pipCalls: string[],
): React.ComponentType<NativeVideoViewProps> {
  function FakeVideoView(props: NativeVideoViewProps): React.JSX.Element {
    views.push(props);
    const {ref, handleRef, playerId} = props;
    // The handle comes through `ref` (React 19: a prop) or, until 0.8.0, `handleRef`.
    React.useImperativeHandle(
      ref ?? handleRef,
      () => ({
        startPictureInPicture: () => pipCalls.push(`start ${playerId}`),
        stopPictureInPicture: () => pipCalls.push('stop'),
      }),
      [playerId],
    );
    return <View testID={`video-view-${playerId}`} />;
  }
  return FakeVideoView;
}

/** Installs the fake media package (see the file comment) and returns its recordings. */
export function fakeMedia({
  audio: hasAudio = true,
  video = false,
  background = true,
}: FakeMediaOptions = {}): FakeMedia {
  const players: FakePlayer[] = [];
  const views: NativeVideoViewProps[] = [];
  const pipCalls: string[] = [];
  const audio: AstryxAudioApi = {
    isAvailable: () => hasAudio,
    version: () => (hasAudio ? 4 : null),
    supports: feature =>
      feature === 'background'
        ? hasAudio && background
        : feature === 'levels' && hasAudio,
    supportsBackground: () => hasAudio && background,
    // The audio mode (feature `audio-mode`): accepted; this fake has no output and no session events.
    setAudioMode: async () =>
      hasAudio ? {ok: true} : {ok: false, reason: 'no-module'},
    getOutput: async () => ({
      ok: false,
      reason: hasAudio ? 'unsupported' : 'no-module',
    }),
    subscribeSession: () => () => undefined,
    // The media cache (feature `cache`): answered ok, empty.
    preload: async () =>
      hasAudio ? {ok: true} : {ok: false, reason: 'no-module'},
    cacheSize: async () =>
      hasAudio ? {ok: true, bytes: 0} : {ok: false, reason: 'no-module'},
    clearCache: async () =>
      hasAudio ? {ok: true} : {ok: false, reason: 'no-module'},
    setCacheLimit: () =>
      hasAudio ? {ok: true} : {ok: false, reason: 'no-module'},
    // The round-2 shape: a player with `state` and `subscribe`; the deprecated third argument is one more subscriber.
    open: (
      input: MediaSource | {items: readonly MediaSource[]; startIndex?: number},
      options: MediaPlayerOptions = {},
      onState?: (state: MediaState) => void,
    ) => {
      const source: MediaSource =
        'items' in input ? input.items[input.startIndex ?? 0]! : input;
      if (!hasAudio) return {ok: false, reason: 'no-module'};
      const calls: string[] = [];
      const id = `player-${players.length + 1}`;
      const listeners = new Set<(state: MediaState) => void>();
      if (onState) listeners.add(onState);
      let released = false;
      const player = {
        id,
        state: {
          status: 'loading',
          position: 0,
          duration: 0,
          buffered: 0,
          rate: options.rate ?? 1,
          volume: options.volume ?? 1,
          isMuted: options.isMuted ?? false,
          isLooping: options.isLooping ?? false,
        } as MediaState,
        subscribe: (listener: (state: MediaState) => void) => {
          listeners.add(listener);
          return () => {
            listeners.delete(listener);
          };
        },
        play: () => calls.push('play'),
        pause: () => calls.push('pause'),
        seekTo: (seconds: number) => calls.push(`seek ${seconds}`),
        setRate: (rate: number) => calls.push(`rate ${rate}`),
        // Version 3's controls: recorded and answered ok (a test pushes the state that follows itself).
        setVolume: ({volume}: {volume: number}) => {
          calls.push(`volume ${volume}`);
          return {ok: true} as const;
        },
        setMuted: ({isMuted}: {isMuted: boolean}) => {
          calls.push(`muted ${isMuted}`);
          return {ok: true} as const;
        },
        setLooping: ({isLooping}: {isLooping: boolean}) => {
          calls.push(`looping ${isLooping}`);
          return {ok: true} as const;
        },
        // The queue (feature `queue`): recorded and answered ok.
        setQueue: async ({
          items,
          startIndex,
        }: {
          items: readonly MediaSource[];
          startIndex?: number;
        }) => {
          calls.push(`queue ${items.length} @${startIndex ?? 0}`);
          return {ok: true} as const;
        },
        skipTo: (index: number) => {
          calls.push(`skipTo ${index}`);
          return {ok: true} as const;
        },
        next: () => {
          calls.push('next');
          return {ok: true} as const;
        },
        previous: () => {
          calls.push('previous');
          return {ok: true} as const;
        },
        setRepeatMode: ({repeatMode}: {repeatMode: string}) => {
          calls.push(`repeat ${repeatMode}`);
          return {ok: true} as const;
        },
        setNowPlaying: ({title}: {title?: string}) => {
          calls.push(`nowPlaying ${title ?? ''}`);
          return {ok: true} as const;
        },
        selectTextTrack: (trackId: string | null) => {
          calls.push(`text ${trackId}`);
          return {ok: true} as const;
        },
        selectAudioTrack: (trackId: string) => {
          calls.push(`audio ${trackId}`);
          return {ok: true} as const;
        },
        setMaxBitrate: (bitsPerSecond: number) => {
          calls.push(`bitrate ${bitsPerSecond}`);
          return {ok: true} as const;
        },
        release: () => {
          released = true;
          calls.push('release');
        },
      };
      players.push({
        id,
        source,
        options,
        calls,
        emit: state => {
          if (released) return;
          player.state = {
            status: 'ready',
            position: 0,
            duration: 0,
            buffered: 0,
            rate: 1,
            volume: 1,
            isMuted: false,
            isLooping: false,
            ...state,
          };
          act(() => listeners.forEach(listener => listener(player.state)));
        },
      });
      return {ok: true, player};
    },
    // Version 4: a flat waveform (one level per 1024 frames of a 1 s source at 48 kHz).
    levels: async (_source, options = {}) =>
      hasAudio
        ? {
            ok: true,
            levels: new Array(
              Math.ceil(48000 / (options.perSamples ?? 1024)),
            ).fill(0),
            perSamples: options.perSamples ?? 1024,
            sampleRate: 48000,
          }
        : {ok: false, reason: 'no-module'},
  };
  // The double's version is core's (the loader warns once in development on a mismatch).
  const nativeVideoView = createFakeVideoView(views, pipCalls);
  const media: MediaCapabilityModule = {
    AstryxAudio: audio,
    NativeVideoView: nativeVideoView,
    VideoView: nativeVideoView,
    isNativeVideoViewAvailable: () => video,
    isVideoViewAvailable: () => video,
  };
  scriptCapabilityPackage('media', media);
  return {audio, players, views, pipCalls, restore: restoreCapabilityPackages};
}
