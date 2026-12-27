// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file workerPool.ts
 * @output Exports `workerPool`, which gives jobs to a few workers, and
 *   `answerJobs`, the other side of it
 * @position TopoIcon playground upload; used by convertFiles.ts
 *
 * A worker that is late or that breaks is stopped, and a new one takes its
 * place. Only the job that it had fails.
 */

/** Why a job has no result: too slow, broke its worker, or the pool closed. */
export type Trouble = 'late' | 'crashed' | 'closed';

export type Outcome<Result> = {result: Result} | {trouble: Trouble};

type Answer<Result> = 'ready' | 'unusable' | 'crashed' | {result: Result};

export interface WorkerPool<Job, Result> {
  /** Rejects when the code of the worker does not load. */
  run: (job: Job) => Promise<Outcome<Result>>;
  close: () => void;
}

interface Waiting<Job, Result> {
  job: Job;
  resolve: (outcome: Outcome<Result>) => void;
  reject: (error: Error) => void;
}

/** Makes up to `most` workers, each when a job needs it. */
export function workerPool<Job, Result>(
  makeWorker: () => Worker,
  most: number,
  timeLimit: number,
): WorkerPool<Job, Result> {
  const waiting: Array<Waiting<Job, Result>> = [];
  const workers = new Map<Worker, Waiting<Job, Result> | null>();
  const idle: Array<() => void> = [];
  let failure: Error | null = null;
  let isClosed = false;

  const stopAll = (settle: (item: Waiting<Job, Result>) => void): void => {
    const items = [...workers.values(), ...waiting];
    workers.forEach((_, worker) => worker.terminate());
    workers.clear();
    waiting.length = 0;
    idle.length = 0;
    items.forEach(item => item && settle(item));
  };

  const start = (): void => {
    const worker = makeWorker();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let isReady = false;
    workers.set(worker, null);

    const end = (outcome: Outcome<Result>): void => {
      clearTimeout(timer);
      const item = workers.get(worker);
      workers.set(worker, null);
      item?.resolve(outcome);
    };
    const replace = (trouble: Trouble): void => {
      end({trouble});
      worker.terminate();
      workers.delete(worker);
      fill();
    };
    const unusable = (): void => {
      const error = new Error('The code of the worker did not load');
      failure = error;
      stopAll(item => item.reject(error));
    };
    const next = (): void => {
      const item = waiting.shift();
      if (!item) {
        idle.push(next);
        return;
      }
      workers.set(worker, item);
      timer = setTimeout(() => replace('late'), timeLimit);
      worker.postMessage(item.job);
    };

    worker.onmessage = ({data}: MessageEvent<Answer<Result>>) => {
      if (!workers.has(worker)) {
        return;
      }
      if (data === 'ready') {
        isReady = true;
        next();
      } else if (data === 'unusable') {
        unusable();
      } else if (data === 'crashed') {
        replace('crashed');
      } else {
        end(data);
        next();
      }
    };
    worker.onerror = () => {
      if (!workers.has(worker)) {
        return;
      }
      if (isReady) {
        replace('crashed');
      } else {
        unusable();
      }
    };
  };

  /** Gives waiting jobs to idle workers, then to new ones. */
  const fill = (): void => {
    while (waiting.length && idle.length) {
      idle.shift()?.();
    }
    let starting = [...workers.values()].filter(item => !item).length;
    while (starting < waiting.length && workers.size < most) {
      start();
      starting++;
    }
  };

  return {
    run: job =>
      new Promise((resolve, reject) => {
        if (failure) {
          reject(failure);
        } else if (isClosed) {
          resolve({trouble: 'closed'});
        } else {
          waiting.push({job, resolve, reject});
          fill();
        }
      }),
    close: () => {
      isClosed = true;
      stopAll(item => item.resolve({trouble: 'closed'}));
    },
  };
}

/**
 * Answers the jobs of a pool, in a worker. An error in `work` ends the worker:
 * the state of its code is not known after it.
 */
export function answerJobs<Job, Result>(
  loading: Promise<(job: Job) => Result>,
): void {
  const send = (answer: Answer<Result>): void => postMessage(answer);
  loading.then(
    work => {
      addEventListener('message', ({data}: MessageEvent<Job>) => {
        let answer: Answer<Result>;
        try {
          answer = {result: work(data)};
        } catch {
          answer = 'crashed';
        }
        send(answer);
      });
      send('ready');
    },
    () => send('unusable'),
  );
}
