// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * TableHeaderCell — one column heading (core TableHeaderCell).
 * @input children (words or content); width, align (children mode: the column's width and alignment, read from the
 *   header row), sortKey (the column the heading sorts, with the Table's sort/onSortChange), filter; id/isHidden
 * @output a cell View (in a header row a heading element named by its words, `role="heading"`; semibold secondary words, always one line) with the Table's density padding, column divider and alignment; in a data-mode Table its
 *   width is the column's, in children mode the row's cells share its width equally
 * @position inside TableRow (reads its column position and TableContext); alone it uses core's defaults
 * RN/system control: none fits (React Native has no table cells); a View with React Native Text for words.
 * Composition: shared frame in internal/CellFrame.tsx; non-word content reads the cell's words through SurroundingText.
 */
import React from 'react';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import {CellFrame} from './internal/CellFrame';
import type {TableAlign} from './internal/context';
import type {TableColumnFilter, TableColumnWidth} from './internal/types';
import type {TableHeaderCellCoreProps} from './TableHeaderCell.contract';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type TableHeaderCellProps = TableHeaderCellCoreProps & RNBaseProps;

export function TableHeaderCell({
  children,
  width,
  align,
  sortKey,
  filter,
  ...base
}: TableHeaderCellProps): React.JSX.Element {
  useInspectable('TableHeaderCell', base);
  return (
    <CellFrame
      isHeader={true}
      baseProps={baseTargetProps(base)}
      {...(width !== undefined ? {width: width as TableColumnWidth} : null)}
      {...(align !== undefined ? {align: align as TableAlign} : null)}
      {...(sortKey !== undefined ? {sortKey} : null)}
      {...(filter !== undefined
        ? {filter: filter as TableColumnFilter}
        : null)}>
      {children}
    </CellFrame>
  );
}
TableHeaderCell.astryxPart = 'TableHeaderCell';
