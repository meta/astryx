// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxNetwork and useNetworkState over a mocked TurboModule (null: absent; {}: an older binary; full: current). The
// path monitor and ConnectivityManager callbacks are simulator and emulator evidence, not Jest facts.
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import {
  AstryxNetwork,
  setNetworkModuleForTesting,
  toNetworkState,
  useNetworkState,
} from './network';
import type {NetworkState, NetworkStateHook} from './network';
import type {Spec} from '../specs/NativeAstryxNetwork';

afterEach(() => setNetworkModuleForTesting(undefined));

/** The public state for a wire-shaped change: the `is*` names and, until 0.2.0, the wire names beside them. */
const publicState = (
  connected: boolean,
  type: NetworkState['type'],
  expensive = false,
  constrained = false,
): NetworkState => ({
  isConnected: connected,
  type,
  isMetered: expensive,
  isConstrained: constrained,
  connected,
  expensive,
  constrained,
});

function fake(
  state: Record<string, unknown> = {
    status: 'ok',
    connected: true,
    type: 'wifi',
    expensive: false,
    constrained: false,
    reason: '',
    message: '',
  },
) {
  const listeners = new Set<(change: unknown) => void>();
  const module = {
    getConstants: () => ({version: 1}),
    getState: jest.fn(async () => state),
    onNetworkChange: jest.fn((listener: (change: unknown) => void) => {
      listeners.add(listener);
      return {remove: () => listeners.delete(listener)};
    }),
  };
  setNetworkModuleForTesting(module as unknown as Spec);
  return {
    module,
    emit: (change: unknown) => listeners.forEach(listener => listener(change)),
    listeners,
  };
}

test('without the module: no-module, and subscribe is a no-op', async () => {
  setNetworkModuleForTesting(null);
  await expect(AstryxNetwork.getState()).resolves.toEqual({
    ok: false,
    reason: 'no-module',
  });
  const unsubscribe = AstryxNetwork.subscribe(() => undefined);
  expect(() => unsubscribe()).not.toThrow();
  setNetworkModuleForTesting({} as unknown as Spec);
  await expect(AstryxNetwork.getState()).resolves.toMatchObject({
    ok: false,
    reason: 'unsupported',
  });
  expect(AstryxNetwork.version()).toBeNull();
});

test('getState reads the state defensively; unavailable passes through', async () => {
  fake();
  expect(AstryxNetwork.version()).toBe(1);
  await expect(AstryxNetwork.getState()).resolves.toEqual({
    ok: true,
    ...publicState(true, 'wifi'),
  });
  fake({
    status: 'error',
    connected: false,
    type: 'unknown',
    expensive: false,
    constrained: false,
    reason: 'unavailable',
    message: 'No permission',
  });
  await expect(AstryxNetwork.getState()).resolves.toEqual({
    ok: false,
    reason: 'unavailable',
    message: 'No permission',
  });
  expect(toNetworkState({connected: 'yes', type: 'satellite'})).toEqual(
    publicState(false, 'unknown'),
  );
  // The public names are read too (what `/testing`'s emitter sends), and win over the wire names when both are present.
  expect(
    toNetworkState({
      isConnected: true,
      type: 'wifi',
      isMetered: true,
      connected: false,
    }),
  ).toEqual(publicState(true, 'wifi', true));
});

test('subscribe delivers typed changes and unsubscribes', () => {
  const {emit, listeners} = fake();
  const seen: NetworkState[] = [];
  const unsubscribe = AstryxNetwork.subscribe(state => seen.push(state));
  emit({connected: false, type: 'none', expensive: false, constrained: false});
  emit({connected: true, type: 'cellular', expensive: true, constrained: true});
  expect(seen).toEqual([
    publicState(false, 'none'),
    publicState(true, 'cellular', true, true),
  ]);
  unsubscribe();
  expect(listeners.size).toBe(0);
});

test('useNetworkState: loading, then ready with the first read and each change; a change before the read wins', async () => {
  const {emit} = fake();
  const seen: NetworkStateHook[] = [];
  function Probe() {
    seen.push(useNetworkState());
    return null;
  }
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(<Probe />);
  });
  expect(seen[0]).toEqual({status: 'loading', state: null});
  expect(seen[seen.length - 1]).toEqual({
    status: 'ready',
    state: publicState(true, 'wifi'),
  });
  act(() =>
    emit({
      connected: false,
      type: 'none',
      expensive: false,
      constrained: false,
    }),
  );
  expect(seen[seen.length - 1]).toEqual({
    status: 'ready',
    state: publicState(false, 'none'),
  });
  act(() => tree.unmount());
});

