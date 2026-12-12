// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The `./storage` contract: `AstryxStorage`, `AstryxSecureStorage` and `AstryxFiles` (their `Astryx<Noun>Api`
 * interfaces). Runs against the `/testing` doubles and against a device's modules alike (contracts/types.ts): round
 * trips, the closed reason sets, idempotent removes, prefix listing, and the absent contract where a module is not
 * linked. Everything written sits under `CONTRACT_PREFIX` and is removed at the end of each test.
 */
import type {
  AstryxFilesApi,
  AstryxSecureStorageApi,
  AstryxStorageApi,
} from '../storage/index';
import {CONTRACT_PREFIX, jestHarness} from './types';
import type {ContractHarness} from './types';
import {expectCapabilityShape, expectCommonFailure} from './shared';

/** The `./storage` entry's objects (a namespace import of the entry satisfies it). */
export interface StorageContractApi {
  readonly AstryxStorage: AstryxStorageApi;
  readonly AstryxSecureStorage: AstryxSecureStorageApi;
  readonly AstryxFiles: AstryxFilesApi;
}

export function describeContract(
  api: StorageContractApi,
  harness: ContractHarness = jestHarness(),
): void {
  const {test, expect} = harness;
  const {AstryxStorage, AstryxSecureStorage, AstryxFiles} = api;
  const key = (name: string) => `${CONTRACT_PREFIX}${name}`;

  test('storage: the capability shape', () =>
    expectCapabilityShape(harness, AstryxStorage));
  test('secure storage: the capability shape', () =>
    expectCapabilityShape(harness, AstryxSecureStorage));
  test('files: the capability shape', () =>
    expectCapabilityShape(harness, AstryxFiles));

  test('storage: a string round-trips, a missing key is value null, remove is idempotent', async () => {
    if (!AstryxStorage.isAvailable()) {
      expectCommonFailure(harness, await AstryxStorage.set(key('a'), 'v'));
      expectCommonFailure(harness, await AstryxStorage.get(key('a')));
      expectCommonFailure(harness, await AstryxStorage.remove(key('a')));
      return;
    }
    await AstryxStorage.remove(key('a'));
    expect(await AstryxStorage.set(key('a'), 'v')).toEqual({ok: true});
    expect(await AstryxStorage.get(key('a'))).toEqual({ok: true, value: 'v'});
    expect(await AstryxStorage.remove(key('a'))).toEqual({ok: true});
    expect(await AstryxStorage.remove(key('a'))).toEqual({ok: true});
    expect(await AstryxStorage.get(key('a'))).toEqual({ok: true, value: null});
  });

  test('storage: an empty key is invalid-key', async () => {
    const result = await AstryxStorage.set('', 'v');
    if (!AstryxStorage.isAvailable())
      return expectCommonFailure(harness, result);
    expect(result).toMatchObject({ok: false, reason: 'invalid-key'});
  });

  test('storage: keys({prefix}) lists exactly the prefix, clear({prefix}) removes only it', async () => {
    if (!AstryxStorage.isAvailable())
      return expectCommonFailure(
        harness,
        await AstryxStorage.keys({prefix: CONTRACT_PREFIX}),
      );
    // A device keeps data between runs: start from a clean prefix.
    expect(await AstryxStorage.clear({prefix: CONTRACT_PREFIX})).toEqual({
      ok: true,
    });
    await AstryxStorage.set(key('p-1'), '1');
    await AstryxStorage.set(key('p-2'), '2');
    await AstryxStorage.set(key('q-1'), '3');
    const keys = await AstryxStorage.keys({prefix: key('p-')});
    expect(keys.ok).toBe(true);
    if (keys.ok)
      expect([...keys.keys].sort()).toEqual([key('p-1'), key('p-2')]);
    expect(await AstryxStorage.clear({prefix: key('p-')})).toEqual({ok: true});
    expect(await AstryxStorage.get(key('p-1'))).toEqual({
      ok: true,
      value: null,
    });
    expect(await AstryxStorage.get(key('q-1'))).toEqual({ok: true, value: '3'});
    expect(await AstryxStorage.clear({prefix: CONTRACT_PREFIX})).toEqual({
      ok: true,
    });
  });

  test('storage: JSON round-trips; a value that does not serialize is invalid-json', async () => {
    if (!AstryxStorage.isAvailable())
      return expectCommonFailure(
        harness,
        await AstryxStorage.setJSON(key('j'), {a: 1}),
      );
    expect(await AstryxStorage.setJSON(key('j'), {a: [1, 2], b: 'x'})).toEqual({
      ok: true,
    });
    expect(await AstryxStorage.getJSON(key('j'))).toEqual({
      ok: true,
      value: {a: [1, 2], b: 'x'},
    });
    const cyclic: Record<string, unknown> = {};
    cyclic.self = cyclic;
    expect(await AstryxStorage.setJSON(key('cycle'), cyclic)).toMatchObject({
      ok: false,
      reason: 'invalid-json',
    });
    expect(await AstryxStorage.remove(key('j'))).toEqual({ok: true});
  });

  test('storage: info() names the namespace and counts', async () => {
    const info = await AstryxStorage.info();
    if (!AstryxStorage.isAvailable()) return expectCommonFailure(harness, info);
    expect(info.ok).toBe(true);
    if (!info.ok) return;
    expect(typeof info.namespace).toBe('string');
    expect(info.keyCount).toBeGreaterThanOrEqual(0);
    expect(info.usedBytes).toBeGreaterThanOrEqual(0);
    expect(info.availableBytes === null || info.availableBytes >= 0).toBe(true);
  });

  test('secure storage: a secret round-trips (or the Keychain is unavailable here, consistently)', async () => {
    if (!AstryxSecureStorage.isAvailable())
      return expectCommonFailure(
        harness,
        await AstryxSecureStorage.set(key('s'), 't'),
      );
    const set = await AstryxSecureStorage.set(key('s'), 't');
    if (!set.ok) {
      // A build whose Keychain cannot be reached (an unsigned Simulator build) says so the same way on every call.
      expect(set.reason).toBe('unavailable');
      expect(await AstryxSecureStorage.get(key('s'))).toMatchObject({
        ok: false,
        reason: 'unavailable',
      });
      return;
    }
    expect(await AstryxSecureStorage.get(key('s'))).toEqual({
      ok: true,
      value: 't',
    });
    const keys = await AstryxSecureStorage.keys({prefix: CONTRACT_PREFIX});
    expect(keys.ok).toBe(true);
    if (keys.ok) expect(keys.keys).toContain(key('s'));
    expect(await AstryxSecureStorage.remove(key('s'))).toEqual({ok: true});
    expect(await AstryxSecureStorage.get(key('s'))).toEqual({
      ok: true,
      value: null,
    });
    expect(await AstryxSecureStorage.set('', 't')).toMatchObject({
      ok: false,
      reason: 'invalid-key',
    });
  });

  test('secure storage: capabilities() is null without the module, else the closed shape', () => {
    const capabilities = AstryxSecureStorage.capabilities();
    if (!AstryxSecureStorage.isAvailable())
      return expect(capabilities).toBeNull();
    expect(capabilities).not.toBeNull();
    if (capabilities === null) return;
    expect(typeof capabilities.isUserPresenceAvailable).toBe('boolean');
    expect(Array.isArray(capabilities.accessibleClasses)).toBe(true);
    expect(['faceID', 'touchID', 'opticID', 'none', null]).toContain(
      capabilities.biometry,
    );
  });

  test('files: a cache file is written, listed, read and removed; a nested name is invalid-name', async () => {
    const name = key('report.txt');
    if (!AstryxFiles.isAvailable()) {
      expectCommonFailure(harness, await AstryxFiles.write(name, 'hello'));
      expectCommonFailure(harness, await AstryxFiles.read(name));
      return;
    }
    await AstryxFiles.remove(name);
    const written = await AstryxFiles.write(name, 'hello');
    expect(written).toMatchObject({ok: true, size: 5});
    if (written.ok) expect(written.uri.startsWith('file://')).toBe(true);
    expect(await AstryxFiles.read(name)).toMatchObject({
      ok: true,
      data: 'hello',
    });
    const listed = await AstryxFiles.list({prefix: CONTRACT_PREFIX});
    expect(listed.ok).toBe(true);
    if (listed.ok)
      expect(listed.entries.map(entry => entry.name)).toContain(name);
    expect(await AstryxFiles.write('nested/name.txt', 'x')).toMatchObject({
      ok: false,
      reason: 'invalid-name',
    });
    expect(await AstryxFiles.remove(name)).toEqual({ok: true});
    expect(await AstryxFiles.remove(name)).toEqual({ok: true});
    expect(await AstryxFiles.read(name)).toEqual({
      ok: true,
      data: null,
      uri: null,
    });
  });

  test('files: clear({prefix}) removes only the prefix and reports what it removed', async () => {
    if (!AstryxFiles.isAvailable())
      return expectCommonFailure(
        harness,
        await AstryxFiles.clear({prefix: CONTRACT_PREFIX}),
      );
    // A device keeps its cache between runs: start from a clean prefix.
    expect((await AstryxFiles.clear({prefix: CONTRACT_PREFIX})).ok).toBe(true);
    await AstryxFiles.write(key('one.txt'), 'a');
    await AstryxFiles.write(key('two.txt'), 'bb');
    const cleared = await AstryxFiles.clear({prefix: CONTRACT_PREFIX});
    expect(cleared).toMatchObject({ok: true, removedCount: 2, removedBytes: 3});
    expect(await AstryxFiles.read(key('one.txt'))).toEqual({
      ok: true,
      data: null,
      uri: null,
    });
  });

  test('files: download refuses a URL that is not http(s) before any request', async () => {
    const result = await AstryxFiles.download('not a url');
    expect(result.ok).toBe(false);
    if (!result.ok && AstryxFiles.isAvailable())
      expect(result.reason).toBe('invalid-url');
  });
}
