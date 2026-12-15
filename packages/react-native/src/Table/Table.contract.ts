// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Table/Table.doc.mjs) with this library's additions (./Table.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   virtualization (a union of different kinds has no Swift or Kotlin form)
//   plugins (unsupported type "Record<string, TablePlugin<T>>")
//   rowIndexStart (ARIA row index (aria-rowindex); React Native has no row-position accessibility property)
//   rowCount (ARIA row count (aria-rowcount); React Native has no row-count accessibility property)
//   xstyle (web styling input)
// diverges from upstream:
//   sort (Core's TableSortState shape (useTableSortable's `sort`), as a Table prop since the web-only plugin pipeline is not portable)
//   defaultSort (The uncontrolled form of `sort`. An exception to the controlled-only rule: core’s own examples hold the sort in local state beside the table with nothing else reading it, and a native table that sorts its rows itself needs a starting order without a wrapper component; `onSortChange` still reports every change.)
//   onSortChange (The sort's change, where core's plugin keeps it inside the pipeline)
//   isSortedExternally (A caller that sorts the rows itself (the twin’s core, useTableSort))
//   selection (Core's useTableSelection config, as a Table prop since the web-only plugin pipeline is not portable; the checkbox column and select-all heading are its shape; `mode: 'single'` is added here)
//   onRowClick (Core opens a row's detail card through a web-only hook; here the row is a button that opens the line's details)
//   rowAccessibility (A pressable row is one element and needs words (an accessibility label, the other cells as its value, a hint))
//   stackBelow (Native tables stack their rows below 480 pt and at accessibility text sizes; core’s table only scrolls sideways)
//   renderStackedRow (The stacked form’s custom card)
//   hasStickyHeader (A sticky header needs the table to own vertical scrolling, which core leaves to the page)
//   maxHeight (The table’s own vertical scroll region, for hasStickyHeader)
//   isLoading (Core’s plugins draw loading rows; a native table needs the state as a prop)
//   loadingLabel (The loading body’s spoken name)
//   emptyState (Core composes a compact EmptyState for an empty body inside the table; here the caller passes it)
// library additions (core does not document them; offered on iOS and Android): sort, defaultSort, onSortChange, isSortedExternally, selection, onRowClick, rowAccessibility, stackBelow, renderStackedRow, hasStickyHeader, maxHeight, isLoading, loadingLabel, emptyState
// type overrides:
//   data (doc type replaced by `TableRowData[]`, DECISIONS A5)
//   columns (doc type replaced by `TableColumn[]`, DECISIONS A5)
//   idKey (doc type replaced by `string`, DECISIONS A5)
// checkContract warnings: none
// library types, imported:
//   TableRowData (src/Table/internal/types)
//   TableColumn (src/Table/internal/types)
//   TableSortEntry (src/Table/internal/types)
//   TableSelection (src/Table/internal/types)
//   TableRowDescriber (src/Table/internal/types)
//   TableStackedRenderer (src/Table/internal/types)
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
import type {
  TableColumn,
  TableRowData,
  TableRowDescriber,
  TableSelection,
  TableSortEntry,
  TableStackedRenderer,
} from '../Table/internal/types';

