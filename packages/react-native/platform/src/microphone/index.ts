// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `@astryxdesign/react-native/microphone`: `AstryxAudioRecorder`, the microphone recorded to a file with live levels, pause
 * and resume (iOS AVAudioRecorder, Android MediaRecorder). Its native code is opted in per app (`microphone`: the config
 * plugin then writes iOS `NSMicrophoneUsageDescription` and Android `RECORD_AUDIO`); its types live in core
 * (`@astryxdesign/react-native`), and the library reaches it through `AstryxPlatform.capability('microphone')`.
 */
export {AstryxAudioRecorder} from './recorder';
export type {MicrophoneCapabilityModule} from '../index';
export type {
  AstryxAudioRecorderApi,
  AudioRecorderFailure,
  AudioRecorderPermission,
  AudioRecorderPermissionResult,
  AudioRecorderReason,
  AudioRecording,
  AudioRecordingChangeReason,
  AudioRecordingFile,
  AudioRecordingFormat,
  AudioRecordingLevel,
  AudioRecordingOptions,
  AudioRecordingPreset,
  AudioRecordingResult,
  AudioRecordingStartResult,
  AudioRecordingState,
  AudioRecordingStatus,
  AudioRecordingStopResult,
} from '../index';

// The whole entry, checked against core's `MicrophoneCapabilityModule` (what `AstryxPlatform.capability('microphone')` answers).
import {AstryxAudioRecorder} from './recorder';
import type {MicrophoneCapabilityModule} from '../index';

export default {AstryxAudioRecorder} satisfies MicrophoneCapabilityModule;
