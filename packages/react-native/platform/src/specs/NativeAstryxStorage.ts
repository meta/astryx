// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for the key-value storage TurboModule (ios/storage/AstryxStorage.mm: files in Application Support;
 * android/…/storage/AstryxStorageModule.kt: files in the app's internal files directory). The JavaScript API is
 * `AstryxStorage` in src/storage/storage.ts.
 *
 * Owner: @astryxdesign/react-native. Platforms: iOS, Android. Since: 2026-11-07.
 * Stability: exploration.
 *
 * Namespaces: every call works in the calling runtime's namespace, decided natively, never by JavaScript — the app's
 * own runtime is `app`; a project run by Astryx Preview's host (iOS) is `preview-<hash of its bundle URL's origin and
 * path>`, so projects cannot read each other's data or the app's. Values are strings (the wrapper offers JSON helpers).
 *
 * What it carries: The first release; `clearProjectData` (the app's runtime only: removes everything one Preview
 * project stored); `clearProjectData` also removes the project's client identities (AstryxClientIdentity keys,
 * certificates, host bindings); 0.1, no bump — `ProjectDataResult.isWebDataCleared`, an optional result key (whether
 * the project's web view data went too; a binary before it leaves the key out); since the validation fix (no new
 * revision) an empty key is `invalid-key` on both platforms, as in AstryxSecureStorage. Every method is optional (R3),
 * takes one request object (R4) and resolves an object with `reason` and `message` (R5).
 *
 * Version history: 1 — initial.
 */
import {TurboModuleRegistry} from 'react-native';
import type {TurboModule} from 'react-native';

export type StorageKeyRequest = {key: string};

export type StorageSetRequest = {key: string; value: string};

export type StorageListRequest = {
  /** Only keys starting with this; absent or '' is every key. */
  prefix?: string;
};

export type StorageInfoRequest = {
  /** Reserved: a later version may add detail; an older binary ignores it. */
  detail?: boolean;
};

export type StorageValueResult = {
  /** `found`, `missing` or `error`. */
  status: string;
  /** The stored string for `found`; '' otherwise. */
  value: string;
  /** For `error`: a token from the closed set in src/storage/storage.ts (`invalid-key`, `io`, `error`). */
  reason: string;
  message: string;
};

export type StorageWriteResult = {
  /** `ok` or `error`. */
  status: string;
  /** For `error`: `invalid-key`, `no-space`, `io` or `error`. */
  reason: string;
  message: string;
};

export type StorageKeysResult = {
  status: string;
  keys: ReadonlyArray<string>;
  reason: string;
  message: string;
};

export type StorageInfoResult = {
  status: string;
  /** `app`, or `preview-<hash>` for a Preview project's runtime. */
  namespace: string;
  /** The keys stored (the `.key` files). */
  keyCount: number;
  /**
   * Bytes on disk of every file in the namespace's store directory — the `.value` and `.key` files, hidden files left
   * out — i.e. what `clear()` frees. Not the AstryxFiles cache, cookies or web view data (other stores). The same files
   * on iOS, Android and in the engine.
   */
  usedBytes: number;
  /** Bytes the volume still has for this app (the only limit: no cap of the module's own); -1 when unknown. */
  availableBytes: number;
  reason: string;
  message: string;
};

export type ProjectDataRequest = {
  /** The project's bundle URL (as the project host loads it). */
  bundleUrl: string;
};

export type ProjectDataResult = {
  /** `ok` or `error`. */
  status: string;
  /** The namespace that was cleared (`preview-…`). */
  namespace: string;
  /**
   * For `ok` (0.1, an optional result key: a binary built before it leaves it out): whether the project's web view data
   * was removed too. False when WebKit refused (iOS: a web view of the project still alive) or the removal's 5 s wait
   * timed out; the project's files are gone either way.
   */
  isWebDataCleared?: boolean;
  /**
   * For `error`: `not-allowed` (called from a Preview project, or the URL is the app's own bundle — both natives also
   * answer it for something that is not a URL, which JavaScript refuses first as `invalid-url`) or `error`. Neither
   * platform answers `unavailable`.
   */
  reason: string;
  message: string;
};

export interface Spec extends TurboModule {
  /** Spec evolution rules (README): this module's behaviour revision (see the history above). */
  getConstants(): {version: number};
  getItem?(request: StorageKeyRequest): Promise<StorageValueResult>;
  setItem?(request: StorageSetRequest): Promise<StorageWriteResult>;
  removeItem?(request: StorageKeyRequest): Promise<StorageWriteResult>;
  getAllKeys?(request: StorageListRequest): Promise<StorageKeysResult>;
  /** Removes every key of the namespace (or every key with `prefix`). */
  clear?(request: StorageListRequest): Promise<StorageWriteResult>;
  getInfo?(request: StorageInfoRequest): Promise<StorageInfoResult>;
  /**
   * The app's runtime only: removes everything a Preview project stored — its AstryxStorage values, AstryxSecureStorage
   * secrets, AstryxFiles cache, cookies, HTTP cache, web view data and client identities. The Preview
   * host calls it when a project is removed.
   */
  clearProjectData?(request: ProjectDataRequest): Promise<ProjectDataResult>;
}

/** This module's behaviour revision, `getConstants().version`: the latest entry of the version history above (contracts.json reads it). */
export const REVISION = 1;

export default TurboModuleRegistry.get<Spec>('AstryxStorage');
