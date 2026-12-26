// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useTableDragAndDropRows.tsx
 * @input A reorderable object made by createReorderable, and a Table's rows
 * @output `useTableDragAndDropRows`, a Table plugin that gives each row a
 *   reorder handle in a column of its own, and `DRAG_ROWS_COLUMN_KEY`, that
 *   column's key. List it before `useTableRowExpansion`, so expanded details
 *   span its column. Plugins Table runs after it put their columns before a
 *   start handle; `selection` runs first. Each move reports the row's key
 *   and its index after the move among the rows Table renders from `data`
 * @position Lab Table plugin. Core's reorder session
 *   (`@astryxdesign/core/internal/reorder`) runs the drag, the keys, the hint
 *   and the announcements, as it does for List. The handle fits on one line,
 *   so it does not change the default text overflow of a row window.
 */

import {
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type Key,
  type ReactNode,
} from 'react';
import * as stylex from '@stylexjs/stylex';
import type {Reorderable} from '@astryxdesign/core';
import {useTranslator} from '@astryxdesign/core/i18n';
import {useContainerReveal} from '@astryxdesign/core/hooks';
import {
  ListReorderScope,
  reorderableOptions,
  useListReorderScope,
  type ListReorderContextValue,
  type ReorderRows,
} from '@astryxdesign/core/internal/reorder';
import {
  getTableRowKey,
  registerFixedHeightColumn,
} from '@astryxdesign/core/internal/table';
import {
  pixel,
  type TableColumn,
  type TablePlugin,
  type TableRenderContext,
} from '@astryxdesign/core/Table';
import {mergeProps, mergeRefs} from '@astryxdesign/core/utils';
import {VisuallyHidden} from '@astryxdesign/core/VisuallyHidden';

/** The key of the column that holds each row's reorder handle. */
export const DRAG_ROWS_COLUMN_KEY = '__astryx_drag_rows';

const HANDLE_COLUMN_WIDTH = pixel(44);

const styles = stylex.create({
  handleCell: {
    textAlign: 'center',
  },
});

/** What `useTableDragAndDropRows` takes. */
export interface UseTableDragAndDropRowsConfig<
  T extends Record<string, unknown>,
> {
  /**
   * The rows' reorder behavior, made by `createReorderable`. Its `onReorder`
   * gets the moved row's key, as Table keys its rows, and its index after
   * the move among the rows Table renders from `data`. Apply the move to
   * `data`. A field `idKey` gives its value as a string, so a row whose `id`
   * is `1` moves as `'1'`: compare with `String(row.id)`. A function
   * `idKey` gives its value as it is.
   * Its `isReorderable` keeps a row in place. Its `handle.placement` puts
   * the handle column after the columns Table gives the plugin (the default)
   * or before them. Columns from plugins Table runs after this one come
   * before a start handle: row expansion's toggle, row numbers, row status,
   * or selection under another key. Table runs `selection` first, so its
   * checkbox follows the handle.
   * Its `handle.revealBehavior` is `'always'` (the default) or `'adaptive'`.
   * With `'adaptive'`, where the pointer is fine, each handle shows while its
   * row is hovered or holds the focus. Its column keeps its width.
   */
  reorderable: Reorderable;
  /**
   * The row's name. Its handle is named "Reorder" and this name, and the
   * move announcements say it. A row whose name is empty is named by its
   * place, such as "Reorder item 2". Keep the function stable
   * (`useCallback`).
   */
  getRowLabel: (item: T) => string;
}

/**
 * The table's mounted data rows and each one's index among the table's rows,
 * and the row count, as the latest commit set them. Also the scroll area
 * Table renders the table in. The reorder session reads them through `rows`.
 */
interface RowRegistry {
  readonly rows: ReorderRows;
  readonly getTable: () => HTMLElement | null;
  /** A ref for a data row at `index` among the table's `count` rows. */
  rowRef(
    index: number,
    count: number,
  ): (row: HTMLTableRowElement | null) => void;
  setContext(context: TableRenderContext): void;
}

