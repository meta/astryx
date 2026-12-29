// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file reorderColumnKey.stylex.ts
 * @input The key of a body cell's column
 * @output The props that mark a cell and the reader for a drag preview
 * @position Private to Lab. A spanning cell belongs to no single column.
 */
const attribute = 'data-astryx-reorder-column-key';

export function reorderColumnKeyProps(key: string) {
  return {[attribute]: key};
}

export function cellOfColumn(
  row: HTMLTableRowElement,
  key: string,
): HTMLTableCellElement | null {
  for (const cell of row.cells) {
    if (cell.colSpan === 1 && cell.getAttribute(attribute) === key) {
      return cell;
    }
  }
  return null;
}
