// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useTableTreeDataSource.tsx
 * @input Root rows and a loader that fetches the children of one row
 * @output Visible rows and a config for the core tree plugin, plus a Table
 *   plugin that shows a loading or error row under a row whose children load
 * @position Lab data adapter over the core useTableTreeState and
 *   useTableTreeData plugins
 */
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type MouseEvent,
} from 'react';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {useCommittedRef} from '@astryxdesign/core/internal/committed-ref';
import {mergeRefs} from '@astryxdesign/core/utils';
import {
  TableCell,
  TableRow,
  useTableTreeState,
  type TableColumn,
  type TablePlugin,
  type UseTableTreeDataConfig,
  type UseTableTreeStateConfig,
} from '@astryxdesign/core/Table';
import {LoadingMessage} from '../internal/LoadingMessage';
import {useStatusAnnouncement} from '../useStatusAnnouncement';
import {createKeyedLoads, type KeyedLoads} from './keyedLoads';

export interface UseTableTreeDataSourceConfig<
  T extends Record<string, unknown>,
> extends Pick<
  UseTableTreeStateConfig<T>,
  'idKey' | 'childrenKey' | 'sortSiblings' | 'indent' | 'treeColumnKey'
> {
  /** The root rows. A row can carry its children already, under `childrenKey`. */
  data: T[];
  /**
   * Whether a row without loaded children shows an expander. Define it
   * outside the component, or memoize it, so the tree is not flattened again
   * on each render.
   */
  isItemExpandable: (item: T) => boolean;
  /**
   * Fetches the children of one row when it expands. The signal aborts when
   * the row collapses, when resetKey changes, or when the component that
   * calls the hook unmounts.
   */
  loadChildren: (item: T, options: {signal: AbortSignal}) => Promise<T[]>;
  /**
   * A change to this value forgets the loaded children and collapses every row.
   * Values are compared with `Object.is`, so pass a string or a stable
   * object, not a new array on each render.
   */
  resetKey?: unknown;
  /** Visible in the loading row, and announced each time a visible row starts to load. */
  loadingLabel: string;
  /** Visible in the error row, and announced each time the load of a visible row fails. */
  errorLabel: string;
  /** The name of the action that loads the children again after a failure. */
  retryLabel: string;
}

export interface UseTableTreeDataSourceResult<
  T extends Record<string, unknown>,
> {
  /** The rows to show. Pass them to Table data. */
  visibleData: T[];
  /** Pass it to useTableTreeData. */
  treeConfig: UseTableTreeDataConfig<T>;
  /** Pass it to Table after the tree plugin. It shows the loading and error rows. */
  plugin: TablePlugin<T>;
}

interface Scope<T> {
  resetKey: unknown;
  loads: KeyedLoads<T[]>;
  /** Ids this scope started loads for, so cleanup can abort them. */
  started: Set<string>;
  expandedIds: ReadonlySet<string>;
}

function createScope<T>(resetKey: unknown): Scope<T> {
  return {
    resetKey,
    loads: createKeyedLoads<T[]>(),
    started: new Set(),
    expandedIds: new Set(),
  };
}

/**
 * The column where a retry looks for the expander first. It is the rule that
 * useTableTreeData applies to its columns, here applied to the final columns.
 * The retry then looks through the whole parent row.
 */
function treeColumnOf<T extends Record<string, unknown>>(
  columns: ReadonlyArray<TableColumn<T>>,
  treeColumnKey: string | undefined,
): string | undefined {
  return treeColumnKey != null &&
    columns.some(column => column.key === treeColumnKey)
    ? treeColumnKey
    : (columns.find(column => !column.key.startsWith('__'))?.key ??
        columns[0]?.key);
}

/** An expand button that is neither a menu trigger nor a row-expansion toggle. */
const TREE_EXPANDER =
  'button[aria-expanded]:not([aria-haspopup]):not([data-expansion-toggle])';

function ChildrenStatusRow({
  findExpander,
  isFailed,
  loadingLabel,
  errorLabel,
  retryLabel,
  onRetry,
}: {
  findExpander: (ownerDocument: Document) => HTMLElement | null;
  isFailed: boolean;
  loadingLabel: string;
  errorLabel: string;
  retryLabel: string;
  onRetry: () => void;
}) {
  // The row mounts only while its parent row shows, so a row under a
  // collapsed parent says nothing.
  useStatusAnnouncement(
    isFailed ? errorLabel : loadingLabel,
    isFailed ? 'assertive' : 'polite',
  );
  const retry = (event: MouseEvent<HTMLElement>) => {
    // This row goes away when the children arrive, so focus moves to an
    // expand button of the parent row.
    findExpander(event.currentTarget.ownerDocument)?.focus();
    onRetry();
  };
  // 999 spans every column, also the columns that later plugins add.
  return (
    <TableRow>
      <TableCell colSpan={999} aria-busy={!isFailed || undefined}>
        {isFailed ? (
          <Banner
            status="error"
            title={errorLabel}
            endContent={<Button label={retryLabel} size="sm" onClick={retry} />}
          />
        ) : (
          <LoadingMessage size="sm" label={loadingLabel} />
        )}
      </TableCell>
    </TableRow>
  );
}

