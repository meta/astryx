// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `AstryxStorage` (a string key-value store) and `AstryxSecureStorage` (secrets) over their TurboModules.
 * Exploration-only; no third-party dependency.
 *
 * - Namespaced natively: the app's runtime sees the `app` namespace; a project run by Astryx Preview's host sees
 *   only its own (`preview-<hash>`), so projects never read each other's data or the app's. JavaScript cannot choose it.
 * - Storage: iOS keeps one file per key in Application Support, Android in the app's internal files directory (both
 *   kept across launches and in the device backup). No size cap of its own: a value is bounded by free space
 *   (`info().availableBytes`) and memory.
 * - Secure storage: iOS Keychain items (accessibility `afterFirstUnlock` or `whenUnlocked`, optionally
 *   `thisDeviceOnly`); Android AES-GCM values under an Android Keystore key, in the no-backup directory. For secrets
 *   (tokens), not data.
 * - Every call resolves an `AstryxResult` (src/result.ts), never rejects: `{ok: true, …}` or `{ok: false, reason,
 *   message?}`. Without the native module (web, Jest, an app without the package) `no-module`; a binary that predates
 *   a method, `unsupported`; a Face ID prompt the person dismissed, `cancelled`.
 */
import type {AstryxCapability} from '../capability';
import {callNative, failed, failureFrom, list, num, str} from '../nativeCall';
import {moduleVersion} from '../modules';
import {fail, type AstryxFailure, type AstryxResult} from '../result';
import type {Spec as SecureStorageSpec} from '../specs/NativeAstryxSecureStorage';
import type {Spec as StorageSpec} from '../specs/NativeAstryxStorage';
import {secure, storage} from './handle';
import {prefixOf, type StoragePrefixOptions} from './prefix';
import {meetsRevision} from '../revisionEpoch';

export type {StoragePrefixOptions} from './prefix';

export {
  setSecureStorageModuleForTesting,
  setStorageModuleForTesting,
} from './handle';
/**
 * `clearProjectData`'s result (`AstryxPreviewHost.clearProjectData`, and the deprecated `AstryxStorage.clearProjectData`
 * until 0.2.0): everything the Preview project at `bundleUrl` stored is removed. `ok`: the cleared namespace and
 * whether the project's web view data went too; `invalid-url` (not a URL: empty, or no scheme — refused here) or
 * `not-allowed` (a common reason: called from a Preview project, or the URL is the app's own bundle — the native
 * side's answer). Neither native side answers `unavailable` (a binary without the method is `unsupported`).
 * `isWebDataCleared` is false when it
 * could not be removed within 5 s — iOS: WebKit refuses while a web view of the project is still alive, or the wait
 * timed out; Android: the web profile's deletion failed or timed out (a profile still in use is not deleted, but its
 * cookies and web storage are cleared, so Android reads true then). The project's files are gone either way, and the
 * app may call again later. The engine, and a binary built before 0.1 (which does not say), read as true.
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
 * (through `/host`), as the deprecated `AstryxStorage.clearProjectData` does. The reasons split by who can tell: this
 * side answers `invalid-url` for anything that is not a URL (empty, or no scheme) before calling; the natives answer
 * `not-allowed` for what only they know — a call from a Preview project, or the app's own bundle URL.
 */
