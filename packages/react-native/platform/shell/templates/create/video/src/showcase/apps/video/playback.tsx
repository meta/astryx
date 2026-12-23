// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Simulated playback (no media files, no audio). One video plays at a time, app-wide, so the watch page, the full-screen
 * player and the mini player share it.
 *
 * No JS tick: the position is a clock — `offsetSec` plus the time since `startedAt` while playing — read when something
 * needs it (the controls appearing, a pause, a seek, a screen-reader query). The progress bars are driven by one
 * `Animated.Value` (0…1) that a single native-driver `Animated.timing` runs from the current fraction to the end over the
 * remaining time, so the bars move on the UI thread with no React render per frame. Pause stops the animation and pins
 * the value at the clock's position; a seek restarts it from there. Reaching the end stops at the last frame (ended).
 */
import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Animated, Easing} from 'react-native';
import {video} from './data';

export interface PlaybackState {
  readonly videoId: string | null;
  readonly isPlaying: boolean;
  readonly isEnded: boolean;
  /** Position at `startedAt` (or the paused position). */
  readonly offsetSec: number;
  /** When playback last started (ms since the epoch); null while paused. */
  readonly startedAt: number | null;
}

export interface Playback extends PlaybackState {
  readonly durationSec: number;
  /** 0…1, natively animated while playing. */
  readonly progress: Animated.Value;
  /** The position now, from the clock. */
  positionNow(): number;
  load(videoId: string, options?: {autoplay?: boolean}): void;
  play(): void;
  pause(): void;
  toggle(): void;
  /** Moves to `sec`; `resume` sets whether it plays from there (default: as it was). */
  seek(sec: number, resume?: boolean): void;
  seekBy(deltaSec: number): void;
  close(): void;
}

const IDLE: PlaybackState = {
  videoId: null,
  isPlaying: false,
  isEnded: false,
  offsetSec: 0,
  startedAt: null,
};

/** The clock: overridable in tests. */
export const clock = {now: (): number => Date.now()};

export function positionOf(
  state: PlaybackState,
  durationSec: number,
  now: number,
): number {
  const running =
    state.isPlaying && state.startedAt !== null
      ? (now - state.startedAt) / 1000
      : 0;
  return Math.min(durationSec, Math.max(0, state.offsetSec + running));
}

const PlaybackContext = React.createContext<Playback | null>(null);

export function PlaybackProvider({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  const [state, setState] = useState<PlaybackState>(IDLE);
  const [progress] = useState(() => new Animated.Value(0));
  const stateRef = useRef(state);
  stateRef.current = state;
  const durationSec = state.videoId
    ? (video(state.videoId)?.durationSec ?? 0)
    : 0;
  const durationRef = useRef(durationSec);
  durationRef.current = durationSec;

  // Every action writes the ref at once, so actions in one handler (seek, then play) see each other.
  const commit = useCallback((next: PlaybackState) => {
    stateRef.current = next;
    setState(next);
  }, []);
  const positionNow = useCallback(
    () => positionOf(stateRef.current, durationRef.current, clock.now()),
    [],
  );

  // The one animation: from the current fraction to 1 over the remaining time, on the native driver.
  useEffect(() => {
    if (!state.isPlaying || durationSec <= 0) {
      return undefined;
    }
    const from = positionOf(state, durationSec, clock.now());
    progress.setValue(from / durationSec);
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: Math.max(0, (durationSec - from) * 1000),
      easing: Easing.linear,
      useNativeDriver: true,
      isInteraction: false,
    });
    animation.start(({finished}) => {
      if (finished) {
        setState(current =>
          current.videoId === state.videoId && current.isPlaying
            ? {
                ...current,
                isPlaying: false,
                isEnded: true,
                offsetSec: durationSec,
                startedAt: null,
              }
            : current,
        );
      }
    });
    return () => animation.stop();
  }, [state, durationSec, progress]);

  const load = useCallback(
    (videoId: string, {autoplay = true}: {autoplay?: boolean} = {}) => {
      if (stateRef.current.videoId === videoId) {
        return;
      }
      progress.setValue(0);
      commit({
        videoId,
        isPlaying: autoplay,
        isEnded: false,
        offsetSec: 0,
        startedAt: autoplay ? clock.now() : null,
      });
    },
    [progress, commit],
  );
  const pause = useCallback(() => {
    const current = stateRef.current;
    if (!current.isPlaying) {
      return;
    }
    const offsetSec = positionOf(current, durationRef.current, clock.now());
    progress.stopAnimation();
    if (durationRef.current > 0) {
      progress.setValue(offsetSec / durationRef.current);
    }
    commit({...current, isPlaying: false, offsetSec, startedAt: null});
  }, [progress, commit]);
  const play = useCallback(() => {
    const current = stateRef.current;
    if (!current.videoId || current.isPlaying) {
      return;
    }
    // Play after the end starts over.
    const offsetSec = current.isEnded ? 0 : current.offsetSec;
    commit({
      ...current,
      isPlaying: true,
      isEnded: false,
      offsetSec,
      startedAt: clock.now(),
    });
  }, [commit]);
  const toggle = useCallback(
    () => (stateRef.current.isPlaying ? pause() : play()),
    [pause, play],
  );
  const seek = useCallback(
    (sec: number, resume?: boolean) => {
      const current = stateRef.current;
      const duration = durationRef.current;
      if (!current.videoId || duration <= 0) {
        return;
      }
      const offsetSec = Math.min(duration, Math.max(0, sec));
      progress.stopAnimation();
      progress.setValue(offsetSec / duration);
      const isEnded = offsetSec >= duration;
      const isPlaying = (resume ?? current.isPlaying) && !isEnded;
      const next = {
        ...current,
        offsetSec,
        isEnded,
        isPlaying,
        startedAt: isPlaying ? clock.now() : null,
      };
      commit(next);
    },
    [progress, commit],
  );
  const seekBy = useCallback(
    (deltaSec: number) => seek(positionNow() + deltaSec),
    [seek, positionNow],
  );
  const close = useCallback(() => {
    progress.stopAnimation();
    progress.setValue(0);
    commit(IDLE);
  }, [progress, commit]);

  const value = useMemo<Playback>(
    () => ({
      ...state,
      durationSec,
      progress,
      positionNow,
      load,
      play,
      pause,
      toggle,
      seek,
      seekBy,
      close,
    }),
    [
      state,
      durationSec,
      progress,
      positionNow,
      load,
      play,
      pause,
      toggle,
      seek,
      seekBy,
      close,
    ],
  );
  return (
    <PlaybackContext.Provider value={value}>
      {children}
    </PlaybackContext.Provider>
  );
}

export function usePlayback(): Playback {
  const playback = React.useContext(PlaybackContext);
  if (!playback) {
    throw new Error('usePlayback outside PlaybackProvider');
  }
  return playback;
}
