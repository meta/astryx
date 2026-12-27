// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * State persistence: the root saves its state (debounced) and restores it on the next cold start.
 * The wire format is a versioned envelope `{version, routeTreeHash, savedAt, state}`; the public state (getRootState,
 * onStateChange, initialState) stays the bare tree. A saved envelope is dropped when its `version` is not this router's,
 * when its `routeTreeHash` does not match its state (corrupt or hand-edited), or when the app's screens changed since it
 * was saved (a navigator finds different screen names on mount: the root then starts over from the default state).
 * Restoring never blocks first render unbounded: after `timeoutMs` the app starts from the default state. A deep link
 * wins over restored state. Android instance state is not used (JavaScript persistence only).
 */
import {AstryxStorage} from '../../platform/src/storage/storage';
import {isNavigatorState} from './router/tree';
import type {AnyNavigatorState, NavigatorState} from './router/types';

export const PERSISTENCE_VERSION = 1;

export type PersistenceStorage = {
  get(
    key: string,
  ): string | null | undefined | Promise<string | null | undefined>;
  set(key: string, value: string): void | Promise<void>;
};

export type PersistenceOptions = {
  /** The storage key. */
  key: string;
  /** `'astryx'` (default): the platform's AstryxStorage; or any get/set store. */
  storage?: 'astryx' | PersistenceStorage;
  /** How long first render may wait for the saved state (default 1000 ms); then the app starts fresh. */
  timeoutMs?: number;
  /** Delay before a change is saved, so bursts save once (default 300 ms). */
  debounceMs?: number;
};

export type PersistedEnvelope = {
  version: number;
  routeTreeHash: string;
  savedAt: number;
  state: NavigatorState;
};

const astryxStorage: PersistenceStorage = {
  get: async key => {
    const result = await AstryxStorage.get(key);
    return result.ok ? result.value : null;
  },
  set: async (key, value) => {
    await AstryxStorage.set(key, value);
  },
};

export function storageOf(options: PersistenceOptions): PersistenceStorage {
  return options.storage === undefined || options.storage === 'astryx'
    ? astryxStorage
    : options.storage;
}

/**
 * FNV-1a over the app's route tree as the saved state reaches it: per navigator, its type, its screen names (from the
 * registered navigator config when `configOf` knows it, the app's own; else the node's) and the screen that owns it.
 * Saved with the envelope; opening checks the state still has that shape — integrity only (corruption, hand edits).
 * Whether the app's screens changed since is checked by each navigator as it mounts: a mismatched navigator
 * renders its default at once, but matching ancestors and siblings committed in the same render stay for that one
 * commit before the root drops the saved state.
 */
export function routeTreeHash(
  state: AnyNavigatorState,
  configOf?: (
    navigatorKey: string,
  ) => {routeNames: readonly string[]} | undefined,
): string {
  const shape = (node: AnyNavigatorState, owner: string): string => {
    const names =
      (node.key !== undefined ? configOf?.(node.key)?.routeNames : undefined) ??
      node.routeNames ??
      [];
    const children = node.routes
      .filter(route => route.state)
      .map(route => shape(route.state!, route.name));
    return `${owner}>${node.type ?? '?'}(${names.join(',')}){${children.join(';')}}`;
  };
  let hash = 0x811c9dc5;
  const text = shape(state, '');
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i); // eslint-disable-line no-bitwise
    hash = Math.imul(hash, 0x01000193) >>> 0; // eslint-disable-line no-bitwise
  }
  return hash.toString(16).padStart(8, '0');
}

export function envelope(
  state: NavigatorState,
  now = Date.now(),
  configOf?: Parameters<typeof routeTreeHash>[1],
): PersistedEnvelope {
  return {
    version: PERSISTENCE_VERSION,
    routeTreeHash: routeTreeHash(state, configOf),
    savedAt: now,
    state,
  };
}

/** The state inside a saved envelope, or undefined when it must be dropped. */
export function openEnvelope(
  raw: string | null | undefined,
): NavigatorState | undefined {
  if (!raw) {
    return undefined;
  }
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return undefined;
  }
  const candidate = value as Partial<PersistedEnvelope> | null;
  if (
    !candidate ||
    candidate.version !== PERSISTENCE_VERSION ||
    typeof candidate.routeTreeHash !== 'string'
  ) {
    return undefined;
  }
  const state = candidate.state;
  if (
    !isNavigatorState(state) ||
    routeTreeHash(state) !== candidate.routeTreeHash
  ) {
    return undefined;
  }
  return state;
}

/** Reads the saved state, or undefined after `timeoutMs` / on any failure. */
export function restore(
  options: PersistenceOptions,
): Promise<NavigatorState | undefined> {
  const timeout = options.timeoutMs ?? 1000;
  return new Promise(resolve => {
    let settled = false;
    const finish = (state: NavigatorState | undefined) => {
      if (settled) {
        return;
      }
      settled = true;
      resolve(state);
    };
    const timer = setTimeout(() => finish(undefined), timeout);
    Promise.resolve()
      .then(() => storageOf(options).get(options.key))
      .then(
        raw => {
          clearTimeout(timer);
          finish(openEnvelope(raw));
        },
        () => {
          clearTimeout(timer);
          finish(undefined);
        },
      );
  });
}
