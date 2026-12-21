// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for the audio TurboModule (the media work): ios/media/AstryxAudio.mm (AVPlayer, AVAudioSession, the
 * Now Playing card and remote commands) and android/…/media/AstryxAudioModule.kt (Media3 ExoPlayer with a
 * MediaSessionService for background playback and the media notification). The JavaScript side is the audio engine in
 * src/media/audio.ts, reached through the library's media seam (`useAudioPlayer`, wired to the library's media controls).
 *
 * One module plays any number of players, each named by a `playerId` the JavaScript side picks; every call names one.
 * State reaches JavaScript through `onState` (each change, and about four times a second while playing).
 *
 * Version history: 1 — initial. Later behaviour: named features (platform/contracts/features.json).
 * Owner: @astryxdesign/react-native. Platforms: iOS, Android. Since: 2026-11-07. Stability:
 * lab.
 */
import {TurboModuleRegistry} from 'react-native';
import type {CodegenTypes, TurboModule} from 'react-native';

export type AudioOpenRequest = {
  playerId: string;
  uri: string;
  /** Now Playing words; empty strings are left out. */
  title: string;
  artist: string;
  album: string;
  /** An image URI for the Now Playing artwork, or ''. */
  artworkUri: string;
  /** Keep playing in the background (the host's background audio mode). */
  background: boolean;
  /** Show this player on the Now Playing card / media notification and take its remote commands. */
  nowPlaying: boolean;
  rate: number;
  /** Seconds the remote skip commands move. */
  skipInterval: number;
  /**
   * A video player (stage 2): AstryxVideoView renders it by `playerId`; while picture in picture shows it, leaving the
   * app does not pause it. An optional request key (a stage-1 host ignores it and plays the sound alone).
   */
  video?: boolean;
  /** The starting volume, 0–1 (version 3; a version-2 host plays at 1). */
  volume?: number;
  /** Start muted (version 3). */
  isMuted?: boolean;
  /** Play the item again from the start when it ends (version 3). */
  isLooping?: boolean;
  /**
   * Feature `audio-mode`: resume on its own when an interruption that paused it ends and the system says playback may
   * resume (default true, what a host without the feature does). A host without the feature ignores the key.
   */
  resumesAfterInterruption?: boolean;
  /**
   * Feature `queue`: the items the player holds in order (each its own source and Now Playing words); `uri` and the
   * words above are then `queue[startIndex]`'s. Absent or empty: the single source above (a queue of one).
   */
  queue?: ReadonlyArray<AudioQueueItem>;
  /** Feature `queue`: the item to start at (default 0). */
  startIndex?: number;
  /** Feature `queue`: `off` (default; the queue stops after its last item), `one` (the current item again: as `isLooping`) or `all` (back to the first). */
  repeatMode?: string;
  /**
   * Feature `queue`: the lock-screen / notification buttons beside play and pause: `seek` (± skipInterval), `track`
   * (previous / next item) or `auto` (default: `track` when the queue has more than one item, else `seek`).
   * @platform ios (Android's media notification shows previous / next whenever the queue has another item)
   */
  remoteControls?: string;
  /**
   * Feature `stream-type`: `auto` (by the URI's extension or the server's type), `progressive` (one file) or `hls` (an
   * HTTP Live Streaming playlist whose URI does not say so). An older host plays `auto`.
   */
  contentType?: string;
  /** Feature `max-bitrate`: the highest bitrate, bits per second, adaptive video may pick; 0 or absent: no cap. */
  maxBitrate?: number;
  /**
   * Feature `drm`: `fairplay` (iOS), `widevine` or `clearkey` (Android); absent or '': no DRM. A type the platform
   * lacks fails the open with `bad-source`.
   */
  drmType?: string;
  /** Feature `drm`: where the license request goes (FairPlay: the SPC is POSTed there and the CKC bytes come back). */
  drmLicenseUri?: string;
  /** Feature `drm`: FairPlay's app certificate (fetched once per player). */
  drmCertificateUri?: string;
  /** Feature `drm`: FairPlay's content id; default the key URI without its skd:// scheme. */
  drmContentId?: string;
  /** Feature `drm`: headers sent with every license request (never logged). */
  drmHeaders?: ReadonlyArray<AudioHeader>;
  /**
   * Feature `cache`: keep the source's bytes in the app's media cache and play them from there next time (iOS:
   * progressive http(s) files; Android: progressive and HLS). Ignored in a namespaced runtime.
   */
  cache?: boolean;
  /** Feature `forward-buffer`: seconds to buffer ahead of the playhead; absent: the platform's choice. */
  forwardBuffer?: number;
};

