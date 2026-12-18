// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "Table",
  displayName: "Table",
  import: "@astryxdesign/react-native",
  group: "Table",
  category: "Table & List",
  keywords: [
    "table",
    "datatable",
    "datagrid",
    "spreadsheet",
    "sorting",
    "virtualized",
    "columns",
    "rows",
    "selection",
    "pinning",
  ],
  usage: {
    description: "Table displays structured data in rows and columns with consistent dimensionality. It supports rich cell content, sorting, selection, pagination, and column management through a composable plugin system. Use Table for data sets with uniform structure; for simpler or inconsistent data, consider a list or card layout instead.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- plugins are web-only (their type is not portable): sorting, selection, filtering and row press are library props in core’s shapes instead (sort/onSortChange with TableSortState, selection with the useTableSelection config, columns[].filter + useTableFilters, onRowClick); the first sort entry sorts (no multi-sort); pagination, column settings and tree data are not offered\n- rows are not virtualized; the header sticks only when the table owns its vertical scroll (maxHeight + hasStickyHeader), not while the page scrolls\n- columns cannot be resized by a drag (a wide-screen affordance AstryxKit gets from the Mac system Table); widths are the columns’ pixel()/proportional() values\n- idKey takes a property name only; the function arm is not offered (it has no portable form)\n- an empty data array draws the catalog’s \"No rows\" line unless the caller passes `emptyState` (the table does not compose EmptyState itself)\n- truncated default cells show no tooltip with the full words\n- children-mode columns are sized from the header cells’ `width` (equal shares without one): no content-based column sizing\n- rowIndexStart and rowCount are web-only: React Native has no row-position accessibility properties\n- React Native 0.88 has no table, row, cell or column-header semantics on either platform: header-row cells are heading elements, and a body or footer row whose cells are all words (or a Badge/StatusDot label) is one element read with each cell’s column name (“Name: Alice Chen, Role: Engineer”). A row with a control in a cell keeps its cells separate (one element would swallow the control), each word cell named with its column. Other non-word content adds nothing to the row’s name, and no row or column position (“row 2 of 5”) is read.\n\nNative additions: stacked rows.",
    bestPractices: [
      {
        guidance: true,
        description: "Use density and divider variants to match the information density and scanning needs of your data.",
      },
      {
        guidance: true,
        description: "Compose rich cell content with Astryx components like Badge, StatusDot, and Avatar via renderCell.",
      },
      {
        guidance: true,
        description: "In children mode, put every row inside TableHeader, TableBody, or TableFooter.",
      },
      {
        guidance: true,
        description: "Omit width for equal flexible columns with a compact 60 dp readability floor. Give one column its own floor with proportional(1, {minWidth}), weight columns with proportional(n), and fix widths with pixel(); the Table scroll region activates when the combined floors no longer fit.",
      },
      {
        guidance: true,
        description: "Use the data-driven API from React Server Components: proportional(), pixel(), and column definitions without function props are server-safe. Columns using renderCell (or any function prop) need the table wrapped in a \"use client\" component, since functions cannot cross the server-client boundary.",
      },
      {
        guidance: false,
        description: "Use a table for data without consistent columns. Use a list or card layout for heterogeneous content.",
      },
      {
        guidance: false,
        description: "Enable every plugin at once. Add only the features your use case requires to keep the interface focused.",
      },
      {
        guidance: false,
        description: "Rely on the 60 dp omitted-width floor when a text-heavy column needs more room; set proportional(1, {minWidth}) on that column instead.",
      },
    ],
  },
  props: [
    {
      name: "data",
      type: "ReadonlyArray<TableRowData>",
      description: "Array of data items to render as rows. T must extend Record<string, unknown> (use `interface MyRow extends Record<string, unknown>` for custom types).",
    },
    {
      name: "columns",
      type: "ReadonlyArray<TableColumn>",
      description: "Column definitions: each column has {key, header, width?, align?, renderCell?}. The `header` field sets the column heading text. If omitted, columns are auto-generated from data object keys. The `width` field is typed as `ColumnWidth` (not a number); use `proportional(n)` or `pixel(n)` helpers, which the library exports. Omitting `width` keeps an equal flexible share with a compact 60 dp readability floor. To give one column a different floor, set `width: proportional(1, {minWidth: 80})`; its `minWidth` replaces the 60 dp floor for that column. Example: `width: pixel(120)` for 120 dp fixed, `width: proportional(1)` for a flexible column with a 120 dp default minimum.",
    },
    {
      name: "idKey",
      type: "string",
      description: "Canonical row identity: a property name projects valid strings and finite numbers to strings; a function retains string/number type. Optional legacy tables fall back to index. Virtualization requires explicit unique valid keys.",
    },
    {
      name: "density",
      type: "'compact' | 'balanced' | 'spacious'",
      description: "Row density controlling cell padding and font size.",
      default: "'balanced'",
    },
    {
      name: "dividers",
      type: "'rows' | 'columns' | 'grid' | 'none'",
      description: "Divider style rendered between cells.",
      default: "'rows'",
    },
    {
      name: "isStriped",
      type: "boolean",
      description: "Applies a background wash to even-numbered rows.",
      default: "false",
    },
    {
      name: "hasHover",
      type: "boolean",
      description: "Applies a highlight background to the row under a pointer; touch screens have no such state.",
      default: "false",
    },
    {
      name: "verticalAlign",
      type: "'middle' | 'top' | 'bottom'",
      description: "Vertical alignment for body row cells.",
      default: "'middle'",
    },
    {
      name: "textOverflow",
      type: "'wrap' | 'truncate'",
      description: "How body cell text behaves when it exceeds the column width. 'wrap' lets text wrap and the row grow taller; 'truncate' clips with an ellipsis (default-rendered cells show a tooltip when truncated). Header cells always truncate.",
      default: "'wrap'",
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "Children mode: compose the table yourself from TableHeader / TableBody / TableFooter, each holding TableRow and TableCell, instead of using data-driven rendering. The sections are yours to supply.",
    },
    {
      name: "sort",
      type: "ReadonlyArray<TableSortEntry>",
      description: "The sort in effect, core's TableSortState: an array of {sortKey, direction} entries, empty for none (controlled; pair with onSortChange). The first entry sorts (multi-sort is a gap). A column with `sortable` heads a button that cycles ascending, descending, then off, as the web's useTableSortable; the direction mark keeps its room while unsorted so titles do not move. In data mode the rows are sorted here (a column's `compare`, else numbers by value and words by locale with numeric collation; empty cells last) unless isSortedExternally.",
    },
    {
      name: "defaultSort",
      type: "ReadonlyArray<TableSortEntry>",
      description: "The starting sort when uncontrolled (the Table keeps the sort a heading press makes).",
    },
    {
      name: "onSortChange",
      type: "(sort: ReadonlyArray<TableSortEntry>) => void",
      description: "Called with the next sort state (an empty array when the sort is cleared) when a sortable heading, or the stacked form’s Sort menu, is pressed, as core’s useTableSortable onSortChange. The change is announced to screen readers (\"Sort by Amount, sorted descending\").",
    },
    {
      name: "isSortedExternally",
      type: "boolean",
      description: "The rows are already in the sort’s order (the caller, or useTableSort, sorted them): the Table shows the sort and reports presses but leaves the rows as given. Default false.",
    },
    {
      name: "selection",
      type: "TableSelection",
      description: "Row selection: core's useTableSelection config (getIsItemSelected, onSelectItem, onSelectAll, getIsAllSelected, getIsIndeterminate?, getIsItemSelectable?, getIsItemEnabled?, getRowLabel?), which useTableSelectionState() returns as `selectionConfig`; rows are identified by the item, so a selection follows its row through a sort or a filter. `mode`: 'multiple' (default) adds a checkbox column at the start with a select-all heading (checked, mixed or unchecked; rows getIsItemSelectable rules out have no checkbox, getIsItemEnabled false disables one); 'single' selects a row when it is pressed (beside onRowClick), no checkbox column. Selected rows take the muted accent wash and the selected state. A pressable row in a multiple selection carries the checked state and a \"Select row\" accessibility action, since its checkbox is not reachable from the row element.",
    },
    {
      name: "onRowClick",
      type: "(row: TableRowData, index: number) => void",
      description: "Called when a body row is pressed (data mode; core’s event name, as Item’s onClick). The row becomes one button element (the iOS row fill, the Android ripple): named by rowAccessibility, else the title column’s words with the other word cells as its value, as AstryxKit’s InvoiceLineRow. A cell control inside a pressable row is not reachable; put row actions in onRowClick or a stacked form.",
    },
    {
      name: "rowAccessibility",
      type: "TableRowDescriber",
      description: "How a pressable or selectable row is spoken: `(row, index) => {label?, value?, hint?}`. Defaults: the title column’s words (the first column, or the one with isStackedTitle), the other word cells joined as the value, no hint.",
    },
    {
      name: "stackBelow",
      type: "number",
      description: "Below this table width in dp the rows are stacked cards instead of a grid: no header; each row the title column’s words, then a \"Header: value\" line per other column (renderCell content as the value; isHiddenWhenStacked leaves one out), a checkbox at the start of a multiple selection, pressable as a whole with onRowClick; a Sort menu above when a column sorts (AstryxKit’s DashTable below 480 pt and InvoiceCards). The rows also stack at the large text sizes (the text-size setting at or past the library’s stacking threshold, as toolbars and navigation stack), whatever the width. The whole table stays in flow (no sideways scroll). Omitted: never stacks.",
    },
    {
      name: "renderStackedRow",
      type: "TableStackedRenderer",
      description: "Draws one stacked row’s card instead of the default label: value lines (the row’s press, selection wash and spoken name stay the Table’s).",
    },
    {
      name: "hasStickyHeader",
      type: "boolean",
      description: "With maxHeight, the header row stays while the body rows scroll under it (React Native stickyHeaderIndices). Without maxHeight the table has no scroll of its own, so nothing sticks (the page scrolls). Default false.",
    },
    {
      name: "maxHeight",
      type: "number",
      description: "The table’s greatest height in dp: taller content scrolls vertically inside the table (nested scrolling enabled). Omitted: the rows are laid out in flow and the page scrolls.",
    },
    {
      name: "isLoading",
      type: "boolean",
      description: "Draws three skeleton rows in place of the body (one busy element named loadingLabel) while the rows load. Data mode. Default false.",
    },
    {
      name: "loadingLabel",
      type: "string",
      description: "The loading body’s spoken name; default the catalog’s \"Loading rows\".",
    },
    {
      name: "emptyState",
      type: "React.ReactNode",
      description: "What the body shows when data is empty and not loading (an EmptyState, isCompact). Omitted: the catalog’s \"No rows\" line.",
    },
  ],
  examples: [
    {
      label: "Widths, alignment and rich cells",
      code: `
import {Table} from '@astryxdesign/react-native';

<Table
  data={SAMPLE_PEOPLE}
  idKey="id"
  isStriped
  columns={[
    {
      key: "name",
      header: "Name",
      width: {kind: "proportional", weight: 2, minWidth: 104},
    },
    {
      key: "status",
      header: "Status",
      width: {kind: "proportional", weight: 1, minWidth: 96},
      renderCell,
    },
    {
      key: "tickets",
      header: "Open",
      width: {kind: "pixel", width: 88},
      align: "end",
      renderCell,
    },
  ]}
/>
`,
    },
    {
      label: "Wider than the screen",
      code: `
import {Table} from '@astryxdesign/react-native';

<Table
  data={WIDE_DATA}
  columns={WIDE_COLUMNS}
  idKey="id"
  textOverflow="truncate"
/>
`,
    },
    {
      label: "Sortable headings",
      code: `
import {Table} from '@astryxdesign/react-native';

<Table
  data={LINE_ROWS}
  idKey="id"
  columns={LINE_COLUMNS}
  textOverflow="truncate"
  sort={[{sortKey: "amount", direction: "descending"}]}
  onSortChange={setSort}
/>
`,
    },
    {
      label: "Pressable rows",
      code: `
import {Table, Text, VStack} from '@astryxdesign/react-native';

<VStack
  gap={2}
>
  <Table
    data={LINE_ROWS}
    idKey="id"
    columns={LINE_COLUMNS}
    textOverflow="truncate"
    onRowClick={handleRowClick}
    rowAccessibility={rowAccessibility}
  />
  <Text type="supporting" color="secondary">
    Press a row.
  </Text>
</VStack>
`,
    },
    {
      label: "Selection with a toolbar",
      code: `
import {Button, Table, TableSelectionToolbar, VStack} from '@astryxdesign/react-native';

<VStack
  gap={2}
>
  <TableSelectionToolbar
    selection={{
      selectedKeys: ["bob"],
      selectedCount: 1,
      hasSelection: true,
      clearSelection,
    }}
    startContent={
      <Button
        label="Archive"
        size="sm"
        variant="secondary"
        onClick={handleClick}
      />
    }
  />
  <Table
    data={LINE_ROWS}
    idKey="id"
    columns={[
      {key: "name", header: "Name", sortable: true},
      {key: "role", header: "Role", sortable: true},
      {key: "status", header: "Status"},
      {
        key: "tickets",
        header: "Open",
        align: "end",
        sortable: true,
      },
    ]}
    selection={{
      getIsItemSelected,
      onSelectItem: handleSelectItem,
      onSelectAll: handleSelectAll,
      getIsAllSelected,
      getIsIndeterminate,
      getIsItemSelectable,
      getIsItemEnabled,
      mode: "multiple",
    }}
  />
</VStack>
`,
    },
    {
      label: "Stacked rows on a narrow table",
      code: `
import {Table} from '@astryxdesign/react-native';

<Table
  data={LINE_ROWS}
  idKey="id"
  columns={LINE_COLUMNS}
  stackBelow={10000}
  defaultSort={[{sortKey: "amount", direction: "descending"}]}
  onRowClick={handleRowClick}
/>
`,
    },
    {
      label: "Sticky header in a bounded table",
      code: `
import {Table} from '@astryxdesign/react-native';

<Table data={FIFTY_ROWS} isStriped maxHeight={240} hasStickyHeader />
`,
    },
    {
      label: "Loading and empty",
      code: `
import {EmptyState, Table} from '@astryxdesign/react-native';

<Table
  data={[]}
  columns={[
    {key: "name", header: "Name", sortable: true},
    {key: "role", header: "Role", sortable: true},
    {key: "status", header: "Status"},
    {key: "tickets", header: "Open", align: "end", sortable: true},
  ]}
  emptyState={<EmptyState title="No people yet" description="Invite someone to see them here." icon="users" isCompact />}
/>
`,
    },
    {
      label: "Composed with column widths and sorting",
      code: `
import {Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow} from '@astryxdesign/react-native';

<Table
  sort={[]}
  onSortChange={setSort}
  isSortedExternally
>
  <TableHeader>
    <TableRow>
      <TableHeaderCell
        width={{kind: "proportional", weight: 1, minWidth: 150}}
        sortKey="item"
      >
        Item
      </TableHeaderCell>
      <TableHeaderCell
        width={{kind: "pixel", width: 72}}
        align="end"
        sortKey="qty"
      >
        Qty
      </TableHeaderCell>
      <TableHeaderCell
        width={{kind: "pixel", width: 104}}
        align="end"
      >
        Price
      </TableHeaderCell>
    </TableRow>
  </TableHeader>
  <TableBody>
    <TableRow>
      <TableCell>Notebook</TableCell>
      <TableCell>{2}</TableCell>
      <TableCell>$8.00</TableCell>
    </TableRow>
    <TableRow>
      <TableCell>Pens</TableCell>
      <TableCell>{10}</TableCell>
      <TableCell>$4.50</TableCell>
    </TableRow>
    <TableRow>
      <TableCell>Stapler</TableCell>
      <TableCell>{1}</TableCell>
      <TableCell>$12.00</TableCell>
    </TableRow>
  </TableBody>
</Table>
`,
    },
    {
      label: "Composed from parts",
      code: `
import {Table, TableBody, TableCell, TableFooter, TableHeader, TableHeaderCell, TableRow} from '@astryxdesign/react-native';

<Table>
  <TableHeader>
    <TableRow>
      <TableHeaderCell>Item</TableHeaderCell>
      <TableHeaderCell>Qty</TableHeaderCell>
      <TableHeaderCell>Price</TableHeaderCell>
    </TableRow>
  </TableHeader>
  <TableBody>
    <TableRow>
      <TableCell>Notebook</TableCell>
      <TableCell>2</TableCell>
      <TableCell>$8.00</TableCell>
    </TableRow>
    <TableRow>
      <TableCell>Pens</TableCell>
      <TableCell>10</TableCell>
      <TableCell>$4.50</TableCell>
    </TableRow>
  </TableBody>
  <TableFooter>
    <TableRow>
      <TableCell>Total</TableCell>
      <TableCell>12</TableCell>
      <TableCell>$12.50</TableCell>
    </TableRow>
  </TableFooter>
</Table>
`,
    },
  ],
};
