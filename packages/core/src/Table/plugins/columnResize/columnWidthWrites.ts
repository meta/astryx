// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file columnWidthWrites.ts
 * @input A Column header cell that a resize sizes
 * @output The writes a resize makes to the header cell's sizes and to the
 *   column's `col`, and what a cancelled drag gives back
 * @position Used by useTableColumnResize. A Table with group header rows
 *   sizes its columns from a `<colgroup>`, so a resize writes the column's
 *   `col` as well as its header cell.
 */

export type InlineSizes = readonly [
  width: string,
  minWidth: string,
  maxWidth: string,
];

export function readInlineSizes(th: HTMLTableCellElement): InlineSizes {
  return [th.style.width, th.style.minWidth, th.style.maxWidth];
}

export function setInlineSizes(th: HTMLTableCellElement, sizes: InlineSizes) {
  th.style.width = sizes[0];
  th.style.minWidth = sizes[1];
  th.style.maxWidth = sizes[2];
}

/** The `col` of the column a header cell heads, in a table with a colgroup. */
function columnOf(th: HTMLTableCellElement): HTMLTableColElement | null {
  const col = th.closest('table')?.querySelector(':scope > colgroup')?.children[
    th.cellIndex
  ];
  return col instanceof HTMLTableColElement ? col : null;
}

/** Sets a column's width at once, as a keyboard resize does. */
export function applyColumnWidth(th: HTMLTableCellElement, px: string): void {
  setInlineSizes(th, [px, px, px]);
  const col = columnOf(th);
  if (col != null) {
    col.style.width = px;
  }
}

/**
 * A column's `col` during a pointer drag, held as its header cell is. The
 * drag writes `calc(<n>px)`, so another write during the drag of the same
 * pixels still differs from the drag's own write. Each write finds the `col`
 * again, because a width the app saves during the drag gives the column a
 * new `col`.
 */
export interface HeldColumn {
  th: HTMLTableCellElement;
  /** The width before the drag, or the one another writer set during it. */
  restore: string;
  /** The drag's last write, or `null` before its first write. */
  written: string | null;
}

export function holdColumn(th: HTMLTableCellElement): HeldColumn | null {
  const col = columnOf(th);
  return col == null ? null : {th, restore: col.style.width, written: null};
}

/** The width to give back on a cancel; one another writer set stays. */
function restoredWidth(held: HeldColumn, col: HTMLTableColElement): string {
  const current = col.style.width;
  return held.written != null && current !== held.written
    ? current
    : held.restore;
}

export function holdColumnWidth(held: HeldColumn | null, px: string): void {
  const col = held == null ? null : columnOf(held.th);
  if (held != null && col != null) {
    held.restore = restoredWidth(held, col);
    col.style.width = `calc(${px})`;
    held.written = col.style.width;
  }
}

/** Leaves the drag's last width on the `col` as plain pixels. */
export function releaseColumn(held: HeldColumn | null): void {
  const col = held == null ? null : columnOf(held.th);
  if (held?.written != null && col?.style.width === held.written) {
    col.style.width = held.written.replace(/^calc\((.*)\)$/, '$1');
  }
}

export function restoreColumn(held: HeldColumn | null): void {
  const col = held == null ? null : columnOf(held.th);
  if (held != null && col != null) {
    col.style.width = restoredWidth(held, col);
  }
}
