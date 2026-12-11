// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Media playback contracts: a source, the player's state vocabulary, the options a player opens with, the player (its
 * commands, its last state and a subscription to the next), the picture-in-picture state and the video view's props and
 * handle. `AstryxAudio` and `VideoView` implement them; the library's `useAudioPlayer` and `useVideoPlayer` compose them.
 * `MediaSource`, `MediaPlayerOptions`, `open(source, options?)` and `player.subscribe` —
 * `AudioSource`, `AudioPlayerOptions`, the old option names and the three-argument `open` stay deprecated until 0.8.0.
 * Audio mode (contract feature `AstryxAudio.audio-mode`): `AstryxAudio.setAudioMode`, `getOutput`, `subscribeSession` and
 * the `resumesAfterInterruption` option.
 * Round 3 (H4, AstryxAudio version 3): volume, mute and loop — `MediaPlayerOptions.volume`/`isMuted`/`isLooping`,
 * `player.setVolume`/`setMuted`/`setLooping` (each an `AstryxResult`: `unsupported` on a binary built before them) and
 * `MediaState.volume`/`isMuted`/`isLooping`, delivered through `subscribe` like the rest; the video view's props of the
 * same names are the player's, applied through it.
 */
import type * as React from 'react';
import type {StyleProp, ViewStyle} from 'react-native';
import type {AbsentViewProps} from '../absentView';
import type {AstryxCapability} from '../capability';
import type {AstryxResult} from '../result';

/** The video view's registered native name (the media package's Fabric component). */
export const NATIVE_VIDEO_VIEW_NAME = 'AstryxVideoView';

/** What to play. `uri`: `https://`, `file://` or a bundled asset's URI. The rest feeds the system's Now Playing card. */
export interface MediaSource {
  readonly uri: string;
  readonly title?: string;
  readonly artist?: string;
  readonly album?: string;
  /** An image URI for the Now Playing card's artwork. */
  readonly artworkUri?: string;
  /**
   * What the URI is: `auto` (default; by its extension or the server's type), `progressive` (one file) or `hls` (an HTTP
   * Live Streaming playlist whose URI does not end in .m3u8). HLS plays on iOS and Android; adaptive bitrate is the
   * platform's (`maxBitrate` caps it). Contract feature `AstryxAudio.stream-type`; an older binary plays `auto`.
   */
  readonly contentType?: 'auto' | 'progressive' | 'hls';
  /**
   * Protected content (contract feature `AstryxAudio.drm`): `fairplay` plays on iOS (needs `certificateUri`; the license
   * server answers the CKC bytes for the POSTed SPC), `widevine` and `clearkey` on Android. A type the platform lacks
   * fails the open with `bad-source`. `headers` go with every license request and are never logged. FairPlay needs a
   * device (the iOS Simulator has none).
   */
  readonly drm?: {
    readonly type: 'fairplay' | 'widevine' | 'clearkey';
    readonly licenseUri: string;
    readonly certificateUri?: string;
    /** FairPlay's content id; default the key URI without its skd:// scheme. */
    readonly contentId?: string;
    readonly headers?: Readonly<Record<string, string>>;
  };
  /**
   * Keep the bytes in the app's media cache and play them from there next time (contract feature `AstryxAudio.cache`;
   * least recently used bytes go past the limit, default 1 GiB). iOS caches progressive http(s) files (not HLS);
   * Android progressive files and HLS segments. Ignored in a Preview project. Default false.
   */
  readonly cache?: boolean;
}

/** A caption or audio track of the playing item (`MediaState.textTracks` / `audioTracks`). */
export interface MediaTrack {
  /** What `selectTextTrack` / `selectAudioTrack` take; stable while the item plays. */
  readonly id: string;
  /** The track's name for a person (its own label, else its language's name). */
  readonly label: string;
  /** BCP 47 language tag, or ''. */
  readonly language: string;
  readonly isSelected: boolean;
}

/** @deprecated Use `MediaSource`. Removed in 0.8.0. */
export type AudioSource = MediaSource;