/** Table core contract: shared by iOS and Android. */
export interface TableCoreProps extends AstryxSharedBaseProps {
  /** Array of data items to render as rows. T must extend Record<string, unknown> (use `interface MyRow extends Record<string, unknown>` for custom types). */
  data?: ReadonlyArray<TableRowData>;
  /** Column definitions: each column has {key, header, width?, align?, renderCell?}. The `header` field sets the column heading text. If omitted, columns are auto-generated from data object keys. The `width` field is typed as `ColumnWidth` (not a number); use `proportional(n)` or `pixel(n)` helpers imported from `@astryxdesign/core/Table`. Omitting `width` keeps an equal flexible share with a compact 60px readability floor. To give one column a different floor, set `width: proportional(1, {minWidth: 80})`; its `minWidth` replaces the 60px floor for that column. Example: `width: pixel(120)` for 120px fixed, `width: proportional(1)` for a flexible column with a 120px default minimum. */
  columns?: ReadonlyArray<TableColumn>;
  /** Canonical row identity: a property name projects valid strings and finite numbers to strings; a function retains string/number type. Optional legacy tables fall back to index. Virtualization requires explicit unique valid keys. */
  idKey?: string;
  /** Row density controlling cell padding and font size. */
  density?: 'compact' | 'balanced' | 'spacious';
  /** Divider style rendered between cells. */
  dividers?: 'rows' | 'columns' | 'grid' | 'none';
  /** Applies a background wash to even-numbered rows. */
  isStriped?: boolean;
  /** Applies a hover highlight background to rows on pointer devices. */
  hasHover?: boolean;
  /** Vertical alignment for body row cells. Controls `vertical-align` on the `<td>` elements. */
  verticalAlign?: 'middle' | 'top' | 'bottom';
  /** How body cell text behaves when it exceeds the column width. 'wrap' lets text wrap and the row grow taller; 'truncate' clips with an ellipsis (default-rendered cells show a tooltip on hover when truncated). Header cells always truncate. */
  textOverflow?: 'wrap' | 'truncate';
  /** Children mode: compose the table yourself from TableHeader / TableBody / TableFooter, each holding TableRow and TableCell, instead of using data-driven rendering. The children are passed straight to the <table>, so the section is yours to supply. A TableRow placed directly in Table emits <table><tr>, which is invalid HTML and mismatches on hydration (the parser inserts an implied <tbody> for server-rendered markup; React does not on the client). Data-driven mode renders the sections for you. */
  children?: React.ReactNode;
  /** The sort in effect, core's TableSortState: an array of {sortKey, direction} entries, empty for none (controlled; pair with onSortChange). The first entry sorts (multi-sort is a gap). A column with `sortable` heads a button that cycles ascending, descending, then off, as the web's useTableSortable; the direction mark keeps its room while unsorted so titles do not move. In data mode the rows are sorted here (a column's `compare`, else numbers by value and words by locale with numeric collation; empty cells last) unless isSortedExternally. */
  sort?: ReadonlyArray<TableSortEntry>;
  /** The starting sort when uncontrolled (the Table keeps the sort a heading press makes). */
  defaultSort?: ReadonlyArray<TableSortEntry>;
  /** Called with the next sort state (an empty array when the sort is cleared) when a sortable heading, or the stacked form’s Sort menu, is pressed, as core’s useTableSortable onSortChange. The change is announced to screen readers ("Sort by Amount, sorted descending"). */
  onSortChange?: (sort: ReadonlyArray<TableSortEntry>) => void;
  /** The rows are already in the sort’s order (the caller, or useTableSort, sorted them): the Table shows the sort and reports presses but leaves the rows as given. Default false. */
  isSortedExternally?: boolean;
  /** Row selection: core's useTableSelection config (getIsItemSelected, onSelectItem, onSelectAll, getIsAllSelected, getIsIndeterminate?, getIsItemSelectable?, getIsItemEnabled?, getRowLabel?), which useTableSelectionState() returns as `selectionConfig`; rows are identified by the item, so a selection follows its row through a sort or a filter. `mode`: 'multiple' (default) adds a checkbox column at the start with a select-all heading (checked, mixed or unchecked; rows getIsItemSelectable rules out have no checkbox, getIsItemEnabled false disables one); 'single' selects a row when it is pressed (beside onRowClick), no checkbox column. Selected rows take the muted accent wash and the selected state. A pressable row in a multiple selection carries the checked state and a "Select row" accessibility action, since its checkbox is not reachable from the row element. */
  selection?: TableSelection;
  /** Called when a body row is pressed (data mode; core’s event name, as Item’s onClick). The row becomes one button element (the iOS row fill, the Android ripple): named by rowAccessibility, else the title column’s words with the other word cells as its value, as AstryxKit’s InvoiceLineRow. A cell control inside a pressable row is not reachable; put row actions in onRowClick or a stacked form. */
  onRowClick?: (row: TableRowData, index: number) => void;
  /** How a pressable or selectable row is spoken: `(row, index) => {label?, value?, hint?}`. Defaults: the title column’s words (the first column, or the one with isStackedTitle), the other word cells joined as the value, no hint. */
  rowAccessibility?: TableRowDescriber;
  /** Below this table width in dp the rows are stacked cards instead of a grid: no header; each row the title column’s words, then a "Header: value" line per other column (renderCell content as the value; isHiddenWhenStacked leaves one out), a checkbox at the start of a multiple selection, pressable as a whole with onRowClick; a Sort menu above when a column sorts (AstryxKit’s DashTable below 480 pt and InvoiceCards). The rows also stack at the large text sizes (the text-size setting at or past the library’s stacking threshold, as toolbars and navigation stack), whatever the width. The whole table stays in flow (no sideways scroll). Omitted: never stacks. */
  stackBelow?: number;
  /** Draws one stacked row’s card instead of the default label: value lines (the row’s press, selection wash and spoken name stay the Table’s). */
  renderStackedRow?: TableStackedRenderer;
  /** With maxHeight, the header row stays while the body rows scroll under it (React Native stickyHeaderIndices). Without maxHeight the table has no scroll of its own, so nothing sticks (the page scrolls). Default false. */
  hasStickyHeader?: boolean;
  /** The table’s greatest height in dp: taller content scrolls vertically inside the table (nested scrolling enabled). Omitted: the rows are laid out in flow and the page scrolls. */
  maxHeight?: number;
  /** Draws three skeleton rows in place of the body (one busy element named loadingLabel) while the rows load. Data mode. Default false. */
  isLoading?: boolean;
  /** The loading body’s spoken name; default the catalog’s "Loading rows". */
  loadingLabel?: string;
  /** What the body shows when data is empty and not loading (an EmptyState, isCompact). Omitted: the catalog’s "No rows" line. */
  emptyState?: React.ReactNode;
}

