// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxStorage and AstryxSecureStorage over mocked TurboModules (the README's testing convention: `null` is the
// absent module, `{}` an older binary without the methods, a full object the current one). Files, the Keychain and the
// Android Keystore are simulator and emulator evidence, not Jest facts.
import {
  AstryxSecureStorage,
  AstryxStorage,
  setSecureStorageModuleForTesting,
  setStorageModuleForTesting,
} from './storage';
import type {Spec as SecureSpec} from '../specs/NativeAstryxSecureStorage';
import type {Spec as StorageSpec} from '../specs/NativeAstryxStorage';

afterEach(() => {
  setStorageModuleForTesting(undefined);
  setSecureStorageModuleForTesting(undefined);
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
      for (const key of [...map.keys()])
        if (!prefix || key.startsWith(prefix)) map.delete(key);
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

test('secure storage: options cross only when given (thisDeviceOnly always, default true); locked passes through', async () => {
  const setItem = jest.fn(async () => ({
    status: 'ok',
    reason: '',
    message: '',
  }));
  const getItem = jest.fn(async () => ({
    status: 'error',
    value: '',
    reason: 'locked',
    message: 'Device locked',
  }));
  setSecureStorageModuleForTesting({
    getConstants: () => ({version: 1}),
    setItem,
    getItem,
  } as unknown as SecureSpec);
  await expect(AstryxSecureStorage.set('token', 's3cret')).resolves.toEqual({
    ok: true,
  });
  expect(setItem).toHaveBeenLastCalledWith({
    key: 'token',
    value: 's3cret',
    thisDeviceOnly: true,
  });
  await AstryxSecureStorage.set('token', 's3cret', {thisDeviceOnly: false});
  expect(setItem).toHaveBeenLastCalledWith({
    key: 'token',
    value: 's3cret',
    thisDeviceOnly: false,
  });
  await AstryxSecureStorage.set('token', 's3cret', {
    accessible: 'whenUnlocked',
    thisDeviceOnly: true,
  });
  expect(setItem).toHaveBeenLastCalledWith({
    key: 'token',
    value: 's3cret',
    accessible: 'whenUnlocked',
    thisDeviceOnly: true,
  });
  await expect(AstryxSecureStorage.get('token')).resolves.toEqual({
    ok: false,
    reason: 'locked',
    message: 'Device locked',
  });
  await expect(AstryxSecureStorage.keys()).resolves.toMatchObject({
    ok: false,
    reason: 'unsupported',
  });
  setSecureStorageModuleForTesting(null);
  await expect(AstryxSecureStorage.get('token')).resolves.toEqual({
    ok: false,
    reason: 'no-module',
  });
});

test('secure storage version 2: requireUserPresence crosses only when set; a prompt goes with the read; the new reasons pass through', async () => {
  const setItem = jest.fn(async () => ({
    status: 'ok',
    reason: '',
    message: '',
  }));
  const getItem = jest.fn(async () => ({
    status: 'error',
    value: '',
    reason: 'cancelled',
    message: 'Dismissed',
  }));
  setSecureStorageModuleForTesting({
    getConstants: () => ({version: 2}),
    setItem,
    getItem,
  } as unknown as SecureSpec);
  await AstryxSecureStorage.set('token', 't', {requireUserPresence: true});
  expect(setItem).toHaveBeenLastCalledWith({
    key: 'token',
    value: 't',
    thisDeviceOnly: true,
    requireUserPresence: true,
  });
  await AstryxSecureStorage.set('token', 't', {requireUserPresence: false});
  expect(setItem).toHaveBeenLastCalledWith({
    key: 'token',
    value: 't',
    thisDeviceOnly: true,
  });
  await expect(
    AstryxSecureStorage.get('token', {prompt: 'Sign in to Projects'}),
  ).resolves.toEqual({ok: false, reason: 'cancelled', message: 'Dismissed'});
  expect(getItem).toHaveBeenLastCalledWith({
    key: 'token',
    prompt: 'Sign in to Projects',
  });
  getItem.mockResolvedValueOnce({
    status: 'error',
    value: '',
    reason: 'auth-failed',
    message: '',
  });
  await expect(AstryxSecureStorage.get('token')).resolves.toEqual({
    ok: false,
    reason: 'auth-failed',
  });
  expect(getItem).toHaveBeenLastCalledWith({key: 'token'});
  setItem.mockResolvedValueOnce({
    status: 'error',
    reason: 'unsupported-option',
    message: 'Android',
  });
  await expect(
    AstryxSecureStorage.set('token', 't', {requireUserPresence: true}),
  ).resolves.toEqual({
    ok: false,
    reason: 'unsupported-option',
    message: 'Android',
  });
});

test('AstryxSecureStorage.getJSON / setJSON (de)serialize like AstryxStorage, with the secret options passed through', async () => {
  const getItem = jest.fn(async () => ({
    status: 'found',
    value: '{"token":"t","expiresAt":1}',
    reason: '',
    message: '',
  }));
  const setItem = jest.fn(async () => ({
    status: 'ok',
    reason: '',
    message: '',
  }));
  setSecureStorageModuleForTesting({
    getConstants: () => ({version: 2}),
    getItem,
    setItem,
  } as never);
  await expect(
    AstryxSecureStorage.getJSON<{token: string}>('session'),
  ).resolves.toEqual({ok: true, value: {token: 't', expiresAt: 1}});
  await expect(
    AstryxSecureStorage.getJSON('session', {prompt: 'Sign in'}),
  ).resolves.toMatchObject({ok: true});
  expect(getItem).toHaveBeenLastCalledWith({key: 'session', prompt: 'Sign in'});
  getItem.mockResolvedValueOnce({
    status: 'missing',
    value: '',
    reason: '',
    message: '',
  });
  await expect(AstryxSecureStorage.getJSON('session')).resolves.toEqual({
    ok: true,
    value: null,
  });
  getItem.mockResolvedValueOnce({
    status: 'found',
    value: '{nope',
    reason: '',
    message: '',
  });
  await expect(AstryxSecureStorage.getJSON('session')).resolves.toMatchObject({
    ok: false,
    reason: 'invalid-json',
  });
  getItem.mockResolvedValueOnce({
    status: 'error',
    value: '',
    reason: 'locked',
    message: '',
  });
  await expect(AstryxSecureStorage.getJSON('session')).resolves.toEqual({
    ok: false,
    reason: 'locked',
  });
  await expect(
    AstryxSecureStorage.setJSON(
      'session',
      {token: 't'},
      {thisDeviceOnly: true},
    ),
  ).resolves.toEqual({ok: true});
  expect(setItem).toHaveBeenLastCalledWith({
    key: 'session',
    value: '{"token":"t"}',
    thisDeviceOnly: true,
  });
  const cycle: Record<string, unknown> = {};
  cycle.self = cycle;
  await expect(
    AstryxSecureStorage.setJSON('session', cycle),
  ).resolves.toMatchObject({ok: false, reason: 'invalid-json'});
  await expect(
    AstryxSecureStorage.setJSON('session', undefined),
  ).resolves.toEqual({
    ok: false,
    reason: 'invalid-json',
    message: 'Not representable as JSON',
  });
  expect(setItem).toHaveBeenCalledTimes(1);
  setSecureStorageModuleForTesting(undefined);
});

test('secure storage version 3: capabilities() reads the constants; null before version 3 or without the module', () => {
  setSecureStorageModuleForTesting({
    getConstants: () => ({version: 2}),
  } as unknown as SecureSpec);
  expect(AstryxSecureStorage.capabilities()).toBeNull();
  setSecureStorageModuleForTesting({
    getConstants: () => ({
      version: 3,
      isUserPresenceAvailable: true,
      accessibleClasses: ['afterFirstUnlock', 'whenUnlocked', 'bogus'],
      biometry: 'faceID',
    }),
  } as unknown as SecureSpec);
  expect(AstryxSecureStorage.capabilities()).toEqual({
    isUserPresenceAvailable: true,
    accessibleClasses: ['afterFirstUnlock', 'whenUnlocked'],
    biometry: 'faceID',
  });
  setSecureStorageModuleForTesting({
    getConstants: () => ({
      version: 3,
      isUserPresenceAvailable: false,
      accessibleClasses: ['afterFirstUnlock'],
      biometry: '',
    }),
  } as unknown as SecureSpec);
  expect(AstryxSecureStorage.capabilities()).toEqual({
    isUserPresenceAvailable: false,
    accessibleClasses: ['afterFirstUnlock'],
    biometry: null,
  });
  setSecureStorageModuleForTesting(null);
  expect(AstryxSecureStorage.capabilities()).toBeNull();
});

test('no-namespace (an unbound Android runtime, W2) passes through storage and secure storage', async () => {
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
  setSecureStorageModuleForTesting({
    getConstants: () => ({version: 3}),
    getItem: jest.fn(async () => ({
      status: 'error',
      value: '',
      reason: 'no-namespace',
      message: '',
    })),
  } as unknown as SecureSpec);
  await expect(AstryxSecureStorage.get('k')).resolves.toEqual({
    ok: false,
    reason: 'no-namespace',
  });
});
