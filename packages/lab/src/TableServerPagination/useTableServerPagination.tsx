// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useTableServerPagination.tsx
 * @input A loader that fetches one numbered page and the total row count
 * @output The current page's rows, its request state, and a Table plugin
 *   that draws the core pagination controls
 * @position Lab data adapter over the core useTablePagination plugin
 */
import {useEffect, useState} from 'react';
import {
  useTablePagination,
  type TablePlugin,
  type UseTablePaginationConfig,
} from '@astryxdesign/core/Table';
import {useBusyTablePlugin, useTableDataRequest} from './useTableDataRequest';

/** One page that a server loader returns. */
export interface TableServerPage<T> {
  rows: T[];
  /**
   * The number of rows on all pages, the same value core Pagination calls
   * totalItems. A value that is not a finite number fails the request.
   */
  totalItems: number;
}

/** What the loader receives for each page request. */
export interface TableServerPageRequest {
  /** The requested page, from 1. */
  page: number;
  pageSize: number;
  /** Aborts when a newer request, a reset, or an unmount replaces this one. */
  signal: AbortSignal;
}

export interface UseTableServerPaginationConfig<
  T extends Record<string, unknown>,
> {
  loadPage: (request: TableServerPageRequest) => Promise<TableServerPage<T>>;
  /**
   * A change to this value returns to the first page, for example after a
   * sort or filter change. Values are compared with `Object.is`, so pass a
   * string or a stable object, not a new array on each render.
   */
  resetKey?: unknown;
  /**
   * Rows per page. A change returns to the first page.
   * @default 10
   */
  pageSize?: number;
  /** Display options for the core pagination controls. */
  pagination?: Omit<
    UseTablePaginationConfig,
    | 'page'
    | 'onPageChange'
    | 'totalItems'
    | 'totalPages'
    | 'hasMore'
    | 'pageSize'
  >;
}

export interface UseTableServerPaginationResult<
  T extends Record<string, unknown>,
> {
  /** The rows of the shown page. They stay in place while another page loads. */
  data: T[];
  plugin: TablePlugin<T>;
  /** The shown page, from 1. */
  page: number;
  /** The row count that the shown page reported, or 0 before the first page loads. */
  totalItems: number;
  isLoading: boolean;
  /** Why the latest request failed, or null. */
  error: Error | null;
  /** Requests the latest requested page again. */
  retry: () => void;
}

interface ShownPage<T> extends TableServerPage<T> {
  page: number;
}

/**
 * Loads one numbered page at a time from a server that reports the total row
 * count, and draws the core pagination controls for every page.
 *
 * @example
 * ```
 * const orders = useTableServerPagination<Order>({
 *   loadPage: ({page, pageSize, signal}) =>
 *     fetchOrders({page, pageSize, sort, signal}),
 *   resetKey: sort,
 * });
 * <Table data={orders.data} columns={columns} idKey="id" plugins={{pagination: orders.plugin}} />
 * ```
 */
export function useTableServerPagination<T extends Record<string, unknown>>(
  config: UseTableServerPaginationConfig<T>,
): UseTableServerPaginationResult<T> {
  const {
    loadPage,
    resetKey,
    pageSize: pageSizeConfig = 10,
    pagination,
  } = config;
  const pageSize = Number.isFinite(pageSizeConfig)
    ? Math.max(1, Math.floor(pageSizeConfig))
    : 10;

  const [shown, setShown] = useState<ShownPage<T>>({
    page: 1,
    rows: [],
    totalItems: 0,
  });

  const {request, retry, cancel, isLoading, error} = useTableDataRequest(
    async (page: number, signal) => {
      // When rows were removed, the requested page can lie past the new last
      // page. Each step requests a lower page, so the loop ends.
      let target = page;
      for (;;) {
        const result = await loadPage({page: target, pageSize, signal});
        if (!Number.isFinite(result.totalItems) || result.totalItems < 0) {
          throw new Error('loadPage returned no row count in totalItems.');
        }
        const lastPage = Math.max(1, Math.ceil(result.totalItems / pageSize));
        if (target <= lastPage) {
          return {...result, page: target};
        }
        target = lastPage;
      }
    },
    (_page, result: ShownPage<T>) => setShown(result),
    {isInitiallyLoading: true},
  );

  // Syncs with the data source: a new resetKey or page size starts again
  // from the first page, and cleanup aborts the request in flight.
  useEffect(() => {
    request(1);
    return cancel;
  }, [request, cancel, resetKey, pageSize]);

  const paginationPlugin = useTablePagination<T>({
    ...pagination,
    pageSize,
    page: shown.page,
    onPageChange: request,
    totalItems: shown.totalItems,
  });
  const plugin = useBusyTablePlugin(paginationPlugin, isLoading);

  return {
    data: shown.rows,
    plugin,
    page: shown.page,
    totalItems: shown.totalItems,
    isLoading,
    error,
    retry,
  };
}