/**
 * The drag draws its preview, a copy of the row, outside the table's layout,
 * where the copy's cells would size to their content. So the copy lays out
 * as a table of its own. Each cell keeps the width the table gives the row's
 * cell, so the content keeps its place and its vertical alignment.
 */
function fitRowPreview(preview: HTMLElement, row: HTMLElement): void {
  const widths = Array.from(
    row.children,
    cell => cell.getBoundingClientRect().width,
  );
  Object.assign(preview.style, {display: 'table', tableLayout: 'fixed'});
  Array.from(preview.children).forEach((cell, index) => {
    if (cell instanceof HTMLElement) {
      // A windowed cell's own truncation bound (`max-inline-size: 0`) would
      // leave the copy's column widths to the copy's table.
      Object.assign(cell.style, {
        boxSizing: 'border-box',
        inlineSize: `${widths[index] ?? 0}px`,
        maxInlineSize: 'none',
      });
    }
  });
}

function createRowRegistry(): RowRegistry {
  const indexes = new WeakMap<Element, number>();
  let rowCount = 0;
  let context: TableRenderContext | null = null;
  return {
    rows: {
      read: table =>
        Array.from((table as HTMLTableElement).tBodies[0]?.rows ?? []).filter(
          row => indexes.has(row),
        ),
      holds: (element, table) =>
        indexes.has(element) && table.contains(element),
      indexOf: row => indexes.get(row) ?? -1,
      count: () => rowCount,
      keyAt: index =>
        context == null ? undefined : getTableRowKey(context, index),
      fitPreview: fitRowPreview,
    },
    getTable: () => context?.viewport.current?.querySelector('table') ?? null,
    rowRef: (index, count) => row => {
      if (row != null) {
        indexes.set(row, index);
        rowCount = count;
      }
    },
    setContext: next => {
      context = next;
    },
  };
}

/** The handle column's visually hidden header. */
function ReorderColumnHeader(): ReactNode {
  const t = useTranslator();
  return <VisuallyHidden>{t('@astryx.list.reorderHandleVerb')}</VisuallyHidden>;
}

/**
 * Names a row that stays in place for the announcements of the moves beside
 * it, from inside one of its cells.
 */
function FixedRowName({
  RowName,
  label,
}: {
  RowName: ListReorderContextValue['session']['RowName'];
  label: string;
}): ReactNode {
  const row = useRef<HTMLElement | null>(null);
  return (
    <>
      <span
        ref={anchor => {
          row.current = anchor?.closest('tr') ?? null;
        }}
        hidden
      />
      <RowName row={row} label={label} />
    </>
  );
}

function RowHandle({
  reorder,
  itemKey,
  label,
  reveal,
}: {
  reorder: ListReorderContextValue;
  itemKey: Key;
  label: string;
  reveal: RevealProps | null;
}): ReactNode {
  if (reorder.options.isReorderable?.(itemKey) === false) {
    return <FixedRowName RowName={reorder.session.RowName} label={label} />;
  }
  const Handle = reorder.session.Handle;
  const handle = <Handle label={label} itemKey={itemKey} />;
  // The reveal fades its element, so it wraps the handle alone: on the cell,
  // it would fade the row's divider with it.
  return reveal == null ? handle : <span {...reveal}>{handle}</span>;
}

type RevealProps = {className?: string; style?: CSSProperties};