/** Feature `drm`: one license request header. */
export type AudioHeader = {name: string; value: string};

/** Feature `cache`: a source to fill the cache with, without a player. */
export type AudioPreloadRequest = {uri: string};

/** Feature `cache`: `preload` / `clearCache`'s answer (R11). */
export type AudioCacheResult = {
  /** `ok` or `error`. */
  status: string;
  /** For `error`: `bad-source` (preload of a URL that is not http(s)), `not-allowed` (a namespaced runtime: the cache is the app's) or `error` (the download failed); '' otherwise. */
  reason: string;
  message: string;
};

/** Feature `cache`: `cacheInfo`'s answer, the cache's size on disk (R5, R11). */
export type AudioCacheInfo = {
  /** `ok` or `error`. */
  status: string;
  reason: string;
  message: string;
  bytes: number;
};

/** Feature `cache`: the most the cache keeps before the least recently used bytes go (default 1 GiB). */
export type AudioCacheLimitRequest = {bytes: number};

/** Feature `queue`: one item of a player's queue. */
export type AudioQueueItem = {
  uri: string;
  /** Now Playing words; empty strings are left out. */
  title: string;
  artist: string;
  album: string;
  /** An image URI for the Now Playing artwork, or ''. */
  artworkUri: string;
};

/** Feature `queue`: replaces a player's queue (playing on from `startPosition` of `startIndex` if it was playing). */
export type AudioQueueRequest = {
  playerId: string;
  items: ReadonlyArray<AudioQueueItem>;
  startIndex: number;
  /** Seconds into the start item. */
  startPosition: number;
};

/** Feature `queue`: `setQueue`'s answer (R11). */
export type AudioQueueResult = {
  /** `ok` or `error`. */
  status: string;
  /** For `error`: `not-found` (no such player), `invalid-option` (no items, an index outside them) or `bad-source` (an item that is not a URL, or a file a namespaced runtime may not play); '' otherwise. */
  reason: string;
  message: string;
};

/** Feature `queue`: moves to item `index` (from its start). */
export type AudioSkipRequest = {playerId: string; index: number};

/** Feature `queue`: the queue's repeat mode (`off`, `one`, `all`). */
export type AudioRepeatRequest = {playerId: string; repeatMode: string};

/** Feature `queue`: new Now Playing words for the current item (the queue's copy of it changes too). */
export type AudioNowPlayingRequest = {
  playerId: string;
  title: string;
  artist: string;
  album: string;
  artworkUri: string;
};

/**
 * Feature `audio-mode`: the process's audio policy (iOS AVAudioSession category and options; Android audio focus and
 * attributes). One per process, last call wins; a recording takes the session while it records and puts this back.
 */
export type AudioModeRequest = {
  /** `doNotMix` (other apps' audio stops), `duckOthers` (it plays quieter under this one) or `mixWithOthers`. */
  interruptionMode: string;
  /**
   * Play with the Ring/Silent switch on silent (the playback category).
   * @platform ios (Android has no such switch)
   */
  playsInSilentMode: boolean;
  /**
   * The play-and-record category, so the microphone may run beside playback.
   * @platform ios (Android needs nothing set)
   */
  allowsRecording: boolean;
  /** Play through the earpiece instead of the speaker (iOS play-and-record without default-to-speaker; Android voice-communication attributes). */
  routesThroughEarpiece: boolean;
};

