// Copyright (c) Meta Platforms, Inc. and affiliates.
import {useState} from 'react';
import type {Meta, StoryObj} from '@storybook/react-vite';
import {
  Button,
  Card,
  HStack,
  Table,
  Text,
  VStack,
  pixel,
  tableAccessibilityGrid,
  useTableColumnsVirtualization,
  useTableHeaderGroups,
  useTableInfiniteScroll,
  useTableRowIndex,
  useTableRowsVirtualization,
  useTableSelection,
  useTableSelectionState,
  useTableStickyColumns,
  type TableColumn,
} from '@astryxdesign/core';
const rows = Array.from({length: 2000}, (_, index) => ({
  id: String(index),
  name: `Product ${index + 1}`,
  status: 'Available',
}));
const meta: Meta = {
  title: 'Core/Table virtualization',
  component: Table,
};
export default meta;
function Example() {
  const virtualization = useTableRowsVirtualization({
    rowHeight: 56,
    initialViewportHeight: 320,
  });
  // The Table scrolls inside the height its parent gives it.
  return (
    <VStack height={320}>
      <Table
        data={rows}
        columns={[
          {key: 'name', header: 'Product'},
          {key: 'status', header: 'Status'},
        ]}
        idKey="id"
        virtualization={virtualization}
        dividers="grid"
        isStriped
      />
    </VStack>
  );
}
export const FixedHeightWindowing: StoryObj = {
  render: () => <Example />,
};

function HoverExample() {
  const virtualization = useTableRowsVirtualization({
    rowHeight: 56,
    initialViewportHeight: 320,
  });
  return (
    <VStack height={320}>
      <Table
        data={rows}
        columns={[
          {key: 'name', header: 'Product'},
          {key: 'status', header: 'Status'},
        ]}
        idKey="id"
        virtualization={virtualization}
        isStriped
        hasHover
      />
    </VStack>
  );
}
/** Windowed rows that are striped and take a hover fill. */
export const StripedHoverWindowing: StoryObj = {
  render: () => <HoverExample />,
};

function InCard() {
  const virtualization = useTableRowsVirtualization({
    rowHeight: 56,
    initialViewportHeight: 400,
  });
  // A 400px Card is the Table's parent; the Table bleeds to its edges.
  return (
    <Card height={400}>
      <Table
        data={rows}
        columns={[
          {key: 'name', header: 'Product'},
          {key: 'status', header: 'Status'},
        ]}
        idKey="id"
        virtualization={virtualization}
      />
    </Card>
  );
}
export const InSizedCard: StoryObj = {
  render: () => <InCard />,
};

function FallbackInCard() {
  const virtualization = useTableRowsVirtualization({
    rowHeight: 56,
    initialViewportHeight: 400,
  });
  // A caller's row offset turns windowing off, so the Table renders every
  // row, in a scroll area inside the Card's 400px.
  return (
    <Card height={400}>
      <Table
        data={rows}
        columns={[
          {key: 'name', header: 'Product'},
          {key: 'status', header: 'Status'},
        ]}
        idKey="id"
        virtualization={virtualization}
        rowIndexStart={1}
      />
    </Card>
  );
}
export const FallbackInSizedCard: StoryObj = {
  render: () => <FallbackInCard />,
};

function FallbackLoading({isInCard}: {isInCard: boolean}) {
  const [count, setCount] = useState(20);
  const [isLoading, setIsLoading] = useState(false);
  const loading = useTableInfiniteScroll({
    hasMore: count < 200,
    isLoading,
    onLoadMore: async () => {
      setIsLoading(true);
      await new Promise(resolve => setTimeout(resolve, 400));
      setCount(previous => previous + 20);
      setIsLoading(false);
    },
  });
  const virtualization = useTableRowsVirtualization({
    rowHeight: 56,
    initialViewportHeight: 400,
  });
  // A row offset falls back to full rendering. The next page loads when the
  // Load more row reaches the browser viewport, inside the Card's scroll area
  // when there is one.
  const table = (
    <Table
      data={rows.slice(0, count)}
      columns={[
        {key: 'name', header: 'Product'},
        {key: 'status', header: 'Status'},
      ]}
      idKey="id"
      virtualization={virtualization}
      rowIndexStart={1}
      plugins={{loading}}
    />
  );
  return isInCard ? <Card height={400}>{table}</Card> : table;
}
export const FallbackLoadingInUnsizedParent: StoryObj = {
  render: () => <FallbackLoading isInCard={false} />,
};
export const FallbackLoadingInSizedCard: StoryObj = {
  render: () => <FallbackLoading isInCard />,
};

