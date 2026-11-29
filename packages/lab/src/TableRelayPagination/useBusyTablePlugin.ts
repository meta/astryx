// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useBusyTablePlugin.ts
 * @input A stable Table plugin and whether its data is loading
 * @output The plugin with an aria-busy table and no empty state while loading
 * @position Private helper of one Lab Table data adapter
 */
import {useLayoutEffect, useMemo, useState} from 'react';
import type {
  TablePlugin,
  TablePluginRenderState,
} from '@astryxdesign/core/Table';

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
 * Adds loading state to a stable plugin: the table is aria-busy while
 * isLoading is true.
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
        return loadingSource.getSnapshot().isLoading
          ? {...next, htmlProps: {...next.htmlProps, 'aria-busy': true}}
          : next;
      },
    }),
    [plugin, loadingSource],
  );
}
