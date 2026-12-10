// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The microphone package's native handles: registered with core's handle registry under `microphone` (so core's
 * `/testing` `mockPlatform` reaches them) and read back with any testing override laid over them.
 */
import {capabilityHandles, registerCapabilityHandles} from '../host';
import {native} from './native';
import type {Spec as AudioRecorderSpec} from '../specs/microphone/NativeAstryxAudioRecorder';

export interface MicrophoneHandles {
  /** The recorder module (iOS AVAudioRecorder, Android MediaRecorder): `AstryxAudioRecorder`. */
  readonly audioRecorder?: AudioRecorderSpec | null;
}

registerCapabilityHandles(
  'microphone',
  native as Readonly<Record<string, unknown>>,
);

/** This package's handles, with core's testing override laid over them. */
export function microphoneHandles(): MicrophoneHandles {
  return capabilityHandles<MicrophoneHandles>('microphone');
}
