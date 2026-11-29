// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file columnWidthWrites.ts
 * @input A Column header cell that a resize drag sizes
 * @output The elements that hold the column's width, and the writes a drag
 *   makes to them and undoes on cancel
 * @position Used by useTableColumnResize. A Table with group header rows
 *   sizes its columns from a `<colgroup>`, so a drag writes the column's
 *   `col` as well as its header cell.
 */

/** The elements that hold one column's width during a drag. */
export interface ColumnWidthElements {
  th: HTMLTableCellElement;
  /** The column's `col` when the table renders a colgroup. */
  col: HTMLTableColElement | null;
  /** The `col` width before the drag, which a cancel restores. */
  colWidth: string;
}

/** The width elements of the column a header cell heads. */
export function columnWidthElementsOf(
  th: HTMLTableCellElement,
): ColumnWidthElements {
  const col = th.closest('table')?.querySelector(':scope > colgroup')?.children[
    th.cellIndex
  ];
  return col instanceof HTMLTableColElement
    ? {th, col, colWidth: col.style.width}
    : {th, col: null, colWidth: ''};
}

/** Sets the column's width while a drag moves. */
export function applyDragWidth(
  elements: ColumnWidthElements,
  px: string,
): void {
  elements.th.style.width = px;
  elements.th.style.minWidth = px;
  elements.th.style.maxWidth = px;
  if (elements.col != null) {
    elements.col.style.width = px;
  }
}

/** Puts the column's width back as it was before the drag. */
export function restoreWidth(elements: ColumnWidthElements): void {
  elements.th.style.width = '';
  elements.th.style.minWidth = '';
  elements.th.style.maxWidth = '';
  if (elements.col != null) {
    elements.col.style.width = elements.colWidth;
  }
}
