// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file workerPool.test.ts
 * @position TopoIcon playground upload; workers that are late, break or do not load
 */

import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {workerPool} from './workerPool';

/** Answers `ok` jobs. Other jobs are the names of a problem. */
class FakeWorker {
  static made: FakeWorker[] = [];
  static loads = true;
  onmessage: ((event: {data: unknown}) => void) | null = null;
  onerror: (() => void) | null = null;
  isStopped = false;
  constructor() {
    FakeWorker.made.push(this);
    setTimeout(() =>
      FakeWorker.loads ? this.onmessage?.({data: 'ready'}) : this.onerror?.(),
    );
  }
  postMessage(job: string) {
    setTimeout(() => {
      if (job === 'error') {
        this.onerror?.();
      } else if (job === 'crash') {
        this.onmessage?.({data: 'crashed'});
      } else if (job !== 'hang') {
        this.onmessage?.({data: {result: job}});
      }
    }, 5);
  }
  terminate() {
    this.isStopped = true;
  }
}

const poolOf = (most: number) =>
  workerPool<string, string>(
    () => new FakeWorker() as unknown as Worker,
    most,
    1000,
  );

beforeEach(() => {
  vi.useFakeTimers();
  FakeWorker.made = [];
  FakeWorker.loads = true;
});
afterEach(() => {
  vi.useRealTimers();
});

it('keeps one worker for a batch', async () => {
  const pool = poolOf(1);
  const all = Promise.all(['a', 'b', 'c'].map(pool.run));
  await vi.runAllTimersAsync();
  expect(await all).toEqual([{result: 'a'}, {result: 'b'}, {result: 'c'}]);
  const later = pool.run('d');
  await vi.runAllTimersAsync();
  expect(await later).toEqual({result: 'd'});
  expect(FakeWorker.made).toHaveLength(1);
  pool.close();
  expect(FakeWorker.made[0].isStopped).toBe(true);
});

it('makes no more workers than it may, or than it needs', async () => {
  const pool = poolOf(3);
  void pool.run('a');
  expect(FakeWorker.made).toHaveLength(1);
  void Promise.all(['b', 'c', 'd', 'e'].map(pool.run));
  expect(FakeWorker.made).toHaveLength(3);
  await vi.runAllTimersAsync();
  pool.close();
});

it.each([
  ['hang', 'late'],
  ['crash', 'crashed'],
  ['error', 'crashed'],
])('fails only the job of a worker with a %s', async (job, trouble) => {
  const pool = poolOf(1);
  const all = Promise.all(['a', job, 'b', job, 'c'].map(pool.run));
  await vi.runAllTimersAsync();
  expect(await all).toEqual([
    {result: 'a'},
    {trouble},
    {result: 'b'},
    {trouble},
    {result: 'c'},
  ]);
  expect(FakeWorker.made.map(worker => worker.isStopped)).toEqual([
    true,
    true,
    false,
  ]);
});

it('rejects every job when the worker does not load', async () => {
  FakeWorker.loads = false;
  const pool = poolOf(2);
  const all = Promise.allSettled(['a', 'b', 'c'].map(pool.run));
  await vi.runAllTimersAsync();
  expect((await all).map(({status}) => status)).toEqual(
    Array(3).fill('rejected'),
  );
  await expect(pool.run('d')).rejects.toThrow('did not load');
});

it('ends the waiting jobs when it closes', async () => {
  const pool = poolOf(1);
  const all = Promise.all(['hang', 'b'].map(pool.run));
  await vi.advanceTimersByTimeAsync(20);
  pool.close();
  expect(await all).toEqual([{trouble: 'closed'}, {trouble: 'closed'}]);
  expect(await pool.run('c')).toEqual({trouble: 'closed'});
  expect(FakeWorker.made[0].isStopped).toBe(true);
});
