// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for Table (rn-library.md section 4; authored by A §1.2: upstream has no components/Table.ts).
// Its contract is the `.contract.ts` beside it. The sort, selection, row-press, stacked-row, sticky-header and
// state props are library additions: core reaches sorting, selection and filtering through web-only plugins
// (useTableSortable, useTableSelection, useTableFiltering) and row activation through its hover card; native iPhone and iPad
// tables draw them by hand, and the Mac's system Table has them built in.
import type {LibraryPropSpec, RNAdditions} from '../contract/additions';

const sortDoc =
  "The sort in effect, core's TableSortState: an array of {sortKey, direction} entries, empty for none (controlled; pair with onSortChange). The first entry sorts (multi-sort is a gap). A column with `sortable` heads a button that cycles ascending, descending, then off, as the web's useTableSortable; the direction mark keeps its room while unsorted so titles do not move. In data mode the rows are sorted here (a column's `compare`, else numbers by value and words by locale with numeric collation; empty cells last) unless isSortedExternally.";
const libraryProps: Record<string, LibraryPropSpec> = {
  sort: {
    type: {kind: 'array', of: {kind: 'named', name: 'TableSortEntry'}},
    optional: true,
    doc: sortDoc,
  },
  defaultSort: {
    type: {kind: 'array', of: {kind: 'named', name: 'TableSortEntry'}},
    optional: true,
    doc: 'The starting sort when uncontrolled (the Table keeps the sort a heading press makes).',
  },
  onSortChange: {
    type: {
      kind: 'fn',
      args: [{kind: 'array', of: {kind: 'named', name: 'TableSortEntry'}}],
    },
    params: ['sort'],
    optional: true,
    doc: 'Called with the next sort state (an empty array when the sort is cleared) when a sortable heading, or the stacked form’s Sort menu, is pressed, as core’s useTableSortable onSortChange. The change is announced to screen readers ("Sort by Amount, sorted descending").',
  },
  isSortedExternally: {
    type: {kind: 'boolean'},
    optional: true,
    doc: 'The rows are already in the sort’s order (the caller, or useTableSort, sorted them): the Table shows the sort and reports presses but leaves the rows as given. Default false.',
  },
  selection: {
    type: {kind: 'named', name: 'TableSelection'},
    optional: true,
    doc: "Row selection: core's useTableSelection config (getIsItemSelected, onSelectItem, onSelectAll, getIsAllSelected, getIsIndeterminate?, getIsItemSelectable?, getIsItemEnabled?, getRowLabel?), which useTableSelectionState() returns as `selectionConfig`; rows are identified by the item, so a selection follows its row through a sort or a filter. `mode`: 'multiple' (default) adds a checkbox column at the start with a select-all heading (checked, mixed or unchecked; rows getIsItemSelectable rules out have no checkbox, getIsItemEnabled false disables one); 'single' selects a row when it is pressed (beside onRowClick), no checkbox column. Selected rows take the muted accent wash and the selected state. A pressable row in a multiple selection carries the checked state and a \"Select row\" accessibility action, since its checkbox is not reachable from the row element.",
  },
  onRowClick: {
    type: {
      kind: 'fn',
      args: [{kind: 'named', name: 'TableRowData'}, {kind: 'number'}],
    },
    params: ['row', 'index'],
    optional: true,
    doc: 'Called when a body row is pressed (data mode; core’s event name, as Item’s onClick). The row becomes one button element (the iOS row fill, the Android ripple): named by rowAccessibility, else the title column’s words with the other word cells as its value, as AstryxKit’s InvoiceLineRow. A cell control inside a pressable row is not reachable; put row actions in onRowClick or a stacked form.',
  },
  rowAccessibility: {
    type: {kind: 'named', name: 'TableRowDescriber'},
    optional: true,
    doc: 'How a pressable or selectable row is spoken: `(row, index) => {label?, value?, hint?}`. Defaults: the title column’s words (the first column, or the one with isStackedTitle), the other word cells joined as the value, no hint.',
  },
  stackBelow: {
    type: {kind: 'number'},
    optional: true,
    doc: 'Below this table width in dp the rows are stacked cards instead of a grid: no header; each row the title column’s words, then a "Header: value" line per other column (renderCell content as the value; isHiddenWhenStacked leaves one out), a checkbox at the start of a multiple selection, pressable as a whole with onRowClick; a Sort menu above when a column sorts (AstryxKit’s DashTable below 480 pt and InvoiceCards). The rows also stack at the large text sizes (the text-size setting at or past the library’s stacking threshold, as toolbars and navigation stack), whatever the width. The whole table stays in flow (no sideways scroll). Omitted: never stacks.',
  },
  renderStackedRow: {
    type: {kind: 'named', name: 'TableStackedRenderer'},
    optional: true,
    doc: 'Draws one stacked row’s card instead of the default label: value lines (the row’s press, selection wash and spoken name stay the Table’s).',
  },
  hasStickyHeader: {
    type: {kind: 'boolean'},
    optional: true,
    doc: 'With maxHeight, the header row stays while the body rows scroll under it (React Native stickyHeaderIndices). Without maxHeight the table has no scroll of its own, so nothing sticks (the page scrolls). Default false.',
  },
  maxHeight: {
    type: {kind: 'number'},
    optional: true,
    doc: 'The table’s greatest height in dp: taller content scrolls vertically inside the table (nested scrolling enabled). Omitted: the rows are laid out in flow and the page scrolls.',
  },
  isLoading: {
    type: {kind: 'boolean'},
    optional: true,
    doc: 'Draws three skeleton rows in place of the body (one busy element named loadingLabel) while the rows load. Data mode. Default false.',
  },
  loadingLabel: {
    type: {kind: 'string'},
    optional: true,
    doc: 'The loading body’s spoken name; default the catalog’s "Loading rows".',
  },
  emptyState: {
    type: {kind: 'content'},
    optional: true,
    doc: 'What the body shows when data is empty and not loading (an EmptyState, isCompact). Omitted: the catalog’s "No rows" line.',
  },
};

