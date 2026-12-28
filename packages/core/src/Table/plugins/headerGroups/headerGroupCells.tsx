// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file headerGroupCells.tsx
 * @input The resolved columns, their `headerGroups`, and where runs must break
 * @output The cells of each group header row, and the empty filler cell
 * @position Behind useTableHeaderGroups, which renders the group header rows
 *   above the column header row
 */
import {use, type ReactNode, type TdHTMLAttributes} from 'react';
import * as stylex from '@stylexjs/stylex';
import {mergeProps} from '../../../utils/mergeProps';
import {TableStickyHeaderContext} from '../../TableStickyHeaderContext';
import {
  buildDividerStyles,
  tableColumnDividerStyles,
  useTableContext,
} from '../../useTableCellStyles';
import type {
  HeaderCellRenderProps,
  TableColumn,
  TableColumnHeaderGroup,
} from '../../types';

/** One cell of a group header row: a group, or a filler without a group. */
export interface HeaderGroupCell {
  readonly kind: 'group' | 'filler';
  readonly header: ReactNode;
  /** The index of the first column the cell spans. */
  readonly start: number;
  /** The index after the last column the cell spans. */
  readonly end: number;
}

type Columns = ReadonlyArray<TableColumn<never>>;

/** One group header row: its level, 0 for the outermost, and its cells. */
export interface HeaderGroupRow {
  readonly level: number;
  readonly cells: ReadonlyArray<HeaderGroupCell>;
}

/** The number of group header rows: the longest `headerGroups` list. */
export function countHeaderGroupLevels(columns: Columns): number {
  return columns.reduce(
    (levels, column) => Math.max(levels, column.headerGroups?.length ?? 0),
    0,
  );
}

// The lists align at the column header row, so a shorter list starts lower.
function groupAt(
  column: TableColumn<never>,
  levels: number,
  level: number,
): TableColumnHeaderGroup | undefined {
  const groups = column.headerGroups ?? [];
  const index = level - (levels - groups.length);
  return index >= 0 ? groups[index] : undefined;
}

// Two columns share a cell at a level when every level down to it agrees.
// Two columns without a group at a level agree on every level above it too.
function sharesCell(
  a: TableColumn<never>,
  b: TableColumn<never>,
  levels: number,
  level: number,
): boolean {
  for (let above = 0; above <= level; above++) {
    if (groupAt(a, levels, above)?.key !== groupAt(b, levels, above)?.key) {
      return false;
    }
  }
  return true;
}

/**
 * Plans the group header rows, outermost first. A cell never spans a column
 * index in `breaks`: each one starts a new cell, such as a pinned edge.
 */
export function planHeaderGroupRows(
  columns: Columns,
  breaks: ReadonlySet<number>,
): HeaderGroupRow[] {
  const levels = countHeaderGroupLevels(columns);
  const rows: HeaderGroupRow[] = [];
  for (let level = 0; level < levels; level++) {
    const cells: HeaderGroupCell[] = [];
    let start = 0;
    for (let index = 1; index <= columns.length; index++) {
      if (
        index < columns.length &&
        !breaks.has(index) &&
        sharesCell(columns[index - 1], columns[index], levels, level)
      ) {
        continue;
      }
      const group = groupAt(columns[start], levels, level);
      cells.push({
        kind: group == null ? 'filler' : 'group',
        header: group?.header,
        start,
        end: index,
      });
      start = index;
    }
    rows.push({level, cells});
  }
  return rows;
}

const fillerStyles = stylex.create({
  cell: {
    padding: 0,
    borderBottomWidth: 0,
    // A pinned filler draws no divider either (plugins/stickyColumns).
    '--_table-row-divider-width': '0px',
  },
});

/**
 * The empty cell above columns without a group at its level. It draws no
 * bottom divider, so the space reads as part of the column header below it.
 */
export function TableHeaderFillerCell({
  htmlProps,
  xstyle,
}: Pick<HeaderCellRenderProps, 'htmlProps' | 'xstyle'>): ReactNode {
  const context = useTableContext();
  const stickyHeader = use(TableStickyHeaderContext);
  const {style, className, ...rest} =
    htmlProps as TdHTMLAttributes<HTMLTableCellElement>;
  return (
    <td
      {...rest}
      {...mergeProps(
        // The filler takes the column dividers only: it has no row line.
        stylex.props(
          fillerStyles.cell,
          ...(context == null
            ? []
            : buildDividerStyles(context, null, tableColumnDividerStyles.cell)),
          ...xstyle,
          // After a plugin's styles, so a pinned filler takes the surface too.
          stickyHeader?.cellSurface,
        ),
        className,
        style,
      )}
    />
  );
}
