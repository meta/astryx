// Copyright (c) Meta Platforms, Inc. and affiliates.

// The media package's native handles on Android: the audio TurboModule and the video view with its commands.
import audio from '../specs/media/NativeAstryxAudio';
import VideoView, {
  Commands as VideoViewCommands,
} from '../specs/media/AstryxVideoViewNativeComponent';
import type {MediaHandles} from './handles';

export const native: MediaHandles = {
  audio: audio ?? null,
  VideoView,
  VideoViewCommands,
};
