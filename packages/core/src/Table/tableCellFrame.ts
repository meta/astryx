// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file tableCellFrame.ts
 * @input A column whose renderer a plugin wraps around the column's own content
 * @output The wrapper and the column's own renderer, for a cell fallback
 * @position Internal Table module. The tree plugin marks its column, and the
 *   cell placeholder keeps the tree's indent and expand control around its
 *   placeholder. Table itself does not read it.
 */

import type {ReactNode} from 'react';
import {sharedKey} from '../utils/sharedRealm';
import type {TableColumn} from './types';

// A registered key, so a copied plugin's column frame still reads.
const TABLE_CELL_FRAME = sharedKey('table/cell-frame', 1);

/** A plugin's wrapper around a column's own content. */
export interface TableCellFrame<T extends Record<string, unknown>> {
  /** Wraps `content`, the column's own content, as the plugin's renderer does. */
  readonly wrap: (item: T, content: ReactNode) => ReactNode;
  /** The column before the plugin wrapped its renderer. */
  readonly column: TableColumn<T>;
}

/**
 * `column` with its plugin wrapper marked for the cell fallbacks. The mark
 * sits on the column's own renderer. A plugin that copies the column keeps
 * it. A plugin that replaces the renderer drops it, and a pending cell then
 * shows the placeholder alone.
 */
export function withTableCellFrame<T extends Record<string, unknown>>(
  column: TableColumn<T>,
  frame: TableCellFrame<T>,
): TableColumn<T> {
  if (column.renderCell != null) {
    Object.defineProperty(column.renderCell, TABLE_CELL_FRAME, {value: frame});
  }
  return column;
}

/** The plugin wrapper of `column`, while its renderer is still the marked one. */
export function getTableCellFrame<T extends Record<string, unknown>>(
  column: TableColumn<T>,
): TableCellFrame<T> | undefined {
  const render = column.renderCell as
    | (TableColumn<T>['renderCell'] & {
        readonly [TABLE_CELL_FRAME]?: TableCellFrame<T>;
      })
    | undefined;
  return render?.[TABLE_CELL_FRAME];
}
