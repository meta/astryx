// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The library's media engine's audio side over the AstryxAudio TurboModule (the media work). Lab code: not a support
 * claim.
 *
 * - iOS (ios/AstryxAudio.mm): one AVPlayer per player id; the shared AVAudioSession in the playback category
 *   (it plays with the silent switch on, as a media app does); interruptions (a call, another app) pause and, when the
 *   system says so, resume; a route change that loses the output (headphones out) pauses. With `background` the
 *   host's UIBackgroundModes `audio` keeps it playing locked or in the background; without it, it pauses when the app
 *   leaves. With `nowPlaying` the player that last started owns the Now Playing card (title, artist, album, artwork,
 *   elapsed time, rate) and the remote commands (play, pause, toggle, ±skipInterval, scrubbing).
 * - Android (android/…/media/ in this package): Media3 ExoPlayer per player id; the `nowPlaying` player that last started is handed
 *   to AstryxAudioService (a MediaSessionService): the media notification, lock-screen controls, headphone buttons and
 *   foreground playback while it plays. Audio focus and becoming-noisy (headphones out) are ExoPlayer's own.
 * - Elsewhere (web, Jest, an app without the module): `open` answers `no-module`.
 *
 * Never throws. State arrives through the module's `onState` event, routed to each player by id; a player keeps its last
 * `state` and delivers each change to its `subscribe` listeners. `open(source, options?)`: every option has a default
 * (`allowsBackground`, `showsNowPlaying`, `rate` 1, `skipIntervalSeconds` 15, `hasVideo` false, `volume` 1, `isMuted`
 * false, `isLooping` false).
 *
 * Volume, mute and loop (round 3, H4; AstryxAudio version 3): `player.setVolume({volume})`, `setMuted({isMuted})` and
 * `setLooping({isLooping})` answer an `AstryxResult` at once — `ok` when the native side took the call (the new value
 * arrives in `state` through `subscribe`, like a rate change), `unsupported` on a binary built before version 3 (the
 * methods are absent; the open request's `volume`/`isMuted`/`isLooping` keys are ignored there too, so the state reads
 * 1, false, false — what such a host plays), `error` for a value that is not a number or a released player. The video
 * view's `volume`/`isMuted`/`isLooping` props reach the player it renders through `openPlayerForId`.
 *
 * Queue (contract feature `AstryxAudio.queue`): `open({items, startIndex})` sends the queue with the start item's source
 * and words in the usual keys (so a binary without the feature still plays a one-item queue; a longer one answers
 * `unsupported` there); `player.setQueue` / `skipTo` / `next` / `previous` / `setRepeatMode` / `setNowPlaying` answer
 * `unsupported` without the feature; the state's `index` / `queueLength` / `repeatMode` come from the native events.
 *
 * Audio mode (contract feature `AstryxAudio.audio-mode`): `setAudioMode(mode)` validates the interruption mode here and
 * resolves the native answer; `getOutput()` the current output; `subscribeSession(listener)` routes the module's
 * `onSession` events, typed, to every listener (one native subscription). Each answers `unsupported` (or delivers
 * nothing) on a binary without the feature; the open request's `resumesAfterInterruption` is sent only when false, so
 * such a binary sees the request it always saw.
 */
import {fail, ok} from '../index';
import type {
  AstryxAudioApi,
  AstryxResult,
  MediaPauseReason,
  MediaPlayer,
  MediaPlayerOptions,
  MediaSource,
  MediaState,
  MediaStatus,
  OpenAudioResult,
} from '../index';
import type {MediaNowPlaying, MediaQueue, MediaRepeatMode} from './types';
import type {
  AudioLevelsBytesSource,
  AudioLevelsOptions,
  AudioLevelsReason,
  AudioLevelsResult,
  AudioMode,
  AudioOutput,
  AudioOutputKind,
  AudioSessionEvent,
} from './types';
import {moduleVersion, registerTestingSeam} from '../host';
import type {
  AudioTrack,
  AudioTracksEvent,
} from '../specs/media/NativeAstryxAudio';
import {mediaHandles} from './handles';
import type {
  AudioLevelsEvent,
  AudioSessionEvent as NativeSessionEvent,
  AudioStateEvent,
  Spec,
} from '../specs/media/NativeAstryxAudio';
import {missingReason} from '../capabilityLink';
import {hasContractFeature} from '../revisionEpoch';
import {
  reportUnsupportedNames,
  reportUnsupportedCall,
} from '../unsupportedNames';

const STATUSES: ReadonlySet<string> = new Set<MediaStatus>([
  'idle',
  'loading',
  'ready',
  'playing',
  'paused',
  'ended',
  'error',
]);
const REASONS: ReadonlySet<string> = new Set<MediaPauseReason>([
  'interruption',
  'route',
  'remote',
  'background',
]);

let override: Spec | null | undefined;

function module(): Spec | null {
  return override !== undefined ? override : (mediaHandles().audio ?? null);
}

/** Test seam: replace the native module (`undefined` restores it, `null` simulates its absence). */
export function setAudioModuleForTesting(next: Spec | null | undefined): void {
  override = next;
  routed = null;
  levelsRouted = null;
  listeners.clear();
  players.clear();
  levelReads.clear();
  sessionRouted = null;
  sessionListeners.clear();
}

registerTestingSeam('audio', next =>
  setAudioModuleForTesting(next as Spec | null | undefined),
);

/** Whether this host has the audio module with its first-release methods. */
export function isAudioAvailable(audio: Spec | null = module()): boolean {
  return (
    audio !== null &&
    typeof audio.open === 'function' &&
    typeof audio.play === 'function' &&
    typeof audio.onState === 'function'
  );
}

/** Whether this host's module has version 3's volume, mute and loop methods (they ship together). */
export function hasMediaControls(audio: Spec | null = module()): boolean {
  return (
    audio !== null &&
    typeof audio.setVolume === 'function' &&
    typeof audio.setMuted === 'function' &&
    typeof audio.setLooping === 'function'
  );
}