test('useNetworkState: unavailable without the module, or when the platform cannot read the state', async () => {
  setNetworkModuleForTesting(null);
  const seen: NetworkStateHook[] = [];
  function Probe() {
    seen.push(useNetworkState());
    return null;
  }
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(<Probe />);
  });
  expect(seen).toEqual([{status: 'unavailable', state: null}]);
  act(() => tree.unmount());
  fake({
    status: 'error',
    connected: false,
    type: 'unknown',
    expensive: false,
    constrained: false,
    reason: 'unavailable',
    message: 'No permission',
  });
  seen.length = 0;
  await act(async () => {
    tree = renderer.create(<Probe />);
  });
  expect(seen[0]).toEqual({status: 'loading', state: null});
  expect(seen[seen.length - 1]).toEqual({status: 'unavailable', state: null});
  act(() => tree.unmount());
});

test('the deprecated cookieNames and clearCookies go through AstryxCookies (version 2)', async () => {
  const {module} = fake();
  Object.assign(module, {
    getCookies: jest.fn(async () => ({
      status: 'ok',
      names: ['sid', 7],
      removed: 0,
      namespace: 'preview-0123456789abcdef',
      reason: '',
      message: '',
    })),
    clearCookies: jest.fn(async () => ({
      status: 'ok',
      names: [],
      removed: 2,
      namespace: 'preview-0123456789abcdef',
      reason: '',
      message: '',
    })),
  });
  await expect(
    AstryxNetwork.cookieNames('https://example.com'),
  ).resolves.toEqual({
    ok: true,
    names: ['sid'],
    namespace: 'preview-0123456789abcdef',
  });
  expect(
    (module as unknown as {getCookies: jest.Mock}).getCookies,
  ).toHaveBeenCalledWith({url: 'https://example.com'});
  await expect(AstryxNetwork.clearCookies()).resolves.toEqual({
    ok: true,
    removed: 2,
    namespace: 'preview-0123456789abcdef',
  });
  setNetworkModuleForTesting({
    getConstants: () => ({version: 1}),
  } as unknown as Spec);
  await expect(
    AstryxNetwork.cookieNames('https://example.com'),
  ).resolves.toEqual({
    ok: false,
    reason: 'unsupported',
    message: expect.any(String),
  });
  await expect(AstryxNetwork.clearCookies()).resolves.toEqual({
    ok: false,
    reason: 'unsupported',
    message: expect.any(String),
  });
});

test('getDomainInfo (version 3): the host crosses; a public suffix has no registrable domain; invalid-host passes through; older binary unsupported', async () => {
  const getDomainInfo = jest.fn(async ({host}: {host: string}) =>
    host === 'co.uk'
      ? {
          status: 'ok',
          publicSuffix: 'co.uk',
          registrableDomain: '',
          isPublicSuffix: true,
          listVersion: 'v',
          reason: '',
          message: '',
        }
      : host === ''
        ? {
            status: 'error',
            publicSuffix: '',
            registrableDomain: '',
            isPublicSuffix: false,
            listVersion: 'v',
            reason: 'invalid-host',
            message: 'A host name',
          }
        : {
            status: 'ok',
            publicSuffix: 'co.uk',
            registrableDomain: 'example.co.uk',
            isPublicSuffix: false,
            listVersion: 'v',
            reason: '',
            message: '',
          },
  );
  setNetworkModuleForTesting({
    getConstants: () => ({version: 3}),
    getDomainInfo,
  } as unknown as Spec);
  await expect(AstryxNetwork.getDomainInfo('a.example.co.uk')).resolves.toEqual(
    {
      ok: true,
      publicSuffix: 'co.uk',
      registrableDomain: 'example.co.uk',
      isPublicSuffix: false,
      listVersion: 'v',
    },
  );
  expect(getDomainInfo).toHaveBeenCalledWith({host: 'a.example.co.uk'});
  await expect(AstryxNetwork.getDomainInfo('co.uk')).resolves.toEqual({
    ok: true,
    publicSuffix: 'co.uk',
    registrableDomain: null,
    isPublicSuffix: true,
    listVersion: 'v',
  });
  await expect(AstryxNetwork.getDomainInfo('')).resolves.toEqual({
    ok: false,
    reason: 'invalid-host',
    message: 'A host name',
  });
  // The PSL fail-safe (no table): every name is its own public suffix and the version is '' — passed through as is (the type stays `string`).
  getDomainInfo.mockResolvedValueOnce({
    status: 'ok',
    publicSuffix: 'example.com',
    registrableDomain: '',
    isPublicSuffix: true,
    listVersion: '',
    reason: '',
    message: '',
  });
  await expect(AstryxNetwork.getDomainInfo('example.com')).resolves.toEqual({
    ok: true,
    publicSuffix: 'example.com',
    registrableDomain: null,
    isPublicSuffix: true,
    listVersion: '',
  });
  setNetworkModuleForTesting({
    getConstants: () => ({version: 2}),
  } as unknown as Spec);
  await expect(
    AstryxNetwork.getDomainInfo('example.com'),
  ).resolves.toMatchObject({ok: false, reason: 'unsupported'});
});
