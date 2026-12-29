// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useTableCellPlaceholder.tsx
 * @input The caller's pending-cell predicate
 * @output Exports useTableCellPlaceholder and its config type
 * @position Cell-placeholder plugin; Table places the placeholder or
 *   boundary, which this hook builds, inside each body cell
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/core/src/Table/index.ts (exports)
 * - /packages/core/src/Table/useTableCellPlaceholder.doc.mjs
 * - /packages/core/src/Table/plugins/cellPlaceholder/useTableCellPlaceholder.test.tsx
 * - /packages/cli/assets/templates/blocks/components/Table/CellPlaceholderHookUsage.tsx
 */

import {Suspense, useMemo, type ReactElement, type ReactNode} from 'react';
import {
  registerEnglishFallback,
  useComponentTranslator,
} from '../../../i18n/useComponentTranslator';
import english from '../../../i18n/generated-english/Table/plugins/cellPlaceholder/useTableCellPlaceholder.generated';
import {VisuallyHidden} from '../../../VisuallyHidden/VisuallyHidden';
import {getTableCellFrame} from '../../tableCellFrame';
import {
  declareTableFallback,
  type TableFallbackCell,
} from '../../tableFallbacks';
import type {TableColumnAlign, TablePlugin} from '../../types';
import {collectTableFallbacks} from '../fallbacks/collectTableFallbacks';
import {TableFallbackStatus} from '../fallbacks/TableFallbackStatus';
import {TablePlaceholderLine} from '../loadingState/TablePlaceholderLine';

registerEnglishFallback(english);

export interface UseTableCellPlaceholderConfig<
  T extends Record<string, unknown> = Record<string, unknown>,
> {
  /**
   * Whether a cell's value is still loading. Table calls it for each mounted
   * body cell of the caller's own columns with the row's item and the
   * column's `key`, never for a column a plugin adds, such as the selection
   * column. A pending cell shows a placeholder, and Table does not call its
   * renderer. Keep its identity stable while its answers do not change.
   */
  isPending?: (item: T, columnKey: string) => boolean;
}

/**
 * A pending or suspended cell's content: the placeholder line, and the cell
 * loading text for a person who reads the cell with a screen reader.
 */
function TablePendingCell({
  columnIndex,
  rowIndex,
  align,
}: {
  columnIndex: number;
  rowIndex: number;
  align: TableColumnAlign | undefined;
}): ReactElement {
  const t = useComponentTranslator();
  return (
    <>
      <TablePlaceholderLine
        columnIndex={columnIndex}
        rowIndex={rowIndex}
        align={align}
      />
      <VisuallyHidden>{t('@astryx.table.cellLoading')}</VisuallyHidden>
    </>
  );
}

/**
 * One body cell: the placeholder while `isPending` says so, else the cell's
 * content inside its own suspense boundary. The tree column's own renderer,
 * alone or in a copied column, keeps its indent and expand control around
 * both. When a later plugin replaces that renderer, a pending or suspended
 * cell shows the bare placeholder, and its ready content keeps that plugin's
 * wrapper.
 */
function renderCell<T extends Record<string, unknown>>(
  isPending: UseTableCellPlaceholderConfig<T>['isPending'],
  {item, column, columnIndex, rowIndex, renderContent}: TableFallbackCell,
): ReactNode {
  const frame = getTableCellFrame(column);
  const placeholder = (
    <TablePendingCell
      columnIndex={columnIndex}
      rowIndex={rowIndex}
      align={column.align}
    />
  );
  const content =
    isPending?.(item as T, column.key) === true ? (
      placeholder
    ) : (
      <Suspense fallback={placeholder}>
        {renderContent(frame?.column ?? column)}
      </Suspense>
    );
  return frame == null ? content : frame.wrap(item, content);
}

/**
 * Shows a placeholder in each body cell of your own columns that is still
 * loading, while the cells that are ready show their values. A cell is
 * loading while `isPending` returns true for it, or while its content
 * suspends.
 *
 * @example
 * ```
 * // At module scope, so the plugin stays the same across renders.
 * const isPricePending = (product: Product, key: string) =>
 *   key === 'price' && product.price == null;
 * const placeholder = useTableCellPlaceholder<Product>({
 *   isPending: isPricePending,
 * });
 * <Table data={products} columns={columns} plugins={{placeholder}} />
 * ```
 */
export function useTableCellPlaceholder<
  T extends Record<string, unknown> = Record<string, unknown>,
>({isPending}: UseTableCellPlaceholderConfig<T> = {}): TablePlugin<T> {
  return useMemo(
    () =>
      declareTableFallback<T>({
        kind: 'cell',
        renderCell: (cell): ReactNode => renderCell(isPending, cell),
        Status: TableFallbackStatus,
        resolve: collectTableFallbacks,
      }),
    [isPending],
  );
}