/** Whether the host declared background audio (false when it cannot tell). */
export function isBackgroundAudioAvailable(
  audio: Spec | null = module(),
): boolean {
  try {
    return isAudioAvailable(audio) && audio!.isBackgroundAvailable?.() === true;
  } catch {
    return false;
  }
}

/** `value` held inside 0–1 (the volume range on both platforms). */
const clampVolume = (value: number): number => Math.min(1, Math.max(0, value));

/** The state a native event describes (a version-2 host sends no `volume`, `isMuted` or `isLooping`: it plays at 1, unmuted, once). */
export function audioStateOf(event: AudioStateEvent): MediaState {
  const finite = (value: number) =>
    Number.isFinite(value) && value > 0 ? value : 0;
  return {
    status: STATUSES.has(event.status) ? (event.status as MediaStatus) : 'idle',
    position: finite(event.position),
    duration: finite(event.duration),
    buffered: finite(event.buffered),
    rate: Number.isFinite(event.rate) && event.rate > 0 ? event.rate : 1,
    volume:
      typeof event.volume === 'number' && Number.isFinite(event.volume)
        ? clampVolume(event.volume)
        : 1,
    isMuted: event.isMuted === true,
    isLooping: event.isLooping === true,
    ...(typeof event.index === 'number' && Number.isFinite(event.index)
      ? {index: Math.max(0, Math.floor(event.index))}
      : null),
    ...(typeof event.queueLength === 'number' &&
    Number.isFinite(event.queueLength)
      ? {queueLength: Math.max(0, Math.floor(event.queueLength))}
      : null),
    ...(event.repeatMode === 'off' ||
    event.repeatMode === 'one' ||
    event.repeatMode === 'all'
      ? {repeatMode: event.repeatMode as MediaRepeatMode}
      : null),
    ...(REASONS.has(event.reason)
      ? {reason: event.reason as MediaPauseReason}
      : null),
    ...(event.message ? {message: event.message} : null),
  };
}

// One subscription to the module's onState (and onTracks), routed to each open player by id.
const listeners = new Map<string, (state: MediaState) => void>();
const trackListeners = new Map<string, (event: AudioTracksEvent) => void>();
// The open players by id, for the video view's `volume`/`isMuted`/`isLooping` props (this runtime's players only).
const players = new Map<string, MediaPlayer>();
let routed: Spec | null = null;
let nextId = 0;
/**
 * Player ids are unique per process, not per runtime: the native side keeps one table of players for the whole app, and
 * a namespaced runtime and the app's own both open players. A per-module-load random prefix keeps a project's
 * `audio-…-1` from driving the app's (a per-namespace native table is the longer-term fix).
 */
const RUNTIME_PREFIX = Math.random().toString(36).slice(2, 8);

function route(audio: Spec): void {
  if (routed === audio) {
    return;
  }
  routed = audio;
  try {
    audio.onState(event =>
      listeners.get(event.playerId)?.(audioStateOf(event)),
    );
  } catch {
    // An event emitter that cannot subscribe leaves the players without state; their calls still go through.
  }
  try {
    if (typeof audio.onTracks === 'function') {
      audio.onTracks(event => trackListeners.get(event.playerId)?.(event));
    }
  } catch {
    // A host without the `tracks` feature: no track lists.
  }
}

/** The options as the native side reads them: the public names first, the first release's names until 0.8.0, then the defaults. */
export function playerOptionsOf(options: MediaPlayerOptions = {}): {
  allowsBackground: boolean;
  showsNowPlaying: boolean;
  rate: number;
  skipIntervalSeconds: number;
  hasVideo: boolean;
  volume: number;
  isMuted: boolean;
  isLooping: boolean;
} {
  reportUnsupportedNames('MediaPlayerOptions', options);
  let {allowsBackground, showsNowPlaying, skipIntervalSeconds, hasVideo} =
    options;
  return {
    allowsBackground: allowsBackground !== false,
    showsNowPlaying: showsNowPlaying !== false,
    rate: options.rate ?? 1,
    skipIntervalSeconds: skipIntervalSeconds ?? 15,
    hasVideo: hasVideo === true,
    volume:
      typeof options.volume === 'number' && Number.isFinite(options.volume)
        ? clampVolume(options.volume)
        : 1,
    isMuted: options.isMuted === true,
    isLooping: options.isLooping === true,
  };
}

/** @internal The open player this runtime's `AstryxAudio.open` returned under `id`, or null: the video view's props reach it here. */
export function openPlayerForId(id: string): MediaPlayer | null {
  return players.get(id) ?? null;
}

/**
 * Opens `source` on the native module; see the file comment.
 */
/** Whether this binary's module has the `queue` feature. */
export function hasQueue(audio: Spec | null = module()): boolean {
  return (
    audio !== null &&
    typeof audio.setQueue === 'function' &&
    hasContractFeature('AstryxAudio', 'queue')
  );
}

const REPEAT_MODES: ReadonlySet<string> = new Set<MediaRepeatMode>([
  'off',
  'one',
  'all',
]);

const isQueue = (source: MediaSource | MediaQueue): source is MediaQueue =>
  typeof source === 'object' &&
  source !== null &&
  Array.isArray((source as MediaQueue).items);

/** A queue item as the native side reads it. */
const queueItemOf = (item: MediaSource) => ({
  uri: item.uri,
  title: item.title ?? '',
  artist: item.artist ?? '',
  album: item.album ?? '',
  artworkUri: item.artworkUri ?? '',
});

