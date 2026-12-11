// Copyright (c) Meta Platforms, Inc. and affiliates.

import {describe, expect, it, vi} from 'vitest';
import {createKeyedLoads} from './keyedLoads';

function deferred<V>() {
  let resolve!: (value: V) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<V>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return {promise, resolve, reject};
}

describe('createKeyedLoads', () => {
  it('runs one load per key until it settles, and keeps the loaded value', async () => {
    const loads = createKeyedLoads<string>();
    const pending = deferred<string>();
    const run = vi.fn(() => pending.promise);

    loads.load('a', run);
    loads.load('a', run);
    expect(run).toHaveBeenCalledTimes(1);
    expect(loads.get('a')?.status).toBe('loading');

    pending.resolve('Ada');
    await pending.promise;
    expect(loads.get('a')).toEqual({status: 'loaded', value: 'Ada'});
    loads.load('a', run);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('aborts a released load and ignores its result', async () => {
    const loads = createKeyedLoads<string>();
    const pending = deferred<string>();
    let signal: AbortSignal | undefined;
    loads.load('a', s => {
      signal = s;
      return pending.promise;
    });

    loads.release('a');
    pending.resolve('stale');
    await pending.promise;

    expect(signal?.aborted).toBe(true);
    expect(loads.get('a')).toBeUndefined();
  });

  it('ignores the failure of a released load', async () => {
    const loads = createKeyedLoads<string>();
    const pending = deferred<string>();
    loads.load('a', () => pending.promise);

    loads.release('a');
    pending.reject('aborted');
    await pending.promise.catch(() => {});

    expect(loads.get('a')).toBeUndefined();
  });

  it('keeps a failure through release, and loads the key again on the next load', async () => {
    const loads = createKeyedLoads<string>();
    const failure = deferred<string>();
    loads.load('a', () => failure.promise);
    failure.reject('offline');
    await failure.promise.catch(() => {});
    expect(loads.get('a')).toEqual({status: 'failed', error: 'offline'});

    loads.release('a');
    expect(loads.get('a')?.status).toBe('failed');
    const second = deferred<string>();
    loads.load('a', () => second.promise);
    expect(loads.get('a')?.status).toBe('loading');
  });

  it('notifies subscribers and advances the version on each change', async () => {
    const loads = createKeyedLoads<string>();
    const listener = vi.fn();
    const unsubscribe = loads.subscribe(listener);
    const pending = deferred<string>();

    loads.load('a', () => pending.promise);
    pending.resolve('Ada');
    await pending.promise;

    expect(listener).toHaveBeenCalledTimes(2);
    expect(loads.getVersion()).toBe(2);
    unsubscribe();
    loads.load('b', () => new Promise(() => {}));
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it('fails a key whose loader throws before it returns a promise', async () => {
    const loads = createKeyedLoads<string>();

    loads.load('a', () => {
      throw new Error('Bad id');
    });
    await Promise.resolve();

    const state = loads.get('a');
    expect(state?.status).toBe('failed');
    expect(state?.status === 'failed' && (state.error as Error).message).toBe(
      'Bad id',
    );
  });
});
