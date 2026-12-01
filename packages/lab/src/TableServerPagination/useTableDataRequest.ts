// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useTableDataRequest.ts
 * @input A page loader and a callback that commits its result
 * @output Latest-wins request state, and a plugin wrapper that marks a
 *   loading table busy
 * @position Private helper of one Lab Table data adapter
 */
import {useCallback, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {useCommittedRef} from '@astryxdesign/core/internal/committed-ref';
import type {
  TablePlugin,
  TablePluginRenderState,
} from '@astryxdesign/core/Table';

export interface TableDataRequest<P> {
  /** Starts a request. It aborts the request in flight, if any. */
  request: (params: P) => void;
  /** Starts the latest request again. */
  retry: () => void;
  /** Aborts the request in flight, if any, and clears the error. */
  cancel: () => void;
  isLoading: boolean;
  /** Why the latest request failed, or null. */
  error: Error | null;
}

function toError(reason: unknown): Error {
  return reason instanceof Error
    ? reason
    : new Error('The request failed.', {cause: reason});
}

/**
 * Runs one request at a time. A new request or `cancel` aborts the request
 * in flight, and only the latest request can commit or fail. A loader that
 * throws before it returns a promise fails like one that rejects. The owner
 * calls `cancel` in the cleanup of the Effect that starts its requests.
 */
export function useTableDataRequest<P, R>(
  load: (params: P, signal: AbortSignal) => Promise<R>,
  commit: (params: P, result: R) => void,
  {isInitiallyLoading}: {isInitiallyLoading: boolean},
): TableDataRequest<P> {
  const [isLoading, setIsLoading] = useState(isInitiallyLoading);
  const [error, setError] = useState<Error | null>(null);
  const loadRef = useCommittedRef(load);
  const commitRef = useCommittedRef(commit);
  const controllerRef = useRef<AbortController | null>(null);
  const latestRef = useRef<{params: P} | null>(null);

  const request = useCallback(
    (params: P) => {
      controllerRef.current?.abort();
      const controller = new AbortController();
      controllerRef.current = controller;
      latestRef.current = {params};
      setIsLoading(true);
      setError(null);
      const isCurrent = () => controllerRef.current === controller;
      let pending: Promise<R>;
      try {
        pending = loadRef.current(params, controller.signal);
      } catch (reason) {
        pending = Promise.reject(reason);
      }
      pending.then(
        result => {
          if (!isCurrent()) {
            return;
          }
          controllerRef.current = null;
          commitRef.current(params, result);
          setIsLoading(false);
        },
        reason => {
          if (!isCurrent()) {
            return;
          }
          controllerRef.current = null;
          setError(toError(reason));
          setIsLoading(false);
        },
      );
    },
    [loadRef, commitRef],
  );

  const retry = useCallback(() => {
    if (latestRef.current != null) {
      request(latestRef.current.params);
    }
  }, [request]);

  const cancel = useCallback(() => {
    controllerRef.current?.abort();
    controllerRef.current = null;
    setIsLoading(false);
    setError(null);
  }, []);

  return {request, retry, cancel, isLoading, error};
}

/**
 * Table subscribes to this source in every table. It hides the empty state
 * only in data mode, with flat rows and its own scroll wrapper.
 */
function useLoadingSource(isLoading: boolean): TablePluginRenderState {
  const [store] = useState(() => {
    let snapshot = Object.freeze({isLoading});
    const listeners = new Set<() => void>();
    return {
      set(next: boolean) {
        if (snapshot.isLoading !== next) {
          snapshot = Object.freeze({isLoading: next});
          listeners.forEach(listener => listener());
        }
      },
      source: {
        subscribe(listener: () => void) {
          listeners.add(listener);
          return () => {
            listeners.delete(listener);
          };
        },
        getSnapshot: () => snapshot,
        getServerSnapshot: () => snapshot,
      },
    };
  });
  // Publishes the request state to the loading store that Table subscribes to.
  useLayoutEffect(() => store.set(isLoading), [store, isLoading]);
  return store.source;
}

/**
 * Adds loading state to a stable plugin: the table is aria-busy while a
 * request is in flight. Table hides its empty state while it loads only in
 * data mode, with flat rows and its own scroll wrapper.
 */
export function useBusyTablePlugin<T extends Record<string, unknown>>(
  plugin: TablePlugin<T>,
  isLoading: boolean,
): TablePlugin<T> {
  const loadingSource = useLoadingSource(isLoading);
  return useMemo(
    (): TablePlugin<T> => ({
      ...plugin,
      renderState: loadingSource,
      transformTable: props => {
        const next = plugin.transformTable?.(props) ?? props;
        // Table re-renders when the source changes, so aria-busy follows
        // the same snapshot as the empty state.
        return loadingSource.getSnapshot().isLoading
          ? {...next, htmlProps: {...next.htmlProps, 'aria-busy': true}}
          : next;
      },
    }),
    [plugin, loadingSource],
  );
}