/** Why `queue` cannot be sent (no items, a source without a URI, a start outside them), or null. */
function queueProblem(queue: MediaQueue): string | null {
  if (queue.items.length === 0) {
    return 'A queue needs at least one item';
  }
  if (
    queue.items.some(item => typeof item?.uri !== 'string' || item.uri === '')
  ) {
    return 'Every queue item needs a uri';
  }
  const start = queue.startIndex ?? 0;
  if (!Number.isInteger(start) || start < 0 || start >= queue.items.length) {
    return 'startIndex must be the index of one of the items';
  }
  return null;
}

export function openAudio(
  input: MediaSource | MediaQueue,
  options: MediaPlayerOptions = {},
  onState?: (state: MediaState) => void,
  audio: Spec | null = module(),
): OpenAudioResult {
  if (!audio || !isAudioAvailable(audio)) {
    return fail(missingReason('media'));
  }
  const queueInput = isQueue(input) ? input : null;
  if (queueInput !== null) {
    const problem = queueProblem(queueInput);
    if (problem !== null) {
      return fail('error', problem);
    }
    if (queueInput.items.length > 1 && !hasQueue(audio)) {
      return fail(
        'unsupported',
        'This binary has no AstryxAudio queue feature',
      );
    }
  }
  const source: MediaSource =
    queueInput !== null
      ? queueInput.items[queueInput.startIndex ?? 0]!
      : (input as MediaSource);
  const queued = hasQueue(audio);
  route(audio);
  nextId += 1;
  const id = `audio-${RUNTIME_PREFIX}-${nextId}`;
  const resolved = playerOptionsOf(options);
  // A version-2 host ignores the volume, mute and loop keys: its state reads what it plays (1, unmuted, once).
  const controls = hasMediaControls(audio);
  // The player's subscribers and its last delivered state.
  const subscribers = new Set<(state: MediaState) => void>();
  if (onState) {
    reportUnsupportedCall(
      'AstryxAudioApi.open',
      'Pass the listener to `player.subscribe` instead of a third argument.',
    );
    subscribers.add(onState);
  }
  const opening: MediaState = {
    status: 'loading',
    position: 0,
    duration: 0,
    buffered: 0,
    rate: resolved.rate,
    volume: controls ? resolved.volume : 1,
    isMuted: controls && resolved.isMuted,
    isLooping: controls && resolved.isLooping,
  };
  let state: MediaState = opening;
  const deliver = (next: MediaState) => {
    state = next;
    for (const listener of [...subscribers]) {
      listener(next);
    }
  };
  // The track lists arrive on their own event and ride every later state.
  let tracks: Pick<MediaState, 'textTracks' | 'audioTracks'> = {};
  const rows = (list: readonly AudioTrack[]) =>
    list.map(track => ({
      id: track.trackId,
      label: track.label,
      language: track.language,
      isSelected: track.selected,
    }));
  listeners.set(id, next => deliver({...next, ...tracks}));
  trackListeners.set(id, event => {
    tracks = {textTracks: rows(event.text), audioTracks: rows(event.audio)};
    deliver({...state, ...tracks});
  });
  let released = false;
  const call = (method: 'play' | 'pause' | 'close') => {
    try {
      audio[method]?.({playerId: id});
    } catch {
      // Never throws (the module may be mid-teardown).
    }
  };
  /** A version-3 control: `unsupported` where the binary has no such method, `error` on a released player or a throw. */
  type ControlRequest =
    {volume: number} | {isMuted: boolean} | {isLooping: boolean};
  const control = (
    method: 'setVolume' | 'setMuted' | 'setLooping',
    request: ControlRequest,
  ): AstryxResult => {
    if (released) {
      return fail('error', 'The player is released');
    }
    const native = audio[method] as
      | ((this: Spec, request: {playerId: string} & ControlRequest) => void)
      | undefined;
    if (typeof native !== 'function') {
      return fail(
        'unsupported',
        `This binary predates AstryxAudio version 3 (${method})`,
      );
    }
    try {
      native.call(audio, {playerId: id, ...request});
      return ok();
    } catch (error) {
      return fail('error', String((error as Error)?.message ?? error));
    }
  };
  /** A `queue` feature call: `unsupported` without the feature, `error` on a released player or a throw. */
  type QueueMethod =
    'skipTo' | 'next' | 'previous' | 'setRepeatMode' | 'setNowPlaying';
  const queueCall = (method: QueueMethod, request: object): AstryxResult => {
    if (released) {
      return fail('error', 'The player is released');
    }
    const native = audio[method] as
      ((this: Spec, request: object) => void) | undefined;
    if (typeof native !== 'function' || !hasQueue(audio)) {
      return fail(
        'unsupported',
        `This binary has no AstryxAudio queue feature (${method})`,
      );
    }
    try {
      native.call(audio, {playerId: id, ...request});
      return ok();
    } catch (error) {
      return fail('error', String((error as Error)?.message ?? error));
    }
  };
  /** A call a binary may lack (a named contract feature): `unsupported` without it, `error` on a released player or a throw. */
  const feature = <R>(
    method: 'selectTrack' | 'setMaxBitrate',
    request: R,
    name: string,
  ): AstryxResult => {
    if (released) {
      return fail('error', 'The player is released');
    }
    const native = audio[method] as
      ((this: Spec, request: {playerId: string} & R) => void) | undefined;
    if (typeof native !== 'function') {
      return fail(
        'unsupported',
        `This binary lacks the contract feature AstryxAudio.${name}`,
      );
    }
    try {
      native.call(audio, {playerId: id, ...request});
      return ok();
    } catch (error) {
      return fail('error', String((error as Error)?.message ?? error));
    }
  };
  const select = (kind: 'text' | 'audio', trackId: string): AstryxResult => {
    const list = kind === 'text' ? state.textTracks : state.audioTracks;
    if (
      typeof audio.selectTrack === 'function' &&
      trackId !== '' &&
      !list?.some(track => track.id === trackId)
    ) {
      return fail('error', `No ${kind} track ${trackId}`);
    }
    return feature('selectTrack', {kind, trackId}, 'tracks');
  };
  const maxBitrate =
    typeof options.maxBitrate === 'number' &&
    Number.isFinite(options.maxBitrate) &&
    options.maxBitrate > 0
      ? options.maxBitrate
      : 0;
  try {
    audio
      .open?.({
        playerId: id,
        uri: source.uri,
        title: source.title ?? '',
        artist: source.artist ?? '',
        album: source.album ?? '',
        artworkUri: source.artworkUri ?? '',
        background: resolved.allowsBackground,
        nowPlaying: resolved.showsNowPlaying,
        rate: resolved.rate,
        skipInterval: resolved.skipIntervalSeconds,
        ...(resolved.hasVideo ? {video: true} : null),
        volume: resolved.volume,
        isMuted: resolved.isMuted,
        isLooping: resolved.isLooping,
        ...(options.resumesAfterInterruption === false
          ? {resumesAfterInterruption: false}
          : null),
        ...(queued && queueInput !== null
          ? {
              queue: queueInput.items.map(queueItemOf),
              startIndex: queueInput.startIndex ?? 0,
            }
          : null),
        ...(queued &&
        options.repeatMode !== undefined &&
        REPEAT_MODES.has(options.repeatMode)
          ? {repeatMode: options.repeatMode}
          : null),
        ...(queued && options.remoteControls !== undefined
          ? {remoteControls: options.remoteControls}
          : null),
        ...(source.contentType && source.contentType !== 'auto'
          ? {contentType: source.contentType}
          : null),
        ...(maxBitrate > 0 ? {maxBitrate} : null),
        ...(source.drm
          ? {
              drmType: source.drm.type,
              drmLicenseUri: source.drm.licenseUri,
              drmCertificateUri: source.drm.certificateUri ?? '',
              drmContentId: source.drm.contentId ?? '',
              drmHeaders: Object.entries(source.drm.headers ?? {}).map(
                ([name, value]) => ({name, value}),
              ),
            }
          : null),
        ...(source.cache === true ? {cache: true} : null),
        ...(typeof options.forwardBuffer === 'number' &&
        options.forwardBuffer > 0
          ? {forwardBuffer: options.forwardBuffer}
          : null),
      })
      .then(result => {
        if (!result.ok && !released) {
          deliver({
            ...opening,
            status: 'error',
            errorReason:
              result.reason === 'busy' || result.reason === 'bad-source'
                ? result.reason
                : 'error',
            message: result.message || result.reason,
          });
        }
      })
      .catch((error: unknown) => {
        if (!released) {
          deliver({
            ...opening,
            status: 'error',
            errorReason: 'error',
            message: String((error as Error)?.message ?? error),
          });
        }
      });
  } catch (error) {
    listeners.delete(id);
    trackListeners.delete(id);
    return fail('error', String((error as Error)?.message ?? error));
  }
  const player: MediaPlayer = {
    id,
    get state() {
      return state;
    },
    subscribe: listener => {
      if (!released) {
        subscribers.add(listener);
      }
      return () => {
        subscribers.delete(listener);
      };
    },
    play: () => call('play'),
    pause: () => call('pause'),
    seekTo: seconds => {
      try {
        audio.seek?.({playerId: id, position: Math.max(0, seconds)});
      } catch {
        // Never throws.
      }
    },
    setRate: rate => {
      try {
        audio.setRate?.({playerId: id, rate});
      } catch {
        // Never throws.
      }
    },
    setVolume: ({volume}) =>
      typeof volume === 'number' && Number.isFinite(volume)
        ? control('setVolume', {volume: clampVolume(volume)})
        : fail('error', 'volume must be a number from 0 to 1'),
    setMuted: ({isMuted}) => control('setMuted', {isMuted: isMuted === true}),
    setLooping: ({isLooping}) =>
      control('setLooping', {isLooping: isLooping === true}),
    setQueue: async queue => {
      if (released) {
        return fail('error', 'The player is released');
      }
      if (!isQueue(queue)) {
        return fail<'invalid-option'>(
          'invalid-option',
          'A queue: {items, startIndex?, startPosition?}',
        );
      }
      const problem = queueProblem(queue);
      if (problem !== null) {
        return fail<'invalid-option'>('invalid-option', problem);
      }
      if (!hasQueue(audio)) {
        return fail(
          'unsupported',
          'This binary has no AstryxAudio queue feature',
        );
      }
      try {
        const answer = await audio.setQueue!({
          playerId: id,
          items: queue.items.map(queueItemOf),
          startIndex: queue.startIndex ?? 0,
          startPosition: Math.max(0, queue.startPosition ?? 0),
        });
        if (answer?.status === 'ok') {
          return ok();
        }
        const reason =
          answer?.reason === 'invalid-option' || answer?.reason === 'bad-source'
            ? answer.reason
            : 'error';
        return fail<'invalid-option' | 'bad-source'>(
          reason,
          answer?.message || undefined,
        );
      } catch (error) {
        return fail('error', String((error as Error)?.message ?? error));
      }
    },
    skipTo: index => {
      const length = state.queueLength ?? 1;
      if (!Number.isInteger(index) || index < 0 || index >= length) {
        return fail('error', "index must be one of the queue's items");
      }
      return queueCall('skipTo', {index});
    },
    next: () => queueCall('next', {}),
    previous: () => queueCall('previous', {}),
    setRepeatMode: ({repeatMode}) =>
      REPEAT_MODES.has(repeatMode)
        ? queueCall('setRepeatMode', {repeatMode})
        : fail('error', 'repeatMode: off, one or all'),
    setNowPlaying: (words: MediaNowPlaying) =>
      queueCall('setNowPlaying', {
        title: words.title ?? '',
        artist: words.artist ?? '',
        album: words.album ?? '',
        artworkUri: words.artworkUri ?? '',
      }),
    selectTextTrack: trackId => select('text', trackId ?? ''),
    selectAudioTrack: trackId =>
      trackId
        ? select('audio', trackId)
        : fail('error', 'An audio track id is required'),
    setMaxBitrate: bitsPerSecond =>
      typeof bitsPerSecond === 'number' && Number.isFinite(bitsPerSecond)
        ? feature(
            'setMaxBitrate',
            {bitrate: Math.max(0, bitsPerSecond)},
            'max-bitrate',
          )
        : fail('error', 'bitsPerSecond must be a number'),
    release: () => {
      if (released) {
        return;
      }
      released = true;
      listeners.delete(id);
      trackListeners.delete(id);
      players.delete(id);
      subscribers.clear();
      call('close');
    },
  };
  players.set(id, player);
  return ok({player});
}

