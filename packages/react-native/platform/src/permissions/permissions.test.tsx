// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxPermissions and useCameraPermission over a mocked permissions module, the `/testing` fake and Android's
// PermissionsAndroid fallback. The system prompt and the Settings round trip are device evidence, not Jest facts.
import React from 'react';
import {AppState, PermissionsAndroid, Platform} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {
  AstryxPermissions,
  useCameraPermission,
  usePermission,
} from './permissions';
import type {
  CameraPermissionHook,
  PermissionChange,
  PermissionName,
} from './permissions';
import {
  mockPlatform,
  scriptPermission,
  setPermissionsModuleForTesting,
} from '../testing';
import type {Spec} from '../specs/NativeAstryxPermissions';

afterEach(() => {
  setPermissionsModuleForTesting(undefined);
  jest.restoreAllMocks();
});

const result = (state: string, extra: Record<string, unknown> = {}) => ({
  status: 'ok',
  state,
  hasHardware: true,
  reason: '',
  message: '',
  ...extra,
});

test('without the module on iOS: no-module, never a prompt; an older binary: unsupported', async () => {
  setPermissionsModuleForTesting(null);
  expect(AstryxPermissions.isAvailable()).toBe(false);
  expect(AstryxPermissions.version()).toBeNull();
  await expect(AstryxPermissions.get('camera')).resolves.toEqual({
    ok: false,
    reason: 'no-module',
  });
  await expect(AstryxPermissions.request('camera')).resolves.toEqual({
    ok: false,
    reason: 'no-module',
  });
  setPermissionsModuleForTesting({
    getConstants: () => ({version: 1}),
  } as unknown as Spec);
  await expect(AstryxPermissions.get('camera')).resolves.toMatchObject({
    ok: false,
    reason: 'unsupported',
  });
});

test('get and request read the native state defensively; unknown names and states fail as data', async () => {
  const get = jest.fn(async () => result('denied'));
  const request = jest.fn(async () => result('granted', {hasHardware: 'yes'}));
  setPermissionsModuleForTesting({
    getConstants: () => ({version: 1}),
    get,
    request,
  } as unknown as Spec);
  await expect(AstryxPermissions.get('camera')).resolves.toEqual({
    ok: true,
    state: 'denied',
    hasHardware: true,
  });
  expect(get).toHaveBeenCalledWith({name: 'camera'});
  await expect(AstryxPermissions.request('camera')).resolves.toEqual({
    ok: true,
    state: 'granted',
    hasHardware: null,
  });
  await expect(
    AstryxPermissions.get('location' as PermissionName),
  ).resolves.toMatchObject({ok: false, reason: 'unknown-permission'});
  get.mockResolvedValueOnce(result('maybe'));
  await expect(AstryxPermissions.get('camera')).resolves.toMatchObject({
    ok: false,
    reason: 'error',
  });
  get.mockResolvedValueOnce({
    status: 'error',
    state: '',
    hasHardware: false,
    reason: 'busy',
    message: 'A prompt is up',
  });
  await expect(AstryxPermissions.get('camera')).resolves.toEqual({
    ok: false,
    reason: 'busy',
    message: 'A prompt is up',
  });
  get.mockResolvedValueOnce({
    status: 'error',
    state: '',
    hasHardware: false,
    reason: 'not-allowed',
    message: 'Declined',
  });
  await expect(AstryxPermissions.get('camera')).resolves.toEqual({
    ok: false,
    reason: 'not-allowed',
    message: 'Declined',
  });
  // A build that never declared the permission: answered, never prompted (round 3).
  request.mockResolvedValueOnce({
    status: 'error',
    state: '',
    hasHardware: true,
    reason: 'not-declared',
    message: 'NSCameraUsageDescription is not declared',
  });
  await expect(AstryxPermissions.request('camera')).resolves.toEqual({
    ok: false,
    reason: 'not-declared',
    message: 'NSCameraUsageDescription is not declared',
  });
  get.mockRejectedValueOnce(new Error('boom'));
  await expect(AstryxPermissions.get('camera')).resolves.toEqual({
    ok: false,
    reason: 'error',
    message: 'boom',
  });
});

