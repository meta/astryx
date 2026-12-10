// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * CameraView's JS side: the simulated camera where the native view is not registered (Jest's default), forced
 * simulation, the native view's props and events on iOS (ready, unavailable → simulated, denied), photo requests and
 * their results, focus, and the permission (the view reads it and never asks). Render-model facts with a mocked native registry and mocked
 * commands; what the camera shows and captures is device evidence this file cannot give.
 */
import React from 'react';
import {PermissionsAndroid, Platform, UIManager} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {CameraView, isCameraViewAvailable} from './index';
import type {
  AstryxFailure,
  CameraCapabilities,
  CameraReason,
  CameraStatus,
  CameraViewHandle,
} from '../index';
import {CameraSimulation} from '../simulation/index';
import {AstryxPermissions} from '../index';
import {
  CAMERA_VIEW_COMPONENT_NAME,
  mockPlatform,
  resetPlatformRegistryForTesting,
  scriptPermission,
} from '../testing/index';
import {Commands} from '../specs/camera/AstryxCameraViewNativeComponent';
import {resetContractFeatureWarningsForTesting} from '../revisionEpoch';

const SIMULATED_CAPABILITIES = CameraSimulation.CAPABILITIES;
const SIMULATED_PHOTO_SIZE = CameraSimulation.PHOTO_SIZE;
const simulatedScene = CameraSimulation.scene;
const simulatedScale = CameraSimulation.scale;
type CameraError = AstryxFailure<CameraReason>;

// The preset's UIManager.hasViewManagerConfig is already a mock (spyOn would return it and restore nothing), so the
// registry is swapped and put back by hand, as the project host's test does.
const manager = UIManager as {hasViewManagerConfig: (name: string) => boolean};
const original = manager.hasViewManagerConfig;
const mounted: renderer.ReactTestRenderer[] = [];
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  jest.restoreAllMocks();
  manager.hasViewManagerConfig = original;
  resetPlatformRegistryForTesting();
});

function mount(node: React.ReactElement) {
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(node);
  });
  mounted.push(tree);
  return tree;
}
const registerCamera = () => {
  manager.hasViewManagerConfig = name => name === CAMERA_VIEW_COMPONENT_NAME;
  resetPlatformRegistryForTesting();
};
const nativeHost = (tree: renderer.ReactTestRenderer) =>
  tree.root.findAll(node => String(node.type) === CAMERA_VIEW_COMPONENT_NAME);
const simulated = (tree: renderer.ReactTestRenderer) =>
  tree.root.findAll(
    node =>
      node.props.testID === 'camera-simulated-viewfinder' &&
      typeof node.type === 'string',
  );
const stateEvent = (overrides: Record<string, unknown>) => ({
  nativeEvent: {
    state: 'ready',
    message: '',
    minZoom: 0.5,
    maxZoom: 15,
    hasFlash: true,
    hasTorch: true,
    hasUltraWide: true,
    ...overrides,
  },
});

test('without the native view: the simulated camera, ready at once with three lenses', () => {
  expect(isCameraViewAvailable()).toBe(false);
  const ready: CameraCapabilities[] = [];
  const statuses: CameraStatus[] = [];
  const tree = mount(
    <CameraView
      onReady={caps => ready.push(caps)}
      onStatusChange={({status}) => statuses.push(status)}
    />,
  );
  expect(nativeHost(tree)).toHaveLength(0);
  expect(simulated(tree)).toHaveLength(1);
  expect(ready).toEqual([SIMULATED_CAPABILITIES]);
  expect(statuses).toEqual(['simulated']);
});

test('a simulated photo is a generated placeholder of the scene shown, and the scene moves on', async () => {
  const ref = React.createRef<CameraViewHandle>();
  const tree = mount(
    <CameraView ref={ref} simulation={{seed: 'demo'}} facing="front" />,
  );
  const art = () =>
    tree.root.findAll(
      node =>
        node.props.seed !== undefined &&
        node.props.testID === undefined &&
        typeof node.type !== 'string',
    )[0]!.props.seed;
  expect(art()).toBe(simulatedScene('demo', 'front', 0));
  let photo: Awaited<ReturnType<CameraViewHandle['takePhoto']>> | undefined;
  await act(async () => {
    photo = await ref.current!.takePhoto();
  });
  expect(photo).toMatchObject({
    ok: true,
    photo: {
      uri: null,
      isSimulated: true,
      simulated: {seed: 'demo-front-0'},
      seed: 'demo-front-0',
      facing: 'front',
      ...SIMULATED_PHOTO_SIZE,
    },
  });
  expect(art()).toBe(simulatedScene('demo', 'front', 1));
});

