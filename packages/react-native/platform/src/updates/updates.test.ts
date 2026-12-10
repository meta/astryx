// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxUpdates over a scripted provider and the testing fakes: the provider's answers read gracefully, the https rule,
// "Not now" kept in storage, install through the system opener, and the Preview project's refusal. Timing is
// useAppUpdate.test.tsx's.
import {Linking} from 'react-native';
import {CURRENT_MODULE_VERSIONS, mockPlatform} from '../testing';
import {
  AstryxUpdates,
  DISMISSED_KEY,
  resetUpdatesForTesting,
  runningApp,
} from './updates';
import type {UpdateCheckResult, UpdateProvider} from './types';

const MARKER = '__astryxPreviewPrelude';
const AstryxStorageVersion = () => CURRENT_MODULE_VERSIONS.storage;

afterEach(() => {
  resetUpdatesForTesting();
  delete (globalThis as Record<string, unknown>)[MARKER];
  // The preset's Linking.openURL is already a jest.fn: restoring the spy keeps its calls, so they are cleared too.
  jest.clearAllMocks();
  jest.restoreAllMocks();
});

const provider = (
  answer: () => Promise<unknown> | unknown,
  id = 'test',
): UpdateProvider => ({
  id,
  check: async () => (await answer()) as UpdateCheckResult,
});
const OFFER = {
  ok: true,
  available: true,
  version: '14',
  installUrl: 'https://builds.example.com/install/14',
  publishedAt: '2026-11-11T20:00:00Z',
  basis: 'build',
} as const;

test('without a provider: no-provider; a registered one is asked with what this binary is', async () => {
  const platform = mockPlatform({platformInfo: 'current', storage: 'current'});
  expect(AstryxUpdates.isAvailable()).toBe(true);
  expect(AstryxUpdates.version()).toBe(AstryxStorageVersion());
  expect(AstryxUpdates.hasProvider()).toBe(false);
  await expect(AstryxUpdates.check()).resolves.toEqual({
    ok: false,
    reason: 'no-provider',
    message: expect.any(String),
  });
  const check = jest.fn(async () => OFFER);
  const unregister = AstryxUpdates.registerProvider({id: 'scripted', check});
  expect(AstryxUpdates.hasProvider()).toBe(true);
  await expect(AstryxUpdates.check()).resolves.toEqual({
    ok: true,
    available: true,
    version: '14',
    installUrl: 'https://builds.example.com/install/14',
    publishedAt: '2026-11-11T20:00:00Z',
    basis: 'build',
  });
  expect(check).toHaveBeenCalledWith({
    platform: 'ios',
    identifier: 'org.example.test',
    version: '0.0.0',
    build: '1',
    installedAt: '2026-01-01T00:00:00Z',
  });
  expect(AstryxUpdates.lastResult()).toMatchObject({ok: true, version: '14'});
  expect(AstryxUpdates.lastAnsweredAt()).not.toBeNull();
  unregister();
  expect(AstryxUpdates.hasProvider()).toBe(false);
  platform.restore();
});

test('runningApp reads null for what the binary cannot say (no module, empty constants)', () => {
  const platform = mockPlatform({platformInfo: 'absent'});
  expect(runningApp()).toEqual({
    platform: 'ios',
    identifier: null,
    version: null,
    build: null,
    installedAt: null,
  });
  platform.restore();
  const old = mockPlatform({
    platformInfo: {
      getConstants: () => ({
        version: 3,
        app: {version: '', build: '7', identifier: 'org.example'},
      }),
    } as never,
  });
  expect(runningApp()).toEqual({
    platform: 'ios',
    identifier: 'org.example',
    version: null,
    build: '7',
    installedAt: null,
  });
  old.restore();
});