// ---- Peak levels (AstryxAudio version 4) ---------------------------------------------------------------------------------

/** Whether this host's module has version 4's `levels`. */
export function hasLevels(audio: Spec | null = module()): boolean {
  return audio !== null && typeof audio.levels === 'function';
}

const LEVEL_REASONS: ReadonlySet<string> = new Set<string>([
  'bad-source',
  'no-audio',
  'decode',
  'invalid-option',
  'cancelled',
  'not-allowed',
  'unsupported',
  'error',
]);

/**
 * A growing buffer of levels: a Float32Array doubled as it fills (memory in proportion to the output), or a plain array
 * where the runtime has no typed arrays.
 */
class LevelBuffer {
  private data: Float32Array | number[];
  length = 0;
  constructor() {
    this.data =
      typeof Float32Array === 'function' ? new Float32Array(1024) : [];
  }
  push(values: readonly number[]): void {
    if (Array.isArray(this.data)) {
      for (const value of values) {
        this.data.push(clampLevel(value));
      }
      this.length = this.data.length;
      return;
    }
    if (this.length + values.length > this.data.length) {
      let size = this.data.length;
      while (size < this.length + values.length) {
        size *= 2;
      }
      const next = new Float32Array(size);
      next.set(this.data.subarray(0, this.length));
      this.data = next;
    }
    for (let i = 0; i < values.length; i += 1) {
      this.data[this.length + i] = clampLevel(values[i]!);
    }
    this.length += values.length;
  }
  /** The levels from `start` on (a copy the caller owns). */
  slice(start = 0): Float32Array | number[] {
    return Array.isArray(this.data)
      ? this.data.slice(start)
      : this.data.slice(start, this.length);
  }
}

