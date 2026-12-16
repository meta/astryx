// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxStorage over mocked TurboModules (the README's testing convention: `null` is the
// absent module, `{}` an older binary without the methods, a full object the current one). Files, the Keychain and the
// Android Keystore are simulator and emulator evidence, not Jest facts.
import {AstryxStorage, setStorageModuleForTesting} from './storage';
import type {Spec as StorageSpec} from '../specs/NativeAstryxStorage';

afterEach(() => {
  setStorageModuleForTesting(undefined);
});

/** An in-memory stand-in with the native result shapes. */
function memoryStorage(
  overrides: Partial<Record<keyof StorageSpec, unknown>> = {},
) {
  const map = new Map<string, string>();
  const ok = {status: 'ok', reason: '', message: ''};
  const module = {
    getConstants: () => ({version: 1}),
    getItem: jest.fn(async ({key}: {key: string}) =>
      map.has(key)
        ? {status: 'found', value: map.get(key), reason: '', message: ''}
        : {status: 'missing', value: '', reason: '', message: ''},
    ),
    setItem: jest.fn(async ({key, value}: {key: string; value: string}) => {
      map.set(key, value);
      return ok;
    }),
    removeItem: jest.fn(async ({key}: {key: string}) => {
      map.delete(key);
      return ok;
    }),
    getAllKeys: jest.fn(async ({prefix}: {prefix?: string}) => ({
      ...ok,
      keys: [...map.keys()]
        .filter(key => !prefix || key.startsWith(prefix))
        .sort(),
    })),
    clear: jest.fn(async ({prefix}: {prefix?: string}) => {
      for (const key of [...map.keys()]) {
        if (!prefix || key.startsWith(prefix)) {
          map.delete(key);
        }
      }
      return ok;
    }),
    getInfo: jest.fn(async () => ({
      ...ok,
      namespace: 'app',
      keyCount: map.size,
      usedBytes: 12,
      availableBytes: 1_000_000,
    })),
    ...overrides,
  };
  setStorageModuleForTesting(module as unknown as StorageSpec);
  return module;
}

test('JSON helpers round-trip, and a stored value that is not JSON is invalid-json', async () => {
  memoryStorage();
  await expect(
    AstryxStorage.setJSON('display', {mode: 'grid', size: 2}),
  ).resolves.toEqual({ok: true});
  await expect(AstryxStorage.getJSON('display')).resolves.toEqual({
    ok: true,
    value: {mode: 'grid', size: 2},
  });
  await expect(AstryxStorage.getJSON('absent')).resolves.toEqual({
    ok: true,
    value: null,
  });
  await AstryxStorage.set('broken', '{nope');
  await expect(AstryxStorage.getJSON('broken')).resolves.toMatchObject({
    ok: false,
    reason: 'invalid-json',
  });
  await expect(AstryxStorage.setJSON('fn', () => 1)).resolves.toMatchObject({
    ok: false,
    reason: 'invalid-json',
  });
});

test('errors are data: a native reason in the closed set passes through, anything else is error; a throw is error', async () => {
  memoryStorage({
    setItem: jest.fn(async () => ({
      status: 'error',
      reason: 'no-space',
      message: 'Disk full',
    })),
    getItem: jest.fn(async () => ({
      status: 'error',
      value: '',
      reason: 'weird',
      message: '',
    })),
    removeItem: jest.fn(async () => {
      throw new Error('bridge gone');
    }),
  });
  await expect(AstryxStorage.set('k', 'v')).resolves.toEqual({
    ok: false,
    reason: 'no-space',
    message: 'Disk full',
  });
  await expect(AstryxStorage.get('k')).resolves.toEqual({
    ok: false,
    reason: 'error',
  });
  await expect(AstryxStorage.remove('k')).resolves.toEqual({
    ok: false,
    reason: 'error',
    message: 'bridge gone',
  });
});

test('info reads the namespace and sizes defensively (an unknown available size is null)', async () => {
  memoryStorage({
    getInfo: jest.fn(async () => ({
      status: 'ok',
      namespace: 'preview-0123456789abcdef',
      keyCount: 2,
      usedBytes: 40,
      availableBytes: -1,
      reason: '',
      message: '',
      extra: true,
    })),
  });
  await expect(AstryxStorage.info()).resolves.toEqual({
    ok: true,
    namespace: 'preview-0123456789abcdef',
    keyCount: 2,
    usedBytes: 40,
    availableBytes: null,
  });
});

test('no-namespace (an unbound Android runtime, W2) passes through storage', async () => {
  memoryStorage({
    setItem: jest.fn(async () => ({
      status: 'error',
      reason: 'no-namespace',
      message: 'register the app runtime',
    })),
  });
  await expect(AstryxStorage.set('k', 'v')).resolves.toEqual({
    ok: false,
    reason: 'no-namespace',
    message: 'register the app runtime',
  });
});
