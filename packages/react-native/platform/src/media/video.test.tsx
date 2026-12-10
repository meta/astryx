// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The media engine's video view over AstryxVideoView (stage 2): the props it forwards, its ref's
 * picture-in-picture commands, its events, and the engine set's video probes (the view registered and the audio module
 * present).
 */
import React from 'react';
import {Text} from 'react-native';
import type {HostComponent} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {NativeVideoViewHandle} from '../index';
import {resetPlatformForTesting, setNativeForTesting} from '../testing/index';
import {setViewRegisteredForTesting} from '../testing/index';
import type {NativeProps} from '../specs/media/AstryxVideoViewNativeComponent';
import {NATIVE_VIDEO_VIEW_NAME} from '../host';
import {openAudio, setAudioModuleForTesting} from './audio';
import type {Spec as AudioSpec} from '../specs/media/NativeAstryxAudio';
import {
  createNativeVideoView,
  isVideoViewAvailable,
  NativeVideoView as PlatformVideoView,
} from './video';

const HOST = 'AstryxVideoView' as unknown as HostComponent<NativeProps>;

afterEach(() => {
  jest.restoreAllMocks();
  setAudioModuleForTesting(undefined);
});

/** A version-3 audio module that records its calls, and a player opened on it. */
function openPlayer(overrides: Partial<AudioSpec> = {}) {
  const calls: Array<[string, unknown]> = [];
  const module = {
    getConstants: () => ({version: 3}),
    open: async () => ({ok: true, reason: '', message: ''}),
    play: () => undefined,
    pause: () => undefined,
    seek: () => undefined,
    setRate: () => undefined,
    setVolume: (request: unknown) => calls.push(['setVolume', request]),
    setMuted: (request: unknown) => calls.push(['setMuted', request]),
    setLooping: (request: unknown) => calls.push(['setLooping', request]),
    close: () => undefined,
    onState: () => ({remove: () => undefined}),
    ...overrides,
  } as unknown as AudioSpec;
  const result = openAudio(
    {uri: 'file:///a.mp4'},
    {hasVideo: true},
    undefined,
    module,
  );
  if (!result.ok) throw new Error('no player');
  return {player: result.player, calls};
}