test("the provider's answers are read gracefully: its reasons, the common ones, unknown tokens, throws, malformed offers", async () => {
  const platform = mockPlatform({platformInfo: 'current', storage: 'current'});
  const cases: Array<[unknown, Record<string, unknown>]> = [
    [
      {ok: true, available: false},
      {ok: true, available: false},
    ],
    [
      {ok: false, reason: 'no-answer'},
      {ok: false, reason: 'no-answer'},
    ],
    [
      {ok: false, reason: 'refused', message: 'HTTP 403'},
      {ok: false, reason: 'refused', message: 'HTTP 403'},
    ],
    [
      {ok: false, reason: 'unavailable'},
      {ok: false, reason: 'unavailable'},
    ],
    [
      {ok: false, reason: 'no-module'},
      {ok: false, reason: 'no-module'},
    ],
    [
      {ok: false, reason: 'something-new'},
      {ok: false, reason: 'error'},
    ],
    [{ok: false}, {ok: false, reason: 'error'}],
    [undefined, {ok: false, reason: 'error'}],
    ['yes', {ok: false, reason: 'error'}],
    [
      {ok: true, available: true, installUrl: 'https://builds.example.com/x'},
      {ok: false, reason: 'error'},
    ],
    [
      {
        ok: true,
        available: true,
        version: '14',
        installUrl: 'http://builds.example.com/x',
      },
      {ok: false, reason: 'unsupported-url'},
    ],
    // eslint-disable-next-line no-script-url -- the refused input under test
    [
      {
        ok: true,
        available: true,
        version: '14',
        installUrl: 'javascript:alert(1)',
      },
      {ok: false, reason: 'unsupported-url'},
    ],
    [
      {
        ok: true,
        available: true,
        version: '14',
        installUrl: 'itms-services://?action=download-manifest',
      },
      {ok: false, reason: 'unsupported-url'},
    ],
    [
      {ok: true, available: true, version: '14'},
      {
        ok: false,
        reason: 'unsupported-url',
        message: expect.stringContaining('without an install URL'),
      },
    ],
    // A plain authority: userinfo, whitespace and backslashes are refused beneath the provider's allow-list.
    [
      {
        ok: true,
        available: true,
        version: '14',
        installUrl: 'https://user:pw@builds.example.com/x',
      },
      {ok: false, reason: 'unsupported-url'},
    ],
    [
      {
        ok: true,
        available: true,
        version: '14',
        installUrl: 'https://builds.example.com\\@evil.example/x',
      },
      {ok: false, reason: 'unsupported-url'},
    ],
    [
      {
        ok: true,
        available: true,
        version: '14',
        installUrl: 'https://builds.example.com:8443/x?y=1#z',
      },
      {
        ok: true,
        available: true,
        installUrl: 'https://builds.example.com:8443/x?y=1#z',
      },
    ],
    [
      {
        ok: true,
        available: true,
        version: '14',
        installUrl: 'https://builds.example.com',
      },
      {ok: true, available: true, installUrl: 'https://builds.example.com'},
    ],
    // Unknown fields and an unknown basis are dropped; whitespace is trimmed.
    [
      {
        ok: true,
        available: true,
        version: ' 15 ',
        installUrl: ' https://builds.example.com/15 ',
        basis: 'guess',
        extra: 1,
      },
      {
        ok: true,
        available: true,
        version: '15',
        installUrl: 'https://builds.example.com/15',
      },
    ],
  ];
  for (const [answer, expected] of cases) {
    AstryxUpdates.registerProvider(provider(() => answer));
    const result = await AstryxUpdates.check();
    expect([answer, result]).toEqual([
      answer,
      expect.objectContaining(expected),
    ]);
    if (expected.ok === true && expected.available === true)
      expect(result).not.toHaveProperty('basis');
  }
  AstryxUpdates.registerProvider(
    provider(() => {
      throw new Error('boom');
    }),
  );
  await expect(AstryxUpdates.check()).resolves.toEqual({
    ok: false,
    reason: 'error',
    message: 'boom',
  });
  // `no-answer` is not a real answer: lastAnsweredAt stays as it was.
  resetUpdatesForTesting();
  AstryxUpdates.registerProvider(
    provider(() => ({ok: false, reason: 'no-answer'})),
  );
  await AstryxUpdates.check();
  expect(AstryxUpdates.lastAnsweredAt()).toBeNull();
  AstryxUpdates.registerProvider(
    provider(() => ({ok: false, reason: 'refused'})),
  );
  await AstryxUpdates.check();
  expect(AstryxUpdates.lastAnsweredAt()).not.toBeNull();
  platform.restore();
});