/** How long an answer waits for chunk events still on their way (they are sent before it; this only bridges transport order). */
const LATE_CHUNK_MS = 2000;

const clampLevel = (value: number): number =>
  Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;

// One subscription to the module's onLevels, routed to each read by request id.
const levelReads = new Map<string, (event: AudioLevelsEvent) => void>();
let levelsRouted: Spec | null = null;
let nextLevelsId = 0;

function routeLevels(audio: Spec): void {
  if (levelsRouted === audio) {
    return;
  }
  levelsRouted = audio;
  try {
    if (typeof audio.onLevels === 'function') {
      audio.onLevels(event => levelReads.get(event.requestId)?.(event));
    }
  } catch {
    // No chunk events: the result still carries every level.
  }
}

/** Whether `uri` names a remote source (refused: levels read only local files, content URIs and bundled assets). */
export function isRemoteUri(uri: string): boolean {
  return (
    /^[a-z][a-z0-9+.-]*:/i.test(uri) &&
    !/^(file|content|asset|android\.resource):/i.test(uri)
  );
}

/** Whether this host's module reads levels from in-memory bytes (AstryxAudio version 5's `appendLevelsBytes`). */
export function hasBytesLevels(audio: Spec | null = module()): boolean {
  return hasLevels(audio) && typeof audio!.appendLevelsBytes === 'function';
}

/**
 * Bytes per `appendLevelsBytes` slice: 768 KiB (a multiple of 3, so each slice is whole base64 with no padding inside
 * the stream), about 1 MiB of base64 per bridge call. Not a cap: any number of slices are sent.
 */
export const LEVELS_BYTES_SLICE = 3 * 256 * 1024;

const BASE64_CODES: readonly number[] = Array.from(
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/',
  c => c.charCodeAt(0),
);

/** Standard base64 of `bytes[start, end)` (padding at the end only): ASCII codes into one array, then strings in 8 K runs. */
export function encodeBase64Slice(
  bytes: Uint8Array,
  start: number,
  end: number,
): string {
  const length = Math.max(0, end - start);
  const out = new Uint8Array(Math.ceil(length / 3) * 4);
  let o = 0;
  let i = start;
  /* eslint-disable no-bitwise -- base64 packs bits */
  for (; i + 2 < end; i += 3) {
    const n = (bytes[i]! << 16) | (bytes[i + 1]! << 8) | bytes[i + 2]!;
    out[o++] = BASE64_CODES[(n >> 18) & 63]!;
    out[o++] = BASE64_CODES[(n >> 12) & 63]!;
    out[o++] = BASE64_CODES[(n >> 6) & 63]!;
    out[o++] = BASE64_CODES[n & 63]!;
  }
  if (i < end) {
    const n = (bytes[i]! << 16) | (i + 1 < end ? bytes[i + 1]! << 8 : 0);
    out[o++] = BASE64_CODES[(n >> 18) & 63]!;
    out[o++] = BASE64_CODES[(n >> 12) & 63]!;
    out[o++] = i + 1 < end ? BASE64_CODES[(n >> 6) & 63]! : 61;
    out[o++] = 61;
  }
  /* eslint-enable no-bitwise */
  const parts: string[] = [];
  for (let at = 0; at < out.length; at += 8192) {
    parts.push(
      String.fromCharCode.apply(
        null,
        out.subarray(
          at,
          Math.min(out.length, at + 8192),
        ) as unknown as number[],
      ),
    );
  }
  return parts.join('');
}

