// Copyright (c) Meta Platforms, Inc. and affiliates.

import {act, renderHook} from '@testing-library/react';
import {describe, expect, it} from 'vitest';
import type {TablePlugin, TableRenderProps} from '@astryxdesign/core/Table';
import {useBusyTablePlugin, useTableDataRequest} from './useTableDataRequest';

const props: TableRenderProps = {htmlProps: {}, xstyle: []};

describe('useBusyTablePlugin', () => {
  it('keeps the table transform of the plugin it wraps', () => {
    const plugin: TablePlugin = {
      transformTable: next => ({
        ...next,
        htmlProps: {...next.htmlProps, 'aria-describedby': 'hint'},
      }),
    };
    const {result, rerender} = renderHook(
      ({isLoading}) => useBusyTablePlugin(plugin, isLoading),
      {initialProps: {isLoading: true}},
    );

    expect(result.current.transformTable?.(props).htmlProps).toEqual({
      'aria-describedby': 'hint',
      'aria-busy': true,
    });

    rerender({isLoading: false});
    expect(result.current.transformTable?.(props).htmlProps).toEqual({
      'aria-describedby': 'hint',
    });
  });
});

describe('useTableDataRequest', () => {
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