type WideRow = Record<string, string> & {id: string};
const wideColumns: TableColumn<WideRow>[] = [
  {key: 'name', header: 'Name', width: pixel(160)},
  ...Array.from({length: 299}, (_, index) => ({
    key: `metric${index + 1}`,
    header: `Metric ${index + 1}`,
    width: pixel(120),
  })),
];
const wideRows: WideRow[] = Array.from({length: 200}, (_, row) => {
  const item: WideRow = {id: String(row), name: `Account ${row + 1}`};
  for (let index = 1; index < 300; index++) {
    item[`metric${index}`] = `${row + 1}.${index}`;
  }
  return item;
});

function ColumnWindowingExample() {
  const virtualization = useTableColumnsVirtualization({
    initialViewportWidth: 900,
  });
  const sticky = useTableStickyColumns<WideRow>({startKeys: ['name']});
  // 300 columns and 200 rows: only the columns near the viewport mount.
  return (
    <VStack width={900}>
      <Table
        aria-label="Account metrics"
        data={wideRows}
        columns={wideColumns}
        idKey="id"
        plugins={{sticky}}
        virtualization={virtualization}
        dividers="grid"
      />
    </VStack>
  );
}
export const ColumnWindowing: StoryObj = {
  render: () => <ColumnWindowingExample />,
};

// Each block of ten metrics shares a group header; the name column has none.
// The last block holds Metric 291 to Metric 299.
function metricBlock(index: number) {
  const first = Math.floor((index - 1) / 10) * 10 + 1;
  const last = Math.min(first + 9, wideColumns.length - 1);
  return {key: `block${first}`, header: `Metrics ${first}-${last}`};
}
const groupedColumns: TableColumn<WideRow>[] = wideColumns.map(
  (column, index) =>
    index === 0 ? column : {...column, headerGroups: [metricBlock(index)]},
);

function ColumnWindowingHeaderGroupsExample({
  isGrid = false,
}: {
  isGrid?: boolean;
}) {
  const virtualization = useTableColumnsVirtualization({
    initialViewportWidth: 900,
  });
  const sticky = useTableStickyColumns<WideRow>({startKeys: ['name']});
  const groups = useTableHeaderGroups<WideRow>();
  // The group header row keeps the column header row's spacers, so a group
  // that scrolls partly out of view shows its header on its mounted part.
  return (
    <VStack width={900}>
      <Table
        aria-label="Account metrics"
        data={wideRows}
        columns={groupedColumns}
        idKey="id"
        plugins={{sticky, groups}}
        virtualization={virtualization}
        accessibility={isGrid ? tableAccessibilityGrid : undefined}
        dividers="grid"
      />
    </VStack>
  );
}
export const ColumnWindowingHeaderGroups: StoryObj = {
  render: () => <ColumnWindowingHeaderGroupsExample />,
};
export const ColumnWindowingHeaderGroupsGrid: StoryObj = {
  render: () => <ColumnWindowingHeaderGroupsExample isGrid />,
};