function isBytesSource(source: unknown): source is AudioLevelsBytesSource {
  return typeof source === 'object' && source !== null && 'bytes' in source;
}

/** A view on the source's bytes (never a copy), or null when `bytes` is neither an ArrayBuffer nor a Uint8Array. */
function bytesView(bytes: unknown): Uint8Array | null {
  if (typeof Uint8Array !== 'function') {
    return null;
  }
  if (bytes instanceof Uint8Array) {
    return bytes;
  }
  if (typeof ArrayBuffer === 'function' && bytes instanceof ArrayBuffer) {
    return new Uint8Array(bytes);
  }
  return null;
}

/** The peak levels of a local source or of in-memory bytes; see `AstryxAudioApi.levels`. */
export async function audioLevels(
  source: MediaSource | string | AudioLevelsBytesSource,
  options: AudioLevelsOptions = {},
  audio: Spec | null = module(),
): Promise<AudioLevelsResult> {
  let uri = '';
  let bytes: Uint8Array | null = null;
  let contentType = '';
  if (isBytesSource(source)) {
    bytes = bytesView(source.bytes);
    if (bytes === null) {
      return fail<AudioLevelsReason>(
        'bad-source',
        'bytes must be an ArrayBuffer or a Uint8Array',
      );
    }
    if (bytes.byteLength === 0) {
      return fail<AudioLevelsReason>('bad-source', 'No bytes');
    }
    contentType =
      typeof source.contentType === 'string' ? source.contentType : '';
  } else {
    const named = typeof source === 'string' ? source : source?.uri;
    if (typeof named !== 'string' || named === '') {
      return fail<AudioLevelsReason>('bad-source', 'No source URI');
    }
    if (isRemoteUri(named)) {
      return fail<AudioLevelsReason>(
        'bad-source',
        'Levels read only local files and bundled assets, never a remote URL',
      );
    }
    uri = named;
  }
  const perSamples = options.perSamples ?? 1024;
  if (!Number.isInteger(perSamples) || perSamples < 1) {
    return fail<AudioLevelsReason>(
      'invalid-option',
      'perSamples must be a whole number of 1 or more',
    );
  }
  if (!audio || !isAudioAvailable(audio)) {
    return fail(missingReason('media'));
  }
  if (!hasLevels(audio)) {
    return fail(
      'unsupported',
      'This binary predates AstryxAudio version 4 (levels)',
    );
  }
  if (bytes !== null && !hasBytesLevels(audio)) {
    return fail(
      'unsupported',
      'This binary predates AstryxAudio version 5 (levels from bytes)',
    );
  }
  const {signal, onProgress} = options;
  if (signal?.aborted) {
    return fail('cancelled');
  }
  nextLevelsId += 1;
  const requestId = `levels-${RUNTIME_PREFIX}-${nextLevelsId}`;
  const buffer = new LevelBuffer();
  const progress =
    typeof onProgress === 'function' && typeof audio.onLevels === 'function';
  // Chunk events and the promise travel separately: a chunk may land after the answer, so the answer's `count` says
  // how many levels the read produced and the tail waits for the chunks before it (never a hole in the levels).
  let finished = false;
  let chunkArrived: (() => void) | null = null;
  if (progress) {
    routeLevels(audio);
    levelReads.set(requestId, event => {
      if (finished) {
        return;
      }
      const start = buffer.length;
      buffer.push(event.levels ?? []);
      try {
        onProgress!({
          chunk: buffer.slice(start),
          count: buffer.length,
          fraction:
            Number.isFinite(event.fraction) && event.fraction >= 0
              ? Math.min(1, event.fraction)
              : null,
        });
      } catch {
        // A throwing listener never stops the read.
      }
      chunkArrived?.();
    });
  }
  let aborted = false;
  // Bytes staged natively and not yet handed to a read: freed in `finally` whatever ends this call early (again after
  // an abort, so a slice that landed after the abort's cancel goes too).
  let staged = false;
  let settle: ((result: AudioLevelsResult) => void) | null = null;
  const abort = () => {
    aborted = true;
    try {
      audio.cancelLevels?.({requestId});
    } catch {
      // Never throws.
    }
    settle?.(fail('cancelled'));
  };
  signal?.addEventListener('abort', abort);
  try {
    if (bytes !== null) {
      // Send the bytes in slices (the native side holds them in memory only); an abort between slices frees them.
      for (
        let start = 0;
        start < bytes.byteLength;
        start += LEVELS_BYTES_SLICE
      ) {
        if (aborted) {
          return fail('cancelled');
        }
        staged = true;
        let held: Awaited<
          ReturnType<NonNullable<Spec['appendLevelsBytes']>>
        > | null = null;
        try {
          held = await audio.appendLevelsBytes!({
            requestId,
            base64: encodeBase64Slice(
              bytes,
              start,
              Math.min(bytes.byteLength, start + LEVELS_BYTES_SLICE),
            ),
          });
        } catch (error) {
          held = {
            status: 'error',
            reason: 'error',
            message: String((error as Error)?.message ?? error),
          };
        }
        if (aborted) {
          return fail('cancelled');
        }
        if (held?.status !== 'ok') {
          staged = false;
          try {
            audio.cancelLevels?.({requestId});
          } catch {
            // Never throws.
          }
          const reason = LEVEL_REASONS.has(held?.reason ?? '')
            ? (held!.reason as AudioLevelsReason)
            : 'error';
          return fail<AudioLevelsReason>(reason, held?.message || undefined);
        }
      }
    }
    const native = audio.levels!(
      bytes !== null
        ? {requestId, uri: '', perSamples, progress, bytes: true, contentType}
        : {requestId, uri, perSamples, progress},
    );
    // The native side took the staged bytes with the read (it frees them however the read ends).
    staged = false;
    const result = await new Promise<AudioLevelsResult | 'native'>(resolve => {
      settle = resolve;
      native.then(
        () => resolve('native'),
        () => resolve('native'),
      );
    });
    if (result !== 'native') {
      return result;
    }
    if (aborted) {
      return fail('cancelled');
    }
    let answer: Awaited<ReturnType<NonNullable<Spec['levels']>>>;
    try {
      answer = await native;
    } catch (error) {
      return fail('error', String((error as Error)?.message ?? error));
    }
    if (answer?.status === 'cancelled') {
      return fail('cancelled');
    }
    if (answer?.status !== 'ok') {
      const reason = LEVEL_REASONS.has(answer?.reason)
        ? (answer.reason as AudioLevelsReason)
        : 'error';
      return fail<AudioLevelsReason>(reason, answer?.message || undefined);
    }
    const tail = answer.levels ?? [];
    const total =
      Number.isInteger(answer.count) && answer.count >= tail.length
        ? answer.count
        : buffer.length + tail.length;
    if (progress && buffer.length + tail.length < total) {
      const filled = await new Promise<boolean>(resolve => {
        const timer = setTimeout(() => resolve(false), LATE_CHUNK_MS);
        chunkArrived = () => {
          if (buffer.length + tail.length >= total) {
            clearTimeout(timer);
            resolve(true);
          }
        };
        if (aborted) {
          resolve(false);
        }
      });
      chunkArrived = null;
      if (aborted) {
        return fail('cancelled');
      }
      if (!filled) {
        return fail(
          'error',
          `Levels chunks missing (${buffer.length + tail.length} of ${total})`,
        );
      }
    }
    finished = true;
    const start = buffer.length;
    buffer.push(tail);
    if (progress && buffer.length > start) {
      try {
        onProgress!({
          chunk: buffer.slice(start),
          count: buffer.length,
          fraction: 1,
        });
      } catch {
        // As above.
      }
    }
    return ok({
      levels: buffer.slice(),
      perSamples,
      sampleRate:
        Number.isFinite(answer.sampleRate) && answer.sampleRate > 0
          ? answer.sampleRate
          : 0,
    });
  } catch (error) {
    return fail('error', String((error as Error)?.message ?? error));
  } finally {
    finished = true;
    signal?.removeEventListener('abort', abort);
    levelReads.delete(requestId);
    if (staged) {
      try {
        audio.cancelLevels?.({requestId});
      } catch {
        // Never throws.
      }
    }
  }
}