/** Feature `audio-mode`: `setAudioMode`'s answer (R11). */
export type AudioModeResult = {
  /** `ok` or `error`. */
  status: string;
  /** For `error`: `invalid-option` (an unknown interruption mode), `not-allowed` (a namespaced runtime: the policy is the app's) or `error` (the system refused it); '' otherwise. */
  reason: string;
  message: string;
};

/** Feature `audio-mode`: `getOutput`'s answer, where sound goes now. */
export type AudioOutputResult = {
  /** `ok` or `error`. */
  status: string;
  reason: string;
  message: string;
  /** `speaker`, `earpiece`, `headphones`, `bluetooth`, `airplay`, `usb`, `hdmi`, `car` or `other`. */
  kind: string;
  /** The device's name as the system gives it, or ''. */
  name: string;
};

/** Feature `audio-mode`: a change to the process's audio session, for every runtime with an audio module. */
export type AudioSessionEvent = {
  /** `interruption`, `route` or `media-services-reset` (the iOS media server restarted: every player was rebuilt, paused where it was; Android never sends it). */
  type: string;
  /** For `interruption`: `began` or `ended`; '' otherwise. */
  phase: string;
  /** For an ended interruption: the system says playback may resume. */
  shouldResume: boolean;
  /** For `route`: `device-available`, `device-unavailable` or `other`; '' otherwise. */
  reason: string;
  /** For `route`: the output now (`AudioOutput.kind`); '' otherwise. */
  outputKind: string;
  outputName: string;
};

export type AudioPlayerRequest = {playerId: string};

export type AudioSeekRequest = {playerId: string; position: number};

export type AudioRateRequest = {playerId: string; rate: number};

/** Version 3: the player's volume, 0–1 (the native side holds it inside), independent of mute. */
export type AudioVolumeRequest = {playerId: string; volume: number};

/** Version 3: muted plays silently whatever the volume is; the volume is kept for unmuting. */
export type AudioMutedRequest = {playerId: string; isMuted: boolean};

/** Version 3: looping plays the current item again from the start when it ends (it never reaches `ended`). */
export type AudioLoopingRequest = {playerId: string; isLooping: boolean};

/** Feature `tracks`: `kind` is `text` (captions) or `audio`; `trackId` a track's id from `onTracks`, '' turning captions off. */
export type AudioTrackRequest = {
  playerId: string;
  kind: string;
  trackId: string;
};

/** Feature `max-bitrate`: the cap in bits per second; 0 removes it. */
export type AudioBitrateRequest = {playerId: string; bitrate: number};

/** Feature `tracks`: one caption or audio track. */
export type AudioTrack = {
  /** Stable while the item plays; what `selectTrack` names. */
  trackId: string;
  /** The track's name for a person (its own label, else its language's name in the current locale). */
  label: string;
  /** BCP 47 language tag, or ''. */
  language: string;
  selected: boolean;
};

/** Feature `tracks`: a player's caption and audio tracks, sent once they are known and after every selection change. */
export type AudioTracksEvent = {
  playerId: string;
  text: AudioTrack[];
  audio: AudioTrack[];
};

export type AudioResult = {
  ok: boolean;
  /** For a failure: `busy`, `bad-source` or `error`. */
  reason: string;
  message: string;
};

/** Version 4: peak levels of a local source (`levels`). */
export type AudioLevelsRequest = {
  /** The caller's id for this read (unique in the runtime): `cancelLevels` and `onLevels` name it. */
  requestId: string;
  /** `file://`, Android `content://`, or a bundled asset's URI / resource name; never `http(s)`. */
  uri: string;
  /** Frames per level (≥ 1, whole). */
  perSamples: number;
  /** Stream the levels in `onLevels` chunks as they are read (the result then carries only the levels not yet sent). */
  progress: boolean;
  /**
   * Version 5: read the bytes `appendLevelsBytes` staged under this `requestId` instead of `uri` (which is then ''). A
   * version-4 host ignores the key and answers `bad-source` for the empty `uri`.
   */
  bytes?: boolean;
  /** Version 5: the staged bytes' MIME type (`audio/mp4`, `audio/mpeg`, …), or '' to sniff it from the bytes. */
  contentType?: string;
};