/**
 * A player's status. `unavailable` is never a player's own status: it is the library hook's fallback state
 * (`MEDIA_UNAVAILABLE`) where no media engine exists — Jest, the web, an app without the media capability, a host built
 * before media; `open()` itself fails with `no-module` / `not-linked` there. `loading`: the source is being opened or is
 * buffering; `ready`: it can play (paused at the start or after a seek); `ended`: it played to the end; `error`: see
 * `errorReason` and `message`.
 */
export type MediaStatus =
  | 'unavailable'
  | 'idle'
  | 'loading'
  | 'ready'
  | 'playing'
  | 'paused'
  | 'ended'
  | 'error';

/** Why playback paused or stopped without the app asking (the state's `reason`). */
export type MediaPauseReason =
  /** Another app or a call took the audio session. */
  | 'interruption'
  /** The output went away (headphones unplugged, Bluetooth disconnected). */
  | 'route'
  /** A lock-screen, Control Center, notification or headphone control. */
  | 'remote'
  /** The app went to the background and the player does not play in the background. */
  | 'background';

export interface MediaState {
  readonly status: MediaStatus;
  /** Seconds from the start. */
  readonly position: number;
  /** Seconds; 0 while unknown (a live stream stays 0). */
  readonly duration: number;
  /** Seconds loaded ahead of the start (for a buffer bar); 0 when unknown. */
  readonly buffered: number;
  /** The playback rate (1 is normal speed). */
  readonly rate: number;
  /**
   * The player's own volume, 0–1 (1 is full; the device's volume is on top of it). What `setVolume` or the `volume`
   * option set; 1 on a binary built before AstryxAudio version 3, which plays at full volume whatever was asked.
   */
  readonly volume: number;
  /** Silent whatever `volume` says (`setMuted`, the `isMuted` option); false before version 3. */
  readonly isMuted: boolean;
  /** The current item plays again from the start when it ends, so it never reports `ended` (`setLooping`, the `isLooping` option); false before version 3. */
  readonly isLooping: boolean;
  /** The current item of the player's queue (0 for a single source). Absent on a binary without the `queue` feature. */
  readonly index?: number;
  /** How many items the queue holds (1 for a single source). Absent without the `queue` feature. */
  readonly queueLength?: number;
  /** What happens after the last item, or to the current one (`one` is `isLooping`). Absent without the `queue` feature. */
  readonly repeatMode?: MediaRepeatMode;
  /**
   * The item's caption tracks, in the stream (HLS subtitle renditions, captions in the file); absent until known and on a
   * binary without the contract feature `AstryxAudio.tracks`. Until the app selects one, captions follow the system's
   * captions setting.
   */
  readonly textTracks?: readonly MediaTrack[];
  /** The item's audio tracks (languages, descriptions); absent as `textTracks`. */
  readonly audioTracks?: readonly MediaTrack[];
  /** Why it last paused on its own, if it did. */
  readonly reason?: MediaPauseReason;
  /**
   * For `error`: why — `busy` (the `playerId` is in use by another runtime), `bad-source` (not a URL, or a file a Preview
   * project may not play), or `error` (the engine's own failure; `message` says what).
   */
  readonly errorReason?: MediaErrorReason;
  /** For `error`: the platform's message. */
  readonly message?: string;
}

/** Why a player's status is `error` (`MediaState.errorReason`). */
export type MediaErrorReason = 'busy' | 'bad-source' | 'error';

