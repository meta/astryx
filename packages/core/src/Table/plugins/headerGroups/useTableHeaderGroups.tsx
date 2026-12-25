// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useTableHeaderGroups.tsx
 * @input Columns that list `headerGroups`
 * @output A Table plugin that turns on the group header rows above the column
 *   header row
 * @position Table plugin. Only its import reaches the group header row code,
 *   so a Table that never imports it carries none of it.
 *
 * SYNC: When modified, update:
 * - /packages/core/src/Table/useTableHeaderGroups.doc.mjs
 */
import {useMemo} from 'react';
import * as stylex from '@stylexjs/stylex';
import {sharedWeakMap} from '../../../utils/sharedRealm';
import {
  pinHeaderSpan,
  resolvePinnedColumnRuns,
} from '../../tablePinnedColumnRuns';
import {
  registerTableHeaderGroups,
  type TableHeaderGroupRenderer,
} from '../../tableHeaderGroupRows';
import type {TableColumn, TablePlugin} from '../../types';
import {
  countHeaderGroupLevels,
  planHeaderGroupRows,
  TableHeaderFillerCell,
  type HeaderGroupCell,
  type HeaderGroupRow,
} from './headerGroupCells';

type Columns = ReadonlyArray<TableColumn<never>>;

// One plan per column list and pinned runs, so a render with the same
// columns plans nothing again.
const plans = sharedWeakMap<
  Columns,
  {readonly pinned: string; readonly rows: HeaderGroupRow[]}
>('table/header-group-plans', 1);

// A group cell never spans a pinned edge, so its pinned part can stick.
function planRows(columns: Columns, plugins: ReadonlyArray<object>) {
  const {startCount, endCount} = resolvePinnedColumnRuns(plugins, columns);
  const pinned = `${startCount}:${endCount}`;
  const cached = plans.get(columns);
  if (cached?.pinned === pinned) {
    return cached.rows;
  }
  const rows = planHeaderGroupRows(
    columns,
    new Set([startCount, columns.length - endCount]),
  );
  plans.set(columns, {pinned, rows});
  return rows;
}

const styles = stylex.create({
  column: (width: string | number) => ({width}),
});

const renderer: TableHeaderGroupRenderer = {
  levels: countHeaderGroupLevels,
  renderRows: ({
    columns,
    plugins,
    columnLayout,
    isWindowed,
    isGrid,
    Row,
    HeaderCell,
  }) => {
    const renderCell = (cell: HeaderGroupCell, start: number, end: number) => {
      const cellProps = pinHeaderSpan(
        plugins,
        {
          htmlProps: {
            colSpan: end - start,
            ...(isGrid && cell.kind === 'filler'
              ? {'aria-hidden': true}
              : isGrid || columnLayout != null
                ? {'aria-colindex': start + 1}
                : null),
          },
          xstyle: [],
        },
        start,
        end - 1,
        columns,
      );
      return cell.kind === 'filler' ? (
        <TableHeaderFillerCell
          key={start}
          htmlProps={cellProps.htmlProps}
          xstyle={cellProps.xstyle}
        />
      ) : (
        <HeaderCell
          key={start}
          {...cellProps.htmlProps}
          scope="col"
          xstyle={cellProps.xstyle}>
          {cell.header}
        </HeaderCell>
      );
    };
    return planRows(columns, plugins).map(({level, cells}) => (
      <Row
        key={`\u0000group:${level}`}
        aria-rowindex={isWindowed ? level + 1 : undefined}
        isHeaderRow>
        {/* A windowed group header row has the column header row's spacers,
            and a spacer splits a group cell into one part on each side. */}
        {columnLayout == null
          ? cells.map(cell => renderCell(cell, cell.start, cell.end))
          : columnLayout.mapSpans(cells, renderCell)}
      </Row>
    ));
  },
  renderColumns: (columns, widths, columnLayout) => {
    // A resize drag writes a col's width inline. A commit that changes the
    // column's width gives the col a new key, so it replaces the col and its
    // inline width. A column the commit leaves at its width, such as the last
    // one, keeps the drag width, as its header cell does.
    const renderColumn = (columnIndex: number) => {
      const width = widths[columnIndex];
      return (
        <col
          key={`${columns[columnIndex]?.key}:${width}`}
          {...stylex.props(width != null && styles.column(width))}
        />
      );
    };
    return columnLayout == null
      ? columns.map((_, columnIndex) => renderColumn(columnIndex))
      : columnLayout.mapColumnElements(renderColumn);
  },
};

/**
 * Turns on the group header rows: Table renders one row for each level of
 * the columns' `headerGroups` above the column header row.
 *
 * Adjacent columns that list the same group keys share one group header
 * cell, which heads every column it spans. Groups follow hidden, moved,
 * pinned and windowed columns, and sorting, selection and resize stay in the
 * column header row. Without this plugin, Table ignores `headerGroups`.
 *
 * @example
 * ```
 * const q1 = {key: 'q1', header: 'Q1'};
 * const columns = [
 *   {key: 'region', header: 'Region'},
 *   {key: 'jan', header: 'Jan', headerGroups: [q1]},
 *   {key: 'feb', header: 'Feb', headerGroups: [q1]},
 * ];
 * const groups = useTableHeaderGroups();
 * <Table data={rows} columns={columns} idKey="id" plugins={{groups}} />
 * ```
 */
export function useTableHeaderGroups<
  T extends Record<string, unknown>,
>(): TablePlugin<T> {
  return useMemo(() => {
    const plugin: TablePlugin<T> = {};
    registerTableHeaderGroups(plugin, renderer);
    return plugin;
  }, []);
}