test('microphone: read and asked like the camera, with its own state', async () => {
  const get = jest.fn(async ({name}: {name: string}) =>
    result(name === 'microphone' ? 'granted' : 'undetermined'),
  );
  setPermissionsModuleForTesting({
    getConstants: () => ({version: 1}),
    get,
    request: get,
  } as unknown as Spec);
  await expect(AstryxPermissions.get('microphone')).resolves.toMatchObject({
    ok: true,
    state: 'granted',
  });
  expect(get).toHaveBeenCalledWith({name: 'microphone'});
  await expect(AstryxPermissions.get('camera')).resolves.toMatchObject({
    ok: true,
    state: 'undetermined',
  });
  // A binary from before the microphone answers it as unknown: data, never a throw.
  get.mockResolvedValueOnce({
    status: 'error',
    state: '',
    hasHardware: false,
    reason: 'unknown-permission',
    message: 'Known permissions: camera',
  } as never);
  await expect(AstryxPermissions.request('microphone')).resolves.toMatchObject({
    ok: false,
    reason: 'unknown-permission',
  });
});

test('subscribe is change-only: a read that finds a different state notifies, the same state does not', async () => {
  const platform = mockPlatform({permissions: 'current'});
  const seen: PermissionChange[] = [];
  const unsubscribe = AstryxPermissions.subscribe(change => seen.push(change));
  await AstryxPermissions.get('camera');
  await AstryxPermissions.get('camera');
  expect(seen).toEqual([]);
  await expect(AstryxPermissions.request('camera')).resolves.toEqual({
    ok: true,
    state: 'granted',
    hasHardware: true,
  });
  expect(seen).toEqual([{name: 'camera', state: 'granted'}]);
  unsubscribe();
  scriptPermission('camera', {state: 'blocked'});
  await AstryxPermissions.get('camera');
  expect(seen).toHaveLength(1);
  platform.restore();
});

test('/testing fake: request prompts only from undetermined (or denied); blocked stays blocked', async () => {
  const platform = mockPlatform({permissions: 'current'});
  scriptPermission('camera', {state: 'blocked', answer: 'granted'});
  await expect(AstryxPermissions.request('camera')).resolves.toMatchObject({
    ok: true,
    state: 'blocked',
  });
  scriptPermission('camera', {state: 'denied', answer: 'blocked'});
  await expect(AstryxPermissions.request('camera')).resolves.toMatchObject({
    ok: true,
    state: 'blocked',
  });
  platform.restore();
  const absent = mockPlatform({permissions: 'absent'});
  await expect(AstryxPermissions.get('camera')).resolves.toEqual({
    ok: false,
    reason: 'no-module',
  });
  absent.restore();
});

describe('Android without the module: PermissionsAndroid', () => {
  const os = Platform.OS;
  beforeEach(() => {
    Platform.OS = 'android';
  });
  afterEach(() => {
    Platform.OS = os;
  });

  test('get never prompts (granted, else undetermined); request maps granted / denied / never ask again', async () => {
    setPermissionsModuleForTesting(null);
    const check = jest
      .spyOn(PermissionsAndroid, 'check')
      .mockResolvedValue(false);
    const request = jest
      .spyOn(PermissionsAndroid, 'request')
      .mockResolvedValue(PermissionsAndroid.RESULTS.DENIED);
    await expect(AstryxPermissions.get('camera')).resolves.toEqual({
      ok: true,
      state: 'undetermined',
      hasHardware: null,
    });
    expect(request).not.toHaveBeenCalled();
    await expect(AstryxPermissions.request('camera')).resolves.toEqual({
      ok: true,
      state: 'denied',
      hasHardware: null,
    });
    // A refusal learned this run stays known to a read (PermissionsAndroid.check cannot tell).
    await expect(AstryxPermissions.get('camera')).resolves.toEqual({
      ok: true,
      state: 'denied',
      hasHardware: null,
    });
    request.mockResolvedValueOnce(PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN);
    await expect(AstryxPermissions.request('camera')).resolves.toEqual({
      ok: true,
      state: 'blocked',
      hasHardware: null,
    });
    request.mockResolvedValueOnce(PermissionsAndroid.RESULTS.GRANTED);
    check.mockResolvedValue(true);
    await expect(AstryxPermissions.request('camera')).resolves.toEqual({
      ok: true,
      state: 'granted',
      hasHardware: null,
    });
    await expect(AstryxPermissions.get('camera')).resolves.toEqual({
      ok: true,
      state: 'granted',
      hasHardware: null,
    });
    check.mockRejectedValueOnce(new Error('no activity'));
    await expect(AstryxPermissions.get('camera')).resolves.toEqual({
      ok: false,
      reason: 'error',
      message: 'no activity',
    });
  });
});

