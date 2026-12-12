// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file privateAttributes/tableRowError.stylex.ts
 * @input A failed Table row's error cell
 * @output tableRowErrorProps, which marks the error cell, and
 *   isTableRowErrorCell, which reads the mark on one cell
 * @position Owner module of the private table-row-error attribute: the only
 *   file that writes its name. The row error boundary marks the one cell that
 *   spans a failed row; the column window reads it to accept that cell as it
 *   accepts a row gap. No package entry exports it.
 */

const TABLE_ROW_ERROR = 'data-astryx-table-row-error';

/** Spread on the one error cell that spans a failed row. */
export const tableRowErrorProps: Readonly<Record<`data-${string}`, string>> = {
  [TABLE_ROW_ERROR]: '',
};

/** Whether `cell` is a failed row's error cell. */
export function isTableRowErrorCell(cell: Element): boolean {
  return cell.hasAttribute(TABLE_ROW_ERROR);
}
