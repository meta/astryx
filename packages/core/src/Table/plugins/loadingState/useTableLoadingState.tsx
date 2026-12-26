// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useTableLoadingState.tsx
 * @input The caller's loading flag and placeholder row count
 * @output Exports useTableLoadingState and its config type
 * @position Loading-state plugin; Table renders the placeholder rows, the
 *   busy state and the announcement it declares
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/core/src/Table/index.ts (exports)
 * - /packages/core/src/Table/useTableLoadingState.doc.mjs
 * - /packages/core/src/Table/plugins/loadingState/useTableLoadingState.test.tsx
 * - /packages/core/src/Table/plugins/loadingState/TablePlaceholderLine.tsx
 * - /packages/cli/assets/templates/blocks/components/Table/LoadingStateHookUsage.tsx
 */

import {useMemo} from 'react';
import {useDevWarningPerMessage} from '../../../hooks/useDevWarning';
import {
  declareTableFallback,
  type TablePlaceholderRowsArgs,
} from '../../tableFallbacks';
import {
  bodyRowPlacement,
  TableRowPlacementContext,
} from '../../TableRowPlacementContext';
import type {TableColumn, TablePlugin} from '../../types';
import {collectTableFallbacks} from '../fallbacks/collectTableFallbacks';
import {TableFallbackStatus} from '../fallbacks/TableFallbackStatus';
import {TablePlaceholderLine} from './TablePlaceholderLine';

const DEFAULT_ROW_COUNT = 5;
const MAX_ROW_COUNT = 50;

export interface UseTableLoadingStateConfig {
  /**
   * Whether the Table's data is loading. While it is true and the Table has no
   * rows, the Body shows placeholder rows; rows that exist stay. The table is
   * busy while it is true.
   */
  isLoading: boolean;
  /**
   * How many placeholder rows show while the Table loads with no rows: an
   * integer from 1 to 50.
   * @default 5
   */
  placeholderRowCount?: number;
}

function isValidRowCount(count: number): boolean {
  return Number.isInteger(count) && count >= 1 && count <= MAX_ROW_COUNT;
}

// Each placeholder cell holds one line, which aligns itself to the column.
// Placeholder rows are not product rows: no transforms, keys, indices or row
// state, and hidden from assistive technology.
function renderPlaceholderRows(
  count: number,
  ...[
    columns,
    columnLayout,
    RowComponent,
    CellComponent,
  ]: TablePlaceholderRowsArgs
) {
  return Array.from({length: count}, (_, rowIndex) => {
    const renderCell = (
      column: TableColumn<Record<string, unknown>> | undefined,
      columnIndex: number,
    ) => (
      <CellComponent key={column?.key ?? columnIndex}>
        <TablePlaceholderLine
          columnIndex={columnIndex}
          rowIndex={rowIndex}
          align={column?.align}
        />
      </CellComponent>
    );
    return (
      <TableRowPlacementContext
        key={rowIndex}
        value={bodyRowPlacement(rowIndex)}>
        <RowComponent aria-hidden="true">
          {columns.length === 0
            ? renderCell(undefined, 0)
            : columnLayout == null
              ? columns.map(renderCell)
              : columnLayout.mapColumns(columns, renderCell)}
        </RowComponent>
      </TableRowPlacementContext>
    );
  });
}

/**
 * Shows that a data-driven Table is loading. Before rows exist, the Table keeps
 * its header and shows placeholder rows where the rows will appear. It
 * announces a load once when it starts, unless the load ends within a frame or
 * an infinite-scroll Load more is already busy as it starts.
 *
 * @example
 * ```
 * const loading = useTableLoadingState<Product>({isLoading});
 * <Table data={products} columns={columns} plugins={{loading}} />
 * ```
 */
export function useTableLoadingState<
  T extends Record<string, unknown> = Record<string, unknown>,
>({
  isLoading,
  placeholderRowCount = DEFAULT_ROW_COUNT,
}: UseTableLoadingStateConfig): TablePlugin<T> {
  const isValid = isValidRowCount(placeholderRowCount);
  useDevWarningPerMessage(
    'Table',
    `useTableLoadingState placeholderRowCount must be an integer from 1 to ${MAX_ROW_COUNT}; got ${String(placeholderRowCount)}. Showing ${DEFAULT_ROW_COUNT} placeholder rows.`,
    !isValid,
  );
  const effectiveCount = isValid ? placeholderRowCount : DEFAULT_ROW_COUNT;
  return useMemo(
    () =>
      declareTableFallback<T>({
        kind: 'loading',
        isLoading,
        placeholderRowCount: effectiveCount,
        renderPlaceholderRows: (...args) =>
          renderPlaceholderRows(effectiveCount, ...args),
        Status: TableFallbackStatus,
        resolve: collectTableFallbacks,
      }),
    [isLoading, effectiveCount],
  );
}