/** Version 5: `appendLevelsBytes`' answer (R11). */
export type AudioLevelsBytesResult = {
  /** `ok` once the slice is held, else `error`. */
  status: string;
  /** For `error`: `bad-source` (not base64, no requestId, or that requestId is already reading); '' otherwise. */
  reason: string;
  message: string;
};

/** Version 5: one slice of a bytes source, appended in order to what `requestId` has staged (memory only). */
export type AudioLevelsBytesRequest = {
  requestId: string;
  /** The slice's bytes, standard base64. */
  base64: string;
};

/** Version 4: `levels`' answer. */
export type AudioLevelsResult = {
  /** `ok`, `cancelled` or `error` (R11). */
  status: string;
  /** For `error`: `bad-source`, `no-audio`, `decode`, `invalid-option`, `not-allowed` or `error`; '' otherwise. */
  reason: string;
  message: string;
  /** The levels not already sent in `onLevels` chunks (all of them without `progress`), each 0–1. */
  levels: number[];
  /** The source's sample rate in Hz (0 when unknown). */
  sampleRate: number;
  /**
   * Every level the read produced, `onLevels` chunks included: JavaScript checks it holds them all (a chunk event may
   * reach it after the promise) before it answers.
   */
  count: number;
};

/** Version 4: stop the read `requestId` names (its promise resolves `cancelled`). */
export type AudioLevelsCancelRequest = {requestId: string};

/** Version 4: a chunk of levels, in order, for a read that asked for `progress`. */
export type AudioLevelsEvent = {
  requestId: string;
  levels: number[];
  /** How much of the source has been read, 0–1; -1 when the duration is unknown. */
  fraction: number;
};

export type AudioStateEvent = {
  playerId: string;
  /** `idle`, `loading`, `ready`, `playing`, `paused`, `ended` or `error`. */
  status: string;
  /** Seconds. */
  position: number;
  /** Seconds; 0 while unknown. */
  duration: number;
  /** Seconds loaded from the start; 0 when unknown. */
  buffered: number;
  rate: number;
  /** Why it paused on its own (`interruption`, `route`, `remote`, `background`), or ''. */
  reason: string;
  /** For `error`: the platform's message, else ''. */
  message: string;
  /** Version 3: the player's volume, 0–1 (absent from a version-2 host's events). */
  volume?: number;
  /** Version 3: muted (absent from a version-2 host's events). */
  isMuted?: boolean;
  /** Version 3: looping (absent from a version-2 host's events). */
  isLooping?: boolean;
  /** Feature `queue`: the current item's index (absent from a host without the feature). */
  index?: number;
  /** Feature `queue`: how many items the queue holds. */
  queueLength?: number;
  /** Feature `queue`: `off`, `one` or `all`. */
  repeatMode?: string;
};

