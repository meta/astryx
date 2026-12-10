// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Media playback: the app-facing player vocabulary over the platform's `AstryxAudio` and `NativeVideoView`
 * (`@astryxdesign/react-native/media`, read through `AstryxPlatform.capability('media')` in native.ts).
 * Audio first: a player per source with play, pause, seek, rate, volume, mute and loop, a state stream (status,
 * position, duration, buffered, rate, volume, isMuted, isLooping) and, where the host allows it, background playback
 * with the system's Now Playing card and remote commands, over AVPlayer / AVAudioSession (iOS) and Media3 with a
 * MediaSession service (Android). Absent or
 * unavailable (Jest, the web, an app without the media package, the provider's `isPlatformEnabled={false}`),
 * `useAudioPlayer` reports `isAvailable: false` and `status: 'unavailable'`, and the controls an app wires to it draw disabled.
 *
 * Exploration code, not a stable API: these types may change without notice.
 */
import type {
  AstryxResult,
  MediaState,
  MediaTrack,
} from '../../../platform/src/index';

/**
 * The rates PlaybackRateMenu offers by default, slowest first: the common set of the system podcast and video players
 * (Apple Podcasts, YouTube) without their extremes. An app passes its own `rates` when it wants another set.
 */
export const PLAYBACK_RATES: readonly number[] = [0.5, 0.75, 1, 1.25, 1.5, 2];

/**
 * A media controller: the state a player reports and what an app can ask of it. `useAudioPlayer` returns one; a video
 * controller has the same shape (plus its own methods), so the media controls (MediaScrubber, PlaybackRateMenu,
 * IconButtons with the media glyphs) wire to either the same way.
 */
export interface MediaPlayerControls extends MediaState {
  /** The platform can play here; false: every call does nothing and the status is `unavailable`. */
  readonly isAvailable: boolean;
  readonly isPlaying: boolean;
  play(): void;
  pause(): void;
  /** Play when paused, pause when playing; at the end, play again from the start. */
  toggle(): void;
  seekTo(seconds: number): void;
  /** Moves by `seconds` (negative: back), held inside the source. */
  skip(seconds: number): void;
  setRate(rate: number): void;
  /**
   * The player's volume, 0–1 (held inside; the device's volume is on top of it): the state's `volume` follows. The
   * platform's answer — `ok`, or `unsupported` on a binary built before AstryxAudio version 3 (hide the control),
   * `not-linked` / `no-module` without the platform's media here, `error` with no open source — so an app can tell;
   * ignoring it is fine.
   */
  setVolume(volume: number): AstryxResult;
  /** Muted plays silently and keeps `volume` for unmuting; the state's `isMuted` follows. Answers as `setVolume`. */
  setMuted(isMuted: boolean): AstryxResult;
  /** Mutes when unmuted, unmutes when muted (from the last state). Answers as `setVolume`. */
  toggleMuted(): AstryxResult;
  /** Looping plays the source again from the start when it ends (it never reports `ended`); the state's `isLooping` follows. Answers as `setVolume`. */
  setLooping(isLooping: boolean): AstryxResult;
  /** The caption track showing, or null (none, or not known yet); the lists are the state's `textTracks` / `audioTracks`. */
  readonly textTrack: MediaTrack | null;
  /** The audio track playing, or null while not known. */
  readonly audioTrack: MediaTrack | null;
  /** Shows caption track `id`, or none with null. `unsupported` on a binary without track selection. */
  selectTextTrack(id: string | null): AstryxResult;
  /** Plays audio track `id`. Answers as `selectTextTrack`. */
  selectAudioTrack(id: string): AstryxResult;
}

/** `m:ss` (or `h:mm:ss` from an hour): a playback time. Negative and unknown times read 0:00. */
export function formatPlaybackTime(seconds: number): string {
  const total =
    Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0;
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

// The platform layer's declarations: the names stay exported here for one build.
export {MEDIA_IDLE, MEDIA_UNAVAILABLE} from '../../../platform/src/media/types';
export type {
  MediaTrack,
  AudioSource,
  MediaSource,
  MediaStatus,
  MediaPauseReason,
  MediaState,
  AudioPlayerOptions,
  MediaPlayerOptions,
  PictureInPictureState,
  NativeVideoViewHandle,
  NativeVideoViewProps,
} from '../../../platform/src/index';