function ColumnWindowingFocusExample() {
  const virtualization = useTableColumnsVirtualization({
    initialViewportWidth: 900,
  });
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(
    () => new Set(),
  );
  const {selectionConfig} = useTableSelectionState<WideRow>({
    data: wideRows,
    idKey: 'id',
    selectedKeys,
    setSelectedKeys,
  });
  const selection = useTableSelection<WideRow>(selectionConfig);
  const [columns, setColumns] = useState(wideColumns);
  // A focused checkbox stays mounted while its column scrolls away, and
  // column changes keep the first visible column in place.
  return (
    <VStack width={900} gap={2}>
      <HStack gap={2}>
        <Button
          label="Widen the first 40 columns"
          variant="secondary"
          onClick={() =>
            setColumns(current =>
              current.map((column, index) =>
                index < 40 ? {...column, width: pixel(200)} : column,
              ),
            )
          }>
          Widen the first 40 columns
        </Button>
        <Button
          label="Move the first column to the end"
          variant="secondary"
          onClick={() =>
            setColumns(current => [...current.slice(1), current[0]])
          }>
          Move the first column to the end
        </Button>
      </HStack>
      <Table
        aria-label="Selectable account metrics"
        data={wideRows}
        columns={columns}
        idKey="id"
        plugins={{selection}}
        virtualization={virtualization}
        dividers="grid"
      />
    </VStack>
  );
}
export const ColumnWindowingFocus: StoryObj = {
  render: () => <ColumnWindowingFocusExample />,
};

// Each row computes its metric values on read, so 10,000 rows of 300
// columns stay cheap to create.
class LargeRow {
  constructor(
    readonly id: string,
    readonly name: string,
    readonly position: number,
  ) {}
}
for (let index = 1; index < 300; index++) {
  Object.defineProperty(LargeRow.prototype, `metric${index}`, {
    get(this: LargeRow) {
      return `${this.position + 1}.${index}`;
    },
  });
}
const largeRows = Array.from(
  {length: 10000},
  (_, row) =>
    new LargeRow(String(row), `Account ${row + 1}`, row) as unknown as WideRow,
);

function RowsAndColumnsExample() {
  const rowsVirtualization = useTableRowsVirtualization({
    rowHeight: 56,
    initialViewportHeight: 480,
  });
  const columnsVirtualization = useTableColumnsVirtualization({
    initialViewportWidth: 900,
  });
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(
    () => new Set(),
  );
  const {selectionConfig} = useTableSelectionState<WideRow>({
    data: largeRows,
    idKey: 'id',
    selectedKeys,
    setSelectedKeys,
  });
  const selection = useTableSelection<WideRow>(selectionConfig);
  const rowIndex = useTableRowIndex<WideRow>();
  const sticky = useTableStickyColumns<WideRow>({endKeys: ['metric299']});
  // 10,000 rows and 300 columns: only the cells near the viewport mount.
  return (
    <VStack width={900} height={480}>
      <Table
        aria-label="Account metrics by row"
        data={largeRows}
        columns={wideColumns}
        idKey="id"
        plugins={{selection, rowIndex, sticky}}
        virtualization={[rowsVirtualization, columnsVirtualization]}
        dividers="grid"
      />
    </VStack>
  );
}
export const RowsAndColumnsWindowing: StoryObj = {
  render: () => <RowsAndColumnsExample />,
};

type TicketRow = {id: string; name: string; notes: string};
const NOTE =
  'The customer asked for a new delivery date and a copy of the invoice.';
const tickets: TicketRow[] = Array.from({length: 2000}, (_, index) => ({
  id: String(index),
  name: `Ticket ${index + 1}`,
  notes: Array.from({length: index % 5}, () => NOTE).join(' '),
}));
const ticketColumns: TableColumn<TicketRow>[] = [
  {
    key: 'name',
    header: 'Ticket',
    renderCell: row => (
      <VStack>
        <Text weight="bold">{row.name}</Text>
        {Number(row.id) % 3 === 0 && <Text color="secondary">Waiting</Text>}
      </VStack>
    ),
  },
  {key: 'notes', header: 'Notes'},
];
function VariableHeightExample() {
  const virtualization = useTableRowsVirtualization({
    rowHeight: 56,
    initialViewportHeight: 400,
  });
  const rowIndex = useTableRowIndex<TicketRow>();
  // Each row is at least 56px tall and grows with its content.
  return (
    <VStack width={640} height={400}>
      <Table
        aria-label="Tickets"
        data={tickets}
        columns={ticketColumns}
        idKey="id"
        virtualization={virtualization}
        textOverflow="wrap"
        plugins={{rowIndex}}
        dividers="grid"
      />
    </VStack>
  );
}
/** Rows with custom cells and wrapped notes, each at its own height. */
export const VariableHeightWindowing: StoryObj = {
  render: () => <VariableHeightExample />,
};
