// Copyright (c) Meta Platforms, Inc. and affiliates.

import {act, renderHook} from '@testing-library/react';
import {describe, expect, it} from 'vitest';
import {useTableDataRequest} from './useTableDataRequest';

describe('useTableDataRequest', () => {
  it('reports the parameters of the latest request', () => {
    const {result} = renderHook(() =>
      useTableDataRequest(
        (_page: number) => new Promise<number>(() => {}),
        () => {},
        {isInitiallyLoading: false},
      ),
    );
    expect(result.current.latest).toBeNull();

    act(() => result.current.request(3));

    expect(result.current.latest).toBe(3);
    expect(result.current.isLoading).toBe(true);
  });

  it('cancel aborts the request in flight and clears an earlier error', async () => {
    const signals: AbortSignal[] = [];
    const {result} = renderHook(() =>
      useTableDataRequest(
        (attempt: number, signal) => {
          signals.push(signal);
          return attempt === 1
            ? Promise.reject(new Error('Network down'))
            : new Promise<void>(() => {});
        },
        () => {},
        {isInitiallyLoading: false},
      ),
    );

    await act(async () => {
      result.current.request(1);
    });
    expect(result.current.error?.message).toBe('Network down');
    act(() => {
      result.current.cancel();
    });
    expect(result.current.error).toBeNull();

    act(() => {
      result.current.request(2);
    });
    expect(result.current.isLoading).toBe(true);
    act(() => {
      result.current.cancel();
    });
    expect(signals[1].aborted).toBe(true);
    expect(result.current.isLoading).toBe(false);
  });
  it('commits only the latest request and aborts the one it replaces', async () => {
    const pending: Array<{
      signal: AbortSignal;
      resolve: (value: string) => void;
    }> = [];
    const commits: Array<[number, string]> = [];
    const {result} = renderHook(() =>
      useTableDataRequest(
        (_attempt: number, signal) =>
          new Promise<string>(resolve => {
            pending.push({signal, resolve});
          }),
        (attempt, value) => commits.push([attempt, value]),
        {isInitiallyLoading: false},
      ),
    );

    act(() => {
      result.current.request(1);
      result.current.request(2);
    });
    expect(pending[0].signal.aborted).toBe(true);
    await act(async () => {
      pending[1].resolve('second');
      pending[0].resolve('first');
    });

    expect(commits).toEqual([[2, 'second']]);
    expect(result.current.isLoading).toBe(false);
  });

  it('reports a rejection that is not an Error as the cause of one', async () => {
    const {result} = renderHook(() =>
      useTableDataRequest(
        () => Promise.reject('offline'),
        () => {},
        {isInitiallyLoading: false},
      ),
    );

    await act(async () => {
      result.current.request(undefined);
    });

    expect(result.current.error).toBeInstanceOf(Error);
    expect(result.current.error?.cause).toBe('offline');
  });

  it('fails a request whose loader throws before it returns a promise', async () => {
    const {result} = renderHook(() =>
      useTableDataRequest(
        (): Promise<void> => {
          throw new Error('Bad cursor');
        },
        () => {},
        {isInitiallyLoading: false},
      ),
    );

    await act(async () => {
      result.current.request(undefined);
    });

    expect(result.current.error?.message).toBe('Bad cursor');
    expect(result.current.isLoading).toBe(false);
  });
});