export const TABLE_CONTRACT: ContractData = {
  name: 'Table',
  baseTarget: 'root',
  core: {
    data: {kind: 'array', required: false},
    columns: {kind: 'array', required: false},
    idKey: {kind: 'string', required: false},
    density: {
      kind: 'enum',
      required: false,
      values: ['compact', 'balanced', 'spacious'],
      default: 'balanced',
    },
    dividers: {
      kind: 'enum',
      required: false,
      values: ['rows', 'columns', 'grid', 'none'],
      default: 'rows',
    },
    isStriped: {kind: 'boolean', required: false, default: false},
    hasHover: {kind: 'boolean', required: false, default: false},
    verticalAlign: {
      kind: 'enum',
      required: false,
      values: ['middle', 'top', 'bottom'],
      default: 'middle',
    },
    textOverflow: {
      kind: 'enum',
      required: false,
      values: ['wrap', 'truncate'],
      default: 'wrap',
    },
    children: {kind: 'content', required: false},
    sort: {kind: 'array', required: false},
    defaultSort: {kind: 'array', required: false},
    onSortChange: {kind: 'fn', required: false},
    isSortedExternally: {kind: 'boolean', required: false},
    selection: {kind: 'named', required: false},
    onRowClick: {kind: 'fn', required: false},
    rowAccessibility: {kind: 'named', required: false},
    stackBelow: {kind: 'number', required: false},
    renderStackedRow: {kind: 'named', required: false},
    hasStickyHeader: {kind: 'boolean', required: false},
    maxHeight: {kind: 'number', required: false},
    isLoading: {kind: 'boolean', required: false},
    loadingLabel: {kind: 'string', required: false},
    emptyState: {kind: 'content', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['virtualization', 'plugins', 'rowIndexStart', 'rowCount', 'xstyle'],
  divergesFromUpstream: [
    'sort',
    'defaultSort',
    'onSortChange',
    'isSortedExternally',
    'selection',
    'onRowClick',
    'rowAccessibility',
    'stackBelow',
    'renderStackedRow',
    'hasStickyHeader',
    'maxHeight',
    'isLoading',
    'loadingLabel',
    'emptyState',
  ],
  typeOverrides: ['data', 'columns', 'idKey'],
};
