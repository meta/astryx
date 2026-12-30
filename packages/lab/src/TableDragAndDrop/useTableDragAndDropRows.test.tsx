// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file useTableDragAndDropRows.test.tsx
 * @input A Table whose rows reorder through `useTableDragAndDropRows`, alone,
 *   beside selection and row expansion, and with row windowing
 * @output Proof that each row gets one reorder handle in its own column, named
 *   by its row's place when its label is empty, that reorder mode moves a row
 *   by Table's row key with one report per move, and that every
 *   move and announcement counts the table's data rows only, in the full
 *   order when only some rows mount
 * @position Testing for useTableDragAndDropRows.tsx
 */

import {useMemo, useState, type Key, type ReactNode} from 'react';
import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {createReorderable, type ReorderableOptions} from '@astryxdesign/core';
import {useAnnounce} from '@astryxdesign/core/hooks';
import {
  Table,
  useTableRowExpansion,
  useTableRowsVirtualization,
  useTableSelection,
  useTableStickyColumns,
  type TableColumn,
} from '@astryxdesign/core/Table';
import {
  DRAG_ROWS_COLUMN_KEY,
  useTableDragAndDropRows,
} from './useTableDragAndDropRows';

interface Fruit extends Record<string, unknown> {
  id: string;
  name: string;
}

const FRUITS: Fruit[] = [
  {id: 'a', name: 'Apple'},
  {id: 'b', name: 'Banana'},
  {id: 'c', name: 'Cherry'},
  {id: 'd', name: 'Date'},
];

const columns: TableColumn<Fruit>[] = [{key: 'name', header: 'Name'}];

function moveKey<T extends {id: string}>(
  items: ReadonlyArray<T>,
  key: Key,
  to: number,
): T[] {
  const moved = items.find(item => item.id === key);
  if (moved == null) {
    return [...items];
  }
  const rest = items.filter(item => item.id !== key);
  return [...rest.slice(0, to), moved, ...rest.slice(to)];
}

function Fruits({
  initial = FRUITS,
  onReorder,
  isReorderable,
  withSelectionAndExpansion = false,
  isWindowed = false,
  handle,
}: {
  initial?: Fruit[];
  onReorder: (move: {key: Key; to: number}) => void;
  isReorderable?: (key: Key) => boolean;
  withSelectionAndExpansion?: boolean;
  isWindowed?: boolean;
  handle?: ReorderableOptions['handle'];
}): ReactNode {
  const [rows, setRows] = useState(initial);
  const reorderable = useMemo(
    () =>
      createReorderable({
        onReorder: move => {
          onReorder(move);
          setRows(current => moveKey(current, move.key, move.to));
        },
        isReorderable,
        handle,
      }),
    [onReorder, isReorderable, handle],
  );
  const dragRows = useTableDragAndDropRows<Fruit>({
    reorderable,
    getRowLabel: fruit => fruit.name,
  });
  const selection = useTableSelection<Fruit>({
    getIsItemSelected: () => false,
    onSelectItem: () => {},
    onSelectAll: () => {},
    getIsAllSelected: () => false,
    getRowLabel: fruit => fruit.name,
  });
  const [expandedKeys] = useState(() => new Set(['a']));
  const expansion = useTableRowExpansion<Fruit>({
    expandedKeys,
    onToggle: () => {},
    getRowKey: fruit => fruit.id,
    renderExpanded: fruit => <span>{fruit.name} details</span>,
    getRowLabel: fruit => fruit.name,
  });
  const sticky = useTableStickyColumns<Fruit>({
    startKeys: [DRAG_ROWS_COLUMN_KEY, 'name'],
  });
  const virtualization = useTableRowsVirtualization({
    rowHeight: 40,
    initialViewportHeight: 400,
  });
  return (
    <Table
      aria-label="Fruits"
      data={rows}
      columns={columns}
      idKey="id"
      virtualization={isWindowed ? virtualization : undefined}
      plugins={
        withSelectionAndExpansion
          ? {dragRows, selection, expansion, sticky}
          : {dragRows}
      }
    />
  );
}