test('simulation.isEnabled draws the simulated camera even where the native view exists', () => {
  registerCamera();
  const tree = mount(<CameraView simulation={{isEnabled: true}} />);
  expect(nativeHost(tree)).toHaveLength(0);
  expect(simulated(tree)).toHaveLength(1);
});

test('iOS: the native view gets the props; ready reports the device range', () => {
  registerCamera();
  expect(Platform.OS).toBe('ios');
  const ready: CameraCapabilities[] = [];
  const tree = mount(
    <CameraView
      facing="front"
      zoom={2}
      flash="on"
      isTorchOn
      isActive={false}
      onReady={caps => ready.push(caps)}
    />,
  );
  const host = nativeHost(tree)[0]!;
  expect(host.props).toMatchObject({
    facing: 'front',
    zoom: 2,
    flash: 'on',
    torch: true,
    isActive: false,
  });
  act(() => host.props.onCameraState(stateEvent({})));
  expect(ready).toEqual([
    {
      minZoom: 0.5,
      maxZoom: 15,
      hasFlash: true,
      hasTorch: true,
      hasUltraWide: true,
      isSimulated: false,
    },
  ]);
});

test('gestures: the props reach the native view and its zoom and tap events reach the app', () => {
  registerCamera();
  const zooms: number[] = [];
  const taps: Array<{x: number; y: number}> = [];
  const tree = mount(
    <CameraView
      isPinchToZoomEnabled
      isTapToFocusEnabled
      onZoomChange={({zoom}) => zooms.push(zoom)}
      onTapToFocus={point => taps.push(point)}
    />,
  );
  const host = nativeHost(tree)[0]!;
  expect(host.props).toMatchObject({
    isPinchToZoomEnabled: true,
    isTapToFocusEnabled: true,
  });
  act(() => host.props.onZoomChange({nativeEvent: {zoom: 3.5}}));
  act(() => host.props.onTapToFocus({nativeEvent: {x: 12, y: 34}}));
  expect(zooms).toEqual([3.5]);
  expect(taps).toEqual([{x: 12, y: 34}]);
});

test('gestures default off', () => {
  registerCamera();
  const host = nativeHost(mount(<CameraView />))[0]!;
  expect(host.props).toMatchObject({
    isPinchToZoomEnabled: false,
    isTapToFocusEnabled: false,
  });
});

test('gestures on a binary without the feature: one warning, nothing else changes', async () => {
  const platform = mockPlatform({permissions: 'current', contractFeatures: []});
  registerCamera();
  scriptPermission('camera', {state: 'granted'});
  // The warning is once per process: forget any an earlier test gave.
  resetContractFeatureWarningsForTesting();
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  try {
    mount(<CameraView isPinchToZoomEnabled />);
    mount(<CameraView isTapToFocusEnabled />);
    await act(async () => undefined);
    const lines = warn.mock.calls
      .map(call => String(call[0]))
      .filter(line => line.includes('AstryxCameraView.gestures'));
    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain('pinch to zoom and tap to focus do nothing');
  } finally {
    platform.restore();
  }
});

test('iOS: no camera on the device (the Simulator) switches to the simulated camera', () => {
  registerCamera();
  const ready: CameraCapabilities[] = [];
  const tree = mount(<CameraView onReady={caps => ready.push(caps)} />);
  act(() =>
    nativeHost(tree)[0]!.props.onCameraState(
      stateEvent({state: 'unavailable'}),
    ),
  );
  expect(nativeHost(tree)).toHaveLength(0);
  expect(simulated(tree)).toHaveLength(1);
  expect(ready).toEqual([SIMULATED_CAPABILITIES]);
});

