// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `NativeVideoView`: the platform's video view over AstryxVideoView (the media work, stage 2), which the library's
 * `VideoView` composes (the `Native*` prefix keeps the two apart). Exploration-only.
 *
 * The view renders the AstryxAudio player named by `playerId` (opened with `video: true`): iOS an AVPlayerLayer with
 * AVPictureInPictureController, Android Media3's PlayerView with the activity's picture in picture. Its ref offers
 * startPictureInPicture / stopPictureInPicture (Android has no programmatic stop: the person expands or closes the
 * window; `AstryxPlatformInfo.supports('media.stopPictureInPicture')`). `isNativeVideoViewAvailable()` is the probe
 * (the view's handles and `AstryxPlatform.isRegistered('AstryxVideoView')`).
 *
 * `volume`, `isMuted` and `isLooping` are the player's, not the picture's (round 3, H4): a prop that is set is applied to
 * the player through `AstryxAudio` (`player.setVolume` and friends, this runtime's players) when it changes or the view
 * takes another player, so the player's state shows it and a second view of the same player agrees; an unset prop
 * leaves the player alone. Nothing crosses to the native view for them.
 */
import React from 'react';
import type {HostComponent} from 'react-native';
import {AstryxPlatform} from '../index';
import type {NativeVideoViewHandle, NativeVideoViewProps} from '../index';
import {
  NATIVE_VIDEO_VIEW_NAME,
  registerTestingReset,
  useReportNoNativeView,
} from '../host';
import {openPlayerForId} from './audio';
import {mediaHandles, type NativeVideoViewCommands} from './handles';
import type {NativeProps} from '../specs/media/AstryxVideoViewNativeComponent';

/** The view over the host component and its commands. */
export function createNativeVideoView(
  Host: HostComponent<NativeProps>,
  commands: NativeVideoViewCommands,
): React.ComponentType<NativeVideoViewProps> {
  function NativeVideoViewHost({
    playerId,
    resizeMode = 'contain',
    controls = 'none',
    allowsPictureInPicture = true,
    startsPictureInPictureAutomatically = false,
    requiresLinearPlayback = false,
    isFullscreen = false,
    volume,
    isMuted,
    isLooping,
    onPictureInPictureChange,
    onVideoSize,
    onFullscreenRequest,
    ref,
    handleRef,
    style,
    testID,
  }: NativeVideoViewProps): React.JSX.Element {
    const host =
      React.useRef<React.ElementRef<HostComponent<NativeProps>>>(null);
    // The player's controls (see the file comment): applied when set, on a change or a new player; never undone.
    React.useEffect(() => {
      if (volume !== undefined) openPlayerForId(playerId)?.setVolume({volume});
    }, [playerId, volume]);
    React.useEffect(() => {
      if (isMuted !== undefined) openPlayerForId(playerId)?.setMuted({isMuted});
    }, [playerId, isMuted]);
    React.useEffect(() => {
      if (isLooping !== undefined)
        openPlayerForId(playerId)?.setLooping({isLooping});
    }, [playerId, isLooping]);
    // The handle comes through `ref` (React 19: a prop) or, until 0.2.0, `handleRef`.
    React.useImperativeHandle(
      ref ?? handleRef,
      (): NativeVideoViewHandle => ({
        startPictureInPicture: () => {
          if (host.current) commands.startPictureInPicture(host.current);
        },
        stopPictureInPicture: () => {
          if (host.current) commands.stopPictureInPicture(host.current);
        },
      }),
      [],
    );
    return (
      <Host
        ref={host}
        playerId={playerId}
        resizeMode={resizeMode}
        controls={controls}
        allowsPictureInPicture={allowsPictureInPicture}
        startsPictureInPictureAutomatically={
          startsPictureInPictureAutomatically
        }
        requiresLinearPlayback={requiresLinearPlayback}
        isFullscreen={isFullscreen}
        {...(onPictureInPictureChange
          ? {
              onPictureInPictureChange: event => {
                // The public names, with the wire names beside them until 0.2.0.
                const {supported, active, possible} = event.nativeEvent;
                onPictureInPictureChange({
                  isSupported: supported,
                  isActive: active,
                  isPossible: possible,
                  supported,
                  active,
                  possible,
                });
              },
            }
          : null)}
        {...(onVideoSize
          ? {
              onVideoSize: event =>
                onVideoSize({
                  width: event.nativeEvent.width,
                  height: event.nativeEvent.height,
                }),
            }
          : null)}
        {...(onFullscreenRequest
          ? {
              onFullscreenRequest: event =>
                onFullscreenRequest({
                  isFullscreen: event.nativeEvent.isFullscreen,
                }),
            }
          : null)}
        // The bare picture is decoration (the app's controls name what plays); the system controls are accessible.
        accessibilityElementsHidden={controls !== 'system'}
        importantForAccessibility={
          controls === 'system' ? 'auto' : 'no-hide-descendants'
        }
        {...(style !== undefined ? {style} : null)}
        {...(testID !== undefined ? {testID} : null)}
      />
    );
  }
  NativeVideoViewHost.displayName = 'NativeVideoView';
  return NativeVideoViewHost;
}

let ready: React.ComponentType<NativeVideoViewProps> | null | undefined;

/** Whether the native video view is linked here (`is<View>Available()`). */
export function isNativeVideoViewAvailable(): boolean {
  return (
    mediaHandles().VideoView != null &&
    mediaHandles().VideoViewCommands != null &&
    AstryxPlatform.isRegistered(NATIVE_VIDEO_VIEW_NAME)
  );
}

/** @deprecated Use `isNativeVideoViewAvailable()` (the probe follows the view's name). Removed in 0.2.0. */
export const isVideoViewAvailable = isNativeVideoViewAvailable;

/**
 * The native video view over this binary's host view: the picture of an `AstryxAudio` player by `playerId`,
 * fullscreen-ready, picture in picture. Where the view is absent (the web, Jest, an app without the package) it renders
 * `fallback` (nothing by default) and reports `onError({reason: 'no-native-view'})` once (the absent-view contract,
 * core's result.ts); `isNativeVideoViewAvailable()` says which.
 */
export function NativeVideoView(
  props: NativeVideoViewProps,
): React.JSX.Element | null {
  if (ready === undefined) {
    const Host = mediaHandles().VideoView ?? null;
    const commands = mediaHandles().VideoViewCommands ?? null;
    ready =
      Host === null || commands === null
        ? null
        : createNativeVideoView(Host, commands);
  }
  const Component = ready;
  const isAbsent = Component === null || !isNativeVideoViewAvailable();
  useReportNoNativeView(
    isAbsent,
    props.onError,
    'video view',
    undefined,
    'media',
  );
  if (isAbsent)
    return props.fallback === undefined ? null : <>{props.fallback}</>;
  return <Component {...props} />;
}

/** @internal Forgets the built component (tests swap the host); `/testing`'s `resetVideoViewForTesting` runs it. */
export function resetVideoViewForTesting(): void {
  ready = undefined;
}
registerTestingReset('VideoView', resetVideoViewForTesting);