describe("useCameraPermission (= usePermission('camera'))", () => {
  function render(hook: () => CameraPermissionHook = useCameraPermission) {
    const seen: CameraPermissionHook[] = [];
    function Probe() {
      seen.push(hook());
      return null;
    }
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(<Probe />);
    });
    return {seen, tree, last: () => seen[seen.length - 1]!};
  }

  test('usePermission(name): a re-render with the same name keeps ready (no loading reset); a read for a previous name is dropped once the name changes', async () => {
    const platform = mockPlatform({permissions: 'current'});
    const seen: CameraPermissionHook[] = [];
    // A name the package does not know (a cast): the module answers `unknown-permission` for it, which must not land on
    // the hook while it asks about the camera again.
    const OTHER = 'location' as unknown as PermissionName;
    let setName: (name: PermissionName) => void = () => undefined;
    function Probe() {
      const [name, set] = React.useState<PermissionName>('camera');
      setName = set;
      seen.push(usePermission(name));
      return null;
    }
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(<Probe />);
    });
    await act(async () => undefined);
    expect(seen[seen.length - 1]).toMatchObject({
      status: 'ready',
      state: 'undetermined',
    });
    // Re-rendering with the same name neither resets to loading nor re-reads.
    const reads = seen.length;
    act(() => setName('camera'));
    await act(async () => undefined);
    expect(seen.slice(reads).every(hook => hook.status === 'ready')).toBe(true);
    // A name change: loading, then the other name's read lands (unavailable: the fake knows no such permission)…
    act(() => setName(OTHER));
    expect(seen[seen.length - 1]).toMatchObject({status: 'loading'});
    await act(async () => undefined);
    expect(seen[seen.length - 1]).toMatchObject({
      status: 'unavailable',
      reason: 'unknown-permission',
    });
    // …and back to the camera: the camera's state, never the other name's late answer.
    act(() => setName('camera'));
    await act(async () => undefined);
    expect(seen[seen.length - 1]).toMatchObject({
      status: 'ready',
      state: 'undetermined',
    });
    act(() => tree.unmount());
    platform.restore();
  });

  test('loading, then ready; request is stable and updates every user; never prompts by itself', async () => {
    const platform = mockPlatform({permissions: 'current'});
    const {seen, tree, last} = render();
    expect(seen[0]).toMatchObject({
      status: 'loading',
      state: null,
      hasHardware: null,
      reason: null,
    });
    await act(async () => undefined);
    expect(last()).toMatchObject({
      status: 'ready',
      state: 'undetermined',
      hasHardware: true,
    });
    const first = last().request;
    // The generic hook with the name is the same thing (one hook per PermissionName).
    const other = render(() => usePermission('camera'));
    await act(async () => undefined);
    await act(async () => {
      await expect(last().request()).resolves.toEqual({
        ok: true,
        state: 'granted',
        hasHardware: true,
      });
    });
    expect(last()).toMatchObject({status: 'ready', state: 'granted'});
    expect(last().request).toBe(first);
    expect(other.last()).toMatchObject({status: 'ready', state: 'granted'});
    act(() => {
      tree.unmount();
      other.tree.unmount();
    });
    platform.restore();
  });

  test('unavailable without the module (iOS); a return to the foreground reads again', async () => {
    const listeners: Array<(state: string) => void> = [];
    jest.spyOn(AppState, 'addEventListener').mockImplementation(((
      _type: string,
      listener: (state: string) => void,
    ) => {
      listeners.push(listener);
      return {remove: () => undefined};
    }) as never);
    const platform = mockPlatform({permissions: 'absent'});
    const {tree, last} = render();
    await act(async () => undefined);
    expect(last()).toMatchObject({
      status: 'unavailable',
      state: null,
      reason: 'no-module',
    });
    platform.restore();
    const current = mockPlatform({permissions: 'current'});
    scriptPermission('camera', {state: 'blocked'});
    await act(async () => {
      listeners.forEach(listener => listener('active'));
    });
    expect(last()).toMatchObject({status: 'ready', state: 'blocked'});
    act(() => tree.unmount());
    current.restore();
  });

  test('a Preview project without the camera consent reads as blocked with reason not-allowed', async () => {
    const platform = mockPlatform({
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
    const {tree, last} = render();
    await act(async () => undefined);
    expect(last()).toMatchObject({
      status: 'ready',
      state: 'blocked',
      reason: 'not-allowed',
    });
    act(() => tree.unmount());
    platform.restore();
  });

  test('a request that settles after unmount sets no state', async () => {
    let answer: (value: unknown) => void = () => undefined;
    const platform = mockPlatform({
      permissions: {
        request: () => new Promise(resolve => (answer = resolve)),
      } as never,
    });
    const errors = jest
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const {tree, last} = render();
    await act(async () => undefined);
    const pending = last().request();
    act(() => tree.unmount());
    await act(async () => {
      answer({
        status: 'ok',
        state: 'granted',
        hasHardware: true,
        reason: '',
        message: '',
      });
      await pending;
    });
    expect(errors).not.toHaveBeenCalled();
    platform.restore();
  });
});