// ---- Audio mode, output and session events (contract feature `audio-mode`) -----------------------------------------

const INTERRUPTION_MODES: ReadonlySet<string> = new Set([
  'doNotMix',
  'duckOthers',
  'mixWithOthers',
]);
const OUTPUT_KINDS: ReadonlySet<string> = new Set<AudioOutputKind>([
  'speaker',
  'earpiece',
  'headphones',
  'bluetooth',
  'airplay',
  'usb',
  'hdmi',
  'car',
  'other',
]);

/** Whether this binary's module has the `audio-mode` feature (its methods and its `onSession` event). */
export function hasAudioMode(audio: Spec | null = module()): boolean {
  return (
    audio !== null &&
    typeof audio.setAudioMode === 'function' &&
    hasContractFeature('AstryxAudio', 'audio-mode')
  );
}

const outputOf = (kind: string, name: string): AudioOutput => ({
  kind: OUTPUT_KINDS.has(kind) ? (kind as AudioOutputKind) : 'other',
  name: typeof name === 'string' ? name : '',
});

/** The typed event a native `onSession` payload describes, or null for one this library does not know. */
export function sessionEventOf(
  event: NativeSessionEvent,
): AudioSessionEvent | null {
  if (
    event.type === 'interruption' &&
    (event.phase === 'began' || event.phase === 'ended')
  ) {
    return {
      type: 'interruption',
      phase: event.phase,
      shouldResume: event.phase === 'ended' && event.shouldResume === true,
    };
  }
  if (event.type === 'route') {
    const reason =
      event.reason === 'device-available' ||
      event.reason === 'device-unavailable'
        ? event.reason
        : 'other';
    return {
      type: 'route',
      reason,
      output: outputOf(event.outputKind, event.outputName),
    };
  }
  if (event.type === 'media-services-reset') {
    return {type: 'media-services-reset'};
  }
  return null;
}

/** Sets the app's audio policy; see `AstryxAudioApi.setAudioMode`. */
export async function setAudioMode(
  mode: AudioMode = {},
  audio: Spec | null = module(),
): Promise<AstryxResult<Record<never, never>, 'invalid-option'>> {
  const interruptionMode = mode.interruptionMode ?? 'doNotMix';
  if (!INTERRUPTION_MODES.has(interruptionMode)) {
    return fail<'invalid-option'>(
      'invalid-option',
      'interruptionMode: doNotMix, duckOthers or mixWithOthers',
    );
  }
  if (!audio || !isAudioAvailable(audio)) {
    return fail(missingReason('media'));
  }
  if (!hasAudioMode(audio)) {
    return fail(
      'unsupported',
      'This binary has no AstryxAudio audio-mode feature',
    );
  }
  try {
    const answer = await audio.setAudioMode!({
      interruptionMode,
      playsInSilentMode: mode.playsInSilentMode !== false,
      allowsRecording: mode.allowsRecording === true,
      routesThroughEarpiece: mode.routesThroughEarpiece === true,
    });
    if (answer?.status === 'ok') {
      return ok();
    }
    return fail<'invalid-option'>(
      answer?.reason === 'invalid-option' || answer?.reason === 'not-allowed'
        ? answer.reason
        : 'error',
      answer?.message || undefined,
    );
  } catch (error) {
    return fail('error', String((error as Error)?.message ?? error));
  }
}

