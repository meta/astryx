// Copyright (c) Meta Platforms, Inc. and affiliates.

/** prefetchImages / clearImageCache: what reaches the image cache module, its answers, and React Native's fallback. */
import {Image as RNImage} from 'react-native';
import {
  mockPlatform,
  resetPlatformForTesting,
  setImagesModuleForTesting,
} from '../../platform/src/testing/index';
import {clearImageCache, prefetchImages} from './imageCache';

afterEach(() => {
  resetPlatformForTesting();
  jest.restoreAllMocks();
});

describe('prefetchImages', () => {
  it('sends each URL once with the cache policy and answers the counts', async () => {
    mockPlatform({});
    const prefetch = jest.fn(
      async (request: {uris: ReadonlyArray<string>; cachePolicy: string}) => ({
        status: 'partial',
        loaded: request.uris.length - 1,
        failed: 1,
        reason: 'fetch-failed',
        message: '',
      }),
    );
    setImagesModuleForTesting({getConstants: () => ({version: 1}), prefetch});
    await expect(
      prefetchImages(
        [
          'https://e.com/a.jpg',
          'https://e.com/a.jpg',
          ' ',
          'https://e.com/b.jpg',
        ],
        {cachePolicy: 'disk'},
      ),
    ).resolves.toEqual({loaded: 1, failed: 1});
    expect(prefetch).toHaveBeenCalledWith({
      uris: ['https://e.com/a.jpg', 'https://e.com/b.jpg'],
      cachePolicy: 'disk',
    });
    await prefetchImages(['https://e.com/c.jpg']);
    expect(prefetch.mock.calls[1]?.[0].cachePolicy).toBe('memoryDisk');
  });

  it('nothing to load answers zero without calling native', async () => {
    mockPlatform({});
    const prefetch = jest.fn();
    setImagesModuleForTesting({getConstants: () => ({version: 1}), prefetch});
    await expect(prefetchImages([])).resolves.toEqual({loaded: 0, failed: 0});
    expect(prefetch).not.toHaveBeenCalled();
  });

  it("without the module, or refused in a namespaced runtime, uses React Native's Image.prefetch", async () => {
    mockPlatform({images: 'absent'});
    const rn = jest
      .spyOn(RNImage, 'prefetch')
      .mockImplementation(async (uri: string) => !uri.includes('bad'));
    await expect(
      prefetchImages(['https://e.com/a.jpg', 'https://e.com/bad.jpg']),
    ).resolves.toEqual({loaded: 1, failed: 1});
    expect(rn).toHaveBeenCalledTimes(2);
    setImagesModuleForTesting({
      getConstants: () => ({version: 1}),
      prefetch: async () => ({
        status: 'not-allowed',
        loaded: 0,
        failed: 0,
        reason: 'not-allowed',
        message: '',
      }),
    });
    await expect(prefetchImages(['https://e.com/a.jpg'])).resolves.toEqual({
      loaded: 1,
      failed: 0,
    });
  });

  it('a total network failure is not retried through React Native', async () => {
    mockPlatform({});
    setImagesModuleForTesting({
      getConstants: () => ({version: 1}),
      prefetch: async () => ({
        status: 'unavailable',
        loaded: 0,
        failed: 2,
        reason: 'fetch-failed',
        message: '',
      }),
    });
    const rn = jest.spyOn(RNImage, 'prefetch');
    await expect(
      prefetchImages(['https://e.com/a.jpg', 'https://e.com/b.jpg']),
    ).resolves.toEqual({loaded: 0, failed: 2});
    expect(rn).not.toHaveBeenCalled();
  });
});

describe('clearImageCache', () => {
  it('clears both caches by default, or the one named', async () => {
    mockPlatform({});
    const clearCache = jest.fn(async () => ({
      status: 'ok',
      reason: '',
      message: '',
    }));
    setImagesModuleForTesting({getConstants: () => ({version: 1}), clearCache});
    await clearImageCache();
    await clearImageCache({disk: false});
    expect(clearCache.mock.calls).toEqual([
      [{memory: true, disk: true}],
      [{memory: true, disk: false}],
    ]);
  });

  it('does nothing without the module', async () => {
    mockPlatform({images: 'absent'});
    await expect(clearImageCache()).resolves.toBeUndefined();
  });
});