/** How a player opens. Every option has a default: `open(source)` plays in the background with a Now Playing card. */
export interface MediaPlayerOptions {
  /** Keep playing when the app goes to the background or the screen locks (needs the host's background audio mode). Default true. */
  readonly allowsBackground?: boolean;
  /** Show the source on the system's Now Playing card and take its remote commands (play, pause, ±15 s, scrubbing). Default true. */
  readonly showsNowPlaying?: boolean;
  /** The starting rate. Default 1. */
  readonly rate?: number;
  /** Seconds the remote skip commands move. Default 15. */
  readonly skipIntervalSeconds?: number;
  /** A video player: the engine's VideoView renders it (stage 2). */
  readonly hasVideo?: boolean;
  /** The starting volume, 0–1 (held inside). Default 1. Ignored by a binary built before AstryxAudio version 3. */
  readonly volume?: number;
  /** Start muted. Default false. Ignored before version 3. */
  readonly isMuted?: boolean;
  /** Play the item again from the start when it ends (sound and video alike). Default false. Ignored before version 3. */
  readonly isLooping?: boolean;
  /**
   * Resume on its own when an interruption that paused it (a call, another app) ends and the system says it may.
   * Default true. False keeps it paused with `reason: 'interruption'` until the app plays it. A binary without the
   * `audio-mode` feature always resumes.
   */
  readonly resumesAfterInterruption?: boolean;
  /**
   * After the last item of a queue: `off` (default) stops there, `all` goes back to the first; `one` plays the current
   * item again (as `isLooping`). Ignored by a binary without the `queue` feature.
   */
  readonly repeatMode?: MediaRepeatMode;
  /**
   * The lock-screen buttons beside play and pause: `seek` (± `skipIntervalSeconds`), `track` (previous / next item) or
   * `auto` (default: `track` when the queue has more than one item).
   * @platform ios (Android's media notification shows previous / next whenever the queue has another item)
   */
  readonly remoteControls?: 'seek' | 'track' | 'auto';
  /**
   * The highest bitrate, bits per second, an adaptive stream may pick (iOS preferredPeakBitRate; Android the track
   * selector's maximum video bitrate). Default: no cap. Contract feature `AstryxAudio.max-bitrate`.
   */
  readonly maxBitrate?: number;
  /** Seconds to buffer ahead of the playhead (iOS preferredForwardBufferDuration; Android the load control's maximum). Default: the platform's. Contract feature `AstryxAudio.forward-buffer`. */
  readonly forwardBuffer?: number;
  /** @deprecated Use `allowsBackground`. Removed in 0.8.0. */
  readonly background?: boolean;
  /** @deprecated Use `showsNowPlaying`. Removed in 0.8.0. */
  readonly nowPlaying?: boolean;
  /** @deprecated Use `skipIntervalSeconds`. Removed in 0.8.0. */
  readonly skipInterval?: number;
  /** @deprecated Use `hasVideo`. Removed in 0.8.0. */
  readonly video?: boolean;
}

/** @deprecated Use `MediaPlayerOptions`. Removed in 0.8.0. */
export type AudioPlayerOptions = MediaPlayerOptions;

/** A queue's repeat mode: `off`, `one` (the current item again and again) or `all` (back to the first after the last). */
export type MediaRepeatMode = 'off' | 'one' | 'all';

/** An ordered list of sources one player plays through (`AstryxAudio.open(queue)`, `player.setQueue`). */
export interface MediaQueue {
  /** At least one; each its own source and Now Playing words. */
  readonly items: readonly MediaSource[];
  /** The item to start at. Default 0. */
  readonly startIndex?: number;
  /** Seconds into the start item (`setQueue` only). Default 0. */
  readonly startPosition?: number;
}

/** New Now Playing words for the current item (`player.setNowPlaying`). */
export type MediaNowPlaying = Omit<MediaSource, 'uri'>;

/** Picture in picture's state for one video view. */
export interface PictureInPictureState {
  /** The device and host offer it at all (unknown until the view reports; an iPhone simulator does not). */
  readonly isSupported?: boolean;
  /** It shows this view's player. */
  readonly isActive: boolean;
  /** It can start now. */
  readonly isPossible: boolean;
  /** @deprecated Use `isSupported`. Removed in 0.8.0. */
  readonly supported?: boolean;
  /** @deprecated Use `isActive`. Removed in 0.8.0. */
  readonly active: boolean;
  /** @deprecated Use `isPossible`. Removed in 0.8.0. */
  readonly possible: boolean;
}

/** What a `NativeVideoView`'s ref offers. */
export interface NativeVideoViewHandle {
  /** Enters picture in picture (a no-op under `controls: 'system'` on iOS, where the system player's button does it). */
  startPictureInPicture(): void;
  /** Leaves picture in picture. Android has no programmatic stop; `AstryxPlatformInfo.supports('media.stopPictureInPicture')` says whether this binary has one. */
  stopPictureInPicture(): void;
}

/**
 * The video host view (stage 2): renders the engine's player `playerId` (opened with `video`); it plays nothing itself,
 * so a second view (fullscreen) shows the same player without restarting it.
 */
