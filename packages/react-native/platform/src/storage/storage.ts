// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `AstryxStorage` (a string key-value store) over its TurboModule.
 * Lab code, not a support claim; no third-party dependency.
 *
 * - Namespaced natively: the app's runtime sees the `app` namespace; a namespaced runtime sees
 *   only its own (`ns-<hash>`), so projects never read each other's data or the app's. JavaScript cannot choose it.
 * - Storage: iOS keeps one file per key in Application Support, Android in the app's internal files directory (both
 *   kept across launches and in the device backup). No size cap of its own: a value is bounded by free space
 *   (`info().availableBytes`) and memory.
 * - Every call resolves an `AstryxResult` (src/result.ts), never rejects: `{ok: true, …}` or `{ok: false, reason,
 *   message?}`. Without the native module (web, Jest, an app without the package) `no-module`; a binary that predates
 *   a method, `unsupported`; a Face ID prompt the person dismissed, `cancelled`.
 */
import type {AstryxCapability} from '../capability';
import {callNative, failed, failureFrom, list, num, str} from '../nativeCall';
import {moduleVersion} from '../modules';
import {fail, type AstryxFailure, type AstryxResult} from '../result';
import type {Spec as StorageSpec} from '../specs/NativeAstryxStorage';
import {storage} from './handle';
import {prefixOf, type StoragePrefixOptions} from './prefix';
import {meetsRevision} from '../revisionEpoch';

export type {StoragePrefixOptions} from './prefix';

export {setStorageModuleForTesting} from './handle';
import {reportUnsupportedCall} from '../unsupportedNames';

/** The reasons `AstryxStorage` answers besides the common ones (src/result.ts). */
export type StorageReason =
  | 'invalid-key'
  | 'invalid-value'
  | 'invalid-json'
  | 'no-space'
  | 'io'
  | 'no-namespace';

export type StorageGetResult<R extends string = StorageReason> = AstryxResult<
  {value: string | null},
  R
>;
export type StorageDoneResult<R extends string = StorageReason> = AstryxResult<
  Record<never, never>,
  R
>;
export type StorageKeysResult<R extends string = StorageReason> = AstryxResult<
  {keys: string[]},
  R
>;
export type StorageJSONResult<
  T,
  R extends string = StorageReason,
> = AstryxResult<{value: T | null}, R>;
export type StorageInfoResult = AstryxResult<StorageInfo, StorageReason>;

export interface StorageInfo {
  /** `app`, or `ns-<hash>` inside a namespaced runtime. */
  namespace: string;
  /** How many keys the namespace holds. */
  keyCount: number;
  /**
   * Bytes on disk of the namespace's store: every value and key file in its directory, what `clear()` frees. Not the
   * AstryxFiles cache, cookies or web view data (other stores). Counted the same way on iOS, Android and in the engine.
   */
  usedBytes: number;
  /**
   * Free space the platform reports for the app (the only limit); null when it would not say. On iOS this is a
   * required-reason API (disk space): the platform's manifest declares the write-space check (E174.1), and an app that
   * shows the number to the person adds 85F4.1 through the plugin option `privacy.displaysAvailableBytes`. Both codes
   * forbid sending the value off the device: never put it in a report, a log upload or analytics.
   */
  availableBytes: number | null;
}

const STORAGE_REASONS: ReadonlySet<string> = new Set<StorageReason | 'error'>([
  'invalid-key',
  'invalid-value',
  'no-space',
  'io',
  'no-namespace',
  'error',
]);

function makeStore<S extends object, R extends string>(
  module: () => S | null,
  reasons: ReadonlySet<string>,
) {
  return {
    async get(key: string): Promise<StorageGetResult<R>> {
      const raw = await callNative(module(), 'getItem', {key});
      if (failed(raw)) {
        return raw;
      }
      const status = str(raw?.status);
      if (status === 'found') {
        return {ok: true, value: str(raw?.value)};
      }
      if (status === 'missing') {
        return {ok: true, value: null};
      }
      return failureFrom<R>(raw, reasons);
    },
    async remove(key: string): Promise<StorageDoneResult<R>> {
      const raw = await callNative(module(), 'removeItem', {key});
      if (failed(raw)) {
        return raw;
      }
      return str(raw?.status) === 'ok'
        ? {ok: true}
        : failureFrom<R>(raw, reasons);
    },
    async keys(
      options?: StoragePrefixOptions | string,
    ): Promise<StorageKeysResult<R>> {
      if (typeof options === 'string') {
        reportUnsupportedCall(
          'AstryxStorageApi.keys',
          'Pass one options object: `keys({prefix})`.',
        );
      }
      const prefix = prefixOf(options);
      const raw = await callNative(
        module(),
        'getAllKeys',
        prefix ? {prefix} : {},
      );
      if (failed(raw)) {
        return raw;
      }
      if (str(raw?.status) !== 'ok') {
        return failureFrom<R>(raw, reasons);
      }
      return {
        ok: true,
        keys: list(raw?.keys).filter(
          (key): key is string => typeof key === 'string',
        ),
      };
    },
    async clear(
      options?: StoragePrefixOptions | string,
    ): Promise<StorageDoneResult<R>> {
      if (typeof options === 'string') {
        reportUnsupportedCall(
          'AstryxStorageApi.clear',
          'Pass one options object: `clear({prefix})`.',
        );
      }
      const prefix = prefixOf(options);
      const raw = await callNative(module(), 'clear', prefix ? {prefix} : {});
      if (failed(raw)) {
        return raw;
      }
      return str(raw?.status) === 'ok'
        ? {ok: true}
        : failureFrom<R>(raw, reasons);
    },
  };
}

