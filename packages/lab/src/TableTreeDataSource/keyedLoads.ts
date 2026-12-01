// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file keyedLoads.ts
 * @input Row keys and loaders that fetch one value per key
 * @output A store that runs at most one load per key and reports each
 *   key's state
 * @position Private helper of one Lab Table data adapter
 */

export type KeyedLoad<D> =
  | {readonly status: 'loading'}
  | {readonly status: 'loaded'; readonly value: D}
  | {readonly status: 'failed'; readonly error: unknown};

export interface KeyedLoads<D> {
  /** The state of a key. The object stays the same until the state changes. */
  get(key: string): KeyedLoad<D> | undefined;
  /** Increases each time a key's state changes. */
  getVersion(): number;
  subscribe(listener: () => void): () => void;
  /**
   * Starts a load for the key unless one is in flight or a value is loaded.
   * A key whose load failed loads again. A loader that throws before it
   * returns a promise fails like one that rejects.
   */
  load(key: string, run: (signal: AbortSignal) => Promise<D>): void;
  /** Aborts and forgets the key's load in flight. A loaded value or an error stays. */
  release(key: string): void;
}

type Entry<D> =
  | {readonly status: 'loading'; readonly controller: AbortController}
  | Exclude<KeyedLoad<D>, {status: 'loading'}>;

export function createKeyedLoads<D>(): KeyedLoads<D> {
  const entries = new Map<string, Entry<D>>();
  const listeners = new Set<() => void>();
  let version = 0;

  const set = (key: string, entry: Entry<D> | null) => {
    if (entry == null) {
      entries.delete(key);
    } else {
      entries.set(key, entry);
    }
    version += 1;
    listeners.forEach(listener => listener());
  };

  const load = (key: string, run: (signal: AbortSignal) => Promise<D>) => {
    const status = entries.get(key)?.status;
    if (status === 'loading' || status === 'loaded') {
      return;
    }
    const controller = new AbortController();
    const entry = {status: 'loading', controller} as const;
    set(key, entry);
    const isCurrent = () => entries.get(key) === entry;
    let pending: Promise<D>;
    try {
      pending = run(controller.signal);
    } catch (error) {
      pending = Promise.reject(error);
    }
    pending.then(
      value => {
        if (isCurrent()) {
          set(key, {status: 'loaded', value});
        }
      },
      error => {
        if (isCurrent()) {
          set(key, {status: 'failed', error});
        }
      },
    );
  };

  return {
    get: key => entries.get(key),
    getVersion: () => version,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    load,
    release(key) {
      const entry = entries.get(key);
      if (entry?.status === 'loading') {
        entry.controller.abort();
        set(key, null);
      }
    },
  };
}
