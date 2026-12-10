// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxWebData over a mocked TurboModule (null: absent; {}: an older binary). What the clear reaches on a device is
// simulator and emulator evidence (docs/architecture/web-storage-policy.md).
import {AstryxWebData, setWebDataModuleForTesting} from './webData';
import type {Spec} from '../specs/web/NativeAstryxWebData';

afterEach(() => setWebDataModuleForTesting(undefined));

test('clear and setPolicy send one request object each and read the status; unavailable passes through, an unknown reason is error', async () => {
  const clear = jest.fn(async () => ({status: 'ok', reason: '', message: ''}));
  const setPolicy = jest.fn(async () => ({
    status: 'ok',
    reason: '',
    message: '',
  }));
  setWebDataModuleForTesting({
    getConstants: () => ({version: 1}),
    clear,
    setPolicy,
  } as unknown as Spec);
  expect(AstryxWebData.isAvailable()).toBe(true);
  expect(AstryxWebData.version()).toBe(1);
  // A binary before version 3 (or a project's runtime) does not say what of the network caches went: null.
  await expect(AstryxWebData.clear()).resolves.toEqual({
    ok: true,
    isHttpCacheCleared: null,
    isImageCacheCleared: null,
  });
  expect(clear).toHaveBeenCalledWith({});
  await expect(
    AstryxWebData.setPolicy({clearsWhenLastViewCloses: true}),
  ).resolves.toEqual({ok: true});
  expect(setPolicy).toHaveBeenCalledWith({clearsWhenLastViewCloses: true});
  await AstryxWebData.setPolicy({
    clearsWhenLastViewCloses: 'yes' as unknown as boolean,
  });
  expect(setPolicy).toHaveBeenLastCalledWith({clearsWhenLastViewCloses: false});
  clear.mockResolvedValueOnce({
    status: 'error',
    reason: 'unavailable',
    message: 'No WebView on this device',
  });
  await expect(AstryxWebData.clear()).resolves.toEqual({
    ok: false,
    reason: 'unavailable',
    message: 'No WebView on this device',
  });
  setPolicy.mockResolvedValueOnce({
    status: 'error',
    reason: 'something-new',
    message: 'later',
  });
  await expect(
    AstryxWebData.setPolicy({clearsWhenLastViewCloses: true}),
  ).resolves.toEqual({ok: false, reason: 'error', message: 'later'});
  clear.mockRejectedValueOnce(new Error('boom'));
  await expect(AstryxWebData.clear()).resolves.toMatchObject({
    ok: false,
    reason: 'error',
    message: 'boom',
  });
});

test('without the module no-module; an older binary unsupported; nothing rejects', async () => {
  setWebDataModuleForTesting(null);
  expect(AstryxWebData.isAvailable()).toBe(false);
  expect(AstryxWebData.version()).toBeNull();
  await expect(AstryxWebData.clear()).resolves.toMatchObject({
    ok: false,
    reason: 'no-module',
  });
  await expect(
    AstryxWebData.setPolicy({clearsWhenLastViewCloses: true}),
  ).resolves.toMatchObject({ok: false, reason: 'no-module'});
  setWebDataModuleForTesting({
    getConstants: () => ({version: 1}),
  } as unknown as Spec);
  await expect(AstryxWebData.clear()).resolves.toMatchObject({
    ok: false,
    reason: 'unsupported',
  });
  await expect(
    AstryxWebData.setPolicy({clearsWhenLastViewCloses: false}),
  ).resolves.toMatchObject({ok: false, reason: 'unsupported'});
});

test('the object is a member of the web capability module and the testing double records what it saw', async () => {
  const {AstryxPlatform} = require('../index') as typeof import('../index');
  expect(AstryxPlatform.capability('web')?.AstryxWebData).toBe(AstryxWebData);
  const {mockWebData, webDataState, mockPlatform} =
    require('../testing/index') as typeof import('../testing/index');
  const double = mockWebData();
  await expect(
    double.setPolicy({clearsWhenLastViewCloses: true}),
  ).resolves.toEqual({ok: true});
  await expect(double.clear()).resolves.toEqual({
    ok: true,
    isHttpCacheCleared: true,
    isImageCacheCleared: true,
  });
  expect(webDataState()).toEqual({clears: 1, clearsWhenLastViewCloses: true});
  mockPlatform({webData: 'absent'});
  await expect(AstryxWebData.clear()).resolves.toMatchObject({
    ok: false,
    reason: 'no-module',
  });
});

test('version 3: the app runtime says what of its network caches it emptied; a non-boolean reads null; a failure carries no flags', async () => {
  const clear = jest.fn(async () => ({
    status: 'ok',
    reason: '',
    message: '',
    isHttpCacheCleared: true,
    isImageCacheCleared: false,
  }));
  setWebDataModuleForTesting({
    getConstants: () => ({version: 3}),
    clear,
  } as unknown as Spec);
  await expect(AstryxWebData.clear()).resolves.toEqual({
    ok: true,
    isHttpCacheCleared: true,
    isImageCacheCleared: false,
  });
  clear.mockResolvedValueOnce({
    status: 'ok',
    reason: '',
    message: '',
    isHttpCacheCleared: 'yes',
    isImageCacheCleared: 1,
  } as never);
  await expect(AstryxWebData.clear()).resolves.toEqual({
    ok: true,
    isHttpCacheCleared: null,
    isImageCacheCleared: null,
  });
  clear.mockResolvedValueOnce({
    status: 'error',
    reason: 'unavailable',
    message: 'No WebView on this device',
    isHttpCacheCleared: true,
    isImageCacheCleared: true,
  });
  await expect(AstryxWebData.clear()).resolves.toEqual({
    ok: false,
    reason: 'unavailable',
    message: 'No WebView on this device',
  });
  // The frozen reason set: a reason this wrapper does not know reads `error`, never a new value.
  clear.mockResolvedValueOnce({
    status: 'error',
    reason: 'timeout',
    message: 'later',
    isHttpCacheCleared: false,
    isImageCacheCleared: false,
  });
  await expect(AstryxWebData.clear()).resolves.toEqual({
    ok: false,
    reason: 'error',
    message: 'later',
  });
});
