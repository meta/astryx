// Copyright (c) Meta Platforms, Inc. and affiliates.

/** AstryxAppearance over mocked modules: the saved choice, setting and forgetting it, the refusals and a newer binary. */
import {AstryxAppearance} from './appearanceOverride';
import {
  appearanceInForce,
  mockAppearance,
  mockPlatform,
  resetPlatformForTesting,
  scriptAppearanceLaunchLink,
  scriptAppearanceOverride,
} from '../testing';
import type {PlatformMock} from '../testing';

let mock: PlatformMock | null = null;
const use = (shapes: Parameters<typeof mockPlatform>[0]): void => {
  mock = mockPlatform(shapes);
};
afterEach(() => {
  mock?.restore();
  mock = null;
});

test('without the module: the choice reads system and setOverride answers no-module', async () => {
  use({appearance: 'absent'});
  expect(AstryxAppearance.isAvailable()).toBe(false);
  expect(AstryxAppearance.getOverride()).toBe('system');
  const result = await AstryxAppearance.setOverride('dark');
  expect(result).toMatchObject({ok: false, reason: 'no-module'});
});

test('the choice an earlier launch saved is read once from the constants', () => {
  scriptAppearanceOverride('dark');
  use({appearance: 'current'});
  expect(AstryxAppearance.isAvailable()).toBe(true);
  expect(AstryxAppearance.version()).toBe(1);
  expect(AstryxAppearance.getOverride()).toBe('dark');
});

test('setOverride saves the choice, getOverride follows it, and system forgets it', async () => {
  use({appearance: 'current'});
  expect(AstryxAppearance.getOverride()).toBe('system');
  await expect(AstryxAppearance.setOverride('light')).resolves.toEqual({
    ok: true,
    override: 'light',
  });
  expect(AstryxAppearance.getOverride()).toBe('light');
  await expect(AstryxAppearance.setOverride('system')).resolves.toEqual({
    ok: true,
    override: 'system',
  });
  expect(AstryxAppearance.getOverride()).toBe('system');
});

test('an unknown value is invalid without reaching the module, and the choice stays', async () => {
  use({appearance: 'current'});
  await AstryxAppearance.setOverride('dark');
  const result = await AstryxAppearance.setOverride('sepia' as never);
  expect(result).toMatchObject({ok: false, reason: 'invalid'});
  expect(AstryxAppearance.getOverride()).toBe('dark');
});

test("a native refusal keeps the module's reason (a Preview project's runtime: not-allowed) and leaves the choice", async () => {
  use({
    appearance: {
      getConstants: () => ({version: 1, initialOverride: 'system'}),
      setOverride: async () => ({
        status: 'error',
        reason: 'not-allowed',
        message: 'project',
        override: 'system',
      }),
    },
  });
  const result = await AstryxAppearance.setOverride('dark');
  expect(result).toMatchObject({ok: false, reason: 'not-allowed'});
  expect(AstryxAppearance.getOverride()).toBe('system');
});

test('an unknown saved value or reason from a newer binary reads safely', async () => {
  use({
    appearance: {
      getConstants: () => ({version: 2, initialOverride: 'sepia'}),
      setOverride: async () => ({
        status: 'error',
        reason: 'brand-new-reason',
        message: '',
        override: 'sepia',
      }),
    },
  });
  expect(AstryxAppearance.getOverride()).toBe('system');
  const result = await AstryxAppearance.setOverride('dark');
  expect(result).toMatchObject({ok: false, reason: 'error'});
});

test('persist defaults to true: the request carries no persist field and the choice is saved', async () => {
  const requests: unknown[] = [];
  use({
    appearance: {
      getConstants: () => ({version: 2, initialOverride: 'system'}),
      setOverride: async (request: unknown) => {
        requests.push(request);
        return {status: 'ok', reason: '', message: '', override: 'dark'};
      },
    },
  });
  await expect(AstryxAppearance.setOverride('dark')).resolves.toEqual({
    ok: true,
    override: 'dark',
  });
  await expect(
    AstryxAppearance.setOverride('dark', {persist: true}),
  ).resolves.toEqual({ok: true, override: 'dark'});
  expect(requests).toEqual([{override: 'dark'}, {override: 'dark'}]);
  expect(AstryxAppearance.getOverride()).toBe('dark');
});

test('persist: false applies for this run only: getOverride keeps the saved choice, and setOverride(getOverride()) restores it', async () => {
  scriptAppearanceOverride('light');
  use({appearance: 'current'});
  await expect(
    AstryxAppearance.setOverride('dark', {persist: false}),
  ).resolves.toEqual({ok: true, override: 'dark'});
  expect(appearanceInForce()).toBe('dark');
  expect(AstryxAppearance.getOverride()).toBe('light');
  await expect(
    AstryxAppearance.setOverride('system', {persist: false}),
  ).resolves.toEqual({ok: true, override: 'system'});
  expect(AstryxAppearance.getOverride()).toBe('light');
  // Restoring: the saved choice again (saved again, unchanged).
  await expect(
    AstryxAppearance.setOverride(AstryxAppearance.getOverride()),
  ).resolves.toEqual({ok: true, override: 'light'});
  expect(appearanceInForce()).toBe('light');
  expect(AstryxAppearance.getOverride()).toBe('light');
});

test('persist: false sends persist false to a version 2 binary', async () => {
  const requests: unknown[] = [];
  use({
    appearance: {
      getConstants: () => ({version: 2, initialOverride: 'light'}),
      setOverride: async (request: unknown) => {
        requests.push(request);
        return {status: 'ok', reason: '', message: '', override: 'dark'};
      },
    },
  });
  await expect(
    AstryxAppearance.setOverride('dark', {persist: false}),
  ).resolves.toEqual({ok: true, override: 'dark'});
  expect(requests).toEqual([{override: 'dark', persist: false}]);
  expect(AstryxAppearance.getOverride()).toBe('light');
});

