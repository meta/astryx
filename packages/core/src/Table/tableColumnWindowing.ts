// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file tableColumnWindowing.ts
 * @input A `Table.virtualization` value
 * @output The rows capability with the row windowing it carries, the columns
 *   capability with the column windowing it carries, or why the value cannot
 *   window; the plan of a Table that does not window; the mapping between
 *   mounted cells and full-table column positions
 * @position Table's base wiring for windowing. Each virtualization hook puts
 *   its implementation in the capability value, so a Table that never imports
 *   a hook carries only this wiring, not the window controller, the shared
 *   engine, the column planner or the spacer cells.
 */
import {
  useMemo,
  type FocusEventHandler,
  type MouseEventHandler,
  type PointerEventHandler,
  type ReactElement,
  type ReactNode,
  type RefObject,
} from 'react';
import {sharedKey} from '../utils/sharedRealm';
import type {InlineListWindowGeometrySource} from '../virtualization/useInlineListWindow';
import type {TableColumn} from './types';
import type {
  TableVirtualizationCapability,
  UseTableRowsVirtualizationConfig,
} from './plugins/virtualization/useTableRowsVirtualization';
import type {
  TableWindowResult,
  UseTableWindowOptions,
} from './plugins/virtualization/useTableWindow';

// Registered keys, so a swizzled Table reads a capability the package's hook
// made, and the package reads a copy's.
export const ROWS_CAPABILITY = sharedKey('table/virtualization-capability', 1);
export const ROWS_WINDOWING = sharedKey('table/rows-windowing', 1);

/** Private consumption seam. Parent validates geometry and all logical inputs. */
export function getTableVirtualizationConfig(
  capability: unknown,
): Readonly<UseTableRowsVirtualizationConfig> | undefined {
  if (
    typeof capability !== 'object' ||
    capability === null ||
    !(ROWS_CAPABILITY in capability)
  ) {
    return undefined;
  }
  return (
    capability as {
      readonly [ROWS_CAPABILITY]: Readonly<UseTableRowsVirtualizationConfig>;
    }
  )[ROWS_CAPABILITY];
}

/** The row windowing a rows capability carries. */
export interface TableRowsWindowing {
  /**
   * Plans the mounted rows. A Table calls it as a hook, so adding or
   * removing the capability is a Table remount boundary.
   */
  useWindow: <T>(options: UseTableWindowOptions<T>) => TableWindowResult;
}

/** The row windowing a rows capability carries, or undefined. */
export function getTableRowsWindowing(
  capability: unknown,
): TableRowsWindowing | undefined {
  return typeof capability === 'object' &&
    capability !== null &&
    ROWS_WINDOWING in capability
    ? (capability as Record<symbol, TableRowsWindowing>)[ROWS_WINDOWING]
    : undefined;
}

const NO_POSITION_WIDTHS: ReadonlyMap<number, number> = new Map();
function noRowFocus(): void {}

/** The plan of a Table that does not window: every row mounts. */
export function useUnwindowedTable<T>({
  data,
}: UseTableWindowOptions<T>): TableWindowResult {
  const rowCount = data.length;
  return useMemo(
    () => ({
      segments: rowCount === 0 ? [] : [{type: 'rows', start: 0, end: rowCount}],
      logicalPositionWidths: NO_POSITION_WIDTHS,
      isWindowed: false,
      isFixedHeight: false,
      onRowFocus: noRowFocus,
      onRowBlur: noRowFocus,
    }),
    [rowCount],
  );
}

// A registered key, so a swizzled Table reads a capability the package's hook
// made, and the package reads a copy's. It differs from the rows key, so each
// reader accepts only its own axis.
export const COLUMNS_CAPABILITY = sharedKey(
  'table/columns-virtualization-capability',
  1,
);

export type TableColumnSegment =
  | {type: 'columns'; start: number; end: number}
  | {type: 'gap'; start: number; end: number; width: number};

/** How a windowed table lays out its columns. */
export interface TableColumnLayout {
  /** Columns that mount and spacers between them, in full-table order. */
  segments: ReadonlyArray<TableColumnSegment>;
  /** Cells in one mounted row: pinned and mounted cells, and spacers. */
  cellCount: number;
  /** The header width style of the column at a full-table index. */
  widthOf: (columnIndex: number) => {width: string; minWidth: string};
  /** Builds the cells of one row: mounted cells and native spacers. */
  mapColumns: <C>(
    columns: ReadonlyArray<C>,
    renderCell: (column: C, columnIndex: number) => ReactElement,
  ) => ReactElement[];
  /**
   * Builds the cells of a row whose cells span runs of columns, such as a
   * group header row: the same spacers as `mapColumns`, and each run split
   * into one part per mounted range, from `start` to `end` (exclusive).
   */
  mapSpans: <S extends {readonly start: number; readonly end: number}>(
    spans: ReadonlyArray<S>,
    renderSpan: (span: S, start: number, end: number) => ReactElement,
  ) => ReactElement[];
  /** Builds the `<col>` of each mounted column and of each spacer. */
  mapColumnElements: (
    renderColumn: (columnIndex: number) => ReactElement,
  ) => ReactElement[];
}

