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

import {useEffect, useMemo, type RefObject} from 'react';
import {useBusyAnnouncement} from '../../../hooks/useBusyAnnouncement';
import {useDevWarningPerMessage} from '../../../hooks/useDevWarning';
import {
  registerEnglishFallback,
  useComponentTranslator,
} from '../../../i18n/useComponentTranslator';
import english from '../../../i18n/generated-english/Table/plugins/loadingState/useTableLoadingState.generated';
import {
  declareTableFallback,
  type TablePlaceholderRowsProps,
} from '../../tableFallbacks';
import {
  bodyRowPlacement,
  TableRowPlacementContext,
} from '../../TableRowPlacementContext';
import type {TableColumn, TablePlugin} from '../../types';
import {TableFallbackWarning} from '../fallbacks/TableFallbackWarning';
import {TablePlaceholderLine} from './TablePlaceholderLine';

registerEnglishFallback(english);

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
  {
    columns,
    columnLayout,
    RowComponent,
    CellComponent,
  }: TablePlaceholderRowsProps,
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
 * Announces each busy start once, through the shared busy announcement. When
 * an incremental-loading command turns busy before that announcement goes
 * out, the command owns it, and the busy start stays quiet until it ends.
 */
function LoadingAnnouncer({
  isBusy,
  isOwnedElsewhere,
  elementRef,
}: {
  isBusy: boolean;
  isOwnedElsewhere: boolean;
  elementRef: RefObject<Element | null>;
}): null {
  const t = useComponentTranslator();
  const settle = useBusyAnnouncement(
    isBusy,
    t('@astryx.table.loading'),
    elementRef,
  );
  useEffect(() => {
    // This must be an Effect. It runs after the busy announcement's own Effect
    // schedules a start. Settling then drops a start that is not yet announced
    // and keeps the rest of the busy start quiet.
    if (isBusy && isOwnedElsewhere) {
      settle();
    }
  }, [isBusy, isOwnedElsewhere, settle]);
  return null;
}

/**
 * Shows that a data-driven Table is loading. Before rows exist, the Table keeps
 * its header and shows placeholder rows where the rows will appear. It
 * announces a load once when it starts, unless the load ends within a frame or
 * an infinite-scroll Load more is busy before that announcement goes out.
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
        renderPlaceholderRows: props =>
          renderPlaceholderRows(effectiveCount, props),
        Announcer: LoadingAnnouncer,
        Warning: TableFallbackWarning,
      }),
    [isLoading, effectiveCount],
  );
}