/** A stored string read as JSON: null stays null; text that does not parse is `invalid-json`. */
function parseStored<T, R extends string>(
  result: StorageGetResult<R>,
): StorageJSONResult<T, R> {
  if (!result.ok || result.value === null) {
    return result.ok ? {ok: true, value: null} : result;
  }
  try {
    return {ok: true, value: JSON.parse(result.value) as T};
  } catch (error) {
    return fail<R>(
      'invalid-json' as R,
      error instanceof Error ? error.message : String(error),
    );
  }
}

/** `JSON.stringify(value)`, or `invalid-json` when the value does not serialize (a cycle, a BigInt, `undefined`). */
function serialize<R extends string>(
  value: unknown,
): {ok: true; text: string} | AstryxFailure<R> {
  try {
    const text = JSON.stringify(value);
    return text === undefined
      ? fail<R>('invalid-json' as R, 'Not representable as JSON')
      : {ok: true, text};
  } catch (error) {
    return fail<R>(
      'invalid-json' as R,
      error instanceof Error ? error.message : String(error),
    );
  }
}

const storageStore = makeStore<StorageSpec, StorageReason>(
  storage,
  STORAGE_REASONS,
);

/** The shape of `AstryxStorage` (what apps program against; `/testing` ships `mockStorage()` for it). */
export interface AstryxStorageApi extends AstryxCapability {
  /** The string under `key`, or `value: null` when there is none (`invalid-key`, `io`, `no-namespace`). */
  get(key: string): Promise<StorageGetResult>;
  /** Stores `value` under `key` (`invalid-key`, `invalid-value`, `no-space`, `io`, `no-namespace`). */
  set(key: string, value: string): Promise<StorageDoneResult>;
  /** Removes `key`; `ok` whether or not it was there (`invalid-key`, `io`, `no-namespace`). */
  remove(key: string): Promise<StorageDoneResult>;
  /** The keys stored, or only those starting with `prefix`. */
  keys(options?: StoragePrefixOptions): Promise<StorageKeysResult>;
  /** Removes every key, or only those starting with `prefix`. */
  clear(options?: StoragePrefixOptions): Promise<StorageDoneResult>;
  /** `get`, then `JSON.parse` (`invalid-json` when the stored string does not parse); `value: null` when there is none. */
  getJSON<T = unknown>(key: string): Promise<StorageJSONResult<T>>;
  /** `JSON.stringify`, then `set` (`invalid-json` for a value that does not serialize: a cycle, `undefined`). */
  setJSON(key: string, value: unknown): Promise<StorageDoneResult>;
  /** This runtime's namespace, its key count, the bytes on disk its store takes and the free space (`io`, `no-namespace`). */
  info(): Promise<StorageInfoResult>;
}

/** The key-value store (see the file comment). Values are strings; `getJSON` / `setJSON` (de)serialize. */
export const AstryxStorage: AstryxStorageApi = {
  ...storageStore,
  /** Whether the native module is linked in this binary. */
  isAvailable(): boolean {
    return storage() !== null;
  },
  async set(key: string, value: string): Promise<StorageDoneResult> {
    if (typeof value !== 'string') {
      return fail<StorageReason>(
        'invalid-value',
        'Values are strings; use setJSON',
      );
    }
    const raw = await callNative(storage(), 'setItem', {key, value});
    if (failed(raw)) {
      return raw;
    }
    return str(raw?.status) === 'ok'
      ? {ok: true}
      : failureFrom<StorageReason>(raw, STORAGE_REASONS);
  },
  async getJSON<T = unknown>(key: string): Promise<StorageJSONResult<T>> {
    // Through the public `get`, as `setJSON` goes through `set`: a test double's override of either reaches its JSON sibling.
    return parseStored<T, StorageReason>(await AstryxStorage.get(key));
  },
  async setJSON(key: string, value: unknown): Promise<StorageDoneResult> {
    const serialized = serialize<StorageReason>(value);
    return serialized.ok ? AstryxStorage.set(key, serialized.text) : serialized;
  },
  async info(): Promise<StorageInfoResult> {
    const raw = await callNative(storage(), 'getInfo', {});
    if (failed(raw)) {
      return raw;
    }
    if (str(raw?.status) !== 'ok') {
      return failureFrom<StorageReason>(raw, STORAGE_REASONS);
    }
    const available =
      typeof raw?.availableBytes === 'number' && raw.availableBytes >= 0
        ? raw.availableBytes
        : null;
    // The namespace is what the binary says ('' from a binary that named none), never dressed up as `app`: an unbound runtime never looks like the app.
    return {
      ok: true,
      namespace: str(raw?.namespace),
      keyCount: num(raw?.keyCount),
      usedBytes: num(raw?.usedBytes),
      availableBytes: available,
    };
  },
};
