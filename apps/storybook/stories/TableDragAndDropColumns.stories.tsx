// Copyright (c) Meta Platforms, Inc. and affiliates.

import {useMemo, useState, type Key} from 'react';
import type {Meta, StoryObj} from '@storybook/react';
import {createReorderable} from '@astryxdesign/core';
import {
  Table,
  pixel,
  useTableColumnSettings,
  useTableColumnSettingsState,
  useTableColumnsVirtualization,
  useTableSelection,
  useTableStickyColumns,
  type TableColumn,
} from '@astryxdesign/core/Table';
import {VStack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';
import {useTableDragAndDropColumns} from '@astryxdesign/lab';

interface Task extends Record<string, unknown> {
  id: string;
  title: string;
  owner: string;
  status: string;
  due: string;
  points: number;
}

const TASKS: Task[] = [
  {
    id: 't1',
    title: 'Draft the release notes',
    owner: 'Ava Chen',
    status: 'Open',
    due: 'Mon',
    points: 3,
  },
  {
    id: 't2',
    title: 'Review the theme tokens',
    owner: 'Liam Park',
    status: 'Open',
    due: 'Tue',
    points: 5,
  },
  {
    id: 't3',
    title: 'Check the empty states',
    owner: 'Zoe Vega',
    status: 'Done',
    due: 'Wed',
    points: 2,
  },
  {
    id: 't4',
    title: 'Record the demo',
    owner: 'Max Ross',
    status: 'Open',
    due: 'Thu',
    points: 8,
  },
];

const COLUMNS: TableColumn<Task>[] = [
  {key: 'title', header: 'Task', width: pixel(240)},
  {key: 'owner', header: 'Owner', width: pixel(160)},
  {key: 'status', header: 'Status', width: pixel(120)},
  {key: 'due', header: 'Due', width: pixel(120)},
  {key: 'points', header: 'Points', width: pixel(120), align: 'end'},
];

function moveKey(keys: ReadonlyArray<string>, key: Key, to: number): string[] {
  const rest = keys.filter(item => item !== key);
  return [...rest.slice(0, to), String(key), ...rest.slice(to)];
}

function byKeys<T extends Record<string, unknown>>(
  columns: TableColumn<T>[],
  keys: ReadonlyArray<string>,
): TableColumn<T>[] {
  return keys.flatMap(key => columns.filter(column => column.key === key));
}

const meta: Meta = {
  title: 'Lab/TableDragAndDropColumns',
  tags: ['autodocs'],
};

export default meta;

function DefaultDemo() {
  const [order, setOrder] = useState(() => COLUMNS.map(column => column.key));
  const reorderable = useMemo(
    () =>
      createReorderable({
        onReorder: ({key, to}) => setOrder(keys => moveKey(keys, key, to)),
      }),
    [],
  );
  const dragColumns = useTableDragAndDropColumns<Task>({
    reorderable,
    columnKeys: order,
  });
  return (
    <VStack gap={2}>
      <Table
        aria-label="Tasks"
        data={TASKS}
        columns={byKeys(COLUMNS, order)}
        idKey="id"
        plugins={{dragColumns}}
      />
      <Text type="supporting" data-testid="order">
        {order.join(' ')}
      </Text>
    </VStack>
  );
}

/**
 * Focus the handle at the end of a column's header and press Space or Enter,
 * then Left and Right, to move the column one place at a time. Or tap the
 * handle, then the hint's moves. Escape or Done ends reorder mode.
 */
export const Default: StoryObj = {
  render: () => <DefaultDemo />,
};

function ColumnSettingsDemo() {
  const [active, setActive] = useState<ReadonlyArray<string>>([
    'title',
    'status',
    'due',
    'points',
  ]);
  const settings = useTableColumnSettingsState({
    columns: COLUMNS.map(column => ({
      key: column.key,
      label: String(column.header),
      isAlwaysVisible: column.key === 'title',
    })),
    activeColumnKeys: active,
    onChangeActiveColumnKeys: setActive,
  });
  const columnSettings = useTableColumnSettings<Task>(
    settings.columnSettingsConfig,
  );
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const selection = useTableSelection<Task>({
    getIsItemSelected: task => selected.has(task.id),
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
        isAllSelected ? new Set(TASKS.map(task => task.id)) : new Set(),
      ),
    getIsAllSelected: () => selected.size === TASKS.length,
    getRowLabel: task => task.title,
  });
  const reorderable = useMemo(
    () =>
      createReorderable({
        onReorder: ({key, to}) => setActive(keys => moveKey(keys, key, to)),
        // The task column starts every row and stays in place.
        isReorderable: key => key !== 'title',
        // Each handle starts its header cell, and shows while the cell is
        // hovered or holds the focus where the pointer is fine.
        handle: {placement: 'start', revealBehavior: 'adaptive'},
      }),
    [],
  );
  const dragColumns = useTableDragAndDropColumns<Task>({
    reorderable,
    columnKeys: settings.activeColumnKeys,
  });
  const sticky = useTableStickyColumns<Task>({startKeys: ['title']});
  return (
    <VStack width={560} gap={2}>
      <Table
        aria-label="Tasks"
        data={TASKS}
        columns={COLUMNS}
        idKey="id"
        plugins={{columnSettings, selection, sticky, dragColumns}}
      />
      <Text type="supporting" data-testid="order">
        {settings.activeColumnKeys.join(' ')}
      </Text>
    </VStack>
  );
}

/**
 * Column settings own the order: the moves count the active columns, and a
 * hidden column keeps its place in the settings. The task column is pinned
 * and stays first, and the selection column takes no part. Each handle
 * starts its header cell and shows while the cell is hovered or focused.
 */
export const WithColumnSettingsSelectionAndPinnedColumn: StoryObj = {
  render: () => <ColumnSettingsDemo />,
};

interface Metrics extends Record<string, unknown> {
  id: string;
  [metric: string]: string | number;
}

const METRIC_COLUMNS: TableColumn<Metrics>[] = Array.from(
  {length: 60},
  (_, index) => ({
    key: `m${index + 1}`,
    header: `Metric ${index + 1}`,
    width: pixel(120),
  }),
);

const METRIC_ROWS: Metrics[] = Array.from({length: 20}, (_, row) => ({
  id: `r${row + 1}`,
  ...Object.fromEntries(
    METRIC_COLUMNS.map((column, index) => [
      column.key,
      (row + 1) * (index + 1),
    ]),
  ),
}));

function WindowedDemo() {
  const [order, setOrder] = useState(() =>
    METRIC_COLUMNS.map(column => column.key),
  );
  const reorderable = useMemo(
    () =>
      createReorderable({
        onReorder: ({key, to}) => setOrder(keys => moveKey(keys, key, to)),
      }),
    [],
  );
  const dragColumns = useTableDragAndDropColumns<Metrics>({
    reorderable,
    columnKeys: order,
  });
  const virtualization = useTableColumnsVirtualization({
    initialViewportWidth: 800,
  });
  return (
    <VStack width={800} gap={2}>
      <Table
        aria-label="Metrics"
        data={METRIC_ROWS}
        columns={byKeys(METRIC_COLUMNS, order)}
        idKey="id"
        virtualization={virtualization}
        plugins={{dragColumns}}
        dividers="grid"
      />
      <Text type="supporting" data-testid="order">
        {order.slice(0, 12).join(' ')}
      </Text>
    </VStack>
  );
}

/**
 * Sixty columns stay windowed. Each move reports its index among all the
 * columns, and screen readers hear the column's place among all of them.
 */
export const WindowedColumns: StoryObj = {
  render: () => <WindowedDemo />,
};