export interface Spec extends TurboModule {
  /**
   * Spec evolution rules (README): `version` is this module's behaviour revision (see the history above). JavaScript
   * reads it through moduleVersion() (src/modules.ts), which answers null for a binary built before it existed.
   */
  getConstants(): {version: number};
  /**
   * Whether the host declared what background playback needs: iOS `UIBackgroundModes` `audio`; Android the media
   * service component plus the app's `FOREGROUND_SERVICE` (API 28+) and `FOREGROUND_SERVICE_MEDIA_PLAYBACK` (API 34+)
   * permissions (the app's to declare). False on Android means a `nowPlaying` player plays inline only — no
   * media notification, remote controls or background continuation — instead of a media service whose `startForeground`
   * the framework refuses.
   */
  isBackgroundAvailable?(): boolean;
  /** Opens a source for player `playerId` (replacing any it had); resolves once the player exists, before it has loaded. */
  open?(request: AudioOpenRequest): Promise<AudioResult>;
  play?(request: AudioPlayerRequest): void;
  pause?(request: AudioPlayerRequest): void;
  seek?(request: AudioSeekRequest): void;
  setRate?(request: AudioRateRequest): void;
  /** Version 3: the player's volume, 0–1 (held inside); the next `onState` carries it. */
  setVolume?(request: AudioVolumeRequest): void;
  /** Version 3: mute or unmute (the volume is kept); the next `onState` carries it. */
  setMuted?(request: AudioMutedRequest): void;
  /** Version 3: loop the current item or stop looping it; the next `onState` carries it. */
  setLooping?(request: AudioLoopingRequest): void;
  /** Feature `tracks`: selects a caption or audio track (an unknown id is ignored); the next `onTracks` shows it. */
  selectTrack?(request: AudioTrackRequest): void;
  /** Feature `max-bitrate`: changes the player's adaptive bitrate cap. */
  setMaxBitrate?(request: AudioBitrateRequest): void;
  /** Feature `cache`: fills the app's media cache with `uri` (resolves once done; `not-allowed` in a namespaced runtime, `error` on a failed download). */
  preload?(request: AudioPreloadRequest): Promise<AudioCacheResult>;
  /** Feature `cache`: the cache's size on disk. */
  cacheInfo?(): Promise<AudioCacheInfo>;
  /** Feature `cache`: empties the cache (a player reading a file keeps it until it lets go). */
  clearCache?(): Promise<AudioCacheResult>;
  /** Feature `cache`: the most the cache keeps. */
  setCacheLimit?(request: AudioCacheLimitRequest): void;
  /** Stops and frees player `playerId` (and its Now Playing card when it held it). */
  close?(request: AudioPlayerRequest): void;
  /** Version 4: the peak levels of a local source, read off the main thread (see the history above). */
  levels?(request: AudioLevelsRequest): Promise<AudioLevelsResult>;
  /** Version 4: stops the read `requestId` names; nothing when none runs. Version 5: also frees the bytes it staged. */
  cancelLevels?(request: AudioLevelsCancelRequest): void;
  /**
   * Version 5: appends one base64 slice to the bytes staged under `requestId` (memory only, never a file); resolves
   * `{status: 'ok'}` once held, `{status: 'error', reason: 'bad-source'}` for base64 that does not decode or a
   * `requestId` already reading.
   */
  appendLevelsBytes?(
    request: AudioLevelsBytesRequest,
  ): Promise<AudioLevelsBytesResult>;
  /** Feature `audio-mode`: sets the process's audio policy; `{status: 'error', reason: 'invalid-option' | 'error'}` when refused. */
  setAudioMode?(request: AudioModeRequest): Promise<AudioModeResult>;
  /** Feature `audio-mode`: the current output. */
  getOutput?(): Promise<AudioOutputResult>;
  /** Feature `queue`: replaces the player's queue. */
  setQueue?(request: AudioQueueRequest): Promise<AudioQueueResult>;
  /** Feature `queue`: moves to an item (an index outside the queue does nothing). */
  skipTo?(request: AudioSkipRequest): void;
  /** Feature `queue`: the next item (with `repeatMode: 'all'` the first after the last; else nothing after the last). */
  next?(request: AudioPlayerRequest): void;
  /** Feature `queue`: back to the current item's start when more than 3 s in, else the previous item. */
  previous?(request: AudioPlayerRequest): void;
  /** Feature `queue`: sets the repeat mode. */
  setRepeatMode?(request: AudioRepeatRequest): void;
  /** Feature `queue`: new Now Playing words for the current item. */
  setNowPlaying?(request: AudioNowPlayingRequest): void;
  readonly onState: CodegenTypes.EventEmitter<AudioStateEvent>;
  /** Version 4: the chunks of a `progress` read (absent before version 4). */
  readonly onLevels: CodegenTypes.EventEmitter<AudioLevelsEvent>;
  /** Feature `audio-mode`: interruptions, route changes and media-services resets (absent before the feature). */
  readonly onSession: CodegenTypes.EventEmitter<AudioSessionEvent>;
  /** Feature `tracks`: each player's tracks (absent from a host without the feature). */
  readonly onTracks: CodegenTypes.EventEmitter<AudioTracksEvent>;
}

/** This module's behaviour revision, `getConstants().version`: the latest entry of the version history above (contracts.json reads it). */
export const REVISION = 1;

export default TurboModuleRegistry.get<Spec>('AstryxAudio');
