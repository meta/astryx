// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `@astryxdesign/react-native/media`: audio playback (`AstryxAudio`) and the video view (`NativeVideoView`)
 * with picture in picture. Opting its native code in (the config plugin's `capabilities`, or the Podfile helper and the Gradle property) adds the media session service, the
 * picture-in-picture activity and the foreground-service permissions on Android, and AVFoundation/AVKit/MediaPlayer on
 * iOS; its types live in core (`@astryxdesign/react-native`), and the library reaches it through
 * `AstryxPlatform.capability('media')`.
 */
export {AstryxAudio} from './audio';
export {
  isNativeVideoViewAvailable,
  isVideoViewAvailable,
  NativeVideoView,
} from './video';
/** @deprecated Use `NativeVideoView` (the view's name since the `Native*` rename). Removed in 0.2.0. */
export {NativeVideoView as VideoView} from './video';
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
  AudioPlayerHandle,
  AudioPlayerOptions,
  MediaNowPlaying,
  MediaPlayer,
  MediaPlayerOptions,
  MediaQueue,
  MediaRepeatMode,
  MediaSource,
  AudioSource,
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
import {
  isNativeVideoViewAvailable,
  isVideoViewAvailable,
  NativeVideoView,
} from './video';
import type {MediaCapabilityModule} from '../index';

export default {
  AstryxAudio,
  NativeVideoView,
  VideoView: NativeVideoView,
  isNativeVideoViewAvailable,
  isVideoViewAvailable,
} satisfies MediaCapabilityModule;
