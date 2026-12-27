// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `useVideoPlayer(source, options)`: an app's video controller, headless. The player is the
 * platform's `AstryxAudio` (opened with `video`); the library's `VideoView` renders it — inline, and in fullscreen — and the controller
 * owns what spans views: the playback a MediaPlayerControls has (so MediaScrubber, PlaybackRateMenu and the media
 * IconButtons wire to it as to an audio player), fullscreen (`isFullscreen`, `enterFullscreen`, `exitFullscreen`) and
 * picture in picture (`pictureInPicture`, `enterPictureInPicture`, `exitPictureInPicture`). It draws nothing: the
 * controls are the app's composition (the "Video player" pattern in VideoView's examples). Without the platform's video
 * view (Jest, the web, an app without the media package, a host built before video) it reports `status: 'unavailable'`
 * and VideoView draws the poster alone.
 *
 * Picture in picture starts from the view showing the player: iOS the system's floating window; Android a small
 * activity of the platform package's that takes the player and shrinks into the window (the app's own activity is left
 * alone). Fullscreen is VideoView's Modal (above the app's native bars) showing the same player.
 */
import React from 'react';
import type {
  MediaPlayerOptions,
  MediaSource,
  NativeVideoViewHandle,
  NativeVideoViewProps,
  PictureInPictureState,
} from '../../../platform/src/index';
import {usePlatformEnabled} from '../capabilities/context';
import {nativeAudio, nativeVideoView} from './native';
import {useMediaPlayer} from './useAudioPlayer';
import type {MediaPlayerControls} from './types';
import {reportUnknownProps} from '../../../platform/src/warnings';

/** What a VideoView reports to its controller (library-internal wiring, not for apps). */
export interface VideoViewBinding {
  /** The platform's id for the player, once open. */
  readonly playerId: string | null;
  /** The platform's video view, or null without video here. */
  readonly NativeView: React.ComponentType<NativeVideoViewProps> | null;
  /** The view showing the player now registers its handle. */
  register(handle: NativeVideoViewHandle): void;
  /** A view lets go of its handle (ignored when another view has registered since). */
  unregister(handle: NativeVideoViewHandle): void;
  reportPictureInPicture(state: PictureInPictureState): void;
  reportSize(size: {width: number; height: number}): void;
}

export interface VideoPlayerControls extends MediaPlayerControls {
  /** Picture in picture can work here (the view still reports whether this device has it: `pictureInPicture.supported`). */
  readonly supportsPictureInPicture: boolean;
  /** Picture in picture's state for the view showing the player (`supported` unknown until a view reports). */
  readonly pictureInPicture: PictureInPictureState;
  enterPictureInPicture(): void;
  /** iOS only: Android has no call to leave it (the person expands or closes the window). */
  exitPictureInPicture(): void;
  /** The player fills the screen (VideoView presents it in a Modal). */
  readonly isFullscreen: boolean;
  enterFullscreen(): void;
  exitFullscreen(): void;
  /** The video's width over its height once it reports its size, else null. */
  readonly naturalAspectRatio: number | null;
  /** The source's title ('' without one): the view's accessible name. */
  readonly title: string;
  /** For VideoView. */
  readonly view: VideoViewBinding;
}

const NO_PIP: PictureInPictureState = {
  isActive: false,
  isPossible: false,
};

/** The platform's video view in this subtree, or null (platform off, no media package, or its view is not registered here). */
export function useNativeVideoView(): React.ComponentType<NativeVideoViewProps> | null {
  const isPlatformEnabled = usePlatformEnabled();
  return React.useMemo(
    () => (isPlatformEnabled ? nativeVideoView() : null),
    [isPlatformEnabled],
  );
}

export function useVideoPlayer(
  source: MediaSource | null,
  options: Omit<MediaPlayerOptions, 'hasVideo' | 'video'> = {},
): VideoPlayerControls {
  // Before useMediaPlayer rebuilds the options from the names it reads.
  if (__DEV__) {
    reportUnknownProps('useVideoPlayer', options);
  }
  const NativeView = useNativeVideoView();
  // A video needs both the player and the view: without the view there is no picture, so nothing opens.
  const audio = React.useMemo(
    () => (NativeView ? nativeAudio() : null),
    [NativeView],
  );
  // A video stays in the foreground and off the Now Playing card unless the caller says otherwise.
  const {
    allowsBackground: givenBackground,
    showsNowPlaying: givenNowPlaying,
    ...rest
  } = options as MediaPlayerOptions;
  let allowsBackground = givenBackground;
  let showsNowPlaying = givenNowPlaying;
  const {playerId, ...controls} = useMediaPlayer(audio, source, {
    ...rest,
    allowsBackground: allowsBackground ?? false,
    showsNowPlaying: showsNowPlaying ?? false,
    hasVideo: true,
  });
  const [isFullscreen, setFullscreen] = React.useState(false);
  const [pictureInPicture, setPictureInPicture] =
    React.useState<PictureInPictureState>(NO_PIP);
  const [naturalAspectRatio, setNaturalAspectRatio] = React.useState<
    number | null
  >(null);
  const handle = React.useRef<NativeVideoViewHandle | null>(null);

  const view = React.useMemo<VideoViewBinding>(
    () => ({
      playerId,
      NativeView,
      register: next => {
        handle.current = next;
      },
      unregister: previous => {
        if (handle.current === previous) {
          handle.current = null;
        }
      },
      reportPictureInPicture: next =>
        setPictureInPicture(current =>
          current.isActive === next.isActive &&
          current.isPossible === next.isPossible &&
          current.isSupported === next.isSupported
            ? current
            : next,
        ),
      reportSize: size =>
        setNaturalAspectRatio(
          size.height > 0 ? size.width / size.height : null,
        ),
    }),
    [playerId, NativeView],
  );
  const enterPictureInPicture = React.useCallback(
    () => handle.current?.startPictureInPicture(),
    [],
  );
  const exitPictureInPicture = React.useCallback(
    () => handle.current?.stopPictureInPicture(),
    [],
  );
  const enterFullscreen = React.useCallback(() => setFullscreen(true), []);
  const exitFullscreen = React.useCallback(() => setFullscreen(false), []);

  return {
    ...controls,
    // Picture in picture is the video view's feature (the view still reports whether this device has it).
    supportsPictureInPicture: NativeView !== null,
    pictureInPicture,
    enterPictureInPicture,
    exitPictureInPicture,
    isFullscreen,
    enterFullscreen,
    exitFullscreen,
    naturalAspectRatio,
    title: source?.title ?? '',
    view,
  };
}