export const additions: RNAdditions = {
  name: 'Table',
  /** The table View (role table) around the horizontal scroller; `id`/`isHidden` land on it. */
  baseTarget: 'root',
  slots: {children: 'content', emptyState: 'content'},
  sameMeaning: {
    children:
      'children mode: the TableHeader, TableBody and TableFooter sections, as on the web',
  },
  typeOverrides: {
    /** Core's generic `T[]` (T extends Record<string, unknown>): a row is a record of any keys, defined in library code. */
    data: 'TableRowData[]',
    /** Core's generic `TableColumn<T>[]`: its `renderCell` returns content, which no portable record can declare. */
    columns: 'TableColumn[]',
    /**
     * Core's `(keyof T & string) | ((item: T) => string | number)` mixes kinds and would be web-only (DECISIONS I2).
     * The property-name arm is kept; the function arm is listed in Table's gaps.
     */
    idKey: 'string',
  },
  typeImports: {
    TableRowData: 'Table/internal/types',
    TableColumn: 'Table/internal/types',
    TableSortEntry: 'Table/internal/types',
    TableSelection: 'Table/internal/types',
    TableRowDescriber: 'Table/internal/types',
    TableStackedRenderer: 'Table/internal/types',
  },
  webOnly: {
    rowIndexStart:
      'ARIA row index (aria-rowindex); React Native has no row-position accessibility property',
    rowCount:
      'ARIA row count (aria-rowcount); React Native has no row-count accessibility property',
  },
  divergesFromUpstream: {
    sort: "Core's TableSortState shape (useTableSortable's `sort`), as a Table prop since the web-only plugin pipeline is not portable",
    defaultSort:
      'The uncontrolled form of `sort`. An exception to the controlled-only rule: core’s own examples hold the sort in local state beside the table with nothing else reading it, and a native table that sorts its rows itself needs a starting order without a wrapper component; `onSortChange` still reports every change.',
    onSortChange:
      "The sort's change, where core's plugin keeps it inside the pipeline",
    isSortedExternally:
      'A caller that sorts the rows itself (the twin’s core, useTableSort)',
    selection:
      "Core's useTableSelection config, as a Table prop since the web-only plugin pipeline is not portable; the checkbox column and select-all heading are its shape; `mode: 'single'` is added here",
    onRowClick:
      "Core opens a row's detail card through a web-only hook; here the row is a button that opens the line's details",
    rowAccessibility:
      'A pressable row is one element and needs words (an accessibility label, the other cells as its value, a hint)',
    stackBelow:
      'Native tables stack their rows below 480 pt and at accessibility text sizes; core’s table only scrolls sideways',
    renderStackedRow: 'The stacked form’s custom card',
    hasStickyHeader:
      'A sticky header needs the table to own vertical scrolling, which core leaves to the page',
    maxHeight: 'The table’s own vertical scroll region, for hasStickyHeader',
    isLoading:
      'Core’s plugins draw loading rows; a native table needs the state as a prop',
    loadingLabel: 'The loading body’s spoken name',
    emptyState:
      'Core composes a compact EmptyState for an empty body inside the table; here the caller passes it',
  },
  libraryProps,
};
