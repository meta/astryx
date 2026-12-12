// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The media package's native handles: registered with core's handle registry under `media` (so core's `/testing`
 * `setNativeForTesting` / `mockPlatform` reach them) and read back with any testing override laid over them.
 */
import type React from 'react';
import type {HostComponent} from 'react-native';
import {capabilityHandles, registerCapabilityHandles} from '../host';
import {native} from './native';
import type {NativeProps as VideoViewNativeProps} from '../specs/media/AstryxVideoViewNativeComponent';
import type {Spec as AudioSpec} from '../specs/media/NativeAstryxAudio';

export interface NativeVideoViewCommands {
  startPictureInPicture(
    viewRef: React.ElementRef<HostComponent<VideoViewNativeProps>>,
  ): void;
  stopPictureInPicture(
    viewRef: React.ElementRef<HostComponent<VideoViewNativeProps>>,
  ): void;
}

export interface MediaHandles {
  /** The audio TurboModule (iOS AVPlayer and AVAudioSession; Android Media3 with a MediaSession service). */
  readonly audio?: AudioSpec | null;
  /** The video view (AVPlayerLayer / Media3 PlayerView) and its picture-in-picture commands. */
  readonly VideoView?: HostComponent<VideoViewNativeProps> | null;
  readonly VideoViewCommands?: NativeVideoViewCommands | null;
}

registerCapabilityHandles('media', native as Readonly<Record<string, unknown>>);

/** This package's handles, with core's testing override laid over them. */
export function mediaHandles(): MediaHandles {
  return capabilityHandles<MediaHandles>('media');
}
