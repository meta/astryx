// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useTableErrorBoundary.ts
 * @input The caller's error content and error reporter
 * @output Exports useTableErrorBoundary and its config type
 * @position Row error-boundary plugin; Table places the boundary inside each
 *   product row it declares
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/core/src/Table/index.ts (exports)
 * - /packages/core/src/Table/useTableErrorBoundary.doc.mjs
 * - /packages/cli/assets/templates/blocks/components/Table/ErrorBoundaryHookUsage.tsx
 */

import {useMemo, type ReactNode} from 'react';
import {useCommittedRef} from '../../../hooks/useCommittedRef';
import {
  declareTableFallback,
  type TableRowFallback,
} from '../../tableFallbacks';
import type {TablePlugin} from '../../types';
import {collectTableFallbacks} from '../fallbacks/collectTableFallbacks';
import {TableFallbackStatus} from '../fallbacks/TableFallbackStatus';
import {TableRowBoundary} from './TableRowBoundary';

export interface UseTableErrorBoundaryConfig<
  T extends Record<string, unknown> = Record<string, unknown>,
> {
  /**
   * The content a failed row shows in place of its cells, whatever it returns;
   * `null` leaves the error cell empty. Without it, the row shows an error icon
   * and a short message. If it throws, the row shows that default.
   */
  renderError?: (error: unknown, item: T) => ReactNode;
  /**
   * Called once for each row failure, after the failed row shows. A throw
   * from the reporter does not replace the Table or the failed row.
   */
  onError?: (error: unknown, item: T) => void;
}

/**
 * Keeps a data-driven Table usable when a cell of one of its data rows throws
 * while it renders in the browser. That row shows one error cell across its
 * columns, and every other row renders. The row renders its cells again when
 * its item's values or the columns change. A throw outside those cells still
 * removes the Table: a column header, content a `useTableGroupedRows` group
 * header renders, `emptyState` content, an expanded row's detail panel, a row
 * callback a plugin calls in its row ref (such as the selection's
 * `getIsItemSelected`), an `idKey` function in a Table without
 * `virtualization`, or a server render. A plugin transform that throws is
 * skipped instead: Table renders without it, and the row does not fail.
 *
 * @example
 * ```
 * const errors = useTableErrorBoundary<Order>({
 *   onError: (error, order) => reportError(error, order.id),
 * });
 * <Table data={orders} columns={columns} plugins={{errors}} />
 * ```
 */
export function useTableErrorBoundary<
  T extends Record<string, unknown> = Record<string, unknown>,
>({renderError, onError}: UseTableErrorBoundaryConfig<T> = {}): TablePlugin<T> {
  // A failure reports to the onError of the last committed render, without a
  // new plugin each time the caller passes a new function.
  const onErrorRef = useCommittedRef(onError);
  return useMemo(
    () =>
      declareTableFallback<T>({
        kind: 'row',
        renderError: renderError as TableRowFallback['renderError'],
        report: (error, item) => onErrorRef.current?.(error, item as T),
        Boundary: TableRowBoundary,
        Status: TableFallbackStatus,
        resolve: collectTableFallbacks,
      }),
    [renderError, onErrorRef],
  );
}
