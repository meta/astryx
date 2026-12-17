// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `useAudioPlayer(source, options)`: an app's audio player, headless. Opens `source` on the
 * platform's `AstryxAudio` (the media package, through `AstryxPlatform.capability('media')`), follows its state and
 * frees it when the source changes or the component unmounts. Without it (Jest, the web, an app without the media
 * package, the provider's `isPlatformEnabled={false}`) it reports `status: 'unavailable'` and its calls do nothing.
 * It draws nothing: an app wires its MediaPlayerControls to MediaScrubber, PlaybackRateMenu and IconButtons with the
 * media glyphs (the "Audio player" pattern in MediaScrubber's examples). Keep it where the player should live: a
 * screen, or above the screens for a mini player and a full player that share one source.
 */
import React from 'react';
import {AstryxPlatform} from '../../../platform/src/platform';
import type {
  AstryxAudioApi,
  AstryxResult,
  MediaPlayer,
  MediaPlayerOptions,
  MediaSource,
  MediaState,
  OpenAudioResult,
} from '../../../platform/src/index';
import {usePlatformEnabled} from '../capabilities/context';
import {nativeAudio} from './native';
import {MEDIA_IDLE, MEDIA_UNAVAILABLE} from './types';
import type {MediaPlayerControls} from './types';
import {reportUnsupportedNames} from '../../../platform/src/unsupportedNames';

/** The platform's audio object in this subtree, or null (platform off, no media package, or its module is not linked). */
export function useNativeAudio(): AstryxAudioApi | null {
  const isPlatformEnabled = usePlatformEnabled();
  return React.useMemo(
    () => (isPlatformEnabled ? nativeAudio() : null),
    [isPlatformEnabled],
  );
}

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

export function useAudioPlayer(
  source: MediaSource | null,
  options: MediaPlayerOptions = {},
): MediaPlayerControls {
  // An audio player has no view: its id stays inside.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const {playerId, ...controls} = useMediaPlayer(
    useNativeAudio(),
    source,
    options,
  );
  return controls;
}

/**
 * What a player's opening settled to: the platform's player (its `state` and `subscribe` are the store), or a state of
 * our own where it could not open (`unavailable`: the platform cannot play here; `error`: it failed, with the message).
 */
interface OpenedPlayer {
  readonly player: MediaPlayer | null;
  readonly fallback: MediaState;
}

const NO_SOURCE = (audio: AstryxAudioApi | null): OpenedPlayer => ({
  player: null,
  fallback: audio ? MEDIA_IDLE : MEDIA_UNAVAILABLE,
});

/**
 * The player core behind useAudioPlayer and useVideoPlayer: opens `source` on `audio` (with `hasVideo` for a video
 * player), reads the player's state through `useSyncExternalStore` over `player.subscribe` (round 2, R1#7: the player is
 * the store, no state copied from a native callback), and reports the platform's id for it (what a VideoView renders).
 */
export function useMediaPlayer(
  audio: AstryxAudioApi | null,
  source: MediaSource | null,
  options: MediaPlayerOptions,
): MediaPlayerControls & {readonly playerId: string | null} {
  // The options are rebuilt below from the known keys, so a dropped one reports here (useAudioPlayer, useVideoPlayer).
  reportUnsupportedNames('MediaPlayerOptions', options);
  const [opened, setOpened] = React.useState<OpenedPlayer>(() =>
    NO_SOURCE(audio),
  );
  const {rate, volume, isMuted, isLooping, maxBitrate} = options;
  let allowsBackground = options.allowsBackground;
  let showsNowPlaying = options.showsNowPlaying;
  let skipIntervalSeconds = options.skipIntervalSeconds;
  let hasVideo = options.hasVideo;
  const resumesAfterInterruption = options.resumesAfterInterruption;
  const uri = source?.uri ?? null;
  // The Now Playing words go with the source; a change of words alone does not reopen it.
  const sourceRef = React.useRef(source);
  sourceRef.current = source;

  React.useEffect(
    () => {
      if (!audio || uri === null || !sourceRef.current) {
        setOpened(NO_SOURCE(audio));
        return undefined;
      }
      let result: OpenAudioResult;
      try {
        result = audio.open(sourceRef.current, {
          ...(allowsBackground !== undefined ? {allowsBackground} : null),
          ...(showsNowPlaying !== undefined ? {showsNowPlaying} : null),
          ...(rate !== undefined ? {rate} : null),
          ...(skipIntervalSeconds !== undefined ? {skipIntervalSeconds} : null),
          ...(hasVideo ? {hasVideo} : null),
          ...(volume !== undefined ? {volume} : null),
          ...(isMuted !== undefined ? {isMuted} : null),
          ...(isLooping !== undefined ? {isLooping} : null),
          ...(resumesAfterInterruption !== undefined
            ? {resumesAfterInterruption}
            : null),
          ...(maxBitrate !== undefined ? {maxBitrate} : null),
        });
      } catch (error) {
        result = {
          ok: false,
          reason: 'error',
          message: error instanceof Error ? error.message : String(error),
        };
      }
      if (!result.ok) {
        // `no-module`/`unsupported`: the platform cannot play here; anything else is an error the state carries.
        setOpened({
          player: null,
          fallback: {
            ...MEDIA_UNAVAILABLE,
            status:
              result.reason === 'no-module' ||
              result.reason === 'not-linked' ||
              result.reason === 'unsupported'
                ? 'unavailable'
                : 'error',
            ...(result.message ? {message: result.message} : null),
          },
        });
        return undefined;
      }
      const {player} = result;
      setOpened({player, fallback: player.state});
      return () => {
        player.release();
      };
      // Reopened for a new source or audio object, or a change in how it plays in the background or after interruptions; the rate, volume, mute
      // and loop are set live.
    }, // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      audio,
      uri,
      source?.contentType,
      allowsBackground,
      showsNowPlaying,
      skipIntervalSeconds,
      hasVideo,
      resumesAfterInterruption,
    ],
  );

  const {player, fallback} = opened;
  const subscribe = React.useCallback(
    (listener: () => void) =>
      player ? player.subscribe(listener) : () => undefined,
    [player],
  );
  const read = React.useCallback(
    () => (player ? player.state : fallback),
    [player, fallback],
  );
  const state = React.useSyncExternalStore(subscribe, read, read);
  const latest = React.useRef(state);
  latest.current = state;

  // A new `rate`, `volume`, `isMuted` or `isLooping` option is applied to the open player without reopening it (the
  // effect above opens with the values it had); only a changed option is applied, a new player opens with them itself.
  const firstRate = React.useRef(true);
  React.useEffect(
    () => {
      if (firstRate.current) {
        firstRate.current = false;
        return;
      }
      if (rate !== undefined) {
        player?.setRate(rate);
      }
    }, // eslint-disable-next-line react-hooks/exhaustive-deps
    [rate],
  );
  const firstVolume = React.useRef(true);
  React.useEffect(
    () => {
      if (firstVolume.current) {
        firstVolume.current = false;
        return;
      }
      if (volume !== undefined) {
        player?.setVolume({volume});
      }
    }, // eslint-disable-next-line react-hooks/exhaustive-deps
    [volume],
  );
  const firstMuted = React.useRef(true);
  React.useEffect(
    () => {
      if (firstMuted.current) {
        firstMuted.current = false;
        return;
      }
      if (isMuted !== undefined) {
        player?.setMuted({isMuted});
      }
    }, // eslint-disable-next-line react-hooks/exhaustive-deps
    [isMuted],
  );
  const firstLooping = React.useRef(true);
  React.useEffect(
    () => {
      if (firstLooping.current) {
        firstLooping.current = false;
        return;
      }
      if (isLooping !== undefined) {
        player?.setLooping({isLooping});
      }
    }, // eslint-disable-next-line react-hooks/exhaustive-deps
    [isLooping],
  );

  const firstBitrate = React.useRef(true);
  React.useEffect(
    () => {
      if (firstBitrate.current) {
        firstBitrate.current = false;
        return;
      }
      player?.setMaxBitrate(maxBitrate ?? 0);
    }, // eslint-disable-next-line react-hooks/exhaustive-deps
    [maxBitrate],
  );

  const play = React.useCallback(() => player?.play(), [player]);
  const pause = React.useCallback(() => player?.pause(), [player]);
  const seekTo = React.useCallback(
    (seconds: number) => {
      const {duration} = latest.current;
      player?.seekTo(
        duration > 0 ? clamp(seconds, 0, duration) : Math.max(0, seconds),
      );
    },
    [player],
  );
  const skip = React.useCallback(
    (seconds: number) => seekTo(latest.current.position + seconds),
    [seekTo],
  );
  const setRate = React.useCallback(
    (next: number) => player?.setRate(next),
    [player],
  );
  // The platform's answer for the volume, mute and loop controls (`unsupported` before AstryxAudio version 3): with no
  // platform here it is `not-linked` (the app did not opt the media capability in) or `no-module`, with none open
  // `error`, so an app can tell the three apart from a binary's answer.
  const noPlayer = React.useCallback((): AstryxResult => {
    if (audio !== null) {
      return {ok: false, reason: 'error', message: 'No source is open'};
    }
    return {
      ok: false,
      reason:
        AstryxPlatform.linkState('media') === 'not-linked'
          ? 'not-linked'
          : 'no-module',
    };
  }, [audio]);
  const setVolume = React.useCallback(
    (next: number) => (player ? player.setVolume({volume: next}) : noPlayer()),
    [player, noPlayer],
  );
  const setMuted = React.useCallback(
    (next: boolean) => (player ? player.setMuted({isMuted: next}) : noPlayer()),
    [player, noPlayer],
  );
  const toggleMuted = React.useCallback(
    () =>
      player ? player.setMuted({isMuted: !latest.current.isMuted}) : noPlayer(),
    [player, noPlayer],
  );
  const setLooping = React.useCallback(
    (next: boolean) =>
      player ? player.setLooping({isLooping: next}) : noPlayer(),
    [player, noPlayer],
  );
  const selectTextTrack = React.useCallback(
    (id: string | null) => (player ? player.selectTextTrack(id) : noPlayer()),
    [player, noPlayer],
  );
  const selectAudioTrack = React.useCallback(
    (id: string) => (player ? player.selectAudioTrack(id) : noPlayer()),
    [player, noPlayer],
  );
  const toggle = React.useCallback(() => {
    const current = latest.current;
    if (current.status === 'playing') {
      player?.pause();
      return;
    }
    if (current.status === 'ended') {
      player?.seekTo(0);
    }
    player?.play();
  }, [player]);

  const textTrack = state.textTracks?.find(track => track.isSelected) ?? null;
  const audioTrack = state.audioTracks?.find(track => track.isSelected) ?? null;
  return {
    ...state,
    isAvailable: audio !== null,
    isPlaying: state.status === 'playing',
    play,
    pause,
    toggle,
    seekTo,
    skip,
    setRate,
    setVolume,
    setMuted,
    toggleMuted,
    setLooping,
    textTrack,
    audioTrack,
    selectTextTrack,
    selectAudioTrack,
    playerId: player?.id ?? null,
  };
}
