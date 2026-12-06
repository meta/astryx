// Copyright (c) Meta Platforms, Inc. and affiliates.

import {useState} from 'react';
import type {Meta, StoryObj} from '@storybook/react';
import {
  Table,
  pixel,
  useTableRowsVirtualization,
  useTableSelection,
  useTableStickyColumns,
  type TableColumn,
} from '@astryxdesign/core/Table';
import {VStack} from '@astryxdesign/core/Layout';
import {
  useTableHeatmapColumns,
  type TableHeatmapColumn,
} from '@astryxdesign/lab';

interface Region extends Record<string, unknown> {
  id: string;
  region: string;
  jan: number;
  feb: number;
  mar: number;
  apr: number | null;
}

const regions: Region[] = [
  {id: 'n', region: 'North', jan: 12, feb: 18, mar: 25, apr: 31},
  {id: 's', region: 'South', jan: 41, feb: 38, mar: 44, apr: 52},
  {id: 'e', region: 'East', jan: 63, feb: 70, mar: 58, apr: null},
  {id: 'w', region: 'West', jan: 80, feb: 86, mar: 91, apr: 95},
  {id: 'c', region: 'Central', jan: 5, feb: 9, mar: 14, apr: 22},
];

const columns: TableColumn<Region>[] = [
  {key: 'region', header: 'Region', width: pixel(140)},
  {key: 'jan', header: 'Jan', width: pixel(96), align: 'end'},
  {key: 'feb', header: 'Feb', width: pixel(96), align: 'end'},
  {key: 'mar', header: 'Mar', width: pixel(96), align: 'end'},
  {key: 'apr', header: 'Apr', width: pixel(96), align: 'end'},
];

const MONTHS: Record<string, TableHeatmapColumn<Region>> = {
  jan: {domain: [0, 100]},
  feb: {domain: [0, 100]},
  mar: {domain: [0, 100]},
  apr: {domain: [0, 100]},
};

const meta: Meta = {
  title: 'Lab/TableHeatmapColumns',
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj;

/**
 * Four months on one 0–100 domain. April's missing East value stays
 * unpainted.
 */
export const Default: Story = {
  render: function Render() {
    const heatmap = useTableHeatmapColumns({data: regions, columns: MONTHS});
    return (
      <Table
        data={regions}
        columns={columns}
        idKey="id"
        aria-label="Monthly sales by region"
        plugins={{heatmap}}
      />
    );
  },
};

const RAMPS = [
  'blue',
  'gray',
  'orange',
  'pink',
  'purple',
  'red',
  'shamrock',
  'teal',
  'yellow',
] as const;

interface Band extends Record<string, unknown> {
  id: number;
  band: string;
  value: number;
}

const bands: Band[] = [1, 2, 3, 4, 5].map(band => ({
  id: band,
  band: `Band ${band}`,
  value: band,
}));

const rampColumns: TableColumn<Band>[] = [
  {key: 'band', header: 'Band', width: pixel(96)},
  ...RAMPS.map(ramp => ({
    key: ramp,
    header: ramp,
    width: pixel(88),
    align: 'end' as const,
    renderCell: (row: Band) => row.value,
  })),
];

const RAMP_COLUMNS: Record<
  string,
  TableHeatmapColumn<Band>
> = Object.fromEntries(
  RAMPS.map(ramp => [
    ramp,
    {ramp, domain: [0, 5], getValue: (row: Band) => row.value - 0.5},
  ]),
);

/** Every band of every ramp, with the text colour each band takes. */
export const Ramps: Story = {
  render: function Render() {
    const heatmap = useTableHeatmapColumns({
      data: bands,
      columns: RAMP_COLUMNS,
    });
    return (
      <Table
        data={bands}
        columns={rampColumns}
        idKey="id"
        aria-label="Heatmap ramps"
        plugins={{heatmap}}
      />
    );
  },
};

/**
 * A pinned heat column and row selection together. Selected rows keep their
 * band colours in the scrolling heat cells.
 */
export const PinnedAndSelected: Story = {
  render: function Render() {
    const [selected, setSelected] = useState<ReadonlySet<string>>(
      () => new Set(['w']),
    );
    const heatmap = useTableHeatmapColumns({data: regions, columns: MONTHS});
    const sticky = useTableStickyColumns<Region>({
      startKeys: ['region'],
      endKeys: ['apr'],
    });
    const selection = useTableSelection<Region>({
      getIsItemSelected: row => selected.has(row.id),
      onSelectItem: ({item, isSelected}) =>
        setSelected(current => {
          const next = new Set(current);
          if (isSelected) {
            next.add(item.id);
          } else {
            next.delete(item.id);
          }
          return next;
        }),
      onSelectAll: ({isAllSelected}) =>
        setSelected(
          isAllSelected ? new Set(regions.map(row => row.id)) : new Set(),
        ),
      getIsAllSelected: () => selected.size === regions.length,
      getIsIndeterminate: () =>
        selected.size > 0 && selected.size < regions.length,
    });
    return (
      <div style={{maxWidth: 420}}>
        <Table
          data={regions}
          columns={columns}
          idKey="id"
          aria-label="Monthly sales by region"
          plugins={{selection, sticky, heatmap}}
        />
      </div>
    );
  },
};

interface Store extends Record<string, unknown> {
  id: string;
  store: string;
  sales: number;
}

const stores: Store[] = Array.from({length: 1000}, (_, index) => ({
  id: String(index),
  store: `Store ${index + 1}`,
  sales: (index * 37) % 101,
}));

const storeColumns: TableColumn<Store>[] = [
  {key: 'store', header: 'Store', width: pixel(160)},
  {key: 'sales', header: 'Sales', width: pixel(120), align: 'end'},
];

const SALES: Record<string, TableHeatmapColumn<Store>> = {sales: {}};

/**
 * 1,000 rows with row windowing, so cells truncate their text. The scale runs
 * over every row, not only the mounted ones.
 */
export const Windowed: Story = {
  render: function Render() {
    const heatmap = useTableHeatmapColumns({data: stores, columns: SALES});
    const virtualization = useTableRowsVirtualization({
      rowHeight: 40,
      initialViewportHeight: 320,
    });
    return (
      <VStack height={320} width={320}>
        <Table
          data={stores}
          columns={storeColumns}
          idKey="id"
          aria-label="Sales by store"
          plugins={{heatmap}}
          virtualization={virtualization}
        />
      </VStack>
    );
  },
};
