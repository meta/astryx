// Copyright (c) Meta Platforms, Inc. and affiliates.

// The microphone package's native handles on Android: the recorder module.
import audioRecorder from '../specs/microphone/NativeAstryxAudioRecorder';
import type {MicrophoneHandles} from './handles';

export const native: MicrophoneHandles = {audioRecorder: audioRecorder ?? null};