/**
 * jsdom lays nothing out: 40 px body rows from 300 px down the viewport, each
 * handle at its row's top.
 */
function layOut(table: HTMLTableElement) {
  const rows = Array.from(table.tBodies[0].rows);
  for (const row of rows) {
    const place = () => rows.indexOf(row);
    Object.defineProperty(row, 'offsetParent', {
      configurable: true,
      get: () => table,
    });
    Object.defineProperty(row, 'offsetTop', {
      configurable: true,
      get: () => 40 + place() * 40,
    });
    Object.defineProperty(row, 'offsetHeight', {configurable: true, value: 40});
    row.getBoundingClientRect = () =>
      DOMRect.fromRect({x: 0, y: 300 + place() * 40, width: 300, height: 40});
    for (const handle of Array.from(row.querySelectorAll('button'))) {
      handle.getBoundingClientRect = () => row.getBoundingClientRect();
    }
  }
}

const MOUSE = {pointerType: 'mouse', pointerId: 1, button: 0, clientX: 20};

const handleOf = (name: string) =>
  screen.getByRole('button', {name: `Reorder ${name}`});

interface Numbered extends Record<string, unknown> {
  id: number;
  name: string;
}

/** Rows with number ids, keyed by the `id` field or by a function. */
function NumberedRows({
  idKey,
  onReorder,
}: {
  idKey: 'id' | ((row: Numbered) => number);
  onReorder: (move: {key: Key; to: number}) => void;
}): ReactNode {
  const reorderable = useMemo(
    () => createReorderable({onReorder}),
    [onReorder],
  );
  const dragRows = useTableDragAndDropRows<Numbered>({
    reorderable,
    getRowLabel: row => row.name,
  });
  return (
    <Table
      aria-label="Numbered"
      data={[
        {id: 1, name: 'One'},
        {id: 2, name: ''},
        {id: 3, name: 'Three'},
      ]}
      columns={[{key: 'name', header: 'Name'}]}
      idKey={idKey}
      plugins={{dragRows}}
    />
  );
}