test('iOS: denied reports the error and dims the scenery for the app to explain', () => {
  registerCamera();
  const errors: CameraError[] = [];
  const tree = mount(<CameraView onError={error => errors.push(error)} />);
  act(() =>
    nativeHost(tree)[0]!.props.onCameraState(
      stateEvent({state: 'denied', message: 'off in Settings'}),
    ),
  );
  expect(errors).toEqual([
    {ok: false, reason: 'denied', message: 'off in Settings'},
  ]);
  expect(
    tree.root.findAll(node => node.props.testID === 'camera-simulated-dim'),
  ).not.toHaveLength(0);
});

test('takePhoto sends a numbered request and resolves with the native result; an error resolves a failure', async () => {
  registerCamera();
  const take = jest
    .spyOn(Commands, 'takePhoto')
    .mockImplementation(() => undefined);
  const ref = React.createRef<CameraViewHandle>();
  const tree = mount(<CameraView ref={ref} />);
  const host = () => nativeHost(tree)[0]!;
  act(() => host().props.onCameraState(stateEvent({})));
  let first!: Promise<unknown>;
  act(() => {
    first = ref.current!.takePhoto();
  });
  expect(take).toHaveBeenCalledWith(expect.anything(), 1);
  act(() =>
    host().props.onPhoto({
      nativeEvent: {
        requestId: 1,
        uri: 'file:///tmp/a.jpg',
        width: 3024,
        height: 4032,
        error: '',
      },
    }),
  );
  await expect(first).resolves.toMatchObject({
    ok: true,
    photo: {
      uri: 'file:///tmp/a.jpg',
      width: 3024,
      height: 4032,
      isSimulated: false,
      facing: 'back',
    },
  });
  let second!: Promise<unknown>;
  act(() => {
    second = ref.current!.takePhoto();
  });
  act(() =>
    host().props.onPhoto({
      nativeEvent: {
        requestId: 2,
        uri: '',
        width: 0,
        height: 0,
        error: 'camera not ready',
      },
    }),
  );
  await expect(second).resolves.toEqual({
    ok: false,
    reason: 'capture-failed',
    message: 'camera not ready',
  });
});

test('focus goes to the native view; the simulated camera ignores it', () => {
  const focus = jest
    .spyOn(Commands, 'focus')
    .mockImplementation(() => undefined);
  const ref = React.createRef<CameraViewHandle>();
  mount(<CameraView ref={ref} />);
  act(() => ref.current!.focus(10, 20));
  expect(focus).not.toHaveBeenCalled();
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  registerCamera();
  resetPlatformRegistryForTesting();
  mount(<CameraView ref={ref} />);
  act(() => ref.current!.focus({x: 10, y: 20}));
  expect(focus).toHaveBeenCalledWith(expect.anything(), 10, 20);
  // The positional form is the deprecated alias (until 0.2.0).
  act(() => ref.current!.focus(3, 4));
  expect(focus).toHaveBeenLastCalledWith(expect.anything(), 3, 4);
});

