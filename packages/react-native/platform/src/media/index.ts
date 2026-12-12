// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `@astryxdesign/react-native/media`: audio playback (`AstryxAudio`) and the video view (`NativeVideoView`)
 * with picture in picture. Opting its native code in (the config plugin's `capabilities`, or the Podfile helper and the Gradle property) adds the media session service, the
 * picture-in-picture activity and the foreground-service permissions on Android, and AVFoundation/AVKit/MediaPlayer on
 * iOS; its types live in core (`@astryxdesign/react-native`), and the library reaches it through
 * `AstryxPlatform.capability('media')`.
 */
export {AstryxAudio} from './audio';
export {isNativeVideoViewAvailable, NativeVideoView} from './video';
export type {MediaCapabilityModule} from '../index';
export type {
  AstryxAudioApi,
  AudioInterruptionMode,
  AudioMode,
  AudioOutput,
  AudioOutputKind,
  AudioSessionEvent,
  AudioLevelsAbortSignal,
  AudioLevelsBytesSource,
  AudioLevelsOptions,
  AudioLevelsProgress,
  AudioLevelsReason,
  AudioLevelsResult,
  MediaNowPlaying,
  MediaPlayer,
  MediaPlayerOptions,
  MediaQueue,
  MediaRepeatMode,
  MediaSource,
  MediaErrorReason,
  MediaPauseReason,
  MediaState,
  MediaStatus,
  NativeVideoViewHandle,
  NativeVideoViewProps,
  OpenAudioResult,
  PictureInPictureState,
} from '../index';

// The whole entry, checked against core's `MediaCapabilityModule` (what `AstryxPlatform.capability('media')` answers).
import {AstryxAudio} from './audio';
import {isNativeVideoViewAvailable, NativeVideoView} from './video';
import type {MediaCapabilityModule} from '../index';

export default {
  AstryxAudio,
  NativeVideoView,
  isNativeVideoViewAvailable,
} satisfies MediaCapabilityModule;