describe('video view', () => {
  it('forwards the player, resize mode and picture-in-picture props; hides the picture from accessibility', () => {
    const commands = {
      startPictureInPicture: jest.fn(),
      stopPictureInPicture: jest.fn(),
    };
    const VideoView = createNativeVideoView(HOST, commands);
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <VideoView
          playerId="audio-3"
          resizeMode="cover"
          startsPictureInPictureAutomatically
          testID="v"
        />,
      );
    });
    act(() => {
      tree.update(
        <VideoView
          playerId="audio-3"
          resizeMode="cover"
          startsPictureInPictureAutomatically
          testID="v"
        />,
      );
    });
    const host = tree.root.findByType(HOST as unknown as React.ElementType);
    expect(host.props).toMatchObject({
      playerId: 'audio-3',
      resizeMode: 'cover',
      allowsPictureInPicture: true,
      startsPictureInPictureAutomatically: true,
      accessibilityElementsHidden: true,
      importantForAccessibility: 'no-hide-descendants',
      testID: 'v',
    });
  });

  it('forwards linear playback and the fullscreen flag (off by default) and maps the fullscreen request event', () => {
    const VideoView = createNativeVideoView(HOST, {
      startPictureInPicture: jest.fn(),
      stopPictureInPicture: jest.fn(),
    });
    const onFullscreenRequest = jest.fn();
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(<VideoView playerId="p" />);
    });
    expect(
      tree.root.findByType(HOST as unknown as React.ElementType).props,
    ).toMatchObject({requiresLinearPlayback: false, isFullscreen: false});
    act(() => {
      tree.update(
        <VideoView
          playerId="p"
          requiresLinearPlayback
          isFullscreen
          onFullscreenRequest={onFullscreenRequest}
        />,
      );
    });
    const host = tree.root.findByType(HOST as unknown as React.ElementType);
    expect(host.props).toMatchObject({
      requiresLinearPlayback: true,
      isFullscreen: true,
    });
    act(() =>
      host.props.onFullscreenRequest({nativeEvent: {isFullscreen: false}}),
    );
    expect(onFullscreenRequest).toHaveBeenCalledWith({isFullscreen: false});
  });

  it("volume, isMuted and isLooping are the player's: a set prop reaches the player it renders when it changes or the player changes, an unset prop leaves it alone, and nothing crosses to the host view", () => {
    const {player, calls} = openPlayer();
    const second = openPlayer();
    const VideoView = createNativeVideoView(HOST, {
      startPictureInPicture: jest.fn(),
      stopPictureInPicture: jest.fn(),
    });
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <VideoView playerId={player.id} isMuted volume={0.5} />,
      );
    });
    expect(calls).toEqual([
      ['setVolume', {playerId: player.id, volume: 0.5}],
      ['setMuted', {playerId: player.id, isMuted: true}],
    ]);
    const hostProps = tree.root.findByType(
      HOST as unknown as React.ElementType,
    ).props;
    expect(hostProps).not.toHaveProperty('volume');
    expect(hostProps).not.toHaveProperty('isMuted');
    expect(hostProps).not.toHaveProperty('isLooping');
    // A re-render with the same values applies nothing again; a change applies once; a prop that goes unset is not undone.
    act(() =>
      tree.update(<VideoView playerId={player.id} isMuted volume={0.5} />),
    );
    expect(calls).toHaveLength(2);
    act(() =>
      tree.update(
        <VideoView
          playerId={player.id}
          isMuted={false}
          volume={0.5}
          isLooping
        />,
      ),
    );
    expect(calls.slice(2)).toEqual([
      ['setMuted', {playerId: player.id, isMuted: false}],
      ['setLooping', {playerId: player.id, isLooping: true}],
    ]);
    act(() => tree.update(<VideoView playerId={player.id} />));
    expect(calls).toHaveLength(4);
    // Another player: the set props follow the view to it.
    act(() => tree.update(<VideoView playerId={second.player.id} isMuted />));
    expect(second.calls).toEqual([
      ['setMuted', {playerId: second.player.id, isMuted: true}],
    ]);
    // A player this runtime did not open (or one released): nothing to apply, no throw.
    act(() =>
      tree.update(
        <VideoView playerId="audio-elsewhere-1" isMuted volume={1} isLooping />,
      ),
    );
    player.release();
    act(() => tree.update(<VideoView playerId={player.id} isMuted={false} />));
    expect(calls).toHaveLength(4);
    act(() => tree.unmount());
  });

  it('controls: none (the bare picture, hidden from accessibility) by default; system shows the platform controls', () => {
    const VideoView = createNativeVideoView(HOST, {
      startPictureInPicture: jest.fn(),
      stopPictureInPicture: jest.fn(),
    });
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(<VideoView playerId="audio-3" />);
    });
    expect(
      tree.root.findByType(HOST as unknown as React.ElementType).props,
    ).toMatchObject({controls: 'none', accessibilityElementsHidden: true});
    act(() => tree.update(<VideoView playerId="audio-3" controls="system" />));
    expect(
      tree.root.findByType(HOST as unknown as React.ElementType).props,
    ).toMatchObject({
      controls: 'system',
      accessibilityElementsHidden: false,
      importantForAccessibility: 'auto',
    });
  });

  it('its ref starts and stops picture in picture through the view commands; events arrive as plain objects', () => {
    const commands = {
      startPictureInPicture: jest.fn(),
      stopPictureInPicture: jest.fn(),
    };
    const VideoView = createNativeVideoView(HOST, commands);
    const handle = React.createRef<NativeVideoViewHandle>();
    const onPictureInPictureChange = jest.fn();
    const onVideoSize = jest.fn();
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <VideoView
          playerId="audio-3"
          ref={handle}
          onPictureInPictureChange={onPictureInPictureChange}
          onVideoSize={onVideoSize}
        />,
        {createNodeMock: () => ({})},
      );
    });
    handle.current?.startPictureInPicture();
    handle.current?.stopPictureInPicture();
    expect(commands.startPictureInPicture).toHaveBeenCalledTimes(1);
    expect(commands.stopPictureInPicture).toHaveBeenCalledTimes(1);
    const host = tree.root.findByType(HOST as unknown as React.ElementType);
    act(() =>
      host.props.onPictureInPictureChange({
        nativeEvent: {supported: true, active: true, possible: true},
      }),
    );
    act(() => host.props.onVideoSize({nativeEvent: {width: 640, height: 360}}));
    // The D8 names, with the wire names beside them until 0.2.0.
    expect(onPictureInPictureChange).toHaveBeenCalledWith({
      isSupported: true,
      isActive: true,
      isPossible: true,
      supported: true,
      active: true,
      possible: true,
    });
    expect(onVideoSize).toHaveBeenCalledWith({width: 640, height: 360});
  });

  it('NativeVideoView without its native view renders its fallback and reports no-native-view once (the absent-view contract)', () => {
    setNativeForTesting({VideoView: null, VideoViewCommands: null});
    setViewRegisteredForTesting(NATIVE_VIDEO_VIEW_NAME, false);
    const onError = jest.fn();
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <PlatformVideoView
          playerId="audio-3"
          onError={onError}
          fallback={<Text>no video</Text>}
        />,
      );
    });
    expect(tree.root.findByType(Text).props.children).toBe('no video');
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError).toHaveBeenCalledWith({
      ok: false,
      reason: 'no-native-view',
      message: expect.any(String),
    });
    act(() =>
      tree.update(<PlatformVideoView playerId="audio-3" onError={onError} />),
    );
    expect(onError).toHaveBeenCalledTimes(1);
    expect(tree.toJSON()).toBeNull();
    act(() => tree.unmount());
    resetPlatformForTesting();
  });

  it('VideoView and isVideoViewAvailable: the view with its commands and the registration; nothing without them', () => {
    const commands = {
      startPictureInPicture: jest.fn(),
      stopPictureInPicture: jest.fn(),
    };
    setNativeForTesting({VideoView: HOST, VideoViewCommands: commands});
    setViewRegisteredForTesting(NATIVE_VIDEO_VIEW_NAME, true);
    expect(isVideoViewAvailable()).toBe(true);
    setViewRegisteredForTesting(NATIVE_VIDEO_VIEW_NAME, false);
    expect(isVideoViewAvailable()).toBe(false);
    setNativeForTesting({VideoView: HOST, VideoViewCommands: null});
    setViewRegisteredForTesting(NATIVE_VIDEO_VIEW_NAME, true);
    expect(isVideoViewAvailable()).toBe(false);
    resetPlatformForTesting();
  });

  it('the media entry keeps the pre-rename name: `VideoView` is `NativeVideoView` (named and on the capability object) until 0.2.0', () => {
    // An app that read `require('…/media').VideoView` (the name before the Native* rename) mounted nothing at all.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const entry = require('./index') as typeof import('./index');
    expect(entry.VideoView).toBe(entry.NativeVideoView);
    expect(entry.default.VideoView).toBe(entry.NativeVideoView);
    expect(entry.default.NativeVideoView).toBe(entry.NativeVideoView);
  });
});
