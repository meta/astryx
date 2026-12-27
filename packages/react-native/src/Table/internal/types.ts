// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Table/internal/types.ts
 * @input None (types and the column-width helpers)
 * @output `TableRowData`, `TableColumn`, `TableColumnWidth`, `TableColumnFilter`, `TableSortEntry`, `TableSortState`,
 *   `TableSortDirection`, `TableSortableColumnConfig`, `TableSelection`, `TableRowDescriber`, `TableStackedRenderer`,
 *   `proportional()`, `pixel()`
 * @position Library-defined types the generated Table contract imports (`typeImports`): core's `T[]` rows and
 *   `TableColumn<T>[]` columns cannot be portable records (a row has any keys; `renderCell` returns content).
 *   Reduced from Table.doc.mjs `columns` ({key, header, width?, align?, renderCell?}; `width` is a ColumnWidth made by
 *   `proportional(n, {minWidth})` or `pixel(n)`). Core's source is not vendored, so `align`'s values are the logical
 *   set this library uses everywhere. The sort, filter, selection and stacked-row types are library additions (core
 *   reaches them through web-only plugins: useTableSortable, useTableFiltering, useTableSelection). Table.tsx
 *   re-exports them for callers.
 */
import type * as React from 'react';

/** One data row: a record of any keys (core: `T extends Record<string, unknown>`). */
export type TableRowData = Readonly<Record<string, unknown>>;

/**
 * How wide a column is: a flexible share with a floor, or a fixed width in dp. A fixed width may grow with the text
 * size up to `maxTextScale` times (AstryxKit's `160 * min(scale, 1.3)` for a name column), else it stays as given.
 */
export type TableColumnWidth =
  | {
      readonly kind: 'proportional';
      readonly weight: number;
      readonly minWidth?: number;
    }
  | {
      readonly kind: 'pixel';
      readonly width: number;
      readonly maxTextScale?: number;
    };

export type TableSortDirection = 'ascending' | 'descending';

/** One sort entry (core's `TableSortEntry`): the sort key of a column and its direction. */
export interface TableSortEntry {
  readonly sortKey: string;
  readonly direction: TableSortDirection;
}

/**
 * A Table's sort (core's `TableSortState`): an ordered array of entries, the first the primary sort; an empty array
 * is no sort. This library sorts by the first entry only (multi-sort is a gap).
 */
export type TableSortState = ReadonlyArray<TableSortEntry>;

/** A column's sort configuration (core's `TableSortableColumnConfig`): the sort key when it differs from the column key. */
export interface TableSortableColumnConfig {
  readonly sortKey?: string;
}

/**
 * A column's filter affordance: a funnel beside the heading that opens `content` in a Popover (a sheet on a compact
 * screen), or calls `onPress` when the caller presents its own editor. `isActive` fills the funnel and is spoken.
 */
export interface TableColumnFilter {
  readonly isActive?: boolean;
  /** The editor the funnel opens; omit it to present your own from `onPress`. */
  readonly content?: React.ReactNode;
  readonly onPress?: () => void;
  /** The funnel's spoken name; default "Filter <column>". */
  readonly accessibilityLabel?: string;
}

export interface TableColumn {
  /** The row key whose value the column shows. */
  readonly key: string;
  /** The column heading words; the key when omitted. */
  readonly header?: string;
  /** Omitted: an equal flexible share with the compact floor. */
  readonly width?: TableColumnWidth;
  /** Inline alignment of the heading and the cells. */
  readonly align?: 'start' | 'center' | 'end';
  /** Draws the cell instead of the value's words. */
  readonly renderCell?: (row: TableRowData, index: number) => React.ReactNode;
  /**
   * The heading sorts the column (ascending, descending, then off), reported through `onSortChange`; `{sortKey}` sorts
   * by another key than the column's (core's `sortable`).
   */
  readonly sortable?: boolean | TableSortableColumnConfig;
  /** Orders two rows when this column sorts locally; default: numbers by value, else the cell words by locale. */
  readonly compare?: (a: TableRowData, b: TableRowData) => number;
  /** A filter affordance in the heading. */
  readonly filter?: TableColumnFilter;
  /** Stacked rows: this column's words head the card (default: the first column). */
  readonly isStackedTitle?: boolean;
  /** Stacked rows: leave this column out of the card. */
  readonly isHiddenWhenStacked?: boolean;
}

/**
 * Row selection, core's `UseTableSelectionConfig` (what `useTableSelectionState()` returns as `selectionConfig`):
 * the Table asks these for each row's state and reports presses through `onSelectItem`/`onSelectAll`. Rows are
 * identified by the item itself, so sorting or filtering never moves a selection. Library addition: `mode` —
 * `'multiple'` (default) adds a checkbox column with a select-all heading; `'single'` selects a row when it is pressed.
 */
export interface TableSelection {
  readonly getIsItemSelected: (item: TableRowData) => boolean;
  readonly onSelectItem: (event: {
    item: TableRowData;
    isSelected: boolean;
  }) => void;
  readonly onSelectAll: (event: {isAllSelected: boolean}) => void;
  readonly getIsAllSelected: () => boolean;
  readonly getIsIndeterminate?: () => boolean;
  /** Whether a row offers selection at all (no checkbox otherwise); default every row. */
  readonly getIsItemSelectable?: (item: TableRowData) => boolean;
  /** Whether a row's checkbox is interactive; a disabled row keeps its state. Default every row. */
  readonly getIsItemEnabled?: (item: TableRowData) => boolean;
  /** The row's spoken name on its checkbox ("Select <label>"); default the row's title words. */
  readonly getRowLabel?: (item: TableRowData) => string;
  /** Library addition: single selection by press, no checkbox column. */
  readonly mode?: 'single' | 'multiple';
}

/** How a pressable or selectable row is spoken: its name, its value (the other cells) and the result of pressing. */
export interface TableRowAccessibility {
  readonly label?: string;
  readonly value?: string;
  readonly hint?: string;
}

/** Describes a row for screen readers; default: the first cell's words as the name, the other cells as the value. */
export type TableRowDescriber = (
  row: TableRowData,
  index: number,
) => TableRowAccessibility;

/** Draws one stacked row (below `stackBelow`) instead of the default label: value card. */
export type TableStackedRenderer = (
  row: TableRowData,
  index: number,
) => React.ReactNode;

/** A flexible column of `weight` shares; `minWidth` replaces the proportional floor for this column. */
export function proportional(
  weight: number,
  options: {minWidth?: number} = {},
): TableColumnWidth {
  return options.minWidth === undefined
    ? {kind: 'proportional', weight}
    : {kind: 'proportional', weight, minWidth: options.minWidth};
}

/** A fixed column `width` dp wide; with `maxTextScale` it grows with the text size up to that factor. */
export function pixel(
  width: number,
  options: {maxTextScale?: number} = {},
): TableColumnWidth {
  return options.maxTextScale === undefined
    ? {kind: 'pixel', width}
    : {kind: 'pixel', width, maxTextScale: options.maxTextScale};
}
