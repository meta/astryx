// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `AstryxAudioRecorder`: records the microphone to a file, with live levels, pause and resume (the microphone capability;
 * spec src/specs/microphone/NativeAstryxAudioRecorder.ts).
 *
 * ```ts
 * let permission = await AstryxAudioRecorder.getPermission();
 * if (permission.ok && permission.state !== 'granted') permission = await AstryxAudioRecorder.requestPermission();
 * if (permission.ok && permission.state === 'blocked') Linking.openSettings();
 * const started = await AstryxAudioRecorder.start();
 * if (started.ok) {
 *   const {recording} = started;
 *   const stopLevels = recording.subscribeLevels(({level}) => meter.set(level));
 *   recording.subscribe(status => status.reason === 'interruption' && showPaused());
 *   …
 *   const file = await recording.stop(); // {uri, durationMs, contentType, size}
 *   stopLevels();
 * }
 * ```
 *
 * - **Permission:** `getPermission()` never prompts; `requestPermission()` shows the system prompt where the system allows
 *   one (`undetermined`, and Android `denied`). States as `AstryxPermissions`: `blocked` means only Settings changes it.
 *   `not-declared` when the app never declared the microphone (opt `microphone` in: the config plugin writes iOS
 *   `NSMicrophoneUsageDescription` and Android `RECORD_AUDIO`).
 * - **Recording:** `start(options?)` (AAC in `.m4a`, 44.1 kHz mono 64 kbit/s by default; a `preset` — `high`, `low`,
 *   `voice` — picks the rate, channels and bit rate, and explicit fields win over it; `format: 'wav'` records 16-bit
 *   linear PCM into `.wav`, contract feature `AstryxAudioRecorder.wav`) answers a handle; the file lives
 *   in the runtime's AstryxFiles cache and stays until the app removes it (or clears that cache). One recording at a time
 *   (`busy`). No duration or size cap. `pause()` / `resume()`; `stop()` answers `{uri, durationMs, contentType, size}`;
 *   `cancel()` deletes the file.
 * - **Levels:** native-timed, about every `levelIntervalMs` (default 50 ms): `subscribeLevels` gets `{level, peak, db,
 *   durationMs}`. Nothing polls from JavaScript.
 * - **State:** `subscribe` gets each change: paused by an interruption (a call, Siri, another app), a route change (it keeps
 *   recording), and the app leaving the foreground — the file is finished and kept (`stopped`, reason `background`;
 *   `stop()` then answers that file). Revision 1 never records in the background.
 * - **Availability:** every call resolves an `AstryxResult`: `not-linked` without the microphone capability's native code,
 *   `no-module` elsewhere (web, Jest), `unsupported` on a binary whose module predates revision 1. In a namespaced runtime
 *   the permission read and `start` answer `not-allowed` (the microphone is the app's).
 */
import {fail, ok} from '../result';
import {
  callNative,
  failed,
  failureFrom,
  num,
  str,
  type RawResult,
} from '../nativeCall';
import {moduleVersion, registerTestingSeam} from '../host';
import {linkFailure, missingReason} from '../capabilityLink';
import {microphoneHandles} from './handles';
import {hasContractFeature} from '../revisionEpoch';
import type {
  RecorderLevelEvent,
  RecorderStateEvent,
  Spec,
} from '../specs/microphone/NativeAstryxAudioRecorder';
import type {PermissionStatus} from '../permissions/permissions';
import type {
  AstryxAudioRecorderApi,
  AudioRecorderPermissionResult,
  AudioRecorderReason,
  AudioRecording,
  AudioRecordingChangeReason,
  AudioRecordingFile,
  AudioRecordingLevel,
  AudioRecordingOptions,
  AudioRecordingPreset,
  AudioRecordingResult,
  AudioRecordingStartResult,
  AudioRecordingState,
  AudioRecordingStatus,
  AudioRecordingStopResult,
} from './types';

export type * from './types';

const REASONS: ReadonlySet<string> = new Set<AudioRecorderReason>([
  'not-declared',
  'not-granted',
  'busy',
  'invalid-option',
  'not-found',
  'invalid-state',
  'no-input',
  'no-space',
  'io',
  'no-activity',
  'unavailable',
]);
const PERMISSION_STATES: ReadonlySet<string> = new Set<PermissionStatus>([
  'granted',
  'undetermined',
  'denied',
  'blocked',
]);
const STATES: ReadonlySet<string> = new Set<AudioRecordingState>([
  'recording',
  'paused',
  'stopped',
  'cancelled',
  'error',
]);
const CHANGE_REASONS: ReadonlySet<string> = new Set<AudioRecordingChangeReason>(
  [
    'interruption',
    'interruption-ended',
    'route',
    'background',
    'no-space',
    'media-services-reset',
    'error',
  ],
);

/** The defaults `start()` fills in. */
export const AUDIO_RECORDING_DEFAULTS = {
  format: 'aac',
  sampleRate: 44100,
  channels: 1,
  bitRate: 64000,
  levelIntervalMs: 50,
} as const;

/**
 * What each `preset` picks (AAC): `high` — music and ambience, 44.1 kHz stereo 128 kbit/s; `low` — small files,
 * 22.05 kHz mono 32 kbit/s; `voice` — speech, 16 kHz mono 24 kbit/s. With `format: 'wav'` only the rate and channels
 * apply.
 */
export const AUDIO_RECORDING_PRESETS: Readonly<
  Record<
    AudioRecordingPreset,
    {
      readonly sampleRate: number;
      readonly channels: 1 | 2;
      readonly bitRate: number;
    }
  >
> = {
  high: {sampleRate: 44100, channels: 2, bitRate: 128000},
  low: {sampleRate: 22050, channels: 1, bitRate: 32000},
  voice: {sampleRate: 16000, channels: 1, bitRate: 24000},
};

let override: Spec | null | undefined;
const module = (): Spec | null =>
  override !== undefined
    ? override
    : (microphoneHandles().audioRecorder ?? null);

type Entry = {
  status: AudioRecordingStatus;
  listeners: Set<(status: AudioRecordingStatus) => void>;
  levelListeners: Set<(level: AudioRecordingLevel) => void>;
};
const recordings = new Map<string, Entry>();
let routed: Spec | null = null;
let subscriptions: Array<{remove(): void}> = [];

/** @internal Test seam (`/testing`): replace the module (`undefined` restores it, `null` simulates its absence). */
export function setAudioRecorderModuleForTesting(
  next: Spec | null | undefined,
): void {
  override = next;
  subscriptions.forEach(subscription => subscription.remove());
  subscriptions = [];
  routed = null;
  recordings.clear();
}

registerTestingSeam('audioRecorder', next =>
  setAudioRecorderModuleForTesting(next as Spec | null | undefined),
);

const RUNTIME_PREFIX = Math.random().toString(36).slice(2, 8);
let nextId = 0;
function recordingId(): string {
  nextId += 1;
  return `rec-${RUNTIME_PREFIX}-${Date.now().toString(36)}-${nextId}`;
}

function fileOf(raw: RawResult | RecorderStateEvent): AudioRecordingFile {
  return {
    uri: str(raw?.uri),
    durationMs: Math.max(0, num(raw?.durationMs)),
    contentType: str(raw?.contentType) || 'audio/mp4',
    size: Math.max(0, num(raw?.size)),
  };
}

/** The public status a native state event describes. */
export function recordingStatusOf(
  event: RecorderStateEvent,
): AudioRecordingStatus {
  const state: AudioRecordingState = STATES.has(event.state)
    ? (event.state as AudioRecordingState)
    : 'error';
  return {
    state,
    ...(CHANGE_REASONS.has(event.reason)
      ? {reason: event.reason as AudioRecordingChangeReason}
      : null),
    ...(event.message ? {message: event.message} : null),
    durationMs: Math.max(0, num(event.durationMs)),
    input: str(event.input),
    ...(state === 'stopped' && str(event.uri) !== ''
      ? {file: fileOf(event)}
      : null),
  };
}

/** The public level a native level event describes (each value held inside its range). */
export function recordingLevelOf(
  event: RecorderLevelEvent,
): AudioRecordingLevel {
  const unit = (value: unknown) => Math.min(1, Math.max(0, num(value)));
  return {
    level: unit(event.level),
    peak: unit(event.peak),
    db: num(event.db, -160),
    durationMs: Math.max(0, num(event.durationMs)),
  };
}

/** One subscription to each of the module's events, routed to each recording by id. */
function route(recorder: Spec): void {
  if (routed === recorder) {
    return;
  }
  subscriptions.forEach(subscription => subscription.remove());
  subscriptions = [];
  routed = recorder;
  try {
    subscriptions.push(
      recorder.onState(event => {
        const entry = recordings.get(event.recordingId);
        if (entry === undefined) {
          return;
        }
        const status = recordingStatusOf(event);
        // A file that already ended keeps its file (a later event without one does not drop it).
        entry.status =
          entry.status.file !== undefined &&
          status.file === undefined &&
          status.state === 'stopped'
            ? {...status, file: entry.status.file}
            : status;
        // A recording that ended sends nothing more: stop routing to it (its handle keeps the entry).
        if (status.state === 'stopped' || status.state === 'error') {
          recordings.delete(event.recordingId);
        }
        entry.listeners.forEach(listener => listener(entry.status));
      }),
    );
    subscriptions.push(
      recorder.onLevel(event => {
        const entry = recordings.get(event.recordingId);
        if (entry === undefined || entry.levelListeners.size === 0) {
          return;
        }
        const level = recordingLevelOf(event);
        entry.levelListeners.forEach(listener => listener(level));
      }),
    );
  } catch {
    // An emitter that cannot subscribe leaves the handle without events; its calls still go through.
  }
}

/** Whether this binary's module records (revision 1 and its methods). */
function canRecord(recorder: Spec | null): boolean {
  return (
    recorder !== null &&
    (moduleVersion(recorder) ?? 0) >= 1 &&
    typeof recorder.start === 'function'
  );
}

function failure(
  raw: RawResult,
): ReturnType<typeof failureFrom<AudioRecorderReason>> {
  return failureFrom<AudioRecorderReason>(raw, REASONS);
}

async function permission(
  ask: boolean,
): Promise<AudioRecorderPermissionResult> {
  const recorder = module();
  if (recorder === null) {
    return fail<AudioRecorderReason>(missingReason('microphone'));
  }
  if ((moduleVersion(recorder) ?? 0) < 1) {
    return fail<AudioRecorderReason>(
      'unsupported',
      'This binary predates the audio recorder',
    );
  }
  const raw = await callNative(recorder, 'permission', {ask});
  if (failed(raw)) {
    return linkFailure('microphone', raw);
  }
  if (str(raw?.status) !== 'ok') {
    return failure(raw);
  }
  const state = str(raw?.state);
  if (!PERMISSION_STATES.has(state)) {
    return fail<AudioRecorderReason>('error', 'Unknown permission state');
  }
  return ok({
    state: state as PermissionStatus,
    hasHardware: raw?.hasHardware === true,
  });
}

const invalid = (message: string) =>
  fail<AudioRecorderReason>('invalid-option', message);

/** The native start request for `options`, or the reason it cannot be one. */
export function startRequestOf(
  id: string,
  options: AudioRecordingOptions = {},
):
  | {
      ok: true;
      request: {
        recordingId: string;
        format: string;
        sampleRate: number;
        channels: number;
        bitRate: number;
        levelIntervalMs: number;
      };
    }
  | ReturnType<typeof invalid> {
  const format = options.format ?? AUDIO_RECORDING_DEFAULTS.format;
  if (format !== 'aac' && format !== 'wav') {
    return invalid(`format: ${String(format)} (the formats are aac and wav)`);
  }
  if (
    options.preset !== undefined &&
    !Object.prototype.hasOwnProperty.call(
      AUDIO_RECORDING_PRESETS,
      options.preset,
    )
  ) {
    return invalid(
      `preset: ${String(options.preset)} (the presets are high, low and voice)`,
    );
  }
  const preset =
    options.preset !== undefined
      ? AUDIO_RECORDING_PRESETS[options.preset]
      : AUDIO_RECORDING_DEFAULTS;
  const sampleRate = options.sampleRate ?? preset.sampleRate;
  if (
    typeof sampleRate !== 'number' ||
    !Number.isInteger(sampleRate) ||
    sampleRate < 8000
  ) {
    return invalid(
      `sampleRate: ${String(sampleRate)} (a whole number of Hz from 8000)`,
    );
  }
  const channels = options.channels ?? preset.channels;
  if (channels !== 1 && channels !== 2) {
    return invalid(`channels: ${String(channels)} (1 or 2)`);
  }
  // WAVE is uncompressed (its bit rate is rate × channels × 16): `bitRate` is not read for it.
  const bitRate = options.bitRate ?? preset.bitRate;
  if (
    format === 'aac' &&
    (typeof bitRate !== 'number' ||
      !Number.isInteger(bitRate) ||
      bitRate < 8000)
  ) {
    return invalid(
      `bitRate: ${String(bitRate)} (a whole number of bits per second from 8000)`,
    );
  }
  const interval =
    options.levelIntervalMs === false
      ? 0
      : (options.levelIntervalMs ?? AUDIO_RECORDING_DEFAULTS.levelIntervalMs);
  if (
    typeof interval !== 'number' ||
    !Number.isFinite(interval) ||
    (interval !== 0 && interval < 16)
  ) {
    return invalid(
      `levelIntervalMs: ${String(interval)} (16 or more, or false)`,
    );
  }
  return {
    ok: true,
    request: {
      recordingId: id,
      format,
      sampleRate,
      channels,
      bitRate,
      levelIntervalMs: Math.round(interval),
    },
  };
}

async function simple(
  id: string,
  method: 'pause' | 'resume' | 'cancel',
): Promise<AudioRecordingResult> {
  const raw = await callNative(module(), method, {recordingId: id});
  if (failed(raw)) {
    return linkFailure('microphone', raw);
  }
  if (str(raw?.status) !== 'ok') {
    return failure(raw);
  }
  return ok();
}

/** The routing entry for a recording about to start: registered before the native start, so its first events land. */
function entryFor(id: string): Entry {
  const entry: Entry = {
    status: {state: 'recording', durationMs: 0, input: ''},
    listeners: new Set(),
    levelListeners: new Set(),
  };
  recordings.set(id, entry);
  return entry;
}

function handleFor(
  id: string,
  entry: Entry,
  uri: string,
  contentType: string,
  input: string,
): AudioRecording {
  if (entry.status.input === '' && entry.status.state === 'recording') {
    entry.status = {...entry.status, input};
  }
  const setStatus = (status: AudioRecordingStatus) => {
    const changed = status.state !== entry.status.state;
    entry.status = status;
    if (changed) {
      entry.listeners.forEach(listener => listener(status));
    }
  };
  return {
    id,
    uri,
    contentType,
    status: () => entry.status,
    async pause() {
      const result = await simple(id, 'pause');
      if (result.ok && entry.status.state === 'recording') {
        setStatus({
          state: 'paused',
          durationMs: entry.status.durationMs,
          input: entry.status.input,
        });
      }
      return result;
    },
    async resume() {
      const result = await simple(id, 'resume');
      if (result.ok && entry.status.state === 'paused') {
        setStatus({
          state: 'recording',
          durationMs: entry.status.durationMs,
          input: entry.status.input,
        });
      }
      return result;
    },
    async stop(): Promise<AudioRecordingStopResult> {
      const raw = await callNative(module(), 'stop', {recordingId: id});
      if (failed(raw)) {
        return linkFailure('microphone', raw);
      }
      if (str(raw?.status) !== 'ok') {
        return failure(raw);
      }
      const file = fileOf(raw);
      if (entry.status.state !== 'stopped' || entry.status.file === undefined) {
        setStatus({
          state: 'stopped',
          durationMs: file.durationMs,
          input: entry.status.input,
          file,
        });
      }
      recordings.delete(id);
      return ok(file);
    },
    async cancel() {
      const result = await simple(id, 'cancel');
      if (result.ok) {
        setStatus({
          state: 'cancelled',
          durationMs: entry.status.durationMs,
          input: entry.status.input,
        });
        recordings.delete(id);
      }
      return result;
    },
    subscribe(listener) {
      entry.listeners.add(listener);
      return () => {
        entry.listeners.delete(listener);
      };
    },
    subscribeLevels(listener) {
      entry.levelListeners.add(listener);
      return () => {
        entry.levelListeners.delete(listener);
      };
    },
  };
}

export const AstryxAudioRecorder: AstryxAudioRecorderApi = {
  isAvailable: () => canRecord(module()),
  getPermission: () => permission(false),
  requestPermission: () => permission(true),
  async start(
    options?: AudioRecordingOptions,
  ): Promise<AudioRecordingStartResult> {
    const recorder = module();
    if (recorder === null) {
      return fail<AudioRecorderReason>(missingReason('microphone'));
    }
    if (!canRecord(recorder)) {
      return fail<AudioRecorderReason>(
        'unsupported',
        'This binary predates the audio recorder',
      );
    }
    const id = recordingId();
    const built = startRequestOf(id, options);
    if (!built.ok) {
      return built;
    }
    if (
      built.request.format === 'wav' &&
      !hasContractFeature('AstryxAudioRecorder', 'wav')
    ) {
      return fail<AudioRecorderReason>(
        'unsupported',
        'This binary records no WAVE (AstryxAudioRecorder wav)',
      );
    }
    // Subscribed, and the entry registered, before the start: the first events reach the handle.
    route(recorder);
    const entry = entryFor(id);
    const raw = await callNative(recorder, 'start', built.request);
    if (failed(raw) || str(raw?.status) !== 'ok') {
      recordings.delete(id);
      return failed(raw) ? linkFailure('microphone', raw) : failure(raw);
    }
    return ok({
      recording: handleFor(
        id,
        entry,
        str(raw?.uri),
        str(raw?.contentType) || 'audio/mp4',
        str(raw?.input),
      ),
    });
  },
};