describe('Android without the permissions module (the PermissionsAndroid fallback)', () => {
  const os = Platform.OS;
  beforeEach(() => {
    Platform.OS = 'android';
  });
  afterEach(() => {
    Platform.OS = os;
  });

  test("never asks on mount: not granted yet reports permission-required; the app's request mounts the native view", async () => {
    registerCamera();
    jest.spyOn(PermissionsAndroid, 'check').mockResolvedValue(false);
    const request = jest
      .spyOn(PermissionsAndroid, 'request')
      .mockResolvedValue(PermissionsAndroid.RESULTS.GRANTED);
    const errors: CameraError[] = [];
    const statuses: CameraStatus[] = [];
    const tree = mount(
      <CameraView
        onError={error => errors.push(error)}
        onStatusChange={({status}) => statuses.push(status)}
      />,
    );
    await act(async () => undefined);
    expect(request).not.toHaveBeenCalled();
    expect(errors).toEqual([
      {
        ok: false,
        reason: 'permission-required',
        message: 'camera permission not asked for yet',
      },
    ]);
    expect(statuses).toEqual(['permission-required']);
    expect(nativeHost(tree)).toHaveLength(0);
    expect(
      tree.root.findAll(node => node.props.testID === 'camera-simulated-dim'),
    ).not.toHaveLength(0);
    jest.spyOn(PermissionsAndroid, 'check').mockResolvedValue(true);
    await act(async () => {
      await AstryxPermissions.request('camera');
    });
    expect(request).toHaveBeenCalledWith(PermissionsAndroid.PERMISSIONS.CAMERA);
    expect(nativeHost(tree)).toHaveLength(1);
    expect(statuses).toEqual(['permission-required', 'starting']);
  });

  test('already granted: the native view mounts without a prompt', async () => {
    registerCamera();
    jest.spyOn(PermissionsAndroid, 'check').mockResolvedValue(true);
    const request = jest.spyOn(PermissionsAndroid, 'request');
    const tree = mount(<CameraView />);
    await act(async () => undefined);
    expect(request).not.toHaveBeenCalled();
    expect(nativeHost(tree)).toHaveLength(1);
  });

  test('a refused request reports denied and never mounts the native view', async () => {
    registerCamera();
    jest.spyOn(PermissionsAndroid, 'check').mockResolvedValue(false);
    jest
      .spyOn(PermissionsAndroid, 'request')
      .mockResolvedValue(PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN);
    const errors: CameraError[] = [];
    const tree = mount(<CameraView onError={error => errors.push(error)} />);
    await act(async () => undefined);
    await act(async () => {
      await expect(AstryxPermissions.request('camera')).resolves.toEqual({
        ok: true,
        state: 'blocked',
        hasHardware: null,
      });
    });
    expect(errors.map(error => error.reason)).toEqual([
      'permission-required',
      'denied',
    ]);
    expect(nativeHost(tree)).toHaveLength(0);
  });
});

describe('with the permissions module', () => {
  let platform: {restore(): void} | null = null;
  afterEach(() => platform?.restore());

  test('granted: the native view mounts; undetermined: permission-required until the app asks', async () => {
    platform = mockPlatform({permissions: 'current'});
    registerCamera();
    scriptPermission('camera', {state: 'granted'});
    const granted = mount(<CameraView />);
    await act(async () => undefined);
    expect(nativeHost(granted)).toHaveLength(1);
    scriptPermission('camera', {state: 'undetermined', answer: 'granted'});
    const statuses: CameraStatus[] = [];
    const waiting = mount(
      <CameraView onStatusChange={({status}) => statuses.push(status)} />,
    );
    await act(async () => undefined);
    expect(nativeHost(waiting)).toHaveLength(0);
    expect(statuses).toEqual(['permission-required']);
    await act(async () => {
      await AstryxPermissions.request('camera');
    });
    expect(nativeHost(waiting)).toHaveLength(1);
  });

  test('no camera hardware (the Simulator): the simulated camera, without asking', async () => {
    platform = mockPlatform({permissions: 'current'});
    registerCamera();
    scriptPermission('camera', {state: 'undetermined', hasHardware: false});
    const statuses: CameraStatus[] = [];
    const tree = mount(
      <CameraView onStatusChange={({status}) => statuses.push(status)} />,
    );
    await act(async () => undefined);
    expect(nativeHost(tree)).toHaveLength(0);
    expect(simulated(tree)).toHaveLength(1);
    expect(statuses).toEqual(['simulated']);
  });

  test('a Preview project the app did not let use the camera (not-allowed): denied, never the native view', async () => {
    platform = mockPlatform({
      permissions: {
        get: async () => ({
          status: 'error',
          state: '',
          hasHardware: true,
          reason: 'not-allowed',
          message: '',
        }),
      } as never,
    });
    registerCamera();
    const errors: CameraError[] = [];
    const tree = mount(<CameraView onError={error => errors.push(error)} />);
    await act(async () => undefined);
    expect(errors).toEqual([
      {
        ok: false,
        reason: 'denied',
        message: 'camera not allowed for this project',
      },
    ]);
    expect(nativeHost(tree)).toHaveLength(0);
  });

  test('a permission that cannot be read (busy, an error) never mounts the native view: status error, dimmed, waiting', async () => {
    const get = jest.fn(async () => ({
      status: 'error',
      state: '',
      hasHardware: true,
      reason: 'busy',
      message: 'A prompt is up',
    }));
    platform = mockPlatform({permissions: {get} as never});
    registerCamera();
    const errors: CameraError[] = [];
    const statuses: CameraStatus[] = [];
    const tree = mount(
      <CameraView
        onError={error => errors.push(error)}
        onStatusChange={({status}) => statuses.push(status)}
      />,
    );
    await act(async () => undefined);
    expect(nativeHost(tree)).toHaveLength(0);
    expect(statuses).toEqual(['error']);
    expect(errors).toEqual([
      {ok: false, reason: 'error', message: 'A prompt is up'},
    ]);
    expect(
      tree.root.findAll(node => node.props.testID === 'camera-simulated-dim'),
    ).not.toHaveLength(0);
    get.mockResolvedValue({
      status: 'ok',
      state: 'granted',
      hasHardware: true,
      reason: '',
      message: '',
    });
    // A grant learned elsewhere (here a request) reads again; only then does the native view mount.
    await act(async () => {
      await AstryxPermissions.request('camera');
    });
    await act(async () => undefined);
    expect(nativeHost(tree)).toHaveLength(1);
  });

  test('blocked: denied, dimmed; a return to the foreground reads it again', async () => {
    platform = mockPlatform({permissions: 'current'});
    registerCamera();
    scriptPermission('camera', {state: 'blocked'});
    const errors: CameraError[] = [];
    const tree = mount(<CameraView onError={error => errors.push(error)} />);
    await act(async () => undefined);
    expect(errors).toEqual([
      {ok: false, reason: 'denied', message: 'camera permission not granted'},
    ]);
    expect(nativeHost(tree)).toHaveLength(0);
  });
});

