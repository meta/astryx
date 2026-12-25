// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useTableCursorPagination.tsx
 * @input A loader that fetches one page of rows from an opaque cursor
 * @output The current page's rows, its request state, and a Table plugin
 *   that draws the pagination controls and the loading state
 * @position Lab data adapter over the core Pagination component
 */
import {useCallback, useEffect, useRef, useState} from 'react';
import {
  type TablePlugin,
  type UseTablePaginationConfig,
} from '@astryxdesign/core/Table';
import {useLoadingTablePlugin} from '../TableServerPagination/useLoadingTablePlugin';
import {useTableDataRequest} from '../TableServerPagination/useTableDataRequest';

/** One page that a cursor loader returns. */
export interface TableCursorPage<T, C> {
  rows: T[];
  /** The cursor that loads the page after this one, or null on the last page. */
  nextCursor: C | null;
}

/** What the loader receives for each page request. */
export interface TableCursorPageRequest<C> {
  /** The cursor for the requested page, or null for the first page. */
  cursor: C | null;
  pageSize: number;
  /** Aborts when a newer request, a reset, or an unmount replaces this one. */
  signal: AbortSignal;
}

export interface UseTableCursorPaginationConfig<
  T extends Record<string, unknown>,
  C,
> {
  loadPage: (
    request: TableCursorPageRequest<C>,
  ) => Promise<TableCursorPage<T, C>>;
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
  /**
   * Display options for the pagination controls. The hook draws the
   * controls, so `position` cannot be `'none'`.
   */
  pagination?: Omit<
    UseTablePaginationConfig,
    | 'page'
    | 'onPageChange'
    | 'totalItems'
    | 'totalPages'
    | 'hasMore'
    | 'pageSize'
    | 'position'
  > & {
    position?: Exclude<UseTablePaginationConfig['position'], 'none'>;
  };
  /**
   * The words that screen readers hear, politely, when a page starts to load,
   * such as `page => \`Loading page ${page}\``.
   */
  formatLoadingLabel: (page: number) => string;
}

export interface UseTableCursorPaginationResult<
  T extends Record<string, unknown>,
> {
  /** The rows of the shown page. They stay in place while another page loads. */
  data: T[];
  plugin: TablePlugin<T>;
  /** The shown page, from 1. */
  page: number;
  isLoading: boolean;
  /** Why the latest request failed, or null. */
  error: Error | null;
  /** Requests the latest requested page again. */
  retry: () => void;
}

interface ShownPage<T> {
  page: number;
  rows: T[];
  hasNext: boolean;
  isFromPreviousQuery: boolean;
}

/**
 * Pages through rows with an opaque cursor and draws the pagination controls
 * and the loading state. Next requests the cursor that the shown page
 * returned; earlier pages reuse the cursors that loaded them.
 *
 * @example
 * ```
 * const orders = useTableCursorPagination<Order>({
 *   loadPage: ({cursor, pageSize, signal}) =>
 *     fetchOrders({after: cursor, first: pageSize, sort, signal}),
 *   resetKey: sort,
 *   formatLoadingLabel: page => `Loading page ${page}`,
 * });
 * <Table data={orders.data} columns={columns} idKey="id" plugins={{pagination: orders.plugin}} />
 * ```
 */
export function useTableCursorPagination<
  T extends Record<string, unknown>,
  C = string,
>(
  config: UseTableCursorPaginationConfig<T, C>,
): UseTableCursorPaginationResult<T> {
  const {
    loadPage,
    resetKey,
    pageSize: pageSizeConfig = 10,
    pagination,
    formatLoadingLabel,
  } = config;
  const pageSize = Number.isFinite(pageSizeConfig)
    ? Math.max(1, Math.floor(pageSizeConfig))
    : 10;

  const [shown, setShown] = useState<ShownPage<T>>({
    page: 1,
    rows: [],
    hasNext: false,
    isFromPreviousQuery: false,
  });
  const [lastPage, setLastPage] = useState<number | null>(null);
  // The cursor at index i loads page i + 1.
  const cursorsRef = useRef<Array<C | null>>([null]);

  const {
    request: requestPage,
    retry,
    cancel,
    isLoading,
    latest,
    error,
  } = useTableDataRequest(
    (page: number, signal) =>
      loadPage({cursor: cursorsRef.current[page - 1], pageSize, signal}),
    (page, result: TableCursorPage<T, C>) => {
      const known = cursorsRef.current;
      const isSameNext =
        page < known.length && Object.is(known[page], result.nextCursor);
      if (!isSameNext) {
        const earlier = known.slice(0, page);
        cursorsRef.current =
          result.nextCursor == null ? earlier : [...earlier, result.nextCursor];
        setLastPage(result.nextCursor == null ? page : null);
      }
      setShown({
        page,
        rows: result.rows,
        hasNext: result.nextCursor != null,
        isFromPreviousQuery: false,
      });
    },
    {isInitiallyLoading: true},
  );

  // A page is reachable only when an earlier page returned its cursor.
  const request = useCallback(
    (page: number) => {
      if (page >= 1 && page <= cursorsRef.current.length) {
        requestPage(page);
      }
    },
    [requestPage],
  );

  // Effect: synchronizes the data source with the query: a new resetKey or
  // page size starts again from the first page, and cleanup aborts the
  // request in flight. Not a callback, ref callback or CSS because both
  // arrive as props, not from an event this hook handles.
  useEffect(() => {
    cursorsRef.current = [null];
    // Only page 1 has a cursor until it loads. Previous and Next stay
    // disabled. A one-page result keeps no controls.
    setLastPage(last => (last === 1 ? 1 : null));
    setShown(previous => ({...previous, isFromPreviousQuery: true}));
    requestPage(1);
    return cancel;
  }, [requestPage, cancel, resetKey, pageSize]);

  const plugin = useLoadingTablePlugin<T>({
    pagination,
    pageSize,
    page: shown.isFromPreviousQuery ? 1 : shown.page,
    onPageChange: request,
    ...(lastPage != null
      ? {totalPages: lastPage}
      : {hasMore: !shown.isFromPreviousQuery && shown.hasNext}),
    isLoading,
    loadingPage: latest ?? 1,
    hasRows: shown.rows.length > 0,
    formatLoadingLabel,
  });

  return {
    data: shown.rows,
    plugin,
    page: shown.page,
    isLoading,
    error,
    retry,
  };
}
