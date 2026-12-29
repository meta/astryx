// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file useTableCellPlaceholder.test.tsx
 * @input Uses vitest, @testing-library/react, Table, useTableCellPlaceholder
 * @output Pending and suspended cell placeholder tests
 * @position Testing; validates useTableCellPlaceholder.ts and its Table fallback
 */

import {Component, Suspense, use, type ReactNode} from 'react';
import {
  act,
  cleanup,
  render,
  renderHook,
  screen,
  within,
} from '@testing-library/react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {Table} from '../../Table';
import type {TableColumn, TablePlugin} from '../../types';
import {useTableFiltering} from '../filtering/useTableFiltering';
import {useTableRowExpansion} from '../rowExpansion/useTableRowExpansion';
import {useTableRowIndex} from '../rowIndex/useTableRowIndex';
import {useTableSelection} from '../selection/useTableSelection';
import {useTableTreeData} from '../tree/useTableTreeData';
import {useTableTreeState} from '../tree/useTableTreeState';
import {useTableRowsVirtualization} from '../virtualization/useTableRowsVirtualization';
import {useTableCellPlaceholder} from './useTableCellPlaceholder';

interface Item extends Record<string, unknown> {
  id: string;
  name: string;
  price?: number;
}
const rows: Item[] = [
  {id: 'a', name: 'Alpha', price: 10},
  {id: 'b', name: 'Beta'},
];