/**
 * Makes a Table's rows reorderable by dragging and by keyboard. It adds a
 * column whose cells each hold the row's reorder handle. The column comes
 * after the columns Table gives the plugin, or before them, as the
 * reorderable's `handle.placement` says.
 * A mouse drags a row by its handle at once, and a finger after a short
 * hold. Activating the handle without a drag turns on reorder mode. The
 * arrow keys move the row one place at a time, and Escape ends the mode.
 * Screen readers hear each move with the row's place and neighbours. Give
 * Table a stable `idKey`. List the plugin before `useTableRowExpansion`,
 * which counts the columns before it, so an expanded row's details span the
 * handle column too. Columns from plugins Table runs after this one come
 * before a start handle: row expansion's toggle, row numbers, row status, or
 * selection under another key. Table runs `selection` first, so its checkbox
 * follows the handle.
 *
 * @example
 * ```
 * const reorderable = useMemo(
 *   () =>
 *     createReorderable({
 *       onReorder: ({key, to}) => setRows(rows => moveRow(rows, key, to)),
 *     }),
 *   [],
 * );
 * const dragRows = useTableDragAndDropRows({
 *   reorderable,
 *   getRowLabel: useCallback(row => row.name, []),
 * });
 * <Table data={rows} columns={columns} idKey="id" plugins={{dragRows}} />
 * ```
 */
export function useTableDragAndDropRows<T extends Record<string, unknown>>({
  reorderable,
  getRowLabel,
}: UseTableDragAndDropRowsConfig<T>): TablePlugin<T> {
  const hintId = useId();
  const [registry] = useState(createRowRegistry);
  const {handle} = reorderableOptions(reorderable);
  const isAtStart = handle?.placement === 'start';
  // A Table's handles always show unless the reorderable asks to reveal
  // them, as a List's do.
  const isRevealed = handle?.revealBehavior === 'adaptive';
  const {getContainerProps, getContentRevealProps} = useContainerReveal({
    isEnabled: isRevealed,
  });
  const reorder = useListReorderScope(
    reorderable,
    registry.getTable,
    hintId,
    registry.rows,
  );

  return useMemo((): TablePlugin<T> => {
    if (reorder == null) {
      return {};
    }
    const keys = new WeakMap<T, Key>();
    const rowReveal = getContainerProps();
    const handleReveal = getContentRevealProps({isLayoutPreserved: true});
    const column: TableColumn<T> = {
      key: DRAG_ROWS_COLUMN_KEY,
      header: <ReorderColumnHeader />,
      width: HANDLE_COLUMN_WIDTH,
      resizable: false,
      renderCell: item => {
        const key = keys.get(item);
        return key == null ? null : (
          <RowHandle
            reorder={reorder}
            itemKey={key}
            label={getRowLabel(item)}
            reveal={isRevealed ? handleReveal : null}
          />
        );
      },
    };
    registerFixedHeightColumn(column);
    return {
      rowModel: 'flat',
      transformColumns: columns =>
        isAtStart ? [column, ...columns] : [...columns, column],
      transformTable: props => ({
        ...props,
        xstyle: [...props.xstyle, reorder.session.listStyle],
      }),
      transformBodyCell(props, cellColumn, item, _index, _columns, context) {
        if (cellColumn !== column) {
          return props;
        }
        if (context?.key != null && context.identityStatus === 'valid') {
          keys.set(item, context.key);
        }
        return {...props, xstyle: [...props.xstyle, styles.handleCell]};
      },
      transformBodyRow(props, _item, _index, context) {
        if (context == null) {
          return props;
        }
        return {
          ...props,
          ref: mergeRefs(
            props.ref,
            registry.rowRef(context.logicalIndex, context.logicalRowCount),
          ),
          htmlProps: isRevealed
            ? {
                ...props.htmlProps,
                ...mergeProps(
                  {
                    className: props.htmlProps.className,
                    style: props.htmlProps.style,
                  },
                  rowReveal,
                ),
              }
            : props.htmlProps,
          xstyle: [...props.xstyle, reorder.session.rowStyle],
        };
      },
      // The session finds the table in its scroll area as it mounts, before
      // a first row, so a table that starts empty still drags.
      transformScrollWrapper: (props, context) => {
        if (context != null) {
          registry.setContext(context);
        }
        return props;
      },
      transformTableContext: children => (
        <ListReorderScope reorder={reorder}>{children}</ListReorderScope>
      ),
    };
  }, [
    reorder,
    getRowLabel,
    registry,
    isAtStart,
    isRevealed,
    getContainerProps,
    getContentRevealProps,
  ]);
}
