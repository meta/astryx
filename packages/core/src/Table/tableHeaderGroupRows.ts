// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file tableHeaderGroupRows.ts
 * @input Table's plugins
 * @output The renderer of group header rows that a plugin turns on
 * @position Table internals. BaseTable asks it for group header rows. Only
 *   useTableHeaderGroups registers a renderer, so a Table without that
 *   plugin loads none of the rows' code.
 */
import type {ComponentType, ReactElement} from 'react';
import {sharedWeakMap} from '../utils/sharedRealm';
import type {TableColumnLayout} from './tableColumnWindowing';
import type {
  TableColumn,
  TableHeaderCellComponentProps,
  TablePlugin,
  TableRowComponentProps,
} from './types';

/** What BaseTable gives the renderer for the group header rows. */
export interface TableHeaderGroupRowsInput<T extends Record<string, unknown>> {
  /** The final columns, after every `transformColumns` step. */
  readonly columns: ReadonlyArray<TableColumn<T>>;
  readonly plugins: ReadonlyArray<TablePlugin<T>>;
  /** The column window's layout while columns window. */
  readonly columnLayout: TableColumnLayout | undefined;
  /** Whether rows window, so header rows carry `aria-rowindex`. */
  readonly isWindowed: boolean;
  /** An active grid exposes header cells, not empty layout cells. */
  readonly isGrid: boolean;
  readonly Row: ComponentType<TableRowComponentProps>;
  readonly HeaderCell: ComponentType<TableHeaderCellComponentProps>;
}

/** Renders the group header rows and the column widths they need. */
export interface TableHeaderGroupRenderer {
  /** The number of group header rows: the longest `headerGroups` list. */
  levels: (columns: ReadonlyArray<TableColumn<never>>) => number;
  /** The group header rows, outermost first. */
  renderRows: <T extends Record<string, unknown>>(
    input: TableHeaderGroupRowsInput<T>,
  ) => ReactElement[];
  /**
   * A `<col>` for each column. Fixed layout sizes columns from the first
   * row, which is now a group header row, so each `col` takes the width of
   * its Column header cell.
   */
  renderColumns: (
    columns: ReadonlyArray<TableColumn<never>>,
    widths: ReadonlyArray<string | number | undefined>,
    columnLayout: TableColumnLayout | undefined,
  ) => ReactElement[];
}

const renderers = sharedWeakMap<object, TableHeaderGroupRenderer>(
  'table/header-group-rows',
  1,
);

/** Lets a plugin turn on the group header rows. */
export function registerTableHeaderGroups(
  plugin: object,
  renderer: TableHeaderGroupRenderer,
): void {
  renderers.set(plugin, renderer);
}

/** The group header row renderer a plugin turned on, if one did. */
export function resolveTableHeaderGroups(
  plugins: ReadonlyArray<object>,
): TableHeaderGroupRenderer | undefined {
  for (const plugin of plugins) {
    const renderer = renderers.get(plugin);
    if (renderer != null) {
      return renderer;
    }
  }
  return undefined;
}
