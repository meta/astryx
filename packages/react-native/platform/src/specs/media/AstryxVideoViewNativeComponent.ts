// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for the video view (the media work, stage 2): ios/media/AstryxVideoView.mm (an AVPlayerLayer and
 * AVPictureInPictureController) and android/…/media/AstryxVideoView.kt (Media3's PlayerView and the activity's picture
 * in picture). The view plays nothing itself: it renders the AstryxAudio player named by `playerId` (opened with
 * `video: true`), so a second view (the library's fullscreen) shows the same player without restarting it.
 *
 * Views evolve through optional props (boundary v2); `isNativeVideoViewAvailable()` is the probe.
 *
 * Owner: @astryxdesign/react-native. Platforms: iOS, Android. Since: 2026-11-07. Stability:
 * exploration.
 * Version history: 1 — initial. Features (platform/contracts/features.json): linear-playback, fullscreen-request.
 */
import type * as React from 'react';
import {codegenNativeCommands, codegenNativeComponent} from 'react-native';
import type {CodegenTypes, HostComponent, ViewProps} from 'react-native';

export type VideoPictureInPictureEvent = Readonly<{
  /** The device and the host offer picture in picture at all (iOS isPictureInPictureSupported; Android the feature and the activity's declaration). */
  supported: boolean;
  /** Picture in picture is showing this view's player. */
  active: boolean;
  /** It can start now (iOS AVPictureInPictureController.isPictureInPicturePossible; Android: the activity allows it). */
  possible: boolean;
}>;

export type VideoSizeEvent = Readonly<{
  width: CodegenTypes.Double;
  height: CodegenTypes.Double;
}>;

/** The system controls' fullscreen button was pressed: `isFullscreen` is the state the person asked for. */
export type VideoFullscreenRequestEvent = Readonly<{isFullscreen: boolean}>;

export interface NativeProps extends ViewProps {
  /** The AstryxAudio player to render; '' renders nothing. */
  playerId?: CodegenTypes.WithDefault<string, ''>;
  /** `contain` letterboxes, `cover` fills and crops. */
  resizeMode?: CodegenTypes.WithDefault<'contain' | 'cover', 'contain'>;
  /**
   * `none`: the bare picture (the app draws its controls); `system`: the platform's own playback controls over it (iOS
   * AVPlayerViewController, with its picture-in-picture button; Android Media3 PlayerView's controller). An optional
   * prop: an older host ignores it and shows the bare picture.
   */
  controls?: CodegenTypes.WithDefault<'none' | 'system', 'none'>;
  /** Offer picture in picture for this view's player. */
  allowsPictureInPicture?: CodegenTypes.WithDefault<boolean, true>;
  /** Start picture in picture on its own when the app leaves while the player plays (iOS 14.2+; Android ignores it: `AstryxPlatformInfo.supports('media.autoPictureInPicture')` is false there). */
  startsPictureInPictureAutomatically?: CodegenTypes.WithDefault<
    boolean,
    false
  >;
  /**
   * Feature `linear-playback`: the system controls offer no seeking or skipping (iOS AVPlayerViewController's
   * requiresLinearPlayback; Android hides fast forward and rewind and locks the time bar).
   */
  requiresLinearPlayback?: CodegenTypes.WithDefault<boolean, false>;
  /**
   * Feature `fullscreen-request` (Android): this view is the app's fullscreen presentation of the player, so the system
   * controls' fullscreen button shows "exit". iOS ignores it (AVPlayerViewController presents its own fullscreen).
   */
  isFullscreen?: CodegenTypes.WithDefault<boolean, false>;
  onPictureInPictureChange?: CodegenTypes.DirectEventHandler<VideoPictureInPictureEvent>;
  /** Feature `fullscreen-request` (Android): the system controls' fullscreen button; the app presents or leaves fullscreen. */
  onFullscreenRequest?: CodegenTypes.DirectEventHandler<VideoFullscreenRequestEvent>;
  /** The video's natural size once known (for an aspect ratio). */
  onVideoSize?: CodegenTypes.DirectEventHandler<VideoSizeEvent>;
}

type NativeVideoViewType = HostComponent<NativeProps>;

interface NativeCommands {
  startPictureInPicture: (
    viewRef: React.ElementRef<NativeVideoViewType>,
  ) => void;
  stopPictureInPicture: (
    viewRef: React.ElementRef<NativeVideoViewType>,
  ) => void;
}

export const Commands: NativeCommands = codegenNativeCommands<NativeCommands>({
  supportedCommands: ['startPictureInPicture', 'stopPictureInPicture'],
});

/** This view's behaviour revision: the latest entry of the version history above (contracts.json reads it; the native revision tables agree). */
export const REVISION = 1;

export default codegenNativeComponent<NativeProps>(
  'AstryxVideoView',
) as NativeVideoViewType;
