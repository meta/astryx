// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `AstryxStorage` (a string key-value store) over its TurboModule.
 * Lab code, not a support claim; no third-party dependency.
 *
 * - Namespaced natively: the app's runtime sees the `app` namespace; a project run by Astryx Preview's host sees
 *   only its own (`preview-<hash>`), so projects never read each other's data or the app's. JavaScript cannot choose it.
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
/**
 * `clearProjectData`'s result (`AstryxPreviewHost.clearProjectData`): everything the Preview project at `bundleUrl` stored is removed. `ok`: the cleared namespace and
 * whether the project's web view data went too; `invalid-url` (not a URL: empty, or no scheme — refused here) or
 * `not-allowed` (a common reason: called from a Preview project, or the URL is the app's own bundle — the native
 * side's answer). Neither native side answers `unavailable` (a binary without the method is `unsupported`).
 * `isWebDataCleared` is false when it
 * could not be removed within 5 s — iOS: WebKit refuses while a web view of the project is still alive, or the wait
 * timed out; Android: the web profile's deletion failed or timed out (a profile still in use is not deleted, but its
 * cookies and web storage are cleared, so Android reads true then). The project's files are gone either way, and the
 * app may call again later. The engine, and a binary that does not say, read as true.
 */
export type ClearProjectDataResult = AstryxResult<
  {namespace: string; isWebDataCleared: boolean},
  'invalid-url'
>;
const CLEAR_REASONS: ReadonlySet<string> = new Set(['invalid-url']);
/** A URL: a scheme, then `:` (what both natives parse before looking the namespace up). */
const URL_SHAPE = /^[a-z][a-z0-9+.-]*:\S/i;

/**
 * Storage's `clearProjectData` (version 2+): every package's stores for the project's namespace (each registers a clearer
 * with core's AstryxPlatformRegistry natively). The Preview package's `AstryxPreviewHost.clearProjectData` calls this
 * (through `/host`). The reasons split by who can tell: this
 * side answers `invalid-url` for anything that is not a URL (empty, or no scheme) before calling; the natives answer
 * `not-allowed` for what only they know — a call from a Preview project, or the app's own bundle URL.
 */
export async function clearProjectDataInStorage(
  bundleUrl: string,
): Promise<ClearProjectDataResult> {
  if (typeof bundleUrl !== 'string' || !URL_SHAPE.test(bundleUrl.trim())) {
    return fail('invalid-url', 'A project bundle URL');
  }
  const raw = await callNative(storage(), 'clearProjectData', {bundleUrl});
  if (failed(raw)) {
    return raw;
  }
  if (str(raw?.status) === 'ok') {
    return {
      ok: true,
      namespace: str(raw?.namespace),
      isWebDataCleared: raw?.isWebDataCleared !== false,
    };
  }
  return failureFrom<'invalid-url'>(raw, CLEAR_REASONS);
}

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
  /** `app`, or `preview-<hash>` inside an Astryx Preview project. */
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
