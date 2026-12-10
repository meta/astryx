// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for the audio recorder (the microphone capability's TurboModule): ios/microphone/AstryxAudioRecorder.mm
 * (AVAudioRecorder over the shared AVAudioSession) and android/…/microphone/AstryxAudioRecorderModule.kt (MediaRecorder
 * with audio focus). The wrapper is `AstryxAudioRecorder` in src/microphone/recorder.ts.
 *
 * - `permission({ask})`: the microphone's runtime permission (iOS AVAudioSession record permission; Android
 *   `RECORD_AUDIO`), the same states as AstryxPermissions: `granted`, `undetermined`, `denied` (Android: refused once, may
 *   ask again), `blocked` (only Settings changes it). `ask: true` shows the system prompt where the system allows one.
 *   An app that never declared the permission (iOS `NSMicrophoneUsageDescription`, Android `android.permission.RECORD_AUDIO`
 *   in the merged manifest: the config plugin writes both when `microphone` is opted in) is answered `not-declared`,
 *   never prompted (the system would terminate or refuse).
 * - `start(request)`: records the microphone to a new file in the runtime's AstryxFiles cache
 *   (`<caches>/AstryxFiles/<namespace>/recording-<id>.m4a`), AAC in an MPEG-4 container (`audio/mp4`). One recording at a
 *   time per process (`busy`). No duration or size cap: it records until `stop`, `cancel`, the app leaving the
 *   foreground, or the disk filling (`no-space`, the file kept up to there).
 * - `pause` / `resume` / `stop` / `cancel` name the recording by `recordingId`. `stop` finishes the file and answers its
 *   `uri`, `durationMs`, `contentType` and `size`; after a recording ended on its own (the app left the foreground, the
 *   disk filled) `stop` answers that same file. `cancel` stops and deletes the file.
 * - `onLevel`: the input level about every `levelIntervalMs` while recording (0 turns it off), timed natively — no
 *   JavaScript polling. `level` and `peak` are 0–1 over −50 dBFS…0 dBFS (average and peak power; at or below −50 dBFS
 *   is 0), `db` the average power in dBFS.
 * - `onState`: each change — `paused` with `interruption` (a call, Siri, another app took the input; it stays paused when
 *   the interruption ends, with `interruption-ended`, and the app may resume: `resume` reactivates the session the
 *   system deactivated), `route` (the input changed: a headset in
 *   or out; it keeps recording), `background` (the app left the foreground: the file is finished and kept, `stopped`),
 *   `no-space`, `media-services-reset` (iOS: the media server restarted; the file up to there is kept, `stopped`) and
 *   `error`. A stopped state carries the file's `uri`, `durationMs`, `contentType` and `size`.
 * - Session: iOS sets the shared AVAudioSession to PlayAndRecord (default to the speaker, Bluetooth input allowed) for
 *   the recording and puts back the category, mode and options it found when the recording ends, deactivating with
 *   notify-others. Android holds transient exclusive audio focus while recording and gives it back when it ends.
 * - Background: no background recording in revision 1 (no background-audio entitlement or microphone foreground
 *   service is asked for): leaving the foreground finishes the file and keeps it.
 * - A Preview project's runtime: served and self-gated (as the crash reports): its `permission` and `start` answer
 *   `not-allowed` (the microphone is the app's; no consent point in revision 1).
 *
 * Owner: @astryxdesign/react-native. Platforms: iOS, Android. Since: 2026-11-13.
 * Stability: exploration.
 *
 * What it carries: The first release: `permission`, `start`, `pause`, `resume`, `stop`, `cancel`, `onLevel`,
 * `onState`. Every method is optional (R3), takes one request object (R4) and resolves `{status: 'ok' | 'error',
 * reason, message}` (R5, R11). Reasons: `not-declared`, `not-granted` (start without a granted permission), `busy`,
 * `invalid-option`, `not-found` (no recording of that id), `invalid-state` (pause a paused recording, resume a
 * recording that is not paused, anything after it ended but `stop`), `no-input` (no microphone, or the system refused
 * to start the input), `no-space`, `io`, `no-activity` (Android: no activity to ask from), `unavailable` (the module
 * was torn down) and the common `not-allowed` and `error`.
 *
 * Version history: 1 — initial.
 */
import {TurboModuleRegistry} from 'react-native';
import type {CodegenTypes, TurboModule} from 'react-native';

export type RecorderPermissionRequest = {
  /** Show the system prompt where the system allows one (else only read the state). */
  ask: boolean;
};

export type RecorderPermissionResult = {
  /** `ok` or `error`. */
  status: string;
  /** For `ok`: `granted`, `undetermined`, `denied` or `blocked`. */
  state: string;
  /** Whether the device has a microphone (false when the system reports no input). */
  hasHardware: boolean;
  /** For `error`: `not-declared`, `busy` (a prompt is already showing), `no-activity` (Android), `not-allowed` or `error`. */
  reason: string;
  message: string;
};

export type RecorderStartRequest = {
  /** The caller's id for this recording (unique in the runtime): every later call and event names it. */
  recordingId: string;
  /**
   * `aac` (AAC in an MPEG-4 container, `audio/mp4`, `.m4a`) or, with feature `wav`, `wav` (16-bit linear PCM in a WAVE
   * file, `audio/wav`, `.wav`; `bitRate` is not read).
   */
  format: string;
  /** Hz (≥ 8000). */
  sampleRate: number;
  /** 1 or 2. */
  channels: number;
  /** The encoder's bits per second (≥ 8000). */
  bitRate: number;
  /** How often `onLevel` fires while recording, in ms (≥ 16), or 0 for no levels. */
  levelIntervalMs: number;
};

export type RecorderStartResult = {
  status: string;
  reason: string;
  message: string;
  /** The file being written (`file://`), '' unless `ok`. */
  uri: string;
  /** `audio/mp4` or `audio/wav`, '' unless `ok`. */
  contentType: string;
  /** The input in use (`iPhone Microphone`, a headset's name), '' when unknown. */
  input: string;
};

export type RecorderIdRequest = {recordingId: string};

export type RecorderResult = {
  status: string;
  reason: string;
  message: string;
};

export type RecorderStopResult = {
  status: string;
  reason: string;
  message: string;
  /** The finished file (`file://`), '' unless `ok`. */
  uri: string;
  /** Its length in ms (recorded time, pauses left out). */
  durationMs: number;
  /** `audio/mp4` or `audio/wav`. */
  contentType: string;
  /** The file's size in bytes. */
  size: number;
};

export type RecorderLevelEvent = {
  recordingId: string;
  /** Average power, 0–1 over −50…0 dBFS. */
  level: number;
  /** Peak power, 0–1 over −50…0 dBFS. */
  peak: number;
  /** Average power in dBFS (−160 for silence). */
  db: number;
  /** Recorded time so far, ms. */
  durationMs: number;
};

export type RecorderStateEvent = {
  recordingId: string;
  /** `recording`, `paused`, `stopped` or `error`. */
  state: string;
  /** Why it changed on its own: `interruption`, `interruption-ended`, `route`, `background`, `no-space`, `media-services-reset`, `error`, or ''. */
  reason: string;
  message: string;
  /** Recorded time so far, ms. */
  durationMs: number;
  /** The input in use, '' when unknown. */
  input: string;
  /** For `stopped`: the finished file, else ''. */
  uri: string;
  /** For `stopped`: `audio/mp4` or `audio/wav`, else ''. */
  contentType: string;
  /** For `stopped`: the file's size in bytes, else 0. */
  size: number;
};

export interface Spec extends TurboModule {
  /** Spec evolution rules (README): this module's behaviour revision (see the history above). */
  getConstants(): {version: number};
  permission?(
    request: RecorderPermissionRequest,
  ): Promise<RecorderPermissionResult>;
  start?(request: RecorderStartRequest): Promise<RecorderStartResult>;
  pause?(request: RecorderIdRequest): Promise<RecorderResult>;
  resume?(request: RecorderIdRequest): Promise<RecorderResult>;
  stop?(request: RecorderIdRequest): Promise<RecorderStopResult>;
  cancel?(request: RecorderIdRequest): Promise<RecorderResult>;
  readonly onLevel: CodegenTypes.EventEmitter<RecorderLevelEvent>;
  readonly onState: CodegenTypes.EventEmitter<RecorderStateEvent>;
}

/** This module's behaviour revision, `getConstants().version`: the latest entry of the version history above (contracts.json reads it). */
export const REVISION = 1;

export default TurboModuleRegistry.get<Spec>('AstryxAudioRecorder');
