// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxWebData over a mocked TurboModule (null: absent; {}: an older binary). What the clear reaches on a device is
// simulator and emulator evidence (docs/architecture/web-storage-policy.md).
import {AstryxWebData, setWebDataModuleForTesting} from './webData';
import type {Spec} from '../specs/web/NativeAstryxWebData';

afterEach(() => setWebDataModuleForTesting(undefined));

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