export async function clearProjectDataInStorage(
  bundleUrl: string,
): Promise<ClearProjectDataResult> {
  if (typeof bundleUrl !== 'string' || !URL_SHAPE.test(bundleUrl.trim()))
    return fail('invalid-url', 'A project bundle URL');
  const raw = await callNative(storage(), 'clearProjectData', {bundleUrl});
  if (failed(raw)) return raw;
  if (str(raw?.status) === 'ok')
    return {
      ok: true,
      namespace: str(raw?.namespace),
      isWebDataCleared: raw?.isWebDataCleared !== false,
    };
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
/**
 * The reasons `AstryxSecureStorage` answers besides the common ones (`cancelled`: a dismissed Face ID prompt;
 * `unavailable`: this build cannot reach the Keychain right now — iOS without an application identifier, an unsigned
 * Simulator build; src/result.ts).
 */
export type SecureStorageReason =
  | 'invalid-key'
  | 'invalid-value'
  | 'invalid-json'
  | 'locked'
  | 'unavailable'
  | 'auth-failed'
  | 'unsupported-option'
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

/** @deprecated Use `AstryxFailure<StorageReason>`. Removed in 0.2.0. */
export type StorageFailure<R extends string = StorageReason> = AstryxFailure<R>;
/** @deprecated Use `StorageGetResult`. Removed in 0.2.0. */
export type StorageValue<R extends string = StorageReason> =
  StorageGetResult<R>;
/** @deprecated Use `StorageDoneResult`. Removed in 0.2.0. */
export type StorageDone<R extends string = StorageReason> =
  StorageDoneResult<R>;
/** @deprecated Use `StorageKeysResult`. Removed in 0.2.0. */
export type StorageKeys<R extends string = StorageReason> =
  StorageKeysResult<R>;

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

export interface SecureSetOptions {
  /** `afterFirstUnlock` (default) or `whenUnlocked` (Android: API 28+; else `unsupported-option`). */
  accessible?: 'afterFirstUnlock' | 'whenUnlocked';
  /**
   * Never in a backup restored elsewhere or synced. Default true (device-bound, as Android always is); false lets an iOS
   * secret travel in an encrypted backup. Android ignores false (its values are always device-bound).
   */
  thisDeviceOnly?: boolean;
  /**
   * Every read asks for Face ID, Touch ID or the passcode first (implies thisDeviceOnly; needs a device passcode).
   * @platform ios — Android answers `unsupported-option` (not built).
   */
  requireUserPresence?: boolean;
}

/** `AstryxSecureStorage.capabilities()`: what this device can do. */
export interface SecureStorageCapabilities {
  /** A read can wait for Face ID, Touch ID or the passcode (iOS: a passcode is set; Android: false until it is built). */
  isUserPresenceAvailable: boolean;
  /** The `accessible` values this device accepts. */
  accessibleClasses: ReadonlyArray<'afterFirstUnlock' | 'whenUnlocked'>;
  /** The biometry the device has (iOS); null where the platform does not report it (Android today). */
  biometry: 'faceID' | 'touchID' | 'opticID' | 'none' | null;
}

const STORAGE_REASONS: ReadonlySet<string> = new Set<StorageReason | 'error'>([
  'invalid-key',
  'invalid-value',
  'no-space',
  'io',
  'no-namespace',
  'error',
]);
const SECURE_REASONS: ReadonlySet<string> = new Set<
  SecureStorageReason | 'cancelled' | 'error'
>([
  'invalid-key',
  'invalid-value',
  'locked',
  'unavailable',
  'auth-failed',
  'cancelled',
  'unsupported-option',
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
      if (failed(raw)) return raw;
      const status = str(raw?.status);
      if (status === 'found') return {ok: true, value: str(raw?.value)};
      if (status === 'missing') return {ok: true, value: null};
      return failureFrom<R>(raw, reasons);
    },
    async remove(key: string): Promise<StorageDoneResult<R>> {
      const raw = await callNative(module(), 'removeItem', {key});
      if (failed(raw)) return raw;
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
      if (failed(raw)) return raw;
      if (str(raw?.status) !== 'ok') return failureFrom<R>(raw, reasons);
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
      if (failed(raw)) return raw;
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
  if (!result.ok || result.value === null)
    return result.ok ? {ok: true, value: null} : result;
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
  /** @deprecated Pass one options object: `keys({prefix})`. Removed in 0.2.0. */
  keys(prefix: string): Promise<StorageKeysResult>;
  /** Removes every key, or only those starting with `prefix`. */
  clear(options?: StoragePrefixOptions): Promise<StorageDoneResult>;
  /** @deprecated Pass one options object: `clear({prefix})`. Removed in 0.2.0. */
  clear(prefix: string): Promise<StorageDoneResult>;
  /** `get`, then `JSON.parse` (`invalid-json` when the stored string does not parse); `value: null` when there is none. */
  getJSON<T = unknown>(key: string): Promise<StorageJSONResult<T>>;
  /** `JSON.stringify`, then `set` (`invalid-json` for a value that does not serialize: a cycle, `undefined`). */
  setJSON(key: string, value: unknown): Promise<StorageDoneResult>;
  /** This runtime's namespace, its key count, the bytes on disk its store takes and the free space (`io`, `no-namespace`). */
  info(): Promise<StorageInfoResult>;
  /** @deprecated Use `AstryxPreviewHost.clearProjectData`. Removed in 0.2.0. */
  clearProjectData(bundleUrl: string): Promise<ClearProjectDataResult>;
}

/** The key-value store (see the file comment). Values are strings; `getJSON` / `setJSON` (de)serialize. */
export const AstryxStorage: AstryxStorageApi = {
  ...storageStore,
  /** Whether the native module is linked in this binary. */
  isAvailable(): boolean {
    return storage() !== null;
  },
  /** The module's behaviour revision (`getConstants().version`), or null. */
  version(): number | null {
    return moduleVersion(storage());
  },
  async set(key: string, value: string): Promise<StorageDoneResult> {
    if (typeof value !== 'string')
      return fail<StorageReason>(
        'invalid-value',
        'Values are strings; use setJSON',
      );
    const raw = await callNative(storage(), 'setItem', {key, value});
    if (failed(raw)) return raw;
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
  /** @deprecated Use `AstryxPreviewHost.clearProjectData`. Removed in 0.2.0. */
  clearProjectData(bundleUrl: string): Promise<ClearProjectDataResult> {
    return clearProjectDataInStorage(bundleUrl);
  },
  async info(): Promise<StorageInfoResult> {
    const raw = await callNative(storage(), 'getInfo', {});
    if (failed(raw)) return raw;
    if (str(raw?.status) !== 'ok')
      return failureFrom<StorageReason>(raw, STORAGE_REASONS);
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

const secureStore = makeStore<SecureStorageSpec, SecureStorageReason>(
  secure,
  SECURE_REASONS,
);

/** The shape of `AstryxSecureStorage` (what apps program against; `/testing` ships `mockSecureStorage()` for it). */
export interface AstryxSecureStorageApi extends AstryxCapability {
  /** `prompt` is the line the system shows when the item needs Face ID, Touch ID or the passcode (@platform ios). */
  get(
    key: string,
    options?: {prompt?: string},
  ): Promise<StorageGetResult<SecureStorageReason>>;
  /**
   * Stores a secret under `key` with its protection (`SecureSetOptions`: `accessible`, `thisDeviceOnly`,
   * `requireUserPresence`); `unsupported-option` where this platform has no such option (Android's user presence,
   * an unknown `accessible`), `unavailable` without a reachable Keychain, `locked`, `invalid-key`, `invalid-value`.
   */
  set(
    key: string,
    value: string,
    options?: SecureSetOptions,
  ): Promise<StorageDoneResult<SecureStorageReason>>;
  /** Removes the secret under `key`; `ok` whether or not it was there (`invalid-key`, `unavailable`, `locked`). */
  remove(key: string): Promise<StorageDoneResult<SecureStorageReason>>;
  /** The keys stored, or only those starting with `prefix`. */
  keys(
    options?: StoragePrefixOptions,
  ): Promise<StorageKeysResult<SecureStorageReason>>;
  /** @deprecated Pass one options object: `keys({prefix})`. Removed in 0.2.0. */
  keys(prefix: string): Promise<StorageKeysResult<SecureStorageReason>>;
  /** Removes every key, or only those starting with `prefix`. */
  clear(
    options?: StoragePrefixOptions,
  ): Promise<StorageDoneResult<SecureStorageReason>>;
  /** @deprecated Pass one options object: `clear({prefix})`. Removed in 0.2.0. */
  clear(prefix: string): Promise<StorageDoneResult<SecureStorageReason>>;
  /** A JSON value stored as a secret's string (`invalid-json` when the stored text does not parse). */
  getJSON<T = unknown>(
    key: string,
    options?: {prompt?: string},
  ): Promise<StorageJSONResult<T, SecureStorageReason>>;
  /** Stores `JSON.stringify(value)` as a secret, with the same options as `set`. */
  setJSON(
    key: string,
    value: unknown,
    options?: SecureSetOptions,
  ): Promise<StorageDoneResult<SecureStorageReason>>;
  /** What this device can do (module version 3; null without the module or on an older binary). */
  capabilities(): SecureStorageCapabilities | null;
}

/** Secrets (see the file comment): small strings such as a session token. */
export const AstryxSecureStorage: AstryxSecureStorageApi = {
  ...secureStore,
  async getJSON<T = unknown>(
    key: string,
    options: {prompt?: string} = {},
  ): Promise<StorageJSONResult<T, SecureStorageReason>> {
    return parseStored<T, SecureStorageReason>(
      await AstryxSecureStorage.get(key, options),
    );
  },
  async setJSON(
    key: string,
    value: unknown,
    options: SecureSetOptions = {},
  ): Promise<StorageDoneResult<SecureStorageReason>> {
    const serialized = serialize<SecureStorageReason>(value);
    return serialized.ok
      ? AstryxSecureStorage.set(key, serialized.text, options)
      : serialized;
  },
  capabilities(): SecureStorageCapabilities | null {
    const module = secure();
    if (module === null || !meetsRevision(moduleVersion(module), 3))
      return null;
    const constants = (module.getConstants() ?? {}) as {
      isUserPresenceAvailable?: unknown;
      accessibleClasses?: unknown;
      biometry?: unknown;
    };
    const biometry = str(constants.biometry);
    return {
      isUserPresenceAvailable: constants.isUserPresenceAvailable === true,
      accessibleClasses: list(constants.accessibleClasses).filter(
        (name): name is 'afterFirstUnlock' | 'whenUnlocked' =>
          name === 'afterFirstUnlock' || name === 'whenUnlocked',
      ),
      biometry:
        biometry === 'faceID' ||
        biometry === 'touchID' ||
        biometry === 'opticID' ||
        biometry === 'none'
          ? biometry
          : null,
    };
  },
  async get(
    key: string,
    options: {prompt?: string} = {},
  ): Promise<StorageGetResult<SecureStorageReason>> {
    if (!options.prompt) return secureStore.get(key);
    const raw = await callNative(secure(), 'getItem', {
      key,
      prompt: options.prompt,
    });
    if (failed(raw)) return raw;
    const status = str(raw?.status);
    if (status === 'found') return {ok: true, value: str(raw?.value)};
    if (status === 'missing') return {ok: true, value: null};
    return failureFrom<SecureStorageReason>(raw, SECURE_REASONS);
  },
  isAvailable(): boolean {
    return secure() !== null;
  },
  version(): number | null {
    return moduleVersion(secure());
  },
  async set(
    key: string,
    value: string,
    options: SecureSetOptions = {},
  ): Promise<StorageDoneResult<SecureStorageReason>> {
    if (typeof value !== 'string')
      return fail<SecureStorageReason>('invalid-value', 'Values are strings');
    const raw = await callNative(secure(), 'setItem', {
      key,
      value,
      ...(options.accessible !== undefined
        ? {accessible: options.accessible}
        : null),
      // Sent every time, so a binary from before version 3 (default false) stores device-bound secrets too.
      thisDeviceOnly: options.thisDeviceOnly ?? true,
      ...(options.requireUserPresence ? {requireUserPresence: true} : null),
    });
    if (failed(raw)) return raw;
    return str(raw?.status) === 'ok'
      ? {ok: true}
      : failureFrom<SecureStorageReason>(raw, SECURE_REASONS);
  },
};
