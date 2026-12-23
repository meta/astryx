// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * useTableSort — local sort state for a Table (core useTableSortable's `sort`/`onSortChange` pair, as a hook with no
 * plugin pipeline).
 * @input the rows, the columns (for `sortable.sortKey` and `compare`), `defaultSort`, or a controlled `sort` +
 *   `onSortChange` (core's TableSortState: an array of {sortKey, direction}; empty for none)
 * @output `{sort, setSort, rows, props}`: the sorted rows and the props a Table takes (`sort`, `onSortChange`,
 *   `isSortedExternally`), spread as `{...tableSort.props}`
 * @position beside a Table whose rows the caller holds; a Table given `data` and `defaultSort` sorts on its own, so this
 *   hook is for rows that feed other views too (a summary line, a count) or for children mode
 */
import React from 'react';
import {sortRows} from './internal/sort';
import type {TableColumn, TableRowData, TableSortState} from './internal/types';

const NO_SORT: TableSortState = [];

export interface UseTableSortOptions {
  /** The starting sort when uncontrolled. */
  readonly defaultSort?: TableSortState;
  /** Controlled: the sort in effect; pair with `onSortChange`. */
  readonly sort?: TableSortState;
  readonly onSortChange?: (sort: TableSortState) => void;
}

export interface UseTableSortResult<T extends TableRowData> {
  readonly sort: TableSortState;
  readonly setSort: (sort: TableSortState) => void;
  /** The rows in the sort's order. */
  readonly rows: ReadonlyArray<T>;
  /** Spread on the Table: it shows the sort and reports presses, and leaves the rows in the order given. */
  readonly props: {
    readonly sort: TableSortState;
    readonly onSortChange: (sort: TableSortState) => void;
    readonly isSortedExternally: true;
  };
}

export function useTableSort<T extends TableRowData>(
  rows: ReadonlyArray<T>,
  columns: ReadonlyArray<TableColumn>,
  options: UseTableSortOptions = {},
): UseTableSortResult<T> {
  const [own, setOwn] = React.useState<TableSortState>(
    options.defaultSort ?? NO_SORT,
  );
  const isControlled = options.sort !== undefined;
  const sort = isControlled ? (options.sort ?? NO_SORT) : own;
  const onSortChange = options.onSortChange;
  const setSort = React.useCallback(
    (next: TableSortState) => {
      if (!isControlled) {
        setOwn(next);
      }
      onSortChange?.(next);
    },
    [isControlled, onSortChange],
  );
  const sorted = React.useMemo(
    () => sortRows(rows, sort, columns),
    [rows, sort, columns],
  );
  return React.useMemo(
    () => ({
      sort,
      setSort,
      rows: sorted,
      props: {sort, onSortChange: setSort, isSortedExternally: true as const},
    }),
    [sort, setSort, sorted],
  );
}
