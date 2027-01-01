// Copyright (c) Meta Platforms, Inc. and affiliates.

import {useCallback, useMemo, useState, type Key} from 'react';
import type {Meta, StoryObj} from '@storybook/react';
import {createReorderable, type ReorderableOptions} from '@astryxdesign/core';
import {
  Table,
  pixel,
  proportional,
  useTableRowExpansion,
  useTableRowsVirtualization,
  useTableSelection,
  useTableStickyColumns,
  type TableColumn,
} from '@astryxdesign/core/Table';
import {VStack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';
import {DRAG_ROWS_COLUMN_KEY, useTableDragAndDropRows} from '@astryxdesign/lab';

interface Task extends Record<string, unknown> {
  id: string;
  title: string;
  owner: string;
  status: string;
}

const TASKS: Task[] = [
  {
    id: 't1',
    title: 'Draft the release notes',
    owner: 'Ava Chen',
    status: 'Open',
  },
  {
    id: 't2',
    title: 'Review the theme tokens',
    owner: 'Liam Park',
    status: 'Open',
  },
  {
    id: 't3',
    title: 'Check the empty states',
    owner: 'Zoe Vega',
    status: 'Done',
  },
  {id: 't4', title: 'Record the demo', owner: 'Max Ross', status: 'Open'},
  {id: 't5', title: 'Update the changelog', owner: 'Mia Cole', status: 'Done'},
  {id: 't6', title: 'Plan the next sprint', owner: 'Noah Kim', status: 'Open'},
];

const columns: TableColumn<Task>[] = [
  {key: 'title', header: 'Task', width: proportional(3)},
  {key: 'owner', header: 'Owner', width: proportional(2)},
  {key: 'status', header: 'Status', width: pixel(96)},
];

const wideColumns: TableColumn<Task>[] = [
  {key: 'title', header: 'Task', width: pixel(260)},
  {key: 'owner', header: 'Owner', width: pixel(220)},
  {key: 'status', header: 'Status', width: pixel(200)},
];

function moveRow(rows: Task[], key: Key, to: number): Task[] {
  const moved = rows.find(row => row.id === key);
  if (moved == null) {
    return rows;
  }
  const rest = rows.filter(row => row.id !== key);
  return [...rest.slice(0, to), moved, ...rest.slice(to)];
}

/** The rows, the reorder behavior that moves them, and the plugin. */
function useReorderableTasks(
  initial: Task[],
  handle?: ReorderableOptions['handle'],
) {
  const [rows, setRows] = useState(initial);
  const reorderable = useMemo(
    () =>
      createReorderable({
        onReorder: ({key, to}) => setRows(current => moveRow(current, key, to)),
        handle,
      }),
    [handle],
  );
  const dragRows = useTableDragAndDropRows<Task>({
    reorderable,
    getRowLabel: useCallback((task: Task) => task.title, []),
  });
  return {rows, dragRows};
}

const meta: Meta = {
  title: 'Lab/TableDragAndDropRows',
  tags: ['autodocs'],
};

export default meta;

function DefaultDemo() {
  const {rows, dragRows} = useReorderableTasks(TASKS);
  return (
    <VStack gap={2}>
      <Table
        aria-label="Tasks"
        data={rows}
        columns={columns}
        idKey="id"
        plugins={{dragRows}}
      />
      <Text type="supporting" data-testid="order">
        {rows.map(row => row.id).join(' ')}
      </Text>
    </VStack>
  );
}

/**
 * Drag a row by the handle at its end, or focus the handle and press Space
 * or Enter, then the arrow keys, to move it one place at a time. Escape ends
 * reorder mode.
 */
export const Default: StoryObj = {
  render: () => <DefaultDemo />,
};

// The handle comes before the plugin's other columns, and shows while its row
// is hovered or holds the focus where the pointer is fine.
const START_REVEALED_HANDLE = {
  placement: 'start',
  revealBehavior: 'adaptive',
} as const;

function ComposedDemo() {
  const {rows, dragRows} = useReorderableTasks(TASKS, START_REVEALED_HANDLE);
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [expanded, setExpanded] = useState(() => new Set(['t2']));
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
      setSelected(isAllSelected ? new Set(rows.map(row => row.id)) : new Set()),
    getIsAllSelected: () => selected.size === rows.length,
    getRowLabel: task => task.title,
  });
  const expansion = useTableRowExpansion<Task>({
    expandedKeys: expanded,
    onToggle: key =>
      setExpanded(current => {
        const next = new Set(current);
        if (!next.delete(key)) {
          next.add(key);
        }
        return next;
      }),
    getRowKey: task => task.id,
    renderExpanded: task => <Text>Notes for {task.title}</Text>,
    getRowLabel: task => task.title,
  });
  const sticky = useTableStickyColumns<Task>({
    startKeys: [DRAG_ROWS_COLUMN_KEY, 'title'],
  });
  return (
    <VStack width={480}>
      <Table
        aria-label="Tasks"
        data={rows}
        columns={wideColumns}
        idKey="id"
        plugins={{dragRows, selection, expansion, sticky}}
      />
    </VStack>
  );
}

/**
 * Rows keep their selection and their expanded details when they move. The
 * plugin is listed before row expansion, so the expanded details span the
 * handle column. The handle column follows only the expansion toggle, which
 * row expansion puts first. Each handle shows while its row is hovered or
 * holds the focus. The handle column and the task column stay pinned while
 * the table scrolls.
 */
export const WithSelectionExpansionAndPinnedColumns: StoryObj = {
  render: () => <ComposedDemo />,
};

const MANY_TASKS: Task[] = Array.from({length: 1000}, (_, index) => ({
  id: `t${index + 1}`,
  title: `Task ${index + 1}`,
  owner: TASKS[index % TASKS.length].owner,
  status: index % 3 === 0 ? 'Done' : 'Open',
}));

function WindowedDemo() {
  const {rows, dragRows} = useReorderableTasks(MANY_TASKS);
  const virtualization = useTableRowsVirtualization({
    rowHeight: 48,
    initialViewportHeight: 400,
  });
  return (
    <VStack height={400}>
      <Table
        aria-label="Tasks"
        data={rows}
        columns={columns}
        idKey="id"
        virtualization={virtualization}
        plugins={{dragRows}}
      />
    </VStack>
  );
}

/**
 * A thousand rows stay windowed. Each move reports its index among all the
 * rows, and screen readers hear the row's place among all of them.
 */
export const Windowed: StoryObj = {
  render: () => <WindowedDemo />,
};