test('the simulated framing crops further in as zoom grows, within bounds', () => {
  expect(simulatedScale(0.5)).toBeLessThan(simulatedScale(1));
  expect(simulatedScale(1)).toBeLessThan(simulatedScale(2));
  expect(simulatedScale(100)).toBe(simulatedScale(10));
  expect(simulatedScale(Number.NaN)).toBe(simulatedScale(1));
});

describe('video', () => {
  const recordingEvent = (overrides: Record<string, unknown>) => ({
    nativeEvent: {
      requestId: 1,
      state: 'finished',
      uri: '',
      durationMs: 0,
      width: 0,
      height: 0,
      hasAudio: false,
      stoppedBy: '',
      reason: '',
      error: '',
      ...overrides,
    },
  });

  test('native: mode and isMuted reach the view; recordVideo starts a numbered recording and resolves when it finishes', async () => {
    const platform = mockPlatform({permissions: 'current'});
    registerCamera();
    scriptPermission('camera', {state: 'granted'});
    try {
      const start = jest
        .spyOn(Commands, 'startRecording')
        .mockImplementation(() => undefined);
      const stop = jest
        .spyOn(Commands, 'stopRecording')
        .mockImplementation(() => undefined);
      const ref = React.createRef<CameraViewHandle>();
      const tree = mount(
        <CameraView ref={ref} mode="video" isMuted facing="front" />,
      );
      await act(async () => undefined);
      const host = nativeHost(tree)[0]!;
      expect(host.props).toMatchObject({mode: 'video', isMuted: true});
      let pending!: Promise<
        Awaited<ReturnType<CameraViewHandle['recordVideo']>>
      >;
      act(() => {
        pending = ref.current!.recordVideo({maxDurationMs: 5000});
      });
      expect(start).toHaveBeenCalledWith(
        expect.anything(),
        expect.any(Number),
        5000,
        0,
      );
      const requestId = start.mock.calls[0]![1];
      // A second recording while one runs.
      await expect(ref.current!.recordVideo()).resolves.toMatchObject({
        ok: false,
        reason: 'already-recording',
      });
      act(() => ref.current!.stopRecording());
      expect(stop).toHaveBeenCalledTimes(1);
      act(() =>
        host.props.onRecording(recordingEvent({requestId, state: 'started'})),
      );
      act(() =>
        host.props.onRecording(
          recordingEvent({
            requestId,
            uri: 'file:///tmp/a.mov',
            durationMs: 2500,
            width: 1080,
            height: 1920,
            hasAudio: false,
            stoppedBy: 'stop',
          }),
        ),
      );
      await expect(pending).resolves.toMatchObject({
        ok: true,
        video: {
          uri: 'file:///tmp/a.mov',
          isSimulated: false,
          durationMs: 2500,
          width: 1080,
          height: 1920,
          hasAudio: false,
          facing: 'front',
          stoppedBy: 'stop',
        },
      });
    } finally {
      platform.restore();
    }
  });

  test('native: a failed recording resolves its reason; photo mode refuses to record', async () => {
    const platform = mockPlatform({permissions: 'current'});
    registerCamera();
    scriptPermission('camera', {state: 'granted'});
    try {
      const start = jest
        .spyOn(Commands, 'startRecording')
        .mockImplementation(() => undefined);
      const ref = React.createRef<CameraViewHandle>();
      const tree = mount(<CameraView ref={ref} />);
      await act(async () => undefined);
      await expect(ref.current!.recordVideo()).resolves.toMatchObject({
        ok: false,
        reason: 'not-video-mode',
      });
      expect(start).not.toHaveBeenCalled();
      act(() => tree.update(<CameraView ref={ref} mode="video" />));
      let pending!: Promise<
        Awaited<ReturnType<CameraViewHandle['recordVideo']>>
      >;
      act(() => {
        pending = ref.current!.recordVideo();
      });
      const requestId = start.mock.calls[0]![1];
      act(() =>
        nativeHost(tree)[0]!.props.onRecording(
          recordingEvent({
            requestId,
            state: 'failed',
            reason: 'microphone-required',
            error: 'no microphone',
          }),
        ),
      );
      await expect(pending).resolves.toEqual({
        ok: false,
        reason: 'microphone-required',
        message: 'no microphone',
      });
    } finally {
      platform.restore();
    }
  });

  test('native: recordVideo({isMuted}) carries the mute choice with the command (record-options), even in the commit that changes the prop; without it the prop decides', async () => {
    const platform = mockPlatform({permissions: 'current'});
    registerCamera();
    scriptPermission('camera', {state: 'granted'});
    try {
      const start = jest
        .spyOn(Commands, 'startRecording')
        .mockImplementation(() => undefined);
      const withOptions = jest
        .spyOn(Commands, 'startRecordingWithOptions')
        .mockImplementation(() => undefined);
      const ref = React.createRef<CameraViewHandle>();
      const tree = mount(<CameraView ref={ref} mode="video" isMuted />);
      await act(async () => undefined);
      const host = () => nativeHost(tree)[0]!;
      // The microphone was just granted: the prop flips and the take is asked for in the same commit.
      let pending!: Promise<
        Awaited<ReturnType<CameraViewHandle['recordVideo']>>
      >;
      act(() => {
        tree.update(<CameraView ref={ref} mode="video" isMuted={false} />);
        pending = ref.current!.recordVideo({
          isMuted: false,
          maxDurationMs: 3000,
        });
      });
      expect(withOptions).toHaveBeenCalledWith(
        expect.anything(),
        expect.any(Number),
        3000,
        0,
        false,
      );
      expect(start).not.toHaveBeenCalled();
      const requestId = withOptions.mock.calls[0]![1];
      act(() =>
        host().props.onRecording(
          recordingEvent({
            requestId,
            uri: 'file:///tmp/b.mp4',
            durationMs: 1000,
            width: 1080,
            height: 1920,
            hasAudio: true,
            stoppedBy: 'stop',
          }),
        ),
      );
      await expect(pending).resolves.toMatchObject({
        ok: true,
        video: {hasAudio: true},
      });
      // Muted for one take while the prop records sound.
      act(() => {
        pending = ref.current!.recordVideo({isMuted: true});
      });
      expect(withOptions).toHaveBeenLastCalledWith(
        expect.anything(),
        expect.any(Number),
        0,
        0,
        true,
      );
      act(() =>
        host().props.onRecording(
          recordingEvent({
            requestId: withOptions.mock.calls[1]![1],
            uri: 'file:///tmp/c.mp4',
            stoppedBy: 'stop',
          }),
        ),
      );
      await pending;
      // No option: the prop decides, through the original command.
      act(() => {
        pending = ref.current!.recordVideo({maxDurationMs: 1000});
      });
      expect(start).toHaveBeenCalledWith(
        expect.anything(),
        expect.any(Number),
        1000,
        0,
      );
      expect(withOptions).toHaveBeenCalledTimes(2);
    } finally {
      platform.restore();
    }
  });

  test('native: a binary without record-options records through the prop, with one warning', async () => {
    const platform = mockPlatform({
      permissions: 'current',
      contractFeatures: ['AstryxCameraView.video'],
    });
    registerCamera();
    scriptPermission('camera', {state: 'granted'});
    resetContractFeatureWarningsForTesting();
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    try {
      const start = jest
        .spyOn(Commands, 'startRecording')
        .mockImplementation(() => undefined);
      const withOptions = jest
        .spyOn(Commands, 'startRecordingWithOptions')
        .mockImplementation(() => undefined);
      const ref = React.createRef<CameraViewHandle>();
      mount(<CameraView ref={ref} mode="video" />);
      await act(async () => undefined);
      act(() => {
        void ref.current!.recordVideo({isMuted: true});
      });
      expect(withOptions).not.toHaveBeenCalled();
      expect(start).toHaveBeenCalledWith(
        expect.anything(),
        expect.any(Number),
        0,
        0,
      );
      expect(
        warn.mock.calls.filter(call =>
          String(call[0]).includes('AstryxCameraView.record-options'),
        ),
      ).toHaveLength(1);
    } finally {
      warn.mockRestore();
      platform.restore();
    }
  });

  test('native: a binary without the video feature answers unsupported', async () => {
    const platform = mockPlatform({
      permissions: 'current',
      contractFeatures: [],
    });
    registerCamera();
    scriptPermission('camera', {state: 'granted'});
    try {
      const start = jest
        .spyOn(Commands, 'startRecording')
        .mockImplementation(() => undefined);
      const ref = React.createRef<CameraViewHandle>();
      mount(<CameraView ref={ref} mode="video" />);
      await act(async () => undefined);
      await expect(ref.current!.recordVideo()).resolves.toMatchObject({
        ok: false,
        reason: 'unsupported',
      });
      expect(start).not.toHaveBeenCalled();
    } finally {
      platform.restore();
    }
  });

  test('simulated: a simulated video of the time it ran; a limit ends it; unmounting ends a running one', async () => {
    jest.useFakeTimers();
    try {
      const ref = React.createRef<CameraViewHandle>();
      const tree = mount(<CameraView ref={ref} mode="video" />);
      let pending!: Promise<
        Awaited<ReturnType<CameraViewHandle['recordVideo']>>
      >;
      act(() => {
        pending = ref.current!.recordVideo();
      });
      act(() => jest.advanceTimersByTime(1500));
      act(() => ref.current!.stopRecording());
      await expect(pending).resolves.toMatchObject({
        ok: true,
        video: {
          uri: null,
          isSimulated: true,
          width: 1080,
          height: 1920,
          durationMs: 1500,
          hasAudio: true,
          stoppedBy: 'stop',
        },
      });
      act(() => {
        pending = ref.current!.recordVideo({maxDurationMs: 800});
      });
      act(() => jest.advanceTimersByTime(800));
      await expect(pending).resolves.toMatchObject({
        ok: true,
        video: {durationMs: 800, stoppedBy: 'max-duration'},
      });
      // The take's own mute choice wins over the prop (sound by default here).
      act(() => {
        pending = ref.current!.recordVideo({isMuted: true});
      });
      act(() => ref.current!.stopRecording());
      await expect(pending).resolves.toMatchObject({
        ok: true,
        video: {hasAudio: false},
      });
      act(() => {
        pending = ref.current!.recordVideo();
      });
      act(() => tree.unmount());
      mounted.splice(mounted.indexOf(tree), 1);
      await expect(pending).resolves.toMatchObject({
        ok: false,
        reason: 'unmounted',
      });
    } finally {
      jest.useRealTimers();
    }
  });
});