function bodyCells(container: HTMLElement, row: number): HTMLElement[] {
  return Array.from(
    container.querySelectorAll(`tbody > tr:nth-child(${row}) > td`),
  );
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('useTableCellPlaceholder', () => {
  it('keeps one plugin while isPending is unchanged', () => {
    const isPending = () => false;
    const {result, rerender} = renderHook(
      ({fn}) => useTableCellPlaceholder<Item>({isPending: fn}),
      {initialProps: {fn: isPending}},
    );
    const first = result.current;
    rerender({fn: isPending});
    expect(result.current).toBe(first);
    rerender({fn: () => true});
    expect(result.current).not.toBe(first);
  });

  it('shows a placeholder in a pending cell without calling its renderer', () => {
    const renderPrice = vi.fn((item: Item) => `$${item.price}`);
    const columns: TableColumn<Item>[] = [
      {key: 'name', header: 'Name'},
      {key: 'price', header: 'Price', align: 'end', renderCell: renderPrice},
    ];
    const isPending = (item: Item, columnKey: string) =>
      columnKey === 'price' && item.price == null;
    function Fixture() {
      const placeholder = useTableCellPlaceholder<Item>({isPending});
      return (
        <Table<Item>
          data={rows}
          columns={columns}
          idKey="id"
          plugins={{placeholder}}
        />
      );
    }
    const {container} = render(<Fixture />);
    expect(renderPrice.mock.calls.map(call => call[0].id)).toEqual(['a']);
    const [name, price] = bodyCells(container, 2);
    expect(name.textContent).toBe('Beta');
    // The cell keeps its own attributes; only its content changes.
    expect(price.style.textAlign).toBe('end');
    expect(price.textContent).toBe('Loading');
    expect(price.querySelector('[aria-hidden="true"]')).not.toBeNull();
    expect(container.querySelector('[aria-live], [role="status"]')).toBeNull();
    expect(bodyCells(container, 1)[1].textContent).toBe('$10');
  });

  it('shows a placeholder only in the cell that suspends, then its value', async () => {
    let resolve: (value: string) => void = () => {};
    const pending = new Promise<string>(done => {
      resolve = done;
    });
    function AsyncPrice() {
      return use(pending);
    }
    const columns: TableColumn<Item>[] = [
      {key: 'name', header: 'Name'},
      {
        key: 'price',
        header: 'Price',
        renderCell: item => (item.id === 'b' ? <AsyncPrice /> : '$10'),
      },
    ];
    function Fixture() {
      const placeholder = useTableCellPlaceholder<Item>();
      return (
        <Table<Item>
          data={rows}
          columns={columns}
          idKey="id"
          plugins={{placeholder}}
        />
      );
    }
    // A render that suspends needs an awaited act.
    let container = document.body;
    await act(async () => {
      container = render(
        <Suspense fallback={<span>Whole table</span>}>
          <Fixture />
        </Suspense>,
      ).container;
    });
    expect(screen.queryByText('Whole table')).toBeNull();
    expect(bodyCells(container, 1)[1].textContent).toBe('$10');
    expect(bodyCells(container, 2)[0].textContent).toBe('Beta');
    expect(bodyCells(container, 2)[1].textContent).toBe('Loading');
    // React reveals resolved content after its suspense throttle.
    await act(async () => {
      resolve('$20');
      await new Promise(done => setTimeout(done, 400));
    });
    expect(bodyCells(container, 2)[1].textContent).toBe('$20');
  });

  it('catches a renderer that suspends by throwing a promise itself', async () => {
    let isReady = false;
    let resolve: () => void = () => {};
    const pending = new Promise<void>(done => {
      resolve = () => {
        isReady = true;
        done();
      };
    });
    const columns: TableColumn<Item>[] = [
      {key: 'name', header: 'Name'},
      {
        key: 'price',
        header: 'Price',
        renderCell: item => {
          if (item.id === 'b' && !isReady) {
            // The suspense protocol a data reader follows.
            // eslint-disable-next-line @typescript-eslint/only-throw-error
            throw pending;
          }
          return item.id === 'b' ? '$20' : '$10';
        },
      },
    ];
    function Fixture() {
      const placeholder = useTableCellPlaceholder<Item>();
      return (
        <Table<Item>
          data={rows}
          columns={columns}
          idKey="id"
          plugins={{placeholder}}
        />
      );
    }
    let container = document.body;
    await act(async () => {
      container = render(
        <Suspense fallback={<span>Whole table</span>}>
          <Fixture />
        </Suspense>,
      ).container;
    });
    expect(screen.queryByText('Whole table')).toBeNull();
    expect(bodyCells(container, 2)[1].textContent).toBe('Loading');
    await act(async () => {
      resolve();
      await new Promise(done => setTimeout(done, 400));
    });
    expect(bodyCells(container, 2)[1].textContent).toBe('$20');
  });

  it('keeps the tree column indent and expand control around the placeholder', async () => {
    interface Node extends Record<string, unknown> {
      id: string;
      name: string;
      children?: Node[];
    }
    const nodes: Node[] = [
      {id: 'src', name: 'src', children: [{id: 'app', name: 'app.ts'}]},
      {id: 'readme', name: 'README.md'},
    ];
    let resolve: (value: string) => void = () => {};
    const pending = new Promise<string>(done => {
      resolve = done;
    });
    function AsyncName() {
      return use(pending);
    }
    const isLoadingNode = (node: Node) =>
      node.id === 'src' || node.id === 'app';
    function Tree({mode}: {mode: 'plain' | 'pending' | 'suspending'}) {
      const {visibleData, treeConfig} = useTableTreeState<Node>({
        data: nodes,
        idKey: 'id',
        defaultExpandedIds: ['src'],
      });
      const tree = useTableTreeData(treeConfig);
      const placeholder = useTableCellPlaceholder<Node>({
        isPending:
          mode === 'pending'
            ? (node, columnKey) => columnKey === 'name' && isLoadingNode(node)
            : undefined,
      });
      return (
        <Table<Node>
          data={visibleData}
          columns={[
            {
              key: 'name',
              header: 'Name',
              renderCell: node =>
                mode === 'suspending' && isLoadingNode(node) ? (
                  <AsyncName />
                ) : (
                  node.name
                ),
            },
          ]}
          idKey="id"
          plugins={mode === 'plain' ? {tree} : {tree, placeholder}}
        />
      );
    }
    // The nested row's indent wrapper without the hook, to compare against.
    const plain = render(<Tree mode="plain" />).container;
    const plainIndent = bodyCells(plain, 2)[0].firstElementChild;
    const plainIndentStyle = plainIndent?.getAttribute('style');
    expect(plainIndentStyle).toBeTruthy();
    cleanup();
    for (const mode of ['pending', 'suspending'] as const) {
      let container = document.body;
      await act(async () => {
        container = render(
          <Suspense fallback={<span>Whole table</span>}>
            <Tree mode={mode} />
          </Suspense>,
        ).container;
      });
      const parent = bodyCells(container, 1)[0];
      expect(parent.textContent).toContain('Loading');
      expect(parent.querySelector('button[aria-expanded]')).not.toBeNull();
      // The nested row keeps its indent around the placeholder.
      const nested = bodyCells(container, 2)[0];
      expect(nested.textContent).toContain('Loading');
      expect(nested.firstElementChild?.className).toBe(plainIndent?.className);
      expect(nested.firstElementChild?.getAttribute('style')).toBe(
        plainIndentStyle,
      );
      expect(bodyCells(container, 3)[0].textContent).toContain('README.md');
      cleanup();
    }
    resolve('src');
  });

  it('renders a ready tree cell as it does without the hook', () => {
    interface Node extends Record<string, unknown> {
      id: string;
      name: string;
      children?: Node[];
    }
    const nodes: Node[] = [
      {id: 'src', name: 'src', children: [{id: 'app', name: 'app.ts'}]},
    ];
    function Tree({hasPlaceholder}: {hasPlaceholder: boolean}) {
      const {visibleData, treeConfig} = useTableTreeState<Node>({
        data: nodes,
        idKey: 'id',
      });
      const tree = useTableTreeData(treeConfig);
      const placeholder = useTableCellPlaceholder<Node>();
      return (
        <Table<Node>
          data={visibleData}
          columns={[{key: 'name', header: 'Name'}]}
          idKey="id"
          textOverflow="truncate"
          plugins={hasPlaceholder ? {tree, placeholder} : {tree}}
        />
      );
    }
    const without = render(<Tree hasPlaceholder={false} />).container;
    const plain = bodyCells(without, 1)[0].innerHTML;
    cleanup();
    const withHook = render(<Tree hasPlaceholder />).container;
    expect(bodyCells(withHook, 1)[0].innerHTML).toBe(plain);
  });

  it('never treats a column a plugin adds as pending', () => {
    const isPending = vi.fn((_item: Item, _columnKey: string) => true);
    function Fixture() {
      const placeholder = useTableCellPlaceholder<Item>({isPending});
      const selection = useTableSelection<Item>({
        getIsItemSelected: () => false,
        onSelectItem: () => {},
        onSelectAll: () => {},
        getIsAllSelected: () => false,
        getRowLabel: item => item.name,
      });
      const expansion = useTableRowExpansion<Item>({
        expandedKeys: new Set<string>(),
        onToggle: () => {},
        getRowKey: item => item.id,
        renderExpanded: item => item.name,
      });
      const rowIndex = useTableRowIndex<Item>();
      return (
        <Table<Item>
          data={rows}
          columns={[
            {key: 'name', header: 'Name'},
            {key: 'price', header: 'Price'},
          ]}
          idKey="id"
          plugins={{placeholder, selection, expansion, rowIndex}}
        />
      );
    }
    const {container} = render(<Fixture />);
    const row = container.querySelector('tbody > tr') as HTMLElement;
    // The predicate answers true for everything, yet the row keeps its
    // checkbox, its expand control and its number.
    expect(row.querySelector('input[type="checkbox"]')).not.toBeNull();
    expect(row.querySelector('button[aria-expanded]')).not.toBeNull();
    expect(row.textContent).toContain('1');
    // Only the two data columns ask and show the placeholder.
    expect(
      Array.from(row.querySelectorAll('td')).filter(
        cell => cell.textContent === 'Loading',
      ),
    ).toHaveLength(2);
    expect(new Set(isPending.mock.calls.map(call => call[1]))).toEqual(
      new Set(['name', 'price']),
    );
  });

  it('keeps the tree indent and expand control when a later plugin copies the tree column', async () => {
    interface Node extends Record<string, unknown> {
      id: string;
      name: string;
      children?: Node[];
    }
    const nodes: Node[] = [
      {id: 'src', name: 'src', children: [{id: 'app', name: 'app.ts'}]},
    ];
    let resolve: (value: string) => void = () => {};
    const pending = new Promise<string>(done => {
      resolve = done;
    });
    function AsyncName() {
      return use(pending);
    }
    function Tree({isSuspending}: {isSuspending: boolean}) {
      const {visibleData, treeConfig} = useTableTreeState<Node>({
        data: nodes,
        idKey: 'id',
        defaultExpandedIds: ['src'],
      });
      const tree = useTableTreeData(treeConfig);
      // The inline filter copies a filtered column that has no width.
      const filter = useTableFiltering<Node>({
        filters: {},
        onFilterChange: () => {},
        variant: 'inline',
        searchConfig: {
          name: 'nodes',
          fields: [
            {
              key: 'name',
              label: 'Name',
              defaultOperator: 'contains',
              operators: [
                {key: 'contains', label: 'contains', value: {type: 'string'}},
              ],
            },
          ],
        },
      });
      const placeholder = useTableCellPlaceholder<Node>({
        isPending: isSuspending
          ? undefined
          : (node, columnKey) =>
              columnKey === 'name' && (node.id === 'src' || node.id === 'app'),
      });
      return (
        <Table<Node>
          data={visibleData}
          columns={[
            {
              key: 'name',
              header: 'Name',
              filter: 'name',
              renderCell: node =>
                isSuspending && (node.id === 'src' || node.id === 'app') ? (
                  <AsyncName />
                ) : (
                  node.name
                ),
            },
          ]}
          idKey="id"
          plugins={{tree, filter, placeholder}}
        />
      );
    }
    for (const isSuspending of [false, true]) {
      let container = document.body;
      await act(async () => {
        container = render(
          <Suspense fallback={<span>Whole table</span>}>
            <Tree isSuspending={isSuspending} />
          </Suspense>,
        ).container;
      });
      const cell = bodyCells(container, 1)[0];
      expect(cell.textContent).toContain('Loading');
      expect(cell.querySelector('button[aria-expanded]')).not.toBeNull();
      const nested = bodyCells(container, 2)[0];
      expect(nested.textContent).toContain('Loading');
      const indent = nested.firstElementChild?.getAttribute('style');
      expect(indent).toBeTruthy();
      expect(indent).not.toBe(cell.firstElementChild?.getAttribute('style'));
      cleanup();
    }
    resolve('src');
  });

  describe('when a caller plugin wraps the tree column renderer', () => {
    interface Node extends Record<string, unknown> {
      id: string;
      name: string;
      children?: Node[];
    }
    const nodes: Node[] = [
      {id: 'src', name: 'src', children: [{id: 'app', name: 'app.ts'}]},
    ];
    const pendingName = new Promise<string>(() => {});
    function SuspendedName() {
      return use(pendingName);
    }
    const readyColumns: TableColumn<Node>[] = [{key: 'name', header: 'Name'}];
    const suspendedColumns: TableColumn<Node>[] = [
      {...readyColumns[0], renderCell: () => <SuspendedName />},
    ];
    const renderBadge = vi.fn<(node: Node) => void>();
    const badge: TablePlugin<Node> = {
      transformColumns: columns =>
        columns.map(column => {
          const render = column.renderCell;
          return render == null
            ? column
            : {
                ...column,
                renderCell: (node: Node) => {
                  renderBadge(node);
                  return <span data-badge="">{render(node)}</span>;
                },
              };
        }),
    };
    function Tree({
      hasPlaceholder = true,
      mode = 'ready',
    }: {
      hasPlaceholder?: boolean;
      mode?: 'ready' | 'pending' | 'suspended';
    }) {
      const {visibleData, treeConfig} = useTableTreeState<Node>({
        data: nodes,
        idKey: 'id',
        defaultExpandedIds: ['src'],
      });
      const tree = useTableTreeData(treeConfig);
      const placeholder = useTableCellPlaceholder<Node>({
        isPending:
          mode === 'pending' ? (_node, key) => key === 'name' : undefined,
      });
      return (
        <Table<Node>
          aria-label="Files"
          data={visibleData}
          columns={mode === 'suspended' ? suspendedColumns : readyColumns}
          idKey="id"
          plugins={hasPlaceholder ? {tree, badge, placeholder} : {tree, badge}}
        />
      );
    }

    it('keeps the caller wrapper around ready tree cells', () => {
      const without = render(<Tree hasPlaceholder={false} />).container;
      expect(
        bodyCells(without, 2)[0].querySelector('[data-badge]'),
      ).not.toBeNull();
      const plain = bodyCells(without, 2)[0].innerHTML;
      cleanup();
      const withHook = render(<Tree />).container;
      expect(bodyCells(withHook, 2)[0].innerHTML).toBe(plain);
    });

    it.each(['pending', 'suspended'] as const)(
      'shows a bare placeholder for %s tree cells',
      async mode => {
        renderBadge.mockClear();
        await act(async () => {
          render(
            <Suspense fallback={<span>Whole table suspended</span>}>
              <Tree mode={mode} />
            </Suspense>,
          );
        });
        const table = screen.getByRole('table', {name: 'Files'});
        const rows = within(table).getAllByRole('row').slice(1);
        expect(rows).toHaveLength(2);
        for (const row of rows) {
          const cell = within(row).getByRole('cell');
          const loading = within(cell).getByText('Loading', {exact: true});
          expect(within(cell).queryByRole('button')).not.toBeInTheDocument();
          expect(cell.querySelector('[data-badge]')).toBeNull();
          expect(loading.parentElement).toBe(cell);
        }
        if (mode === 'pending') {
          expect(renderBadge).not.toHaveBeenCalled();
        } else {
          expect(renderBadge).toHaveBeenCalledWith(
            expect.objectContaining({id: 'src'}),
          );
          expect(renderBadge).toHaveBeenCalledWith(
            expect.objectContaining({id: 'app'}),
          );
        }
      },
    );
  });

  it('keeps fixed-height row windowing for pending default cells', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const many: Item[] = Array.from({length: 200}, (_, index) => ({
      id: String(index),
      name: `Item ${index}`,
    }));
    function Fixture() {
      const placeholder = useTableCellPlaceholder<Item>({
        isPending: (_item, columnKey) => columnKey === 'price',
      });
      const virtualization = useTableRowsVirtualization({
        rowHeight: 40,
        initialViewportHeight: 200,
      });
      return (
        <Table<Item>
          data={many}
          columns={[
            {key: 'name', header: 'Name'},
            {key: 'price', header: 'Price'},
          ]}
          idKey="id"
          virtualization={virtualization}
          plugins={{placeholder}}
        />
      );
    }
    const {container} = render(<Fixture />);
    expect(
      container.querySelectorAll('tbody > tr[data-table-logical-index]').length,
    ).toBeLessThan(many.length);
    expect(
      warn.mock.calls.filter(call => String(call[0]).includes('Windowing')),
    ).toHaveLength(0);
  });

  it('lets a cell that throws leave its cell', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    class Outer extends Component<{children: ReactNode}, {failed: boolean}> {
      state = {failed: false};
      static getDerivedStateFromError() {
        return {failed: true};
      }
      render(): ReactNode {
        return this.state.failed ? (
          <span>Outer error</span>
        ) : (
          this.props.children
        );
      }
    }
    function Fixture() {
      const placeholder = useTableCellPlaceholder<Item>();
      return (
        <Table<Item>
          data={rows}
          columns={[
            {
              key: 'name',
              header: 'Name',
              renderCell: item => {
                if (item.id === 'b') {
                  throw new Error('bad row');
                }
                return item.name;
              },
            },
          ]}
          idKey="id"
          plugins={{placeholder}}
        />
      );
    }
    render(
      <Outer>
        <Fixture />
      </Outer>,
    );
    expect(screen.getByText('Outer error')).toBeTruthy();
  });
});
