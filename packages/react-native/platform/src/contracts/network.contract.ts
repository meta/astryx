// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The `./network` contract: `AstryxNetwork`, `AstryxCookies`, `AstryxClientIdentity` and `AstryxCrypto`. Asserts the
 * state's shape (never the device's network), a cookie round trip in the runtime's jar, a client identity's life cycle
 * under a contract label, and Web Crypto's synchronous contract (errors thrown, never a non-secure fallback).
 */
import type {NetworkCapabilityModule} from '../capabilities';
import {CONTRACT_PREFIX, jestHarness} from './types';
import type {ContractHarness} from './types';
import {expectCapabilityShape, expectCommonFailure} from './shared';

const NETWORK_TYPES = [
  'wifi',
  'cellular',
  'ethernet',
  'other',
  'none',
  'unknown',
];

export function describeContract(
  api: NetworkCapabilityModule,
  harness: ContractHarness = jestHarness(),
): void {
  const {test, expect} = harness;
  const {AstryxNetwork, AstryxCookies, AstryxClientIdentity, AstryxCrypto} =
    api;
  const label = `${CONTRACT_PREFIX}identity`;

  test('network: the capability shape', () =>
    expectCapabilityShape(harness, AstryxNetwork));
  test('cookies: the capability shape', () =>
    expectCapabilityShape(harness, AstryxCookies));
  test('client identity: the capability shape', () =>
    expectCapabilityShape(harness, AstryxClientIdentity));
  test('crypto: the capability shape', () =>
    expectCapabilityShape(harness, AstryxCrypto));

  test('network: fetchUntrusted refuses a non-https URL before any request, and supports answers a boolean', async () => {
    expect(typeof AstryxNetwork.supports('fetchUntrusted')).toBe('boolean');
    const refused = await AstryxNetwork.fetchUntrusted('http://example.com/');
    expect(refused.ok).toBe(false);
    if (!refused.ok) expect(refused.reason).toBe('invalid-url');
    if (!AstryxNetwork.supports('fetchUntrusted')) {
      const absent = await AstryxNetwork.fetchUntrusted(
        'https://example.invalid/',
      );
      expect(absent.ok).toBe(false);
      if (!absent.ok)
        expect(['no-module', 'unsupported']).toContain(absent.reason);
    }
  });

  test('network: getState answers the state shape with both field spellings, or unavailable', async () => {
    const state = await AstryxNetwork.getState();
    if (!AstryxNetwork.isAvailable())
      return expectCommonFailure(harness, state);
    if (!state.ok) return expect(state.reason).toBe('unavailable');
    expect(typeof state.isConnected).toBe('boolean');
    expect(NETWORK_TYPES).toContain(state.type);
    expect(typeof state.isMetered).toBe('boolean');
    expect(typeof state.isConstrained).toBe('boolean');
    expect(state.connected).toBe(state.isConnected);
    expect(state.expensive).toBe(state.isMetered);
    expect(state.constrained).toBe(state.isConstrained);
  });

  test('network: subscribe returns an unsubscribe function that can be called twice', () => {
    const unsubscribe = AstryxNetwork.subscribe(() => undefined);
    expect(typeof unsubscribe).toBe('function');
    unsubscribe();
    unsubscribe();
  });

  test('network: getDomainInfo (the bundled public-suffix table) answers the suffix and registrable domain of a plain host; an empty host is invalid-host', async () => {
    const info = await AstryxNetwork.getDomainInfo('docs.example.com');
    if (!AstryxNetwork.isAvailable()) return expectCommonFailure(harness, info);
    expect(info).toMatchObject({
      ok: true,
      publicSuffix: 'com',
      registrableDomain: 'example.com',
      isPublicSuffix: false,
    });
    if (info.ok) expect(typeof info.listVersion).toBe('string');
    expect(await AstryxNetwork.getDomainInfo('')).toMatchObject({
      ok: false,
      reason: 'invalid-host',
    });
  });

  test('cookies: a cookie set for a URL is listed for it and gone after clear (where writing is supported)', async () => {
    const url = 'https://contract.example.com/';
    if (!AstryxCookies.isAvailable())
      return expectCommonFailure(harness, await AstryxCookies.get(url));
    const before = await AstryxCookies.get(url);
    expect(before.ok).toBe(true);
    if (!AstryxCookies.supports('write')) return;
    const name = `${CONTRACT_PREFIX}cookie`;
    expect(
      await AstryxCookies.set({
        url,
        name,
        value: 'v',
        domain: 'contract.example.com',
      }),
    ).toMatchObject({ok: true});
    const listed = await AstryxCookies.get(url);
    expect(listed.ok).toBe(true);
    if (listed.ok)
      expect(listed.cookies.map(cookie => cookie.name)).toContain(name);
    const removed = await AstryxCookies.remove({url, name});
    expect(removed).toMatchObject({ok: true});
    if (removed.ok) expect(removed.removed).toBeGreaterThanOrEqual(1);
    const after = await AstryxCookies.get(url);
    if (after.ok)
      expect(after.cookies.map(cookie => cookie.name)).not.toContain(name);
  });

  test('cookies: a cookie that is not for a URL is invalid-cookie', async () => {
    if (!AstryxCookies.isAvailable() || !AstryxCookies.supports('write'))
      return;
    expect(
      await AstryxCookies.set({
        url: 'not a url',
        name: 'a',
        value: 'b',
        domain: 'example.com',
      }),
    ).toMatchObject({ok: false, reason: 'invalid-cookie'});
  });

  test('client identity: a key is created once, described, listed and removed; a second create is exists', async () => {
    if (!AstryxClientIdentity.isAvailable()) {
      expectCommonFailure(
        harness,
        await AstryxClientIdentity.createKey(label, {allowSoftware: true}),
      );
      expectCommonFailure(harness, await AstryxClientIdentity.getInfo(label));
      return;
    }
    await AstryxClientIdentity.remove(label);
    const created = await AstryxClientIdentity.createKey(label, {
      allowSoftware: true,
    });
    expect(created.ok).toBe(true);
    if (created.ok) {
      expect(created.publicKey.length).toBeGreaterThanOrEqual(1);
      expect(typeof created.isHardwareBacked).toBe('boolean');
    }
    expect(
      await AstryxClientIdentity.createKey(label, {allowSoftware: true}),
    ).toMatchObject({ok: false, reason: 'exists'});
    const info = await AstryxClientIdentity.getInfo(label);
    expect(info).toMatchObject({
      ok: true,
      info: {label, hasCertificate: false},
    });
    const list = await AstryxClientIdentity.list();
    expect(list.ok).toBe(true);
    if (list.ok)
      expect(list.identities.map(identity => identity.label)).toContain(label);
    expect(await AstryxClientIdentity.remove(label)).toEqual({ok: true});
    expect(await AstryxClientIdentity.remove(label)).toEqual({ok: true});
    expect(await AstryxClientIdentity.getInfo(label)).toEqual({
      ok: true,
      info: null,
    });
  });

  test('client identity: isSimulator is a boolean where the module is current, null otherwise', () => {
    const simulator = AstryxClientIdentity.isSimulator();
    expect([true, false, null]).toContain(simulator);
    if (!AstryxClientIdentity.isAvailable()) expect(simulator).toBeNull();
  });

  test('crypto: bytes of the asked length, a version-4 UUID, and thrown errors for bad input or no generator', () => {
    if (!AstryxCrypto.isAvailable()) {
      let thrown: unknown;
      try {
        AstryxCrypto.randomBytes(16);
      } catch (error) {
        thrown = error;
      }
      expect((thrown as Error | undefined)?.name).toBe('NotSupportedError');
      return;
    }
    expect(AstryxCrypto.randomBytes(16).length).toBe(16);
    expect(AstryxCrypto.randomBytes(0).length).toBe(0);
    expect(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(
        AstryxCrypto.randomUUID(),
      ),
    ).toBe(true);
    const filled = AstryxCrypto.getRandomValues(new Uint8Array(8));
    expect(filled.length).toBe(8);
    let thrown: unknown;
    try {
      AstryxCrypto.randomBytes(-1);
    } catch (error) {
      thrown = error;
    }
    expect((thrown as Error | undefined)?.name).toBe('TypeError');
  });
}