export interface NativeVideoViewProps extends AbsentViewProps {
  readonly playerId: string;
  readonly resizeMode?: 'contain' | 'cover';
  /**
   * `none`: the bare picture; `system`: the platform's own playback controls over it. On iOS, `system` hands picture in
   * picture to the system player's own button: `startPictureInPicture()` is a no-op there.
   */
  readonly controls?: 'none' | 'system';
  readonly allowsPictureInPicture?: boolean;
  /**
   * Start picture in picture on its own when the app leaves while it plays.
   * @platform ios (14.2+). Android ignores it; `AstryxPlatformInfo.supports('media.autoPictureInPicture')` says whether
   * this binary honours it.
   */
  readonly startsPictureInPictureAutomatically?: boolean;
  /** The system controls offer no seeking or skipping. Contract feature `AstryxVideoView.linear-playback`. */
  readonly requiresLinearPlayback?: boolean;
  /**
   * This view is the app's fullscreen presentation of the player (the system controls' fullscreen button shows "exit").
   * @platform android. Contract feature `AstryxVideoView.fullscreen-request`; iOS's system controls present their own fullscreen.
   */
  readonly isFullscreen?: boolean;
  readonly onPictureInPictureChange?: (state: PictureInPictureState) => void;
  /**
   * The system controls' fullscreen button: `isFullscreen` is the state asked for; the app presents or leaves its
   * fullscreen. @platform android (contract feature `AstryxVideoView.fullscreen-request`).
   */
  readonly onFullscreenRequest?: (request: {isFullscreen: boolean}) => void;
  /** The picture's natural size once known. */
  readonly onVideoSize?: (size: {width: number; height: number}) => void;
  /**
   * The player's volume, 0–1: the view has no sound of its own, so a set prop is applied to the player it renders
   * (`player.setVolume`) when it changes or the view takes another player, and the player's state shows it. Unset
   * (the default) leaves the player as it is, so a `player.setVolume` call is not undone by a re-render.
   */
  readonly volume?: number;
  /** The player's mute, applied like `volume` (`player.setMuted`); a muted clip that plays on its own. */
  readonly isMuted?: boolean;
  /** The player's loop, applied like `volume` (`player.setLooping`). */
  readonly isLooping?: boolean;
  /** The view's handle (React 19: `ref` is a prop). */
  readonly ref?: React.Ref<NativeVideoViewHandle>;
  /** @deprecated Use `ref`. Removed in 0.8.0. */
  readonly handleRef?: React.Ref<NativeVideoViewHandle>;
  readonly style?: StyleProp<ViewStyle>;
  readonly testID?: string;
}

/** The state before a source is open, or without an engine. */
export const MEDIA_IDLE: MediaState = {
  status: 'idle',
  position: 0,
  duration: 0,
  buffered: 0,
  rate: 1,
  volume: 1,
  isMuted: false,
  isLooping: false,
};

export const MEDIA_UNAVAILABLE: MediaState = {
  status: 'unavailable',
  position: 0,
  duration: 0,
  buffered: 0,
  rate: 1,
  volume: 1,
  isMuted: false,
  isLooping: false,
};

/**
 * A player `AstryxAudio.open` returned: its commands, its last delivered `state` (`loading` from the start; `MEDIA_IDLE`'s
 * shape with the opening rate) and `subscribe(listener)` for every change (a subscription per stream; the listener is
 * never called with the current state — read `state`). The three-argument `open`'s `onState` is one more subscriber.
 *
 * Two kinds of method, by one rule: a command every binary with the module has (`play`, `pause`, `seekTo`, `setRate`,
 * `release`) is fire-and-forget and answers nothing — its effect arrives in `state`; a method a binary may predate
 * (`setVolume`, `setMuted`, `setLooping`: version 3) answers an `AstryxResult` at once, so the caller can tell
 * `unsupported` from a value on its way.
 */
