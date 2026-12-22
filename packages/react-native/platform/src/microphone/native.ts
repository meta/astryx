// Copyright (c) Meta Platforms, Inc. and affiliates.

// The microphone package's native handles everywhere without them (web, Jest without a binary): none. The iOS and
// Android files pick the codegen spec.
import type {MicrophoneHandles} from './handles';

export const native: MicrophoneHandles = {audioRecorder: null};
