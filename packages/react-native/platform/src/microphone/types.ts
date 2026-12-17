// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The microphone capability's public types (core's root entry and `/testing` export them; the code is
 * `@astryxdesign/react-native/microphone`).
 */
import type {AstryxCapability} from '../capability';
import type {AstryxFailure, AstryxResult} from '../result';
import type {PermissionStatus} from '../permissions/permissions';

/**
 * The recording formats: `aac` — AAC in an MPEG-4 container (`audio/mp4`, an `.m4a` file); `wav` — 16-bit linear PCM in
 * a WAVE file (`audio/wav`, `.wav`; uncompressed, about 5 MB a minute at 44.1 kHz mono), `unsupported` on a binary
 * without the `AstryxAudioRecorder.wav` feature.
 */
export type AudioRecordingFormat = 'aac' | 'wav';

/**
 * Quality presets (`AudioRecordingOptions.preset`): `high` — 44.1 kHz stereo 128 kbit/s; `low` — 22.05 kHz mono
 * 32 kbit/s; `voice` — 16 kHz mono 24 kbit/s.
 */
export type AudioRecordingPreset = 'high' | 'low' | 'voice';

/** What a recording is doing. */
export type AudioRecordingState =
  'recording' | 'paused' | 'stopped' | 'cancelled' | 'error';

/**
 * Why a recording changed on its own: `interruption` (a call, Siri or another app took the input: paused),
 * `interruption-ended` (the interruption is over; still paused, the app may `resume()`), `route` (the input changed: a
 * headset in or out; it keeps recording), `background` (the app left the foreground: the file is finished and kept),
 * `no-space` (the disk filled: the file is kept up to there), `media-services-reset` (iOS restarted its media server: the
 * file is kept up to there), `error`.
 */
export type AudioRecordingChangeReason =
  | 'interruption'
  | 'interruption-ended'
  | 'route'
  | 'background'
  | 'no-space'
  | 'media-services-reset'
  | 'error';

/**
 * The reasons the recorder answers besides the common ones (src/result.ts): `not-declared` (the app never declared the
 * microphone: iOS `NSMicrophoneUsageDescription`, Android `android.permission.RECORD_AUDIO`; the config plugin writes both
 * when `microphone` is opted in), `not-granted` (start before the permission is granted), `busy` (another recording is
 * running, or a prompt is showing), `invalid-option`, `not-found`, `invalid-state` (pause twice, resume a recording that is
 * not paused, anything but `stop` after it ended), `no-input` (no microphone, or the system refused to start it),
 * `no-space`, `io`, `no-activity` (Android: no activity to ask from), `unavailable` (the module was torn down).
 */
export type AudioRecorderReason =
  | 'not-declared'
  | 'not-granted'
  | 'busy'
  | 'invalid-option'
  | 'not-found'
  | 'invalid-state'
  | 'no-input'
  | 'no-space'
  | 'io'
  | 'no-activity'
  | 'unavailable';

/** The microphone permission: the same states as `AstryxPermissions` (`blocked`: only Settings changes it — `Linking.openSettings()`). */
export interface AudioRecorderPermission {
  readonly state: PermissionStatus;
  /** Whether the device has a microphone. */
  readonly hasHardware: boolean;
}

export type AudioRecorderPermissionResult = AstryxResult<
  AudioRecorderPermission,
  AudioRecorderReason
>;

export interface AudioRecordingOptions {
  /** Default `aac`. */
  readonly format?: AudioRecordingFormat;
  /** Picks `sampleRate`, `channels` and `bitRate` together; a field given beside it wins. No preset: 44.1 kHz mono 64 kbit/s. */
  readonly preset?: AudioRecordingPreset;
  /** Hz; default 44100 (or the preset's). */
  readonly sampleRate?: number;
  /** 1 (default) or 2 (or the preset's). */
  readonly channels?: 1 | 2;
  /** The AAC encoder's bits per second; default 64000 (or the preset's). Not read for `wav`. */
  readonly bitRate?: number;
  /** How often levels arrive while recording, ms (default 50, at least 16); `false` turns levels off. */
  readonly levelIntervalMs?: number | false;
}

/** One input level, native-timed (no JavaScript polling). */
export interface AudioRecordingLevel {
  /** Average power, 0–1 over −50…0 dBFS (a meter's height). */
  readonly level: number;
  /** Peak power, 0–1 over −50…0 dBFS. */
  readonly peak: number;
  /** Average power in dBFS. */
  readonly db: number;
  /** Recorded time so far, ms. */
  readonly durationMs: number;
}

/** A finished recording: its file in the runtime's AstryxFiles cache (yours to upload, move or remove). */
export interface AudioRecordingFile {
  /** `file://…/recording-<id>.m4a` (`.wav` for `wav`). */
  readonly uri: string;
  /** Recorded time, ms (pauses left out). */
  readonly durationMs: number;
  /** `audio/mp4` or `audio/wav`. */
  readonly contentType: string;
  /** Bytes. */
  readonly size: number;
}

/** A recording's state as `subscribe` delivers it. */
export interface AudioRecordingStatus {
  readonly state: AudioRecordingState;
  readonly reason?: AudioRecordingChangeReason;
  readonly message?: string;
  /** Recorded time so far, ms. */
  readonly durationMs: number;
  /** The input in use (`iPhone Microphone`, a headset's name), '' when unknown. */
  readonly input: string;
  /** Once stopped (by `stop()` or on its own): the finished file. */
  readonly file?: AudioRecordingFile;
}

export type AudioRecordingResult = AstryxResult<
  Record<never, never>,
  AudioRecorderReason
>;
export type AudioRecordingStopResult = AstryxResult<
  AudioRecordingFile,
  AudioRecorderReason
>;

/** A recording's handle (`start()` answers it). Every method resolves an `AstryxResult`, never rejects. */
export interface AudioRecording {
  /** This recording's id (unique in the runtime). */
  readonly id: string;
  /** The file being written. */
  readonly uri: string;
  /** `audio/mp4`. */
  readonly contentType: string;
  /** The last state the native side reported. */
  status(): AudioRecordingStatus;
  pause(): Promise<AudioRecordingResult>;
  resume(): Promise<AudioRecordingResult>;
  /** Finishes the file and answers it; after the recording ended on its own, answers that file. */
  stop(): Promise<AudioRecordingStopResult>;
  /** Stops and deletes the file. */
  cancel(): Promise<AudioRecordingResult>;
  /** Each state change (never the current one); returns the unsubscribe. */
  subscribe(listener: (status: AudioRecordingStatus) => void): () => void;
  /** Each input level while recording; returns the unsubscribe. */
  subscribeLevels(listener: (level: AudioRecordingLevel) => void): () => void;
}

export type AudioRecordingStartResult = AstryxResult<
  {readonly recording: AudioRecording},
  AudioRecorderReason
>;

/** `AstryxAudioRecorder`: records the microphone to a file, with live levels, pause and resume. */
export interface AstryxAudioRecorderApi extends AstryxCapability {
  /** The microphone permission, never prompting. */
  getPermission(): Promise<AudioRecorderPermissionResult>;
  /** Asks for the microphone where the system allows a prompt, then answers the state. */
  requestPermission(): Promise<AudioRecorderPermissionResult>;
  /** Starts recording (the permission must be granted first). */
  start(options?: AudioRecordingOptions): Promise<AudioRecordingStartResult>;
}

/** A failure of the recorder (its own reasons and the common ones). */
export type AudioRecorderFailure = AstryxFailure<AudioRecorderReason>;