export interface MediaPlayer {
  readonly id: string;
  /** The last state delivered (every `subscribe` listener saw it). */
  readonly state: MediaState;
  /** Calls `listener` with each state change until the returned function is called; a released player delivers nothing. */
  subscribe(listener: (state: MediaState) => void): () => void;
  play(): void;
  pause(): void;
  seekTo(seconds: number): void;
  setRate(rate: number): void;
  /**
   * The player's volume, 0–1 (held inside; the device's volume is on top of it). The new value arrives in `state`
   * through `subscribe`, like a rate change. `{ok: false, reason: 'unsupported'}` on a binary built before AstryxAudio
   * version 3 (`AstryxAudio.version()`), `error` for a value that is not a number or on a released player.
   */
  setVolume(options: {readonly volume: number}): AstryxResult;
  /** Muted plays silently whatever `volume` says, and keeps `volume` for when it is unmuted. Results as `setVolume`. */
  setMuted(options: {readonly isMuted: boolean}): AstryxResult;
  /** Looping plays the item again from the start when it ends (sound and video alike): it never reports `ended`. Results as `setVolume`. */
  setLooping(options: {readonly isLooping: boolean}): AstryxResult;
  /**
   * Replaces the player's queue and moves to `startIndex` (playing on if it played). Resolves `ok`, `invalid-option` (no
   * items, an index outside them), `bad-source` (an item it may not play) or `unsupported` (a binary without the `queue`
   * feature).
   */
  setQueue(
    queue: MediaQueue,
  ): Promise<
    AstryxResult<Record<never, never>, 'invalid-option' | 'bad-source'>
  >;
  /** Moves to item `index` (from its start). Results as `setVolume`; an index outside the queue is `error`. */
  skipTo(index: number): AstryxResult;
  /** The next item (after the last: the first with `repeatMode: 'all'`, else nothing). Results as `setVolume`. */
  next(): AstryxResult;
  /** Back to the current item's start when more than 3 s in, else the previous item. Results as `setVolume`. */
  previous(): AstryxResult;
  /** Sets the repeat mode (`one` is the same as `setLooping({isLooping: true})`). Results as `setVolume`. */
  setRepeatMode(options: {readonly repeatMode: MediaRepeatMode}): AstryxResult;
  /** New Now Playing words (and artwork) for the current item, without reopening it. Results as `setVolume`. */
  setNowPlaying(words: MediaNowPlaying): AstryxResult;
  /**
   * Shows caption track `id` (from `state.textTracks`), or none with null. `unsupported` on a binary without the
   * contract feature `AstryxAudio.tracks`; `error` for an id the item does not have or on a released player.
   */
  selectTextTrack(id: string | null): AstryxResult;
  /** Plays audio track `id` (from `state.audioTracks`). Results as `selectTextTrack`. */
  selectAudioTrack(id: string): AstryxResult;
  /** Changes the adaptive bitrate cap (bits per second; 0 removes it). `unsupported` without `AstryxAudio.max-bitrate`. */
  setMaxBitrate(bitsPerSecond: number): AstryxResult;
  /** Stops and frees the native player; later calls do nothing. */
  release(): void;
}

/** @deprecated Use `MediaPlayer`. Removed in 0.8.0. */
export type AudioPlayerHandle = MediaPlayer;

export type OpenAudioResult = AstryxResult<{readonly player: MediaPlayer}>;

/**
 * `AstryxAudio.supports(feature)`: `background` — playback continues in the background with Now Playing controls;
 * `levels` — `levels()` runs here (AstryxAudio version 4 or later; `levels({bytes})` needs version 5: `version()`).
 */
export type AudioFeature = 'background' | 'levels';

/** The part of an AbortSignal `levels` uses (React Native's AbortController provides one). */
export interface AudioLevelsAbortSignal {
  readonly aborted: boolean;
  addEventListener(type: 'abort', listener: () => void): void;
  removeEventListener(type: 'abort', listener: () => void): void;
}

/** One `onProgress` call: the levels read since the last call, in order. */
export interface AudioLevelsProgress {
  /** The new levels (each 0–1), continuing the previous chunk. */
  readonly chunk: Float32Array | number[];
  /** Levels delivered so far, this chunk included. */
  readonly count: number;
  /** How much of the source has been read, 0–1; null when its duration is unknown. */
  readonly fraction: number | null;
}

/**
 * An in-memory source for `levels` (AstryxAudio version 5): the recording's bytes, for files that must
 * never touch disk. The bytes go to the native side in slices and stay in memory there, freed when the read ends.
 */