/** Where sound plays now; see `AstryxAudioApi.getOutput`. */
export async function getAudioOutput(
  audio: Spec | null = module(),
): Promise<AstryxResult<{readonly output: AudioOutput}>> {
  if (!audio || !isAudioAvailable(audio)) {
    return fail(missingReason('media'));
  }
  if (!hasAudioMode(audio) || typeof audio.getOutput !== 'function') {
    return fail(
      'unsupported',
      'This binary has no AstryxAudio audio-mode feature',
    );
  }
  try {
    const answer = await audio.getOutput();
    if (answer?.status !== 'ok') {
      return fail('error', answer?.message || undefined);
    }
    return ok({output: outputOf(answer.kind ?? '', answer.name ?? '')});
  } catch (error) {
    return fail('error', String((error as Error)?.message ?? error));
  }
}

// One subscription to the module's onSession, fanned out to every listener.
const sessionListeners = new Set<(event: AudioSessionEvent) => void>();
let sessionRouted: Spec | null = null;

/** Calls `listener` with each audio-session change until the returned function is called; see `AstryxAudioApi.subscribeSession`. */
export function subscribeAudioSession(
  listener: (event: AudioSessionEvent) => void,
  audio: Spec | null = module(),
): () => void {
  if (!audio || !hasAudioMode(audio) || typeof audio.onSession !== 'function') {
    return () => {};
  }
  if (sessionRouted !== audio) {
    sessionRouted = audio;
    try {
      audio.onSession(event => {
        const typed = sessionEventOf(event);
        if (typed === null) {
          return;
        }
        for (const each of [...sessionListeners]) {
          try {
            each(typed);
          } catch {
            // A throwing listener never stops the others.
          }
        }
      });
    } catch {
      // No session events on this host: listeners hear nothing.
    }
  }
  sessionListeners.add(listener);
  return () => {
    sessionListeners.delete(listener);
  };
}

/** Audio playback for direct use (the library's `useAudioPlayer` composes it). */
// ---- The media cache (feature `cache`) ----------------------------------------------------------------------------

const NO_CACHE = 'This binary lacks the contract feature AstryxAudio.cache';

/** Fills the app's media cache with `source` (feature `cache`); never rejects. */
export async function preloadMedia(
  source: MediaSource | string,
  audio: Spec | null = module(),
): Promise<AstryxResult<Record<never, never>, 'bad-source'>> {
  if (!audio || !isAudioAvailable(audio)) {
    return fail(missingReason('media'));
  }
  if (typeof audio.preload !== 'function') {
    return fail('unsupported', NO_CACHE);
  }
  const uri = typeof source === 'string' ? source : source.uri;
  try {
    const answer = await audio.preload({uri});
    if (answer.status === 'ok') {
      return ok();
    }
    return fail<'bad-source'>(
      answer.reason === 'bad-source' || answer.reason === 'not-allowed'
        ? answer.reason
        : 'error',
      answer.message || undefined,
    );
  } catch (error) {
    return fail('error', String((error as Error)?.message ?? error));
  }
}

export async function mediaCacheSize(
  audio: Spec | null = module(),
): Promise<AstryxResult<{readonly bytes: number}>> {
  if (!audio || !isAudioAvailable(audio)) {
    return fail(missingReason('media'));
  }
  if (typeof audio.cacheInfo !== 'function') {
    return fail('unsupported', NO_CACHE);
  }
  try {
    const answer = await audio.cacheInfo();
    return answer.status === 'ok'
      ? ok({bytes: answer.bytes})
      : fail('error', answer.message || undefined);
  } catch (error) {
    return fail('error', String((error as Error)?.message ?? error));
  }
}

export async function clearMediaCache(
  audio: Spec | null = module(),
): Promise<AstryxResult> {
  if (!audio || !isAudioAvailable(audio)) {
    return fail(missingReason('media'));
  }
  if (typeof audio.clearCache !== 'function') {
    return fail('unsupported', NO_CACHE);
  }
  try {
    const answer = await audio.clearCache();
    return answer.status === 'ok'
      ? ok()
      : fail(
          answer.reason === 'not-allowed' ? 'not-allowed' : 'error',
          answer.message || undefined,
        );
  } catch (error) {
    return fail('error', String((error as Error)?.message ?? error));
  }
}

export function setMediaCacheLimit(
  bytes: number,
  audio: Spec | null = module(),
): AstryxResult {
  if (!audio || !isAudioAvailable(audio)) {
    return fail(missingReason('media'));
  }
  if (typeof audio.setCacheLimit !== 'function') {
    return fail('unsupported', NO_CACHE);
  }
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes < 0) {
    return fail('error', 'bytes must be a number of bytes (0: the default)');
  }
  try {
    audio.setCacheLimit({bytes});
    return ok();
  } catch (error) {
    return fail('error', String((error as Error)?.message ?? error));
  }
}

export const AstryxAudio: AstryxAudioApi = {
  isAvailable: () => isAudioAvailable(),
  supports: feature =>
    feature === 'background'
      ? isBackgroundAudioAvailable()
      : feature === 'levels'
        ? isAudioAvailable() && hasLevels()
        : false,
  open: (
    source: MediaSource | MediaQueue,
    options?: MediaPlayerOptions,
    onState?: (state: MediaState) => void,
  ) => openAudio(source, options, onState),
  levels: (
    source: MediaSource | string | AudioLevelsBytesSource,
    options?: AudioLevelsOptions,
  ) => audioLevels(source, options),
  setAudioMode: (mode: AudioMode) => setAudioMode(mode),
  getOutput: () => getAudioOutput(),
  subscribeSession: (listener: (event: AudioSessionEvent) => void) =>
    subscribeAudioSession(listener),
  preload: (source: MediaSource | string) => preloadMedia(source),
  cacheSize: () => mediaCacheSize(),
  clearCache: () => clearMediaCache(),
  setCacheLimit: (bytes: number) => setMediaCacheLimit(bytes),
};