test('registerProvider forgets the last answer, so a provider registered after a no-provider check is asked at once (no hold)', async () => {
  const platform = mockPlatform({platformInfo: 'current', storage: 'current'});
  await AstryxUpdates.check();
  // `no-provider` is remembered for diagnostics but is no real answer: no hold starts.
  expect(AstryxUpdates.lastResult()).toMatchObject({reason: 'no-provider'});
  expect(AstryxUpdates.lastAnsweredAt()).toBeNull();
  AstryxUpdates.registerProvider(
    provider(() => ({ok: true, available: false})),
  );
  await AstryxUpdates.check();
  expect(AstryxUpdates.lastAnsweredAt()).not.toBeNull();
  // A new provider (a replacement) forgets the held answer too.
  AstryxUpdates.registerProvider(provider(() => OFFER));
  expect(AstryxUpdates.lastResult()).toBeNull();
  expect(AstryxUpdates.lastAnsweredAt()).toBeNull();
  await expect(AstryxUpdates.offer()).resolves.toBeNull();
  platform.restore();
});

test('a dismiss that lands while the first storage read is in flight wins over the stored value', async () => {
  const platform = mockPlatform({platformInfo: 'current', storage: 'current'});
  const {AstryxStorage} =
    jest.requireActual<typeof import('../storage/storage')>(
      '../storage/storage',
    );
  await AstryxStorage.set(DISMISSED_KEY, '13');
  resetUpdatesForTesting();
  const reading = AstryxUpdates.isDismissed('13'); // starts the storage read
  await AstryxUpdates.dismiss('14'); // lands before the read settles
  await reading;
  await expect(AstryxUpdates.isDismissed('14')).resolves.toBe(true);
  await expect(AstryxUpdates.isDismissed('13')).resolves.toBe(false);
  await expect(AstryxStorage.get(DISMISSED_KEY)).resolves.toEqual({
    ok: true,
    value: '14',
  });
  platform.restore();
});

test('subscribe: listeners hear a check answer, a dismiss, a provider registered or removed; a throwing listener stops nobody', async () => {
  const platform = mockPlatform({platformInfo: 'current', storage: 'current'});
  const heard: string[] = [];
  const unsubscribe = AstryxUpdates.subscribe(() => {
    const result = AstryxUpdates.lastResult();
    heard.push(result === null ? 'none' : result.ok ? 'ok' : result.reason);
  });
  const thrower = AstryxUpdates.subscribe(() => {
    throw new Error('listener');
  });
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  await AstryxUpdates.check(); // no-provider
  const unregister = AstryxUpdates.registerProvider(provider(() => OFFER)); // forgets the answer
  await AstryxUpdates.check(); // ok
  await AstryxUpdates.dismiss('14');
  unregister();
  expect(heard).toEqual(['no-provider', 'none', 'ok', 'ok', 'ok']);
  expect(warn).toHaveBeenCalledTimes(5);
  unsubscribe();
  thrower();
  await AstryxUpdates.check();
  expect(heard).toHaveLength(5);
  expect(() => AstryxUpdates.subscribe('nope' as never)).toThrow(TypeError);
  platform.restore();
});

test('concurrent checks share one provider call', async () => {
  const platform = mockPlatform({platformInfo: 'current', storage: 'current'});
  let release!: () => void;
  const check = jest.fn(
    () =>
      new Promise<UpdateCheckResult>(resolve => {
        release = () => resolve(OFFER);
      }),
  );
  AstryxUpdates.registerProvider({id: 'slow', check});
  const first = AstryxUpdates.check();
  const second = AstryxUpdates.check();
  expect(check).toHaveBeenCalledTimes(1);
  release();
  expect(await first).toBe(await second);
  const third = AstryxUpdates.check();
  expect(check).toHaveBeenCalledTimes(2);
  release();
  expect(await third).toMatchObject({ok: true, version: '14'});
  platform.restore();
});

test('registerProvider refuses a malformed provider', () => {
  expect(() => AstryxUpdates.registerProvider({} as never)).toThrow(TypeError);
  expect(() => AstryxUpdates.registerProvider({id: 'x'} as never)).toThrow(
    TypeError,
  );
  expect(AstryxUpdates.hasProvider()).toBe(false);
});