export interface AudioLevelsBytesSource {
  /** The whole encoded file (m4a/AAC, MP3, WAV, CAF, AIFF, FLAC… whatever the platform decodes). Not copied by `levels`. */
  readonly bytes: ArrayBuffer | Uint8Array;
  /** Its MIME type (`audio/mp4`, `audio/mpeg`, …); left out, the container is sniffed from the bytes. */
  readonly contentType?: string;
}

/** `levels`' options. */
export interface AudioLevelsOptions {
  /** Frames (one sample per channel) per level: a whole number ≥ 1. Default 1024. */
  readonly perSamples?: number;
  /** Called with each chunk of levels as the native side reads them; the result still carries every level. */
  readonly onProgress?: (progress: AudioLevelsProgress) => void;
  /** Aborting it stops the read: `{ok: false, reason: 'cancelled'}`. */
  readonly signal?: AudioLevelsAbortSignal;
}

/**
 * `levels`' reasons besides the common ones: `bad-source` (not a local file, content URI or bundled asset — remote
 * `http(s)` URLs are refused — a file that cannot be opened, or empty `bytes`), `no-audio` (no audio track), `decode`
 * (the audio could not be decoded), `invalid-option` (`perSamples` not a whole number ≥ 1).
 */
export type AudioLevelsReason =
  'bad-source' | 'no-audio' | 'decode' | 'invalid-option';

/** `levels`' answer: one peak (0–1, each frame read at its loudest channel) per `perSamples` frames, the last one over the frames left. */
export type AudioLevelsResult = AstryxResult<
  {
    readonly levels: Float32Array | number[];
    readonly perSamples: number;
    readonly sampleRate: number;
  },
  AudioLevelsReason
>;

/**
 * How this app's sound meets other apps' (`AstryxAudio.setAudioMode`): `doNotMix` stops their audio, `duckOthers` lets
 * it play on quieter under this one, `mixWithOthers` plays alongside it at its own volume.
 */
export type AudioInterruptionMode = 'doNotMix' | 'duckOthers' | 'mixWithOthers';

/** The app's audio policy. Every field has a default; `setAudioMode({})` puts the defaults back. */
export interface AudioMode {
  /** Default `doNotMix`. */
  readonly interruptionMode?: AudioInterruptionMode;
  /**
   * Play while the iPhone's Ring/Silent switch is on silent, as a media app does. Default true. False plays like a
   * game's sound effects, silenced by the switch (with `duckOthers` it then mixes: the system cannot duck there).
   * @platform ios (Android has no such switch)
   */
  readonly playsInSilentMode?: boolean;
  /**
   * Keep the session able to record while sound plays (the microphone capability's recorder sets this for itself while
   * it records). Default false.
   * @platform ios (Android needs nothing set)
   */
  readonly allowsRecording?: boolean;
  /**
   * Play through the earpiece, like a call, instead of the speaker; a headset still wins. Default false. Android routes
   * voice-communication audio by the device's policy (the earpiece on a phone with nothing plugged in).
   */
  readonly routesThroughEarpiece?: boolean;
}

/** What kind of output sound plays through. */
export type AudioOutputKind =
  | 'speaker'
  | 'earpiece'
  | 'headphones'
  | 'bluetooth'
  | 'airplay'
  | 'usb'
  | 'hdmi'
  | 'car'
  | 'other';

/** Where sound plays now. */
export interface AudioOutput {
  readonly kind: AudioOutputKind;
  /** The device's name as the system gives it (`AirPods Pro`), or ''. */
  readonly name: string;
}

/**
 * A change to the app's audio session (`AstryxAudio.subscribeSession`), whether or not a player is open:
 * - `interruption`: a call, an alarm or another app took the audio (`began`), or gave it back (`ended`; `shouldResume`:
 *   the system says playback may resume — players opened with `resumesAfterInterruption` do so on their own).
 * - `route`: an output came (`device-available`: headphones in, a Bluetooth device connected) or went
 *   (`device-unavailable`: playing players pause with `reason: 'route'`), or the system moved the sound (`other`).
 * - `media-services-reset` (iOS): the system's media server restarted; every player was rebuilt, paused where it was.
 */
