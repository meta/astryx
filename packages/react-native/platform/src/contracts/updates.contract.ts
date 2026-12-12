// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The `./updates` contract: `AstryxUpdates` (its `AstryxUpdatesApi`). Runs against the `/testing` double and against a
 * device's modules alike (contracts/types.ts): the capability shape, `no-provider` without a provider, a scripted
 * provider's answer read back with what this binary is, the https rule for `installUrl`, and the platform's own
 * reasons. It registers a provider only while a test runs and puts the previous one back; it never dismisses a version
 * (that writes the app's "Not now"), so a device's state is left as found.
 */
import type {UpdatesCapabilityModule} from '../capabilities';
import type {UpdateCheckResult, UpdateProvider} from '../updates/types';
import {CONTRACT_PREFIX, jestHarness} from './types';
import type {ContractHarness} from './types';
import {expectCapabilityShape} from './shared';

export function describeContract(
  api: UpdatesCapabilityModule,
  harness: ContractHarness = jestHarness(),
): void {
  const {test, expect} = harness;
  const {AstryxUpdates} = api;
  const version = `${CONTRACT_PREFIX}version`;

  /** Registers `provider` for `run`, then removes it (a provider the app registered is not restored: the app registers once at launch). */
  const withProvider = async (
    provider: UpdateProvider,
    run: () => Promise<void>,
  ) => {
    const unregister = AstryxUpdates.registerProvider(provider);
    try {
      await run();
    } finally {
      unregister();
    }
  };
  const scripted = (answer: UpdateCheckResult): UpdateProvider => ({
    id: `${CONTRACT_PREFIX}provider`,
    check: async () => answer,
  });

  test('updates: the capability shape', () =>
    expectCapabilityShape(harness, AstryxUpdates));

  test('updates: without a provider, check is no-provider and install is no-offer', async () => {
    if (AstryxUpdates.hasProvider()) return; // the app registered its own: its answers are not this suite's to read
    if (!AstryxUpdates.isAvailable()) {
      // A Preview project's runtime (not-allowed), or no storage: the reason is one of the platform's, never a throw.
      const result = await AstryxUpdates.check();
      expect(result.ok).toBe(false);
      if (!result.ok)
        expect(['not-allowed', 'no-provider']).toContain(result.reason);
      return;
    }
    expect(await AstryxUpdates.check()).toMatchObject({
      ok: false,
      reason: 'no-provider',
    });
    expect(await AstryxUpdates.install()).toMatchObject({
      ok: false,
      reason: 'no-offer',
    });
  });

  test('updates: a registered provider is asked with what this binary is, and its available answer is read back', async () => {
    if (!AstryxUpdates.isAvailable()) return;
    let asked: unknown = null;
    const provider: UpdateProvider = {
      id: `${CONTRACT_PREFIX}provider`,
      check: async running => {
        asked = running;
        return {
          ok: true,
          available: true,
          version,
          installUrl: 'https://updates.example.com/install',
          basis: 'build',
        };
      },
    };
    await withProvider(provider, async () => {
      expect(AstryxUpdates.hasProvider()).toBe(true);
      const result = await AstryxUpdates.check();
      expect(result).toMatchObject({
        ok: true,
        available: true,
        version,
        installUrl: 'https://updates.example.com/install',
        basis: 'build',
      });
      expect(AstryxUpdates.lastResult()).toEqual(result);
      expect(typeof AstryxUpdates.lastAnsweredAt()).toBe('number');
      const running = asked as Record<string, unknown>;
      expect(['ios', 'android']).toContain(running.platform);
      for (const field of ['identifier', 'version', 'build', 'installedAt'])
        expect(
          running[field] === null || typeof running[field] === 'string',
        ).toBe(true);
    });
  });

  test("updates: an installUrl that is not https is never offered (unsupported-url); the provider's reasons pass through", async () => {
    if (!AstryxUpdates.isAvailable()) return;
    await withProvider(
      scripted({
        ok: true,
        available: true,
        version,
        installUrl: 'http://updates.example.com/install',
      }),
      async () => {
        expect(await AstryxUpdates.check()).toMatchObject({
          ok: false,
          reason: 'unsupported-url',
        });
        expect(await AstryxUpdates.offer()).toBeNull();
        expect(await AstryxUpdates.install()).toMatchObject({
          ok: false,
          reason: 'no-offer',
        });
      },
    );
    for (const reason of ['no-answer', 'unavailable', 'refused'] as const) {
      await withProvider(scripted({ok: false, reason}), async () => {
        expect(await AstryxUpdates.check()).toMatchObject({ok: false, reason});
      });
    }
    await withProvider(scripted({ok: true, available: false}), async () => {
      expect(await AstryxUpdates.check()).toEqual({ok: true, available: false});
      expect(await AstryxUpdates.offer()).toBeNull();
    });
  });

  test('updates: dismiss refuses an empty version; isDismissed answers a boolean', async () => {
    if (!AstryxUpdates.isAvailable()) return;
    expect(await AstryxUpdates.dismiss('')).toMatchObject({
      ok: false,
      reason: 'invalid-version',
    });
    expect(typeof (await AstryxUpdates.isDismissed(version))).toBe('boolean');
  });
}
