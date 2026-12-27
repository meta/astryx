// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Table/internal/sort.ts
 * @input The current sort, a column key, rows and a column
 * @output `nextSort` (the heading's cycle), `compareRows` (the default order of two rows by one column) and
 *   `sortRows` (the rows in a sort's order; the given order when there is none)
 * @position Private to the Table group. The cycle is AstryxKit's InvoiceHeaderRow and the web's useTableSortable:
 *   a heading press sorts ascending, a second descending, a third clears the sort; another column starts ascending.
 *   The default comparison is numbers by value, booleans false first, else the cell words by locale (`localeCompare`
 *   with numeric collation, so "Person 2" sorts before "Person 10"); empty cells sort last in either direction.
 */
import type {TableColumn, TableRowData, TableSortState} from './types';
import {cellWords} from './columns';

/** The sort key a column sorts by: its `sortable.sortKey`, else its own key; `undefined` when it does not sort. */
export function sortKeyOf(column: TableColumn): string | undefined {
  if (!column.sortable) {
    return undefined;
  }
  return typeof column.sortable === 'object' &&
    column.sortable.sortKey !== undefined
    ? column.sortable.sortKey
    : column.key;
}

/** A heading press on `sortKey`: ascending, then descending, then no sort; another key starts ascending (core's cycle). */
export function nextSort(
  current: TableSortState | undefined,
  sortKey: string,
): TableSortState {
  const primary = current?.[0];
  if (!primary || primary.sortKey !== sortKey) {
    return [{sortKey, direction: 'ascending'}];
  }
  return primary.direction === 'ascending'
    ? [{sortKey, direction: 'descending'}]
    : [];
}

function isEmpty(value: unknown): boolean {
  return value === null || value === undefined || value === '';
}

/** The default order of two rows by `key`: numbers (and numeric strings) by value, else words by locale. */
export function compareRows(
  a: TableRowData,
  b: TableRowData,
  key: string,
): number {
  const x = a[key];
  const y = b[key];
  if (isEmpty(x) && isEmpty(y)) {
    return 0;
  }
  if (typeof x === 'number' && typeof y === 'number') {
    return x - y;
  }
  if (typeof x === 'boolean' && typeof y === 'boolean') {
    return x === y ? 0 : x ? 1 : -1;
  }
  if (typeof x === 'bigint' && typeof y === 'bigint') {
    return x < y ? -1 : x > y ? 1 : 0;
  }
  return cellWords(x).localeCompare(cellWords(y), undefined, {
    numeric: true,
    sensitivity: 'base',
  });
}

/**
 * The rows in `sort`'s order (a stable sort by its first entry); the rows as given without one. Empty cells sort last
 * either way. The column whose sort key matches gives the comparison (`compare`), else the default by the sort key.
 */
export function sortRows<T extends TableRowData>(
  rows: ReadonlyArray<T>,
  sort: TableSortState | undefined,
  columns: ReadonlyArray<TableColumn>,
): ReadonlyArray<T> {
  const primary = sort?.[0];
  if (!primary) {
    return rows;
  }
  const column =
    columns.find(entry => sortKeyOf(entry) === primary.sortKey) ??
    columns.find(entry => entry.key === primary.sortKey);
  // The row field compared: the sort key when rows carry it (a derived value), else the column's own key.
  const valueKey = rows.some(row => primary.sortKey in row)
    ? primary.sortKey
    : (column?.key ?? primary.sortKey);
  const compare =
    column?.compare ??
    ((a: TableRowData, b: TableRowData) => compareRows(a, b, valueKey));
  const sign = primary.direction === 'ascending' ? 1 : -1;
  return rows
    .map((row, index) => ({row, index}))
    .sort((a, b) => {
      const emptyA = isEmpty(a.row[valueKey]);
      const emptyB = isEmpty(b.row[valueKey]);
      if (emptyA !== emptyB) {
        return emptyA ? 1 : -1;
      }
      const order = compare(a.row, b.row) * sign;
      return order !== 0 ? order : a.index - b.index;
    })
    .map(entry => entry.row);
}