export type AudioSessionEvent =
  | {
      readonly type: 'interruption';
      readonly phase: 'began' | 'ended';
      readonly shouldResume: boolean;
    }
  | {
      readonly type: 'route';
      readonly reason: 'device-available' | 'device-unavailable' | 'other';
      readonly output: AudioOutput;
    }
  | {readonly type: 'media-services-reset'};

export interface AstryxAudioApi extends AstryxCapability<AudioFeature> {
  /** Whether this binary and host do `feature` (`background`: the host declares the audio mode / service). */
  supports(feature: AudioFeature): boolean;
  /** @deprecated Use `supports('background')`. Removed in 0.8.0. */
  supportsBackground(): boolean;
  /**
   * Opens `source` and starts loading. Synchronous: the player is usable at once (`player.state` is `loading`), its
   * changes arrive through `player.subscribe` (loading, ready, playing, position, ended, error); a load error arrives
   * as `status: 'error'`. Every option has a default.
   */
  open(
    source: MediaSource | MediaQueue,
    options?: MediaPlayerOptions,
  ): OpenAudioResult;
  /** @deprecated Pass the listener to `player.subscribe` instead of a third argument. Removed in 0.8.0. */
  open(
    source: MediaSource,
    options: MediaPlayerOptions,
    onState: (state: MediaState) => void,
  ): OpenAudioResult;
  /**
   * The peak levels of a local source (a waveform): decoded off the main thread to linear PCM, each frame read at its loudest channel, one peak
   * (0–1) per `perSamples` frames (default 1024). `source`: a `MediaSource` or its URI — `file://`, Android
   * `content://`, `android.resource://` and `asset:///`, or a bundled asset; only those (a remote URL, a photo-library
   * `ph://` / `assets-library://` URI or a `data:` URI answers `bad-source`). No size limit: the source is stream-decoded and only the levels
   * are kept. Resolves an `AstryxResult` (never rejects): `unsupported` on a binary built before AstryxAudio version 4.
   * Levels arrive as a `Float32Array` where the runtime has one, else a `number[]`.
   *
   * `source` may also be `{bytes, contentType?}` (AstryxAudio version 5): the file's bytes, decoded from memory and never
   * written to disk (a restricted file); same options, result and reasons; `unsupported` on a binary built before
   * version 5 (`version()` below 5). Any size: the bytes cross in slices and decode as a stream.
   */
  levels(
    source: MediaSource | string | AudioLevelsBytesSource,
    options?: AudioLevelsOptions,
  ): Promise<AudioLevelsResult>;
  /**
   * Sets the app's audio policy for every player (one per app: the last call wins; a recording takes the session while
   * it records and puts this back). Resolves `ok`, `invalid-option` (an unknown `interruptionMode`), `not-allowed` (a
   * Preview project: the policy is the app's), `unsupported` (a binary without the `audio-mode` feature), or `error` (the
   * system refused it; `message` says why).
   */
  setAudioMode(
    mode: AudioMode,
  ): Promise<AstryxResult<Record<never, never>, 'invalid-option'>>;
  /** Where sound plays now. `unsupported` on a binary without the `audio-mode` feature. */
  getOutput(): Promise<AstryxResult<{readonly output: AudioOutput}>>;
  /** Calls `listener` with each audio-session change until the returned function is called (nothing on a binary without the feature). */
  subscribeSession(listener: (event: AudioSessionEvent) => void): () => void;
  /**
   * Fills the app's media cache with `source` (an http(s) URL) without a player, so a later `cache: true` open plays from
   * disk (contract feature `AstryxAudio.cache`). Resolves once it is cached: `bad-source` (not http(s)), `not-allowed`
   * (a Preview project: the cache is the app's), `error` (the download failed), `unsupported` without the feature.
   */
  preload(
    source: MediaSource | string,
  ): Promise<AstryxResult<Record<never, never>, 'bad-source'>>;
  /** The media cache's size on disk, in bytes. `unsupported` without the feature. */
  cacheSize(): Promise<AstryxResult<{readonly bytes: number}>>;
  /** Empties the media cache (a player reading a cached file keeps it until it lets go). */
  clearCache(): Promise<AstryxResult>;
  /** The most the media cache keeps before the least recently used bytes go; 0 restores the default (1 GiB). */
  setCacheLimit(bytes: number): AstryxResult;
}