test('an older binary (version 1) answers unsupported for persist: false and is never called (it would save)', async () => {
  let calls = 0;
  use({
    appearance: {
      getConstants: () => ({version: 1, initialOverride: 'light'}),
      setOverride: async () => {
        calls++;
        return {status: 'ok', reason: '', message: '', override: 'dark'};
      },
    },
  });
  const result = await AstryxAppearance.setOverride('dark', {persist: false});
  expect(result).toMatchObject({ok: false, reason: 'unsupported'});
  expect(calls).toBe(0);
  expect(AstryxAppearance.getOverride()).toBe('light');
  // The saved path still works there.
  await expect(AstryxAppearance.setOverride('dark')).resolves.toEqual({
    ok: true,
    override: 'dark',
  });
  expect(calls).toBe(1);
});

test("the first release ('old') answers unsupported for persist: false; without the module it is no-module", async () => {
  use({appearance: 'old'});
  await expect(
    AstryxAppearance.setOverride('dark', {persist: false}),
  ).resolves.toMatchObject({ok: false, reason: 'unsupported'});
  mock?.restore();
  use({appearance: 'absent'});
  await expect(
    AstryxAppearance.setOverride('dark', {persist: false}),
  ).resolves.toMatchObject({ok: false, reason: 'no-module'});
});

test('/testing mockAppearance covers the persist option', async () => {
  const appearance = mockAppearance();
  await expect(
    appearance.setOverride('dark', {persist: false}),
  ).resolves.toEqual({ok: true, override: 'dark'});
  expect(appearance.getOverride()).toBe('system');
  expect(appearanceInForce()).toBe('dark');
  await expect(appearance.setOverride('light')).resolves.toEqual({
    ok: true,
    override: 'light',
  });
  expect(appearance.getOverride()).toBe('light');
  expect(appearanceInForce()).toBe('light');
  resetPlatformForTesting();
});

test('getRunOverride: null while the saved choice is in force, the run-only value after persist: false, null again after a saved change', async () => {
  scriptAppearanceOverride('light');
  use({appearance: 'current'});
  expect(AstryxAppearance.getRunOverride()).toBeNull();
  await AstryxAppearance.setOverride('dark', {persist: false});
  expect(AstryxAppearance.getRunOverride()).toBe('dark');
  await AstryxAppearance.setOverride('system', {persist: false});
  expect(AstryxAppearance.getRunOverride()).toBe('system');
  await AstryxAppearance.setOverride('light');
  expect(AstryxAppearance.getRunOverride()).toBeNull();
  expect(AstryxAppearance.getOverride()).toBe('light');
});

test("getRunOverride reads the launch link's mode synchronously, so the first render agrees with the first frame", () => {
  scriptAppearanceOverride('light');
  scriptAppearanceLaunchLink('dark');
  use({appearance: 'current'});
  expect(AstryxAppearance.getRunOverride()).toBe('dark');
  expect(AstryxAppearance.getOverride()).toBe('light');
  expect(
    AstryxAppearance.getRunOverride() ?? AstryxAppearance.getOverride(),
  ).toBe('dark');
  expect(appearanceInForce()).toBe('dark');
});

test('getRunOverride on a binary without the method, without the module, or on a misbehaving one reads null and never throws', () => {
  // A binary without getRunOverride (the method is detected, not a revision).
  use({
    appearance: {
      getConstants: () => ({version: 2, initialOverride: 'light'}),
      setOverride: async () => ({
        status: 'ok',
        reason: '',
        message: '',
        override: 'light',
      }),
    },
  });
  expect(AstryxAppearance.getRunOverride()).toBeNull();
  mock?.restore();
  use({appearance: 'old'});
  expect(AstryxAppearance.getRunOverride()).toBeNull();
  mock?.restore();
  use({appearance: 'absent'});
  expect(AstryxAppearance.getRunOverride()).toBeNull();
  mock?.restore();
  // With the method: a value is read at any revision; '' (none), an unknown value and a throw all read null.
  use({
    appearance: {
      getConstants: () => ({version: 1}),
      getRunOverride: () => 'dark',
    },
  });
  expect(AstryxAppearance.getRunOverride()).toBe('dark');
  mock?.restore();
  use({
    appearance: {getConstants: () => ({version: 2}), getRunOverride: () => ''},
  });
  expect(AstryxAppearance.getRunOverride()).toBeNull();
  mock?.restore();
  use({
    appearance: {
      getConstants: () => ({version: 2}),
      getRunOverride: () => 'sepia',
    },
  });
  expect(AstryxAppearance.getRunOverride()).toBeNull();
  mock?.restore();
  use({
    appearance: {
      getConstants: () => ({version: 2}),
      getRunOverride: () => {
        throw new Error('boom');
      },
    },
  });
  expect(AstryxAppearance.getRunOverride()).toBeNull();
});

test('/testing mockAppearance covers getRunOverride', async () => {
  const appearance = mockAppearance();
  expect(appearance.getRunOverride()).toBeNull();
  await appearance.setOverride('dark', {persist: false});
  expect(appearance.getRunOverride()).toBe('dark');
  await appearance.setOverride('dark');
  expect(appearance.getRunOverride()).toBeNull();
  scriptAppearanceLaunchLink('light');
  expect(appearance.getRunOverride()).toBe('light');
  resetPlatformForTesting();
  expect(mockAppearance().getRunOverride()).toBeNull();
});