/**
 * Loads the children of a tree row when it expands. While they load, the
 * row is aria-busy and a loading row follows it; a failed load shows an
 * error row with a retry action. Loaded children stay, so a row that expands
 * again shows them without a new request.
 *
 * @example
 * ```
 * const files = useTableTreeDataSource<FileRow>({
 *   data: roots,
 *   idKey: 'id',
 *   isItemExpandable: file => file.isFolder,
 *   loadChildren: (folder, {signal}) => fetchFolder(folder.id, {signal}),
 *   loadingLabel: 'Loading files',
 *   errorLabel: 'Files did not load',
 *   retryLabel: 'Try again',
 * });
 * const tree = useTableTreeData<FileRow>({...files.treeConfig, getRowLabel: file => file.name});
 * <Table data={files.visibleData} columns={columns} idKey="id" plugins={{tree, treeStatus: files.plugin}} />
 * ```
 */
export function useTableTreeDataSource<T extends Record<string, unknown>>(
  config: UseTableTreeDataSourceConfig<T>,
): UseTableTreeDataSourceResult<T> {
  const {
    data,
    idKey,
    childrenKey = 'children',
    isItemExpandable,
    loadChildren,
    resetKey,
    loadingLabel,
    errorLabel,
    retryLabel,
    ...treeOptions
  } = config;
  const treeCellIdPrefix = useId();
  const loadChildrenRef = useCommittedRef(loadChildren);

  const getId = useCallback(
    (item: T): string =>
      typeof idKey === 'function' ? String(idKey(item)) : String(item[idKey]),
    [idKey],
  );
  const childrenOf = useCallback(
    (item: T): T[] | null => {
      const children = item[childrenKey];
      return Array.isArray(children) ? (children as T[]) : null;
    },
    [childrenKey],
  );

  // A new resetKey makes a new scope: no loaded children, no expanded rows.
  const [scope, setScope] = useState(() => createScope<T>(resetKey));
  const current = Object.is(scope.resetKey, resetKey)
    ? scope
    : createScope<T>(resetKey);
  if (current !== scope) {
    setScope(current);
  }
  const {loads, started, expandedIds} = current;
  const version = useSyncExternalStore(
    loads.subscribe,
    loads.getVersion,
    loads.getVersion,
  );

  const treeCellIdOf = useCallback(
    (id: string) => `${treeCellIdPrefix}-${id}`,
    [treeCellIdPrefix],
  );
  // The rows whose load runs or failed, so focus can stay in them.
  const parentRowsRef = useRef(new Map<string, HTMLTableRowElement>());
  // Rows whose empty answer removes the focused expander.
  const focusAfterEmptyRef = useRef(
    new Map<string, {row: HTMLTableRowElement; cellIndex: number}>(),
  );

  const load = useCallback(
    (id: string, item: T) => {
      started.add(id);
      loads.load(id, async signal => {
        const children = await loadChildrenRef.current(item, {signal});
        if (signal.aborted) {
          return children;
        }
        // An empty answer removes the expander. If focus is in the row, it
        // stays in the cell that holds it.
        const row = parentRowsRef.current.get(id);
        const cell = row?.ownerDocument.activeElement?.closest('td');
        if (
          children.length === 0 &&
          row != null &&
          cell?.parentElement === row
        ) {
          focusAfterEmptyRef.current.set(id, {row, cellIndex: cell.cellIndex});
        }
        return children;
      });
    },
    [loads, started, loadChildrenRef],
  );

  // Syncs with the DOM focus: when an empty answer removed the expander that
  // held focus, the cell that held the expander takes focus.
  useLayoutEffect(() => {
    focusAfterEmptyRef.current.forEach(({row, cellIndex}, id) => {
      if (loads.get(id)?.status !== 'loaded') {
        return;
      }
      focusAfterEmptyRef.current.delete(id);
      const cell = row.isConnected ? row.cells.item(cellIndex) : null;
      if (cell == null || row.contains(row.ownerDocument.activeElement)) {
        return;
      }
      if (!cell.hasAttribute('tabindex')) {
        cell.tabIndex = -1;
      }
      cell.focus();
    });
  }, [loads, version]);

  const {rows, byId} = useMemo(() => {
    const index = new Map<string, T>();
    // `path` holds the ids on the current ancestor chain. An edge back to an
    // ancestor is not followed, as the core tree skips it too.
    const path = new Set<string>();
    const attach = (items: T[]): T[] =>
      items.map(item => {
        const id = getId(item);
        if (path.has(id)) {
          return item;
        }
        const state = loads.get(id);
        const children =
          state?.status === 'loaded' ? state.value : childrenOf(item);
        let row = item;
        if (children != null) {
          path.add(id);
          row = {...item, [childrenKey]: attach(children)};
          path.delete(id);
        }
        index.set(id, row);
        return row;
      });
    return {rows: attach(data), byId: index};
    // `version` changes whenever a load settles, so the rows get new children.
  }, [data, loads, version, getId, childrenOf, childrenKey]);

  const isExpandable = useCallback(
    (item: T) => {
      const children = childrenOf(item);
      return children == null ? isItemExpandable(item) : children.length > 0;
    },
    [childrenOf, isItemExpandable],
  );

  const expansionRef = useCommittedRef({expandedIds, byId});
  // Syncs with the data source: an unmount, a hidden Activity or a new scope
  // aborts the loads that this scope started. When the table shows again,
  // expanded rows whose load was aborted load again.
  useEffect(() => {
    const {expandedIds: ids, byId: index} = expansionRef.current;
    ids.forEach(id => {
      const item = index.get(id);
      if (item != null && childrenOf(item) == null && loads.get(id) == null) {
        load(id, item);
      }
    });
    return () => {
      started.forEach(id => loads.release(id));
    };
  }, [loads, started, load, childrenOf, expansionRef]);

  const onExpandedIdsChange = (next: ReadonlySet<string>) => {
    next.forEach(id => {
      const item = byId.get(id);
      if (!expandedIds.has(id) && item != null && childrenOf(item) == null) {
        load(id, item);
      }
    });
    expandedIds.forEach(id => {
      if (!next.has(id)) {
        loads.release(id);
      }
    });
    setScope({...current, expandedIds: next});
  };

  const {visibleData, treeConfig} = useTableTreeState<T>({
    ...treeOptions,
    data: rows,
    idKey,
    childrenKey,
    expandedIds,
    onExpandedIdsChange,
    isItemExpandable: isExpandable,
  });

  const {treeColumnKey} = treeOptions;
  const plugin = useMemo((): TablePlugin<T> => {
    const statusOf = (id: string) =>
      expandedIds.has(id) ? loads.get(id)?.status : undefined;
    const findExpander = (id: string, ownerDocument: Document) =>
      ownerDocument
        .getElementById(treeCellIdOf(id))
        ?.querySelector<HTMLElement>(TREE_EXPANDER) ??
      parentRowsRef.current
        .get(id)
        ?.querySelector<HTMLElement>(TREE_EXPANDER) ??
      null;
    return {
      rowModel: 'tree',
      transformBodyCell: (props, column, item, _columnIndex, columns) => {
        const id = getId(item);
        return statusOf(id) === 'failed' &&
          column.key === treeColumnOf(columns, treeColumnKey)
          ? {...props, htmlProps: {...props.htmlProps, id: treeCellIdOf(id)}}
          : props;
      },
      transformBodyRow: (props, item) => {
        const id = getId(item);
        const state = expandedIds.has(id) ? loads.get(id) : undefined;
        if (state == null || state.status === 'loaded') {
          return props;
        }
        const isLoading = state.status === 'loading';
        const trackRow = (row: HTMLTableRowElement | null) => {
          if (row == null) {
            return;
          }
          parentRowsRef.current.set(id, row);
          return () => {
            if (parentRowsRef.current.get(id) === row) {
              parentRowsRef.current.delete(id);
            }
          };
        };
        return {
          ...props,
          ref: mergeRefs(props.ref, trackRow),
          htmlProps: isLoading
            ? {...props.htmlProps, 'aria-busy': true}
            : props.htmlProps,
          afterRow: (
            <>
              {props.afterRow}
              <ChildrenStatusRow
                findExpander={ownerDocument => findExpander(id, ownerDocument)}
                isFailed={!isLoading}
                loadingLabel={loadingLabel}
                errorLabel={errorLabel}
                retryLabel={retryLabel}
                onRetry={() => load(id, item)}
              />
            </>
          ),
        };
      },
    };
    // `version` changes whenever a load starts or settles.
  }, [
    loads,
    version,
    expandedIds,
    getId,
    load,
    treeColumnKey,
    treeCellIdOf,
    loadingLabel,
    errorLabel,
    retryLabel,
  ]);

  return {visibleData, treeConfig, plugin};
}