describe('useTableDragAndDropRows', () => {
  // The live region outlives each test: clear it, so one test's message is
  // never read by the next.
  afterEach(() => {
    const {result, unmount} = renderHook(() => useAnnounce());
    act(() => result.current(''));
    unmount();
    vi.restoreAllMocks();
  });

  it('adds a reorder column at the end of the rows whose cells each hold one handle named for the row', () => {
    render(<Fruits onReorder={vi.fn()} />);
    const headers = screen.getAllByRole('columnheader');
    expect(headers).toHaveLength(2);
    expect(headers[1]).toHaveTextContent('Reorder');
    for (const fruit of FRUITS) {
      const handle = handleOf(fruit.name);
      expect(handle).toHaveAttribute('aria-pressed', 'false');
      expect(handle.closest('td')).toBe(
        handle.closest('tr')?.querySelector('td:last-child'),
      );
    }
  });

  it("puts the column at the start of the rows for the handle's start placement, and keeps revealed handles named and in the tab order", async () => {
    const user = userEvent.setup();
    render(
      <Fruits
        onReorder={vi.fn()}
        handle={{placement: 'start', revealBehavior: 'adaptive'}}
      />,
    );
    expect(screen.getAllByRole('columnheader')[0]).toHaveTextContent('Reorder');
    const handle = handleOf('Apple');
    expect(handle.closest('td')).toBe(
      handle.closest('tr')?.querySelector('td'),
    );
    // The reveal hides only the paint, where the pointer is fine.
    expect(handle.parentElement?.tagName).toBe('SPAN');
    expect(handle.parentElement?.className).not.toBe('');
    await user.tab();
    expect(handleOf('Apple')).toHaveFocus();
  });

  it('moves a row in reorder mode, one report per move, and announces its place and neighbours', async () => {
    const onReorder = vi.fn();
    const user = userEvent.setup();
    render(<Fruits onReorder={onReorder} />);
    handleOf('Banana').focus();
    await user.keyboard('{Enter}');
    expect(handleOf('Banana')).toHaveAttribute('aria-pressed', 'true');
    await user.keyboard('{ArrowDown}');
    expect(onReorder).toHaveBeenCalledTimes(1);
    expect(onReorder).toHaveBeenLastCalledWith({key: 'b', to: 2});
    expect(handleOf('Banana')).toHaveFocus();
    await waitFor(() =>
      expect(document.body).toHaveTextContent(
        'Banana, position 3 of 4, after Cherry, before Date',
      ),
    );
    await user.keyboard('{ArrowDown}');
    expect(onReorder).toHaveBeenLastCalledWith({key: 'b', to: 3});
    await waitFor(() =>
      expect(document.body).toHaveTextContent(
        'Banana, position 4 of 4, after Date, at the end',
      ),
    );
    await user.keyboard('{Escape}');
    expect(handleOf('Banana')).toHaveAttribute('aria-pressed', 'false');
    await waitFor(() =>
      expect(document.body).toHaveTextContent(
        'Done, Banana at position 4 of 4',
      ),
    );
    expect(
      screen
        .getAllByRole('row')
        .slice(1)
        .map(row => row.textContent),
    ).toEqual(['Apple', 'Cherry', 'Date', 'Banana']);
  });

  it("reports Table's row key: a field idKey's number as a string, a function idKey's number as it is", async () => {
    const user = userEvent.setup();
    const byField = vi.fn();
    const {unmount} = render(<NumberedRows idKey="id" onReorder={byField} />);
    handleOf('One').focus();
    await user.keyboard('{Enter}{ArrowDown}{Escape}');
    expect(byField).toHaveBeenLastCalledWith({key: '1', to: 1});
    unmount();
    const byFunction = vi.fn();
    render(<NumberedRows idKey={row => row.id} onReorder={byFunction} />);
    handleOf('One').focus();
    await user.keyboard('{Enter}{ArrowDown}{Escape}');
    expect(byFunction).toHaveBeenLastCalledWith({key: 1, to: 1});
  });

  it('warns about nothing while the table has no rows, as while it loads', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(<Fruits initial={[]} onReorder={vi.fn()} />);
    expect(warn).not.toHaveBeenCalled();
  });

  it("names a handle by its row's place when the row's label is empty", () => {
    render(<NumberedRows idKey="id" onReorder={vi.fn()} />);
    expect(
      screen.getByRole('button', {name: 'Reorder item 2'}),
    ).toBeInTheDocument();
  });

  it('drags a row with a mouse in a table that starts empty, and reports the move once, at the drop', async () => {
    const onReorder = vi.fn();
    function Loading(): ReactNode {
      const [rows, setRows] = useState<Fruit[]>([]);
      const reorderable = useMemo(
        () =>
          createReorderable({
            onReorder: move => {
              onReorder(move);
              setRows(current => moveKey(current, move.key, move.to));
            },
          }),
        [],
      );
      const dragRows = useTableDragAndDropRows<Fruit>({
        reorderable,
        getRowLabel: fruit => fruit.name,
      });
      return (
        <>
          <button onClick={() => setRows(FRUITS)}>Load</button>
          <Table
            aria-label="Fruits"
            data={rows}
            columns={columns}
            idKey="id"
            plugins={{dragRows}}
          />
        </>
      );
    }
    render(<Loading />);
    expect(screen.queryByRole('button', {name: /^Reorder /})).toBeNull();
    fireEvent.click(screen.getByRole('button', {name: 'Load'}));
    const handle = handleOf('Apple');
    layOut(handle.closest('table') as HTMLTableElement);
    fireEvent.pointerDown(handle, {...MOUSE, clientY: 310});
    fireEvent.pointerMove(handle, {...MOUSE, clientY: 316});
    fireEvent.pointerMove(handle, {...MOUSE, clientY: 390});
    expect(onReorder).not.toHaveBeenCalled();
    act(() => {
      fireEvent.pointerUp(handle, {...MOUSE, clientY: 390});
    });
    expect(onReorder).toHaveBeenCalledTimes(1);
    expect(onReorder).toHaveBeenCalledWith({key: 'a', to: 2});
  });

  it('keeps a row the reorderable rejects in place, and refuses a move past it by name', async () => {
    const onReorder = vi.fn();
    const user = userEvent.setup();
    render(<Fruits onReorder={onReorder} isReorderable={key => key !== 'a'} />);
    expect(
      screen.queryByRole('button', {name: 'Reorder Apple'}),
    ).not.toBeInTheDocument();
    handleOf('Banana').focus();
    await user.keyboard('{Enter}{ArrowUp}');
    expect(onReorder).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(document.body).toHaveTextContent("Can't move past Apple"),
    );
  });

  it('counts only data rows beside selection, an expanded panel and pinned columns', async () => {
    const onReorder = vi.fn();
    const user = userEvent.setup();
    render(
      <Fruits
        onReorder={onReorder}
        withSelectionAndExpansion
        handle={{placement: 'start'}}
      />,
    );
    expect(screen.getByText('Apple details')).toBeInTheDocument();
    // Listed first, the plugin adds its column before row expansion counts
    // the columns, so the details span the handle column too.
    const header = document.querySelector('thead tr') as HTMLTableRowElement;
    expect(
      (screen.getByText('Apple details').closest('td') as HTMLTableCellElement)
        .colSpan,
    ).toBe(header.cells.length);
    // The handle comes before the selection checkbox. Only the expansion's
    // own column, which it adds before the columns it is given, precedes it.
    const handleCell = handleOf('Cherry').closest('td') as HTMLElement;
    expect(handleCell.nextElementSibling).toContainElement(
      screen.getByRole('checkbox', {name: /Cherry/}),
    );
    expect(
      handleCell.previousElementSibling?.previousElementSibling,
    ).toBeNull();
    handleOf('Cherry').focus();
    await user.keyboard('{Enter}{ArrowUp}');
    expect(onReorder).toHaveBeenLastCalledWith({key: 'c', to: 1});
    await waitFor(() =>
      expect(document.body).toHaveTextContent(
        'Cherry, position 2 of 4, after Apple, before Banana',
      ),
    );
  });

  it('honors a fixed suffix that extends beyond the mounted rows', async () => {
    const many = Array.from({length: 200}, (_, index) => ({
      id: `f${index + 1}`,
      name: `Fruit ${index + 1}`,
    }));
    const onReorder = vi.fn();
    const user = userEvent.setup();
    render(
      <Fruits
        initial={many}
        onReorder={onReorder}
        isWindowed
        isReorderable={key => key === 'f1' || key === 'f2'}
      />,
    );
    expect(screen.queryByText('Fruit 200')).toBeNull();
    expect(screen.getByText('Fruit 3')).toBeInTheDocument();
    handleOf('Fruit 2').focus();
    await user.keyboard('{Enter}{ArrowDown}');
    expect(onReorder).not.toHaveBeenCalled();
    await user.keyboard('{ArrowUp}');
    expect(onReorder).toHaveBeenCalledExactlyOnceWith({key: 'f2', to: 0});
  });

  it('keeps rows windowed, and reports and announces moves in the full order', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const many = Array.from({length: 200}, (_, index) => ({
      id: `f${index + 1}`,
      name: `Fruit ${index + 1}`,
    }));
    const onReorder = vi.fn();
    const user = userEvent.setup();
    render(<Fruits initial={many} onReorder={onReorder} isWindowed />);
    const mounted = document.querySelectorAll('tbody > tr[aria-rowindex]');
    expect(mounted.length).toBeGreaterThan(0);
    expect(mounted.length).toBeLessThan(many.length);
    expect(warn).not.toHaveBeenCalledWith(
      expect.stringContaining('Windowing disabled'),
    );
    handleOf('Fruit 3').focus();
    await user.keyboard('{Enter}{ArrowDown}');
    expect(onReorder).toHaveBeenLastCalledWith({key: 'f3', to: 3});
    await waitFor(() =>
      expect(document.body).toHaveTextContent(
        'Fruit 3, position 4 of 200, after Fruit 4, before Fruit 5',
      ),
    );
  });
});
