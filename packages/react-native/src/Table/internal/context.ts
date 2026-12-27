// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Table/internal/context.ts
 * @input Table's visual props and, in data mode, its resolved column widths and alignments; the sort, selection and
 *   row-press state the rows and header cells act on
 * @output TableContext (read by every part) and TableSectionContext (header, body or footer; set by the sections)
 * @position Private to the Table group (B14). Core's parts read a TableContext the same way; outside a Table a part
 *   uses core's defaults (balanced, row dividers, wrap, middle). In children mode the header row's cells report their
 *   `width`/`align` (`reportColumn`), and the Table computes the widths from them as it does for data columns.
 */
import React from 'react';
import type {TableCoreProps} from '../Table.contract';
import type {
  TableColumnFilter,
  TableColumnWidth,
  TableSortState,
} from './types';

export type TableDensity = NonNullable<TableCoreProps['density']>;
export type TableDividers = NonNullable<TableCoreProps['dividers']>;
export type TableVerticalAlign = NonNullable<TableCoreProps['verticalAlign']>;
export type TableTextOverflow = NonNullable<TableCoreProps['textOverflow']>;
export type TableAlign = 'start' | 'center' | 'end';

/** What a header cell knows about its column's sorting: whether it sorts, the current direction, and how to cycle it. */
export interface TableColumnSorting {
  readonly isSortable: boolean;
  readonly direction: 'ascending' | 'descending' | null;
  readonly onPress: () => void;
}

export interface TableContextValue {
  readonly density: TableDensity;
  readonly dividers: TableDividers;
  readonly isStriped: boolean;
  readonly hasHover: boolean;
  readonly verticalAlign: TableVerticalAlign;
  readonly textOverflow: TableTextOverflow;
  /** One width in dp per column; null while no column has a width (children mode before the header reports). */
  readonly widths: readonly number[] | null;
  /** Each column's inline alignment. */
  readonly aligns: ReadonlyArray<TableAlign | undefined> | null;
  /** The column names the header row's cells report (their words), by column; body cells prefix their words with them. */
  readonly headers: ReadonlyArray<string | undefined>;
  /** A header-section cell reports its column name (undefined when it unmounts or holds no words). */
  reportHeader?(index: number, words: string | null | undefined): void;
  /** Children mode: a header-section cell reports its `width` and `align` props (undefined when it unmounts). */
  reportColumn?(
    index: number,
    column: {width?: TableColumnWidth; align?: TableAlign} | undefined,
  ): void;
  /** Each column's sorting, by column (data mode with sortable columns; children mode through TableHeaderCell props). */
  readonly sorting: ReadonlyArray<TableColumnSorting | undefined> | null;
  /** Each column's filter affordance, by column (data mode). */
  readonly filters: ReadonlyArray<TableColumnFilter | undefined> | null;
  /** The sort in effect, for the heading's spoken value. */
  readonly sort: TableSortState;
  /** Children mode: a heading with a `sortKey` was pressed; the Table cycles its sort and announces the heading's words. */
  onChildSort?(sortKey: string, words: string): void;
}

export const DEFAULT_TABLE: TableContextValue = {
  density: 'balanced',
  dividers: 'rows',
  isStriped: false,
  hasHover: false,
  verticalAlign: 'middle',
  textOverflow: 'wrap',
  widths: null,
  aligns: null,
  headers: [],
  sorting: null,
  filters: null,
  sort: [],
};

export const TableContext = React.createContext<TableContextValue | null>(null);
TableContext.displayName = 'AstryxTableContext';

export function useTableContext(): TableContextValue {
  return React.useContext(TableContext) ?? DEFAULT_TABLE;
}

export type TableSection = 'header' | 'body' | 'footer';
export const TableSectionContext = React.createContext<TableSection>('body');
TableSectionContext.displayName = 'AstryxTableSectionContext';

export function useTableSection(): TableSection {
  return React.useContext(TableSectionContext);
}

export function hasRowDividers(dividers: TableDividers): boolean {
  return dividers === 'rows' || dividers === 'grid';
}

export function hasColumnDividers(dividers: TableDividers): boolean {
  return dividers === 'columns' || dividers === 'grid';
}