test('Not now: dismiss keeps the version in storage under the updates key; the offer hides until another version', async () => {
  const platform = mockPlatform({platformInfo: 'current', storage: 'current'});
  const {AstryxStorage} =
    jest.requireActual<typeof import('../storage/storage')>(
      '../storage/storage',
    );
  AstryxUpdates.registerProvider(provider(() => OFFER));
  await AstryxUpdates.check();
  await expect(AstryxUpdates.offer()).resolves.toMatchObject({version: '14'});
  await expect(AstryxUpdates.dismiss('')).resolves.toEqual({
    ok: false,
    reason: 'invalid-version',
    message: expect.any(String),
  });
  await expect(AstryxUpdates.dismiss('14')).resolves.toEqual({ok: true});
  await expect(AstryxStorage.get(DISMISSED_KEY)).resolves.toEqual({
    ok: true,
    value: '14',
  });
  await expect(AstryxUpdates.isDismissed('14')).resolves.toBe(true);
  await expect(AstryxUpdates.offer()).resolves.toBeNull();
  await expect(AstryxUpdates.install()).resolves.toEqual({
    ok: false,
    reason: 'no-offer',
    message: expect.any(String),
  });
  // A newer version is offered again.
  AstryxUpdates.registerProvider(
    provider(() => ({
      ...OFFER,
      version: '15',
      installUrl: 'https://builds.example.com/install/15',
    })),
  );
  await AstryxUpdates.check();
  await expect(AstryxUpdates.offer()).resolves.toMatchObject({version: '15'});
  // The next launch reads the dismissal from storage.
  resetUpdatesForTesting();
  AstryxUpdates.registerProvider(provider(() => OFFER));
  await AstryxUpdates.check();
  await expect(AstryxUpdates.offer()).resolves.toBeNull();
  platform.restore();
});

test('without storage: not available (its persistence is missing), yet Not now holds for this launch (ok, in memory)', async () => {
  const platform = mockPlatform({platformInfo: 'current', storage: 'absent'});
  expect(AstryxUpdates.isAvailable()).toBe(false);
  expect(AstryxUpdates.version()).toBeNull();
  AstryxUpdates.registerProvider(provider(() => OFFER));
  await AstryxUpdates.check();
  await expect(AstryxUpdates.dismiss('14')).resolves.toEqual({ok: true});
  await expect(AstryxUpdates.offer()).resolves.toBeNull();
  platform.restore();
});

test('install opens the https installUrl with the system opener and nothing else', async () => {
  const platform = mockPlatform({platformInfo: 'current', storage: 'current'});
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true as never);
  AstryxUpdates.registerProvider(provider(() => OFFER));
  await AstryxUpdates.check();
  await expect(AstryxUpdates.install()).resolves.toEqual({ok: true});
  expect(open).toHaveBeenCalledTimes(1);
  expect(open).toHaveBeenCalledWith('https://builds.example.com/install/14');
  open.mockRejectedValueOnce(new Error('no handler'));
  await expect(AstryxUpdates.install()).resolves.toEqual({
    ok: false,
    reason: 'error',
    message: 'no handler',
  });
  platform.restore();
});

test("a Preview project's runtime: not-allowed everywhere, no provider taken, nothing offered or opened", async () => {
  const platform = mockPlatform({platformInfo: 'current', storage: 'current'});
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true as never);
  (globalThis as Record<string, unknown>)[MARKER] = {version: 1};
  expect(AstryxUpdates.isAvailable()).toBe(false);
  const check = jest.fn(async () => OFFER);
  AstryxUpdates.registerProvider({id: 'scripted', check});
  expect(AstryxUpdates.hasProvider()).toBe(false);
  await expect(AstryxUpdates.check()).resolves.toMatchObject({
    ok: false,
    reason: 'not-allowed',
  });
  await expect(AstryxUpdates.dismiss('14')).resolves.toMatchObject({
    ok: false,
    reason: 'not-allowed',
  });
  await expect(AstryxUpdates.install()).resolves.toMatchObject({
    ok: false,
    reason: 'not-allowed',
  });
  await expect(AstryxUpdates.offer()).resolves.toBeNull();
  await expect(AstryxUpdates.isDismissed('14')).resolves.toBe(false);
  expect(check).not.toHaveBeenCalled();
  expect(open).not.toHaveBeenCalled();
  platform.restore();
});
