// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * TableCell — one data cell (core TableCell).
 * @input children (words or content); align (children mode: this cell's inline alignment, else the column's); id/isHidden
 * @output a cell View (its words join its row's one element, or name the cell "Column: words" when the row holds a control) with the Table's density padding, column divider and alignment; in a data-mode Table its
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
import type {TableCellCoreProps} from './TableCell.contract';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type TableCellProps = TableCellCoreProps & RNBaseProps;

export function TableCell({
  children,
  align,
  ...base
}: TableCellProps): React.JSX.Element {
  useInspectable('TableCell', base);
  return (
    <CellFrame
      isHeader={false}
      baseProps={baseTargetProps(base)}
      {...(align !== undefined ? {align: align as TableAlign} : null)}>
      {children}
    </CellFrame>
  );
}
TableCell.astryxPart = 'TableCell';