/** What BaseTable gives the column window before it renders the table. */
export interface TableColumnWindowInput {
  /** Why both axes cannot window, before any column-only check. */
  fallbackReason: string | undefined;
  /** Whether every resolved column has single-line admission. */
  hasFixedHeightColumns: boolean;
  /** Columns with their widths resolved, in full-table order. */
  columns: ReadonlyArray<TableColumn<never>>;
  plugins: ReadonlyArray<object>;
  /** A min-width the caller or a plugin set on the table. */
  minWidth: string | number | undefined;
  hasRows: boolean;
  runtime: {
    table: RefObject<HTMLTableElement | null>;
    viewport: RefObject<HTMLDivElement | null>;
    geometry: InlineListWindowGeometrySource;
  };
}

/**
 * Handlers the column window gives the table element: focus tracking, and
 * the press or context menu that names the cell a layer belongs to.
 */
export interface TableColumnFocusProps {
  onFocus: FocusEventHandler<HTMLTableElement>;
  onBlur: FocusEventHandler<HTMLTableElement>;
  onPointerDown: PointerEventHandler<HTMLTableElement>;
  onContextMenu: MouseEventHandler<HTMLTableElement>;
}

export interface TableColumnWindowProps {
  /** The columns capability's value. */
  capability: Readonly<TableColumnsCapabilityValue> | undefined;
  input: TableColumnWindowInput;
  /** Renders the table; a windowed table gets its column layout. */
  render: (
    layout: TableColumnLayout | undefined,
    focusProps?: TableColumnFocusProps,
  ) => ReactNode;
}

/** The column windowing a columns capability carries. */
export interface TableColumnsWindowing {
  /**
   * Plans the columns and renders the table for them. A component, so the
   * implementation keeps its hooks behind its own boundary; adding or
   * removing the capability changes the component and remounts the table.
   */
  Window: (props: TableColumnWindowProps) => ReactNode;
}

export interface TableColumnsCapabilityValue {
  initialViewportWidth: number;
  windowing: TableColumnsWindowing;
}

/** The columns capability's value, or undefined for any other value. */
export function getTableColumnsVirtualizationConfig(
  capability: unknown,
): Readonly<TableColumnsCapabilityValue> | undefined {
  return typeof capability === 'object' &&
    capability !== null &&
    COLUMNS_CAPABILITY in capability
    ? (capability as Record<symbol, TableColumnsCapabilityValue>)[
        COLUMNS_CAPABILITY
      ]
    : undefined;
}

export interface ResolvedTableVirtualization {
  rows?: TableVirtualizationCapability;
  columns?: Readonly<TableColumnsCapabilityValue>;
  /** Why the value cannot window at all. */
  invalidReason?: string;
}

/** One capability, or a list with at most one per axis. */
export function resolveTableVirtualization(
  value: unknown,
): ResolvedTableVirtualization {
  const resolved: ResolvedTableVirtualization = {};
  for (const item of Array.isArray(value)
    ? value
    : value == null
      ? []
      : [value]) {
    const columns = getTableColumnsVirtualizationConfig(item);
    if (getTableVirtualizationConfig(item) != null && resolved.rows == null) {
      resolved.rows = item as TableVirtualizationCapability;
    } else if (columns != null && resolved.columns == null) {
      resolved.columns = columns;
    } else {
      return {
        invalidReason:
          'virtualization is not a value from useTableRowsVirtualization or useTableColumnsVirtualization, or a virtualization list with at most one of each',
      };
    }
  }
  return resolved;
}

/**
 * The full-table column index of a mounted cell. A windowed cell carries its
 * position. An unwindowed row has no spacers, so there the cell index is the
 * column index. A spacer has no column.
 */
export function getCellColumnIndex(
  cell: HTMLTableCellElement,
): number | undefined {
  if (cell.getAttribute('aria-hidden') === 'true') {
    return undefined;
  }
  const position = cell.getAttribute('aria-colindex');
  return position == null ? cell.cellIndex : Number(position) - 1;
}

/** The cell of a mounted row at a full-table column index, if it is mounted. */
export function getCellAtColumn(
  row: HTMLTableRowElement,
  columnIndex: number,
): HTMLTableCellElement | undefined {
  return Array.from(row.cells).find(
    cell => getCellColumnIndex(cell) === columnIndex,
  );
}
