// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useTableRelayPagination.tsx
 * @input A Relay-style connection (edges, pageInfo) and a loadNext callback
 * @output The current page's nodes, the load state, and a Table plugin that
 *   draws the pagination controls and the loading state
 * @position Lab data adapter over the core Pagination component
 */
import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {useCommittedRef} from '@astryxdesign/core/internal/committed-ref';
import {
  paginateData,
  type TablePlugin,
  type UseTablePaginationConfig,
} from '@astryxdesign/core/Table';
import {useLoadingTablePlugin} from '../TableServerPagination/useLoadingTablePlugin';

/** The parts of a Relay-style connection that the hook reads. */
export interface TableRelayConnection<N> {
  /** Loaded edges in order. Missing edges and missing nodes are skipped. */
  edges?: ReadonlyArray<{node?: N | null} | null | undefined> | null;
  pageInfo: {hasNextPage: boolean};
}

export interface UseTableRelayPaginationConfig<
  T extends Record<string, unknown>,
> {
  /** The connection as your client stores it. Its edges grow as loadNext adds them. */
  connection: TableRelayConnection<T> | null | undefined;
  /**
   * Asks your client to append `count` edges to the connection. Settle the
   * promise when the request ends; the hook shows the page when the new
   * edges reach `connection`.
   */
  loadNext: (count: number) => PromiseLike<unknown>;
  /**
   * Your client's own flag for a loadNext call in flight, such as Relay's
   * `isLoadingNext`. With it, the hook forgets a call only when the client
   * reports that the call ended, for example after a refetch dropped it, and
   * then asks again. Without it, the hook forgets a call when `resetKey`
   * changes or the connection gets shorter than the call's start count.
   */
  isLoadingNext?: boolean;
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

export interface UseTableRelayPaginationResult<
  T extends Record<string, unknown>,
> {
  /** The nodes of the shown page. They stay in place while more edges load. */
  data: T[];
  plugin: TablePlugin<T>;
  /** The shown page, from 1. */
  page: number;
  /** True while the requested page waits for a loadNext call. */
  isLoading: boolean;
  /** Why the latest loadNext call failed, or null. */
  error: Error | null;
  /** Retries a failed call or a settled call that did not publish new edges. */
  retry: () => void;
}

interface Query {
  resetKey: unknown;
  pageSize: number;
}

/** The paging state of one query. A reset makes a new scope. */
interface Scope extends Query {
  /** Marks this scope, so a call from an earlier scope changes nothing. */
  token: object;
  /** The page on screen while `target` waits for its edges. */
  shown: number;
  target: number;
  error: Error | null;
  /**
   * The edge count when the latest call started. A call can settle before
   * its edges reach the connection, so the next call waits for a new count.
   */
  startedAt: number | null;
}

interface LoadRequest {
  token: object;
  resetKey: unknown;
  edgeCount: number;
  isLoadingNext: boolean | undefined;
  loadNext: (count: number) => PromiseLike<unknown>;
}

function isQuery(state: Query, query: Query): boolean {
  return (
    Object.is(state.resetKey, query.resetKey) &&
    state.pageSize === query.pageSize
  );
}

function createScope(query: Query): Scope {
  return {
    ...query,
    token: {},
    shown: 1,
    target: 1,
    error: null,
    startedAt: null,
  };
}

function toError(reason: unknown): Error {
  return reason instanceof Error
    ? reason
    : new Error('The request failed.', {cause: reason});
}

/**
 * Pages through the edges of a Relay-style connection and draws the
 * pagination controls and the loading state. While no page loads, loaded
 * pages show at once. A later page, or a page that the loaded edges do not
 * fill, calls loadNext for its missing edges and shows when they arrive.
 * During a load, the controls stay disabled until it settles. With
 * isLoadingNext, one loadNext call runs at a time.
 *
 * @example
 * ```
 * const {data, loadNext, isLoadingNext} = usePaginationFragment(fragment, ref);
 * const people = useTableRelayPagination<Person>({
 *   connection: data.people,
 *   loadNext: count =>
 *     new Promise((resolve, reject) =>
 *       loadNext(count, {onComplete: error => (error ? reject(error) : resolve(null))}),
 *     ),
 *   isLoadingNext,
 *   formatLoadingLabel: page => `Loading page ${page}`,
 * });
 * <Table data={people.data} columns={columns} idKey="id" plugins={{pagination: people.plugin}} />
 * ```
 */
export function useTableRelayPagination<T extends Record<string, unknown>>(
  config: UseTableRelayPaginationConfig<T>,
): UseTableRelayPaginationResult<T> {
  const {
    connection,
    loadNext,
    isLoadingNext,
    resetKey,
    pageSize: pageSizeConfig = 10,
    pagination,
    formatLoadingLabel,
  } = config;
  const pageSize = Number.isFinite(pageSizeConfig)
    ? Math.max(1, Math.floor(pageSizeConfig))
    : 10;

  const query: Query = {resetKey, pageSize};

  const nodes = useMemo(
    () =>
      (connection?.edges ?? []).flatMap(edge =>
        edge?.node != null ? [edge.node] : [],
      ),
    [connection],
  );
  // A call's start count and the dropped-call check use edges, not nodes:
  // a call can bring edges whose node is null, and the page then asks again.
  const edgeCount = connection?.edges?.length ?? 0;
  const hasNextPage = connection?.pageInfo.hasNextPage ?? false;
  const lastLoadedPage = Math.max(1, Math.ceil(nodes.length / pageSize));
  const countMissing = (target: number) =>
    hasNextPage ? Math.max(0, target * pageSize - nodes.length) : 0;

  // A new resetKey or page size starts a new scope in this render: page 1,
  // and no busy state or error from the earlier query. A start count that the
  // edges have moved off no longer holds the next call back.
  const [scope, setScope] = useState<Scope>(() => createScope(query));
  let current = isQuery(scope, query) ? scope : createScope(query);
  if (current.startedAt != null && current.startedAt !== edgeCount) {
    current = {...current, startedAt: null};
  }
  if (current !== scope) {
    setScope(current);
  }
  const {token, target, error, startedAt} = current;
  const missing = countMissing(target);
  const page =
    missing === 0
      ? Math.min(target, hasNextPage ? Infinity : lastLoadedPage)
      : Math.min(current.shown, lastLoadedPage);

  const [isCalling, setIsCalling] = useState(false);
  const callRef = useRef<{
    resetKey: unknown;
    count: number;
    token: object;
    /** True once the client flag reported this call as running. */
    hasRun: boolean;
  } | null>(null);
  const loadRequest = useMemo<LoadRequest>(
    () => ({token, resetKey, edgeCount, isLoadingNext, loadNext}),
    [token, resetKey, edgeCount, isLoadingNext, loadNext],
  );
  const interactionRef = useCommittedRef({
    loadRequest,
    page,
    target,
    countMissing,
  });

  const startLoad = useCallback((request: LoadRequest, needed: number) => {
    if (
      needed === 0 ||
      callRef.current != null ||
      request.isLoadingNext === true
    ) {
      return;
    }
    const {resetKey, edgeCount: count, token} = request;
    const info = {resetKey, count, token, hasRun: false};
    // Claim the call before invoking the client, which can update the connection.
    callRef.current = info;
    setIsCalling(true);
    setScope(state =>
      state.token === token ? {...state, startedAt: count} : state,
    );
    let call: PromiseLike<unknown>;
    try {
      call = request.loadNext(needed);
    } catch (reason) {
      call = Promise.reject(reason);
    }
    const settle = (failure: Error | null) => {
      // A call that the hook already forgot changes nothing.
      if (callRef.current !== info) {
        return;
      }
      callRef.current = null;
      setIsCalling(false);
      if (failure != null) {
        setScope(state =>
          state.token === token ? {...state, error: failure} : state,
        );
      }
    };
    Promise.resolve(call).then(
      () => settle(null),
      reason => settle(toError(reason)),
    );
  }, []);

  // Effect: synchronizes the Relay client's connection and loading flag with
  // the page. Not a callback, ref callback or CSS because initial data,
  // refetches and released calls can leave missing edges without an event or
  // a DOM change. A page change or retry starts its own eligible call.
  useEffect(() => {
    const {resetKey, edgeCount, isLoadingNext} = loadRequest;
    const inFlight = callRef.current;
    if (inFlight != null) {
      if (isLoadingNext === true) {
        inFlight.hasRun = true;
      }
      const isDropped =
        isLoadingNext == null
          ? !Object.is(inFlight.resetKey, resetKey) ||
            edgeCount < inFlight.count
          : isLoadingNext === false && inFlight.hasRun;
      if (isDropped) {
        callRef.current = null;
        setIsCalling(false);
        // The call ended without its edges, so the page asks again.
        setScope(state =>
          state.token === inFlight.token ? {...state, startedAt: null} : state,
        );
        return;
      }
    }
    if (error == null && startedAt !== edgeCount) {
      startLoad(loadRequest, missing);
    }
    // isCalling runs the Effect again when a call settles.
  }, [missing, error, startedAt, isCalling, loadRequest, startLoad]);

  const onPageChange = (next: number) => {
    const {loadRequest, countMissing, page} = interactionRef.current;
    const needed = countMissing(next);
    const shown = needed === 0 ? next : page;
    // A call in flight keeps its start count, so it is not asked for again.
    const isCallInFlight = callRef.current != null;
    setScope(state =>
      state.token === loadRequest.token
        ? {
            ...state,
            shown,
            target: next,
            error: null,
            startedAt: isCallInFlight ? state.startedAt : null,
          }
        : state,
    );
    startLoad(loadRequest, needed);
  };
  const retry = () => {
    if (callRef.current != null) {
      return;
    }
    const {loadRequest, countMissing, target} = interactionRef.current;
    setScope(state =>
      state.token === loadRequest.token
        ? {...state, error: null, startedAt: null}
        : state,
    );
    startLoad(loadRequest, countMissing(target));
  };

  // The requested page waits while a call runs or is about to start.
  const isLoading =
    missing > 0 && error == null && (isCalling || startedAt !== edgeCount);
  const data = paginateData(nodes, page, pageSize);
  const plugin = useLoadingTablePlugin<T>({
    pagination,
    pageSize,
    page,
    onPageChange,
    // A complete connection knows its row count, so the count variant can
    // show the range.
    ...(hasNextPage
      ? {hasMore: true}
      : {totalPages: lastLoadedPage, totalItems: nodes.length}),
    isLoading,
    loadingPage: target,
    hasRows: data.length > 0,
    formatLoadingLabel,
  });

  return {
    data,
    plugin,
    page,
    isLoading,
    error,
    retry,
  };
}
