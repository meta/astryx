// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file tableFallbacks.ts
 * @input Plugins that the fallback hooks return
 * @output The fallbacks Table renders
 * @position Internal Table module. The declarations are private to the
 *   fallback hooks: a custom plugin cannot declare one, and `TablePlugin` does
 *   not change. Each declaration carries its own presentation, so a Table
 *   without the hooks loads none of it.
 */

import type {ComponentType, ReactNode} from 'react';
import {sharedKey} from '../utils/sharedRealm';
import {internByIdentity} from './internByIdentity';
import type {TableColumnLayout} from './tableColumnWindowing';
import type {
  TableCellComponentProps,
  TableColumn,
  TablePlugin,
  TableRowComponentProps,
} from './types';

/** What Table hands the fallbacks' status component. */
export interface TableFallbackStatusProps {
  readonly mode: 'data' | 'children';
  /** The Table's fallbacks. */
  readonly set: ResolvedTableFallbackSet;
  /** Whether an incremental-loading command is busy. */
  readonly isOwnedElsewhere: boolean;
}

/** What every fallback declaration carries. */
interface TableFallbackBase {
  /**
   * Renders nothing: warns in development that Table ignores a fallback
   * plugin, and announces the loading fallback's busy starts.
   */
  readonly Status: ComponentType<TableFallbackStatusProps>;
}

/** What Table hands the loading fallback to build its placeholder rows. */
export type TablePlaceholderRowsArgs = readonly [
  columns: ReadonlyArray<TableColumn<Record<string, unknown>>>,
  /** Mounted columns and spacers, only while columns window. */
  columnLayout: TableColumnLayout | undefined,
  RowComponent: ComponentType<TableRowComponentProps>,
  CellComponent: ComponentType<TableCellComponentProps>,
];

/** Placeholder rows while the Table loads with no rows. */
export interface TableLoadingFallback extends TableFallbackBase {
  readonly kind: 'loading';
  readonly isLoading: boolean;
  readonly placeholderRowCount: number;
  /** The placeholder rows, one placeholder cell per mounted column. */
  readonly renderPlaceholderRows: (
    ...args: TablePlaceholderRowsArgs
  ) => ReactNode;
}

/** A placeholder in each body cell that is pending or suspends. */
export interface TableCellFallback extends TableFallbackBase {
  readonly kind: 'cell';
  /** The content of one body cell: its placeholder, or its own content. */
  readonly renderCell: (cell: TableFallbackCell) => ReactNode;
}

/**
 * The cell fallback with the keys of the caller's own columns. A column a
 * plugin adds, such as the selection or row-number column, is never pending.
 */
export interface TableCellFallbackInTable extends TableCellFallback {
  readonly dataColumnKeys: ReadonlySet<string>;
}

/** What Table hands the cell fallback for one body cell. */
export interface TableFallbackCell {
  readonly item: Record<string, unknown>;
  readonly column: TableColumn<Record<string, unknown>>;
  readonly columnIndex: number;
  readonly rowIndex: number;
  /** Renders `column`'s content for this cell as its own component. */
  readonly renderContent: (
    column: TableColumn<Record<string, unknown>>,
  ) => ReactNode;
}

/** What Table hands a row's error boundary. */
export interface TableRowBoundaryProps {
  readonly fallback: TableRowFallback;
  readonly item: Record<string, unknown>;
  /** The resolved columns; a new column set retries a failed row. */
  readonly columns: unknown;
  /** Every mounted cell of the row, so the error cell spans the row. */
  readonly cellCount: number;
  /** Whether columns window, so a mounted cell carries its column position. */
  readonly hasColumnPosition: boolean;
  /** The Table's own cell component, for the error cell. */
  readonly CellComponent: ComponentType<TableCellComponentProps>;
  readonly children: ReactNode;
}

/** An error boundary around each product row's cells. */
export interface TableRowFallback extends TableFallbackBase {
  readonly kind: 'row';
  readonly renderError?: (
    error: unknown,
    item: Record<string, unknown>,
  ) => ReactNode;
  /** Reports a failure to the caller's committed `onError`. */
  readonly report: (error: unknown, item: Record<string, unknown>) => void;
  /** The boundary Table renders inside each product row. */
  readonly Boundary: ComponentType<TableRowBoundaryProps>;
}

export type TableFallback =
  TableLoadingFallback | TableCellFallback | TableRowFallback;

/** The first declaration of each kind, in plugin order. */
export type ResolvedTableFallbacks = {
  readonly [Kind in TableFallback['kind']]?: Extract<
    TableFallback,
    {kind: Kind}
  >;
};

// A registered key, so a swizzled Table reads a fallback the package's hook
// declares, and the package reads a copy's. A fallback plugin carries no
// transforms, only this declaration.
const TABLE_FALLBACK = sharedKey('table/fallback', 1);

/** A plugin that only declares `fallback`. Only the fallback hooks call this. */
export function declareTableFallback<T extends Record<string, unknown>>(
  fallback: TableFallback,
): TablePlugin<T> {
  return Object.freeze({[TABLE_FALLBACK]: fallback});
}

function getTableFallback(plugin: object): TableFallback | undefined {
  return TABLE_FALLBACK in plugin
    ? (plugin as {readonly [TABLE_FALLBACK]: TableFallback})[TABLE_FALLBACK]
    : undefined;
}

/** Whether `plugin` only declares a fallback and has no transforms. */
export function isTableFallbackPlugin(plugin: object): boolean {
  return TABLE_FALLBACK in plugin;
}

/** The fallbacks of one Table's plugins. */
export interface ResolvedTableFallbackSet {
  /** The first declaration of each kind, in plugin order. */
  readonly fallbacks: ResolvedTableFallbacks;
  /** The kinds a later plugin declared again, which Table ignores. */
  readonly duplicates: ReadonlyArray<TableFallback['kind']>;
  /** The first declaration's status component. */
  readonly Status: ComponentType<TableFallbackStatusProps>;
  /**
   * The plugins that declare no fallback, in order, as an array that keeps
   * its identity while its plugins do.
   */
  readonly plugins: ReadonlyArray<object>;
}

/** The fallbacks `plugins` declare, or null when none declares one. */
export function resolveTableFallbacks(
  plugins: ReadonlyArray<object>,
): ResolvedTableFallbackSet | null {
  let resolved:
    | {
        fallbacks: Record<string, TableFallback>;
        duplicates: TableFallback['kind'][];
        Status: ComponentType<TableFallbackStatusProps>;
        plugins: object[];
      }
    | undefined;
  const rest: object[] = [];
  for (const plugin of plugins) {
    const fallback = getTableFallback(plugin);
    if (fallback == null) {
      rest.push(plugin);
    } else {
      resolved ??= {
        fallbacks: {},
        duplicates: [],
        Status: fallback.Status,
        plugins: [],
      };
      if (resolved.fallbacks[fallback.kind] == null) {
        resolved.fallbacks[fallback.kind] = fallback;
      } else {
        resolved.duplicates.push(fallback.kind);
      }
    }
  }
  if (resolved == null) {
    return null;
  }
  resolved.plugins = internByIdentity(rest);
  return resolved;
}
